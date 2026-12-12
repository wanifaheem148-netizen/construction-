const mongoose = require("mongoose");

async function connectToDatabase() {
  const uri = process.env.MONGODB_URI || "MONGODB_URI";
  await mongoose.connect(uri);
}

module.exports = { connectToDatabase };
