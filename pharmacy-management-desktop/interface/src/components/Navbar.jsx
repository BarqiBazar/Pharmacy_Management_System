import { useEffect, useState } from "react";
import { Menubar } from "primereact/menubar";
import { useNavigate } from "react-router-dom";
import "primeicons/primeicons.css";
import { Button } from "primereact/button";
import { clearAuthCache } from "../utils/auth/authStore";
import { useSettings } from "@/hooks/useSettings";
import { useTheme } from "../providers/ThemeProvider";

export default function Navbar() {
  const { settings, isLoading: isSettingsLoading } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const [permissions, setPermissions] = useState({});
  const [userRole, setUserRole] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUserData = async () => {
      const token = await window.electronAPI.getUserData();
      setPermissions(token?.permissions || {});
      setUserRole(token?.role || "");
    };
    fetchUserData();
  }, []);

  const handleNavigate = (url) => navigate(url);

  const handleLogout = async () => {
    clearAuthCache();
    await window.electronAPI.deleteUserData();
    navigate("/admin/login");
  };

  const handlePos = () => navigate("/pos");
  const handleSetting = () => navigate("/settings");
  const handleRefresh = () => window.location.reload();

  // Permission helpers
  const hasPermission = (section, action) => {
    if (userRole === "admin") return true;
    return permissions?.[section]?.[action] === true;
  };

  const hasAnyPerm = (section, actions = []) => {
    if (userRole === "admin") return true;
    const sec = permissions?.[section] || {};
    return actions.some((a) => sec[a] === true);
  };

  const getPlural = (word) => {
    const irregularPlurals = {
      category: "Categories",
      staff: "Staff",
      inventory: "Inventory",
      patient: "Patients",
      appointment: "Appointments",
      procedure: "Procedures",
      product: "Products",
      stock: "Stock",
      distributor: "Distributors",
      transaction: "Transactions",
      expense: "Expenses",
      expensecategory: "ExpenseCategories",
      salesummary: "SaleSummary",
      disease: "Diseases",
      doctor: "Doctors",
    };
    return irregularPlurals[word.toLowerCase()] || `${word}s`;
  };

  /**
   * UPDATED: createMenuItem now supports an optional 6th argument "extraActions".
   * - Backward compatible with existing calls (create+view).
   * - You can pass either:
   *    a) a string path (quick default for "Bulk <BaseLabel>"), or
   *    b) an array of { label, icon, path, perm } (perm can be string or string[])
   * Extra actions render AFTER Add/View in the given order.
   */
  const createMenuItem = (
    section,
    baseLabel,
    icon,
    createPath,
    viewPath,
    extraActions = []
  ) => {
    const items = [];

    if (createPath && hasPermission(section, "create")) {
      items.push({
        label: `Add ${baseLabel}`,
        icon: "pi pi-plus-circle",
        command: () => handleNavigate(createPath),
      });
    }

    if (viewPath && hasPermission(section, "view")) {
      items.push({
        label: `View ${getPlural(baseLabel)}`,
        icon: "pi pi-eye",
        command: () => handleNavigate(viewPath),
      });
    }

    // Normalize extraActions:
    // If a string is passed, treat it as "Bulk <BaseLabel>"
    const normalizedExtras =
      typeof extraActions === "string"
        ? [
          {
            label: `Bulk ${baseLabel}`,
            icon: "pi pi-sliders-h", // PrimeIcons; change if you prefer another
            path: extraActions,
            perm: ["bulk_stock", "bulk_stock", "bulk"],
          },
        ]
        : Array.isArray(extraActions)
          ? extraActions
          : [];

    normalizedExtras.forEach((act) => {
      const perms = Array.isArray(act.perm)
        ? act.perm
        : act.perm
          ? [act.perm]
          : ["view"];
      if (hasAnyPerm(section, perms)) {
        items.push({
          label: act.label,
          icon: act.icon || "pi pi-angle-right",
          command: () => handleNavigate(act.path),
        });
      }
    });

    return items.length ? { label: baseLabel, icon, items } : null;
  };

  const menuItems = () => {
    const items = [];

    if (hasPermission("dashboard", "view")) {
      items.push({
        label: "Home",
        icon: "pi pi-home",
        command: () => handleNavigate("/"),
      });
    }

    // Customers (Phase 1: ex-"Clinic Operations" — clinical modules hidden.
    // Appointments/Doctors/Diseases/Procedures nav entries removed; their routes
    // stay mounted for future verticals. Patients repurposed as Customers.)
    const customerManagement = {
      label: "Customers",
      icon: "pi pi-users",
      items: [
        createMenuItem(
          "patients",
          "Customer",
          "pi pi-user",
          "/patient/create",
          "/patients"
        ),
      ].filter(Boolean),
    };

    // Staff Management
    const staffManagement = {
      label: "Staff Management",
      icon: "pi pi-users",
      items: [
        createMenuItem(
          "staff",
          "Staff Member",
          "pi pi-users",
          "/staff/create",
          "/staff"
        ),
      ].filter(Boolean),
    };

    // Inventory Management (Stock now includes Bulk Stock after Add/View)
    const inventoryManagement = {
      label: "Inventory Management",
      icon: "pi pi-box",
      items: [
        createMenuItem(
          "categories",
          "Category",
          "pi pi-table",
          "/category/create",
          "/categories"
        ),
        createMenuItem(
          "products",
          "Product",
          "pi pi-box",
          "/product/create",
          "/products"
        ),
        // HERE: Stock menu with extras
        createMenuItem(
          "distributors",
          "Distributor",
          "pi pi-truck",
          "/distributor/create",
          "/distributors"
        ),
          createMenuItem(
          "stock",
          "Stock",
          "pi pi-box",
          "/stock/create",
          "/stock",
          [
            {
              label: "Bulk Stock",
              icon: "pi pi-sliders-h",
              path: "/stock/bulk-stock",
              // check any of these permission keys on the "stock" section:
              perm: ["bulkStock", "bulk_stock", "bulk"],
            },
            {
              label:"Stock History",
              path:"/stock/full-history",
              icon:"pi pi-history",
              perm: ["stockHistory", "stock_history", "history"],
            }
            // You can add more actions here in future, they will appear after Add/View
            // {
            //   label: "Stock Reconciliation",
            //   icon: "pi pi-refresh",
            //   path: "/stock/reconcile",
            //   perm: ["reconcile"],
            // },
          ]
          

        ),
      ].filter(Boolean),
    };

    // Billing & Finance
    const financialManagement = {
      label: "Billing & Finance",
      icon: "pi pi-money-bill",
      items: [
        hasPermission("transactions", "view") && {
          label: "Transactions",
          icon: "pi pi-money-bill",
          command: () => handleNavigate("/transactions"),
        },
        createMenuItem(
          "expensecategories",
          "ExpenseCategory",
          "pi pi-table",
          "/expensecategory/create",
          "/expensecategories"
        ),
        createMenuItem(
          "expenses",
          "Expense",
          "pi pi-wallet",
          "/expense/create",
          "/expenses"
        ),
      ].filter(Boolean),
    };

    // Reports
    const ReportManagement = {
      label: "Reports",
      icon: "pi pi-file",
      items: [
        hasPermission("salesummary", "create") && {
          label: "Sale Summary",
          icon: "pi pi-file-word",
          command: () => handleNavigate("/report/salesummary"),
        },
        hasPermission("salesummary", "view") && {
          label: "Daily Inventory Ledger",
          icon: "pi pi-calendar",
          command: () => handleNavigate("/report/dailyInventoryLedger"),
        },
        hasPermission("stock", "view") && {
          label: "Expiry Report",
          icon: "pi pi-exclamation-triangle",
          command: () => handleNavigate("/report/expiry"),
        },
        hasPermission("stock", "view") && {
          label: "Inventory Report",
          icon: "pi pi-chart-bar",
          command: () => handleNavigate("/report/inventory"),
        },
      ].filter(Boolean),
    };

    if (inventoryManagement.items.length) items.push(inventoryManagement);
    if (customerManagement.items.length) items.push(customerManagement);
    if (staffManagement.items.length) items.push(staffManagement);
    if (financialManagement.items.length) items.push(financialManagement);
    if (ReportManagement.items.length) items.push(ReportManagement);

    return items;
  };

  const start = settings?.logo ? (
    <picture>
      <source srcSet={settings.logo} type="image/png" />
      <img
        src={settings.logo}
        alt="Logo"
        width="50"
        height="50"
        style={{ objectFit: "contain" }}
      />
    </picture>
  ) : (
    <h3
      style={{
        margin: "0",
        padding: "0 1rem",
        color: "#2596be",
        fontWeight: "bold",
      }}
    >
      Pharmacy
    </h3>
  );

  const end = (
    <div className="flex gap-4 items-center">
      <Button
        icon={theme === "dark" ? "pi pi-sun" : "pi pi-moon"}
        onClick={toggleTheme}
        severity="secondary"
        size="small"
        aria-label="Toggle theme"
        tooltip={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        tooltipOptions={{ position: "bottom" }}
      />
      {(hasPermission("transactions", "view") ||
        hasPermission("refunds", "view")) && (
          <Button
            icon="pi pi-shop"
            onClick={handlePos}
            severity="info"
            size="small"
            tooltip="Point of Sale"
            tooltipOptions={{ position: "bottom" }}
          />
        )}
      <Button
        icon="pi pi-refresh"
        onClick={handleRefresh}
        severity="warning"
        size="small"
        tooltip="Refresh Page"
        tooltipOptions={{ position: "bottom" }}
      />
      {userRole === "admin" && (
        <Button
          icon="pi pi-cog"
          onClick={handleSetting}
          severity="success"
          size="small"
          tooltip="Settings"
          tooltipOptions={{ position: "bottom" }}
        />
      )}
      <Button
        icon="pi pi-sign-out"
        onClick={handleLogout}
        severity="danger"
        size="small"
        tooltip="Logout"
        tooltipOptions={{ position: "bottom" }}
      />
    </div>
  );

  return (
    <div className="bg-white">
      {/* <Menubar model={menuItems()} start={start} end={end} className="bg-white" /> */}
      <Menubar
        model={menuItems()}
        start={start}
        end={end}
        className="bg-white"
        /**
         * Accessibility hardening:
         * Ensure the actionable anchor is never marked aria-hidden,
         * which triggers Chrome's "Blocked aria-hidden on a <a> element..." warning
         * when it receives focus.
         */
        pt={{
          action: { "aria-hidden": "false" }, // affect <a data-pc-section="action">
        }}
      />
    </div >
  );
}
