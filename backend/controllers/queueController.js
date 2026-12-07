const Business = require("../models/Business");
const Booking = require("../models/Booking");

// Finds the business and makes sure the logged-in owner owns it.
// Returns the business, or null if it does not exist or belongs to someone else.
async function findOwnBusiness(businessId, ownerId) {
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

// GET /api/queue/:businessId — the current queue: bookings that are waiting or being served
async function getQueue(req, res) {
  try {
    const business = await findOwnBusiness(req.params.businessId, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }
    const bookings = await Booking.find({
      business: business._id,
      status: { $in: ["waiting", "serving"] }
    })
      .populate("customer", "name email")
      .sort({ queueNumber: 1 });
    res.status(200).json(bookings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// PATCH /api/queue/bookings/:bookingId  { status } — the owner changes one booking's status
async function updateBookingStatus(req, res) {
  try {
    const { status } = req.body;
    const allowed = ["waiting", "serving", "completed", "cancelled"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: "Status must be waiting, serving, completed or cancelled" });
    }
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      return res.status(404).json({ message: "Booking not found" });
    }
    const business = await findOwnBusiness(booking.business, req.user.id);
    if (!business) {
      return res.status(403).json({ message: "This booking is not at your business" });
    }
    booking.status = status;
    await booking.save();
    res.status(200).json(booking);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// POST /api/queue/:businessId/next — finish the customer being served and call the next one
async function callNext(req, res) {
  try {
    const business = await findOwnBusiness(req.params.businessId, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }

    // 1. Whoever is being served now is done.
    await Booking.updateMany(
      { business: business._id, status: "serving" },
      { status: "completed" }
    );

    // 2. The waiting customer with the smallest queue number is next.
    const next = await Booking.findOne({ business: business._id, status: "waiting" })
      .sort({ queueNumber: 1 });
    if (!next) {
      return res.status(200).json({ message: "The queue is empty", booking: null });
    }
    next.status = "serving";
    await next.save();
    res.status(200).json({ message: `Now serving number ${next.queueNumber}`, booking: next });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { getMyBusinesses, getQueue, updateBookingStatus, callNext };
