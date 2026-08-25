/**
 * Seed sample SALES (paid transactions) so the fast/slow movers, sales summary and
 * customer-ledger have data. Run from server/ WHILE THE APP IS CLOSED, AFTER seed-pharmacy.
 *   npm run seed:sales
 *
 * Notes:
 * - References the deterministic ids created by seed-pharmacy (seed-prod-*, seed-stock-*).
 * - Creates 2 customers + a few walk-in sales and 2 credit (khata) sales dated across the
 *   last ~20 days. Idempotent (deterministic ids + upsert).
 * - Does NOT decrement stock (demo data) so it stays re-runnable; stock levels are unaffected.
 */
const path = require("path");
const os = require("os");
const fs = require("fs");
const PouchDB = require("pouchdb");

let appDataPath;
if (process.platform === "win32") {
  appDataPath = path.join(process.env.APPDATA, "pharmacy-management-system", "server", "databases");
} else {
  const xdg = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  appDataPath = path.join(xdg, "pharmacy-management-system", "server", "databases");
}
if (!fs.existsSync(appDataPath)) { console.error("DB not found:", appDataPath); process.exit(1); }

const db = (n) => new PouchDB(path.join(appDataPath, n));
const dbAdmin = db("admin");
const dbPatients = db("patients");
const dbTransactions = db("transactions");

const dayISO = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  d.setHours(11, 0, 0, 0);
  return d.toISOString();
};

async function upsert(database, doc) {
  try { const e = await database.get(doc._id); await database.put({ ...doc, _rev: e._rev }); }
  catch (err) { if (err.status === 404) await database.put(doc); else throw err; }
}

async function findAdminId() {
  const res = await dbAdmin.allDocs({ include_docs: true });
  const a = res.rows.map((r) => r.doc).find((d) => d && !String(d._id).startsWith("_design"));
  return a ? a._id : null;
}

// catalogue mirrors seed-pharmacy (name, packing, retail, product_id, stock_id, batch)
const CAT = {
  panadol:    { name: "Panadol",     packing: 10, retail: 60,  batch: "PN-2401" },
  brufen:     { name: "Brufen",      packing: 10, retail: 90,  batch: "BR-2405" },
  risek:      { name: "Risek",       packing: 14, retail: 250, batch: "RS-2404" },
  rigix:      { name: "Rigix",       packing: 10, retail: 120, batch: "RG-2406" },
  glucophage: { name: "Glucophage",  packing: 20, retail: 150, batch: "GL-2403" },
  gaviscon:   { name: "Gaviscon",    packing: 1,  retail: 520, batch: "GV-2402" },
};

const line = (slug, qty, unitType) => {
  const c = CAT[slug];
  const unit = unitType === "subUnit" ? c.retail / c.packing : c.retail;
  return {
    product_id: `seed-prod-${slug}`,
    stock_id: `seed-stock-${slug}-${c.batch}`,
    product_name: c.name,
    product_packing: c.packing,
    batchNumber: c.batch,
    retailPrice: c.retail,
    purchasePrice: Math.round(c.retail * 0.8),
    quantity: qty,
    unitType,
    totalPrice: Math.round(unit * qty),
  };
};

// [dayOffset, [ [slug, qty, unitType], ... ] ]
const SALES = [
  [18, [["panadol", 2, "product"], ["rigix", 1, "product"]]],
  [15, [["brufen", 1, "product"]]],
  [12, [["panadol", 5, "subUnit"], ["risek", 1, "product"]]],
  [10, [["glucophage", 2, "product"]]],
  [8,  [["panadol", 3, "product"], ["gaviscon", 1, "product"]]],
  [6,  [["rigix", 2, "product"], ["brufen", 1, "product"]]],
  [4,  [["risek", 1, "product"], ["panadol", 1, "product"]]],
  [2,  [["glucophage", 1, "product"], ["rigix", 1, "product"]]],
  [1,  [["panadol", 4, "subUnit"]]],
];

const CUSTOMERS = [
  { _id: "seed-cust-1", patient_id: "C-0001", name: "Ahmed Khan", phone: "0300-1112233" },
  { _id: "seed-cust-2", patient_id: "C-0002", name: "Fatima Bibi", phone: "0301-4455667" },
];

// credit sales: [dayOffset, customerIndex, items, paidFraction]
const CREDIT_SALES = [
  [7, 0, [["glucophage", 2, "product"], ["risek", 1, "product"]], 0.5],
  [3, 1, [["gaviscon", 1, "product"]], 0],
];

async function run() {
  const ADMIN_ID = await findAdminId();
  if (!ADMIN_ID) { console.error("No admin found. Run seed:admin first."); process.exit(1); }
  const createdByUser = { _id: ADMIN_ID, role: "admin", name: "Owner" };

  for (const c of CUSTOMERS) {
    await upsert(dbPatients, { ...c, createdBy: ADMIN_ID, createdAt: dayISO(20) });
  }
  console.log(`Customers: ${CUSTOMERS.length}`);

  let n = 0;
  const mkTxn = (idx, offset, items, patient) => {
    const grand = items.reduce((s, it) => s + it.totalPrice, 0);
    const paid = patient ? Math.round(grand * patient.paidFraction) : grand;
    const amountDue = patient ? Math.max(0, grand - paid) : 0;
    return {
      _id: `seed-txn-${idx}`,
      orderNumber: `SEED-${String(idx).padStart(4, "0")}`,
      items,
      serviceFee: 0, fee: 0, subTotal: grand, discount: 0, grandTotal: grand,
      paidAmount: paid, change: 0, procedures: [],
      status: "paid",
      adminId: ADMIN_ID, createdBy: ADMIN_ID, createdByUser,
      createdAt: dayISO(offset), updatedAt: dayISO(offset),
      patient_id: patient ? patient.id : "walk-in",
      patient_name: patient ? patient.name : "Walk-in",
      patient_phone: patient ? patient.phone : "",
      patient_ref: patient ? patient.ref : "",
      customer: patient ? patient.id : null,
      amountDue,
      paymentStatus: !patient || amountDue <= 0 ? "paid" : paid <= 0 ? "unpaid" : "partial",
    };
  };

  for (const [offset, specs] of SALES) {
    n += 1;
    const items = specs.map(([slug, qty, ut]) => line(slug, qty, ut));
    await upsert(dbTransactions, mkTxn(n, offset, items, null));
  }
  console.log(`Walk-in sales: ${SALES.length}`);

  for (const [offset, ci, specs, paidFraction] of CREDIT_SALES) {
    n += 1;
    const c = CUSTOMERS[ci];
    const items = specs.map(([slug, qty, ut]) => line(slug, qty, ut));
    await upsert(dbTransactions, mkTxn(n, offset, items, { id: c._id, name: c.name, phone: c.phone, ref: c.patient_id, paidFraction }));
  }
  console.log(`Credit (khata) sales: ${CREDIT_SALES.length}`);

  console.log("---------- DONE ---------- (movers/sales summary + 2 customers with outstanding balances)");
}

run().catch((e) => {
  if (String(e).includes("LOCK")) console.error("DB locked — close the app and retry.");
  else console.error("seed-sales failed:", e);
  process.exit(1);
});
