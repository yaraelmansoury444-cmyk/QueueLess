const express = require("express");
const {
  getMyBusinesses,
  getBusiness,
  createBusiness,
  updateBusiness,
  deleteBusiness
} = require("../controllers/businessController");
const { protect, onlyBusinessOwner } = require("../middleware/auth");

const router = express.Router();

// Every route here needs a logged-in business owner.
router.use(protect, onlyBusinessOwner);

router.get("/mine", getMyBusinesses);
router.get("/:id", getBusiness);
router.post("/", createBusiness);
router.put("/:id", updateBusiness);
router.delete("/:id", deleteBusiness);

module.exports = router;
