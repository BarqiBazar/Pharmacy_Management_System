/**
 * Create/update all CouchDB/PouchDB design docs (views) directly, without booting
 * the Electron app or the live-sync in db/config.js. Run WHILE THE APP IS CLOSED.
 *   node scripts/setup-designdocs.js
 *
 * Mirrors utils/setupDesignDocs.js but opens each DB standalone and exits cleanly.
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
if (!fs.existsSync(appDataPath)) {
  console.error("Databases not found:", appDataPath);
  process.exit(1);
}

const d = (f) => require(path.join("..", "designDocs", f));

// [db folder name, design doc object]
const MAP = [
  ["admin", d("admin.design").adminDesignDoc],
  ["staff", d("staff.design").staffDesignDoc],
  ["appointments", d("appointment.design").appointmentDesignDoc],
  ["categories", d("category.design").categoryDesignDoc],
  ["products", d("product.design").productDesignDoc],
  ["patients", d("patient.design").patientDesignDoc],
  ["patients_id", d("patientId.design").patientIdDesignDoc],
  ["settings", d("settings.design").settingsDesignDoc],
  ["distributors", d("distributor.design").distributorDesignDoc],
  ["transactions", d("transaction.design").transactionDesignDoc],
  ["transactions_ref", d("transactionRef.design").transactionRefDesignDoc],
  ["expenses", d("expense.design").expenseDesignDoc],
  ["expensecategories", d("expensecategory.design").expensecategoryDesignDoc],
  ["stock", d("stock.design").stockDesignDoc],
  ["stockHistory", d("stockHistory.design").stockHistoryDesignDoc],
  ["procedures", d("procedure.design").procedureDesignDoc],
  ["disease", d("disease.design").diseaseDesignDoc],
  ["refund", d("refund.design").refundDesignDoc],
  ["refundRef", d("refundRef.design").refundRefDesignDoc],
  ["doctor", d("doctor.design").doctorDesignDoc],
];

(async () => {
  let created = 0, updated = 0, ok = 0, failed = 0;
  for (const [dbName, doc] of MAP) {
    if (!doc || !doc._id) { console.log(`SKIP ${dbName}: no design doc`); failed++; continue; }
    const db = new PouchDB(path.join(appDataPath, dbName));
    try {
      let existing = null;
      try { existing = await db.get(doc._id); } catch (e) { if (e.status !== 404) throw e; }
      if (!existing) {
        await db.put({ ...doc });
        created++; console.log(`created  ${dbName}/${doc._id}`);
      } else if (JSON.stringify(existing.views) !== JSON.stringify(doc.views)) {
        await db.put({ ...doc, _rev: existing._rev });
        updated++; console.log(`updated  ${dbName}/${doc._id}`);
      } else {
        ok++; console.log(`ok       ${dbName}/${doc._id}`);
      }
    } catch (err) {
      failed++; console.log(`FAIL     ${dbName}/${doc._id}: ${err.name} ${err.message}`);
    } finally {
      await db.close();
    }
  }
  console.log(`\nDesign docs — created:${created} updated:${updated} ok:${ok} failed:${failed}`);
  if (failed) process.exit(1);
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
