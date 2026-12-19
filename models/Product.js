
const mongoose = require("mongoose");

const priceTierSchema = new mongoose.Schema(
  {
    minQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      trim: true,
    },

    type: {
      type: String,
      enum: ["MADE_TO_ORDER", "STOCKED"],
      required: true,
    },

    priceTiers: {
      type: [priceTierSchema],
      required: true,
      validate: {
        validator: function (tiers) {
          if (!tiers || tiers.length === 0) return false;

          const quantities = tiers.map((tier) => tier.minQuantity);

          return new Set(quantities).size === quantities.length;
        },
        message: "At least one price tier is required, with unique minimum quantities.",
      },
    },

    openingStock: {
      type: Number,
      default: 0,
      min: 0,
    },

    currentStock: {
      type: Number,
      default: 0,
      min: 0,
    },

    reorderLevel: {
      type: Number,
      default: 0,
      min: 0,
    },

    posStep: {
      type: Number,
      default: 1,
      min: 1,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

productSchema.index(
  { businessId: 1, name: 1, category: 1 },
  { unique: true }
);

const Product = mongoose.model("Product", productSchema);

module.exports = Product;
