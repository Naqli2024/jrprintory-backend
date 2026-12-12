
const mongoose = require("mongoose");

const stockMovementSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },

    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    movementType: {
      type: String,
      enum: ["PURCHASE_RECEIPT"],
      required: true,
    },

    direction: {
      type: String,
      enum: ["IN"],
      default: "IN",
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    previousStock: {
      type: Number,
      required: true,
      min: 0,
    },

    newStock: {
      type: Number,
      required: true,
      min: 0,
    },

    referenceType: {
      type: String,
      enum: ["PURCHASE_ORDER"],
      required: true,
    },

    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    referenceNumber: {
      type: String,
      required: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

stockMovementSchema.index({
  businessId: 1,
  productId: 1,
  createdAt: -1,
});

stockMovementSchema.index({
  referenceId: 1,
  movementType: 1,
});

const StockMovement = mongoose.model(
  "StockMovement",
  stockMovementSchema
);

module.exports = StockMovement;
