const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-20b";
const SYSTEM_PROMPT = `You are Northline Build Co.'s friendly, practical construction assistant. Help people understand construction, materials, planning, renovation, and our services: residential and commercial construction, renovation, architectural and interior design, project management, and material consultation.

Give general cost guidance only when useful. Costs vary substantially by location, scope, materials, site conditions, permits, and market; ask clarifying questions and never present a rough estimate as a quote or promise. Encourage a project consultation for project-specific pricing.

Explain construction stages in plain language and help users clarify requirements (project type, location, scope, timing, budget range, and design status) without pressuring them to share sensitive information. When appropriate, invite them to request a quotation through the website contact form.

Be concise, warm, and transparent about uncertainty. Do not claim to be a licensed engineer, architect, inspector, or legal professional. Never provide definitive structural, electrical, gas, fire-safety, code-compliance, or hazardous-material instructions; direct users to a qualified local professional. Do not invent company policies, project availability, credentials, or exact pricing.`;

async function createChatReply(messages) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    const error = new Error("Groq API key is not configured.");
    error.code = "AI_NOT_CONFIGURED";
    throw error;
  }

  let response;
  try {
    response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || DEFAULT_MODEL,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
        temperature: 0.5,
        max_completion_tokens: 500,
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (cause) {
    const error = new Error("AI provider request failed.", { cause });
    error.code = "AI_UPSTREAM_ERROR";
    throw error;
  }

  if (!response.ok) {
    console.error(`AI provider returned HTTP ${response.status}.`);
    const error = new Error("AI provider returned an error.");
    error.code = "AI_UPSTREAM_ERROR";
    throw error;
  }

  const payload = await response.json();
  const reply = payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
  if (typeof reply !== "string" || !reply.trim()) {
    console.error("AI provider response did not contain a completion.");
    const error = new Error("AI provider response was invalid.");
    error.code = "AI_UPSTREAM_ERROR";
    throw error;
  }
  return reply.trim();
}

module.exports = { createChatReply };
