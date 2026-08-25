/**
 * Curated list of routes a staff member is allowed to LAND on after login.
 *
 * NOTE: this is intentionally a *subset* of the full route table in
 * AuthLayout.pathPermissionsMap. Admin-only operations (creating doctors,
 * managing expense categories, bulk-stock screens, sale-summary report,
 * stock history) are deliberately not listed here — those pages exist in
 * the bundle but are not valid landing pages for a staff session, and
 * admin should not be giving a staff member only those permissions.
 *
 * Used by StaffLogin.getDefaultRoute() to pick a sensible home page.
 */
export const routePermissions = {
    "/": "dashboard.view",
    "/appointments": "appointments.view",
    "/appointment/create": "appointments.create",
    "/patients": "patients.view",
    "/patient/create": "patients.create",
    "/staff": "staff.view",
    "/staff/create": "staff.create",
    "/procedures": "procedures.view",
    "/procedure/create": "procedures.create",
    "/diseases": "diseases.view",
    "/disease/create": "diseases.create",
    "/categories": "categories.view",
    "/category/create": "categories.create",
    "/products": "products.view",
    "/product/create": "products.create",
    "/stock": "stock.view",
    "/stock/create": "stock.create",
    "/distributors": "distributors.view",
    "/distributor/create": "distributors.create",
    "/transactions": "transactions.view",
    "/refunds": "refunds.view",
    "/pos": "transactions.view",
    "/expenses": "expenses.view",
    "/expense/create": "expenses.create",
    "/salesummary/create": "salesummary.create",
    "/report/dailyInventoryLedger": "inventoryLedger.view",
    "/settings": "settings.view",
};
