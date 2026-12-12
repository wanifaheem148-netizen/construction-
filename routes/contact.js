const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { saveInquiry } = require("../services/contactService");

const contactRouter = express.Router();
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "We’ve received several requests from this connection. Please try again later." },
});

const allowedProjectTypes = new Set([
  "New home",
  "Renovation or extension",
  "Commercial space",
  "Design and planning",
  "Something else",
]);

function isValidEmail(email) {
  return typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

contactRouter.post("/", contactLimiter, async (req, res, next) => {
  const { name, email, phone = "", projectType, message } = req.body || {};
  const valid = typeof name === "string" && name.trim().length > 0 && name.length <= 100 &&
    isValidEmail(email) &&
    typeof phone === "string" && phone.length <= 30 &&
    allowedProjectTypes.has(projectType) &&
    typeof message === "string" && message.trim().length > 0 && message.length <= 3000;

  if (!valid) return res.status(400).json({ error: "Please provide a name, valid email, project type, and message. Check the field lengths and try again." });

  try {
    await saveInquiry({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      projectType,
      message: message.trim(),
      submittedAt: new Date().toISOString(),
    });
    return res.status(201).json({ message: "Your inquiry has been received." });
  } catch (error) {
    return next(error);
  }
});

module.exports = { contactRouter };
