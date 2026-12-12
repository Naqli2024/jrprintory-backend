
const mongoose = require("mongoose");

const PurchaseOrder = require("../models/PurchaseOrder");
const Vendor = require("../models/Vendor");
const Product = require("../models/Product");
const StockMovement = require("../models/StockMovement");

// Generate sequential PO number for each business
const generatePONumber = async (businessId) => {
  const latestPO = await PurchaseOrder.findOne({
    businessId,
  })
    .sort({ createdAt: -1, _id: -1 })
    .select("poNumber");

  let nextNumber = 1;

  if (latestPO?.poNumber) {
    const match = latestPO.poNumber.match(/^PO-(\d+)$/);

    if (match) {
      nextNumber = Number(match[1]) + 1;
    }
  }

  return `PO-${String(nextNumber).padStart(4, "0")}`;
};

// Create / Raise Purchase Order
const createPurchaseOrder = async (req, res) => {
  try {
    const { vendorId, items, notes, status = "DRAFT" } = req.body;

    const businessId = req.user.businessId;

    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({
        success: false,
        message: "Valid vendor ID is required.",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product is required.",
      });
    }

    if (!["DRAFT", "RECEIVED"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid purchase order status.",
      });
    }

    // Check vendor belongs to this business and is approved
    const vendor = await Vendor.findOne({
      _id: vendorId,
      businessId,
      status: "APPROVED",
    });

    if (!vendor) {
      return res.status(400).json({
        success: false,
        message: "Vendor not found or not approved.",
      });
    }

    // Validate product IDs and duplicate entries
    const productIds = [];

    for (const item of items) {
      if (!mongoose.Types.ObjectId.isValid(item.productId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid product ID.",
        });
      }

      if (productIds.includes(item.productId.toString())) {
        return res.status(400).json({
          success: false,
          message: "Duplicate products are not allowed in one purchase order.",
        });
      }

      productIds.push(item.productId.toString());

      if (
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        !Number.isFinite(item.rate) ||
        item.rate < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Each product must have a valid quantity and purchase rate.",
        });
      }
    }

    // Fetch products belonging to the same business
    const products = await Product.find({
      _id: { $in: productIds },
      businessId,
      isActive: true,
    });

    if (products.length !== productIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more products were not found or are inactive.",
      });
    }

    // Prepare PO items using product master details
    let totalAmount = 0;

    const purchaseItems = items.map((item) => {
      const product = products.find(
        (p) => p._id.toString() === item.productId.toString()
      );

      const amount = item.quantity * item.rate;

      totalAmount += amount;

      return {
        productId: product._id,
        productName: product.name,
        quantity: item.quantity,
        receivedQuantity: 0,
        rate: item.rate,
        amount,
      };
    });

    // Generate sequential PO number
    const poNumber = await generatePONumber(businessId);

    const purchaseOrder = await PurchaseOrder.create({
      businessId,
      poNumber,
      vendorId,
      items: purchaseItems,
      totalAmount,
      status,
      notes: notes || "",
      createdBy: req.user.userId,
      receivedAt: status === "RECEIVED" ? new Date() : null,
    });

    return res.status(201).json({
      success: true,
      message:
        status === "DRAFT"
          ? "Purchase order saved as draft."
          : "Purchase order marked as received.",
      data: purchaseOrder,
    });
  } catch (error) {
    console.error("Create Purchase Order Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create purchase order.",
    });
  }
};

// Get all purchase orders
const getPurchaseOrders = async (req, res) => {
  try {
    const { status, vendorId } = req.query;

    const filter = {
      businessId: req.user.businessId,
    };

    if (status) {
      const allowedStatuses = [
        "DRAFT",
        "ISSUED",
        "PARTIALLY_RECEIVED",
        "FULLY_RECEIVED",
        "CANCELLED",
      ];

      if (!allowedStatuses.includes(status.toUpperCase())) {
        return res.status(400).json({
          success: false,
          message: "Invalid purchase order status.",
        });
      }

      filter.status = status.toUpperCase();
    }

    if (vendorId) {
      if (!mongoose.Types.ObjectId.isValid(vendorId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid vendor ID.",
        });
      }

      filter.vendorId = vendorId;
    }

    const purchaseOrders = await PurchaseOrder.find(filter)
      .populate("vendorId", "businessName contactPerson city country gstNo")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: purchaseOrders.length,
      data: purchaseOrders,
    });
  } catch (error) {
    console.error("Get Purchase Orders Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch purchase orders.",
    });
  }
};

// Get one purchase order
const getPurchaseOrderById = async (req, res) => {
  try {
    const { purchaseOrderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(purchaseOrderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid purchase order ID.",
      });
    }

    const purchaseOrder = await PurchaseOrder.findOne({
      _id: purchaseOrderId,
      businessId: req.user.businessId,
    }).populate("vendorId", "businessName contactPerson city country gstNo");

    if (!purchaseOrder) {
      return res.status(404).json({
        success: false,
        message: "Purchase order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: purchaseOrder,
    });
  } catch (error) {
    console.error("Get Purchase Order Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch purchase order.",
    });
  }
};


const updatePurchaseOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { vendorId, items, notes } = req.body;
    const businessId = req.user.businessId;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid purchase order ID.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({
        success: false,
        message: "Valid vendor ID is required.",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product is required.",
      });
    }

    const purchaseOrder = await PurchaseOrder.findOne({
      _id: id,
      businessId,
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        success: false,
        message: "Purchase order not found.",
      });
    }

    if (purchaseOrder.status !== "DRAFT") {
      return res.status(400).json({
        success: false,
        message: "Only draft purchase orders can be updated.",
      });
    }

    // Check vendor
    const vendor = await Vendor.findOne({
      _id: vendorId,
      businessId,
      status: "APPROVED",
    });

    if (!vendor) {
      return res.status(400).json({
        success: false,
        message: "Vendor not found or not approved.",
      });
    }

    // Validate products and duplicates
    const productIds = [];

    for (const item of items) {
      if (!mongoose.Types.ObjectId.isValid(item.productId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid product ID.",
        });
      }

      const productId = item.productId.toString();

      if (productIds.includes(productId)) {
        return res.status(400).json({
          success: false,
          message: "Duplicate products are not allowed.",
        });
      }

      productIds.push(productId);

      if (
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        !Number.isFinite(item.rate) ||
        item.rate < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid product quantity or purchase rate.",
        });
      }
    }

    // Fetch active products belonging to this business
    const products = await Product.find({
      _id: { $in: productIds },
      businessId,
      isActive: true,
    });

    if (products.length !== productIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more products were not found or are inactive.",
      });
    }

    let totalAmount = 0;

    const updatedItems = items.map((item) => {
      const product = products.find(
        (p) => p._id.toString() === item.productId.toString()
      );

      const amount = item.quantity * item.rate;

      totalAmount += amount;

      return {
        productId: product._id,
        productName: product.name,
        quantity: item.quantity,
        receivedQuantity: 0,
        rejectedQuantity: 0,
        acceptedQuantity: 0,
        rate: item.rate,
        amount,
      };
    });

    purchaseOrder.vendorId = vendorId;
    purchaseOrder.items = updatedItems;
    purchaseOrder.totalAmount = totalAmount;
    purchaseOrder.notes = notes || "";

    await purchaseOrder.save();

    return res.status(200).json({
      success: true,
      message: "Purchase order updated successfully.",
      data: purchaseOrder,
    });
  } catch (error) {
    console.error("Update Purchase Order Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update purchase order.",
    });
  }
};

// Cancel a purchase order
const cancelPurchaseOrder = async (req, res) => {
  try {
    const { purchaseOrderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(purchaseOrderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid purchase order ID.",
      });
    }

    const purchaseOrder = await PurchaseOrder.findOne({
      _id: purchaseOrderId,
      businessId: req.user.businessId,
    });

    if (!purchaseOrder) {
      return res.status(404).json({
        success: false,
        message: "Purchase order not found.",
      });
    }

    if (!["DRAFT", "ISSUED"].includes(purchaseOrder.status)) {
      return res.status(400).json({
        success: false,
        message: "Only draft or issued purchase orders can be cancelled.",
      });
    }

    purchaseOrder.status = "CANCELLED";
    await purchaseOrder.save();

    return res.status(200).json({
      success: true,
      message: "Purchase order cancelled successfully.",
      data: purchaseOrder,
    });
  } catch (error) {
    console.error("Cancel Purchase Order Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel purchase order.",
    });
  }
};

module.exports = {
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrderById,
  updatePurchaseOrder,
  cancelPurchaseOrder,
};
