const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  business: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Business",
    required: true
  },
  // Kept so the customer's history still shows the name if the business is deleted.
  businessName: { type: String },
  queueNumber: { type: Number, required: true },
  // The day of the queue, as "YYYY-MM-DD" in Cairo time. Numbers start at 1 every day.
  queueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  // When the booking was made.
  bookingDate: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ["waiting", "serving", "completed", "cancelled", "no-show"],
    default: "waiting"
  },
  cancelledBy: { type: String, enum: ["customer", "owner"] },
  // The estimate at the moment of booking. The live estimate is calculated
  // every time bookings are read (see utils/queueInfo.js).
  estimatedWaitingTime: { type: Number, default: 0 }
}, { timestamps: true });

// The same queue number can never be given twice in one business's queue on one day.
bookingSchema.index({ business: 1, queueDate: 1, queueNumber: 1 }, { unique: true });

// Only one customer can be "serving" in one business's queue on one day.
bookingSchema.index(
  { business: 1, queueDate: 1 },
  { unique: true, partialFilterExpression: { status: "serving" }, name: "one_serving_per_queue" }
);

module.exports = mongoose.model("Booking", bookingSchema);
