const Business = require("../models/Business");
const Booking = require("../models/Booking");

// Minutes we expect each customer ahead of you to take.
const MINUTES_PER_CUSTOMER = 10;

// GET /api/bookings/businesses?search=text — all businesses, optionally filtered by name or category
async function getBusinesses(req, res) {
  try {
    const filter = {};
    if (req.query.search) {
      // Escape symbols like ( or * so the search text is matched as plain text.
      const text = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const search = new RegExp(text, "i");
      filter.$or = [{ name: search }, { category: search }, { location: search }];
    }
    const businesses = await Business.find(filter).sort({ name: 1 });
    res.status(200).json(businesses);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// POST /api/bookings  { businessId } — the logged-in customer books a place in the queue
async function createBooking(req, res) {
  try {
    const { businessId } = req.body;
    const business = await Business.findById(businessId);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }

    // A customer can only hold one active place in the same queue.
    const alreadyBooked = await Booking.findOne({
      customer: req.user.id,
      business: business._id,
      status: { $in: ["waiting", "serving"] }
    });
    if (alreadyBooked) {
      return res.status(400).json({ message: "You are already in this queue" });
    }

    // The new queue number is one more than the highest number given out so far.
    const lastBooking = await Booking.findOne({ business: business._id }).sort({ queueNumber: -1 });
    const queueNumber = lastBooking ? lastBooking.queueNumber + 1 : 1;

    // Everyone still waiting is ahead of the new customer.
    const peopleAhead = await Booking.countDocuments({ business: business._id, status: "waiting" });

    const booking = await Booking.create({
      customer: req.user.id,
      business: business._id,
      queueNumber,
      status: "waiting",
      estimatedWaitingTime: peopleAhead * MINUTES_PER_CUSTOMER
    });
    res.status(201).json(booking);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { getBusinesses, createBooking };
