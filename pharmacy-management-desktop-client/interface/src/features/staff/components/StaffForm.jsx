import { useState, useContext, useMemo } from "react";
import { InputText } from "primereact/inputtext";
import { InputMask } from "primereact/inputmask";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { Password } from "primereact/password";
import { Checkbox } from "primereact/checkbox";

import { useStaff } from "../hooks/useStaff";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

// ─── Module-level page permissions (controls route access) ────────────────────
const MODULE_PERMISSIONS = [
  { key: "appointments",      label: "Appointments",       actions: ["create", "view", "delete"] },
  { key: "patients",          label: "Patients",           actions: ["create", "view", "edit", "delete"] },
  { key: "procedures",        label: "Procedures",         actions: ["create", "view", "edit", "delete"] },
  { key: "diseases",          label: "Diseases",           actions: ["create", "view", "edit", "delete"] },
  { key: "doctors",           label: "Doctors",            actions: ["create", "view", "edit", "delete"] },
  { key: "categories",        label: "Categories",         actions: ["create", "view", "edit", "delete"] },
  { key: "products",          label: "Products",           actions: ["create", "view", "edit", "delete"] },
  { key: "stock",             label: "Stock",              actions: ["create", "view", "edit", "delete", "bulkStock", "stockHistory"] },
  { key: "distributors",      label: "Distributors",       actions: ["create", "view", "edit", "delete"] },
  { key: "transactions",      label: "Transactions",       actions: ["create", "view"] },
  { key: "expenses",          label: "Expenses",           actions: ["create", "view", "edit", "delete"] },
  { key: "expensecategories", label: "Expense Categories", actions: ["create", "view", "edit", "delete"] },
  { key: "salesummary",       label: "Sales Summary",      actions: ["create", "view"] },
  { key: "inventoryLedger",   label: "Daily Inventory Ledger", actions: ["view"] },
  { key: "dashboard",         label: "Dashboard",          actions: ["view"] },
  { key: "staff",             label: "Staff",              actions: ["create", "view", "edit", "delete"] },
  { key: "settings",          label: "Settings",           actions: ["view"] },
];

const ACTION_LABELS = {
  create: "Create", view: "View", edit: "Edit", delete: "Delete",
  bulkStock: "Bulk Stock.", stockHistory: "Stock History",
};

// ─── Feature permissions (in-page controls) ───────────────────────────────────
// moduleKey links each section to its corresponding MODULE_PERMISSIONS entry so
// feature-perm defaults can be auto-derived from module perm state.
const FEATURE_PERM_SECTIONS = [
  {
    key: "pos",
    moduleKey: "transactions", // POS access is gated by transactions.view
    label: "Point of Sale",
    icon: "pi pi-shop",
    items: [
      { key: "viewPendingTransactions", label: "View Pending Transactions",  description: "Can see and restore held / pending transactions",              defaultValue: true  },
      { key: "removePendingTransaction",label: "Remove Pending Transaction", description: "Can permanently delete a pending transaction from the list",   defaultValue: false },
      { key: "applyDiscount",           label: "Apply Discount",             description: "Can apply a discount amount during checkout",                  defaultValue: true  },
    ],
  },
  {
    key: "appointments",
    moduleKey: "appointments",
    label: "Appointments",
    icon: "pi pi-calendar",
    items: [
      { key: "openTreatmentDialog", label: "Open Treatment Dialog", description: "Can open the treatment dialog to record medicines and procedures for an appointment", defaultValue: false },
    ],
  },
  {
    key: "transactions",
    moduleKey: "transactions",
    label: "Transactions",
    icon: "pi pi-receipt",
    items: [
      { key: "viewDetails",  label: "View Transaction Details", description: "Can open the full detail view of any transaction",               defaultValue: true  },
      { key: "softDelete",   label: "Void / Delete Transaction", description: "Can soft-delete (void) a transaction record",                  defaultValue: false },
      { key: "processRefund",label: "Process Refund",            description: "Can initiate and process refunds on paid transactions",        defaultValue: false },
      { key: "runReport",    label: "Run Sales Report",          description: "Can run a filtered sales report by staff member and date",     defaultValue: true  },
    ],
  },
  {
    key: "stock",
    moduleKey: "stock",
    label: "Stock",
    icon: "pi pi-box",
    items: [
      { key: "viewItemHistory", label: "View Item History", description: "Can view the history log for individual stock items", defaultValue: true },
      { key: "printBarcode",    label: "Print Barcode",     description: "Can generate and print barcodes for stock items",   defaultValue: true },
    ],
  },
  {
    key: "products",
    moduleKey: "products",
    label: "Products",
    icon: "pi pi-tag",
    items: [
      { key: "importCsv", label: "Import from CSV", description: "Can bulk-import products via a CSV file upload", defaultValue: false },
      { key: "exportCsv", label: "Export to CSV",   description: "Can download the product list as a CSV file",  defaultValue: true  },
    ],
  },
  {
    key: "dashboard",
    moduleKey: "dashboard",
    label: "Dashboard Visibility",
    icon: "pi pi-th-large",
    items: [
      { key: "kpiSales",     label: "Sales KPIs",             description: "Total Sales and Net Sales cards",          defaultValue: true },
      { key: "kpiProfit",    label: "Profit KPIs",            description: "Total Profit and Net Profit cards",        defaultValue: true },
      { key: "kpiExpenses",  label: "Expenses KPI",           description: "Total Expenses card",                     defaultValue: true },
      { key: "kpiRefunds",   label: "Refund KPIs",            description: "Refund-related KPI row (4 cards)",        defaultValue: true },
      { key: "salesChart",   label: "Sales Chart",            description: "Sales Overview line chart",               defaultValue: true },
      { key: "bestSelling",  label: "Best-Selling Products",  description: "Best-Selling Products table",             defaultValue: true },
      { key: "expiringSoon", label: "Expiring Stock",         description: "Stock About to Expire table",             defaultValue: true },
      { key: "lowStock",     label: "Low Stock",              description: "Low Stock products table",                defaultValue: true },
      { key: "outOfStock",   label: "Out of Stock",           description: "Out of Stock products table",             defaultValue: true },
    ],
  },
];

// ─── Builders ─────────────────────────────────────────────────────────────────
const buildModulePerms = (seed) =>
  MODULE_PERMISSIONS.reduce((acc, { key, actions }) => {
    acc[key] = actions.reduce((a, action) => {
      a[action] = seed?.permissions?.[key]?.[action] ??
        (key === "settings" && action === "view" ? true : false);
      return a;
    }, {});
    return acc;
  }, {});

// modulePerms: the resolved permissions object (from buildModulePerms).
// Rules: saved value wins; else all-on module → true; no-perm module → false; partial → defaultValue.
const buildFeaturePerms = (seed, modulePerms) => {
  const moduleStatus = (moduleKey) => {
    if (!modulePerms || !moduleKey) return "partial";
    const mp = modulePerms[moduleKey];
    if (!mp) return "none";
    const vals = Object.values(mp);
    if (!vals.length) return "none";
    if (vals.every((v) => v === true))  return "all";
    if (vals.some((v)  => v === true))  return "partial";
    return "none";
  };

  return FEATURE_PERM_SECTIONS.reduce((acc, section) => {
    const status = moduleStatus(section.moduleKey);
    acc[section.key] = section.items.reduce((a, item) => {
      const saved = seed?.featurePermissions?.[section.key]?.[item.key];
      if (saved !== undefined) {
        a[item.key] = saved;
      } else if (status === "all") {
        a[item.key] = true;
      } else if (status === "none") {
        a[item.key] = false;
      } else {
        a[item.key] = item.defaultValue;
      }
      return a;
    }, {});
    return acc;
  }, {});
};

// ─── Component ────────────────────────────────────────────────────────────────
export const StaffForm = ({
  initialData = null,
  onSuccess = null,
  onCancel = null,
  mode = "create",
}) => {
  const [permSection, setPermSection]   = useState("module");  // "module" | "feature"
  const [openSections, setOpenSections] = useState({});        // accordion state

  const [formData, setFormData] = useState(() => {
    const modulePerms = buildModulePerms(initialData);
    return {
      name:               initialData?.name || "",
      cnic:               initialData?.cnic || "",
      contactNumber:      initialData?.contactNumber || "",
      username:           initialData?.username || "",
      password:           "",
      salary:             initialData?.salary || null,
      permissions:        modulePerms,
      featurePermissions: buildFeaturePerms(initialData, modulePerms),
    };
  });

  const { showGlobalToast } = useContext(GlobalToastContext);
  const { createStaff, isLoading, updateStaff } = useStaff();

  // ── handlers ──────────────────────────────────────────────────────────────
  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSalaryChange = (e) =>
    setFormData({ ...formData, salary: e.value });

  const handleCheckboxChange = (permKey, action) =>
    setFormData((prev) => {
      const updatedModPerm = {
        ...prev.permissions[permKey],
        [action]: !prev.permissions[permKey][action],
      };
      const newPermissions = { ...prev.permissions, [permKey]: updatedModPerm };

      const vals = Object.values(updatedModPerm);
      const isAllOn  = vals.every((v) => v === true);
      const isAllOff = vals.every((v) => v === false);

      // Only auto-sync feature perms on "all on" or "all off" edges
      if (!isAllOn && !isAllOff) {
        return { ...prev, permissions: newPermissions };
      }

      const updatedFP = { ...prev.featurePermissions };
      FEATURE_PERM_SECTIONS
        .filter((s) => s.moduleKey === permKey)
        .forEach((section) => {
          updatedFP[section.key] = section.items.reduce((a, item) => {
            a[item.key] = isAllOn;
            return a;
          }, {});
        });

      return { ...prev, permissions: newPermissions, featurePermissions: updatedFP };
    });

  const handleFeaturePermChange = (sectionKey, itemKey) =>
    setFormData((prev) => ({
      ...prev,
      featurePermissions: {
        ...prev.featurePermissions,
        [sectionKey]: { ...prev.featurePermissions[sectionKey], [itemKey]: !prev.featurePermissions[sectionKey][itemKey] },
      },
    }));

  const toggleSection = (key) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const expandAll  = () => setOpenSections(Object.fromEntries(FEATURE_PERM_SECTIONS.map((s) => [s.key, true])));
  const collapseAll = () => setOpenSections({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (mode === "edit" && initialData?._id) {
        const res = await updateStaff(initialData._id, formData);
        showGlobalToast({ severity: "success", summary: "Success", detail: res?.message, life: 3000 });
      } else {
        const res = await createStaff(formData);
        showGlobalToast({ severity: "success", summary: "Success", detail: res?.message, life: 3000 });
      }
      const emptyModulePerms = buildModulePerms(null);
      setFormData({
        name: "", cnic: "", contactNumber: "", username: "", password: "", salary: null,
        permissions: emptyModulePerms,
        featurePermissions: buildFeaturePerms(null, emptyModulePerms),
      });
      onSuccess?.();
    } catch (error) {
      showGlobalToast({
        severity: "error", summary: "Error",
        detail: error?.response?.data?.message || "An error occurred",
        life: 3000,
      });
    }
  };

  const allActions = useMemo(() => {
    const set = new Set();
    MODULE_PERMISSIONS.forEach((p) => p.actions.forEach((a) => set.add(a)));
    const core = ["create", "view", "edit", "delete"];
    return [...core, ...[...set].filter((a) => !core.includes(a)).sort()];
  }, []);

  // ── accordion helpers ─────────────────────────────────────────────────────
  const sectionSummary = (section) => {
    const total   = section.items.length;
    const enabled = section.items.filter(
      (item) => formData.featurePermissions[section.key]?.[item.key] ?? item.defaultValue
    ).length;
    return { total, enabled };
  };

  const sectionDotColor = (section) => {
    const { total, enabled } = sectionSummary(section);
    if (enabled === total)  return "bg-green-400";
    if (enabled === 0)      return "bg-gray-300";
    return "bg-yellow-400";
  };

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="space-y-4">

        {/* ── Personal Information ── */}
        <fieldset className="border rounded-sm p-4">
          <legend className="text-xl font-semibold">Personal Information</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div className="w-full">
              <label htmlFor="name" className="block">Name</label>
              <InputText id="name" name="name" value={formData.name} onChange={handleChange} placeholder="Enter name" required className="w-full" />
            </div>
            <div className="w-full">
              <label htmlFor="cnic" className="block">CNIC</label>
              <InputMask id="cnic" name="cnic" value={formData.cnic} onChange={handleChange} mask="99999-9999999-9" placeholder="99999-9999999-9" required className="w-full" />
            </div>
            <div className="w-full">
              <label htmlFor="contactNumber" className="block">Contact Number</label>
              <InputMask id="contactNumber" name="contactNumber" value={formData.contactNumber} onChange={handleChange} mask="9999-9999999" placeholder="9999-9999999" required className="w-full" />
            </div>
            <div className="w-full">
              <label htmlFor="username" className="block">Username</label>
              <InputText id="username" name="username" value={formData.username} onChange={handleChange} placeholder="Enter username" required className="w-full" />
            </div>
            <div className="w-full">
              <label htmlFor="password" className="block">
                Password{" "}
                {mode === "edit" && <span className="text-xs text-gray-400">(leave blank to keep current)</span>}
              </label>
              <Password
                id="password" name="password" value={formData.password} onChange={handleChange}
                toggleMask placeholder={mode === "edit" ? "Enter new password" : "Enter password"}
                minLength={mode === "edit" && formData.password ? 6 : undefined}
                className="w-full"
              />
            </div>
            <div className="w-full">
              <label htmlFor="salary" className="block">Salary</label>
              <InputNumber id="salary" name="salary" value={formData.salary} onChange={handleSalaryChange} placeholder="Enter salary" required className="w-full" min={0} minFractionDigits={0} maxFractionDigits={0} />
            </div>
          </div>
        </fieldset>

        {/* ── Permissions fieldset (two-view) ── */}
        <fieldset className="border rounded-sm p-4">
          <legend className="text-xl font-semibold flex items-center gap-3 flex-wrap">
            {permSection === "feature" && (
              <button
                type="button"
                onClick={() => setPermSection("module")}
                className="flex items-center gap-1 text-sm font-normal text-gray-600 hover:text-gray-900 border border-gray-300 rounded px-2 py-0.5 hover:bg-gray-50 transition-colors"
              >
                <i className="pi pi-arrow-left text-xs" /> Back
              </button>
            )}
            <span>{permSection === "module" ? "Manage Permissions" : "Feature Permissions"}</span>
            {permSection === "module" && (
              <button
                type="button"
                onClick={() => setPermSection("feature")}
                className="flex items-center gap-1 text-sm font-normal text-blue-600 hover:text-blue-800 border border-blue-200 rounded px-2 py-0.5 hover:bg-blue-50 transition-colors"
              >
                Feature Permissions <i className="pi pi-arrow-right text-xs" />
              </button>
            )}
          </legend>

          {/* ── Module permissions table ── */}
          {permSection === "module" && (
            <>
              <blockquote className="!mt-0 text-sm text-gray-600">
                Controls which pages/sections this staff member can access. POS users typically need Categories, Products, Stock, Appointments, Patients, and Transactions.
              </blockquote>
              <table className="w-full border-collapse border mb-4 border-gray-300">
                <thead className="bg-gray-200 text-gray-700">
                  <tr>
                    <th className="px-4 py-2 text-left">Module</th>
                    {allActions.map((action) => (
                      <th key={action} className="px-4 py-2">{ACTION_LABELS[action] || action}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-gray-600">
                  {MODULE_PERMISSIONS.map(({ key, label, actions }) => (
                    <tr key={key} className="border-t">
                      <td className="px-4 py-2">{label}</td>
                      {allActions.map((action) => (
                        <td key={action} className="px-4 py-2 text-center">
                          {actions.includes(action) ? (
                            <Checkbox
                              checked={formData.permissions[key][action]}
                              onChange={() => handleCheckboxChange(key, action)}
                              disabled={key === "settings" && action === "view"}
                            />
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {/* ── Feature permissions accordion ── */}
          {permSection === "feature" && (
            <div className="mt-2">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm text-gray-500 m-0">
                  Fine-grained controls for specific in-app actions, grouped by page.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={expandAll}
                    className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 rounded px-2 py-1 hover:bg-blue-50 transition-colors"
                  >
                    Expand All
                  </button>
                  <button
                    type="button"
                    onClick={collapseAll}
                    className="text-xs text-gray-500 hover:text-gray-800 border border-gray-200 rounded px-2 py-1 hover:bg-gray-50 transition-colors"
                  >
                    Collapse All
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {FEATURE_PERM_SECTIONS.map((section) => {
                  const isOpen = !!openSections[section.key];
                  const { total, enabled } = sectionSummary(section);
                  return (
                    <div key={section.key} className="border border-gray-200 rounded overflow-hidden">
                      {/* Section header */}
                      <button
                        type="button"
                        onClick={() => toggleSection(section.key)}
                        className="w-full flex items-center justify-between px-4 py-3 text-left bg-gray-50 hover:bg-gray-100 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${sectionDotColor(section)}`} />
                          <i className={`${section.icon} text-gray-600 text-sm`} />
                          <span className="font-semibold text-gray-800 text-sm">{section.label}</span>
                          <span className="text-xs text-gray-400 font-normal">
                            {enabled}/{total} enabled
                          </span>
                        </div>
                        <i className={`pi ${isOpen ? "pi-chevron-up" : "pi-chevron-down"} text-gray-400 text-xs`} />
                      </button>

                      {/* Section body */}
                      {isOpen && (
                        <div className="p-4 border-t border-gray-100 bg-white">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {section.items.map((item) => (
                              <label
                                key={item.key}
                                className="flex items-start gap-3 p-3 rounded border border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors"
                              >
                                <Checkbox
                                  checked={formData.featurePermissions[section.key]?.[item.key] ?? item.defaultValue}
                                  onChange={() => handleFeaturePermChange(section.key, item.key)}
                                  className="mt-0.5 shrink-0"
                                />
                                <div>
                                  <div className="font-medium text-sm text-gray-800">{item.label}</div>
                                  <div className="text-xs text-gray-500 mt-0.5 leading-snug">{item.description}</div>
                                </div>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </fieldset>

        {/* ── Actions ── */}
        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button type="button" label="Cancel" severity="secondary" outlined icon="pi pi-times" size="small" onClick={onCancel} />
          )}
          <Button
            type="submit"
            label={mode === "edit" ? "Save Changes" : "Create Staff"}
            icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
            loading={isLoading} disabled={isLoading} size="small"
          />
        </div>
      </form>
    </div>
  );
};
