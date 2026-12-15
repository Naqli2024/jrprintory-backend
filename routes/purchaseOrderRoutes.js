const express = require("express");
const router = express.Router();

const {
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrderById,
  cancelPurchaseOrder,
  updatePurchaseOrder,
  receivePurchaseOrder,
} = require("../controllers/purchaseOrderController");

const { protect } = require("../middleware/authMiddleware");

const adminOnly = (req, res, next) => {
  if (req.user?.roleName !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Only Admin can manage purchase orders.",
    });
  }

  next();
};

// Create Purchase Order
router.post("/", protect, adminOnly, createPurchaseOrder);

// Update Draft Purchase Order
router.put("/:purchaseOrderId", protect, adminOnly, updatePurchaseOrder);

// Receive Goods against Purchase Order
router.post(
  "/:purchaseOrderId/receive",
  protect,
  adminOnly,
  receivePurchaseOrder,
);

// Get all Purchase Orders
router.get("/", protect, getPurchaseOrders);

// Get Purchase Order by ID
router.get("/:purchaseOrderId", protect, getPurchaseOrderById);

// Cancel Purchase Order
router.patch(
  "/:purchaseOrderId/cancel",
  protect,
  adminOnly,
  cancelPurchaseOrder,
);

module.exports = router;
