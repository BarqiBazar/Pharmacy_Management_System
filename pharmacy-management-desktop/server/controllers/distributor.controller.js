const { dbDistributors, dbStock } = require("../db/config");
const { logError } = require("../utils/logger");
const { v4: uuid } = require("uuid");

const createDistributor = async (req, res) => {
  try {
    const newDist = {
      _id: uuid(),
      title: req.body.title,
      address: req.body.address,
      phone: req.body.phone,
      // email: req.body.email,
      booker: req.body.booker,
      accountNumber: req.body.accountNumber,
      ntn: req.body.ntn,
      createdBy: req.user._id,
      createdAt: new Date().toISOString(),
      ledger: []
    };

    if (req.user.role !== "admin") {
      newDist.admin = req.user.adminId;
    }

    await dbDistributors.put(newDist);

    res.status(201).json({
      message: "Distributer created successfully",
      distributer: newDist,
    });
  } catch (err) {
    logError("DISTRIBUTER CONTROLLER - CREATE DISTRIBUTER: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error creating distributer", error: err.message });
  }
};

const getDistributors = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const page = parseInt(req.query.page) || 0;
    const rows = parseInt(req.query.rows) || 10;
    const sortField = req.query.sortField || "title";
    const sortOrder = req.query.sortOrder === "1" ? 1 : -1;
    const filter = req.query.filter?.toLowerCase() || "";
    const type = req.query.type || "all";

    const result = await dbDistributors.query("distributors/byAdminOrStaff", {
      key: key,
      include_docs: true,
    });

    let distributors = result.rows.map((row) => row.doc);

    // 🔍 Filter by title or address
    if (filter) {
      distributors = distributors.filter((distributor) =>
        distributor.title.toLowerCase().includes(filter) ||
        distributor.address.toLowerCase().includes(filter)
      );
    }

    // 💰 Calculate totalRemaining for every distributor
    distributors = distributors.map((distributor) => {
      const totalRemaining = (distributor.ledger || []).reduce((acc, stock) => {
        const totalAmount = stock.totalAmount || 0;
        const paidAmount = (stock.payments || []).reduce(
          (sum, payment) => sum + (payment.amount || 0),
          0
        );
        const remaining = totalAmount - paidAmount;
        return acc + remaining;
      }, 0);

      return { ...distributor, totalRemaining };
    });

    // 🧮 If type = remaining, filter only those with unpaid balances
    if (type === "remaining") {
      distributors = distributors.filter((d) => d.totalRemaining > 0);
    }

    // 🔢 Sort and paginate
    distributors = distributors.sort((a, b) => {
      const aValue = a[sortField];
      const bValue = b[sortField];
      if (aValue < bValue) return -1 * sortOrder;
      if (aValue > bValue) return 1 * sortOrder;
      return 0;
    });

    const paginatedDistributors = distributors.slice(page * rows, (page + 1) * rows);

    // ✅ Send response
    res.status(200).json({
      distributors: paginatedDistributors,
      totalDistributors: distributors.length,
    });
  } catch (err) {
    console.error("Error fetching distributors:", err);
    logError("DISTRIBUTOR CONTROLLER - GET DISTRIBUTORS: ", err.message);
    if ((err.reason && err.reason === "missing") || err.reason === "deleted") {
      return res.status(404).json({ message: "Distributor Not found" });
    }
    res.status(500).json({ error: "Error fetching distributors." });
  }
};


const editDistributor = async (req, res) => {
  try {
    const key = req.user.role === "admin" ? req.user._id : req.user.adminId;
    const distributorId = req.params.id;

    const result = await dbDistributors.query("distributors/byUserIdAndId", {
      key: [key, distributorId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Distributor not found" });
    }

    const distributor = result.rows[0].doc;
    const { title, address, phone, booker, accountNumber, ntn } = req.body;

    const updatedDistributor = {
      ...distributor,
      title: title || distributor.title,
      address: address || distributor.address,
      phone: phone || distributor.phone,
      booker: booker || distributor.booker,
      accountNumber: accountNumber || distributor.accountNumber,
      ntn: ntn || distributor.ntn,
      updatedBy: req.user._id,
      updatedAt: new Date().toISOString(),
      _rev: distributor._rev
    };

    // Ensure admin field is preserved if it exists
    if (distributor.admin) {
      updatedDistributor.admin = distributor.admin;
    }

    const response = await dbDistributors.put(updatedDistributor);

    res.status(200).json({
      message: "Distributor updated successfully",
    });

  } catch (err) {
    logError("DISTRIBUTOR CONTROLLER - EDIT DISTRIBUTOR: ", err.message);
    console.error(err.message);
    res
      .status(500)
      .json({ message: "Error editing distributor", error: err.message });
  }
};

const deleteDistributor = async (req, res) => {
  try {
    let key = req.user._id;
    if (req.user.role !== "admin") {
      key = req.user.adminId;
    }

    const distributorId = req.params.id;

    // Check if the distributor is assigned to any stock
    const stockResult = await dbStock.query("stock/byUserIdAndDistributorId", {
      key: [key, distributorId],
      include_docs: true,
    });

    // If any stock is associated with the distributor, block deletion
    if (stockResult.rows.length > 0) {
      return res.status(400).json({
        message: "Cannot delete distributor as it is assigned to existing stock.",
      });
    }

    // Fetch the distributor details
    const result = await dbDistributors.query("distributors/byUserIdAndId", {
      key: [key, distributorId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Distributor not found" });
    }

    const distributor = result.rows[0].doc;

    // Proceed to delete the distributor
    await dbDistributors.remove(distributor);

    res.status(200).json({
      message: "Distributor deleted successfully.",
    });
  } catch (err) {
    logError("DISTRIBUTOR CONTROLLER - DELETE DISTRIBUTOR: ", err.message);
    console.error(err.message);
    res.status(500).json({
      message: "Error deleting distributor",
      error: err.message,
    });
  }
};

/**
 * Pay remaining bill for a distributor ledger entry
 * Requires: distributorId, stockId (or batchNumber), amount
 */
const payDistributor = async (req, res) => {
  try {
    const key = req.user.role === "admin" ? req.user._id : req.user.adminId;
    const { distributorId, invoiceId, amount } = req.body; // Changed from stockId to invoiceId

    if (!distributorId || !amount || !invoiceId) {
      return res.status(400).json({
        message: "distributorId, amount, and invoiceId are required"
      });
    }

    const result = await dbDistributors.query("distributors/byUserIdAndId", {
      key: [key, distributorId],
      include_docs: true,
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Distributor not found" });
    }

    const distributor = result.rows[0].doc;

    if (!Array.isArray(distributor.ledger)) {
      return res.status(400).json({ message: "Distributor has no ledger" });
    }

    // Find ledger entry by invoiceId
    const ledgerEntry = distributor.ledger.find(entry => entry.invoiceId === invoiceId);

    if (!ledgerEntry) {
      return res.status(404).json({ message: "Invoice not found in ledger" });
    }

    // Add new payment
    const paymentRecord = {
      amount: Number(amount),
      date: new Date().toISOString(),
    };
    ledgerEntry.payments.push(paymentRecord);

    // Update remaining amount
    ledgerEntry.paidAmount = (ledgerEntry.paidAmount || 0) + Number(amount);
    ledgerEntry.remainingAmount = ledgerEntry.totalAmount - ledgerEntry.paidAmount;

    distributor.updatedAt = new Date().toISOString();
    distributor.updatedBy = req.user._id;
    await dbDistributors.put({ ...distributor, _rev: distributor._rev });

    res.status(200).json({
      message: "Payment recorded successfully",
      ledgerEntry,
    });
  } catch (err) {
    logError("DISTRIBUTOR CONTROLLER - PAY DISTRIBUTOR: ", err.message);
    console.error(err);
    res.status(500).json({
      message: "Error recording payment",
      error: err.message,
    });
  }
};


module.exports = {
  createDistributor,
  getDistributors,
  deleteDistributor,
  editDistributor,
  payDistributor,
};
