const mongoose = require("mongoose");
const Business = require("../models/Business");
const Booking = require("../models/Booking");
const { todayInCairo, isDateString } = require("../utils/dates");

// Which status a booking may move to from its current status.
// completed, cancelled and no-show are final: they never change again.
const NEXT_STATUSES = {
  waiting: ["serving", "cancelled", "no-show"],
  serving: ["completed", "no-show"],
  completed: [],
  cancelled: [],
  "no-show": []
};

// Finds the business and makes sure the logged-in owner owns it.
// Returns the business, or null if the ID is invalid, it does not exist, or it belongs to someone else.
async function findOwnBusiness(businessId, ownerId) {
  if (!mongoose.isValidObjectId(businessId)) {
    return null;
  }
  const business = await Business.findById(businessId);
  if (!business || String(business.owner) !== String(ownerId)) {
    return null;
  }
  return business;
}

// GET /api/queue/my-businesses — the businesses of the logged-in owner, for the dropdown
async function getMyBusinesses(req, res) {
  try {
    const businesses = await Business.find({ owner: req.user.id }).sort({ name: 1 });
    res.status(200).json(businesses);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// GET /api/queue/:businessId?date=YYYY-MM-DD — one day's queue (today by default):
// the active bookings (waiting or serving) and simple counts for that day.
async function getQueue(req, res) {
  try {
    const business = await findOwnBusiness(req.params.businessId, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }
    const date = req.query.date || todayInCairo();
    if (!isDateString(date)) {
      return res.status(400).json({ message: "Date must look like YYYY-MM-DD" });
    }

    const dayBookings = await Booking.find({ business: business._id, queueDate: date })
      .populate("customer", "name email")
      .sort({ queueNumber: 1 });

    const queue = dayBookings.filter((b) => b.status === "waiting" || b.status === "serving");
    const serving = queue.find((b) => b.status === "serving");
    const count = (status) => dayBookings.filter((b) => b.status === status).length;

    res.status(200).json({
      date,
      isToday: date === todayInCairo(),
      nowServing: serving ? serving.queueNumber : null,
      queue,
      stats: {
        totalBooked: dayBookings.length,
        served: count("completed"),
        waiting: count("waiting"),
        noShows: count("no-show"),
        cancelled: count("cancelled")
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// PATCH /api/queue/bookings/:bookingId  { status } — the owner moves one booking to its next status.
// Rule for "serving": only one customer per queue at a time. If someone is already being
// served, the owner must complete them (or mark them no-show) first.
async function updateBookingStatus(req, res) {
  try {
    const { status } = req.body;
    if (!mongoose.isValidObjectId(req.params.bookingId)) {
      return res.status(404).json({ message: "Booking not found" });
    }
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    const business = await findOwnBusiness(booking.business, req.user.id);
    if (!business) {
      return res.status(403).json({ message: "This booking is not at your business" });
    }

    const allowed = NEXT_STATUSES[booking.status] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        message: allowed.length === 0
          ? `This booking is already ${booking.status} and cannot change`
          : `A ${booking.status} booking can only become: ${allowed.join(", ")}`
      });
    }

    if (status === "serving") {
      if (booking.queueDate !== todayInCairo()) {
        return res.status(400).json({ message: "You can only serve customers in today's queue" });
      }
      const current = await Booking.findOne({ business: business._id, queueDate: booking.queueDate, status: "serving" });
      if (current) {
        return res.status(409).json({
          message: `Number ${current.queueNumber} is being served. Complete it or mark it as no-show first.`
        });
      }
    }

    // Only update if nobody changed the booking in the meantime (its status is still the one we checked).
    const changes = { status };
    if (status === "cancelled") {
      changes.cancelledBy = "owner";
    }
    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: booking.status },
      changes,
      { new: true }
    );
    if (!updated) {
      return res.status(409).json({ message: "This booking was just changed. Please refresh." });
    }
    res.status(200).json(updated);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "Another customer is already being served" });
    }
    res.status(500).json({ message: err.message });
  }
}

// POST /api/queue/:businessId/next  { currentBookingId }
// Finishes the customer being served in TODAY's queue and calls the next one.
// currentBookingId is who the owner's page shows as "now serving" (or null). If the queue
// has already moved on (for example a double click), nothing happens, so no one is skipped.
async function callNext(req, res) {
  try {
    const business = await findOwnBusiness(req.params.businessId, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }
    const today = todayInCairo();
    const expectedId = req.body.currentBookingId || null;

    // 1. Check the page is up to date: the person it shows as served must really be the one.
    const current = await Booking.findOne({ business: business._id, queueDate: today, status: "serving" });
    if (String(current ? current._id : null) !== String(expectedId)) {
      return res.status(409).json({ message: "The queue has already moved on. Refreshing..." });
    }

    // 2. Finish the current customer, only if they are still being served.
    if (current) {
      const finished = await Booking.findOneAndUpdate(
        { _id: current._id, status: "serving" },
        { status: "completed" },
        { new: true }
      );
      if (!finished) {
        return res.status(409).json({ message: "The queue has already moved on. Refreshing..." });
      }
    }

    // 3. Call the waiting customer with the lowest number, in one step.
    const next = await Booking.findOneAndUpdate(
      { business: business._id, queueDate: today, status: "waiting" },
      { status: "serving" },
      { sort: { queueNumber: 1 }, new: true }
    );
    if (!next) {
      return res.status(200).json({ message: "Nobody is waiting in today's queue", booking: null });
    }
    res.status(200).json({ message: `Now serving number ${next.queueNumber}`, booking: next });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "The queue has already moved on. Refreshing..." });
    }
    res.status(500).json({ message: err.message });
  }
}

module.exports = { getMyBusinesses, getQueue, updateBookingStatus, callNext };
