
const express = require("express");
const router = express.Router();

const {
  createVendor,
  getVendors,
  approveVendor,
  rejectVendor,
} = require("../controllers/VendorController");

const { protect } = require("../middleware/authMiddleware");

// Check whether the logged-in user is Admin
const adminOnly = (req, res, next) => {
  if (req.user?.roleName !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Only Admin can perform this action.",
    });
  }

  next();
};

// Submit vendor for approval
router.post("/", protect, createVendor);

// Get vendors
router.get("/", protect, getVendors);

// Admin approval
router.patch("/:vendorId/approve", protect, adminOnly, approveVendor);

// Admin rejection
router.patch("/:vendorId/reject", protect, adminOnly, rejectVendor);

module.exports = router;
