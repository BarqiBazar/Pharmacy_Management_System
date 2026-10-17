import { useEffect, useState } from "react";
import { Chart } from "primereact/chart";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { Calendar } from "primereact/calendar";
import { InputNumber } from "primereact/inputnumber";
import { TabView, TabPanel } from "primereact/tabview";

import DailySummary from "../features/reports/dailySummary/DailySummary";

import { useTransaction } from "../features/transaction/hooks/useTransaction";
import { useStock } from "../features/stock/hooks/useStock";

export default function Home() {
  const { getStatistics } = useTransaction();
  const { getLowStock, getOutOfStockProducts, getByExpiryDate } = useStock();

  const [expiresIn, setExpiresIn] = useState(50);
  const [stockAboutToExpire, setStockAboutToExpire] = useState([]);
  const [stockAboutToExpireCount, setStockAboutToExpireCount] = useState(0);

  const [statistics, setStatistics] = useState(null);
  const [dateRange, setDateRange] = useState(() => {
    const end = new Date(); // today
    const start = new Date();
    start.setDate(end.getDate() - 30);
    return [start, end];
  });
  const [stock, setStock] = useState([]);
  const [stockCount, setStockCount] = useState(0);
  const [totalLowStock, setTotalLowStock] = useState(0);
  const [totalOutOfStock, setTotalOutOfStock] = useState(0);
  const [outOfStockProducts, setOutOfStockProducts] = useState([]);
  const [outOfStockCount, setOutOfStockCount] = useState([]);
  const [dashboardType, setDashboardType] = useState("retail"); // reserved for future
  // ========== Low Stock State ==========
  const [firstLowStock, setFirstLowStock] = useState(0);
  const [rowsLowStock, setRowsLowStock] = useState(10);
  const [sortFieldLowStock, setSortFieldLowStock] = useState("totalStock");
  const [sortOrderLowStock, setSortOrderLowStock] = useState(1);

  // ========== Out of Stock State ==========
  const [firstOutOfStock, setFirstOutOfStock] = useState(0);
  const [rowsOutOfStock, setRowsOutOfStock] = useState(10);
  const [sortFieldOutOfStock, setSortFieldOutOfStock] = useState("product_name");
  const [sortOrderOutOfStock, setSortOrderOutOfStock] = useState(1);
  // ========== Things About to Expire ==========
  const [firstExpiry, setFirstExpiry] = useState(0);
  const [rowsExpiry, setRowsExpiry] = useState(10);
  const [sortFieldExpiry, setSortFieldExpiry] = useState("expiryDate");
  const [sortOrderExpiry, setSortOrderExpiry] = useState(1);

  // ===== Helpers =====
  const currency = (n) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(
      Number.isFinite(n) ? n : 0
    );

  const formatYMD = (date) => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const makeDateArray = (startDate, endDate) => {
    const arr = [];
    const cur = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const last = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
    while (cur <= last) {
      arr.push(formatYMD(cur));
      cur.setDate(cur.getDate() + 1);
    }
    return arr;
  };

  const labels =
    dateRange && dateRange[0] && dateRange[1]
      ? makeDateArray(dateRange[0], dateRange[1])
      : statistics
        ? Object.keys(statistics.dailySales).sort()
        : [];

  const getValue = (dateKey, prop) => {
    if (!statistics || !statistics.dailySales) return 0;
    const entry = statistics.dailySales[dateKey];
    return entry ? Number(entry[prop] ?? 0) : 0;
  };

  const getNetSalesByDay = (dateKey) =>
    Math.max(0, getValue(dateKey, "totalSales") - getValue(dateKey, "refunds"));

  // ===== Data loads =====
  useEffect(() => {
    if (dateRange && dateRange[0] && dateRange[1]) {
      loadRetailData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashboardType, dateRange]);

  const loadLowStock = async (page, rowsPerPage, sortField, sortOrder) => {
    try {
      const response = await getLowStock(page, rowsPerPage, sortField, sortOrder);
      setStock(response?.stock || []);
      setStockCount(response?.stockCount || 0);
      setTotalLowStock(response?.totalQuantity || 0);
    } catch (error) {
      console.error("Error fetching low stock:", error);
    }
  };

  const loadOutOfStock = async (page, rowsPerPage, sortField, sortOrder) => {
    try {
      const response = await getOutOfStockProducts(page, rowsPerPage, sortField, sortOrder);
      setOutOfStockProducts(response?.products || []);
      setOutOfStockCount(response?.productCount || 0);
      setTotalOutOfStock(response?.productCount || 0);
    } catch (error) {
      console.error("Error fetching out of stock:", error);
    }
  };

  const loadRetailData = async () => {
    await Promise.all([loadStatistics(), loadLowStock(), loadOutOfStock()]);
  };

  const loadStatistics = async () => {
    try {
      const queryParams = {};
      if (dateRange?.[0]) queryParams.startDate = dateRange[0].toISOString().split("T")[0];
      if (dateRange?.[1]) queryParams.endDate = dateRange[1].toISOString().split("T")[0];
      const response = await getStatistics(queryParams);
      setStatistics(response);
    } catch (error) {
      console.error("Error fetching statistics:", error);
    }
  };

  // ===== Expiry table paging/sort =====
  const onPageChangeForStockAboutToExpire = (event) => {
    setFirstExpiry(event.first);
    setRowsExpiry(event.rows);
  };

  const onSortForStockAboutToExpire = (event) => {
    setFirstExpiry(0);
    setSortFieldExpiry(event.sortField);
    setSortOrderExpiry(event.sortOrder);
  };
  // ========== Low Stock Handlers ==========
  const onPageChangeForLowStock = (event) => {
    setFirstLowStock(event.first);
    setRowsLowStock(event.rows);
  };

  const onSortForLowStock = (event) => {
    setFirstLowStock(0);
    setSortFieldLowStock(event.sortField);
    setSortOrderLowStock(event.sortOrder);
  };

  // ========== Out of Stock Handlers ==========
  const onPageChangeForOutOfStock = (event) => {
    setFirstOutOfStock(event.first);
    setRowsOutOfStock(event.rows);
  };

  const onSortForOutOfStock = (event) => {
    setFirstOutOfStock(0);
    setSortFieldOutOfStock(event.sortField);
    setSortOrderOutOfStock(event.sortOrder);
  };


  const loadStockByExpiry = async (page, rowsPerPage, sortField, sortOrder) => {
    try {
      const response = await getByExpiryDate(expiresIn, page, rowsPerPage, sortField, sortOrder);
      setStockAboutToExpire(response?.stock);
      setStockAboutToExpireCount(response?.stockCount);
    } catch (error) {
      console.log(error);
      // optionally show toast here
    }
  };

  useEffect(() => {
    const pageIndex = firstExpiry / rowsExpiry;
    loadStockByExpiry(pageIndex, rowsExpiry, sortFieldExpiry, sortOrderExpiry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresIn, firstExpiry, rowsExpiry, sortFieldExpiry, sortOrderExpiry]);

  useEffect(() => {
    const pageIndex = firstLowStock / rowsLowStock;
    loadLowStock(pageIndex, rowsLowStock, sortFieldLowStock, sortOrderLowStock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstLowStock, rowsLowStock, sortFieldLowStock, sortOrderLowStock]);

  useEffect(() => {
    const pageIndex = firstOutOfStock / rowsOutOfStock;
    loadOutOfStock(pageIndex, rowsOutOfStock, sortFieldOutOfStock, sortOrderOutOfStock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstOutOfStock, rowsOutOfStock, sortFieldOutOfStock, sortOrderOutOfStock]);
  // ===== Sales Overview (Refund-aware) =====
  const lineData = {
    labels,
    datasets: [
      {
        label: "Total Sales",
        data: labels.map((d) => getValue(d, "totalSales")),
        fill: false,
        borderColor: "#42A5F5",
        tension: 0.4,
      },
      {
        label: "Refunds (Gross)",
        data: labels.map((d) => getValue(d, "refunds")),
        fill: false,
        borderColor: "#EF4444",
        tension: 0.4,
      },
      {
        label: "Net Sales",
        data: labels.map((d) => getNetSalesByDay(d)),
        fill: false,
        borderColor: "#8B5CF6",
        borderDash: [6, 3],
        tension: 0.4,
      },
      {
        label: "Profit",
        data: labels.map((d) => getValue(d, "totalProfit")),
        fill: false,
        borderColor: "#66BB6A",
        tension: 0.4,
      },
      {
        label: "Expenses",
        data: labels.map((d) => getValue(d, "expenses")),
        fill: false,
        borderColor: "#FF5733",
        borderDash: [5, 5],
        tension: 0.4,
      },
    ],
  };

  const lineOptions = {
    plugins: { legend: { position: "top" } },
    maintainAspectRatio: false,
    aspectRatio: 2,
  };

  // ===== Misc. UI helpers =====
  const renderStockAboutToExpireHeader = () => {
    return (
      <div className="">
        <div className="flex justify-between items-center">
          <span className="m-0 text-xl font-semibold">Stock about to Expire</span>
          <InputNumber
            value={expiresIn}
            onChange={(e) => setExpiresIn(e.value)}
            placeholder="Expires in"
            min={1}
          />
        </div>
        <div className="">
          <span className="m-0 text-md font-semibold">Stock Count: {stockAboutToExpireCount}</span>
        </div>
      </div>
    );
  };
  const stockAboutToExpireHeader = renderStockAboutToExpireHeader();

  return (
    <TabView className="home-tabs" scrollable>
      <TabPanel header="Overview" leftIcon="pi pi-chart-bar mr-2" headerClassName="font-semibold">
    <>
      {/* Header Section */}
      <div className="mb-4 flex flex-col sm:flex-row gap-4 bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-3 items-end justify-start w-full">
        <div className="flex flex-col w-full sm:max-w-xs">
          <label htmlFor="range" className="text-sm font-medium text-gray-600 dark:text-gray-300 mb-1"><i className="pi pi-calendar mr-2" />Report period</label>
          <Calendar
            selectionMode="range"
            value={dateRange}
            onChange={(e) => setDateRange(e.value)}
            placeholder="Select Date Range"
            className="w-full"
          />
        </div>
      </div>

      {/* KPI Cards */}
      <>
        <h4 className="text-base font-semibold text-gray-700 dark:text-gray-200 mb-2">Sales &amp; Profit</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {/* Total Sales */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Total Sales</p>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
                  {statistics ? currency(statistics.totalSales) : "Loading..."}
                </p>
              </div>
              <div className="bg-blue-100 dark:bg-blue-900/40 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-shopping-cart text-blue-500 text-xl" />
              </div>
            </div>
          </div>

          {/* Net Sales (after refunds) */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Net Sales</p>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
                  {statistics ? currency(statistics.netSales) : "Loading..."}
                </p>
              </div>
              <div className="bg-violet-100 dark:bg-violet-900/40 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-chart-bar text-violet-500 text-xl" />
              </div>
            </div>
          </div>

          {/* Total Profit (already net of refunds in stats) */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Total Profit</p>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
                  {statistics ? currency(statistics.totalProfit) : "Loading..."}
                </p>
              </div>
              <div className="bg-orange-100 dark:bg-orange-900/40 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-chart-line text-orange-500 text-xl" />
              </div>
            </div>
          </div>

          {/* Net Profit */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Net Profit</p>
                <p className={`text-xl font-bold ${statistics?.netProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {statistics ? currency(statistics.netProfit) : "Loading..."}
                </p>
              </div>
              <div className="bg-green-100 dark:bg-green-900/40 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-dollar text-green-500 text-xl" />
              </div>
            </div>
          </div>

          {/* Total Expenses */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Total Expenses</p>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
                  {statistics ? currency(statistics.totalExpenses) : "Loading..."}
                </p>
              </div>
              <div className="bg-red-100 dark:bg-red-900/40 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-wallet text-red-500 text-xl" />
              </div>
            </div>
          </div>
        </div>

        {/* Refund-aware KPI Row */}
        <h4 className="text-base font-semibold text-gray-700 dark:text-gray-200 mt-6 mb-2">Refunds &amp; Transactions</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {/* Refunds Returned */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Refunds Returned</p>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
                  {statistics ? currency(statistics.totalRefundsAmount) : "Loading..."}
                </p>
              </div>
              <div className="bg-rose-100 dark:bg-rose-900/40 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-replay text-rose-500 text-xl" />
              </div>
            </div>
          </div>

          {/* Refunded Cost */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Refunded Cost</p>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
                  {statistics ? currency(statistics.totalRefundsCost) : "Loading..."}
                </p>
              </div>
              <div className="bg-amber-100 dark:bg-amber-900/40 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-box text-amber-500 text-xl" />
              </div>
            </div>
          </div>

          {/* Profit Impact (↓) */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Profit Impact (Refunds)</p>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
                  {statistics ? `− ${currency(statistics.totalRefundsProfitAdjustment)}` : "Loading..."}
                </p>
              </div>
              <div className="bg-gray-100 dark:bg-gray-700 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-arrow-down-left text-gray-600 text-xl" />
              </div>
            </div>
          </div>

          {/* Transactions */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Transactions</p>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-100">
                  {statistics ? statistics.numberOfTransactions : "Loading..."}
                </p>
              </div>
              <div className="bg-cyan-100 dark:bg-cyan-900/40 rounded flex items-center justify-center" style={{ width: "2.5rem", height: "2.5rem" }}>
                <i className="pi pi-inbox text-cyan-500 text-xl" />
              </div>
            </div>
          </div>
        </div>

        {/* Tables and Charts */}
        <h4 className="text-base font-semibold text-gray-700 dark:text-gray-200 mt-6 mb-2">Products, Trends &amp; Stock Alerts</h4>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Best-Selling Products */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4 h-full">
            <DataTable
              value={statistics ? statistics.bestSellingProducts : []}
              rows={5}
              paginator
              showGridlines
              header="Best-Selling Products"
            >
              <Column field="product_name" header="Product" sortable />
              <Column field="quantitySold" header="Quantity Sold" sortable />
              <Column
                field="revenue"
                header="Revenue"
                sortable
                body={(data) => currency(Number(data?.revenue))}
              />
            </DataTable>
          </div>

          {/* Sales Overview Chart */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4 col-span-1 lg:col-span-2 h-full">
            <h5 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4">Sales Overview</h5>
            <Chart type="line" data={lineData} options={lineOptions} height="320px" />
          </div>

          {/* Stock About to Expire */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4 col-span-1 h-full">
            <DataTable
              value={stockAboutToExpire || []}
              lazy
              paginator
              rows={rowsExpiry}
              rowsPerPageOptions={[10, 25, 50]}
              showGridlines
              header={stockAboutToExpireHeader}
              first={firstExpiry}
              onPage={onPageChangeForStockAboutToExpire}
              onSort={onSortForStockAboutToExpire}
              sortOrder={sortOrderExpiry}
              sortField={sortFieldExpiry}
              totalRecords={stockAboutToExpireCount}
              emptyMessage="No stocks found for the selected expiry period"
            >
              <Column
                body={(_, options) => options.rowIndex + 1}
                header="S.No"
              />
              <Column field="product.name" header="Name" body={(row) => row?.product?.name || "—"} sortable />
              <Column field="totalStock" header="Stock" sortable />
              <Column field="batchNumber" header="Batch no" />
              <Column
                field="expiryDate"
                header="Exp. Date"
                sortable
                body={(row) => {
                  const v = row?.expiryDate;
                  if (!v) return "N/A";
                  const d = new Date(v);
                  if (isNaN(d.getTime())) return "N/A";
                  return new Intl.DateTimeFormat("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  }).format(d);
                }}
              />
            </DataTable>
          </div>

          {/* Popular Procedures */}
          {/* <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4 col-span-1 h-full">
            <DataTable
              value={statistics ? statistics.popularProcedures : []}
              rows={5}
              paginator
              showGridlines
              header="Popular Procedures"
            >
              <Column field="name" header="Name" sortable />
              <Column field="count" header="Count" />
              <Column
                field="revenue"
                header="Revenue"
                sortable
                body={(data) => currency(Number(data?.revenue))}
              />
            </DataTable>
          </div> */}

          {/* Low Stock Products */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4 col-span-1 h-full">
            <DataTable
              value={stock || []}
              lazy
              paginator
              rows={rowsLowStock}
              rowsPerPageOptions={[10, 25, 50]}
              showGridlines
              header={`Low Stock (${totalLowStock})`}
              first={firstLowStock}
              onPage={onPageChangeForLowStock}
              onSort={onSortForLowStock}
              sortOrder={sortOrderLowStock}
              sortField={sortFieldLowStock}
              totalRecords={stockCount}
              emptyMessage="No low stock products found"
            >
              <Column
                body={(_, options) => options.rowIndex + 1}
                header="S.No"
              />
              <Column field="product.name" header="Product" sortable />
              <Column field="batchNumber" header="Batch Number" />
              <Column
                field="stock"
                header="Stock"
                sortable
                body={(data) => <Tag severity="warning" value={data?.totalStock} />}
              />
              <Column field="distributor.title" header="Distributor" />
            </DataTable>
          </div>

          {/* Out of Stock Products */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4 col-span-1 h-full">
            <DataTable
              value={outOfStockProducts || []}
              lazy
              paginator
              rows={rowsOutOfStock}
              rowsPerPageOptions={[10, 25, 50]}
              showGridlines
              header={`Out Of Stock (${totalOutOfStock})`}
              first={firstOutOfStock}
              onPage={onPageChangeForOutOfStock}
              onSort={onSortForOutOfStock}
              sortOrder={sortOrderOutOfStock}
              sortField={sortFieldOutOfStock}
              totalRecords={outOfStockCount}
              emptyMessage="No out of stock products found"
            >
              
              <Column
                body={(_, options) => options.rowIndex + 1}
                header="S.No"
              />
              <Column field="product_name" header="Product" sortable />
              <Column field="category_name" header="Category" />
              <Column field="distributor.title" header="Distributor" />
            </DataTable>
          </div>
        </div>
      </>
    </>
      </TabPanel>
      <TabPanel header="Daily Summary" leftIcon="pi pi-calendar mr-2" headerClassName="font-semibold">
        <DailySummary period="daily" />
      </TabPanel>
      <TabPanel header="Weekly Summary" leftIcon="pi pi-calendar-plus mr-2" headerClassName="font-semibold">
        <DailySummary period="weekly" />
      </TabPanel>
      <TabPanel header="Quarterly Summary" leftIcon="pi pi-th-large mr-2" headerClassName="font-semibold">
        <DailySummary period="quarterly" />
      </TabPanel>
      <TabPanel header="Yearly Summary" leftIcon="pi pi-calendar-times mr-2" headerClassName="font-semibold">
        <DailySummary period="yearly" />
      </TabPanel>
      <TabPanel header="Overall (Day 1 to Now)" leftIcon="pi pi-globe mr-2" headerClassName="font-semibold">
        <DailySummary period="overall" />
      </TabPanel>
    </TabView>
  );
}
