const express = require("express");

const {
  login,
  getUserDetailsByUserId,
  getLoggedInUser,
  logout,
  addUser,
  getPendingUsers,
  approveUser,
  rejectUser,
  getRoles,
  getAllUsers
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Public route
router.post("/login", login);

// Protected routes
router.get("/user/:userId", protect, getUserDetailsByUserId);
router.get("/me", protect, getLoggedInUser);
router.post("/logout", protect, logout);

router.post("/add", protect, addUser);
router.get("/pending", protect, getPendingUsers);
router.patch("/:id/approve", protect, approveUser);
router.patch("/:id/reject", protect, rejectUser);

router.get("/roles", protect, getRoles);

// Get all users (excluding ADMIN)
router.get("/users", protect, getAllUsers);

module.exports = router;
