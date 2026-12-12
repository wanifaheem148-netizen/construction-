const fs = require("node:fs/promises");
const path = require("node:path");

async function saveInquiry(inquiry) {
  const filePath = path.resolve(process.env.CONTACTS_FILE || path.join(__dirname, "..", "data", "inquiries.jsonl"));
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.appendFile(filePath, `${JSON.stringify(inquiry)}\n`, { encoding: "utf8", mode: 0o600 });
}

module.exports = { saveInquiry };
