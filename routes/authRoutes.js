const express = require("express");

const {
  login,
  getUserDetailsByUserId,
  logout,
  addUser,
  getPendingUsers,
  approveUser,
  rejectUser,
  getRoles
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Public route
router.post("/login", login);

// Protected routes
router.get("/user/:userId", protect, getUserDetailsByUserId);
router.post("/logout", protect, logout);

router.post("/add", protect, addUser);
router.get("/pending", protect, getPendingUsers);
router.patch("/:id/approve", protect, approveUser);
router.patch("/:id/reject", protect, rejectUser);

router.get("/roles", protect, getRoles);

module.exports = router;
