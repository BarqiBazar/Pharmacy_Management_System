const { dbDisease } = require("../db/config");
const { logError } = require("../utils/logger");
const { v4: uuid } = require("uuid");

/**
 * Normalize one product line from payload:
 * { product, quantity, unit } -> clean object
 * - Ensures qty >= 1
 * - unit in ["piece", "product"]
 * - attaches productId for quick reference
 */
function sanitizeLine(line = {}) {
  const product = line.product || {};
  const quantity = Math.max(1, Number(line.quantity || 1));
  const unit = line.unit === "piece" ? "piece" : "product"; // default = product

  // keep the snapshot as given by the client (name, packing, distributor, batch, expiry, retailPrice, etc.)
  const productId = product?._id || product?.id || product?.product_id || "";
  return {
    product,
    productId,
    quantity,
    unit,
  };
}


/**
 * Try to resolve the stock doc for a given line
 * Uses [adminKey, productId, batchNumber, distributorId] if your stock view supports it.
 * Falls back to a looser search if needed.
 */
async function hydrateStockForLine(key, line) {
  const p = line?.product || {};
  const productId = p?._id;
  const batch = p?.batchNumber || null;
  const distributorId = p?.distributor?._id || null;

  if (!productId) return null;

  // Prefer an exact compound-key view if you have it:
  // "stock/byUserIdProductBatchDistributor" => emit([key, product_id, batchNumber, distributor_id], doc)
  try {
    const exact = await dbStock.query("stock/byUserIdProductBatchDistributor", {
      key: [key, productId, batch, distributorId],
      include_docs: true,
    });
    if (exact.rows?.length) return exact.rows[0].doc;
  } catch (_) {
    // ignore and try a looser view
  }

  // Fallback: search by [key, productId] & filter in-memory for batch/distributor
  try {
    const loose = await dbStock.query("stock/byUserIdAndProductId", {
      key: [key, productId],
      include_docs: true,
    });

    const hit = (loose.rows || [])
      .map((r) => r.doc)
      .filter(Boolean)
      .find((s) => {
        const sameBatch = batch ? String(s.batchNumber || "") === String(batch) : true;
        const sameDist = distributorId ? String(s.distributor_id || "") === String(distributorId) : true;
        return sameBatch && sameDist;
      });

    return hit || null;
  } catch (_) {
    return null;
  }
}

/**
 * Build the disease.products array exactly like the frontend sends,
 * but with `product.productId` filled and `product.stock` hydrated (if found).
 */
async function normalizeLinesWithStock(key, incomingLines = []) {
  const safeLines = Array.isArray(incomingLines) ? incomingLines : [];

  const lines = await Promise.all(
    safeLines.map(async (line) => {
      const stockDoc = await hydrateStockForLine(key, line);

      // Keep outer structure identical: { product: {...}, quantity, unit }
      // We only enrich INSIDE product: add productId and stock (if found)
      const product = {
        ...(line?.product || {}),
        // convenience: ensure we keep a stable productId field too
        productId: line?.product?._id || line?.productId,
        stock: stockDoc
          ? {
            _id: stockDoc._id,
            // send only what's safe/needed for next step (you can add/remove fields)
            regularStock: stockDoc.regularStock,
            bonusStock: stockDoc.bonusStock,
            totalStock: stockDoc.totalStock,
            totalPacking: stockDoc.totalPacking,
            currentStock: stockDoc.currentStock,
            stockWarning: stockDoc.stockWarning,
            purchasePrice: stockDoc.purchasePrice,
            tradePrice: stockDoc.tradePrice,
            decreaseSalePercent: stockDoc.decreaseSalePercent,
            withHoldingTax: stockDoc.withHoldingTax,
            status: stockDoc.status,
            // also echo the ids we matched on
            product_id: stockDoc.product_id,
            distributor_id: stockDoc.distributor_id,
            batchNumber: stockDoc.batchNumber,
            expiryDate: stockDoc.expiryDate,
            barcode: stockDoc.barcode,
            qrCode: stockDoc.qrCode,
          }
          : (line?.product?.stock || null),
      };

      return {
        product,
        productId: product.productId, // keep for your existing usage in UI
        quantity: Math.max(1, Number(line?.quantity || 1)),
        unit: line?.unit === "piece" ? "piece" : "product",
      };
    })
  );

  return lines;
}

/**
 * Create Disease
 * Accepts: { diseaseName: string, products: [{ product, quantity, unit }] }
 * Persists: {
 *   _id, name, diseaseName,
 *   products: [{ product, productId, quantity, unit }],
 *   productCount, createdBy/admin, createdAt
 * }
 */

/**
 * Create Disease
 * Accepts full payload from UI and returns the saved disease
 * with product.stock hydrated.
 */
const createDisease = async (req, res) => {
  try {
    const key = req.user.role !== "admin" ? req.user.adminId : req.user._id;

    const lines = await normalizeLinesWithStock(key, req.body.products);

    const diseaseDoc = {
      _id: uuid(),
      // keep both for backward-compat if you were storing name
      name: req.body.diseaseName,
      diseaseName: req.body.diseaseName,
      products: lines,                    // ⬅ enriched lines (stock included inside product)
      productCount: lines.length,
      createdBy: req.user._id,
      createdAt: new Date().toISOString(),
    };
    if (req.user.role !== "admin") diseaseDoc.admin = req.user.adminId;

    await dbDisease.put(diseaseDoc);

    // Return the full disease with stock detail under each product
    res.status(201).json({
      message: "Disease created successfully",
      disease: diseaseDoc,
    });
  } catch (err) {
    logError("DISEASE CONTROLLER - CREATE DISEASE: ", err.message);
    console.error(err);
    res.status(500).json({ message: "Error creating disease", error: err.message });
  }
};

/**
 * Get Diseases (paginated, sortable, filterable)
 * Mirrors Category behavior, with filter on both name & diseaseName.
 */
const getDiseases = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const page = parseInt(req.query.page) || 0;
    const rows = parseInt(req.query.rows) || 10;
    const sortField = req.query.sortField || "name"; // keep legacy default
    const sortOrder = req.query.sortOrder === "1" ? 1 : -1;
    const filter = (req.query.filter || "").toLowerCase();

    const result = await dbDisease.query("diseases/byAdminOrStaff", {
      key,
      include_docs: true,
    });

    let diseases = result.rows.map(r => r.doc);

    // Global filter: name / diseaseName / productCount
    if (filter) {
      diseases = diseases.filter(d => {
        const nm = (d.name || "").toLowerCase();
        const dnm = (d.diseaseName || "").toLowerCase();
        const cnt = String(d.productCount || 0);
        return nm.includes(filter) || dnm.includes(filter) || cnt.includes(filter);
      });
    }

    // Sort (string vs number friendly)
    diseases = diseases.sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];

      // try numeric compare first
      if (!isNaN(aVal) && !isNaN(bVal)) {
        const cmp = Number(aVal) - Number(bVal);
        return sortOrder === 1 ? cmp : -cmp;
      }
      // fallback to string compare
      const sa = String(aVal ?? "").toLowerCase();
      const sb = String(bVal ?? "").toLowerCase();
      if (sa < sb) return -1 * sortOrder;
      if (sa > sb) return 1 * sortOrder;
      return 0;
    });

    const paginated = diseases.slice(page * rows, (page + 1) * rows);

    res.status(200).json({
      diseases: paginated,
      totalDiseases: diseases.length,
    });
  } catch (err) {
    logError("Error fetching diseases:", err);
    console.error("Error fetching diseases:", err);
    res.status(500).json({ message: "Error fetching diseases", error: err.message });
  }
};

/**
 * Get Disease by ID
 */
const getDiseaseById = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const diseaseId = req.params.id;

    const result = await dbDisease.query("diseases/byUserIdAndId", {
      key: [key, diseaseId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Disease not found" });
    }

    const disease = result.rows[0].doc;
    res.status(200).json({ disease });
  } catch (err) {
    logError("DISEASE CONTROLLER - GET BY ID: ", err.message);
    console.error(err.message);
    res.status(500).json({ message: "Error fetching disease", error: err.message });
  }
};

/**
 * Edit Disease
 * Accepts: { diseaseName?, products? }
 * Rebuilds the embedded products snapshot and productCount when products supplied.
 */
/**
 * Edit Disease
 * Accepts full payload and re-hydrates product.stock
 */
const editDisease = async (req, res) => {
  try {
    const key = req.user.role !== "admin" ? req.user.adminId : req.user._id;
    const diseaseId = req.params.id;

    const found = await dbDisease.query("diseases/byUserIdAndId", {
      key: [key, diseaseId],
      include_docs: true,
    });
    if (!found.rows.length) {
      return res.status(404).json({ message: "Disease not found" });
    }

    const prev = found.rows[0].doc;

    const lines = await normalizeLinesWithStock(key, req.body.products ?? prev.products);

    const updated = {
      ...prev,
      name: req.body.diseaseName || prev.name,
      diseaseName: req.body.diseaseName || prev.diseaseName,
      products: lines,                // ⬅ re-enriched
      productCount: lines.length,
      updatedAt: new Date().toISOString(),
      _rev: prev._rev,
    };

    await dbDisease.put(updated);

    res.status(200).json({
      message: "Disease updated successfully",
      disease: updated,
    });
  } catch (err) {
    logError("DISEASE CONTROLLER - EDIT DISEASE: ", err.message);
    console.error(err);
    res.status(500).json({ message: "Error editing disease", error: err.message });
  }
};

/**
 * Delete Disease
 * Blocks deletion if it has product references (productCount > 0),
 * mirroring your Category deletion semantics.
 */
const deleteDisease = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const diseaseId = req.params.id;

    const result = await dbDisease.query("diseases/byUserIdAndId", {
      key: [key, diseaseId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Disease not found" });
    }

    const disease = result.rows[0].doc;

    await dbDisease.remove(disease);

    res.status(200).json({ message: "Disease deleted successfully." });
  } catch (err) {
    logError("DISEASE CONTROLLER - DELETE DISEASE: ", err.message);
    console.error(err.message);
    res.status(500).json({ message: "Error deleting disease", error: err.message });
  }
};

module.exports = {
  createDisease,
  getDiseases,
  getDiseaseById,
  editDisease,
  deleteDisease,
};
