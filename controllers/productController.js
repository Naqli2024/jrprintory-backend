const mongoose = require("mongoose");
const Product = require("../models/Product");

// Create a new product
const createProduct = async (req, res) => {
  try {
    const {
      name,
      category,
      type,
      priceTiers,
      openingStock = 0,
      reorderLevel = 0,
      posStep = 1,
    } = req.body;

    // Required field validation
    if (!name || !category || !type || !priceTiers) {
      return res.status(400).json({
        success: false,
        message: "Name, category, type and price tiers are required.",
      });
    }

    if (!["MADE_TO_ORDER", "STOCKED"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product type.",
      });
    }

    if (!Array.isArray(priceTiers) || priceTiers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one price tier is required.",
      });
    }

    // Validate price tiers
    for (const tier of priceTiers) {
      if (
        !Number.isFinite(tier.minQuantity) ||
        !Number.isFinite(tier.price) ||
        tier.minQuantity < 1 ||
        tier.price < 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Each price tier must have a valid minimum quantity and price.",
        });
      }
    }

    const quantities = priceTiers.map((tier) => tier.minQuantity);

    if (new Set(quantities).size !== quantities.length) {
      return res.status(400).json({
        success: false,
        message: "Price tier minimum quantities must be unique.",
      });
    }

    if (
      !Number.isFinite(openingStock) ||
      !Number.isFinite(reorderLevel) ||
      !Number.isFinite(posStep) ||
      openingStock < 0 ||
      reorderLevel < 0 ||
      posStep < 1
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Opening stock and reorder level must be non-negative, and POS step must be at least 1.",
      });
    }

    // Made-to-order products do not maintain stock
    const initialStock = type === "STOCKED" ? openingStock : 0;

    // Check duplicate product name + category within the same business
    const existingProduct = await Product.findOne({
      businessId: req.user.businessId,
      name: { $regex: `^${name.trim()}$`, $options: "i" },
      category: { $regex: `^${category.trim()}$`, $options: "i" },
    });

    if (existingProduct) {
      return res.status(409).json({
        success: false,
        message: "A product with this name and category already exists.",
      });
    }

    const product = await Product.create({
      businessId: req.user.businessId,
      name,
      category,
      type,
      priceTiers: priceTiers.sort((a, b) => a.minQuantity - b.minQuantity),
      openingStock: initialStock,
      currentStock: initialStock,
      reorderLevel,
      posStep,
      createdBy: req.user.userId,
    });

    return res.status(201).json({
      success: true,
      message: "Product created successfully.",
      data: product,
    });
  } catch (error) {
    console.error("Create Product Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create product.",
    });
  }
};

// Get products for the logged-in business
const getProducts = async (req, res) => {
  try {
    const { search, category, type, isActive } = req.query;

    const filter = {
      businessId: req.user.businessId,
    };

    if (category) {
      filter.category = category;
    }

    if (type) {
      const normalizedType = type.toUpperCase();

      if (!["MADE_TO_ORDER", "STOCKED"].includes(normalizedType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid product type filter.",
        });
      }

      filter.type = normalizedType;
    }

    if (isActive !== undefined) {
      if (!["true", "false"].includes(isActive)) {
        return res.status(400).json({
          success: false,
          message: "isActive must be true or false.",
        });
      }

      filter.isActive = isActive === "true";
    }

    if (search) {
      filter.name = { $regex: search, $options: "i" };
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    console.error("Get Products Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch products.",
    });
  }
};

// Get one product by ID
const getProductById = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID.",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      businessId: req.user.businessId,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.error("Get Product Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch product.",
    });
  }
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
};
