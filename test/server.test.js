const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

const tempDirectory = path.join(os.tmpdir(), `northline-test-${process.pid}`);
process.env.CONTACTS_FILE = path.join(tempDirectory, "inquiries.jsonl");
process.env.IMAGE_UPLOAD_TOKEN = "test-image-upload-token";
delete process.env.IMAGEKIT_PRIVATE_KEY;
delete process.env.GROQ_API_KEY;

const { app } = require("../server");
const { createChatReply } = require("../services/aiService");
let server;
let baseUrl;

before(async () => {
  await fs.mkdir(tempDirectory, { recursive: true });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await fs.rm(tempDirectory, { recursive: true, force: true });
});

test("serves the landing page and health endpoint", async () => {
  const [page, health] = await Promise.all([
    fetch(baseUrl),
    fetch(`${baseUrl}/api/health`),
  ]);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Grounded in craft/);
  assert.deepEqual(await health.json(), { status: "ok" });
});

test("validates and persists a contact inquiry", async () => {
  const invalid = await fetch(`${baseUrl}/api/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Sam", email: "not-an-email" }),
  });
  assert.equal(invalid.status, 400);

  const response = await fetch(`${baseUrl}/api/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Sam Builder",
      email: "sam@example.com",
      phone: "",
      projectType: "New home",
      message: "We are planning a new home.",
    }),
  });
  assert.equal(response.status, 201);
  const records = (await fs.readFile(process.env.CONTACTS_FILE, "utf8")).trim().split("\n");
  assert.equal(JSON.parse(records[0]).email, "sam@example.com");
});

test("uses the forwarded client IP for contact rate limiting", async () => {
  const submitInvalidInquiry = (ip) => fetch(`${baseUrl}/api/contact`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": ip,
    },
    body: JSON.stringify({}),
  });

  for (let attempt = 0; attempt < 8; attempt += 1) {
    assert.equal((await submitInvalidInquiry("203.0.113.10")).status, 400);
  }
  assert.equal((await submitInvalidInquiry("203.0.113.10")).status, 429);
  assert.equal((await submitInvalidInquiry("203.0.113.11")).status, 400);
});

test("validates chat input and reports missing Groq configuration", async () => {
  const invalid = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "system", content: "invalid" }] }),
  });
  assert.equal(invalid.status, 400);

  const unconfigured = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "What do you build?" }] }),
  });
  assert.equal(unconfigured.status, 503);
  assert.match((await unconfigured.json()).error, /not configured/);
});

test("sends chat completions to Groq using the configured model", async () => {
  const originalFetch = global.fetch;
  const originalApiKey = process.env.GROQ_API_KEY;
  const originalModel = process.env.GROQ_MODEL;
  process.env.GROQ_API_KEY = "test-groq-api-key";
  process.env.GROQ_MODEL = "openai/gpt-oss-20b";
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer test-groq-api-key");
    const body = JSON.parse(options.body);
    assert.equal(body.model, "openai/gpt-oss-20b");
    assert.equal(body.max_completion_tokens, 500);
    return new Response(JSON.stringify({
      choices: [{ message: { content: "Let’s discuss your project." } }],
    }), { status: 200 });
  };

  try {
    const reply = await createChatReply([{ role: "user", content: "What do you build?" }]);
    assert.equal(reply, "Let’s discuss your project.");
  } finally {
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.GROQ_MODEL;
    else process.env.GROQ_MODEL = originalModel;
  }
});

test("protects image uploads and reports missing ImageKit configuration", async () => {
  const unauthorized = await fetch(`${baseUrl}/api/images/upload`, {
    method: "POST",
    headers: { Authorization: "Bearer wrong-token" },
  });
  assert.equal(unauthorized.status, 401);

  const invalidForm = new FormData();
  invalidForm.append("image", new Blob(["not an image"], { type: "image/png" }), "invalid.png");
  const invalidImage = await fetch(`${baseUrl}/api/images/upload`, {
    method: "POST",
    headers: { Authorization: "Bearer test-image-upload-token" },
    body: invalidForm,
  });
  assert.equal(invalidImage.status, 400);

  const form = new FormData();
  form.append("image", new Blob([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  ], { type: "image/png" }), "sample.png");
  const response = await fetch(`${baseUrl}/api/images/upload`, {
    method: "POST",
    headers: { Authorization: "Bearer test-image-upload-token" },
    body: form,
  });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /not configured/);
});
