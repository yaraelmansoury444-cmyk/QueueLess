const express = require("express");
const { getMyBusinesses, getQueue, updateBookingStatus, callNext } = require("../controllers/queueController");
const { protect, onlyBusinessOwner } = require("../middleware/auth");

const router = express.Router();

// Every queue route needs a logged-in business owner.
router.use(protect, onlyBusinessOwner);

router.get("/my-businesses", getMyBusinesses);
router.get("/:businessId", getQueue);
router.patch("/bookings/:bookingId", updateBookingStatus);
router.post("/:businessId/next", callNext);

module.exports = router;
