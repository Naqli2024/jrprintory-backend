const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Business = require("../models/Business");
const Role = require("../models/Role");

// Helper: Check whether logged-in user is Admin
const checkAdmin = async (req, res) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
    return false;
  }

  const adminRole = await Role.findOne({
    _id: req.user.roleId,
    businessId: req.user.businessId,
    name: "ADMIN",
    isActive: true,
  });

  if (!adminRole) {
    res.status(403).json({
      success: false,
      message: "Only Admin can manage user accounts.",
    });
    return false;
  }

  return true;
};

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

// GET: Get Logged-in User Details
const getLoggedInUser = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.userId || req.user?.id;
    const businessId = req.user?.businessId;

    if (!userId || !businessId) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication details.",
      });
    }

    // Fetch logged-in user
    const user = await User.findOne({
      _id: userId,
      businessId,
      isActive: true,
    })
      .select("-password")
      .populate("roleId", "name permissions");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found or inactive.",
      });
    }

    // Fetch business details
    const business = await Business.findOne({
      _id: businessId,
      isActive: true,
    }).select("businessName logo address mobileNumber gstNo");

    if (!business) {
      return res.status(404).json({
        success: false,
        message: "Business not found or inactive.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Logged-in user details fetched successfully.",
      data: {
        user: {
          userId: user._id,
          name: user.name,
          userName: user.userName,
          role: user.roleId,
        },
        business: {
          businessId: business._id,
          businessName: business.businessName,
          logo: business.logo,
          address: business.address,
          mobileNumber: business.mobileNumber,
          gstNo: business.gstNo,
        },
      },
    });

  } catch (error) {
    console.error("Get Logged-in User Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch logged-in user details.",
    });
  }
};

const logout = async (req, res) => {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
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

// POST: Add User (Pending Admin Approval)
const addUser = async (req, res) => {
  try {
    if (!(await checkAdmin(req, res))) return;

    const { name, userName, password, roleId } = req.body;

    if (!name || !userName || !password || !roleId) {
      return res.status(400).json({
        success: false,
        message: "Name, username, password and role ID are required.",
      });
    }

    const normalizedUserName = userName.trim().toLowerCase();

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters.",
      });
    }

    if (!mongoose.isValidObjectId(roleId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role ID.",
      });
    }

    // Check whether username already exists.
    const existingUser = await User.findOne({
      userName: normalizedUserName,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Username already exists.",
      });
    }

    // Verify role belongs to the logged-in business.
    const role = await Role.findOne({
      _id: roleId,
      businessId: req.user.businessId,
      isActive: true,
    });

    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found or inactive.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const newUser = await User.create({
      businessId: req.user.businessId,
      roleId: role._id,
      name: name.trim(),
      userName: normalizedUserName,
      password: hashedPassword,

      isActive: false,
      approvalStatus: "PENDING",
      approvedBy: null,
      approvedAt: null,
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully. Waiting for Admin approval.",
      user: {
        id: newUser._id,
        name: newUser.name,
        userName: newUser.userName,
        roleId: role._id,
        roleName: role.name,
        approvalStatus: newUser.approvalStatus,
        isActive: newUser.isActive,
      },
    });
  } catch (error) {
    console.error("Add User Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Username already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create user.",
      error: error.message,
    });
  }
};

// GET: Get Pending Users
const getPendingUsers = async (req, res) => {
  try {
    if (!(await checkAdmin(req, res))) return;

    const users = await User.find({
      businessId: req.user.businessId,
      approvalStatus: "PENDING",
    })
      .select("-password")
      .populate("roleId", "name")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error("Get Pending Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch pending users.",
      error: error.message,
    });
  }
};

// PATCH: Approve User
const approveUser = async (req, res) => {
  try {
    if (!(await checkAdmin(req, res))) return;

    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    // Get logged-in Admin ID from authentication middleware.
    const adminId = req.user?._id || req.user?.userId || req.user?.id;

    if (!adminId || !mongoose.isValidObjectId(adminId)) {
      return res.status(401).json({
        success: false,
        message: "Admin user ID not found in authentication data.",
      });
    }

    const user = await User.findOneAndUpdate(
      {
        _id: id,
        businessId: req.user.businessId,
        approvalStatus: "PENDING",
        isActive: false,
      },
      {
        $set: {
          approvalStatus: "APPROVED",
          isActive: true,
          approvedBy: adminId,
          approvedAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
      },
    )
      .select("-password")
      .populate("roleId", "name")
      .populate("approvedBy", "name userName");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Pending user not found or already processed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User approved successfully. Account is now active.",
      user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to approve user.",
      error: error.message,
    });
  }
};

// PATCH: Reject User
const rejectUser = async (req, res) => {
  try {
    if (!(await checkAdmin(req, res))) return;

    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const user = await User.findOneAndUpdate(
      {
        _id: id,
        businessId: req.user.businessId,
        approvalStatus: "PENDING",
        isActive: false,
      },
      {
        $set: {
          approvalStatus: "REJECTED",
          isActive: false,
        },
      },
      { new: true, runValidators: true },
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Pending user not found or already processed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "User request rejected successfully.",
      user,
    });
  } catch (error) {
    console.error("Reject User Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reject user.",
      error: error.message,
    });
  }
};

// GET: Get Available Roles (Exclude ADMIN)
const getRoles = async (req, res) => {
  try {
    const roles = await Role.find({
      businessId: req.user.businessId,
      name: { $ne: "ADMIN" },
      isActive: true,
    })
      .select("_id name permissions")
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      count: roles.length,
      roles,
    });

  } catch (error) {
    console.error("Get Roles Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch roles.",
      error: error.message,
    });
  }
};

// GET: Get All Users (Exclude ADMIN and REJECTED users)
const getAllUsers = async (req, res) => {
  try {
    // Verify logged-in user is Admin.
    if (!(await checkAdmin(req, res))) return;

    const adminRoleIds = await Role.find({
      businessId: req.user.businessId,
      name: "ADMIN",
    }).distinct("_id");

    const users = await User.find({
      businessId: req.user.businessId,
      roleId: {
        $nin: adminRoleIds,
      },
      approvalStatus: {
        $ne: "REJECTED",
      },
    })
      .select("-password")
      .populate("roleId", "name permissions")
      .populate("approvedBy", "name userName")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });

  } catch (error) {
    console.error("Get All Users Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch users.",
      error: error.message,
    });
  }
};


module.exports = {
  login,
  getUserDetailsByUserId,
  getLoggedInUser,
  logout,
  addUser,
  getPendingUsers,
  approveUser,
  rejectUser,
  getRoles,
  getAllUsers
};
