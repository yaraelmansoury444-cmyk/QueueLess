const Business = require("../models/Business");

// Finds a business and makes sure it belongs to the logged-in owner.
// Returns the business, or null if it does not exist or belongs to someone else.
async function findOwnBusiness(businessId, ownerId) {
  const business = await Business.findById(businessId);
  if (!business || String(business.owner) !== String(ownerId)) {
    return null;
  }
  return business;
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

// POST /api/businesses  { name, category, description, location, openingHours }
async function createBusiness(req, res) {
  try {
    const { name, category, description, location, openingHours } = req.body;
    if (!name || !category || !location) {
      return res.status(400).json({ message: "Name, category and location are required" });
    }
    const business = await Business.create({
      name,
      category,
      description,
      location,
      openingHours,
      owner: req.user.id
    });
    res.status(201).json(business);
  } catch (err) {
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
    const { name, category, description, location, openingHours } = req.body;
    if (!name || !category || !location) {
      return res.status(400).json({ message: "Name, category and location are required" });
    }
    business.name = name;
    business.category = category;
    business.description = description;
    business.location = location;
    business.openingHours = openingHours;
    await business.save();
    res.status(200).json(business);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// DELETE /api/businesses/:id — delete the owner's business
async function deleteBusiness(req, res) {
  try {
    const business = await findOwnBusiness(req.params.id, req.user.id);
    if (!business) {
      return res.status(404).json({ message: "Business not found" });
    }
    await Business.findByIdAndDelete(business._id);
    res.status(200).json({ message: "Business deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = { getMyBusinesses, getBusiness, createBusiness, updateBusiness, deleteBusiness };
