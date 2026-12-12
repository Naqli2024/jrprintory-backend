const express = require("express");

const {
  createBusiness,
  activateBusiness,
  getBusinessDetailsByBusinessId,
} = require("../controllers/businessController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes
router.post("/create", createBusiness);
router.post("/activate", activateBusiness);

// Protected routes
router.get("/:businessId", protect, getBusinessDetailsByBusinessId);

module.exports = router;