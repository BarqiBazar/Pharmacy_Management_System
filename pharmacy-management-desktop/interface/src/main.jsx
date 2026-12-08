import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { Chart } from "chart.js";
import "@/assets/css/index.css";
import "@/assets/css/layout/layout.scss";

import { PrimeReactProvider } from "primereact/api";
import "primereact/resources/themes/lara-light-blue/theme.css";
import "primereact/resources/primereact.min.css";
import "primeicons/primeicons.css";
import ErrorBoundary from "./providers/ErrorBoundary.jsx";
import ErrorPage from "./pages/Error/ErrorPage.jsx";
import { createHashRouter, RouterProvider } from "react-router-dom";
import SettingsProvider from "./providers/SettingsProvider.jsx";
import ThemeProvider from "./providers/ThemeProvider.jsx";
import { AuthLayout } from "./components/index.js";

import {
  AdminLogin,
  Home,
  StaffLogin,
  AddStaff,
  Staff,
  Settings,
  Pos,
  AddDistributor,
  ViewDistributors,
  DiseasesIndex,
  CreateDiseasePage,
  AddAppointment,
  AddExpense,
  ViewExpenses,
  AddProduct,
  ViewProducts,
  ViewPatients,
  ViewAppoinments,
  AddStock,
  ViewStock,
  BulkStock,
  FullHistory,
  Transactions,
  RefundsIndex,
  ViewProcedures,
  AddProcedure,
  SalesSummary,
  DailyInventoryLedger,
  ExpiryReportPage,
  InventoryReportPage,
  CreateDoctor,
  DoctorsIndex,
} from "./pages/index.js";
import Layout from "./Layout.jsx";
import CreateExpenseCategoryPage from "./pages/expensecategories/create.jsx";
import ExpenseCategoriesIndex from "./pages/expensecategories/index.jsx";
import CreateCategory from "./pages/categories/create.jsx";
import CategoriesIndex from "./pages/categories/index.jsx";
import GlobalToastProvider from "./providers/GlobalToastProvider.jsx";
import CreatePatientPage from "./pages/patients/create.jsx";

// Charts draw on canvas, so CSS fonts do not reach them.
Chart.defaults.font.family = "Nunito Sans, sans-serif";

const router = createHashRouter([
  {
    path: "/",
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      {
        path: "/admin/login",
        element: (
          <AuthLayout path="/admin/login">
            <AdminLogin />
          </AuthLayout>
        ),
        errorElement: <ErrorPage />,
      },
      {
        path: "/staff/login",
        element: (
          <AuthLayout path="/staff/login">
            <StaffLogin />
          </AuthLayout>
        ),
        errorElement: <ErrorPage />,
      },
      {
        path: "/",
        element: <Layout />,
        errorElement: <ErrorPage />,
        children: [
          {
            path: "/",
            element: (
              <AuthLayout path="/">
                <Home />
              </AuthLayout>
            ),
            errorElement: <ErrorPage />,
          },
          {
            path: "/staff",
            element: (
              <AuthLayout path="/staff">
                <Staff />
              </AuthLayout>
            ),
          },
          {
            path: "/staff/create",
            element: (
              <AuthLayout path="/staff/create">
                <AddStaff />
              </AuthLayout>
            ),
          },
          {
            path: "/procedures",
            element: (
              <AuthLayout path="/procedures">
                <ViewProcedures />
              </AuthLayout>
            ),
          },
          {
            path: "/procedure/create",
            element: (
              <AuthLayout path="/procedure/create">
                <AddProcedure />
              </AuthLayout>
            ),
          },
          {
            path: "/doctor/create",
            element: (
              <AuthLayout path="/doctor/create">
                <CreateDoctor />
              </AuthLayout>
            ),
          },
          {
            path: "/doctors",
            element: (
              <AuthLayout path="/doctors">
                <DoctorsIndex />
              </AuthLayout>
            ),
          },

          {
            path: "/diseases",
            element: (
              <AuthLayout path="/diseases">
                <DiseasesIndex />
              </AuthLayout>
            ),
          },
          {
            path: "/disease/create",
            element: (
              <AuthLayout path="/disease/create">
                <CreateDiseasePage />
              </AuthLayout>
            ),
          },
          {
            path: "/appointments",
            element: (
              <AuthLayout path="/appointments">
                <ViewAppoinments />
              </AuthLayout>
            ),
          },
          {
            path: "/appointment/create",
            element: (
              <AuthLayout path="/appointment/create">
                <AddAppointment />
              </AuthLayout>
            ),
          },
          {
            path: "/patients",
            element: (
              <AuthLayout path="/patients">
                <ViewPatients />
              </AuthLayout>
            ),
          },
          {
            path: "/patient/create",
            element: (
              <AuthLayout path="/patient/create">
                <CreatePatientPage />
              </AuthLayout>
            ),
          },
          {
            path: "/category/create",
            element: (
              <AuthLayout path="/category/create">
                <CreateCategory />
              </AuthLayout>
            ),
          },
          {
            path: "/categories",
            element: (
              <AuthLayout path="/categories">
                <CategoriesIndex />
              </AuthLayout>
            ),
          },
          {
            path: "/product/create",
            element: (
              <AuthLayout path="/product/create">
                <AddProduct />
              </AuthLayout>
            ),
          },
          {
            path: "/stock/create",
            element: (
              <AuthLayout path="/stock/create">
                <AddStock />
              </AuthLayout>
            ),
          },
          {
            path: "/stock",
            element: (
              <AuthLayout path="/stock">
                <ViewStock />
              </AuthLayout>
            ),
          },
          {
            path: "/stock/bulk-stock",
            element: (
              <AuthLayout path="/stock/bulk-stock">
                <BulkStock />
              </AuthLayout>
            ),
          },
           {
            path: "/stock/full-history",
            element: (
              <AuthLayout path="/stock/full-history">
                <FullHistory />
              </AuthLayout>
            ),
          },
          {
            path: "/products",
            element: (
              <AuthLayout path="/products">
                <ViewProducts />
              </AuthLayout>
            ),
          },
          {
            path: "/distributor/create",
            element: (
              <AuthLayout path="/distributor/create">
                <AddDistributor />
              </AuthLayout>
            ),
          },
          {
            path: "/distributors",
            element: (
              <AuthLayout path="/distributors">
                <ViewDistributors />
              </AuthLayout>
            ),
          },
          {
            path: "/settings",
            element: (
              <AuthLayout path="/settings">
                <Settings />
              </AuthLayout>
            ),
          },
          {
            path: "/pos",
            element: (
              <AuthLayout path="/pos">
                <Pos />
              </AuthLayout>
            ),
          },
          {
            path: "/transactions",
            element: (
              <AuthLayout path="/transactions">
                <Transactions />
              </AuthLayout>
            ),
            errorElement: <ErrorPage />,
          },
          {
            path: "/expensecategory/create",
            element: (
              <AuthLayout path="/expensecategory/create">
                <CreateExpenseCategoryPage />
              </AuthLayout>
            ),
          },
          {
            path: "/expensecategories",
            element: (
              <AuthLayout path="/expensecategories">
                <ExpenseCategoriesIndex />
              </AuthLayout>
            ),
          },
          {
            path: "/expense/create",
            element: (
              <AuthLayout path="/expense/create">
                <AddExpense />
              </AuthLayout>
            ),
          },
          {
            path: "/expenses",
            element: (
              <AuthLayout path="/expenses">
                <ViewExpenses />
              </AuthLayout>
            ),
          },
          {
            path: "/report/salesummary",
            element: (
              <AuthLayout path="/report/salesummary">
                <SalesSummary />
              </AuthLayout>
            ),
          },
          {
            path: "/report/dailyInventoryLedger",
            element: (
              <AuthLayout path="/report/dailyInventoryLedger">
                <DailyInventoryLedger />
              </AuthLayout>
            ),
          },
          {
            path: "/report/expiry",
            element: (
              <AuthLayout path="/report/expiry">
                <ExpiryReportPage />
              </AuthLayout>
            ),
          },
          {
            path: "/report/inventory",
            element: (
              <AuthLayout path="/report/inventory">
                <InventoryReportPage />
              </AuthLayout>
            ),
          },
          {
            path: "/refunds",
            element: (
              <AuthLayout path="/refunds">
                <RefundsIndex />
              </AuthLayout>
            ),
          },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <PrimeReactProvider>
      <ThemeProvider>
        <StrictMode>
          <SettingsProvider>
            <GlobalToastProvider>
              <RouterProvider router={router} />
            </GlobalToastProvider>
          </SettingsProvider>
        </StrictMode>
      </ThemeProvider>
    </PrimeReactProvider>
  </ErrorBoundary>
);
