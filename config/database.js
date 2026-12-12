const mongoose = require("mongoose");

async function connectToDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is required to connect to the database.");
  }

  await mongoose.connect(uri);
}

module.exports = { connectToDatabase };
