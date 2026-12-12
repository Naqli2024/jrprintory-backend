
const mongoose = require("mongoose");

const purchaseOrderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    productName: {
      type: String,
      required: true,
      trim: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    // Cumulative quantity physically delivered
    receivedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Cumulative rejected quantity
    rejectedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Cumulative accepted quantity
    acceptedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    rate: {
      type: Number,
      required: true,
      min: 0,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

// Individual goods receipt history
const purchaseReceiptItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    deliveredQuantity: {
      type: Number,
      required: true,
      min: 1,
    },

    rejectedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    acceptedQuantity: {
      type: Number,
      required: true,
      min: 0,
    },

    rejectionReason: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { _id: false }
);

const purchaseReceiptSchema = new mongoose.Schema(
  {
    receivedAt: {
      type: Date,
      default: Date.now,
    },

    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },

    items: {
      type: [purchaseReceiptItemSchema],
      required: true,
    },
  },
  { timestamps: true }
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },

    poNumber: {
      type: String,
      required: true,
      trim: true,
    },

    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
    },

    items: {
      type: [purchaseOrderItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: "At least one product is required.",
      },
    },

    totalAmount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },

    status: {
      type: String,
      enum: [
        "DRAFT",
        "PARTIALLY_RECEIVED",
        "FULLY_RECEIVED",
        "CANCELLED",
      ],
      default: "DRAFT",
    },

    receipts: {
      type: [purchaseReceiptSchema],
      default: [],
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    receivedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

purchaseOrderSchema.index(
  { businessId: 1, poNumber: 1 },
  { unique: true }
);

const PurchaseOrder = mongoose.model(
  "PurchaseOrder",
  purchaseOrderSchema
);

module.exports = PurchaseOrder;
