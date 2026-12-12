const ImageKit = require("@imagekit/nodejs");
const { toFile } = require("@imagekit/nodejs");

async function uploadImage(buffer, fileName) {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) {
    const error = new Error("ImageKit is not configured.");
    error.code = "IMAGEKIT_NOT_CONFIGURED";
    throw error;
  }

  const imageKit = new ImageKit({ privateKey });
  return imageKit.files.upload({
    file: await toFile(buffer, fileName),
    fileName,
    folder: "/construction-web",
    useUniqueFileName: true,
  });
}

module.exports = { uploadImage };
