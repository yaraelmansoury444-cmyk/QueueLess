const mongoose = require("mongoose");
const Business = require("../models/Business");
const Booking = require("../models/Booking");
const { todayInCairo } = require("../utils/dates");

// Finds a business and makes sure it belongs to the logged-in owner.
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

// Reads and checks the form fields. Returns { fields } or { error }.
function readBusinessFields(body) {
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const fields = {
    name: text(body.name),
    category: text(body.category),
    location: text(body.location),
    description: text(body.description),
    openingHours: text(body.openingHours)
  };
  if (!fields.name || !fields.category || !fields.location) {
    return { error: "Name, category and location are required" };
  }
  if (fields.name.length > 80 || fields.category.length > 50 || fields.location.length > 120) {
    return { error: "Name (80), category (50) or location (120) is too long" };
  }
  if (fields.description.length > 500 || fields.openingHours.length > 100) {
    return { error: "Description (500) or opening hours (100) is too long" };
  }

  // Services can come as a list or as "Haircut, Beard trim".
  const services = Array.isArray(body.services) ? body.services : String(body.services || "").split(",");
  fields.services = services.map(text).filter((s) => s !== "");
  if (fields.services.length > 20 || fields.services.some((s) => s.length > 40)) {
    return { error: "Up to 20 services, each at most 40 characters" };
  }

  const minutes = body.avgServiceMinutes === undefined || body.avgServiceMinutes === "" ? 10 : Number(body.avgServiceMinutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) {
    return { error: "Minutes per customer must be a whole number from 1 to 240" };
  }
  fields.avgServiceMinutes = minutes;

  if (body.maxQueueSize === undefined || body.maxQueueSize === "" || body.maxQueueSize === null) {
    fields.maxQueueSize = undefined; // no limit
  } else {
    const max = Number(body.maxQueueSize);
    if (!Number.isInteger(max) || max < 1 || max > 1000) {
      return { error: "Maximum queue size must be a whole number from 1 to 1000, or empty" };
    }
    fields.maxQueueSize = max;
  }

  if (body.isQueueOpen !== undefined) {
    fields.isQueueOpen = Boolean(body.isQueueOpen);
  }
  return { fields };
}

// GET /api/businesses/mine — the businesses of the logged-in owner
async function getMyBusinesses(req, res) {
  try {
    const businesses = await Business.find({ owner: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json(businesses);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// GET /api/businesses/:id — one business of the logged-in owner
async function getBusiness(req, res) {
  try {
    const business = await findOwnBusiness(req.params.id, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }
    res.status(200).json(business);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// POST /api/businesses  { name, category, location, description, openingHours, services,
//                         avgServiceMinutes, maxQueueSize, isQueueOpen }
async function createBusiness(req, res) {
  try {
    const { fields, error } = readBusinessFields(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }
    const business = await Business.create({ ...fields, owner: req.user.id });
    res.status(201).json(business);
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: err.message });
  }
}

// PUT /api/businesses/:id — update the owner's business
async function updateBusiness(req, res) {
  try {
    const business = await findOwnBusiness(req.params.id, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }
    const { fields, error } = readBusinessFields(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }
    business.set(fields);
    await business.save();
    res.status(200).json(business);
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: err.message });
  }
}

// PATCH /api/businesses/:id/queue — open or close the queue (switches it)
async function toggleQueue(req, res) {
  try {
    const business = await findOwnBusiness(req.params.id, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }
    business.isQueueOpen = business.isQueueOpen === false;
    await business.save();
    res.status(200).json(business);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// DELETE /api/businesses/:id — delete the owner's business.
// Not allowed while customers are still waiting or being served today or on a later day.
// Waiting bookings from past days have expired, so they do not block it.
async function deleteBusiness(req, res) {
  try {
    const business = await findOwnBusiness(req.params.id, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }
    const activeBookings = await Booking.countDocuments({
      business: business._id,
      status: { $in: ["waiting", "serving"] },
      queueDate: { $gte: todayInCairo() } // "YYYY-MM-DD" texts compare like dates
    });
    if (activeBookings > 0) {
      return res.status(400).json({
        message: `This business still has ${activeBookings} active booking(s). Serve or cancel them first.`
      });
    }
    // Keep the name on old bookings so customers' history still shows it.
    await Booking.updateMany(
      { business: business._id, businessName: { $exists: false } },
      { businessName: business.name }
    );
    await Business.findByIdAndDelete(business._id);
    res.status(200).json({ message: "Business deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { getMyBusinesses, getBusiness, createBusiness, updateBusiness, toggleQueue, deleteBusiness };
