const { dbCategories, dbProducts } = require("../db/config");
const { logError } = require("../utils/logger");
const { v4: uuid } = require("uuid");

const createCategory = async (req, res) => {
  try {
    // A nameless category would break the category list/search, so it is rejected up front
    if (!String(req.body.categoryName ?? "").trim()) {
      return res.status(400).json({ message: "Category name is required" });
    }
    const newCategory = {
      _id: uuid(),
      name: String(req.body.categoryName).trim(),
      productCount: 0,
      createdBy: req.user._id,
      createdAt: new Date().toISOString(),
    };

    if (req.user.role !== "admin") {
      newCategory.admin = req.user.adminId;
    }

    await dbCategories.put(newCategory);

    res.status(201).json({
      message: "Category created successfully",
      category: newCategory,
    });
  } catch (err) {
    logError("CATEGORY CONTROLLER - CREATE CATEGORY: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error creating category", error: err.message });
  }
};

const getCategories = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const page = parseInt(req.query.page) || 0; // Current page
    const rows = parseInt(req.query.rows) || 10; // Rows per page
    const sortField = req.query.sortField || "name"; // Default sort field
    const sortOrder = req.query.sortOrder === "1" ? 1 : -1; // 1 for ascending, -1 for descending
    const filter = req.query.filter?.toLowerCase() || ""; // Global filter value

    // Fetch categories with pagination
    const result = await dbCategories.query("categories/byAdminOrStaff", {
      key: key,
      include_docs: true,
    });

    // Query the countByCategory view to get product counts
    const productCountsResult = await dbProducts.query("products/countByCategory", {
      group: true,
    });

    const productCounts = productCountsResult.rows.reduce((acc, row) => {
      acc[row.key] = row.value;
      return acc;
    }, {});

    // Map categories and attach product counts
    let categories = result.rows.map((row) => {
      const category = row.doc;
      category.productCount = productCounts[category._id] || 0;
      return category;
    });

    // Apply global filter
    if (filter) {
      categories = categories.filter(
        (category) =>
          (category.name || "").toLowerCase().includes(filter) ||
          category.productCount.toString().includes(filter)
      );
    }

    // Sort categories based on sortField and sortOrder
    categories = categories.sort((a, b) => {
      const aValue = a[sortField]?.toString().toLowerCase() || "";
      const bValue = b[sortField]?.toString().toLowerCase() || "";

      if (aValue < bValue) return -1 * sortOrder;
      if (aValue > bValue) return 1 * sortOrder;
      return 0;
    });

    // Paginate sorted and filtered categories
    const paginatedCategories = categories.slice(page * rows, (page + 1) * rows);

    res.status(200).json({
      categories: paginatedCategories,
      totalCategories: categories.length, // Total categories after filtering
    });
  } catch (err) {
    logError("Error fetching categories:", err);
    console.error("Error fetching categories:", err);
    res.status(500).json({ message: "Error fetching categories", error: err.message });
  }
};

const getCategoryById = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const categoryId = req.params.id;

    const result = await dbCategories.query("categories/byUserIdAndId", {
      key: [key, categoryId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Category not found" });
    }

    const category = result.rows[0].doc;
    res.status(200).json({ category });
  } catch (err) {
    logError("CATEGORY CONTROLLER - GET CATEGORY BY ID: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error fetching category", error: err.message });
  }
};

const editCategory = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const categoryId = req.params.id;

    // 1. Get and update the category itself
    const result = await dbCategories.query("categories/byUserIdAndId", {
      key: [key, categoryId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Category not found" });
    }

    const category = result.rows[0].doc;

    const updatedCategory = {
      ...category,
      name: req.body.categoryName || category.name,
      _rev: category._rev,
      updatedAt: new Date().toISOString(),
    };

    await dbCategories.put(updatedCategory);

    // 2. Find all products with this category and update their embedded category object
    const productsResult = await dbProducts.query("products/byUserIdAndCategoryId", {
      key: [key, categoryId],
      include_docs: true,
    });

    if (productsResult.rows.length > 0) {
      // Build new embedded category object
      const newEmbedded = {
        id: updatedCategory._id,
        name: updatedCategory.name,
        productCount: updatedCategory.productCount,
        createdAt: updatedCategory.createdAt,
      };
      // Prepare bulk updates
      const updatedProducts = productsResult.rows.map(row => {
        const p = row.doc;
        return {
          ...p,
          category: newEmbedded,
          _rev: p._rev,
          updatedAt: new Date().toISOString(),
        };
      });

      await dbProducts.bulkDocs(updatedProducts);
    }

    res.status(200).json({
      message: "Category updated successfully",
      category: updatedCategory,
      updatedProducts: productsResult.rows.length,
    });
  } catch (err) {
    logError("CATEGORY CONTROLLER - EDIT CATEGORY: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error editing category", error: err.message });
  }
};

const deleteCategory = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const categoryId = req.params.id;

    // Fetch the category to ensure it exists and belongs to the user/admin
    const result = await dbCategories.query("categories/byUserIdAndId", {
      key: [key, categoryId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Category not found" });
    }

    const category = result.rows[0].doc;

    // Check product count for the category
    const productCountResult = await dbProducts.query(
      "products/countByCategory",
      {
        group: true,
        key: categoryId, // Specific key for this category
      }
    );

    const productCount =
      productCountResult.rows.length > 0
        ? productCountResult.rows[0].value
        : 0;

    if (productCount > 0) {
      return res.status(400).json({
        message: `Category cannot be deleted as it has ${productCount} product(s) assigned to it.`,
      });
    }

    // Proceed to delete the category if no products are assigned
    await dbCategories.remove(category);

    res.status(200).json({ message: "Category deleted successfully." });
  } catch (err) {
    logError("CATEGORY CONTROLLER - DELETE CATEGORY: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error deleting category", error: err.message });
  }
};

module.exports = {
  createCategory,
  getCategories,
  getCategoryById,
  editCategory,
  deleteCategory,
};
