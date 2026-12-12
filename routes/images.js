const { createHash, timingSafeEqual } = require("node:crypto");
const express = require("express");
const multer = require("multer");
const { rateLimit } = require("express-rate-limit");
const { uploadImage } = require("../services/imageKitService");

const imageRouter = express.Router();
const maxImageSize = 5 * 1024 * 1024;
const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
const imageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many image uploads. Please try again later." },
});
const multipartUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageSize, files: 1, fields: 0, parts: 1 },
  fileFilter: (_req, file, callback) => callback(null, allowedMimeTypes.has(file.mimetype)),
});

function requireUploadToken(req, res, next) {
  const expectedToken = process.env.IMAGE_UPLOAD_TOKEN;
  if (!expectedToken) {
    return res.status(503).json({ error: "Image uploads are not configured." });
  }

  const match = /^Bearer ([^\s]+)$/.exec(req.get("authorization") || "");
  if (!match) return res.status(401).json({ error: "A valid upload token is required." });

  const expectedHash = createHash("sha256").update(expectedToken).digest();
  const providedHash = createHash("sha256").update(match[1]).digest();
  if (!timingSafeEqual(expectedHash, providedHash)) {
    return res.status(401).json({ error: "A valid upload token is required." });
  }

  return next();
}

function parseImageUpload(req, res, next) {
  multipartUpload.single("image")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      return res.status(tooLarge ? 413 : 400).json({
        error: tooLarge ? "Image must be 5 MB or smaller." : "Upload one image using the image field.",
      });
    }
    return next(error);
  });
}

function getImageType(buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { mimeType: "image/png", extension: "png" };
  }
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }
  if (buffer.length >= 6 && ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6))) {
    return { mimeType: "image/gif", extension: "gif" };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }
  return null;
}

function makeSafeFileName(originalName, extension) {
  const originalBase = originalName.replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "");
  const safeBase = originalBase.replace(/[^A-Za-z0-9.-]/g, "_").replace(/^[.-]+|[.-]+$/g, "").slice(0, 80);
  return `${safeBase || "image"}.${extension}`;
}

imageRouter.post("/", imageLimiter, requireUploadToken, parseImageUpload, async (req, res) => {
  if (!req.file || !allowedMimeTypes.has(req.file.mimetype)) {
    return res.status(400).json({ error: "Attach a JPEG, PNG, GIF, or WebP image in the image field." });
  }

  const imageType = getImageType(req.file.buffer);
  if (!imageType || imageType.mimeType !== req.file.mimetype) {
    return res.status(400).json({ error: "The uploaded file must contain a valid JPEG, PNG, GIF, or WebP image." });
  }

  try {
    const fileName = makeSafeFileName(req.file.originalname, imageType.extension);
    const uploaded = await uploadImage(req.file.buffer, fileName);
    return res.status(201).json({
      fileId: uploaded.fileId,
      name: uploaded.name,
      url: uploaded.url,
      filePath: uploaded.filePath,
      width: uploaded.width,
      height: uploaded.height,
      size: uploaded.size,
    });
  } catch (error) {
    if (error.code === "IMAGEKIT_NOT_CONFIGURED") {
      return res.status(503).json({ error: "Image uploads are not configured." });
    }
    console.error("ImageKit upload failed:", error.message);
    return res.status(502).json({ error: "Image storage is unavailable. Please try again later." });
  }
});

module.exports = { imageRouter };
