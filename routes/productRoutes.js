
const express = require("express");
const router = express.Router();

const {
  createProduct,
  getProducts,
  getProductById,
} = require("../controllers/productController");

const { protect } = require("../middleware/authMiddleware");

const adminOnly = (req, res, next) => {
  if (req.user?.roleName !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Only Admin can create products.",
    });
  }

  next();
};

// Create product
router.post("/", protect, adminOnly, createProduct);

// Get all products
router.get("/", protect, getProducts);

// Get single product
router.get("/:productId", protect, getProductById);

module.exports = router;
