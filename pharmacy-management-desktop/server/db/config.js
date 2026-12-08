/**
 * @module DB/Config
 * @version 1.0.1
 *
 * @description
 * This module configures the database paths and initializes PouchDB instances for various entities.
 * Optional CouchDB sync is configured on the Settings page (see utils/cloudSync.js).
 */

const path = require("path");
const os = require("os");
const fs = require("fs");
const pouchDB = require("pouchdb");
const cloudSync = require("../utils/cloudSync");

// Set platform-specific database path
let appDataPath;
if (process.platform === "win32") {
  appDataPath = path.join(process.env.APPDATA, "pharmacy-management-system", "server", "databases");
} else {
  const xdgDataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  appDataPath = path.join(xdgDataHome, "pharmacy-management-system", "server", "databases");
}

// Ensure the databases directory exists
if (!fs.existsSync(appDataPath)) {
  fs.mkdirSync(appDataPath, { recursive: true });
}

// Initialize PouchDB instances for each database
const dbStaff = new pouchDB(path.join(appDataPath, "staff"));
const dbAdmin = new pouchDB(path.join(appDataPath, "admin"));
const dbAppointments = new pouchDB(path.join(appDataPath, "appointments"));
const dbCategories = new pouchDB(path.join(appDataPath, "categories"));
const dbProducts = new pouchDB(path.join(appDataPath, "products"));
const dbPatients = new pouchDB(path.join(appDataPath, "patients"));
const dbPatientsId = new pouchDB(path.join(appDataPath, "patients_id"));
const dbSettings = new pouchDB(path.join(appDataPath, "settings"));
const dbDistributors = new pouchDB(path.join(appDataPath, "distributors"));
const dbTransactions = new pouchDB(path.join(appDataPath, "transactions"));
const dbTransactionsRef = new pouchDB(path.join(appDataPath, "transactions_ref"));
const dbExpenses = new pouchDB(path.join(appDataPath, "expenses"));
const dbExpenseCategories = new pouchDB(path.join(appDataPath, "expensecategories"));
const dbStock = new pouchDB(path.join(appDataPath, "stock"));
const dbStockHistory = new pouchDB(path.join(appDataPath, "stockHistory"));
const dbProcedures = new pouchDB(path.join(appDataPath, "procedures"));
const dbDisease = new pouchDB(path.join(appDataPath, "disease"));
const dbRefund = new pouchDB(path.join(appDataPath, "refund"));
const dbRefundRef = new pouchDB(path.join(appDataPath, "refundRef"));
const dbDoctors = new pouchDB(path.join(appDataPath, "doctor"))


// Name -> PouchDB instance map. Used by the local backup utility so it can
// iterate every database without re-declaring the list.
const allDatabases = {
  admin: dbAdmin,
  staff: dbStaff,
  appointments: dbAppointments,
  categories: dbCategories,
  products: dbProducts,
  patients: dbPatients,
  patients_id: dbPatientsId,
  settings: dbSettings,
  distributors: dbDistributors,
  transactions: dbTransactions,
  transactions_ref: dbTransactionsRef,
  expenses: dbExpenses,
  expensecategories: dbExpenseCategories,
  stock: dbStock,
  stockHistory: dbStockHistory,
  procedures: dbProcedures,
  disease: dbDisease,
  refund: dbRefund,
  refundRef: dbRefundRef,
  doctor: dbDoctors,
};

cloudSync.init(allDatabases, path.dirname(appDataPath));

module.exports = {
  dbAdmin,
  dbStaff,
  dbAppointments,
  dbCategories,
  dbProducts,
  dbPatients,
  dbPatientsId,
  dbSettings,
  dbDistributors,
  dbTransactions,
  dbTransactionsRef,
  dbExpenses,
  dbExpenseCategories,
  dbStock,
  dbStockHistory,
  dbProcedures,
  dbDisease,
  dbRefund,
  dbRefundRef,
  dbDoctors,
  appDataPath,
  allDatabases,
}