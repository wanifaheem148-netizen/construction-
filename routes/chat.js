const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { createChatReply } = require("../services/aiService");

const chatRouter = express.Router();
const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "You’ve sent several messages. Please wait a few minutes and try again." },
});

chatRouter.post("/", chatLimiter, async (req, res, next) => {
  const messages = req.body && req.body.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12) {
    return res.status(400).json({ error: "Send between 1 and 12 chat messages." });
  }

  const validMessages = messages.every((message) =>
    message &&
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string" &&
    message.content.trim().length > 0 &&
    message.content.length <= 2000
  );
  if (!validMessages || messages[messages.length - 1].role !== "user") {
    return res.status(400).json({ error: "Chat messages must contain valid user and assistant text, ending with a user message." });
  }

  try {
    const reply = await createChatReply(messages);
    return res.json({ reply });
  } catch (error) {
    if (error.code === "AI_NOT_CONFIGURED") return res.status(503).json({ error: "The AI assistant is not configured yet. Please contact our team using the form." });
    if (error.code === "AI_UPSTREAM_ERROR") return res.status(502).json({ error: "The assistant couldn't respond just now. Please try again in a moment." });
    return next(error);
  }
});

module.exports = { chatRouter };
