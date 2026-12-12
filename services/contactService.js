const mongoose = require("mongoose");

const inquirySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true },
  phone: { type: String, default: "", trim: true },
  projectType: { type: String, required: true },
  message: { type: String, required: true, trim: true },
  submittedAt: { type: String, required: true },
});

const Inquiry = mongoose.models.Inquiry || mongoose.model("Inquiry", inquirySchema);

async function saveInquiry(inquiry) {
  return Inquiry.create(inquiry);
}

module.exports = { Inquiry, saveInquiry };
