import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSettings } from "@/hooks/useSettings";
import { useElectronAuth } from "@/hooks/useElectronAuth";

function AuthLayout({ children, path }) {
  const navigate = useNavigate();
  const { settings, refreshSettings } = useSettings();

  // The first load at app start fails before sign-in, so try again afterwards.
  useEffect(() => {
    if (!settings && !path?.endsWith("/login")) refreshSettings();
  }, [path, settings, refreshSettings]);
  const { authData, isLoading } = useElectronAuth();

  useEffect(() => {
    // Wait for the AuthProvider to finish its initial read — prevents flashing redirects
    if (isLoading) return;

    try {
      const userData = authData;
      if (userData?.token) {
        if (isTokenExpired(userData.token)) {
          handleLogout();
          return;
        }
        if (userData.role === "admin") {
          if (path === "/admin/login" || path === "/staff/login") navigate("/");
          return;
        }
        const permissions = userData.permissions || {};
        if (path === "/admin/login" || path === "/staff/login") {
          navigate("/");
          return;
        }
        const isAllowed = checkPermissionForPath(path, permissions);
        if (!isAllowed) {
          const defaultRoute = getDefaultRoute(permissions);
          navigate(defaultRoute || "/");
        }
      } else if (path !== "/admin/login" && path !== "/staff/login") {
        navigate("/admin/login");
      }
    } catch (error) {
      console.error("Error in AuthLayout:", error);
      handleLogout();
    }
  }, [path, navigate, authData, isLoading]);

  const handleLogout = async () => {
    try {
      await window.electronAPI.deleteUserData();
    } catch (error) {
      console.error("Error clearing user data:", error);
    }
    navigate("/admin/login");
  };

  const isTokenExpired = (token) => {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      const currentTime = Math.floor(Date.now() / 1000);
      return payload.exp < currentTime;
    } catch {
      return true;
    }
  };

  // =============================
  // Complete route-permission map (intentionally a superset of
  // conf/routePermissions.js — see comment in that file).
  // =============================
  const pathPermissionsMap = {
    // Login
    "/admin/login": null,
    "/staff/login": null,

    // Dashboard
    "/": "dashboard.view",

    // Staff
    "/staff": "staff.view",
    "/staff/create": "staff.create",

    // Appointments
    "/appointments": "appointments.view",
    "/appointment/create": "appointments.create",

    // Patients
    "/patients": "patients.view",
    "/patient/create": "patients.create",

    // Doctors
    "/doctors": "doctors.view",
    "/doctor/create": "doctors.create",

    // Procedures & Diseases
    "/procedures": "procedures.view",
    "/procedure/create": "procedures.create",
    "/diseases": "diseases.view",
    "/disease/create": "diseases.create",

    // Categories
    "/categories": "categories.view",
    "/category/create": "categories.create",

    // Products
    "/products": "products.view",
    "/product/create": "products.create",

    // Stock & Adjustments
    "/stock": "stock.view",
    "/stock/create": "stock.create",
    "/stock/bulk-stock": "stock.bulkStock",
    "/stock/full-history":"stock.stockHistory",

    // Distributors
    "/distributors": "distributors.view",
    "/distributor/create": "distributors.create",

    // POS & Transactions
    "/pos": "transactions.view",
    "/transactions": "transactions.view",
    "/refunds": "refunds.view",

    // Expenses
    "/expenses": "expenses.view",
    "/expense/create": "expenses.create",
    "/expensecategories": "expensecategories.view",
    "/expensecategory/create": "expensecategories.create",

    // Reports
    "/report/salesummary": "salesummary.view",
    "/report/dailyInventoryLedger": "inventoryLedger.view",

    // Settings
    "/settings": "settings.view",
  };

  // =============================
  // Permission checker
  // =============================
  const checkPermissionForPath = (currentPath, permissions) => {
    const permissionKey = pathPermissionsMap[currentPath];
    if (!permissionKey) return false;

    // POS page special rule: allow via transactions or refunds
    if (currentPath === "/pos") {
      return (
        (permissions["transactions"]?.["view"] || false) ||
        (permissions["refunds"]?.["view"] || false)
      );
    }

    const [module, action] = permissionKey.split(".");
    return permissions[module]?.[action] || false;
  };

  // =============================
  // Default route resolver
  // =============================
  const getDefaultRoute = (permissions) => {
    for (const [route, permKey] of Object.entries(pathPermissionsMap)) {
      if (!permKey) continue;
      const [module, action] = permKey.split(".");
      if (permissions[module]?.[action]) return route;
    }
    return "/";
  };

  return <>{children}</>;
}

export default AuthLayout;
