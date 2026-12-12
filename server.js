const path = require("node:path");
require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const { connectToDatabase } = require("./config/database");
const { chatRouter } = require("./routes/chat");
const { contactRouter } = require("./routes/contact");
const { imageRouter } = require("./routes/images");

const app = express();
const publicDirectory = path.join(__dirname, "public");

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https://images.unsplash.com", "https://ik.imagekit.io"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      upgradeInsecureRequests: null,
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(express.json({ limit: "20kb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/chat", chatRouter);
app.use("/api/contact", contactRouter);
app.use("/api/images/upload", imageRouter);
app.use(express.static(publicDirectory, { extensions: ["html"] }));

app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) return res.status(404).json({ error: "API endpoint not found." });
  next();
});

app.use((error, _req, res, _next) => {
  if (error.type === "entity.too.large") return res.status(413).json({ error: "Request is too large." });
  if (error instanceof SyntaxError && "body" in error) return res.status(400).json({ error: "Request body must be valid JSON." });
  console.error("Unhandled request error:", error);
  return res.status(500).json({ error: "An unexpected error occurred." });
});

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  async function startServer() {
    try {
      await connectToDatabase();
      app.listen(port, () => console.log(`Northline Build Co. is running at http://localhost:${port}`));
    } catch (error) {
      const details = error && typeof error === "object"
        ? {
            name: error.name,
            message: error.message || String(error),
            code: error.code,
            codeName: error.codeName,
          }
        : { message: String(error) };
      console.error(`MongoDB connection failed: ${JSON.stringify(details)}`);
      process.exitCode = 1;
    }
  }

  startServer();
}

module.exports = { app };
