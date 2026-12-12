
const express = require("express");
const router = express.Router();

const {
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrderById,
  cancelPurchaseOrder,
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

router.post("/", protect, adminOnly, createPurchaseOrder);

// router.post()

router.get("/", protect, getPurchaseOrders);

router.get("/:purchaseOrderId", protect, getPurchaseOrderById);

router.patch("/:purchaseOrderId/cancel", protect, adminOnly, cancelPurchaseOrder);

module.exports = router;
