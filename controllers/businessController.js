const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Business = require("../models/Business");
const Role = require("../models/Role");
const User = require("../models/User");

// POST: Create Business
const createBusiness = async (req, res) => {
  try {
    const {
      businessName,
      logo,
      address,
      mobileNumber,
      gstNo,
      adminName,
      userName,
      password,
    } = req.body;

    if (
      !businessName ||
      !address ||
      !mobileNumber ||
      !adminName ||
      !userName ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required business and admin details.",
      });
    }

    const normalizedUserName = userName.trim().toLowerCase();

    // Check whether username already belongs to an active user.
    const existingUser = await User.findOne({
      userName: normalizedUserName,
    });

    // Also check pending business registrations.
    const existingPendingBusiness = await Business.findOne({
      "adminDetails.userName": normalizedUserName,
    });

    if (existingUser || existingPendingBusiness) {
      return res.status(409).json({
        success: false,
        message: "Username already exists. Please use another username.",
      });
    }

    // Generate a six-digit activation OTP.
    const otp = crypto.randomInt(100000, 1000000).toString();

    // Hash the Admin password before temporarily storing it.
    const hashedPassword = await bcrypt.hash(password, 12);

    const business = await Business.create({
      businessName,
      logo: logo || "",
      address,
      mobileNumber,
      gstNo: gstNo || "",

      otp,
      otpExpiresAt: new Date(Date.now() + 15 * 60 * 1000),

      adminDetails: {
        name: adminName,
        userName: normalizedUserName,
        password: hashedPassword,
      },

      isActive: false,
    });

    try {
      // Automatically create both roles for this business.
      await Role.insertMany([
        {
          businessId: business._id,
          name: "ADMIN",
          permissions: ["*"],
        },
        {
          businessId: business._id,
          name: "ACCOUNTANT",
          permissions: [],
        },
      ]);
    } catch (roleError) {
      // Remove the business if role creation fails.
      await Business.findByIdAndDelete(business._id);
      throw roleError;
    }

    return res.status(201).json({
      success: true,
      message:
        "Business created successfully. Activate it using the database OTP.",
      businessId: business._id,
      isActive: business.isActive,
    });
  } catch (error) {
    console.error("Create Business Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "Business mobile number or another unique value already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create business.",
      error: error.message,
    });
  }
};

// POST: Activate Business
const activateBusiness = async (req, res) => {
  try {
    const { businessId, otp } = req.body;

    if (!businessId || !otp) {
      return res.status(400).json({
        success: false,
        message: "Business ID and OTP are required.",
      });
    }

    const business = await Business.findById(businessId).select(
      "+otp +otpExpiresAt +adminDetails.password",
    );

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found.",
      });
    }

    if (business.isActive) {
      return res.status(400).json({
        success: false,
        message: "Business is already activated.",
      });
    }

    if (!business.otp || business.otp !== String(otp).trim()) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
      });
    }

    if (
      !business.otpExpiresAt ||
      business.otpExpiresAt.getTime() < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired.",
      });
    }

    // Find this business's Admin role.
    const adminRole = await Role.findOne({
      businessId: business._id,
      name: "ADMIN",
      isActive: true,
    });

    if (!adminRole) {
      return res.status(500).json({
        success: false,
        message: "Admin role not found for this business.",
      });
    }

    const { name, userName, password } = business.adminDetails;

    if (!name || !userName || !password) {
      return res.status(400).json({
        success: false,
        message: "Admin registration details are incomplete.",
      });
    }

    // Create the Admin user. Password is already bcrypt-hashed.
    const adminUser = await User.create({
      businessId: business._id,
      roleId: adminRole._id,
      name,
      userName,
      password,
      isActive: true,
    });

    try {
      // Activate the business and remove temporary activation details.
      const activatedBusiness = await Business.findOneAndUpdate(
        {
          _id: business._id,
          isActive: false,
          otp: String(otp).trim(),
        },
        {
          $set: { isActive: true },
          $unset: {
            otp: "",
            otpExpiresAt: "",
            adminDetails: "",
          },
        },
        { new: true },
      );

      if (!activatedBusiness) {
        throw new Error("Business activation could not be completed.");
      }

      return res.status(200).json({
        success: true,
        message: "Business activated successfully. Admin account created.",
        business: {
          id: activatedBusiness._id,
          businessName: activatedBusiness.businessName,
          isActive: activatedBusiness.isActive,
        },
        admin: {
          id: adminUser._id,
          name: adminUser.name,
          userName: adminUser.userName,
        },
      });
    } catch (activationError) {
      // Avoid leaving an Admin user behind if activation fails.
      await User.findByIdAndDelete(adminUser._id);
      throw activationError;
    }
  } catch (error) {
    console.error("Activate Business Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this username already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Business activation failed.",
      error: error.message,
    });
  }
};

// GET: Business Details By Business ID
const getBusinessDetailsByBusinessId = async (req, res) => {
  try {
    const { businessId } = req.params;

    if (!mongoose.isValidObjectId(businessId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid business ID.",
      });
    }

    // Ensure the logged-in user belongs to this business.
    if (req.user.businessId.toString() !== businessId) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access this business.",
      });
    }

    const business = await Business.findById(businessId).select(
      "-adminDetails -otp -otpExpiresAt"
    );

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Business details fetched successfully.",
      business,
    });
  } catch (error) {
    console.error("Get Business Details Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch business details.",
      error: error.message,
    });
  }
};


module.exports = {
  createBusiness,
  activateBusiness,
  getBusinessDetailsByBusinessId,
};
