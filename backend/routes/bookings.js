const express = require("express");
const { getBusinesses, createBooking } = require("../controllers/bookingController");
const { protect, onlyCustomer } = require("../middleware/auth");

const router = express.Router();

// Every route here needs a logged-in customer.
router.use(protect, onlyCustomer);

router.get("/businesses", getBusinesses);
router.post("/", createBooking);

module.exports = router;
