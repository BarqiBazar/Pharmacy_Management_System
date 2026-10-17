const { dbProducts, dbDistributors, dbStock, dbStockHistory, dbCategories, dbTransactions } = require("../db/config");
const { logError } = require("../utils/logger");
const ExcelJS = require('exceljs');
const { v4: uuid } = require("uuid");
const { findBestFuzzyMatch } = require("../utils/matchingAlgorithm")
const { getFieldValue, normalizeSortOrder, parseIntSafe, toLower, } = require("../utils/helpers");

// Import stock history functions
const { createStockHistoryEntry, getStockChanges } = require("./stockHistory.controller");


const createStock = async (req, res) => {
  try {
    const userId = req.user.role === "admin" ? req.user._id : req.user.adminId;

    // 1. Fetch the full product object
    const productResult = await dbProducts.query(
      "products/byUserIdAndId",
      {
        key: [userId, req.body.product_id],
        include_docs: true,
      }
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        message: "Product not found or not associated with this user.",
      });
    }
    const product = productResult.rows[0].doc;

    // 2. Fetch the full distributor object
    const distributorResult = await dbDistributors.query(
      "distributors/byUserIdAndId",
      {
        key: [userId, req.body.distributor_id],
        include_docs: true,
      }
    );

    if (distributorResult.rows.length === 0) {
      return res.status(404).json({
        message: "Distributor not found or not associated with this user.",
      });
    }
    const distributor = distributorResult.rows[0].doc;

    // 3. Unique checks for batch, barcode, and QR code (your existing code)
    const [existingBatch, existingBarcode, existingQrCode] = await Promise.all([
      dbStock.query("stock/byUserIdAndBatchNumber", {
        key: [userId, req.body.batchNumber],
      }),
      dbStock.query("stock/byUserIdAndBarcode", {
        key: [userId, req.body.barcode],
      }),
      dbStock.query("stock/byUserIdAndQrCode", {
        key: [userId, req.body.qrCode],
      })
    ]);

    if (existingBatch.rows.length > 0) {
      return res.status(409).json({
        message: "Batch Number already assigned to another product.",
      });
    }

    if (existingBarcode.rows.length > 0) {
      return res.status(409).json({
        message: "Barcode already assigned to another product.",
      });
    }

    if (existingQrCode.rows.length > 0) {
      return res.status(409).json({
        message: "QR Code already assigned to another product.",
      });
    }

    // 4. Prepare stock data
    const packing = Number(product?.packing) || 0;
    const regularStock = Number(req.body.stock) || 0;       // Quantity (full packs)
    const bonusStock = Number(req.body.bonusStock) || 0;    // Bonus (full packs)
    const subQuantity = Number(req.body.subQuantity) || 0;  // Loose pieces (fraction of a pack)
    // Fold loose pieces into the pack-based totals as a fractional pack so the POS
    // pack/loose selling math (totalPacking = packing * totalStock) stays consistent.
    const looseAsPacks = packing > 0 ? subQuantity / packing : 0;
    const totalStock = regularStock + bonusStock + looseAsPacks;
    const totalPacking = packing > 0 ? Math.round(packing * totalStock) : 0;

    const stock = {
      _id: uuid(),
      product_id: req.body.product_id,
      distributor_id: req.body.distributor_id,
      // ✅ Embed full product and distributor objects!
      product: product,
      distributor: distributor,
      // core stock info
      regularStock,
      bonusStock,
      subQuantity,
      totalStock,
      totalPacking,
      currentStock: totalStock,
      stockWarning: Number(req.body.stockWarning) || Math.ceil(totalStock * 0.1),
      // pricing
      purchasePrice: Number(req.body.purchasePrice) || 0,
      retailPrice: Number(req.body.retailPrice) || 0,
      // Trade price is no longer entered separately; mirror the purchase (net cost).
      tradePrice: Number(req.body.tradePrice) || Number(req.body.purchasePrice) || 0,
      decreaseSalePercent: Number(req.body.decreaseSalePercent) || 0,
      // Tax info
      withHoldingTax: Number(req.body.withHoldingTax) || 0,
      // batch info
      batchNumber: req.body.batchNumber,
      expiryDate: req.body.expiryDate,
      // tracking
      barcode: req.body.barcode || Math.floor(Date.now() / 1000).toString(),
      qrCode: req.body.qrCode || Math.floor(Date.now() / 1000).toString(),
      status: 'ACTIVE',
      // metadata
      createdBy: req.user._id,
      createdAt: new Date().toISOString(),
      updatedBy: req.user._id,
      updatedAt: new Date().toISOString(),
    };

    if (req.user.role !== "admin") {
      stock.admin = req.user.adminId;
    }

    // 4b. Packs of this product sold while it was out of stock (negative batches) are taken off
    // this restock, and those old batches are reset to zero.
    const deficitRows = await dbStock.query("stock/byAdminOrStaff", {
      key: req.user.role === "admin" ? req.user._id : req.user.adminId,
      include_docs: true,
    });
    const deficitDocs = (deficitRows.rows || [])
      .map((r) => r.doc)
      .filter((d) => d && d.product_id === req.body.product_id && Number(d.totalStock) < 0);
    const deficitPacks = Math.round(deficitDocs.reduce((a, d) => a + Math.abs(Number(d.totalStock)), 0) * 100) / 100;
    if (deficitPacks > 0) {
      stock.totalStock = Math.round((stock.totalStock - deficitPacks) * 100) / 100;
      stock.currentStock = stock.totalStock;
      stock.totalPacking = packing > 0 ? Math.round(packing * stock.totalStock) : 0;
      if (stock.totalStock <= 0) stock.status = "OUT_OF_STOCK";
    }

    // 5. Save stock
    await dbStock.put(stock);

    // 5a. Reset the settled (negative) batches and record it in their history
    for (const old of deficitDocs) {
      const before = { ...old };
      const owed = Math.abs(Number(old.totalStock));
      old.totalStock = 0;
      old.currentStock = 0;
      old.totalPacking = 0;
      old.status = "OUT_OF_STOCK";
      old.updatedAt = new Date().toISOString();
      old.updatedBy = req.user._id;
      await dbStock.put(old);
      await createStockHistoryEntry(
        old,
        before,
        "STOCK_ADJUSTMENT",
        req.user,
        { totalStock: { old: before.totalStock, new: 0 }, settled_by_stock_id: stock._id },
        `Settled by restock (batch ${stock.batchNumber}): ${owed} pack(s) were sold while out of stock`
      );
    }

    // 5b. Update distributor ledger
    const distributorDoc = { ...distributor };
    if (!Array.isArray(distributorDoc.ledger)) distributorDoc.ledger = [];
    distributorDoc.ledger.push({
      stockId: stock._id,
      batchNumber: stock.batchNumber,
      expiryDate: stock.expiryDate,
      totalAmount: Number(stock.distributorTotalAmount) || 0,
      payments: [
        {
          amount: Number(stock.distributorPaidAmount) || 0,
          date: new Date().toISOString()
        }
      ],
      createdAt: new Date().toISOString()
    });
    distributorDoc.updatedAt = new Date().toISOString();
    distributorDoc.updatedBy = req.user._id;
    await dbDistributors.put({ ...distributorDoc, _rev: distributorDoc._rev });

    // 6. ✅ CREATE HISTORY ENTRY FOR STOCK CREATION
    await createStockHistoryEntry(
      stock,                    // current stock data
      null,                    // no previous data for creation
      'CREATE',                // action type
      req.user,               // user who performed action
      {                       // initial creation details
        initial_stock: {
          regular: regularStock,
          bonus: bonusStock,
          total: totalStock
        },
        product_name: product.name,
        distributor_name: distributor.title,
        batch_number: stock.batchNumber,
        ...(deficitPacks > 0 ? { presale_deducted: deficitPacks } : {})
      },
      (req.body.reason || `Initial stock creation for ${product.name}`) +
        (deficitPacks > 0 ? ` (${deficitPacks} pack(s) sold while out of stock were deducted)` : "") // reason
    );

    res.status(201).json({
      message:
        deficitPacks > 0
          ? `Stock created successfully. ${deficitPacks} pack(s) already sold while out of stock were deducted.`
          : "Stock created successfully",
      stock,
      settledPacks: deficitPacks,
    });
  } catch (err) {
    logError("STOCK CONTROLLER - CREATE STOCK: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error creating stock",
      error: err.message,
    });
  }
};

const getStock = async (req, res) => {
  try {
    // 1. Determine user/admin key
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    // 2. Parse query parameters
    const page = parseInt(req.query.page) || 0;
    const rows = parseInt(req.query.rows) || 10;
    const sortField = req.query.sortField || "product.name";
    const sortOrder = req.query.sortOrder === "1" ? 1 : -1;
    const filter = req.query.filter?.toLowerCase() || "";
    const category = req.query.category?.toLowerCase() || "*";
    // Keep the full scanned value: GS1/QR payloads are longer than 24 chars and truncating broke matching
    const barcode = req.query.barcode?.trim()?.toLowerCase() || "";

    // 3. Fetch all stock docs for this user/admin
    const result = await dbStock.query("stock/byAdminOrStaff", {
      key: key,
      include_docs: true,
    });
    let stock = result.rows.map((row) => row.doc);

    // 3b. Point of sale list (?pos=1): a product with no stock must stay visible so it can still be
    // pre-sold. Show its newest empty batch, but hide empty batches of products that have stock elsewhere.
    if (req.query.pos === "1" && !barcode) {
      const stocked = new Set(stock.filter((d) => Number(d.totalStock) > 0).map((d) => d.product_id));
      const newestEmpty = new Map();
      for (const d of stock) {
        if (Number(d.totalStock) > 0 || stocked.has(d.product_id)) continue;
        const cur = newestEmpty.get(d.product_id);
        if (!cur || String(d.createdAt || "") > String(cur.createdAt || "")) newestEmpty.set(d.product_id, d);
      }
      stock = stock.filter((d) => Number(d.totalStock) > 0 || newestEmpty.get(d.product_id)?._id === d._id);
    }

    // 4. Filtering (search box)
    if (filter) {
      stock = stock.filter(item =>
        (item.product?.name && item.product.name.toLowerCase().includes(filter)) ||
        (item.product?.formula && item.product.formula.toLowerCase().includes(filter)) ||
        (item.batchNumber && item.batchNumber.toLowerCase().includes(filter)) ||
        (item.distributor?.title && item.distributor.title.toLowerCase().includes(filter)) ||
        (item.product?.category?.name && item.product.category.name.toLowerCase().includes(filter))
      );
    }

    // 5. Category filter (dropdown)
    if (category !== "*") {
      stock = stock.filter(item =>
        item.product?.category?.name?.toLowerCase() === category
      );
    }

    // 6. Barcode/QR code filter (for scanning)
    if (barcode) {
      const normalizedBarcode = barcode.trim();
      const norm = (v) => v?.toString().trim().toLowerCase() || "";

      // Barcodes saved on the product itself (Create/Edit Product form)
      const productRows = await dbProducts.query("products/byAdminOrStaff", {
        key: key,
        include_docs: true,
      });
      const productBarcodes = new Map(
        productRows.rows
          .map((r) => r.doc)
          .filter((d) => norm(d.barcode))
          .map((d) => [d._id, norm(d.barcode)])
      );
      const codesOf = (item) =>
        [norm(item.barcode), norm(item.qrCode), norm(item.product?.barcode), productBarcodes.get(item.product?._id)].filter(Boolean);

      // 1) exact match on batch barcode / QR or product barcode
      let match = stock.filter((item) => codesOf(item).includes(normalizedBarcode));
      // 2) scanned payload (e.g. GS1/QR text) that contains a saved code, or the reverse
      if (match.length === 0) {
        match = stock.filter((item) =>
          codesOf(item).some(
            (c) => c.length >= 6 && (normalizedBarcode.includes(c) || c.includes(normalizedBarcode))
          )
        );
      }
      if (match.length > 0) {
        stock = match;
      } else {
        return res.status(404).json({ message: "No match found for the scanned barcode." });
      }
    }

    // 7. Sort (supports dot notation for sortField)
    stock = stock.sort((a, b) => {
      const aValue = getFieldValue(a, sortField)?.toString().toLowerCase();
      const bValue = getFieldValue(b, sortField)?.toString().toLowerCase();

      if (aValue < bValue) return -1 * sortOrder;
      if (aValue > bValue) return 1 * sortOrder;
      return 0;
    });

    // 8. Pagination
    const paginatedStock = stock.slice(page * rows, (page + 1) * rows);

    // 9. Response
    res.status(200).json({
      stock: paginatedStock,
      stockCount: stock.length,
    });

  } catch (err) {
    console.error("Error fetching stock by admin or staff:", err);
    if ((err.reason && err.reason === "missing") || err.reason === "deleted") {
      logError("STOCK CONTROLLER - GET STOCK: ", err.message);
      return res.status(404).json({ message: "Stock not found" });
    }
    res.status(500).json({ error: "Error fetching stock." });
  }
};

const updateStock = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const stockId = req.params.id;

    // Fetch the stock document
    const result = await dbStock.query("stock/byUserIdAndId", {
      key: [key, stockId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Stock not found" });
    }

    const originalStock = result.rows[0]?.doc;
    if (!originalStock) {
      return res.status(404).json({ message: "Stock not found" });
    }

    // ✅ STORE ORIGINAL STATE FOR HISTORY TRACKING
    const previousStockState = { ...originalStock };

    // Unique checks for batch, barcode, and QR code, excluding current stock
    const [existingBatch, existingBarcode, existingQrCode] = await Promise.all([
      req.body.batchNumber && req.body.batchNumber !== originalStock.batchNumber
        ? dbStock.query("stock/byUserIdAndBatchNumber", {
          key: [key, req.body.batchNumber],
        }).then(res => res.rows.filter(row => row.id !== originalStock._id))
        : [],
      req.body.barcode && req.body.barcode !== originalStock.barcode
        ? dbStock.query("stock/byUserIdAndBarcode", {
          key: [key, req.body.barcode],
        }).then(res => res.rows.filter(row => row.id !== originalStock._id))
        : [],
      req.body.qrCode && req.body.qrCode !== originalStock.qrCode
        ? dbStock.query("stock/byUserIdAndQrCode", {
          key: [key, req.body.qrCode],
        }).then(res => res.rows.filter(row => row.id !== originalStock._id))
        : [],
    ]);

    if (existingBatch?.length > 0) {
      return res.status(409).json({
        message: "Batch Number already assigned to another product.",
      });
    }

    if (existingBarcode?.length > 0) {
      return res.status(409).json({
        message: "Barcode already assigned to another product.",
      });
    }

    if (existingQrCode?.length > 0) {
      return res.status(409).json({
        message: "QR Code already assigned to another product.",
      });
    }

    // Always re-fetch and embed the latest product/distributor objects
    let product_id = req.body.product_id || originalStock.product_id;
    let distributor_id = req.body.distributor_id || originalStock.distributor_id;

    // Fetch full product object
    const productResult = await dbProducts.query("products/byUserIdAndId", {
      key: [key, product_id],
      include_docs: true,
    });
    if (productResult.rows.length === 0) {
      return res.status(404).json({
        message: "Product not found or not associated with this user.",
      });
    }
    const product = productResult.rows[0]?.doc;

    // Fetch full distributor object
    const distributorResult = await dbDistributors.query("distributors/byUserIdAndId", {
      key: [key, distributor_id],
      include_docs: true,
    });
    if (distributorResult.rows.length === 0) {
      return res.status(404).json({
        message: "Distributor not found or not associated with this user.",
      });
    }
    const distributor = distributorResult.rows[0]?.doc;

    // Compose the updated stock object
    const updatedStock = {
      ...originalStock,
      product_id: product_id,
      distributor_id: distributor_id,
      product: product,             // Embed full product object
      distributor: distributor,     // Embed full distributor object
      retailPrice: req.body.retailPrice ?? originalStock.retailPrice,
      // Trade price mirrors the purchase (net cost) now that it isn't a separate field.
      tradePrice: req.body.tradePrice ?? req.body.purchasePrice ?? originalStock.tradePrice,
      totalStock: req.body.totalStock ?? originalStock.totalStock,
      stockWarning: req.body.stockWarning ?? originalStock.stockWarning,
      decreaseSalePercent: req.body.decreaseSalePercent ?? originalStock.decreaseSalePercent,
      withHoldingTax: req.body.withHoldingTax ?? originalStock.withHoldingTax,
      expiryDate: req.body.expiryDate ?? originalStock.expiryDate,
      purchasePrice: req.body.purchasePrice ?? originalStock.purchasePrice,
      totalPacking: product?.packing
        ? Number(product.packing) * (Number(req.body.totalStock ?? originalStock.totalStock))
        : originalStock.totalPacking,
      batchNumber: req.body.batchNumber || originalStock.batchNumber,
      barcode: req.body.barcode || originalStock.barcode,
      qrCode: req.body.qrCode || originalStock.qrCode,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user._id,
      _rev: originalStock._rev,
    };

    // Restock of a pre-sold batch: when the batch is negative (packs sold without stock) and a new
    // quantity is entered, that quantity is incoming stock - the pre-sold packs are deducted from it.
    const owedPacks = Number(originalStock.totalStock) < 0 ? Math.abs(Number(originalStock.totalStock)) : 0;
    const enteredTotal = req.body.totalStock;
    let presaleDeducted = 0;
    if (
      owedPacks > 0 &&
      enteredTotal !== undefined &&
      enteredTotal !== null &&
      Number(enteredTotal) >= 0 &&
      Number(enteredTotal) !== Number(originalStock.totalStock)
    ) {
      presaleDeducted = owedPacks;
      updatedStock.totalStock = Math.round((Number(enteredTotal) - owedPacks) * 100) / 100;
      updatedStock.totalPacking = product?.packing
        ? Math.round(Number(product.packing) * updatedStock.totalStock)
        : originalStock.totalPacking;
      updatedStock.currentStock = updatedStock.totalStock;
    }

    updatedStock.status =
      updatedStock.totalStock > 0 ? "ACTIVE" : "OUT_OF_STOCK";

    // ✅ CALCULATE CHANGES FOR HISTORY TRACKING
    const changes = getStockChanges(previousStockState, updatedStock);
    if (presaleDeducted > 0) changes.presale_deducted = presaleDeducted;

    // Determine update reason/action type based on what changed
    let actionType = 'UPDATE';
    let reason = req.body.reason || '';

    if (changes.totalStock || changes.currentStock || changes.regularStock || changes.bonusStock) {
      actionType = 'STOCK_ADJUSTMENT';
      if (!reason && presaleDeducted > 0) {
        reason = `Restock: ${presaleDeducted} pre-sold pack(s) deducted`;
      }
      if (!reason) {
        const oldTotal = previousStockState.totalStock || 0;
        const newTotal = updatedStock.totalStock || 0;
        const difference = newTotal - oldTotal;
        reason = `Stock ${difference >= 0 ? 'increased' : 'decreased'} by ${Math.abs(difference)} units`;
      }
    } else if (changes.retailPrice || changes.tradePrice || changes.purchasePrice) {
      actionType = 'PRICE_UPDATE';
      if (!reason) reason = 'Price information updated';
    } else if (changes.expiryDate) {
      actionType = 'EXPIRY_UPDATE';
      if (!reason) reason = 'Expiry date updated';
    } else if (changes.batchNumber) {
      actionType = 'BATCH_UPDATE';
      if (!reason) reason = 'Batch number updated';
    } else if (changes.status) {
      actionType = 'STATUS_CHANGE';
      if (!reason) reason = `Status changed from ${changes.status.old} to ${changes.status.new}`;
    }

    await dbStock.put(updatedStock);

    // ✅ CREATE HISTORY ENTRY FOR STOCK UPDATE
    await createStockHistoryEntry(
      updatedStock,           // current stock data
      previousStockState,     // previous stock data
      actionType,             // determined action type
      req.user,              // user who performed action
      changes,               // detailed changes
      reason                 // reason for update
    );

    res.status(200).json({
      message: "Stock updated successfully",
      stock: updatedStock,
      changes: Object.keys(changes).length > 0 ? changes : null
    });
  } catch (err) {
    logError("STOCK CONTROLLER - UPDATE STOCK: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error updating stock",
      error: err.message,
    });
  }
};

const deleteStock = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const stockId = req.params.id;

    // Fetch the stock document
    const result = await dbStock.query("stock/byUserIdAndId", {
      key: [key, stockId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Stock not found" });
    }

    const stock = result.rows[0]?.doc;
    if (!stock) {
      return res.status(404).json({ message: "Stock not found" });
    }

    // ✅ CREATE HISTORY ENTRY BEFORE DELETION
    await createStockHistoryEntry(
      stock,                    // current stock data
      null,                    // no previous data needed for deletion
      'DELETE',                // action type
      req.user,               // user who performed action
      {                       // deletion details
        deleted_stock: {
          total: stock.totalStock,
          product_name: stock.product?.name,
          batch_number: stock.batchNumber
        }
      },
      req.body.reason || `Stock deleted for ${stock.product?.name || 'unknown product'}` // reason
    );

    // Mark as deleted (soft delete)
    const deletedStock = {
      ...stock,
      _deleted: true,
      deletedAt: new Date().toISOString(),
      deletedBy: req.user._id,
      status: 'DELETED'
    };

    await dbStock.put(deletedStock);

    res.status(200).json({
      message: "Stock deleted successfully",
      stockId: stockId
    });

  } catch (err) {
    logError("STOCK CONTROLLER - DELETE STOCK: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error deleting stock",
      error: err.message,
    });
  }
};

const bulkStock = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const { adjustments, reason = 'Bulk stock' } = req.body;

    if (!Array.isArray(adjustments) || adjustments.length === 0) {
      return res.status(400).json({
        message: "Adjustments array is required and cannot be empty"
      });
    }

    const results = [];
    const errors = [];

    for (const adjustment of adjustments) {
      try {
        const { stockId, newStock, adjustmentType = 'SET' } = adjustment;

        // Fetch current stock
        const result = await dbStock.query("stock/byUserIdAndId", {
          key: [key, stockId],
          include_docs: true,
        });

        if (result.rows.length === 0) {
          errors.push({ stockId, error: "Stock not found" });
          continue;
        }

        const originalStock = result.rows[0].doc;
        const previousState = { ...originalStock };

        let updatedTotalStock;
        if (adjustmentType === 'ADD') {
          updatedTotalStock = (originalStock.totalStock || 0) + newStock;
        } else if (adjustmentType === 'SUBTRACT') {
          updatedTotalStock = Math.max(0, (originalStock.totalStock || 0) - newStock);
        } else { // SET
          updatedTotalStock = newStock;
        }

        const updatedStock = {
          ...originalStock,
          totalStock: updatedTotalStock,
          currentStock: updatedTotalStock,
          totalPacking: originalStock.product?.packing
            ? Number(originalStock.product.packing) * updatedTotalStock
            : originalStock.totalPacking,
          status: updatedTotalStock > 0 ? "ACTIVE" : "OUT_OF_STOCK",
          updatedAt: new Date().toISOString(),
          updatedBy: req.user._id
        };

        await dbStock.put(updatedStock);

        // Create history entry
        const changes = getStockChanges(previousState, updatedStock);
        await createStockHistoryEntry(
          updatedStock,
          previousState,
          'BULK_STOCK',
          req.user,
          {
            ...changes,
            adjustment_type: adjustmentType,
            adjustment_amount: newStock,
            ...(adjustmentType === 'ADD' && (originalStock.totalStock || 0) < 0
              ? { presale_deducted: Math.min(Math.abs(originalStock.totalStock), newStock) }
              : {})
          },
          `${reason} - ${adjustmentType}: ${newStock}`
        );

        results.push({
          stockId,
          success: true,
          previousStock: originalStock.totalStock,
          newStock: updatedTotalStock
        });

      } catch (err) {
        errors.push({
          stockId: adjustment.stockId,
          error: err.message
        });
      }
    }

    res.status(200).json({
      message: "Bulk Stock completed",
      successful: results.length,
      failed: errors.length,
      results,
      errors
    });

  } catch (err) {
    logError("STOCK CONTROLLER - BULK STOCK: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error performing bulk stock",
      error: err.message,
    });
  }
};

const getStockByDistributorId = async (req, res) => {
  try {
    // 1) Resolve admin/staff key
    let key = req.user._id;
    if (req.user.role !== "admin") key = req.user.adminId;

    // 2) Parse inputs
    const distributorId = req.params.id;
    const page = parseIntSafe(req.query.page, 0);         // 0-based
    const rows = parseIntSafe(req.query.rows, 10);
    const sortField = req.query.sortField || "product.name";
    const sortOrder = normalizeSortOrder(req.query.sortOrder);
    const filter = toLower(req.query.filter);
    const category = (req.query.category ?? "*").toString().toLowerCase();
    const barcode = (req.query.barcode ?? "")
      .trim()
      .substring(0, 24)
      .toLowerCase();

    // 3) Fetch enriched stock for the given distributor
    const result = await dbStock.query("stock/byUserIdAndDistributorId", {
      key: [key, distributorId],
      include_docs: true,
    });

    // Always return unified shape
    if (!result.rows?.length) {
      return res.status(200).json({
        stock: [],
        stockCount: 0,
        totalQuantity: 0,
      });
    }

    let stock = result.rows.map((row) => row.doc);

    // 4) Global filter (search box)
    if (filter) {
      stock = stock.filter((item) => {
        const p = item.product || {};
        const c = p.category || {};
        const d = item.distributor || {};
        return (
          toLower(p.name).includes(filter) ||
          toLower(p.formula).includes(filter) ||
          toLower(item.batchNumber).includes(filter) ||
          toLower(d.title).includes(filter) ||
          toLower(c.name).includes(filter)
        );
      });
    }

    // 5) Category filter (dropdown)
    if (category !== "*") {
      stock = stock.filter(
        (item) => toLower(item.product?.category?.name) === category
      );
    }

    // 6) Barcode / QR code filter (scanner)
    if (barcode) {
      const normalized = barcode.trim();
      const exact = stock.filter(
        (s) =>
          toLower(s.barcode) === normalized ||
          toLower(s.qrCode) === normalized
      );
      if (exact.length > 0) {
        stock = exact;
      } else {
        return res.status(404).json({
          message: "No match found for the scanned barcode.",
        });
      }
    }

    // 7) Aggregate BEFORE pagination
    const stockCount = stock.length;
    const totalQuantity = stock.reduce(
      (acc, s) => acc + (Number(s.totalStock) || 0),
      0
    );

    // 8) Sort (dot-notation)
    if (sortField) {
      stock.sort((a, b) => {
        const av = getFieldValue(a, sortField);
        const bv = getFieldValue(b, sortField);

        // numeric first
        if (!Number.isNaN(Number(av)) && !Number.isNaN(Number(bv))) {
          return (Number(av) - Number(bv)) * sortOrder;
        }

        // dates
        const aTime = Date.parse(av);
        const bTime = Date.parse(bv);
        if (!Number.isNaN(aTime) && !Number.isNaN(bTime)) {
          return (aTime - bTime) * sortOrder;
        }

        // string fallback
        const as = toLower(av);
        const bs = toLower(bv);
        if (as < bs) return -1 * sortOrder;
        if (as > bs) return 1 * sortOrder;
        return 0;
      });
    }

    // 9) Pagination
    const start = page * rows;
    const end = start + rows;
    const paginatedStock = stock.slice(start, end);

    // 10) Response
    return res.status(200).json({
      stock: paginatedStock,
      stockCount,
      totalQuantity,
    });
  } catch (err) {
    logError("STOCK CONTROLLER - GET STOCK BY DISTRIBUTOR ID: ", err.message);
    console.error(err);
    return res.status(500).json({
      message: "Error retrieving stock",
      error: err.message,
    });
  }
};

const getStockByExpiryDate = async (req, res) => {
  try {
    // 1) whoami key
    let key = req.user._id;
    if (req.user.role !== "admin") key = req.user.adminId;

    // 2) inputs
    const page = parseIntSafe(req.query.page, 0);     // 0-based
    const rows = parseIntSafe(req.query.rows, 10);
    const sortField = req.query.sortField || "expiryDate"; // default sensible for this view
    const sortOrder = normalizeSortOrder(req.query.sortOrder); // 1 | -1
    const filter = toLower(req.query.filter);

    // 3) days window
    const days = parseInt(req.params.days, 10);
    if (!Number.isFinite(days) || days <= 0) {
      return res.status(400).json({ message: "Invalid days parameter" });
    }

    // 4) date range [today, today+days] inclusive by day (YYYY-MM-DD)
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    const end = new Date(now);
    end.setDate(now.getDate() + days);
    const endStr = end.toISOString().split("T")[0];

    // 5) query enriched docs by expiry date
    const result = await dbStock.query("stock/byUserIdAndExpiryDate", {
      startkey: [key, todayStr],
      endkey: [key, endStr],
      include_docs: true,
    });

    let stock = (result.rows || []).map((r) => r.doc);

    // 6) global filter (product/distributor/category/batch)
    if (filter) {
      stock = stock.filter((item) => {
        const p = item.product || {};
        const c = p.category || {};
        const d = item.distributor || {};
        return (
          toLower(p.name).includes(filter) ||
          toLower(p.formula).includes(filter) ||
          toLower(item.batchNumber).includes(filter) ||
          toLower(d.title).includes(filter) ||
          toLower(c.name).includes(filter)
        );
      });
    }

    // 7) totals BEFORE pagination
    const stockCount = stock.length;
    const totalQuantity = stock.reduce(
      (acc, s) => acc + (Number(s.totalStock) || 0),
      0
    );
    const sortKey = sortField || "expiryDate";
    stock.sort((a, b) => {
      const av = getFieldValue(a, sortKey);
      const bv = getFieldValue(b, sortKey);

      // 1) numeric (handles numbers and numeric strings)
      const an = Number(av);
      const bn = Number(bv);
      const aNum = Number.isFinite(an);
      const bNum = Number.isFinite(bn);
      if (aNum && bNum) {
        return (an - bn) * sortOrder;
      }

      // 2) date (handles ISO strings or Date objects)
      const at = av instanceof Date ? av.getTime() : Date.parse(av);
      const bt = bv instanceof Date ? bv.getTime() : Date.parse(bv);
      const aDate = Number.isFinite(at);
      const bDate = Number.isFinite(bt);
      if (aDate && bDate) {
        return (at - bt) * sortOrder;
      }

      // 3) string fallback (case-insensitive)
      const as = toLower(av);
      const bs = toLower(bv);
      if (as < bs) return -1 * sortOrder;
      if (as > bs) return 1 * sortOrder;
      return 0;
    });

    // 9) pagination
    const start = page * rows;
    const endIdx = start + rows;
    const paginated = stock.slice(start, endIdx);

    // 10) response (unified)
    return res.status(200).json({
      stock: paginated,
      stockCount,
      totalQuantity,
    });
  } catch (err) {
    logError("STOCK CONTROLLER - GET STOCK BY EXPIRY DATE: ", err.message);
    console.error(err);
    return res.status(500).json({
      message: "Error retrieving stock",
      error: err.message,
    });
  }
};

const getLowStockByDistributorId = async (req, res) => {
  try {
    // 1) Resolve admin/staff key
    let key = req.user._id;
    if (req.user.role !== "admin") key = req.user.adminId;

    // 2) Parse inputs
    const distributorId = req.params.id;
    const page = parseIntSafe(req.query.page, 0);         // 0-based
    const rows = parseIntSafe(req.query.rows, 10);
    const sortField = req.query.sortField || "product.name";
    const sortOrder = normalizeSortOrder(req.query.sortOrder);
    const filter = toLower(req.query.filter);
    const category = (req.query.category ?? "*").toString().toLowerCase();
    const barcode = (req.query.barcode ?? "")
      .trim()
      .substring(0, 24)
      .toLowerCase();

    // 3) Fetch enriched LOW stock for this distributor
    const result = await dbStock.query(
      "stock/lowStockByUserIdAndDistributorId",
      {
        key: [key, distributorId],
        include_docs: true,
      }
    );

    if (!result.rows?.length) {
      return res.status(200).json({
        stock: [],
        stockCount: 0,
        totalQuantity: 0,
      });
    }

    let stock = result.rows.map((row) => row.doc);

    // 4) Global filter
    if (filter) {
      stock = stock.filter((item) => {
        const p = item.product || {};
        const c = p.category || {};
        const d = item.distributor || {};
        return (
          toLower(p.name).includes(filter) ||
          toLower(p.formula).includes(filter) ||
          toLower(item.batchNumber).includes(filter) ||
          toLower(d.title).includes(filter) ||
          toLower(c.name).includes(filter)
        );
      });
    }

    // 5) Category filter
    if (category !== "*") {
      stock = stock.filter(
        (item) => toLower(item.product?.category?.name) === category
      );
    }

    // 6) Barcode / QR filter
    if (barcode) {
      const normalized = barcode.trim();
      const exact = stock.filter(
        (s) =>
          toLower(s.barcode) === normalized ||
          toLower(s.qrCode) === normalized
      );
      if (exact.length > 0) {
        stock = exact;
      } else {
        return res.status(404).json({
          message: "No match found for the scanned barcode.",
        });
      }
    }

    // 7) Aggregates (pre‑pagination)
    const stockCount = stock.length;
    const totalQuantity = stock.reduce(
      (acc, s) => acc + (Number(s.totalStock) || 0),
      0
    );

    // 8) Sort
    if (sortField) {
      stock.sort((a, b) => {
        const av = getFieldValue(a, sortField);
        const bv = getFieldValue(b, sortField);

        if (!Number.isNaN(Number(av)) && !Number.isNaN(Number(bv))) {
          return (Number(av) - Number(bv)) * sortOrder;
        }

        const aTime = Date.parse(av);
        const bTime = Date.parse(bv);
        if (!Number.isNaN(aTime) && !Number.isNaN(bTime)) {
          return (aTime - bTime) * sortOrder;
        }

        const as = toLower(av);
        const bs = toLower(bv);
        if (as < bs) return -1 * sortOrder;
        if (as > bs) return 1 * sortOrder;
        return 0;
      });
    }

    // 9) Pagination
    const start = page * rows;
    const end = start + rows;
    const paginatedStock = stock.slice(start, end);

    // 10) Response
    return res.status(200).json({
      stock: paginatedStock,
      stockCount,
      totalQuantity,
    });
  } catch (err) {
    logError("STOCK CONTROLLER - GET LOW STOCK: ", err.message);
    console.error(err);
    return res.status(500).json({
      message: "Error retrieving low stock",
      error: err.message,
    });
  }
};

const getLowStock = async (req, res) => {
  try {
    // 1) Resolve key (admin vs staff)
    let key = req.user._id;
    if (req.user.role !== "admin") key = req.user.adminId;

    // 2) Parse inputs
    const page = parseInt(req.query.page) || 0;
    const rows = parseInt(req.query.rows) || 10;
    const sortField = req.query.sortField || "totalStock";
    const sortOrder = parseInt(req.query.sortOrder) === -1 ? -1 : 1;
    const filter = toLower(req.query.filter);
    const category = (req.query.category ?? "*").toString().toLowerCase();
    const barcode = (req.query.barcode ?? "").trim().substring(0, 24).toLowerCase();


    // 3) Fetch enriched low-stock docs
    const result = await dbStock.query("stock/lowStockByUserId", {
      key,
      include_docs: true,
    });

    let stock = (result.rows || []).map((r) => r.doc);

    // 4) Global filter
    if (filter) {
      stock = stock.filter((item) => {
        const p = item.product || {};
        const c = p.category || {};
        const d = item.distributor || {};
        return (
          toLower(p.name).includes(filter) ||
          toLower(p.formula).includes(filter) ||
          toLower(item.batchNumber).includes(filter) ||
          toLower(d.title).includes(filter) ||
          toLower(c.name).includes(filter)
        );
      });
    }

    // 5) Category filter
    if (category !== "*") {
      stock = stock.filter(
        (item) => toLower(item.product?.category?.name) === category
      );
    }

    // 6) Barcode / QR code exact match
    if (barcode) {
      const exact = stock.filter(
        (s) => toLower(s.barcode) === barcode || toLower(s.qrCode) === barcode
      );
      if (exact.length > 0) {
        stock = exact;
      } else {
        return res.status(404).json({ message: "No match found for the scanned barcode." });
      }
    }

    // 7) Aggregates BEFORE pagination
    const stockCount = stock.length;
    let lowStockItems = result.rows.map(row => row.doc);
    const totalQuantity = lowStockItems.reduce((sum, item) => sum + (item.totalStock || 0), 0);

    // Sort the results
    lowStockItems.sort((a, b) => {
      const aValue = getFieldValue(a, sortField)?.toString().toLowerCase() || "";
      const bValue = getFieldValue(b, sortField)?.toString().toLowerCase() || "";

      if (aValue < bValue) return -1 * sortOrder;
      if (aValue > bValue) return 1 * sortOrder;
      return 0;
    });

    // 8) Sort (dot‑notation; numeric/date aware)
    if (sortField) {
      stock.sort((a, b) => {
        const av = getFieldValue(a, sortField);
        const bv = getFieldValue(b, sortField);

        // numeric
        if (!Number.isNaN(Number(av)) && !Number.isNaN(Number(bv))) {
          return (Number(av) - Number(bv)) * sortOrder;
        }
        // dates
        const at = Date.parse(av);
        const bt = Date.parse(bv);
        if (!Number.isNaN(at) && !Number.isNaN(bt)) {
          return (at - bt) * sortOrder;
        }
        // string fallback
        const as = toLower(av);
        const bs = toLower(bv);
        if (as < bs) return -1 * sortOrder;
        if (as > bs) return 1 * sortOrder;
        return 0;
      });
    }

    // 9) Pagination
    const startIndex = page * rows;
    const endIndex = startIndex + rows;
    const paginatedStock = lowStockItems.slice(startIndex, endIndex);

    // 10) Response
    return res.status(200).json({
      stock: paginatedStock,
      stockCount,
      totalQuantity,
    });
  } catch (err) {
    logError("STOCK CONTROLLER - GET LOW STOCK: ", err.message);
    console.error(err);
    return res.status(500).json({
      message: "Error retrieving low stock",
      error: err.message,
    });
  }
};

const getOutOfStock = async (req, res) => {
  try {
    // scope key
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    // paging / sorting / filter
    const page = parseInt(req.query.page) || 0;
    const rows = parseInt(req.query.rows) || 10;
    const sortField = req.query.sortField || "product_name";
    const sortOrder = parseInt(req.query.sortOrder) === -1 ? -1 : 1;
    const filter = (req.query.filter || "").toLowerCase();

    // ⚠️ Pull the underlying stock docs for out-of-stock rows so we can see distributor_id
    // Assumes your view's map emits [key, product_id, ...] and marks out-of-stock entries.
    // Using reduce:false + include_docs:true to get the original stock docs.
    const ooRes = await dbStock.query("stock/outOfStockProducts", {
      startkey: [key],
      reduce: false,
      endkey: [key, {}],
      include_docs: true,
    });

    // collect stock docs (one per batch/distributor that is OOS)
    const stockDocs = (ooRes.rows || [])
      .map(r => r.doc)
      .filter(Boolean);

    if (stockDocs.length === 0) {
      return res.status(200).json({ products: [], productCount: 0 });
    }

    // Build id sets
    const productIds = [...new Set(stockDocs.map(s => s.product_id).filter(Boolean))];
    const distributorIds = [...new Set(stockDocs.map(s => s.distributor_id).filter(Boolean))];

    // Fetch products
    const productKeys = productIds.map(id => [key, id]);
    const productQuery = await dbProducts.query("products/byUserIdAndId", {
      keys: productKeys,
      include_docs: true,
    });
    const productMap = productQuery.rows.reduce((acc, r) => {
      if (r && r.doc) acc[r.doc._id] = r.doc;
      return acc;
    }, {});

    // Fetch categories (unique from products)
    const categoryIds = [...new Set(
      productIds
        .map(id => productMap[id]?.category_id)
        .filter(Boolean)
    )];
    const categoryKeys = categoryIds.map(id => [key, id]);
    const categoryQuery = categoryIds.length
      ? await dbCategories.query("categories/byUserIdAndId", {
        keys: categoryKeys,
        include_docs: true,
      })
      : { rows: [] };
    const categoryMap = categoryQuery.rows.reduce((acc, r) => {
      if (r && r.doc) acc[r.doc._id] = r.doc;
      return acc;
    }, {});

    // Fetch distributors
    const distributorKeys = distributorIds.map(id => [key, id]);
    const distributorQuery = distributorIds.length
      ? await dbDistributors.query("distributors/byUserIdAndId", {
        keys: distributorKeys,
        include_docs: true,
      })
      : { rows: [] };
    const distributorMap = distributorQuery.rows.reduce((acc, r) => {
      if (r && r.doc) acc[r.doc._id] = r.doc;
      return acc;
    }, {});

    // Build rows for response
    const outOfStockProducts = stockDocs.map((s) => {
      const prod = productMap[s.product_id];
      const cat = prod ? categoryMap[prod.category_id] : undefined;
      const dist = s.distributor_id ? distributorMap[s.distributor_id] : undefined;

      return {
        product_id: s.product_id,
        product_name: prod?.name || "Unknown Product",
        category_name: cat?.name || undefined,
        shelfNumber: prod?.shelfNumber || "N/A",
        // 🆕 distributor info
        distributor: dist
          ? { id: dist._id, title: dist.title, phone: dist.phone }
          : undefined,
        // optional extras you may want in the UI
        batchNumber: s.batchNumber || undefined,
        currentStock: s.currentStock ?? 0,
        status: s.status || undefined,
      };
    });

    // Filter (by product name, category or distributor title)
    let filtered = outOfStockProducts;
    if (filter) {
      filtered = outOfStockProducts.filter((row) => {
        const pn = (row.product_name || "").toLowerCase();
        const cn = (row.category_name || "").toLowerCase();
        const dt = (row.distributor?.title || "").toLowerCase();
        return pn.includes(filter) || cn.includes(filter) || dt.includes(filter);
      });
    }

    // Sort (supports nested field paths)
    const getFieldValue = (item, path) =>
      path.split(".").reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : ""), item);

    filtered = filtered.sort((a, b) => {
      const avRaw = getFieldValue(a, sortField);
      const bvRaw = getFieldValue(b, sortField);
      const av = (avRaw ?? "").toString().toLowerCase();
      const bv = (bvRaw ?? "").toString().toLowerCase();
      if (av < bv) return -1 * sortOrder;
      if (av > bv) return 1 * sortOrder;
      return 0;
    });

    // Paginate
    const paginated = filtered.slice(page * rows, (page + 1) * rows);

    // Response
    res.status(200).json({
      products: paginated,
      productCount: filtered.length,
    });
  } catch (err) {
    console.error("PRODUCT CONTROLLER - GET OUT OF STOCK: ", err.message);
    res.status(500).json({
      message: "Error retrieving out-of-stock products",
      error: err.message,
    });
  }
};

const searchMedicinesForDropdown = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const searchTerm = (req.query.q || "").toLowerCase().trim();
    const page = parseInt(req.query.page) || 0;
    const limit = parseInt(req.query.limit) || 10; // Only 10 results per search
    const excludeProductIds = req.query.exclude ? req.query.exclude.split(',') : [];

    // Fetch all stock first (could be optimized with a dedicated view)
    const result = await dbStock.query("stock/byAdminOrStaff", {
      key: key,
      include_docs: true,
    });

    let medicines = result.rows
      .map(row => row.doc)
      .filter(medicine => {
        // Only available medicines
        const available = (medicine?.totalStock ?? 0) > 0;
        if (!available) return false;

        // Exclude already selected products
        if (excludeProductIds.includes(medicine?.product?._id)) return false;

        // Search filter
        if (searchTerm) {
          const name = (medicine?.product?.name ?? "").toLowerCase();
          const formula = (medicine?.product?.formula ?? "").toLowerCase();
          const batch = (medicine?.batchNumber ?? "").toLowerCase();

          return name.includes(searchTerm) ||
            formula.includes(searchTerm) ||
            batch.includes(searchTerm);
        }

        return true;
      });

    // Sort by relevance (name matches first, then formula, then batch)
    if (searchTerm) {
      medicines.sort((a, b) => {
        const aName = (a?.product?.name ?? "").toLowerCase();
        const bName = (b?.product?.name ?? "").toLowerCase();

        const aNameMatch = aName.startsWith(searchTerm) ? 1 : (aName.includes(searchTerm) ? 0.5 : 0);
        const bNameMatch = bName.startsWith(searchTerm) ? 1 : (bName.includes(searchTerm) ? 0.5 : 0);

        if (aNameMatch !== bNameMatch) return bNameMatch - aNameMatch;

        // Secondary sort by stock level (higher stock first)
        return (b?.totalStock ?? 0) - (a?.totalStock ?? 0);
      });
    }

    // Paginate
    const startIndex = page * limit;
    const paginatedMedicines = medicines.slice(startIndex, startIndex + limit);

    // Format response
    const formattedMedicines = paginatedMedicines.map(medicine => ({
      stock_id: medicine._id,
      label: `${medicine?.totalStock ?? ""} | ${medicine?.product?.name ?? ""} | ${String(medicine?.product?.formula ?? "").substring(0, 20)}...`,
      name: medicine?.product?.name ?? "",
      formula: medicine?.product?.formula ?? "",
      batchNumber: medicine?.batchNumber,
      doses: medicine?.product?.doses,
      packing: medicine?.product?.packing,
      totalStock: medicine?.totalStock,
      totalPacking: medicine?.totalPacking,
      stockWarning: medicine?.stockWarning,
      product_id: medicine?.product?._id,
    }));

    res.status(200).json({
      medicines: formattedMedicines,
      hasMore: startIndex + limit < medicines.length,
      total: medicines.length
    });

  } catch (err) {
    console.error("Error searching medicines:", err);
    res.status(500).json({
      message: "Error searching medicines",
      error: err.message
    });
  }
};

const processBulkStockUpdate = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const { distributorId, updates, reason = 'Bulk stock update' } = req.body;

    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({
        message: "Updates array is required and cannot be empty"
      });
    }

    // Verify distributor exists
    const distributorResult = await dbDistributors.query("distributors/byUserIdAndId", {
      key: [key, distributorId],
      include_docs: true,
    });

    if (distributorResult.rows.length === 0) {
      return res.status(404).json({
        message: "Distributor not found"
      });
    }

    const distributor = distributorResult.rows[0].doc;

    const results = {
      total: updates.length,
      successful: 0,
      failed: 0,
      skipped: 0,
      processedItems: [],
      errors: [],
      summary: {
        distributorName: distributor.title,
        processedAt: new Date().toISOString(),
        processedBy: req.user.name || req.user._id
      }
    };

    // Process each update
    for (let i = 0; i < updates.length; i++) {
      const update = updates[i];
      const progress = ((i + 1) / updates.length * 100).toFixed(1);

      try {
        const {
          stockId,
          isSelected = true,
          hasChanges = false,
          newTotalStock,
          newRegularStock,
          newBonusStock,
          newRetailPrice,
          newTradePrice,
          newPurchasePrice,
          newStockWarning,
          newExpiryDate,
          ...otherFields
        } = update;

        // Skip if not selected or no changes
        if (!isSelected || !hasChanges) {
          results.skipped++;
          results.processedItems.push({
            stockId,
            status: 'skipped',
            reason: !isSelected ? 'Not selected' : 'No changes detected',
            progress: `${progress}%`
          });
          continue;
        }

        // Fetch current stock
        const stockResult = await dbStock.query("stock/byUserIdAndId", {
          key: [key, stockId],
          include_docs: true,
        });

        if (stockResult.rows.length === 0) {
          results.failed++;
          results.errors.push({
            stockId,
            error: "Stock item not found",
            progress: `${progress}%`
          });
          continue;
        }

        const originalStock = stockResult.rows[0].doc;
        const previousState = { ...originalStock };

        // Calculate new stock values
        // const updatedRegularStock = newRegularStock !== undefined ? Number(newRegularStock) : originalStock.regularStock;
        // const updatedBonusStock = newBonusStock !== undefined ? Number(newBonusStock) : originalStock.bonusStock;
        // const calculatedTotalStock = updatedRegularStock + updatedBonusStock;
        // const finalTotalStock = newTotalStock !== undefined ? Number(newTotalStock) : calculatedTotalStock;

        // Calculate new stock values (treat inputs as deltas to ADD)
        const addRegular = Number(newRegularStock || 0);
        const addBonus = Number(newBonusStock || 0);

        // Derive delta: prefer the explicit newTotalStock sent by the UI (which is auto-calculated),
        // otherwise fall back to the sum of the parts. This keeps UI/backend consistent.
        const deltaFromParts = addRegular + addBonus;
        const delta = Number.isFinite(Number(newTotalStock)) ? Number(newTotalStock) : deltaFromParts;

        // Add deltas to existing buckets
        const updatedRegularStock = (Number(originalStock.regularStock) || 0) + addRegular;
        const updatedBonusStock = (Number(originalStock.bonusStock) || 0) + addBonus;

        // Final totals are also additive
        const finalTotalStock = (Number(originalStock.totalStock) || 0) + delta;


        // Prepare updated stock object
        const updatedStock = {
          ...originalStock,
          regularStock: updatedRegularStock,
          bonusStock: updatedBonusStock,
          totalStock: finalTotalStock,
          currentStock: finalTotalStock,
          retailPrice: newRetailPrice !== undefined ? Number(newRetailPrice) : originalStock.retailPrice,
          tradePrice: newTradePrice !== undefined ? Number(newTradePrice) : originalStock.tradePrice,
          purchasePrice: newPurchasePrice !== undefined ? Number(newPurchasePrice) : originalStock.purchasePrice,
          stockWarning: newStockWarning !== undefined ? Number(newStockWarning) : originalStock.stockWarning,
          expiryDate: newExpiryDate || originalStock.expiryDate,
          totalPacking: originalStock.product?.packing
            ? Number(originalStock.product.packing) * finalTotalStock
            : originalStock.totalPacking,
          status: finalTotalStock > 0 ? "ACTIVE" : "OUT_OF_STOCK",
          updatedAt: new Date().toISOString(),
          updatedBy: req.user._id,
        };

        // Apply other field updates if provided
        Object.keys(otherFields).forEach(field => {
          if (otherFields[field] !== undefined && otherFields[field] !== null) {
            updatedStock[field] = otherFields[field];
          }
        });

        // Save updated stock
        await dbStock.put(updatedStock);

        // Create history entry
        const changes = getStockChanges(previousState, updatedStock);
        await createStockHistoryEntry(
          updatedStock,
          previousState,
          'BULK_UPDATE',
          req.user,
          {
            ...changes,
            bulk_update: true,
            progress_percentage: progress
          },
          `${reason} - Bulk update (${i + 1}/${updates.length})`
        );

        results.successful++;
        results.processedItems.push({
          stockId,
          productName: originalStock.product?.name || 'Unknown Product',
          status: 'success',
          changes: {
            totalStock: {
              from: originalStock.totalStock,
              to: finalTotalStock
            },
            retailPrice: newRetailPrice !== undefined ? {
              from: originalStock.retailPrice,
              to: newRetailPrice
            } : null
          },
          progress: `${progress}%`
        });

      } catch (err) {
        results.failed++;
        results.errors.push({
          stockId: update.stockId,
          error: err.message,
          progress: `${progress}%`
        });
        logError(`BULK UPDATE ERROR - Stock ${update.stockId}: `, err.message);
      }
    }

    // Final summary
    results.summary.successRate = ((results.successful / results.total) * 100).toFixed(1);
    results.summary.completedAt = new Date().toISOString();

    res.status(200).json({
      message: `Bulk update completed: ${results.successful} successful, ${results.failed} failed, ${results.skipped} skipped`,
      results
    });

  } catch (err) {
    logError("STOCK CONTROLLER - PROCESS BULK UPDATE: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error processing bulk stock update",
      error: err.message,
    });
  }
};
const processBulkStockCreation = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const { distributorId, stockItems, invoiceId, totalInvoiceAmount, paidAmount, reason = 'Bulk stock creation' } = req.body;

    if (!Array.isArray(stockItems) || stockItems.length === 0) {
      return res.status(400).json({
        message: "Stock items array is required and cannot be empty"
      });
    }

    if (!invoiceId) {
      return res.status(400).json({ message: "Invoice ID is required" });
    }

    // Verify distributor
    const distributorResult = await dbDistributors.query("distributors/byUserIdAndId", {
      key: [key, distributorId],
      include_docs: true,
    });

    if (distributorResult.rows.length === 0) {
      return res.status(404).json({ message: "Distributor not found" });
    }

    const distributor = distributorResult.rows[0].doc;

    const results = {
      total: stockItems.length,
      successful: 0,
      failed: 0,
      createdStockIds: [],
      errors: [],
      summary: {
        distributorName: distributor.title,
        invoiceId,
        totalInvoiceAmount,
        paidAmount,
        remainingAmount: totalInvoiceAmount - paidAmount,
        processedAt: new Date().toISOString(),
        processedBy: req.user.name || req.user._id
      }
    };

    const createdStocks = [];

    // Create each stock item
    for (let i = 0; i < stockItems.length; i++) {
      const item = stockItems[i];
      const progress = ((i + 1) / stockItems.length * 100).toFixed(1);

      try {
        // Fetch product
        const productResult = await dbProducts.query("products/byUserIdAndId", {
          key: [key, item.product_id],
          include_docs: true,
        });

        if (productResult.rows.length === 0) {
          results.failed++;
          results.errors.push({
            productId: item.product_id,
            error: "Product not found",
            progress: `${progress}%`
          });
          continue;
        }

        const product = productResult.rows[0].doc;

        const regularStock = Number(item.regularStock) || 0;
        const bonusStock = Number(item.bonusStock) || 0;
        const totalStock = regularStock + bonusStock;

        const stock = {
          _id: uuid(),
          product_id: item.product_id,
          distributor_id: distributorId,
          product: product,
          distributor: distributor,
          invoiceId: invoiceId, // New field
          regularStock,
          bonusStock,
          totalStock,
          currentStock: totalStock,
          totalPacking: product?.packing > 0 ? Number(product.packing) * totalStock : 0,
          stockWarning: Number(item.stockWarning) || Math.ceil(totalStock * 0.1),
          purchasePrice: Number(item.purchasePrice) || 0,
          retailPrice: Number(item.retailPrice) || 0,
          tradePrice: Number(item.tradePrice) || 0,
          decreaseSalePercent: Number(item.decreaseSalePercent) || 0,
          withHoldingTax: Number(item.withHoldingTax) || 0,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate,
          barcode: item.barcode,
          qrCode: item.qrCode,
          status: 'ACTIVE',
          createdBy: req.user._id,
          createdAt: new Date().toISOString(),
          updatedBy: req.user._id,
          updatedAt: new Date().toISOString(),
        };

        if (req.user.role !== "admin") {
          stock.admin = req.user.adminId;
        }

        await dbStock.put(stock);
        createdStocks.push(stock);

        // Create history entry
        await createStockHistoryEntry(
          stock,
          null,
          'CREATE',
          req.user,
          {
            initial_stock: { regular: regularStock, bonus: bonusStock, total: totalStock },
            product_name: product.name,
            distributor_name: distributor.title,
            batch_number: stock.batchNumber,
            invoice_id: invoiceId
          },
          `${reason} - Invoice: ${invoiceId}`
        );

        results.successful++;
        results.createdStockIds.push(stock._id);

      } catch (err) {
        results.failed++;
        results.errors.push({
          productId: item.product_id,
          error: err.message,
          progress: `${progress}%`
        });
        logError(`BULK CREATE ERROR - Product ${item.product_id}: `, err.message);
      }
    }

    // Update distributor ledger with invoice
    const distributorDoc = { ...distributor };
    if (!Array.isArray(distributorDoc.ledger)) distributorDoc.ledger = [];

    distributorDoc.ledger.push({
      invoiceId: invoiceId,
      stockIds: results.createdStockIds,
      totalAmount: totalInvoiceAmount,
      paidAmount: paidAmount,
      remainingAmount: totalInvoiceAmount - paidAmount,
      payments: [{
        amount: paidAmount,
        date: new Date().toISOString(),
        paymentMethod: 'Initial Payment'
      }],
      createdAt: new Date().toISOString(),
      reason: reason
    });

    distributorDoc.updatedAt = new Date().toISOString();
    distributorDoc.updatedBy = req.user._id;
    await dbDistributors.put({ ...distributorDoc, _rev: distributorDoc._rev });

    results.summary.successRate = ((results.successful / results.total) * 100).toFixed(1);
    results.summary.completedAt = new Date().toISOString();

    res.status(201).json({
      message: `Bulk creation completed: ${results.successful} created, ${results.failed} failed`,
      results
    });

  } catch (err) {
    logError("STOCK CONTROLLER - PROCESS BULK CREATE: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error processing bulk stock creation",
      error: err.message,
    });
  }
};

// Export it
module.exports = {
  // ... existing exports
  processBulkStockCreation,
};

const getStockForBulkUpdate = async (req, res) => {
  try {
    // 1) Resolve key (admin vs staff)
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    // 2) Parse inputs
    const distributorId = req.params.id; // comes from route: /stock/bulk-update/distributor/:id
    const searchTerm = (req.query.q || "").toLowerCase().trim();
    const page = parseInt(req.query.page) || 0;
    const limit = parseInt(req.query.limit) || 500;
    const includeZero = req.query.includeZero !== "false";
    const excludeProductIds = req.query.exclude ? req.query.exclude.split(",") : [];

    // 3) Verify distributor exists
    const distributorResult = await dbDistributors.query("distributors/byUserIdAndId", {
      key: [key, distributorId],
      include_docs: true,
    });

    if (distributorResult.rows.length === 0) {
      return res.status(404).json({ message: "Distributor not found" });
    }
    const distributor = distributorResult.rows[0].doc;

    // 4) Fetch all stock for this distributor
    const result = await dbStock.query("stock/byUserIdAndDistributorId", {
      key: [key, distributorId],
      include_docs: true,
    });

    let stockItems = result.rows.map((row) => row.doc);

    // 5) Filter and search
    stockItems = stockItems.filter((item) => {
      // Only hide zero-stock when explicitly asked
      if (!includeZero && (item?.totalStock ?? 0) <= 0) return false;
      if (excludeProductIds.includes(item?.product?._id)) return false;
      if (searchTerm) {
        const name = (item?.product?.name ?? "").toLowerCase();
        const formula = (item?.product?.formula ?? "").toLowerCase();
        const batch = (item?.batchNumber ?? "").toLowerCase();
        return (
          name.includes(searchTerm) ||
          formula.includes(searchTerm) ||
          batch.includes(searchTerm)
        );
      }
      return true;
    });

    // 6) Sort (same logic as before)
    if (searchTerm) {
      stockItems.sort((a, b) => {
        const aName = (a?.product?.name ?? "").toLowerCase();
        const bName = (b?.product?.name ?? "").toLowerCase();

        const aNameMatch = aName.startsWith(searchTerm) ? 1 : aName.includes(searchTerm) ? 0.5 : 0;
        const bNameMatch = bName.startsWith(searchTerm) ? 1 : bName.includes(searchTerm) ? 0.5 : 0;

        if (aNameMatch !== bNameMatch) return bNameMatch - aNameMatch;
        return (b?.totalStock ?? 0) - (a?.totalStock ?? 0);
      });
    }

    // 7) Pagination
    const startIndex = page * limit;
    const paginatedStock = stockItems.slice(startIndex, startIndex + limit);

    // 8) Format response with editable fields prefilled
    const formattedStockItems = paginatedStock.map((item) => ({
      ...item,

      // Editable fields for frontend (initialize with current DB values or 0)
      newRegularStock: item.regularStock = 0 ?? 0,
      newBonusStock: item.bonusStock = 0 ?? 0,
      newTotalStock: item.totalStock = 0 ?? 0,
      newRetailPrice: item.retailPrice ?? 0,
      newTradePrice: item.tradePrice ?? 0,
      newPurchasePrice: item.purchasePrice ?? 0,
      newStockWarning: item.stockWarning ?? 0,
      newExpiryDate: item.expiryDate || "",

      // Extra flags for UI
      isSelected: true,
      hasChanges: false,
    }));

    // 9) Response
    return res.status(200).json({
      distributor,
      stockItems: formattedStockItems,
      hasMore: startIndex + limit < stockItems.length,
      total: stockItems.length,
    });
  } catch (err) {
    logError("STOCK CONTROLLER - GET STOCK FOR BULK UPDATE: ", err.message);
    console.error("Error fetching stock for bulk update:", err);
    return res.status(500).json({
      message: "Error fetching stock for bulk update",
      error: err.message,
    });
  }
};


/**
 * Expiry dashboard (Phase 3): one range query over stock/byUserIdAndExpiryDate that
 * returns already-expired + near-expiry stock, bucketed into expired / <=30d / <=90d,
 * each item decorated with daysToExpiry and writeOffValue (qty * purchasePrice).
 */
const getExpiryReport = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") key = req.user.adminId;

    const filter = toLower(req.query.filter);

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const end = new Date(now);
    end.setDate(now.getDate() + 90); // fixed 90-day near-expiry window
    const endStr = end.toISOString().split("T")[0];

    // Single DB-side range: all stock with expiryDate <= today+90 (includes expired,
    // whose dates sort before today). startkey [key] captures every [key, expiryDate] row.
    const result = await dbStock.query("stock/byUserIdAndExpiryDate", {
      startkey: [key],
      endkey: [key, endStr],
      include_docs: true,
    });

    let stock = (result.rows || []).map((r) => r.doc).filter(Boolean);

    if (filter) {
      stock = stock.filter((item) => {
        const p = item.product || {};
        const c = p.category || {};
        const d = item.distributor || {};
        return (
          toLower(p.name).includes(filter) ||
          toLower(p.formula).includes(filter) ||
          toLower(item.batchNumber).includes(filter) ||
          toLower(d.title).includes(filter) ||
          toLower(c.name).includes(filter)
        );
      });
    }

    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const todayMid = Date.parse(todayStr + "T00:00:00Z");

    const decorate = (s) => {
      const expMid = Date.parse((s.expiryDate || "").split("T")[0] + "T00:00:00Z");
      const daysToExpiry = Number.isFinite(expMid)
        ? Math.round((expMid - todayMid) / MS_PER_DAY)
        : null;
      const qty = Number(s.totalStock) || 0;
      const cost = Number(s.purchasePrice) || 0;
      return { ...s, daysToExpiry, writeOffValue: +(qty * cost).toFixed(2) };
    };

    const expired = [];
    const within30 = [];
    const within90 = [];

    for (const s of stock) {
      const d = decorate(s);
      if (d.daysToExpiry === null) continue;
      if (d.daysToExpiry < 0) expired.push(d);
      else if (d.daysToExpiry <= 30) within30.push(d);
      else within90.push(d); // 31..90
    }

    const byDaysAsc = (a, b) => a.daysToExpiry - b.daysToExpiry;
    expired.sort(byDaysAsc);
    within30.sort(byDaysAsc);
    within90.sort(byDaysAsc);

    const sumWriteOff = (arr) =>
      +arr.reduce((acc, s) => acc + (s.writeOffValue || 0), 0).toFixed(2);

    return res.status(200).json({
      generatedAt: new Date().toISOString(),
      buckets: {
        expired: { items: expired, count: expired.length, writeOffValue: sumWriteOff(expired) },
        within30: { items: within30, count: within30.length, writeOffValue: sumWriteOff(within30) },
        within90: { items: within90, count: within90.length, writeOffValue: sumWriteOff(within90) },
      },
    });
  } catch (err) {
    logError("STOCK CONTROLLER - GET EXPIRY REPORT: ", err.message);
    console.error(err);
    return res.status(500).json({ message: "Error building expiry report", error: err.message });
  }
};

/**
 * Phase 7 — Stock valuation. Σ(totalStock × purchasePrice) across in-stock batches,
 * plus retail value / potential profit, and a per-category breakdown.
 */
const getStockValuation = async (req, res) => {
  try {
    const key = req.user.role === "admin" ? req.user._id : req.user.adminId;
    const result = await dbStock.query("stock/byAdminOrStaff", { key, include_docs: true });
    const stocks = result.rows.map((r) => r.doc).filter((d) => d && !d._deleted);

    let totalCostValue = 0;
    let totalRetailValue = 0;
    let batchCount = 0;
    const skuSet = new Set();
    const catMap = Object.create(null);

    for (const s of stocks) {
      const qty = Number(s.totalStock) || 0;
      if (qty <= 0) continue;
      const cost = Number(s.purchasePrice) || 0;
      const retail = Number(s.retailPrice) || 0;
      const costValue = qty * cost;
      const retailValue = qty * retail;

      totalCostValue += costValue;
      totalRetailValue += retailValue;
      batchCount += 1;
      if (s.product_id) skuSet.add(s.product_id);

      const catName = s.product?.category?.name || "Uncategorized";
      if (!catMap[catName]) {
        catMap[catName] = { category: catName, costValue: 0, retailValue: 0, qty: 0, batches: 0 };
      }
      catMap[catName].costValue += costValue;
      catMap[catName].retailValue += retailValue;
      catMap[catName].qty += qty;
      catMap[catName].batches += 1;
    }

    const byCategory = Object.values(catMap)
      .map((c) => ({
        ...c,
        costValue: +c.costValue.toFixed(2),
        retailValue: +c.retailValue.toFixed(2),
      }))
      .sort((a, b) => b.costValue - a.costValue);

    return res.status(200).json({
      totalCostValue: +totalCostValue.toFixed(2),
      totalRetailValue: +totalRetailValue.toFixed(2),
      potentialProfit: +(totalRetailValue - totalCostValue).toFixed(2),
      batchCount,
      skuCount: skuSet.size,
      byCategory,
    });
  } catch (err) {
    logError("STOCK CONTROLLER - GET STOCK VALUATION: ", err.message);
    console.error(err);
    return res.status(500).json({ message: "Error building stock valuation", error: err.message });
  }
};

module.exports = {
  createStock,
  getStock,
  getStockByDistributorId,
  getLowStockByDistributorId,
  getStockByExpiryDate,
  getExpiryReport,
  getStockValuation,
  getLowStock,
  getOutOfStock,
  getStockForBulkUpdate,
  updateStock,
  bulkStock,
  processBulkStockUpdate,
  processBulkStockCreation,
  searchMedicinesForDropdown,
  deleteStock,
};

