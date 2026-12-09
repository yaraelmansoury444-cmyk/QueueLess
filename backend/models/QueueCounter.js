const mongoose = require("mongoose");

// One counter per business per day. It hands out queue numbers 1, 2, 3...
// MongoDB increases "seq" in a single step ($inc), so two customers booking
// at the same moment can never get the same number.
const queueCounterSchema = new mongoose.Schema({
  business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true },
  queueDate: { type: String, required: true }, // "YYYY-MM-DD" (Cairo time)
  seq: { type: Number, default: 0 }
});

queueCounterSchema.index({ business: 1, queueDate: 1 }, { unique: true });

module.exports = mongoose.model("QueueCounter", queueCounterSchema);
