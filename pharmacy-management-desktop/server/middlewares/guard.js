const jwt = require("jsonwebtoken");

// Staff need the listed "module.action" (any one of them). null = admin only.
// Routes not listed here stay open to every logged-in user.
const RULES = [];
const rule = (method, path, perms) =>
  RULES.push({ method, re: new RegExp(`^${path.replace(/:id/g, "[^/]+")}/?$`, "i"), perms });

const crud = (module, many, one) => {
  rule("POST", `/${many}`, [`${module}.create`]);
  rule("PUT", `/${one}/:id`, [`${module}.edit`]);
  rule("DELETE", `/${one}/:id`, [`${module}.delete`]);
};
crud("categories", "categories", "category");
crud("products", "products", "product");
crud("distributors", "distributors", "distributor");
crud("expensecategories", "expensecategories", "expensecategory");
crud("procedures", "procedures", "procedure");
crud("diseases", "diseases", "disease");
crud("doctors", "doctors", "doctor");

rule("POST", "/products/import", ["products.create"]);
rule("POST", "/distributors/pay", ["distributors.edit"]);
rule("POST", "/stock", ["stock.create"]);
rule("POST", "/stock/bulk-stock", ["stock.bulkStock"]);
rule("POST", "/stock/bulk-create", ["stock.bulkStock"]);
rule("POST", "/stock/bulk-update/process", ["stock.bulkStock"]);
rule("PUT", "/stock/:id", ["stock.edit"]);
rule("DELETE", "/stock/:id", ["stock.delete"]);
rule("POST", "/expenses", ["expenses.create"]);
rule("POST", "/patients", ["patients.create"]);
rule("PUT", "/patients", ["patients.edit"]);
rule("DELETE", "/patient/:id", ["patients.delete"]);
rule("POST", "/transactions", ["transactions.create"]);
rule("GET", "/reports/sales/summary", ["salesummary.view", "salesummary.create"]);
rule("GET", "/reports/inventory/daily-ledger", ["inventoryLedger.view"]);
rule("POST", "/settings", null);

const requirePermission = (req, res, next) => {
  if (!req.user || req.user.role === "admin") return next();

  const found = RULES.find((r) => r.method === req.method && r.re.test(req.path));
  if (!found) return next();

  // /staff/validate has already checked these against the staff record.
  const token = req.headers.authorization?.split(" ")[1];
  const permissions = jwt.verify(token, process.env.JWT_SECRET).permissions || {};
  const allowed = found.perms?.some((p) => {
    const [module, action] = p.split(".");
    return permissions[module]?.[action];
  });

  if (allowed) return next();
  return res.status(403).json({ message: "You do not have permission to do this." });
};

module.exports = { requirePermission };
