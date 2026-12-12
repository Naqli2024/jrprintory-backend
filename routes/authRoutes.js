const express = require("express");

const {
  login,
  getUserDetailsByUserId,
  logout,
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Public route
router.post("/login", login);

// Protected routes
router.get("/user/:userId", protect, getUserDetailsByUserId);
router.post("/logout", protect, logout);

module.exports = router;
