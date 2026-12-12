
const mongoose = require("mongoose");

const roleSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
    },

    name: {
      type: String,
      required: true,
      enum: ["ADMIN", "ACCOUNTANT"],
      uppercase: true,
      trim: true,
    },

    permissions: {
      type: [String],
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate role names within the same business.
roleSchema.index(
  { businessId: 1, name: 1 },
  { unique: true }
);

const Role = mongoose.model("Role", roleSchema);

module.exports = Role;
