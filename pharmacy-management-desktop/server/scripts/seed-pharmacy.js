/**
 * Pharmacy seed script (Phase 8).
 *
 * Populates a fresh install with realistic pharmacy data: categories, suppliers
 * (distributors), medicines (with generic/strength/dosageForm/manufacturer/rack/Rx),
 * and stock BATCHES with deliberately VARIED expiry dates (expired, <=30d, <=90d,
 * fresh) so the expiry dashboard, checkout guard and FEFO cards all have data.
 *
 * Design notes:
 * - Opens PouchDB DIRECTLY at the pharmacy app-data path. It does NOT require
 *   ../db/config.js (that module starts CouchDB live-sync on load).
 * - Scopes every doc to an EXISTING admin (createdBy = admin._id). Create your
 *   admin account in the app first, then run this. It does not create auth.
 * - Idempotent: deterministic _ids + upsert (fetch _rev then put). Safe to re-run.
 *
 * Run from the server/ directory:   node scripts/seed-pharmacy.js
 */

const path = require("path");
const os = require("os");
const fs = require("fs");
const PouchDB = require("pouchdb");

// ---- platform-safe pharmacy DB path (mirrors server/db/config.js) ----
let appDataPath;
if (process.platform === "win32") {
  appDataPath = path.join(process.env.APPDATA, "pharmacy-management-system", "server", "databases");
} else {
  const xdgDataHome = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  appDataPath = path.join(xdgDataHome, "pharmacy-management-system", "server", "databases");
}

if (!fs.existsSync(appDataPath)) {
  console.error("Pharmacy databases not found at:", appDataPath);
  console.error("Launch the app once (so it creates its databases), then re-run this seed.");
  process.exit(1);
}

const db = (name) => new PouchDB(path.join(appDataPath, name));
const dbAdmin = db("admin");
const dbCategories = db("categories");
const dbDistributors = db("distributors");
const dbProducts = db("products");
const dbStock = db("stock");
const dbSettings = db("settings");

// ---- helpers ----
const nowISO = () => new Date().toISOString();
const nameKeyOf = (name) => name.toLowerCase().replace(/\s+/g, "").trim();
const dateFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0]; // YYYY-MM-DD
};

async function upsert(database, doc) {
  try {
    const existing = await database.get(doc._id);
    await database.put({ ...doc, _rev: existing._rev });
  } catch (err) {
    if (err.status === 404) {
      await database.put(doc);
    } else {
      throw err;
    }
  }
}

async function findAdminId() {
  const res = await dbAdmin.allDocs({ include_docs: true });
  const admin = res.rows
    .map((r) => r.doc)
    .find((d) => d && !d._deleted && !String(d._id).startsWith("_design"));
  return admin ? admin._id : null;
}

// ---- seed data ----
const CATEGORIES = [
  { slug: "analgesics", name: "Analgesics" },
  { slug: "antibiotics", name: "Antibiotics" },
  { slug: "antacids", name: "Antacids & Gastro" },
  { slug: "antihistamines", name: "Antihistamines" },
  { slug: "vitamins", name: "Vitamins & Supplements" },
  { slug: "antidiabetics", name: "Antidiabetics" },
];

const DISTRIBUTORS = [
  { slug: "mp", title: "Muller & Phipps (M&P)", address: "SITE, Karachi", phone: "021-111-000-111", booker: "Imran", accountNumber: "PK00-0001", ntn: "1234567-8" },
  { slug: "udl", title: "United Distributors Ltd", address: "Cavalry Ground, Lahore", phone: "042-111-000-222", booker: "Bilal", accountNumber: "PK00-0002", ntn: "2345678-9" },
  { slug: "premier", title: "Premier Agencies", address: "Blue Area, Islamabad", phone: "051-111-000-333", booker: "Sana", accountNumber: "PK00-0003", ntn: "3456789-0" },
];

// medicines: reuse existing fields (formula=generic, company=manufacturer,
// shelfNumber=rack, packing=units/pack) + Phase-2 fields (strength/dosageForm/scheduleFlag)
const PRODUCTS = [
  { slug: "panadol", name: "Panadol", formula: "Paracetamol", strength: "500mg", dosageForm: "Tablet", company: "GSK", packing: 10, shelfNumber: "A1", scheduleFlag: false, category: "analgesics" },
  { slug: "brufen", name: "Brufen", formula: "Ibuprofen", strength: "400mg", dosageForm: "Tablet", company: "Abbott", packing: 10, shelfNumber: "A2", scheduleFlag: false, category: "analgesics" },
  { slug: "augmentin", name: "Augmentin", formula: "Amoxicillin + Clavulanate", strength: "625mg", dosageForm: "Tablet", company: "GSK", packing: 6, shelfNumber: "B1", scheduleFlag: true, category: "antibiotics" },
  { slug: "azomax", name: "Azomax", formula: "Azithromycin", strength: "250mg", dosageForm: "Capsule", company: "Getz Pharma", packing: 6, shelfNumber: "B2", scheduleFlag: true, category: "antibiotics" },
  { slug: "risek", name: "Risek", formula: "Omeprazole", strength: "20mg", dosageForm: "Capsule", company: "Getz Pharma", packing: 14, shelfNumber: "C1", scheduleFlag: false, category: "antacids" },
  { slug: "gaviscon", name: "Gaviscon", formula: "Sodium Alginate", strength: "", dosageForm: "Syrup", company: "Reckitt", packing: 1, shelfNumber: "C2", scheduleFlag: false, category: "antacids" },
  { slug: "rigix", name: "Rigix", formula: "Cetirizine", strength: "10mg", dosageForm: "Tablet", company: "Sanofi", packing: 10, shelfNumber: "D1", scheduleFlag: false, category: "antihistamines" },
  { slug: "cac1000", name: "Cac-1000 Plus", formula: "Calcium + Vit C + D3", strength: "", dosageForm: "Sachet", company: "Haleon", packing: 10, shelfNumber: "E1", scheduleFlag: false, category: "vitamins" },
  { slug: "neurobion", name: "Neurobion", formula: "Vit B1 + B6 + B12", strength: "", dosageForm: "Injection", company: "Merck", packing: 3, shelfNumber: "E2", scheduleFlag: true, category: "vitamins" },
  { slug: "glucophage", name: "Glucophage", formula: "Metformin", strength: "500mg", dosageForm: "Tablet", company: "Merck", packing: 20, shelfNumber: "F1", scheduleFlag: true, category: "antidiabetics" },
];

// stock batches — expiryDays chosen to land in each dashboard bucket
// (-40 = expired, 20 = <=30d, 75 = <=90d, 400+ = fresh). Panfrom/Augmentin get
// two batches to exercise FEFO + expired-in-stock.
const STOCK = [
  { product: "panadol",    dist: "mp",      batch: "PN-2401", stock: 40, retailPrice: 60,  expiryDays: 400 },
  { product: "panadol",    dist: "mp",      batch: "PN-2210", stock: 8,  retailPrice: 60,  expiryDays: -40 }, // EXPIRED in stock
  { product: "brufen",     dist: "mp",      batch: "BR-2405", stock: 25, retailPrice: 90,  expiryDays: 300 },
  { product: "augmentin",  dist: "udl",     batch: "AG-2312", stock: 15, retailPrice: 480, expiryDays: 20 },  // <=30d + Rx
  { product: "augmentin",  dist: "udl",     batch: "AG-2405", stock: 30, retailPrice: 480, expiryDays: 500 },
  { product: "azomax",     dist: "udl",     batch: "AZ-2403", stock: 20, retailPrice: 360, expiryDays: 75 },  // <=90d + Rx
  { product: "risek",      dist: "premier", batch: "RS-2404", stock: 35, retailPrice: 250, expiryDays: 260 },
  { product: "gaviscon",   dist: "premier", batch: "GV-2402", stock: 18, retailPrice: 520, expiryDays: 150 },
  { product: "rigix",      dist: "mp",      batch: "RG-2406", stock: 50, retailPrice: 120, expiryDays: 85 },  // <=90d
  { product: "cac1000",    dist: "premier", batch: "CC-2405", stock: 22, retailPrice: 380, expiryDays: 330 },
  { product: "neurobion",  dist: "udl",     batch: "NB-2404", stock: 12, retailPrice: 210, expiryDays: 55 },  // <=90d + Rx
  { product: "glucophage", dist: "mp",      batch: "GL-2403", stock: 28, retailPrice: 150, expiryDays: 210 },
];

async function seed() {
  const ADMIN_ID = await findAdminId();
  if (!ADMIN_ID) {
    console.error("No admin account found. Register an admin in the app first, then re-run this seed.");
    process.exit(1);
  }
  console.log("Seeding pharmacy data for admin:", ADMIN_ID);
  const base = { createdBy: ADMIN_ID, createdAt: nowISO() };

  // ---- categories ----
  const catById = {};
  for (const c of CATEGORIES) {
    const productCount = PRODUCTS.filter((p) => p.category === c.slug).length;
    const doc = { _id: `seed-cat-${c.slug}`, name: c.name, productCount, ...base };
    await upsert(dbCategories, doc);
    catById[c.slug] = doc;
  }
  console.log(`Categories: ${CATEGORIES.length}`);

  // ---- distributors ----
  const distById = {};
  for (const d of DISTRIBUTORS) {
    const doc = {
      _id: `seed-dist-${d.slug}`,
      title: d.title, address: d.address, phone: d.phone, booker: d.booker,
      accountNumber: d.accountNumber, ntn: d.ntn, ledger: [], ...base,
    };
    await upsert(dbDistributors, doc);
    distById[d.slug] = doc;
  }
  console.log(`Distributors: ${DISTRIBUTORS.length}`);

  // ---- products (embed category, like product.controller) ----
  const prodById = {};
  for (const p of PRODUCTS) {
    const cat = catById[p.category];
    const doc = {
      _id: `seed-prod-${p.slug}`,
      name: p.name,
      nameKey: nameKeyOf(p.name),
      category_id: cat._id,
      category: { id: cat._id, name: cat.name, productCount: cat.productCount, createdAt: cat.createdAt },
      formula: p.formula,
      company: p.company,
      packing: p.packing,
      doses: "",
      shelfNumber: p.shelfNumber,
      strength: p.strength,
      dosageForm: p.dosageForm,
      scheduleFlag: p.scheduleFlag,
      uses: "",
      sideEffects: "",
      ...base,
    };
    await upsert(dbProducts, doc);
    prodById[p.slug] = doc;
  }
  console.log(`Products: ${PRODUCTS.length}`);

  // ---- stock batches (embed product + distributor, like stock.controller) ----
  for (const s of STOCK) {
    const product = prodById[s.product];
    const distributor = distById[s.dist];
    const totalStock = s.stock;
    const totalPacking = product.packing > 0 ? product.packing * totalStock : 0;
    const purchasePrice = Math.round(s.retailPrice * 0.8);
    const doc = {
      _id: `seed-stock-${s.product}-${s.batch}`,
      product_id: product._id,
      distributor_id: distributor._id,
      product,
      distributor,
      regularStock: totalStock,
      bonusStock: 0,
      totalStock,
      totalPacking,
      currentStock: totalStock,
      stockWarning: Math.max(2, Math.ceil(totalStock * 0.1)),
      purchasePrice,
      retailPrice: s.retailPrice,
      tradePrice: purchasePrice,
      decreaseSalePercent: 0,
      withHoldingTax: 0,
      batchNumber: s.batch,
      expiryDate: dateFromNow(s.expiryDays),
      barcode: `SEED${s.batch.replace(/[^A-Z0-9]/gi, "")}`,
      qrCode: `SEEDQR-${s.product}-${s.batch}`,
      status: "ACTIVE",
      updatedBy: ADMIN_ID,
      updatedAt: nowISO(),
      ...base,
    };
    await upsert(dbStock, doc);
  }
  console.log(`Stock batches: ${STOCK.length}`);

  // ---- default pharmacy branding settings (so receipts have a header) ----
  // Only seed if the pharmacy has no settings yet, so we never clobber real edits.
  const existingSettings = await dbSettings.query("settings/byUserId", { key: ADMIN_ID }).catch(() => ({ rows: [] }));
  if (!existingSettings.rows || existingSettings.rows.length === 0) {
    await upsert(dbSettings, {
      _id: "seed-settings",
      createdBy: ADMIN_ID,
      clinicName: "City Care Pharmacy",
      clinicLocation: "123 Main Bazaar, Lahore",
      clinicContactNumber: "042-111-222-333",
      clinicSecondContactNumber: "",
      licenseNumber: "DRAP-LHR-00123",
      expiryPolicy: "warn",
      appointmentGap: 5,
      appointmentStartTime: "09:00",
      appointmentEndTime: "17:00",
      logo: "",
      createdAt: nowISO(),
    });
    console.log("Settings: seeded default pharmacy branding");
  } else {
    console.log("Settings: existing settings kept (not overwritten)");
  }

  const expired = STOCK.filter((s) => s.expiryDays < 0).length;
  const near30 = STOCK.filter((s) => s.expiryDays >= 0 && s.expiryDays <= 30).length;
  const near90 = STOCK.filter((s) => s.expiryDays > 30 && s.expiryDays <= 90).length;
  console.log("---------- SUMMARY ----------");
  console.log(`Expiry spread → expired: ${expired}, <=30d: ${near30}, 31-90d: ${near90}, fresh: ${STOCK.length - expired - near30 - near90}`);
  console.log("Done. Log in as this admin to see products, stock and the Expiry Report.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
