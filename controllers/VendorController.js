const mongoose = require("mongoose");
const Vendor = require("../models/Vendor");

// Submit a new vendor for Admin approval
const createVendor = async (req, res) => {
  try {
    const { businessName, contactPerson, city, country, gstNo } = req.body;

    if (!businessName || !contactPerson) {
      return res.status(400).json({
        success: false,
        message: "Business name and contact person are required.",
      });
    }

    if (!city && !country) {
      return res.status(400).json({
        success: false,
        message: "Please provide either city or country.",
      });
    }

    const vendor = await Vendor.create({
      businessId: req.user.businessId,
      businessName,
      contactPerson,
      city,
      country,
      gstNo,
      status: "PENDING",
    });

    return res.status(201).json({
      success: true,
      message: "Vendor submitted successfully for Admin approval.",
      data: vendor,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A vendor with this business name already exists.",
      });
    }

    console.error("Create Vendor Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit vendor.",
    });
  }
};

// Get all vendors belonging to the logged-in business
const getVendors = async (req, res) => {
  try {
    const { status } = req.query;

    const filter = {
      businessId: req.user.businessId,
    };

    if (status) {
      const allowedStatuses = ["PENDING", "APPROVED", "REJECTED", "INACTIVE"];

      if (!allowedStatuses.includes(status.toUpperCase())) {
        return res.status(400).json({
          success: false,
          message: "Invalid vendor status.",
        });
      }

      filter.status = status.toUpperCase();
    }

    const vendors = await Vendor.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: vendors.length,
      data: vendors,
    });
  } catch (error) {
    console.error("Get Vendors Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch vendors.",
    });
  }
};

// Approve vendor (Admin only)
const approveVendor = async (req, res) => {
  try {
    const { vendorId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vendor ID.",
      });
    }

    const vendor = await Vendor.findOne({
      _id: vendorId,
      businessId: req.user.businessId,
    });

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Vendor not found.",
      });
    }

    if (vendor.status !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: `Only pending vendors can be approved. Current status: ${vendor.status}.`,
      });
    }

    vendor.status = "APPROVED";
    vendor.approvedBy = req.user.userId;
    vendor.approvedAt = new Date();
    vendor.rejectionReason = "";

    await vendor.save();

    return res.status(200).json({
      success: true,
      message: "Vendor approved successfully.",
      data: vendor,
    });
  } catch (error) {
    console.error("Approve Vendor Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to approve vendor.",
    });
  }
};

// Reject vendor (Admin only)
const rejectVendor = async (req, res) => {
  try {
    const { vendorId } = req.params;
    const { rejectionReason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vendor ID.",
      });
    }

    const vendor = await Vendor.findOne({
      _id: vendorId,
      businessId: req.user.businessId,
    });

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Vendor not found.",
      });
    }

    if (vendor.status !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: `Only pending vendors can be rejected. Current status: ${vendor.status}.`,
      });
    }

    vendor.status = "REJECTED";
    vendor.rejectionReason = rejectionReason || "";

    await vendor.save();

    return res.status(200).json({
      success: true,
      message: "Vendor rejected successfully.",
      data: vendor,
    });
  } catch (error) {
    console.error("Reject Vendor Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reject vendor.",
    });
  }
};

module.exports = {
  createVendor,
  getVendors,
  approveVendor,
  rejectVendor,
};
