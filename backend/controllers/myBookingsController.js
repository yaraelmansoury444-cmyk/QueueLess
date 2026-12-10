const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Business = require("../models/Business");
const { checkBookingDate, todayInCairo } = require("../utils/dates");
const { takeQueueNumber, checkCanJoinQueue, withQueueInfo, isDuplicateKeyError } = require("../utils/queueInfo");

const FINAL = ["completed", "cancelled", "no-show"];

// A booking is expired when it is still "waiting" or "serving" but its day has passed.
function isExpired(booking) {
  return booking.queueDate < todayInCairo() && !FINAL.includes(booking.status);
}

// Finds a booking and makes sure it belongs to the logged-in customer.
// Returns the booking, or null if the ID is invalid, it does not exist, or it belongs to someone else.
async function findOwnBooking(bookingId, customerId) {
  if (!mongoose.isValidObjectId(bookingId)) {
    return null;
  }
  const booking = await Booking.findById(bookingId);
  if (!booking || String(booking.customer) !== String(customerId)) {
    return null;
  }
  return booking;
}

// GET /api/my-bookings — all bookings of the logged-in customer, newest day first.
// Active bookings also get live fields: nowServing, peopleAhead, estimatedWaitingTime.
async function getMyBookings(req, res) {
  try {
    const bookings = await Booking.find({ customer: req.user.id })
      .populate("business", "name location avgServiceMinutes")
      .sort({ queueDate: -1, queueNumber: 1 });

    const result = await Promise.all(
      bookings.map((booking) => withQueueInfo(booking, booking.business && booking.business.avgServiceMinutes))
    );
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// PATCH /api/my-bookings/:id  { queueDate } — move a waiting booking to another day.
// The booking joins the END of that day's queue, so it gets a new queue number.
async function updateMyBooking(req, res) {
  try {
    const booking = await findOwnBooking(req.params.id, req.user.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (booking.status !== "waiting") {
      return res.status(400).json({ message: "Only waiting bookings can be changed" });
    }
    const newDate = req.body.queueDate;
    const dateError = checkBookingDate(newDate);
    if (dateError) {
      return res.status(400).json({ message: dateError });
    }
    if (newDate === booking.queueDate) {
      return res.status(400).json({ message: "Your booking is already on that day" });
    }

    const business = await Business.findById(booking.business);
    if (!business) {
      return res.status(404).json({ message: "This business no longer exists" });
    }
    // Same rules as a new booking: queue open, no second booking that day, not full.
    const problem = await checkCanJoinQueue(business, newDate, req.user.id, booking._id);
    if (problem) {
      return res.status(problem.status).json({ message: problem.message });
    }

    booking.queueDate = newDate;
    booking.queueNumber = await takeQueueNumber(business._id, newDate);
    await booking.save();
    res.status(200).json(await withQueueInfo(booking, business.avgServiceMinutes));
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({ message: "That place was just taken. Please try again." });
    }
    res.status(500).json({ message: err.message });
  }
}

// PATCH /api/my-bookings/:id/cancel — cancel a booking that is still waiting
async function cancelMyBooking(req, res) {
  try {
    const booking = await findOwnBooking(req.params.id, req.user.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (booking.status !== "waiting") {
      return res.status(400).json({ message: "Only waiting bookings can be cancelled" });
    }
    booking.status = "cancelled";
    booking.cancelledBy = "customer";
    await booking.save();
    res.status(200).json(booking);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// DELETE /api/my-bookings/:id — remove a finished booking (completed, cancelled, no-show)
// or an expired one (its day has passed) from the history
async function deleteMyBooking(req, res) {
  try {
    const booking = await findOwnBooking(req.params.id, req.user.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (!FINAL.includes(booking.status) && !isExpired(booking)) {
      return res.status(400).json({ message: "Only finished bookings can be removed. Cancel it first." });
    }
    await Booking.findByIdAndDelete(booking._id);
    res.status(200).json({ message: "Booking removed" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { getMyBookings, updateMyBooking, cancelMyBooking, deleteMyBooking };
