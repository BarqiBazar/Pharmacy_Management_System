const { dbCategories, dbProducts, dbStock } = require("../db/config");
const { logError } = require("../utils/logger");
const { v4: uuid } = require("uuid");

const createProduct = async (req, res) => {
  try {
    const category_id = req.body.category_id;
    const userId = req.user.role === "admin" ? req.user._id : req.user.adminId;

    // Always fetch and embed the full category object!
    const categoryResult = await dbCategories.query(
      "categories/byUserIdAndId",
      {
        key: [userId, category_id],
        include_docs: true,
      }
    );

    if (categoryResult.rows.length === 0) {
      return res.status(404).json({
        message: "Category not found or not associated with this user.",
      });
    }

    const catDoc = categoryResult.rows[0].doc;
    const embeddedCategory = {
      id: catDoc._id,
      name: catDoc.name,
      productCount: catDoc.productCount,
      createdAt: catDoc.createdAt,
    };

    const newProduct = {
      _id: uuid(),
      name: req.body.name,
      nameKey: req.body.name?.toLowerCase().replace(/\s+/g, '').trim(),
      category_id: category_id ?? "",
      category: embeddedCategory, // <--- denormalized field!
      formula: req.body.formula ?? "",            // generic name / salt
      company: req.body.company ?? "",            // manufacturer
      packing: req.body.packing ?? 0,
      doses: req.body.doses ?? "",
      shelfNumber: req.body.shelfNumber ?? "",    // rack / shelf location
      strength: req.body.strength ?? "",          // pharmacy: e.g. "500mg"
      dosageForm: req.body.dosageForm ?? "",      // pharmacy: tablet/syrup/injection...
      scheduleFlag: req.body.scheduleFlag ?? false, // pharmacy: prescription-required
      barcode: (req.body.barcode ?? "").toString().trim(), // scanned barcode / QR value (optional)
      uses: req.body.uses ?? "",
      sideEffects: req.body.sideEffects ?? "",
      createdBy: req.user._id,
      createdAt: new Date().toISOString(),
    };
    if (req.user.role !== "admin") {
      newProduct.admin = req.user.adminId;
    }

    await dbProducts.put(newProduct);

    res.status(201).json({
      message: "Product created successfully"
    });
  } catch (err) {
    logError("PRODUCT CONTROLLER - CREATE PRODUCT: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error creating product",
      error: err.message,
    });
  }
};
//
// Fixed CSV Export Function
const getCSVProducts = async (req, res) => {
  try {
    const userId = req.user.role === "admin" ? req.user._id : req.user.adminId;
    const rowsParam = req.query.rows;

    let limit = null;
    if (rowsParam && rowsParam !== "all") {
      const parsed = parseInt(rowsParam);
      if (!isNaN(parsed) && parsed > 0) {
        limit = parsed;
      }
    }

    // Fetch all products for the given user/admin with no CouchDB limit
    const result = await dbProducts.query("products/byAdminOrStaff", {
      key: userId,
      include_docs: true,
      // Remove any default CouchDB limits
    });

    let products = result.rows.map((row) => row.doc);
    const totalProducts = products.length;

    // Apply JavaScript limit if requested
    if (limit !== null && limit > 0) {
      products = products.slice(0, limit);
    }

    return res.status(200).json({
      products,
      totalProducts,
    });
  } catch (err) {
    console.error("Error fetching CSV products:", err);
    if (err.reason === "missing" || err.reason === "deleted") {
      logError("Product missing or deleted");
      return res.status(404).json({ message: "Product not found" });
    }
    res.status(500).json({ error: "Error fetching products." });
  }
};

// Fixed CSV Import Function  
// Simplified CSV Import Function - Import Everything
const importCSVProducts = async (req, res) => {
  try {
    const userId = req.user.role === "admin" ? req.user._id : req.user.adminId;
    const uploaderId = req.user._id;
    const rows = req.body.products;//actual imported data
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ message: "CSV is empty or malformed." });
    }

    const imported = [];
    const skipped = [];

    // Get all categories for this user (simplified - no validation)
    let allCategories = [];
    try {
      // Try the compound key query first
      try {
        const categoriesResult = await dbCategories.query("categories/byUserIdAndId", {
          startkey: [userId],
          endkey: [userId, {}],
          include_docs: true,
        });

        allCategories = categoriesResult.rows.map(row => row.doc);

      } catch (queryErr) {
        console.log("Compound key query failed, trying alternative...");
        // Fallback: get all categories and filter
        const allCategoriesResult = await dbCategories.query("categories/all", {
          include_docs: true,
        });
        allCategories = allCategoriesResult.rows
          .map(row => row.doc)
          .filter(cat => {
            const categoryUserId = cat.userId || cat.admin || cat.createdBy;
            return categoryUserId === userId;
          });
      }

    } catch (err) {
      console.error("Error fetching categories:", err);
      allCategories = []; // Continue with empty categories
    }

    // Process each row - import everything
    for (const [index, row] of rows.entries()) {
      try {
        // Get all fields from the row
        const productName = (row["Product Name"] || row["name"] || "").toString().trim();
        const categoryName = (row["Category"] || row["category"] || "").toString().trim();
        const formula = (row["Formula"] || row["formula"] || "").toString().trim();
        const company = (row["Company"] || row["company"] || "").toString().trim();
        const packing = (row["Packing"] || row["packing"] || "").toString().trim();
        const doses = (row["Doses"] || row["doses"] || "").toString().trim();
        const shelfNumber = (row["Shelf Number"] || row["shelfNumber"] || row["shelf_number"] || "").toString().trim();

        // Default values for missing fields

        if (!productName || !formula || !categoryName || !company || !packing || !doses || !shelfNumber) {
          return res.status(400).json({ message: "Missing field in row" });
        }//marching fields with 
        const finalCategoryName = categoryName || " ";//put a response with no category available


        // Try to find matching category (very permissive)
        let matchingCategory = null;
        if (allCategories.length > 0 && categoryName) {
          // Try different matching strategies
          matchingCategory = allCategories.find(cat =>
            cat.name.toLowerCase() === categoryName.toLowerCase())
        }

        // Create embedded category object
        const embeddedCategory = {
          id: matchingCategory._id,
          name: matchingCategory.name,
          productCount: matchingCategory.productCount || 0,
          createdAt: matchingCategory.createdAt,
        }
        const newProduct = {
          _id: uuid(),
          name: productName,
          nameKey: productName.toLowerCase().replace(/\s+/g, "").trim(),
          category_id: matchingCategory ? matchingCategory._id : "default-category",
          category: embeddedCategory,
          formula: formula,
          company: company,
          packing: Number(packing),
          doses: doses,
          shelfNumber: shelfNumber,
          strength: (row["Strength"] || row["strength"] || "").toString().trim(),
          dosageForm: (row["Dosage Form"] || row["dosageForm"] || row["dosage_form"] || "").toString().trim(),
          scheduleFlag: ["true", "yes", "y", "1"].includes(
            (row["Rx Required"] || row["scheduleFlag"] || row["rx_required"] || "").toString().trim().toLowerCase()
          ),
          uses: (row["Uses"] || row["uses"] || "").toString().trim(),
          sideEffects: (row["Side Effects"] || row["sideEffects"] || row["side_effects"] || "").toString().trim(),
          createdBy: uploaderId,
          createdAt: new Date().toISOString(),
        };
        console.log("NewProduct:", newProduct)
        if (req.user.role !== "admin") {
          newProduct.admin = req.user.adminId;
        }

        // Save the product
        await dbProducts.put(newProduct);
        imported.push({
          name: newProduct.name,
          category: embeddedCategory.name
        });

        console.log(`✓ Imported: ${newProduct.name} in category: ${embeddedCategory.name}`);

      } catch (err) {
        console.error(`Error importing row ${index + 1}:`, err);
        skipped.push({
          index: index + 1,
          reason: `Failed to import: ${err.message}`,
          productName: row["Product Name"] || `Row ${index + 1}`
        });
      }
    }

    console.log(`Import completed: ${imported.length} imported, ${skipped.length} skipped`);

    res.status(201).json({
      message: `${imported.length} products imported, ${skipped.length} skipped.`,
      imported,
      skipped,
    });

  } catch (err) {
    console.error("CSV Import Error:", err);
    res.status(500).json({ message: "Import failed", error: err.message });
  }
};
// 
const getProducts = async (req, res) => {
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

    // Fetch all products for the user
    const result = await dbProducts.query("products/byAdminOrStaff", {
      key: key,
      include_docs: true,
    });

    // Extract and filter products based on the filter query
    let products = result.rows.map((row) => row.doc);

    if (filter) {
      products = products.filter((product) =>
        product?.name?.toLowerCase().includes(filter) ||
        // product?.category_name.toLowerCase().includes(filter) ||
        product?.company?.toLowerCase().includes(filter) ||
        product?.formula?.toLowerCase().includes(filter) ||   // search by generic name
        product?.strength?.toLowerCase().includes(filter) ||  // search by strength
        product?.doses?.toLowerCase().includes(filter)
      );
    }

    // Sort products based on sortField and sortOrder
    products = products.sort((a, b) => {
      const aValue = a[sortField]?.toString().toLowerCase() || "";
      const bValue = b[sortField]?.toString().toLowerCase() || "";
      if (aValue < bValue) return -1 * sortOrder;
      if (aValue > bValue) return 1 * sortOrder;
      return 0;
    });

    // Paginate products
    const paginatedProducts = products.slice(page * rows, (page + 1) * rows);

    // Return paginated products and total count
    res.status(200).json({
      products: paginatedProducts,
      totalProducts: products.length, // Total count of products
    });
  } catch (err) {
    console.error("Error fetching products by admin or staff:", err);
    if ((err.reason && err.reason === "missing") || err.reason === "deleted") {
      logError("Product missing or deleted");
      return res.status(404).json({ message: "Product Not found" });
    }
    res.status(500).json({ error: "Error fetching products." });
  }
};


const getProductById = async (req, res) => {
  try {
    let userId = req.user._id;
    if (req.user.role !== "admin") {
      userId = req.user.adminId;
    }

    const productId = req.params.id;

    const result = await dbProducts.query("products/byUserIdAndId", {
      key: [userId, productId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    const product = result.rows[0].doc;
    res.status(200).json({ product });
  } catch (err) {
    logError("PRODUCT CONTROLLER - GET PRODUCT BY ID: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error fetching product",
      error: err.message,
    });
  }
};

const getProductsByNameKey = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const result = await dbProducts.query("products/byUserIdAndNameKey", {
      key,
      include_docs: false,
    });

    const products = result.rows.map((row) => row.value);
    res.status(200).json(products);
  } catch (err) {
    logError("PRODUCT CONTROLLER - GET PRODUCT NAME KEY: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error fetching product",
      error: err.message,
    });
  }
};

const getProductsByCategoryId = async (req, res) => {
  try {
    let key = req.user._id;

    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const categoryId = req.params.id;

    const result = await dbProducts.query("products/byUserIdAndCategoryId", {
      key: [key, categoryId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "No products found for the specified category.",
      });
    }

    const products = result.rows.map((row) => row.doc);

    res.status(200).json({
      message: "products retrieved successfully",
      products,
    });
  } catch (err) {
    logError(
      "PRODUCT CONTROLLER - GET PRODUCT BY CATEGORY ID: ",
      err.message
    );
    console.error(err.message);
    res.status(500).json({
      message: "Error retrieving products",
      error: err.message,
    });
  }
};

const getProductsByDistributorId = async (req, res) => {
  try {
    let key = req.user._id;

    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const distributorId = req.params.id;

    const result = await dbProducts.query("products/byUserIdAndDistributorId", {
      key: [key, distributorId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "No products found for the specified distributor.",
      });
    }

    const products = result.rows.map((row) => row.doc);

    res.status(200).json({
      message: "products retrieved successfully",
      products,
    });
  } catch (err) {
    logError(
      "PRODUCT CONTROLLER - GET PRODUCT BY DISTRIBUTOR ID: ",
      err.message
    );
    console.error(err.message);
    res.status(500).json({
      message: "Error retrieving products",
      error: err.message,
    });
  }
};

const editProduct = async (req, res) => {
  try {
    // Resolve user/admin scope
    let userId = req.user._id;
    if (req.user.role !== "admin") userId = req.user.adminId;

    const productId = req.params.id;

    // 1) Load the product in this user's scope
    const result = await dbProducts.query("products/byUserIdAndId", {
      key: [userId, productId],
      include_docs: true,
    });
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Product not found" });
    }
    const existing = result.rows[0].doc;

    // 2) Compute next values
    const nextName = req.body.name ?? existing.name;
    const nextCategoryId = req.body.category_id ?? existing.category_id;

    // 3) Refresh embedded category object (if any)
    let embeddedCategory = null;
    if (nextCategoryId) {
      try {
        const cat = await dbCategories.get(nextCategoryId);
        embeddedCategory = {
          id: cat._id,
          name: cat.name,
          productCount: cat.productCount,
          createdAt: cat.createdAt,
        };
      } catch {
        embeddedCategory = null; // category might have been removed/invalid
      }
    }

    // 4) Build updated product doc
    const updatedProduct = {
      ...existing,
      name: nextName,
      nameKey: nextName?.toLowerCase().replace(/\s+/g, "").trim(),
      category_id: nextCategoryId,
      category: embeddedCategory,
      formula: req.body.formula ?? existing.formula,
      company: req.body.company ?? existing.company,
      packing: req.body.packing ?? existing.packing,
      doses: req.body.doses ?? existing.doses,
      shelfNumber: req.body.shelfNumber ?? existing.shelfNumber,
      strength: req.body.strength ?? existing.strength ?? "",
      dosageForm: req.body.dosageForm ?? existing.dosageForm ?? "",
      scheduleFlag: req.body.scheduleFlag ?? existing.scheduleFlag ?? false,
      barcode: req.body.barcode !== undefined ? req.body.barcode.toString().trim() : existing.barcode ?? "",
      uses: req.body.uses ?? existing.uses,
      sideEffects: req.body.sideEffects ?? existing.sideEffects,
      updatedAt: new Date().toISOString(),
      _rev: existing._rev,
    };

    // 5) Save product
    await dbProducts.put(updatedProduct);

    // 6) Cascade update into all stock docs that reference this product
    const stockRes = await dbStock.query("stock/byUserIdAndProductId", {
      key: [userId, productId],
      include_docs: true,
    });

    let cascaded = 0;
    if (stockRes.rows?.length) {
      await Promise.all(
        stockRes.rows.map(async (row) => {
          const s = row.doc;
          const recalculatedTotalPacking = updatedProduct?.packing
            ? Number(updatedProduct.packing) * (Number(s.totalStock) || 0)
            : s.totalPacking;

          const updatedStock = {
            ...s,
            product: updatedProduct, // embed the latest product snapshot
            totalPacking: recalculatedTotalPacking,
            updatedAt: new Date().toISOString(),
            updatedBy: req.user._id,
            _rev: s._rev,
          };

          await dbStock.put(updatedStock);
          cascaded += 1;
        })
      );
    }

    return res.status(200).json({
      message: "Product updated successfully",
      updatedProduct,
      cascadedStockUpdates: cascaded,
    });
  } catch (err) {
    logError("PRODUCT CONTROLLER - EDIT PRODUCT: ", err.message);
    console.error(err);
    return res.status(500).json({
      message: "Error updating product",
      error: err.message,
    });
  }
};

const deleteProduct = async (req, res) => {
  try {
    let userId = req.user._id;
    if (req.user.role !== "admin") {
      userId = req.user.adminId;
    }

    const productId = req.params.id;

    // Query stock for the given product
    const stockResult = await dbStock.query("stock/byUserIdAndProductId", {
      key: [userId, productId],
      include_docs: true,
    });

    // Check if there are any stock documents for the product
    if (stockResult.rows.length > 0) {
      return res.status(400).json({
        message: `Cannot delete product as stock is available for this product.`,
      });
    }

    // Proceed to delete the product if no stock exists
    const productResult = await dbProducts.query("products/byUserIdAndId", {
      key: [userId, productId],
      include_docs: true,
    });

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    const product = productResult.rows[0].doc;

    await dbProducts.remove(product);

    res.status(200).json({
      message: "Product deleted successfully",
    });
  } catch (err) {
    logError("PRODUCT CONTROLLER - DELETE PRODUCT: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error deleting product",
      error: err.message,
    });
  }
};


module.exports = {
  createProduct,
  getProducts,
  getCSVProducts,
  importCSVProducts,
  getProductById,
  getProductsByNameKey,
  getProductsByCategoryId,
  getProductsByDistributorId,
  editProduct,
  deleteProduct
};
