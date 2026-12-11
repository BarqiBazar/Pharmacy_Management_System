const { v4: uuidv4 } = require("uuid");
const { startOfDay, endOfDay, parseISO, format, addDays, compareAsc } = require("date-fns");

const { generateTransactionRef } = require("../utils/helpers");
const { logError } = require("../utils/logger");
const { dbPatients, dbProducts, dbTransactions, dbStock, dbExpenses, dbRefund, dbSettings } = require("../db/config");
const { findExpired, checkTotals } = require("../utils/saleRules");
const { createStockHistoryEntry } = require("./stockHistory.controller");

const createTransaction = async (req, res) => {
  const {
    patient_id,
    items = [],
    serviceFee = 0,
    fee = 0,
    subTotal = 0,
    discount = 0,
    grandTotal = 0,
    paidAmount = 0,
    change = 0,
    procedures = [],
    orderNumber, // optional if converting a pending
  } = req.body;

  // Clinic scope: ALWAYS admin id
  const adminId = req.user.role === "admin" ? req.user._id : req.user.adminId;
  const createdByUser = req.user;

  try {
    // ---- Basic validations
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "At least one item is required." });
    }
    for (const it of items) {
      if (!it?.stock_id || !it?.batchNumber || !it?.unitType) {
        return res.status(400).json({ message: "Each item requires stock_id, batchNumber and unitType." });
      }
      if (Number(it.quantity) <= 0) {
        return res.status(400).json({ message: "Item quantity must be greater than 0." });
      }
    }

    // ---- Resolve/attach patient snapshot
    let patientDoc = null;
    let patientSnapshot = { patient_name: "Walk-in", patient_phone: "", patient_ref: "" };
    if (patient_id !== "walk-in") {
      const pResp = await dbPatients.query("patients/byUserIdAndId", {
        key: [adminId, patient_id],
        include_docs: true,
      });
      if (!pResp.rows.length) {
        return res.status(404).json({ message: "Patient not found" });
      }
      patientDoc = pResp.rows[0].doc;
      patientSnapshot = {
        patient_name: patientDoc?.name || "Unknown",
        patient_phone: patientDoc?.phone || "",
        patient_ref: patientDoc?.patient_id || "",
      };
    }

    // ---- If this is finalizing a PENDING transaction with same orderNumber
    let transaction = null;
    if (orderNumber) {
      const pendingRes = await dbTransactions.query(
        "transactions/byUserIdAndOrderNumberAndPendingStatus",
        { key: [adminId, orderNumber], include_docs: true }
      );
      if (pendingRes.rows.length > 0) {
        transaction = pendingRes.rows[0].doc;
      }
    }

    // ---- Batch fetch all stocks for items
    const stockKeys = items.map((it) => [adminId, it.stock_id, it.batchNumber]);
    const stockResp = await dbStock.query("stock/byUserIdStockIdAndBatch", {
      keys: stockKeys,
      include_docs: true,
    });
    const stockDocs = stockResp.rows.map(r => r.doc).filter(Boolean);

    if (stockDocs.length !== items.length) {
      return res.status(404).json({ message: "One or more stock entries not found (id/batch mismatch)." });
    }

    // Map: (stock_id|batch) -> stockDoc
    const sbKey = (sid, b) => `${sid}||${b || ""}`;
    const stockMap = Object.create(null);
    for (const s of stockDocs) stockMap[sbKey(s._id, s.batchNumber)] = s;

    // ---- Batch fetch all products for those stocks
    const productIds = [...new Set(stockDocs.map(s => s.product_id))];
    const productResp = await dbProducts.query("products/byUserIdAndId", {
      keys: productIds.map(pid => [adminId, pid]),
      include_docs: true,
    });
    const prodMap = productResp.rows.reduce((acc, r) => {
      if (r.doc) acc[r.doc._id] = r.doc;
      return acc;
    }, Object.create(null));

    // ---- Validate availability first (no partial writes)
    for (const it of items) {
      const st = stockMap[sbKey(it.stock_id, it.batchNumber)];
      if (!st) {
        return res.status(404).json({ message: `Stock not found for stock_id=${it.stock_id}, batch=${it.batchNumber}` });
      }
      const prod = prodMap[st.product_id];
      const packing = Number(prod?.packing || 1);

      const qty = Number(it.quantity) || 0;
      if (it.unitType === "product") {
        if (qty > Number(st.totalStock || 0)) {
          return res.status(400).json({
            message: `Insufficient stock for "${prod?.name || it.product_name || "Unknown"}". Available: ${st.totalStock}`,
          });
        }
      } else if (it.unitType === "subUnit") {
        if (qty > Number(st.totalPacking || 0)) {
          return res.status(400).json({
            message: `Insufficient packing for "${prod?.name || it.product_name || "Unknown"}". Available: ${st.totalPacking}`,
          });
        }
      } else {
        return res.status(400).json({ message: `Invalid unitType "${it.unitType}" for stock_id=${it.stock_id}` });
      }
    }

    // ---- Rules the POS screen applies, enforced here too
    const settingsResp = await dbSettings.query("settings/byUserId", { key: adminId, include_docs: true });
    if (settingsResp.rows[0]?.doc?.expiryPolicy === "block") {
      const expired = findExpired(stockDocs);
      if (expired) {
        return res.status(400).json({
          message: `"${prodMap[expired.product_id]?.name || "Unknown"}" (batch ${expired.batchNumber}) has expired. Sale blocked by settings.`,
        });
      }
    }
    const saleError = checkTotals(
      items.map((it) => {
        const stock = stockMap[sbKey(it.stock_id, it.batchNumber)];
        return {
          stock,
          packing: Number(prodMap[stock.product_id]?.packing || 1),
          unitType: it.unitType,
          quantity: Number(it.quantity),
        };
      }),
      req.body
    );
    if (saleError) {
      return res.status(400).json({ message: saleError });
    }

    // ---- Prepare transaction shell (new or from pending)
    const nowISO = new Date().toISOString();
    if (transaction) {
      // Finalize pending
      transaction.patient_id = patient_id;
      transaction.status = "paid";
      transaction.items = items; // will be mutated to snapshot below
      transaction.subTotal = Number(subTotal) || 0;
      transaction.grandTotal = Number(grandTotal) || 0;
      transaction.paidAmount = Number(paidAmount) || 0;
      transaction.change = Number(change) || 0;
      transaction.procedures = Array.isArray(procedures) ? procedures : [];
      transaction.serviceFee = Number(serviceFee) || 0;
      transaction.fee = Number(fee) || 0;
      transaction.discount = Number(discount) || 0;
      transaction.updatedAt = nowISO;
      transaction.adminId = adminId;                 // ensure ownership
      transaction.createdBy = req?.user?._id || null;
      transaction.createdByUser = createdByUser;
    } else {
      transaction = {
        _id: uuidv4(),
        patient_id,
        orderNumber: orderNumber || await generateTransactionRef(),
        items, // will be mutated to snapshot below
        serviceFee: Number(serviceFee) || 0,
        fee: Number(fee) || 0,
        subTotal: Number(subTotal) || 0,
        discount: Number(discount) || 0,
        grandTotal: Number(grandTotal) || 0,
        paidAmount: Number(paidAmount) || 0,
        change: Number(change) || 0,
        procedures: Array.isArray(procedures) ? procedures : [],
        status: "paid",
        adminId,
        createdBy: req.user._id,
        createdByUser,
        createdAt: nowISO,
        updatedAt: nowISO,
      };
    }

    // Attach patient snapshot (immutable receipt)
    transaction.patient_name = patientSnapshot.patient_name;
    transaction.patient_phone = patientSnapshot.patient_phone;
    transaction.patient_ref = patientSnapshot.patient_ref;

    // Phase 5 (khata): server-authoritative credit fields. Walk-in can never owe.
    const isCredit = patient_id !== "walk-in";
    // paidAmount is the money kept (ledger and reports); extra cash is change.
    const cashReceived = Number(paidAmount) || 0;
    const totalNum = Number(grandTotal) || 0;
    const paidNum = Math.min(cashReceived, totalNum);
    transaction.cashReceived = cashReceived;
    transaction.paidAmount = paidNum;
    transaction.change = +(cashReceived - paidNum).toFixed(2);
    const amountDue = isCredit ? Math.max(0, +(totalNum - paidNum).toFixed(2)) : 0;
    transaction.customer = isCredit ? patient_id : null;
    transaction.amountDue = amountDue;
    transaction.paymentStatus =
      !isCredit || amountDue <= 0 ? "paid" : paidNum <= 0 ? "unpaid" : "partial";

    // ---- Apply deductions + snapshot item details
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const stockEntry = stockMap[sbKey(item.stock_id, item.batchNumber)];
      const product = prodMap[stockEntry.product_id];

      const productPacking = Number(product?.packing || 1);

      // Snapshot BEFORE (for history)
      const prevTotalStock = Number(stockEntry.totalStock) || 0;
      const prevTotalPacking = Number(stockEntry.totalPacking) || 0;

      const qty = Number(item.quantity) || 0;
      const unitType = item.unitType;

      // Normalize sold units
      const soldUnits = unitType === "product" ? qty : (qty / productPacking);
      const soldPacking = unitType === "subUnit" ? qty : (qty * productPacking);

      // Deduct inventory
      if (unitType === "product") {
        stockEntry.totalStock = Number(prevTotalStock - qty);
        stockEntry.totalPacking = stockEntry.totalStock > 0 ? Math.ceil(stockEntry.totalStock * productPacking) : 0;
      } else {
        // subUnit
        const newPacking = Math.max(0, prevTotalPacking - qty);
        const newStock = newPacking / productPacking;
        stockEntry.totalPacking = newPacking;
        stockEntry.totalStock = newStock > 0 ? parseFloat(newStock.toFixed(2)) : 0;
      }

      if (stockEntry.totalStock <= 0) {
        stockEntry.totalStock = 0;
        stockEntry.totalPacking = 0;
        stockEntry.status = "OUT_OF_STOCK";
      }

      // Persist stock change. Keep the new revision on the shared in-memory doc: a pack line and
      // a loose line of the same batch update the same document, and a stale _rev caused
      // "Document update conflict".
      const stockPut = await dbStock.put(stockEntry);
      stockEntry._rev = stockPut.rev;

      // Enrich/snapshot line item with frozen values (receipt)
      const lineRetail = Number(stockEntry.retailPrice || item.retailPrice || 0);
      const linePurchase = Number(stockEntry.purchasePrice || item.purchasePrice || 0);
      const lineTotal =
        item.totalPrice !== undefined
          ? Number(item.totalPrice) || 0
          : (unitType === "product" ? lineRetail * qty : (productPacking > 0 ? (lineRetail / productPacking) * qty : lineRetail * qty));

      transaction.items[idx] = {
        ...item,
        // frozen fields
        product_name: product?.name || item.product_name || "Unknown Product",
        product_packing: productPacking,
        retailPrice: lineRetail,
        purchasePrice: linePurchase,
        shelfNumber: product?.shelfNumber || "",
        // snapshot remaining AFTER sale (kept to match your existing shape)
        totalStock: Number(stockEntry.totalStock) || 0,
        totalPacking: Number(stockEntry.totalPacking) || 0,
        // totals
        totalPrice: lineTotal,
      };

      // Write stock history (non-blocking to the sale)
      try {
        await createStockHistoryEntry(
          // current stock state (after change)
          {
            _id: stockEntry._id,
            stock_id: stockEntry._id,
            adminId: stockEntry.adminId || adminId,
            product_id: stockEntry.product_id,
            distributor_id: stockEntry.distributor_id || null,
            batchNumber: stockEntry.batchNumber,
            totalStock: Number(stockEntry.totalStock) || 0,
            totalPacking: Number(stockEntry.totalPacking) || 0,
          },
          // previous stock state (before change)
          {
            stock_id: stockEntry._id,
            adminId: stockEntry.adminId || adminId,
            product_id: stockEntry.product_id,
            distributor_id: stockEntry.distributor_id || null,
            batchNumber: stockEntry.batchNumber,
            totalStock: prevTotalStock,
            totalPacking: prevTotalPacking,
          },
          "SALE",
          req.user,
          {
            transaction_id: transaction._id,
            orderNumber: transaction.orderNumber,
            unitType,
            soldUnits,
            soldPacking,
            opening: { totalStock: prevTotalStock, totalPacking: prevTotalPacking },
            closing: {
              totalStock: Number(stockEntry.totalStock) || 0,
              totalPacking: Number(stockEntry.totalPacking) || 0,
            },
            product: { id: product._id || product.id, name: product.name, packing: productPacking },
            distributor: stockEntry.distributor_id ? { id: stockEntry.distributor_id } : undefined,
            batchNumber: stockEntry.batchNumber,
            salePrice: lineRetail,
          },
          "Sale transaction deduction"
        );
      } catch (historyErr) {
        console.error("createStockHistoryEntry(SALE) failed:", historyErr);
        logError("STOCK HISTORY WRITE (SALE) FAILED", historyErr);
      }
    }

    // ---- Save transaction (new or updated pending)
    if (transaction._rev) {
      await dbTransactions.put(transaction);
    } else {
      await dbTransactions.put(transaction);
    }

    return res.status(201).json(transaction);
  } catch (err) {
    console.error(err);
    logError("TRANSACTION CONTROLLER - CREATE TRANSACTION: ", err);
    return res.status(500).json({ message: err.message });
  }
};

const getAllTransactions = async (req, res) => {
  try {
    const adminId = req.user.role === "admin" ? req.user._id : req.user.adminId;

    const page = parseInt(req.query.page) || 0;
    const rows = parseInt(req.query.rows) || 10;
    const sortField = req.query.sortField || "createdAt";
    const sortOrder = req.query.sortOrder === "1" ? 1 : -1;
    const filter = (req.query.filter || "").toLowerCase();

    //  Pull all transactions for this admin
    const txResp = await dbTransactions.query("transactions/byAdminOrStaff", {
      key: adminId,
      include_docs: true,
      // stale: "update_after", // ⚡ safer than stale=false, avoids forcing index rebuild every time
    });

    let transactions = txResp.rows.map(r => r.doc);

    //  Apply filter (searchable fields)
    if (filter) {
      const norm = v => (v ?? "").toString().toLowerCase();
      transactions = transactions.filter(t =>
        norm(t.orderNumber).includes(filter) ||
        norm(t.patient_name).includes(filter) ||
        norm(t.patient_phone).includes(filter) ||
        norm(t.patient_ref).includes(filter) ||
        norm(t._id).includes(filter)
      );
    }

    //  Sorting (special handling for createdAt as date)
    transactions.sort((a, b) => {
      let aVal = (a?.[sortField] ?? "").toString().toLowerCase();
      let bVal = (b?.[sortField] ?? "").toString().toLowerCase();

      if (sortField === "createdAt") {
        aVal = new Date(a?.createdAt || 0).getTime();
        bVal = new Date(b?.createdAt || 0).getTime();
      }

      if (aVal < bVal) return -1 * sortOrder;
      if (aVal > bVal) return 1 * sortOrder;
      return 0;
    });

    //  Pagination
    const totalTransactions = transactions.length;
    const paginated = transactions.slice(page * rows, (page + 1) * rows);

    //  Respond
    return res.status(200).json({
      transactions: paginated,
      totalTransactions,
      pageInfo: { page, rows, sortField, sortOrder }
    });
  } catch (err) {
    console.error("Error at getAllTransactions:", err);
    return res.status(500).json({ message: "Internal server error", error: err.message });
  }
};

const getTransactionsByStatus = async (req, res) => {
  try {
    const adminId = req.user.role === "admin" ? req.user._id : req.user.adminId;

    // --- Validate status ---
    const rawStatus = (req.params.status || req.query.status || "").toString().trim().toLowerCase();
    const allowed = new Set(["paid", "pending", "delete", "refund"]);
    if (!allowed.has(rawStatus)) {
      return res.status(400).json({
        message: `Invalid status "${rawStatus}". Allowed: ${[...allowed].join(", ")}`
      });
    }

    // --- Query params ---
    const page = parseInt(req.query.page) || 0;
    const rows = parseInt(req.query.rows) || 10;
    const sortField = req.query.sortField || "createdAt";
    const sortOrder = req.query.sortOrder === "1" ? 1 : -1;
    const filter = (req.query.filter || "").toLowerCase();

    // --- Fetch all transactions for this admin ---
    const txResp = await dbTransactions.query("transactions/byAdminOrStaff", {
      key: adminId,
      include_docs: true,
      // stale: "update_after", // ⚡ better than stale=false for speed unless you need real-time
    });

    // --- Filter by status first ---
    let transactions = txResp.rows
      .map(r => r.doc)
      .filter(tx => (tx.status || "").toLowerCase() === rawStatus);

    // --- Apply filter (search term) ---
    if (filter) {
      const norm = v => (v ?? "").toString().toLowerCase();
      transactions = transactions.filter(t =>
        norm(t.orderNumber).includes(filter) ||
        norm(t.patient_name).includes(filter) ||
        norm(t.patient_phone).includes(filter) ||
        norm(t.patient_ref).includes(filter) ||
        norm(t._id).includes(filter)
      );
    }

    // --- Sort ---
    transactions.sort((a, b) => {
      let aVal = (a?.[sortField] ?? "").toString().toLowerCase();
      let bVal = (b?.[sortField] ?? "").toString().toLowerCase();

      if (sortField === "createdAt") {
        aVal = new Date(a?.createdAt || 0).getTime();
        bVal = new Date(b?.createdAt || 0).getTime();
      }

      if (aVal < bVal) return -1 * sortOrder;
      if (aVal > bVal) return 1 * sortOrder;
      return 0;
    });

    // --- Paginate ---
    const totalTransactions = transactions.length;
    const paginated = transactions.slice(page * rows, (page + 1) * rows);

    // --- Respond ---
    return res.status(200).json({
      transactions: paginated,
      totalTransactions,
      status: rawStatus,
      pageInfo: { page, rows, sortField, sortOrder }
    });
  } catch (err) {
    console.error("Error at getTransactionsByStatus:", err);
    return res.status(500).json({ message: "Internal server error", error: err.message });
  }
};

const createPendingTransaction = async (req, res) => {
  const { patient_id, total = 0, items = [], paidAmount = 0, procedures } = req.body;
  let currentPatient = null;

  try {
    let key = req.user._id;

    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    try {
      const existingPatient = await dbPatients.query("patients/byUserIdAndId", {
        key: [key, patient_id],
        include_docs: true,
      });

      if (existingPatient.rows.length === 0) {
        return res.status(404).json({ message: "Customer not found" });
      }
      currentPatient = existingPatient.rows[0].doc;
    } catch (err) {
      return res.status(500).json({ message: err.message });
    }

    // Validate all items before processing
    const stockQueries = items.map((item) => [key, item?.stock_id, item?.batchNumber]);
    const existingStock = await dbStock.query(
      "stock/byUserIdStockIdAndBatch",
      {
        keys: stockQueries,
        include_docs: true,
      }
    );

    const existingStockDocs = existingStock.rows.map((row) => row.doc);

    // Check if all products are valid
    if (existingStockDocs.length !== items.length) {
      return res.status(404).json({ message: "One or more items not found" });
    }

    const updatedItems = items.map((item) => {
      const stock = existingStockDocs.find((s) => s?._id === item?.stock_id);

      return {
        stock_id: stock?._id,
        dosageTimes: item.dosageTimes,
        quantity: item?.quantity || 1,
        unitType: item?.unitType,
      };
    });

    // Calculate total price
    // const total = updatedItems.reduce((sum, item) => sum + item.stock.price * (item?.quantity || 1), 0);

    const newTransaction = {
      _id: uuidv4(),
      orderNumber: await generateTransactionRef(),
      patient_id: currentPatient._id,
      items: updatedItems,
      procedures,
      total,
      paidAmount,
      status: "pending",
      createdBy: req.user._id,
      createdAt: new Date().toISOString(),
    };

    if (req.user.role !== "admin") {
      newTransaction.admin = req.user.adminId;
    }

    await dbTransactions.put(newTransaction);
    res.status(201).json(newTransaction);
  } catch (err) {
    console.error("Error creating pending transaction:", err);
    logError("TRANSACTION CONTROLLER - CREATE PENDING TRANSACTION: ", err);
    res.status(500).json({ message: err.message });
  }
};

const getPendingOrders = async (req, res) => {
  try {
    let key = req.user._id;

    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const response = await dbTransactions.query(
      "transactions/byUserIdAndPendingStatus",
      {
        key: key,
        include_docs: true,
      }
    );
    const orders = response.rows.map((row) => row.doc);

    // Augment each order with product, stock, and patient details
    const augmentedOrders = await Promise.all(
      orders.map(async (order) => {
        // Fetch patient details
        const patientResult = await dbPatients.query("patients/byUserIdAndId", {
          key: [key, order.patient_id],
          include_docs: true,
        });
        const patient = patientResult.rows[0]?.doc;

        const augmentedItems = await Promise.all(
          order.items.map(async (item) => {
            // Fetch product details

            // Fetch stock details
            const stockResult = await dbStock.query("stock/byUserIdAndId", {
              key: [key, item.stock_id],
              include_docs: true,
            });

            const stock = stockResult.rows[0]?.doc;

            const productResult = await dbProducts.query("products/byUserIdAndId", {
              key: [key, stock.product_id],
              include_docs: true,
            });

            const product = productResult.rows[0]?.doc;

            // Augment item with product and stock details
            return {
              ...item,
              product_name: product?.name || "Unknown Product",
              product_packing: product?.packing,
              batchNumber: stock?.batchNumber,
              retailPrice: stock?.retailPrice,
              totalStock: stock?.totalStock,
              totalPacking: stock?.totalPacking,
              purchasePrice: stock?.purchasePrice,
              shelfNumber: product?.shelfNumber
            };
          })
        );

        return {
          ...order,
          patient_name: patient?.name,
          patient_ref: patient?.patient_id,
          items: augmentedItems,
        };
      })
    );

    res.status(200).json({
      pendingTransactions: augmentedOrders,
      pendingTransactionsCount: augmentedOrders?.length
    });
  } catch (err) {
    console.error("Error fetching pending orders:", err);
    res.status(500).json({ message: err.message });
  }
};

const removePendingTransaction = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "Transaction ID is required." });
    }

    // Fetch the transaction by ID
    const txResult = await dbTransactions.query(
      "transactions/byUserIdAndId",
      {
        key: [key, id],
        include_docs: true,
      }
    );

    if (!txResult.rows.length) {
      return res.status(404).json({ message: "Transaction not found." });
    }

    const transaction = txResult.rows[0].doc;

    if (transaction.status !== "pending") {
      return res.status(400).json({ message: "Only pending transactions can be deleted." });
    }

    // Mark as deleted
    transaction._deleted = true;
    await dbTransactions.put(transaction);

    // --- Fetch updated pending transactions (as in getPendingOrders) ---
    const response = await dbTransactions.query(
      "transactions/byUserIdAndPendingStatus",
      {
        key: key,
        include_docs: true,
      }
    );
    const orders = response.rows.map((row) => row.doc);

    // Augment each order with product, stock, and patient details
    const augmentedOrders = await Promise.all(
      orders.map(async (order) => {
        // Fetch patient details
        const patientResult = await dbPatients.query("patients/byUserIdAndId", {
          key: [key, order.patient_id],
          include_docs: true,
        });
        const patient = patientResult.rows[0]?.doc;

        const augmentedItems = await Promise.all(
          order.items.map(async (item) => {
            // Fetch stock details
            const stockResult = await dbStock.query("stock/byUserIdAndId", {
              key: [key, item.stock_id],
              include_docs: true,
            });
            const stock = stockResult.rows[0]?.doc;

            // Fetch product details
            const productResult = await dbProducts.query("products/byUserIdAndId", {
              key: [key, stock.product_id],
              include_docs: true,
            });
            const product = productResult.rows[0]?.doc;

            return {
              ...item,
              product_name: product?.name || "Unknown Product",
              product_packing: product?.packing,
              batchNumber: stock?.batchNumber,
              retailPrice: stock?.retailPrice,
              totalStock: stock?.totalStock,
              totalPacking: stock?.totalPacking,
              purchasePrice: stock?.purchasePrice,
              shelfNumber: product?.shelfNumber
            };
          })
        );

        return {
          ...order,
          patient_name: patient?.name,
          patient_ref: patient?.patient_id,
          items: augmentedItems,
        };
      })
    );

    res.status(200).json({
      message: "Pending transaction deleted successfully.",
      transactionId: transaction._id,
      pendingTransactions: augmentedOrders,
      pendingTransactionsCount: augmentedOrders?.length
    });
  } catch (err) {
    console.error("Error removing pending transaction:", err.message);
    logError("TRANSACTION CONTROLLER - REMOVE PENDING TRANSACTION: ", err.message);
    res.status(500).json({
      message: "An error occurred while deleting the pending transaction.",
      error: err.message
    });
  }
};

const deleteTransaction = async (req, res) => {
  try {
    const adminScopeId = req.user.role === "admin" ? req.user._id : req.user.adminId;
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "Transaction ID is required." });
    }

    // Fetch by primary id, then verify ownership by admin scope
    let transaction;
    try {
      transaction = await dbTransactions.get(id);
    } catch (e) {
      return res.status(404).json({ message: "Transaction not found." });
    }

    const txAdminId = transaction.adminId || transaction.admin;
    if (!txAdminId || txAdminId !== adminScopeId) {
      return res.status(403).json({ message: "Not authorized to delete this transaction." });
    }

    // Prevent deleting pendings here (use pending endpoint)
    if (transaction.status === "pending") {
      return res.status(400).json({
        message: "Use the pending removal endpoint to delete pending transactions.",
      });
    }

    // Idempotency: don't restock twice
    if (transaction.status === "delete") {
      return res.status(200).json({
        message: "Transaction already marked as deleted.",
        transactionId: transaction._id,
        status: transaction.status,
        deletedAt: transaction.deletedAt || null,
        deletedBy: transaction.deletedBy || null,
      });
    }

    // ===== Revert stock for each item =====
    const items = Array.isArray(transaction.items) ? transaction.items : [];
    const restockWarnings = [];

    for (const item of items) {
      try {
        if (!item || !item.stock_id) continue;

        // Find stock entry by admin + stock + batch
        const stockResult = await dbStock.query("stock/byUserIdStockIdAndBatch", {
          key: [adminScopeId, item.stock_id, item.batchNumber],
          include_docs: true,
        });

        if (!stockResult.rows.length) {
          restockWarnings.push(
            `Stock not found for stock_id=${item.stock_id} batch=${item.batchNumber || "N/A"}`
          );
          continue;
        }

        const stockEntry = stockResult.rows[0].doc;

        // Get product packing
        const productResult = await dbProducts.query("products/byUserIdAndId", {
          key: [adminScopeId, stockEntry.product_id],
          include_docs: true,
        });

        if (!productResult.rows.length) {
          restockWarnings.push(
            `Product not found for product_id=${stockEntry.product_id} (stock_id=${item.stock_id})`
          );
          continue;
        }

        const product = productResult.rows[0].doc;
        const productPacking = product.packing || 1;
        const qty = Number(item.quantity) || 0;

        if (qty <= 0) continue;

        if (item.unitType === "product") {
          // Reverse: add back product units
          stockEntry.totalStock = Number(stockEntry.totalStock || 0) + qty;
          stockEntry.totalPacking = Math.ceil(stockEntry.totalStock * productPacking);
        } else if (item.unitType === "subUnit") {
          // Reverse: add back subunits as fractional stock
          const stockToAdd = qty / productPacking;
          const newTotalStock = Number(stockEntry.totalStock || 0) + stockToAdd;
          stockEntry.totalStock = parseFloat(newTotalStock.toFixed(2));
          stockEntry.totalPacking = Math.ceil(stockEntry.totalStock * productPacking);
        } else {
          // Unknown unit type — best effort: treat as product units
          stockEntry.totalStock = Number(stockEntry.totalStock || 0) + qty;
          stockEntry.totalPacking = Math.ceil(stockEntry.totalStock * productPacking);
          restockWarnings.push(
            `Unknown unitType "${item.unitType}" for stock_id=${item.stock_id}; treated as "product".`
          );
        }

        // If it was out of stock and we added quantity, bring it back
        if (stockEntry.totalStock > 0 && stockEntry.status === "OUT_OF_STOCK") {
          delete stockEntry.status; // or set to "IN_STOCK" if you use that
        }

        await dbStock.put(stockEntry);
      } catch (e) {
        restockWarnings.push(
          `Failed to restock stock_id=${item?.stock_id} batch=${item?.batchNumber || "N/A"}: ${e.message}`
        );
        // continue with other items
      }
    }

    // ===== Soft delete the transaction =====
    const nowIso = new Date().toISOString();
    transaction.status = "delete";
    transaction.deletedAt = nowIso;
    transaction.deletedBy = req.user._id;
    transaction.deletedByUser = req.user; // full audit trail
    transaction.updatedAt = nowIso;

    await dbTransactions.put(transaction);

    return res.status(200).json({
      message: "Transaction soft-deleted and stock restored.",
      transactionId: transaction._id,
      status: transaction.status,
      deletedAt: transaction.deletedAt,
      deletedBy: transaction.deletedBy,
      warnings: restockWarnings.length ? restockWarnings : undefined,
    });
  } catch (err) {
    console.error("Error soft-deleting transaction:", err);
    logError("TRANSACTION CONTROLLER - SOFT DELETE TRANSACTION: ", err);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const getTransactionsReport = async (req, res) => {
  try {
    const adminId = req.user.role === "admin" ? req.user._id : req.user.adminId;

    const {
      createdBy,         // staff _id (optional)
      page: _page,
      rows: _rows,
      sortField: _sortField,
      sortOrder: _sortOrder,
      filter: _filter,
      startDate,
      endDate,
    } = req.query;

    const start = startDate ? parseISO(startDate) : startOfDay(new Date());
    const end = endDate ? parseISO(endDate) : endOfDay(new Date());

    const page = parseInt(_page ?? "0", 10) || 0;
    const rows = parseInt(_rows ?? "10", 10) || 10;
    const sortField = _sortField || "createdAt";
    const sortOrder = _sortOrder === "1" ? 1 : -1;
    const filter = (_filter || "").toLowerCase();

    // ---- Fetch all transactions ----
    const txResp = await dbTransactions.query("transactions/byAdminOrStaff", {
      key: adminId,
      include_docs: true,
    });

    const startMs = start.getTime();
    const endMs = end.getTime();
    const allowedStatuses = new Set(["paid", "refund"]);

    // ---- Filter by status + date ----
    let transactions = txResp.rows
      .map(r => r.doc)
      .filter(t => {
        const st = (t?.status || "").toLowerCase();
        if (!allowedStatuses.has(st)) return false;
        const tMs = new Date(t.createdAt).getTime();
        return !isNaN(tMs) && tMs >= startMs && tMs <= endMs;
      });

    // staff filter (transactions)
    if (createdBy) {
      transactions = transactions.filter(t =>
        String(t?.createdBy) === String(createdBy) ||
        String(t?.createdByUser?._id) === String(createdBy)
      );
    }

    // ---- Text filter ----
    if (filter) {
      transactions = transactions.filter(
        tx =>
          tx?.orderNumber?.toLowerCase()?.includes(filter) ||
          tx?.patient_name?.toLowerCase()?.includes(filter) ||
          tx?.patient_phone?.toLowerCase()?.includes(filter) ||
          tx?.patient_ref?.toLowerCase()?.includes(filter) ||
          tx?._id?.toLowerCase()?.includes(filter)
      );
    }

    // ---- Sort ----
    transactions.sort((a, b) => {
      let aVal = (a?.[sortField] ?? "").toString().toLowerCase();
      let bVal = (b?.[sortField] ?? "").toString().toLowerCase();
      if (sortField === "createdAt") {
        aVal = new Date(a?.createdAt || 0).getTime();
        bVal = new Date(b?.createdAt || 0).getTime();
      }
      if (aVal < bVal) return -1 * sortOrder;
      if (aVal > bVal) return 1 * sortOrder;
      return 0;
    });

    const totalRecords = transactions.length;
    const paginated = transactions.slice(page * rows, (page + 1) * rows);

    // ---- Aggregates ----
    let totalGrandTotal = 0;
    let totalPaidAmount = 0;
    let totalDiscount = 0;
    let totalServiceFee = 0;
    let totalFee = 0;
    let totalExpenses = 0;

    let totalRefundsAmount = 0;
    let totalRefundsCost = 0;
    let totalRefundsProfitAdjustment = 0;
    let totalCost = 0; // purchase cost of everything sold

    const dailySales = {};

    for (const t of transactions) {
      for (const it of t.items || []) {
        const packs = it.unitType === "subUnit"
          ? (Number(it.quantity) || 0) / (Number(it.product_packing) || 1)
          : Number(it.quantity) || 0;
        totalCost += (Number(it.purchasePrice) || 0) * packs;
      }

      const tDate = format(new Date(t.createdAt), "yyyy-MM-dd");
      if (!dailySales[tDate]) {
        dailySales[tDate] = {
          totalSales: 0,
          totalProfit: 0,
          serviceFees: 0,
          fees: 0,
          expenses: 0,
          refunds: 0,
          transactions: 0,
        };
      }

      const grandTotal = Number(t.grandTotal || 0);
      const paidAmount = Number(t.paidAmount || 0);
      const discount = Number(t.discount || 0);
      const serviceFee = Number(t.serviceFee || 0);
      const fee = Number(t.fee || 0);

      totalGrandTotal += grandTotal;
      totalPaidAmount += paidAmount;
      totalDiscount += discount;
      totalServiceFee += serviceFee;
      totalFee += fee;

      dailySales[tDate].totalSales += grandTotal;
      dailySales[tDate].serviceFees += serviceFee;
      dailySales[tDate].fees += fee;
      dailySales[tDate].transactions += 1;

      // ---- Refunds per transaction ----
      const refunds = Array.isArray(t.refunds) ? t.refunds : [];
      for (const rf of refunds) {
        const rDate = format(new Date(rf.createdAt), "yyyy-MM-dd");
        if (!dailySales[rDate]) {
          dailySales[rDate] = {
            totalSales: 0,
            totalProfit: 0,
            serviceFees: 0,
            fees: 0,
            expenses: 0,
            refunds: 0,
            transactions: 0,
          };
        }
        const refundTotal = Number(rf.refundTotal || 0);
        const refundCost = Number(rf.refundCostTotal || 0);
        const refundProfit = Number(rf.refundProfitTotal || 0);

        totalRefundsAmount += refundTotal;
        totalRefundsCost += refundCost;
        totalRefundsProfitAdjustment += refundProfit;

        dailySales[rDate].refunds += refundTotal;
        dailySales[rDate].totalProfit -= refundProfit;
      }
    }

    // ========== EXPENSES (filtered by date AND staff when provided) ==========
    const dailyExpenses = {};
    const amountOf = (doc) =>
      Number(
        doc?.amount ??
        doc?.expenseAmount ??
        doc?.total ??
        doc?.price ??
        doc?.value ??
        0
      );

    if (createdBy) {
      // Filter expenses by staff within the same date window
      const expResp = await dbExpenses.query("expenses/byDateRange", {
        startkey: [adminId, format(start, "yyyy-MM-dd")],
        endkey: [adminId, format(end, "yyyy-MM-dd")],
        include_docs: true,
        reduce: false,
        inclusive_end: true,
      });

      let staffNameFromExpenses = null;

      for (const row of expResp.rows || []) {
        const doc = row.doc || {};
        const expBy =
          String(doc.createdBy ?? doc.createdByUser?._id ?? "") || "";
        if (String(expBy) !== String(createdBy)) continue;

        // sum only this staff's expenses
        const expDateISO =
          doc.createdAt || doc.date || (row.key && row.key[1]);
        if (!expDateISO) continue;

        const dateKey = format(new Date(expDateISO), "yyyy-MM-dd");
        const val = amountOf(doc);
        totalExpenses += val;
        dailyExpenses[dateKey] = (dailyExpenses[dateKey] || 0) + val;

        // try to capture human name
        if (!staffNameFromExpenses) {
          staffNameFromExpenses =
            doc.createdByUser?.name ||
            doc.createdByUser?.username ||
            doc.createdByName ||
            null;
        }
      }

      // derive a display name for window.createdBy if needed
      let createdByName = null;
      const txHit = transactions.find(
        (t) =>
          String(t?.createdBy) === String(createdBy) ||
          String(t?.createdByUser?._id) === String(createdBy)
      );
      createdByName =
        txHit?.createdByUser?.name ||
        txHit?.createdByUser?.username ||
        staffNameFromExpenses ||
        null;

      // ---- apply daily expenses to dailySales buckets
      for (const [date, value] of Object.entries(dailyExpenses)) {
        if (!dailySales[date]) {
          dailySales[date] = {
            totalSales: 0,
            totalProfit: 0,
            serviceFees: 0,
            fees: 0,
            expenses: 0,
            refunds: 0,
            transactions: 0,
          };
        }
        dailySales[date].expenses += value;
      }

      // ---- respond
      return res.status(200).json({
        transactions: paginated,
        totalTransactions: totalRecords,
        reportTotals: {
          totalGrandTotal,
          totalPaidAmount,
          totalDiscount,
          totalServiceFee,
          totalFee,
          count: totalRecords,
          totalRefundsAmount,
          totalRefundsCost,
          totalRefundsProfitAdjustment,
          totalExpenses,
          netSales: Math.max(0, totalGrandTotal - totalRefundsAmount),
          netProfit: Math.round(
            totalGrandTotal - totalRefundsAmount - (totalCost - totalRefundsCost) - totalExpenses
          ),
        },
        dailySales,
        // ✅ show NAME instead of id
        window: {
          createdBy: createdByName || String(createdBy),
          startISO: start.toISOString(),
          endISO: end.toISOString(),
        },
        pageInfo: { page, rows, sortField, sortOrder },
      });
    } else {
      // No staff filter → keep efficient grouped reduce
      const expResp = await dbExpenses.query("expenses/byDateRange", {
        startkey: [adminId, format(start, "yyyy-MM-dd")],
        endkey: [adminId, format(end, "yyyy-MM-dd")],
        group: true,
        group_level: 2,
        reduce: true,
        inclusive_end: true,
      });

      for (const row of expResp.rows || []) {
        const date = row.key[1];
        const value = Number(row.value) || 0;
        totalExpenses += value;
        dailyExpenses[date] = (dailyExpenses[date] || 0) + value;
      }

      for (const [date, value] of Object.entries(dailyExpenses)) {
        if (!dailySales[date]) {
          dailySales[date] = {
            totalSales: 0,
            totalProfit: 0,
            serviceFees: 0,
            fees: 0,
            expenses: 0,
            refunds: 0,
            transactions: 0,
          };
        }
        dailySales[date].expenses += value;
      }

      return res.status(200).json({
        transactions: paginated,
        totalTransactions: totalRecords,
        reportTotals: {
          totalGrandTotal,
          totalPaidAmount,
          totalDiscount,
          totalServiceFee,
          totalFee,
          count: totalRecords,
          totalRefundsAmount,
          totalRefundsCost,
          totalRefundsProfitAdjustment,
          totalExpenses,
          netSales: Math.max(0, totalGrandTotal - totalRefundsAmount),
          netProfit: Math.round(
            totalGrandTotal - totalRefundsAmount - (totalCost - totalRefundsCost) - totalExpenses
          ),
        },
        dailySales,
        // no staff filter → no specific name
        window: { createdBy: null, startISO: start.toISOString(), endISO: end.toISOString() },
        pageInfo: { page, rows, sortField, sortOrder },
      });
    }
  } catch (err) {
    console.error("Error in getTransactionsReport:", err);
    logError("TRANSACTION CONTROLLER - GET TRANSACTIONS REPORT: ", err);
    return res.status(500).json({ message: "Internal server error", error: err.message });
  }
};

const calculateTransactionStatistics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    // Inclusive window (local time)
    const start = startDate ? startOfDay(parseISO(startDate)) : startOfDay(new Date());
    const end = endDate ? endOfDay(parseISO(endDate)) : endOfDay(new Date());

    const startMs = start.getTime();
    const endMs = end.getTime();

    // Admin scope
    const scopeId = req.user.role === "admin" ? req.user._id : req.user.adminId;

    // ---- Fetch all transactions for this admin/staff, then filter by date (inclusive) ----
    const txResp = await dbTransactions.query("transactions/byAdminOrStaff", {
      key: scopeId,
      include_docs: true,
    });

    const transactions = (txResp.rows || [])
      .map(r => r.doc)
      .filter(tx => {
        if ((tx?.status || "").toLowerCase() === "delete") return false;
        const tMs = new Date(tx.createdAt).getTime();
        return Number.isFinite(tMs) && tMs >= startMs && tMs <= endMs;
      });

    // Running totals
    let totalSales = 0;
    let totalCost = 0;
    let totalProfit = 0;
    let totalServiceFee = 0;
    let totalFee = 0;
    let totalDiscount = 0;
    let totalExpenses = 0;
    let walkInCount = 0;
    let registeredPatientCount = 0;

    // Refund totals
    let totalRefundsAmount = 0;
    let totalRefundsCost = 0;
    let totalRefundsProfitAdjustment = 0;

    const productSales = {};
    const patientSummary = {};
    const dailySales = {};
    const ymd = (d) => format(new Date(d), "yyyy-MM-dd");

    for (const tx of transactions) {
      const grandTotal = Number(tx.grandTotal) || 0;
      const discount = Number(tx.discount) || 0;
      const serviceFee = Number(tx.serviceFee) || 0;
      const fee = Number(tx.fee) || 0;

      totalSales += grandTotal;
      totalDiscount += discount;
      totalServiceFee += serviceFee;
      totalFee += fee;

      const dKey = ymd(tx.createdAt);
      if (!dailySales[dKey]) {
        dailySales[dKey] = {
          totalSales: 0,
          totalProfit: 0,
          serviceFees: 0,
          fees: 0,
          expenses: 0,
          refunds: 0,
          transactions: 0,
        };
      }
      dailySales[dKey].totalSales += grandTotal;
      dailySales[dKey].serviceFees += serviceFee;
      dailySales[dKey].fees += fee;
      dailySales[dKey].transactions += 1;

      if (tx.patient_id === "walk-in") walkInCount++;
      else registeredPatientCount++;

      // --- Refunds embedded with the transaction (impact per refund date) ---
      if (Array.isArray(tx.refunds)) {
        for (const rf of tx.refunds) {
          const rKey = ymd(rf.createdAt);
          const refundTotal = Number(rf.refundTotal || 0);
          const refundCost = Number(rf.refundCostTotal || 0);
          const refundProfit = Number(rf.refundProfitTotal || 0);

          totalRefundsAmount += refundTotal;
          totalRefundsCost += refundCost;
          totalRefundsProfitAdjustment += refundProfit;

          if (!dailySales[rKey]) {
            dailySales[rKey] = {
              totalSales: 0,
              totalProfit: 0,
              serviceFees: 0,
              fees: 0,
              expenses: 0,
              refunds: 0,
              transactions: 0,
            };
          }
          dailySales[rKey].refunds += refundTotal;
          dailySales[rKey].totalProfit -= refundProfit;
        }
      }

      // --- Items: compute revenue/cost/profit ---
      let itemsCost = 0;
      let itemsRevenue = 0;

      if (Array.isArray(tx.items)) {
        for (const item of tx.items) {
          const qty = Number(item.quantity) || 0;
          const retailPrice = Number(item.retailPrice) || 0;
          const purchasePrice = Number(item.purchasePrice) || 0;
          const packing = Number(item.product_packing || 1);
          const unitType = item.unitType || "product";

          const lineRevenue =
            item.totalPrice !== undefined
              ? Number(item.totalPrice) || 0
              : (unitType === "product"
                ? retailPrice * qty
                : (packing > 0 ? (retailPrice / packing) * qty : retailPrice * qty));

          const lineCost =
            unitType === "product"
              ? purchasePrice * qty
              : (packing > 0 ? (purchasePrice / packing) * qty : purchasePrice * qty);

          itemsRevenue += lineRevenue;
          itemsCost += lineCost;

          const pKey = `${item.stock_id}_${item.batchNumber || "N/A"}`;
          if (!productSales[pKey]) {
            productSales[pKey] = {
              product_name: item.product_name || "Unknown",
              batchNumber: item.batchNumber || "N/A",
              quantitySold: 0,
              revenue: 0,
              cost: 0,
              profit: 0,
              unitType,
            };
          }
          productSales[pKey].quantitySold += qty;
          productSales[pKey].revenue += lineRevenue;
          productSales[pKey].cost += lineCost;
          productSales[pKey].profit = productSales[pKey].revenue - productSales[pKey].cost;
        }
      }

      const txProfit = itemsRevenue - itemsCost;
      totalCost += itemsCost;
      totalProfit += txProfit;
      dailySales[dKey].totalProfit += txProfit;
    }

    // ---- Expenses in the same inclusive window ----
    const expResp = await dbExpenses.query("expenses/byDateRange", {
      startkey: [scopeId, format(start, "yyyy-MM-dd")],
      endkey: [scopeId, format(end, "yyyy-MM-dd")], // inclusive end
      group: true,
      group_level: 2,
      reduce: true,
      inclusive_end: true,
    });

    const dailyExpenses = {};
    for (const row of expResp.rows || []) {
      const date = row.key[1];
      const value = Number(row.value) || 0;
      dailyExpenses[date] = value;
      totalExpenses += value;
    }

    // Merge expenses into daily buckets, also create buckets for expense-only days
    for (const [date, value] of Object.entries(dailyExpenses)) {
      if (!dailySales[date]) {
        dailySales[date] = {
          totalSales: 0,
          totalProfit: 0,
          serviceFees: 0,
          fees: 0,
          expenses: 0,
          refunds: 0,
          transactions: 0,
        };
      }
      dailySales[date].expenses += value;
    }

    const bestSellingProducts = Object.values(productSales).sort((a, b) => b.quantitySold - a.quantitySold);

    return res.status(200).json({
      totalSales,
      totalCost,
      totalProfit,
      totalServiceFee,
      totalFee,
      numberOfTransactions: transactions.length,
      totalDiscount,
      walkInCount,
      registeredPatientCount,
      totalExpenses,
      totalRefundsAmount,
      totalRefundsCost,
      totalRefundsProfitAdjustment,
      netSales: Math.max(0, totalSales - totalRefundsAmount),
      netProfit: Math.round(totalProfit - totalExpenses - totalRefundsProfitAdjustment),
      bestSellingProducts,
      patientSummary,
      dailySales,
    });
  } catch (err) {
    console.error("Error calculating transaction statistics:", err);
    logError("TRANSACTION CONTROLLER - CALCULATE STATISTICS: ", err);
    return res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * Phase 5 (khata) — customer credit ledger.
 * Returns the customer's outstanding balance + their credit transactions.
 */
const getCustomerLedger = async (req, res) => {
  try {
    const adminId = req.user.role === "admin" ? req.user._id : req.user.adminId;
    const customerId = req.params.customerId;
    if (!customerId || customerId === "walk-in") {
      return res.status(400).json({ message: "A valid customer id is required." });
    }

    // Customer info (best-effort)
    let customer = null;
    try {
      const pResp = await dbPatients.query("patients/byUserIdAndId", {
        key: [adminId, customerId],
        include_docs: true,
      });
      if (pResp.rows.length) {
        const d = pResp.rows[0].doc;
        customer = { _id: d._id, name: d.name, phone: d.phone, patient_id: d.patient_id };
      }
    } catch (_) { /* ignore */ }

    const result = await dbTransactions.query("transactions/creditByUserAndCustomer", {
      key: [adminId, customerId],
      include_docs: true,
    });

    const txns = result.rows.map((r) => r.doc).filter(Boolean);
    const outstanding = +txns
      .reduce((sum, t) => sum + (Number(t.amountDue) || 0), 0)
      .toFixed(2);

    const transactions = txns
      .map((t) => ({
        _id: t._id,
        orderNumber: t.orderNumber,
        createdAt: t.createdAt,
        grandTotal: Number(t.grandTotal) || 0,
        paidAmount: Number(t.paidAmount) || 0,
        amountDue: Number(t.amountDue) || 0,
        paymentStatus: t.paymentStatus,
      }))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    return res.status(200).json({ customer, outstanding, transactions });
  } catch (err) {
    logError("TRANSACTION CONTROLLER - GET CUSTOMER LEDGER: ", err.message);
    console.error(err);
    return res.status(500).json({ message: "Error fetching customer ledger", error: err.message });
  }
};

/**
 * Phase 5 (khata) — receive a payment against a customer's outstanding credit.
 * Applies the amount FIFO (oldest credit sale first), updating paidAmount/amountDue/paymentStatus.
 */
const receiveCustomerPayment = async (req, res) => {
  try {
    const adminId = req.user.role === "admin" ? req.user._id : req.user.adminId;
    const { customerId, amount } = req.body;
    let remaining = +(Number(amount) || 0).toFixed(2);

    if (!customerId || customerId === "walk-in" || remaining <= 0) {
      return res.status(400).json({ message: "A valid customer id and a positive amount are required." });
    }

    const result = await dbTransactions.query("transactions/creditByUserAndCustomer", {
      key: [adminId, customerId],
      include_docs: true,
    });

    const txns = result.rows
      .map((r) => r.doc)
      .filter(Boolean)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)); // FIFO

    const totalDue = +txns.reduce((s, t) => s + (Number(t.amountDue) || 0), 0).toFixed(2);
    if (remaining > totalDue) {
      return res.status(400).json({
        message: `Payment (${remaining}) exceeds outstanding balance (${totalDue}).`,
      });
    }

    const toPersist = [];
    for (const t of txns) {
      if (remaining <= 0) break;
      const due = Number(t.amountDue) || 0;
      if (due <= 0) continue;
      const applied = Math.min(due, remaining);
      t.paidAmount = +((Number(t.paidAmount) || 0) + applied).toFixed(2);
      t.amountDue = +(due - applied).toFixed(2);
      t.paymentStatus = t.amountDue <= 0 ? "paid" : "partial";
      t.updatedAt = new Date().toISOString();
      toPersist.push(t);
      remaining = +(remaining - applied).toFixed(2);
    }

    for (const t of toPersist) {
      await dbTransactions.put(t);
    }

    const outstanding = +txns.reduce((s, t) => s + (Number(t.amountDue) || 0), 0).toFixed(2);
    return res.status(200).json({
      message: "Payment recorded successfully",
      applied: +((Number(amount) || 0) - remaining).toFixed(2),
      outstanding,
      updatedCount: toPersist.length,
    });
  } catch (err) {
    logError("TRANSACTION CONTROLLER - RECEIVE CUSTOMER PAYMENT: ", err.message);
    console.error(err);
    return res.status(500).json({ message: "Error recording payment", error: err.message });
  }
};

/**
 * Phase 7 — fast/slow movers. Aggregates units sold per product over a date range
 * (defaults to the last 30 days) from PAID transactions. Sold quantity is normalized
 * to loose units (subUnit = as-is; pack = qty × packing) so products are comparable.
 */
const getProductMovers = async (req, res) => {
  try {
    const adminId = req.user.role === "admin" ? req.user._id : req.user.adminId;

    const today = new Date();
    const defaultStart = new Date(today);
    defaultStart.setDate(today.getDate() - 30);
    const start = (req.query.startDate || defaultStart.toISOString().split("T")[0]).slice(0, 10);
    const end = (req.query.endDate || today.toISOString().split("T")[0]).slice(0, 10);

    // Query by tenant (adminId) then filter by date in JS. NOTE: the byDateRange
    // view keys on admin||createdBy, so it would drop staff-rung sales; byAdminOrStaff
    // keys on adminId (set on every sale), matching getTransactionsReport's pattern.
    const result = await dbTransactions.query("transactions/byAdminOrStaff", {
      key: adminId,
      include_docs: true,
    });

    const txns = result.rows
      .map((r) => r.doc)
      .filter((t) => {
        if (!t || t.status !== "paid" || !t.createdAt) return false;
        const d = new Date(t.createdAt).toISOString().split("T")[0];
        return d >= start && d <= end;
      });

    const map = Object.create(null);
    for (const t of txns) {
      for (const it of t.items || []) {
        const id = it.product_id || it.product_name || it.stock_id;
        if (!id) continue;
        const packing = Number(it.product_packing) || 1;
        const qty = Number(it.quantity) || 0;
        const soldLoose = it.unitType === "subUnit" ? qty : qty * packing;
        if (!map[id]) map[id] = { product: it.product_name || "Unknown", qtySold: 0, revenue: 0, lines: 0 };
        map[id].qtySold += soldLoose;
        map[id].revenue += Number(it.totalPrice) || 0;
        map[id].lines += 1;
      }
    }

    const movers = Object.values(map)
      .map((m) => ({ ...m, qtySold: +m.qtySold.toFixed(2), revenue: +m.revenue.toFixed(2) }))
      .sort((a, b) => b.qtySold - a.qtySold);

    return res.status(200).json({ startDate: start, endDate: end, transactionCount: txns.length, movers });
  } catch (err) {
    logError("TRANSACTION CONTROLLER - GET PRODUCT MOVERS: ", err.message);
    console.error(err);
    return res.status(500).json({ message: "Error building movers report", error: err.message });
  }
};

module.exports = {
  createTransaction,
  createPendingTransaction,
  getTransactionsByStatus,
  getAllTransactions,
  getPendingOrders,
  getTransactionsReport,
  removePendingTransaction,
  deleteTransaction,
  calculateTransactionStatistics,
  getCustomerLedger,
  receiveCustomerPayment,
  getProductMovers,
};