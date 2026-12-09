const mongoose = require("mongoose");

const businessSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  category: { type: String, required: true, trim: true, maxlength: 50 },
  description: { type: String, trim: true, maxlength: 500 },
  location: { type: String, required: true, trim: true, maxlength: 120 },
  openingHours: { type: String, trim: true, maxlength: 100 },
  services: [{ type: String, trim: true, maxlength: 40 }],
  // Customers can only book while the queue is open.
  isQueueOpen: { type: Boolean, default: true },
  // About how long one customer takes, used for the waiting-time estimate.
  avgServiceMinutes: { type: Number, min: 1, max: 240, default: 10 },
  // Optional: the most bookings allowed per day. Empty means no limit.
  maxQueueSize: { type: Number, min: 1, max: 1000 },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model("Business", businessSchema);
