const express = require("express");
const {
  getMyBookings,
  updateMyBooking,
  cancelMyBooking,
  deleteMyBooking
} = require("../controllers/myBookingsController");
const { protect, onlyCustomer } = require("../middleware/auth");

const router = express.Router();

// Every route here needs a logged-in customer.
router.use(protect, onlyCustomer);

router.get("/", getMyBookings);
router.patch("/:id", updateMyBooking);
router.patch("/:id/cancel", cancelMyBooking);
router.delete("/:id", deleteMyBooking);

module.exports = router;
