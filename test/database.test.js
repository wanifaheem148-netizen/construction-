const assert = require("node:assert/strict");
const { test } = require("node:test");
const mongoose = require("mongoose");
const { connectToDatabase } = require("../config/database");

test("reports missing MongoDB configuration without attempting a connection", async () => {
  const originalUri = process.env.MONGODB_URI;
  const originalConnect = mongoose.connect;
  let connectionAttempted = false;
  delete process.env.MONGODB_URI;
  mongoose.connect = async () => {
    connectionAttempted = true;
  };

  try {
    await assert.rejects(connectToDatabase(), /MONGODB_URI is required/);
    assert.equal(connectionAttempted, false);
  } finally {
    mongoose.connect = originalConnect;
    if (originalUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = originalUri;
  }
});
