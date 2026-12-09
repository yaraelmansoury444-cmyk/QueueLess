const mongoose = require("mongoose");
const Business = require("../models/Business");
const Booking = require("../models/Booking");
const { todayInCairo, checkBookingDate } = require("../utils/dates");
const { takeQueueNumber, checkCanJoinQueue, withQueueInfo, isDuplicateKeyError } = require("../utils/queueInfo");

// GET /api/bookings/businesses?search=text — all businesses, optionally filtered,
// with whether their queue is open and how many people are waiting today.
async function getBusinesses(req, res) {
  try {
    const filter = {};
    if (req.query.search) {
      // Escape symbols like ( or * so the search text is matched as plain text.
      const text = String(req.query.search).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const search = new RegExp(text, "i");
      filter.$or = [{ name: search }, { category: search }, { location: search }];
    }
    const businesses = await Business.find(filter).sort({ name: 1 }).lean();

    const today = todayInCairo();
    const withCounts = await Promise.all(
      businesses.map(async (business) => {
        const waitingToday = await Booking.countDocuments({ business: business._id, queueDate: today, status: "waiting" });
        return { ...business, isQueueOpen: business.isQueueOpen !== false, waitingToday };
      })
    );
    res.status(200).json(withCounts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// POST /api/bookings  { businessId, queueDate? } — the logged-in customer books a place.
// queueDate is "YYYY-MM-DD"; today (Cairo time) when it is not given.
async function createBooking(req, res) {
  try {
    const { businessId } = req.body;
    if (!mongoose.isValidObjectId(businessId)) {
      return res.status(400).json({ message: "Please choose a valid business" });
    }
    const queueDate = req.body.queueDate || todayInCairo();
    const dateError = checkBookingDate(queueDate);
    if (dateError) {
      return res.status(400).json({ message: dateError });
    }

    const business = await Business.findById(businessId);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }

    // Closed queue, already booked that day, or full queue.
    const problem = await checkCanJoinQueue(business, queueDate, req.user.id);
    if (problem) {
      return res.status(problem.status).json({ message: problem.message });
    }

    const queueNumber = await takeQueueNumber(business._id, queueDate);
    const booking = await Booking.create({
      customer: req.user.id,
      business: business._id,
      businessName: business.name,
      queueNumber,
      queueDate,
      status: "waiting"
    });

    const result = await withQueueInfo(booking, business.avgServiceMinutes);
    // Keep the estimate from the moment of booking on the record as well.
    booking.estimatedWaitingTime = result.estimatedWaitingTime;
    await booking.save();
    res.status(201).json({ ...result, businessName: business.name });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return res.status(409).json({ message: "That place was just taken. Please try again." });
    }
    res.status(500).json({ message: err.message });
  }
}

module.exports = { getBusinesses, createBooking };
