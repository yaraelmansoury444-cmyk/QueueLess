const Booking = require("../models/Booking");

// Finds a booking and makes sure it belongs to the logged-in customer.
// Returns the booking, or null if it does not exist or belongs to someone else.
async function findOwnBooking(bookingId, customerId) {
  const booking = await Booking.findById(bookingId);
  if (!booking || String(booking.customer) !== String(customerId)) {
    return null;
  }
  return booking;
}

// GET /api/my-bookings — all bookings of the logged-in customer, newest first
async function getMyBookings(req, res) {
  try {
    const bookings = await Booking.find({ customer: req.user.id })
      .populate("business", "name location")
      .sort({ createdAt: -1 });
    res.status(200).json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// PATCH /api/my-bookings/:id  { bookingDate } — change the date of a booking that is still waiting
async function updateMyBooking(req, res) {
  try {
    const booking = await findOwnBooking(req.params.id, req.user.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (booking.status !== "waiting") {
      return res.status(400).json({ message: "Only waiting bookings can be changed" });
    }
    const { bookingDate } = req.body;
    if (!bookingDate || isNaN(new Date(bookingDate))) {
      return res.status(400).json({ message: "Please choose a valid date" });
    }
    booking.bookingDate = bookingDate;
    await booking.save();
    res.status(200).json(booking);
  } catch (err) {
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
    await booking.save();
    res.status(200).json(booking);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// DELETE /api/my-bookings/:id — remove a cancelled or completed booking from the history
async function deleteMyBooking(req, res) {
  try {
    const booking = await findOwnBooking(req.params.id, req.user.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    if (booking.status !== "cancelled" && booking.status !== "completed") {
      return res.status(400).json({ message: "Cancel the booking before removing it" });
    }
    await Booking.findByIdAndDelete(booking._id);
    res.status(200).json({ message: "Booking removed" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { getMyBookings, updateMyBooking, cancelMyBooking, deleteMyBooking };
