/**
 * Provision an admin login (the Admin Login screen has no self-register option).
 * Creates or resets an admin account directly in the pharmacy `admin` DB with a
 * bcrypt-hashed password, matching what registerAdmin/loginAdmin expect.
 *
 * Run from server/ WHILE THE APP IS CLOSED (PouchDB/leveldown locks the DB):
 *   npm run seed:admin
 *   node scripts/seed-admin.js <email> <password> <name>   # custom creds
 *
 * Idempotent: re-running with the same email resets that admin's password.
 */

const path = require("path");
const os = require("os");
const fs = require("fs");
const PouchDB = require("pouchdb");
const bcrypt = require("bcryptjs");

let appDataPath;
if (process.platform === "win32") {
  appDataPath = path.join(process.env.APPDATA, "pharmacy-management-system", "server", "databases");
} else {
  const xdg = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  appDataPath = path.join(xdg, "pharmacy-management-system", "server", "databases");
}
if (!fs.existsSync(appDataPath)) {
  console.error("Pharmacy databases not found at:", appDataPath);
  console.error("Launch the app once so it creates its DBs, then re-run.");
  process.exit(1);
}

const dbAdmin = new PouchDB(path.join(appDataPath, "admin"));

const email = (process.argv[2] || "admin@pharmacy.com").toLowerCase().trim();
const password = process.argv[3] || "Admin@123";
const name = (process.argv[4] || "Owner").trim();

async function run() {
  if (password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }
  const hashed = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();

  const all = await dbAdmin.allDocs({ include_docs: true });
  const existing = all.rows
    .map((r) => r.doc)
    .find((d) => d && !String(d._id).startsWith("_design") && d.email === email);

  if (existing) {
    existing.name = name;
    existing.password = hashed;
    existing.role = "admin";
    existing.updatedAt = now;
    await dbAdmin.put(existing);
    console.log(`Updated existing admin (${email}).`);
  } else {
    await dbAdmin.put({
      _id: `seed-admin-${email}`,
      name,
      email,
      password: hashed,
      role: "admin",
      createdAt: now,
      updatedAt: now,
    });
    console.log(`Created admin (${email}).`);
  }

  console.log("========================================");
  console.log("  ADMIN LOGIN CREDENTIALS");
  console.log("  Email:    " + email);
  console.log("  Password: " + password);
  console.log("========================================");
}

run().catch((e) => {
  if (String(e).includes("LOCK") || e.code === "LOCK") {
    console.error("DB is locked — close the Pharmacy POS app, then run this again.");
  } else {
    console.error("seed-admin failed:", e);
  }
  process.exit(1);
});
