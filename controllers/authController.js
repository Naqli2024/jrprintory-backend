const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Business = require("../models/Business");

const login = async (req, res) => {
  try {
    const { userName, password } = req.body;

    if (!userName || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required.",
      });
    }

    const normalizedUserName = userName.trim().toLowerCase();

    const user = await User.findOne({
      userName: normalizedUserName,
    })
      .select("+password")
      .populate("roleId", "name permissions");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your user account is inactive.",
      });
    }

    const business = await Business.findOne({
      _id: user.businessId,
      isActive: true,
    });

    if (!business) {
      return res.status(403).json({
        success: false,
        message: "Your business is inactive.",
      });
    }

    if (!user.roleId || !user.roleId.name) {
      return res.status(403).json({
        success: false,
        message: "User role is not available.",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password.",
      });
    }

    const token = jwt.sign(
      {
        userId: user._id,
        businessId: user.businessId,
        roleId: user.roleId._id,
        roleName: user.roleId.name,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1d",
      },
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 24 * 60 * 60 * 1000,
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      user: {
        id: user._id,
        name: user.name,
        userName: user.userName,
        businessId: user.businessId,
        role: user.roleId.name,
        permissions: user.roleId.permissions,
      },
    });
  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed.",
      error: error.message,
    });
  }
};

// GET: User Details By User ID
const getUserDetailsByUserId = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    // A user can only fetch their own account details.
    if (req.user.userId.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access this user.",
      });
    }

    const user = await User.findOne({
      _id: userId,
      businessId: req.user.businessId,
    })
      .select("-password")
      .populate("roleId", "name permissions")
      .populate("businessId", "businessName logo address mobileNumber gstNo");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User details fetched successfully.",
      user,
    });
  } catch (error) {
    console.error("Get User Details Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user details.",
      error: error.message,
    });
  }
};

const logout = async (req, res) => {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite:
        process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Logout successful.",
    });
  } catch (error) {
    console.error("Logout Error:", error);

    return res.status(500).json({
      success: false,
      message: "Logout failed.",
      error: error.message,
    });
  }
};

module.exports = {
  login,
  getUserDetailsByUserId,
  logout,
};
