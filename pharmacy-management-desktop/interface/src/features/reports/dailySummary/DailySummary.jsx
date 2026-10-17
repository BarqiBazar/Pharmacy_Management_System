import { useEffect, useState } from "react";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Tag } from "primereact/tag";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";

import { useReports } from "../hooks/useReports";
import { useSettings } from "@/hooks/useSettings";
import { exportReportToPdf, storeFromSettings, pkr, num } from "@/utils/reportExport";

const currency = (n) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(
    Number.isFinite(Number(n)) ? Number(n) : 0
  );

const toYMD = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const TONES = {
  blue: { chip: "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300", ring: "ring-blue-500" },
  green: { chip: "bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-300", ring: "ring-green-500" },
  red: { chip: "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300", ring: "ring-red-500" },
  orange: { chip: "bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-300", ring: "ring-orange-500" },
  purple: { chip: "bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-300", ring: "ring-purple-500" },
};

const StatCard = ({ label, value, sub, icon, tone = "blue", valueClass = "", active, onClick, hint }) => {
  const t = TONES[tone];
  const clickable = typeof onClick === "function";
  return (
    <div
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => clickable && (e.key === "Enter" || e.key === " ") && onClick()}
      className={[
        "bg-white dark:bg-gray-800 shadow rounded-lg p-4 flex items-start gap-3 transition border border-gray-300 dark:border-gray-600",
        clickable ? "cursor-pointer hover:shadow-md hover:-translate-y-0.5" : "",
        active ? `ring-2 ${t.ring}` : "",
      ].join(" ")}
    >
      <div className={`${t.chip} rounded-lg flex items-center justify-center flex-shrink-0`} style={{ width: "2.75rem", height: "2.75rem" }}>
        <i className={`pi ${icon} text-xl`} />
      </div>
      <div className="min-w-0">
        <p className="text-gray-500 dark:text-gray-400 text-sm">{label}</p>
        <p className={`text-xl font-bold text-gray-800 dark:text-gray-100 ${valueClass}`}>{value}</p>
        {sub && <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{sub}</p>}
        {hint && (
          <p className={`text-xs mt-1 font-medium ${active ? "text-blue-600 dark:text-blue-300" : "text-gray-400"}`}>
            {active ? "Showing details below" : hint}
          </p>
        )}
      </div>
    </div>
  );
};

const Mini = ({ label, value }) => (
  <div className="rounded-md bg-gray-50 dark:bg-gray-900/40 px-3 py-2">
    <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
    <p className="font-semibold text-gray-800 dark:text-gray-100">{value}</p>
  </div>
);

const EmptyState = ({ icon, text }) => (
  <div className="flex items-center justify-center gap-3 rounded-md border border-dashed border-gray-300 dark:border-gray-600 py-5 text-gray-500 dark:text-gray-400">
    <i className={`pi ${icon} text-xl`} />
    <span>{text}</span>
  </div>
);

const ShareBar = ({ pct, color }) => (
  <div className="flex items-center gap-2" style={{ minWidth: "7rem" }}>
    <div className="flex-1 h-2 rounded bg-gray-200 dark:bg-gray-700 overflow-hidden">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
    <span className="text-xs text-gray-500 dark:text-gray-400 w-10 text-right">{pct.toFixed(0)}%</span>
  </div>
);

/**
 * Home dashboard tab: one day's sales, profit, inventory sold and inventory added.
 * Opens on today; the arrows / calendar move to other days.
 */
const PERIODS = {
  daily: {
    label: "Daily", noun: "Day", current: "Today", view: "date", format: "dd M yy",
    step: (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n),
  },
  weekly: {
    label: "Weekly", noun: "Week", current: "This Week", view: "date", format: "dd M yy",
    step: (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * n),
  },
  quarterly: {
    label: "Quarterly", noun: "Quarter", current: "This Quarter", view: "month", format: "M yy",
    step: (d, n) => new Date(d.getFullYear(), d.getMonth() + 3 * n, 1),
  },
  yearly: {
    label: "Yearly", noun: "Year", current: "This Year", view: "year", format: "yy",
    step: (d, n) => new Date(d.getFullYear() + n, d.getMonth(), 1),
  },
  overall: { label: "Overall", noun: "Period", current: "All Time", view: "date", format: "dd M yy", step: (d) => d },
};

const fmtLong = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function DailySummary({ period = "daily" }) {
  const cfg = PERIODS[period] || PERIODS.daily;
  const isOverall = period === "overall";
  const { getPeriodSummary, getStockValuation } = useReports();
  const { settings } = useSettings();
  const [date, setDate] = useState(startOfToday);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState("flow"); // "flow" | "sold" | "added" | "valuation"
  const [valuation, setValuation] = useState(null); // current stock valuation (daily tab only)

  useEffect(() => {
    if (period !== "daily") return;
    (async () => {
      try {
        setValuation(await getStockValuation());
      } catch (e) {
        console.error("Error loading stock valuation:", e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await getPeriodSummary(period, toYMD(date));
        if (!cancelled) setData(res);
      } catch (e) {
        console.error("Error loading summary:", e);
        if (!cancelled) setData(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, period]);

  const shift = (n) => setDate((d) => cfg.step(d, n));

  // the shown period is the current one when it reaches today (or for overall)
  const isCurrent = isOverall || (data?.endDate ? data.endDate >= toYMD(new Date()) : toYMD(date) === toYMD(new Date()));
  const rangeText = isOverall
    ? `Since the first record · until ${fmtLong(toYMD(new Date()))}`
    : data?.startDate && data?.endDate
    ? data.startDate === data.endDate
      ? fmtLong(data.startDate)
      : `${fmtLong(data.startDate)} – ${fmtLong(data.endDate)}`
    : date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const salesLabel = isOverall ? "Total Sales" : `Sale of the ${cfg.noun}`;
  const profitLabel = isOverall ? "Total Profit" : `Profit of the ${cfg.noun}`;
  const profit = data?.profit?.netProfit ?? 0;
  const sold = data?.inventorySold;
  const added = data?.inventoryAdded;
  const soldQty = (sold?.rows || []).reduce((a, r) => a + Number(r.quantity || 0), 0);
  const addedQty = (added?.rows || []).reduce((a, r) => a + Number(r.quantity || 0), 0);
  const soldMargin = sold?.totalRevenue ? ((sold.totalRevenue - sold.totalCost) / sold.totalRevenue) * 100 : 0;
  const addedMargin = added?.totalRetailValue ? ((added.totalRetailValue - added.totalCost) / added.totalRetailValue) * 100 : 0;

  const onDownloadPdf = () => {
    if (!data) return;
    const soldRows = sold?.rows || [];
    const addedRows = added?.rows || [];
    const model = {
      store: storeFromSettings(settings),
      title: `${cfg.label} Summary Report`,
      meta: [
        `Period: ${rangeText}`,
        `Generated: ${new Date().toLocaleString()}`,
      ],
      kpis: [
        { label: salesLabel, value: pkr(data.sales?.netSales) },
        { label: profitLabel, value: pkr(data.profit?.netProfit) },
        { label: "Inventory Sold", value: pkr(sold?.totalRevenue) },
        { label: "Inventory Added", value: pkr(added?.totalCost) },
        // stock position at a glance (second row, highlighted)
        ...(data.stockFlow
          ? [
              { label: "Opening stock (packs)", value: num(data.stockFlow.opening.packs), accent: true },
              { label: "Closing stock (end of period)", value: `${num(data.stockFlow.closing.packs)} packs`, accent: true },
              { label: "Closing stock value (at cost)", value: pkr(data.stockFlow.closing.cost), accent: true },
              { label: "Closing stock retail value", value: pkr(data.stockFlow.closing.retail), accent: true },
            ]
          : []),
      ],
      orientation: "landscape",
      tables: [
        {
          title: "Sales & Profit",
          columns: [{ header: "Item" }, { header: "Amount", align: "right" }],
          rows: [
            ["Number of sales", num(data.sales?.transactions)],
            ["Total sales", pkr(data.sales?.totalSales)],
            ["Refunds", pkr(data.sales?.refunds)],
            ["Net sales", pkr(data.sales?.netSales)],
            ["Gross profit", pkr(data.profit?.grossProfit)],
            ["Profit impact of refunds", pkr(data.profit?.refundsAdjustment)],
            ["Expenses", pkr(data.profit?.expenses)],
          ],
          foot: ["Net profit", pkr(data.profit?.netProfit)],
        },
        ...(data.stockFlow
          ? [
              {
                title: "Stock Flow (opening stock to closing stock)",
                columns: [
                  { header: "Step" },
                  { header: "Packs", align: "right" },
                  { header: "Amount at cost", align: "right" },
                  { header: "Retail value", align: "right" },
                  { header: "Packs after", align: "right" },
                  { header: "Value after (cost)", align: "right" },
                ],
                rows: (() => {
                  const f = data.stockFlow;
                  let r = f.opening.packs;
                  let rc = f.opening.cost;
                  const after = (sign, d) => {
                    r += sign * d.packs;
                    rc += sign * d.cost;
                    return [num(Math.round(r * 100) / 100), pkr(Math.round(rc * 100) / 100)];
                  };
                  return [
                    ["Opening stock (start of period)", num(f.opening.packs), pkr(f.opening.cost), pkr(f.opening.retail), num(f.opening.packs), pkr(f.opening.cost)],
                    ["+ Added (restock / purchase)", num(f.added.packs), pkr(f.added.cost), pkr(f.added.retail), ...after(1, f.added)],
                    ["+ Returned by customers", num(f.returns.packs), pkr(f.returns.cost), pkr(f.returns.retail), ...after(1, f.returns)],
                    ["- Sold to customers", num(f.sold.packs), pkr(f.sold.cost), pkr(f.sold.retail), ...after(-1, f.sold)],
                    ["- Adjusted / removed", num(f.otherOut.packs), pkr(f.otherOut.cost), pkr(f.otherOut.retail), ...after(-1, f.otherOut)],
                  ];
                })(),
                foot: ["= Closing stock (end of period)", num(data.stockFlow.closing.packs), pkr(data.stockFlow.closing.cost), pkr(data.stockFlow.closing.retail), num(data.stockFlow.closing.packs), pkr(data.stockFlow.closing.cost)],
              },
              ...((data.stockFlow.rows || []).length
                ? [
                    {
                      title: "Stock Movement by Product / Batch",
                      columns: [
                        { header: "Product" },
                        { header: "Batch" },
                        { header: "Cost / pack", align: "right" },
                        { header: "Opening", align: "right" },
                        { header: "+ Added", align: "right" },
                        { header: "+ Returned", align: "right" },
                        { header: "- Sold", align: "right" },
                        { header: "- Other", align: "right" },
                        { header: "Closing", align: "right" },
                        { header: "Closing value (cost)", align: "right" },
                      ],
                      rows: data.stockFlow.rows.map((r) => [
                        r.product,
                        r.batchNumber,
                        pkr(r.unitCost),
                        num(r.opening),
                        num(r.added),
                        num(r.returns),
                        num(r.sold),
                        num(r.otherOut),
                        num(r.closing),
                        pkr(r.closingCost),
                      ]),
                    },
                  ]
                : []),
            ]
          : []),
        ...(period === "daily" && valuation
          ? [
              {
                title: "Stock Valuation (current stock)",
                columns: [{ header: "Item" }, { header: "Value", align: "right" }],
                rows: [
                  ["Stock value (at cost)", pkr(valuation.totalCostValue)],
                  ["Retail value", pkr(valuation.totalRetailValue)],
                  ["Potential profit", pkr(valuation.potentialProfit)],
                  ["SKUs", num(valuation.skuCount ?? 0)],
                  ["Batches", num(valuation.batchCount ?? 0)],
                ],
              },
            ]
          : []),
        {
          title: "Inventory Sold",
          columns: [
            { header: "#", align: "center" },
            { header: "Product" },
            { header: "Batch" },
            { header: "Sold as" },
            { header: "Qty", align: "right" },
            { header: "Cost", align: "right" },
            { header: "Sale Amount", align: "right" },
            { header: "Profit", align: "right" },
            { header: "Share", align: "right" },
          ],
          rows: soldRows.map((r, i) => [
            i + 1,
            r.product,
            r.batchNumber,
            r.unit,
            num(r.quantity),
            pkr(r.cost),
            pkr(r.revenue),
            pkr(r.revenue - r.cost),
            `${sold?.totalRevenue ? ((r.revenue / sold.totalRevenue) * 100).toFixed(0) : 0}%`,
          ]),
          foot: ["", "Total", "", "", num(soldQty), pkr(sold?.totalCost), pkr(sold?.totalRevenue), pkr((sold?.totalRevenue || 0) - (sold?.totalCost || 0)), ""],
        },
        {
          title: "Inventory Added",
          columns: [
            { header: "#", align: "center" },
            { header: "Product" },
            { header: "Batch" },
            { header: "Supplier" },
            { header: "Packs", align: "right" },
            { header: "Unit Cost", align: "right" },
            { header: "Total Cost", align: "right" },
            { header: "Retail Value", align: "right" },
            { header: "Share", align: "right" },
          ],
          rows: addedRows.map((r, i) => [
            i + 1,
            r.product,
            r.batchNumber,
            r.distributor || "-",
            num(r.quantity),
            pkr(r.purchasePrice),
            pkr(r.cost),
            pkr(r.retailValue),
            `${added?.totalCost ? ((r.cost / added.totalCost) * 100).toFixed(0) : 0}%`,
          ]),
          foot: ["", "Total", "", "", num(addedQty), "", pkr(added?.totalCost), pkr(added?.totalRetailValue), ""],
        },
      ],
    };
    exportReportToPdf(model, `${period}-summary-${toYMD(isOverall ? new Date() : date)}.pdf`);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Date navigation */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-3 flex flex-wrap items-center gap-3">
        {!isOverall && (
          <div className="flex items-center gap-2">
            <Button icon="pi pi-chevron-left" rounded outlined size="small" aria-label={`Previous ${cfg.noun.toLowerCase()}`} tooltip={`Previous ${cfg.noun.toLowerCase()}`} tooltipOptions={{ position: "bottom" }} onClick={() => shift(-1)} />
            <Calendar
              value={date}
              onChange={(e) => e.value && setDate(e.value)}
              maxDate={new Date()}
              view={cfg.view}
              dateFormat={cfg.format}
              showIcon
              inputClassName="text-center font-semibold"
            />
            <Button icon="pi pi-chevron-right" rounded outlined size="small" aria-label={`Next ${cfg.noun.toLowerCase()}`} tooltip={`Next ${cfg.noun.toLowerCase()}`} tooltipOptions={{ position: "bottom" }} disabled={isCurrent} onClick={() => shift(1)} />
          </div>
        )}
        <div className="flex flex-col leading-tight">
          <span className="font-semibold text-gray-800 dark:text-gray-100">
            {isCurrent ? cfg.current : `${cfg.label} Summary`}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {rangeText}
            {loading && " · loading…"}
          </span>
        </div>
        <Button
          label="Download PDF"
          icon="pi pi-file-pdf"
          size="small"
          severity="danger"
          className="md:ml-auto"
          disabled={!data || loading}
          onClick={onDownloadPdf}
        />
        {!isCurrent && <Button label={`Back to ${cfg.current}`} icon="pi pi-calendar" size="small" text onClick={() => setDate(startOfToday())} />}
      </div>

      {/* KPI cards: the last two open the detail panel below */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          icon="pi-shopping-cart"
          tone="blue"
          label={salesLabel}
          value={currency(data?.sales?.netSales)}
          sub={`${data?.sales?.transactions ?? 0} sales · refunds ${currency(data?.sales?.refunds)}`}
        />
        <StatCard
          icon={profit < 0 ? "pi-arrow-down-right" : "pi-arrow-up-right"}
          tone={profit < 0 ? "red" : "green"}
          label={profitLabel}
          value={currency(profit)}
          valueClass={profit < 0 ? "!text-red-600" : "!text-green-600"}
          sub={`Gross ${currency(data?.profit?.grossProfit)} − expenses ${currency(data?.profit?.expenses)}`}
        />
        <StatCard
          icon="pi-box"
          tone="orange"
          label="Inventory Sold"
          value={currency(sold?.totalRevenue)}
          sub={`${sold?.items ?? 0} items · cost ${currency(sold?.totalCost)}`}
          active={view === "sold"}
          hint="Click to view items"
          onClick={() => setView("sold")}
        />
        <StatCard
          icon="pi-download"
          tone="purple"
          label="Inventory Added"
          value={currency(added?.totalCost)}
          sub={`${added?.items ?? 0} batches · retail ${currency(added?.totalRetailValue)}`}
          active={view === "added"}
          hint="Click to view items"
          onClick={() => setView("added")}
        />
      </div>

      {/* Section switcher: one clear section at a time instead of a long page */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          ["flow", "Stock Flow", "pi-arrows-v", "How stock moved"],
          ["sold", "Inventory Sold", "pi-box", `${sold?.items ?? 0} items`],
          ["added", "Inventory Added", "pi-download", `${added?.items ?? 0} batches`],
          ...(period === "daily" ? [["valuation", "Stock Valuation", "pi-wallet", "Worth now"]] : []),
        ].map(([key, label, icon, sub]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={`flex items-center gap-2 whitespace-nowrap rounded-lg border px-4 py-2 text-left transition ${
              view === key
                ? "border-blue-600 bg-blue-600 text-white shadow"
                : "border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:border-blue-500"
            }`}
          >
            <i className={`pi ${icon} text-lg`} />
            <span className="leading-tight">
              <span className="block font-semibold text-sm">{label}</span>
              <span className={`block text-xs ${view === key ? "text-blue-100" : "text-gray-500 dark:text-gray-400"}`}>{sub}</span>
            </span>
          </button>
        ))}
      </div>

      {/* Stock flow: how the stock moved during the period */}
      {view === "flow" && data?.stockFlow && (
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
            <h5 className="text-lg font-semibold">Stock Flow</h5>
            <span className="text-xs text-gray-500 dark:text-gray-400">Packs and value at cost price</span>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
            Started with <strong>{data.stockFlow.opening.packs}</strong> pack(s)
            {data.stockFlow.added.packs > 0 && <>, added <strong>{data.stockFlow.added.packs}</strong></>}
            {data.stockFlow.returns.packs > 0 && <>, got back <strong>{data.stockFlow.returns.packs}</strong> returned</>}
            {data.stockFlow.sold.packs > 0 && <>, sold <strong>{data.stockFlow.sold.packs}</strong></>}
            {data.stockFlow.otherOut.packs > 0 && <>, removed/adjusted <strong>{data.stockFlow.otherOut.packs}</strong></>}
            {" "}→ now <strong>{data.stockFlow.closing.packs}</strong> pack(s) worth <strong>{currency(data.stockFlow.closing.cost)}</strong>.
          </p>
          {/* Step-by-step ledger: what happened, how many packs, how much money, stock left after it */}
          {(() => {
            const f = data.stockFlow;
            const steps = [
              { key: "opening", sign: "", label: "Opening stock", note: "Stock you had at the start", d: f.opening, tone: "gray" },
              { key: "added", sign: "+", label: "Added", note: "Restocked or newly purchased", d: f.added, tone: "green" },
              ...(f.returns.packs > 0
                ? [{ key: "returns", sign: "+", label: "Returned by customers", note: "Sales returns put back on the shelf", d: f.returns, tone: "green" }]
                : []),
              { key: "sold", sign: "−", label: "Sold", note: "Sold to customers", d: f.sold, tone: "red" },
              ...(f.otherOut.packs > 0
                ? [{ key: "otherOut", sign: "−", label: "Adjusted / removed", note: "Reduced by a stock edit or a deleted batch", d: f.otherOut, tone: "amber" }]
                : []),
            ];
            const bar = { gray: "border-gray-400", red: "border-red-500", green: "border-green-500", amber: "border-amber-500", blue: "border-blue-600" };
            const text = { gray: "", red: "text-red-600", green: "text-green-600", amber: "text-amber-600", blue: "text-blue-700 dark:text-blue-300" };
            let running = f.opening.packs;
            let runningCost = f.opening.cost;
            const r2 = (v) => Math.round(v * 100) / 100;
            const rows = steps.map((st) => {
              if (st.key !== "opening") {
                const k = st.sign === "−" ? -1 : 1;
                running += k * st.d.packs;
                runningCost += k * st.d.cost; // removed stock is taken off the money figure too
              }
              return { ...st, after: r2(running), afterCost: r2(runningCost) };
            });
            rows.push({ key: "closing", sign: "=", label: "Closing stock", note: "What you have at the end", d: f.closing, tone: "blue", after: f.closing.packs, afterCost: f.closing.cost });
            return (
              <div className="mb-4 rounded-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
                <div className="hidden sm:grid grid-cols-12 gap-2 bg-gray-50 dark:bg-gray-900/40 px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                  <div className="col-span-4">Step</div>
                  <div className="col-span-2 text-right">Packs</div>
                  <div className="col-span-2 text-right">Amount (at cost)</div>
                  <div className="col-span-2 text-right">Packs after</div>
                  <div className="col-span-2 text-right">Value after</div>
                </div>
                {rows.map((r, i) => (
                  <div
                    key={r.key}
                    className={`grid grid-cols-12 gap-2 items-center px-3 py-3 border-l-4 ${bar[r.tone]} ${
                      i > 0 ? "border-t border-gray-100 dark:border-gray-700" : ""
                    } ${r.key === "closing" ? "bg-blue-50 dark:bg-blue-900/20" : ""}`}
                  >
                    <div className="col-span-12 sm:col-span-4 flex items-center gap-3">
                      <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center font-bold bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 ${text[r.tone]}`}>
                        {r.sign || "•"}
                      </span>
                      <span className="leading-tight">
                        <span className="block font-semibold text-gray-800 dark:text-gray-100">{r.label}</span>
                        <span className="block text-xs text-gray-500 dark:text-gray-400">{r.note}</span>
                      </span>
                    </div>
                    <div className={`col-span-3 sm:col-span-2 text-right font-semibold ${text[r.tone]}`}>
                      {r.sign === "+" || r.sign === "−" ? r.sign + " " : ""}
                      {r.d.packs}
                      <span className="block sm:hidden text-xs font-normal text-gray-500">packs</span>
                    </div>
                    <div className={`col-span-3 sm:col-span-2 text-right ${text[r.tone]}`}>
                      {r.sign === "+" || r.sign === "−" ? r.sign + " " : ""}
                      {currency(r.d.cost)}
                      <span className="block sm:hidden text-xs text-gray-500">at cost</span>
                    </div>
                    <div className="col-span-3 sm:col-span-2 text-right font-bold text-gray-800 dark:text-gray-100">
                      {r.after}
                      <span className="block sm:hidden text-xs font-normal text-gray-500">packs after</span>
                    </div>
                    <div className="col-span-3 sm:col-span-2 text-right font-bold text-gray-800 dark:text-gray-100">
                      {currency(r.afterCost)}
                      <span className="block sm:hidden text-xs font-normal text-gray-500">value after</span>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
          {(data.stockFlow.rows || []).length === 0 ? (
            <EmptyState icon="pi-arrows-v" text="No stock moved in this period" />
          ) : (
            <>
              <h6 className="font-semibold mb-2 text-gray-700 dark:text-gray-200">What happened to each product</h6>
              <DataTable value={data.stockFlow.rows} size="small" stripedRows paginator rows={8} rowsPerPageOptions={[8, 25, 50]}>
                <Column field="product" header="Product" sortable bodyClassName="font-medium" />
                <Column field="batchNumber" header="Batch" />
                <Column field="unitCost" header="Cost / pack" body={(r) => currency(r.unitCost)} />
                {[
                  ["opening", "Opening", "", ""],
                  ["added", "+ Added", "text-green-600", ""],
                  ["returns", "+ Returned", "text-green-600", ""],
                  ["sold", "− Sold", "text-red-600", ""],
                  ["otherOut", "− Other", "text-amber-600", ""],
                  ["closing", "Closing", "font-semibold", ""],
                ].map(([key, header, cls]) => (
                  <Column
                    key={key}
                    field={key}
                    header={header}
                    body={(r) =>
                      !r[key] ? (
                        <span className="text-gray-400">–</span>
                      ) : (
                        <div className={cls}>
                          <div>{r[key]}</div>
                          <div className="text-xs font-normal text-gray-500 dark:text-gray-400">{currency(r[key] * r.unitCost)}</div>
                        </div>
                      )
                    }
                  />
                ))}
              </DataTable>
            </>
          )}
        </div>
      )}

      {/* Stock valuation (daily tab only) - current stock, not tied to the selected day */}
      {period === "daily" && view === "valuation" && (
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg border border-gray-300 dark:border-gray-600 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
            <h5 className="text-lg font-semibold">Stock Valuation</h5>
            <span className="text-xs text-gray-500 dark:text-gray-400">Current stock on hand, as of now</span>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
            What all the stock on your shelves is worth right now: at what it cost you, at the price you sell it for, and the profit you would make by selling it all.
          </p>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Mini label="Stock value (at cost)" value={currency(valuation?.totalCostValue)} />
            <Mini label="Retail value" value={currency(valuation?.totalRetailValue)} />
            <Mini label="Potential profit" value={currency(valuation?.potentialProfit)} />
            <Mini label="SKUs" value={valuation?.skuCount ?? 0} />
            <Mini label="Batches" value={valuation?.batchCount ?? 0} />
          </div>
        </div>
      )}

      {/* Detail panel */}
      {(view === "sold" || view === "added") && (
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h5 className="text-lg font-semibold">
            {view === "sold" ? "Inventory Sold — what left the shelf" : "Inventory Added — new stock received"}
          </h5>
          <div className="inline-flex rounded-md overflow-hidden border border-gray-300 dark:border-gray-600">
            {[
              ["sold", "Sold", "pi-box"],
              ["added", "Added", "pi-download"],
            ].map(([key, label, icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`px-3 py-1.5 text-sm flex items-center gap-2 ${
                  view === key ? "bg-blue-600 text-white" : "bg-transparent text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                }`}
              >
                <i className={`pi ${icon}`} /> {label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
          {view === "sold"
            ? "Everything sold in this period: what it cost you, what you earned and how much profit each item made."
            : "New stock batches received in this period and what they cost you."}
        </p>

        {view === "sold" ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
              <Mini label="Items sold" value={sold?.items ?? 0} />
              <Mini label="Quantity" value={soldQty} />
              <Mini label="Sales amount" value={currency(sold?.totalRevenue)} />
              <Mini label="Profit margin" value={`${soldMargin.toFixed(1)}%`} />
            </div>
            {(sold?.rows || []).length === 0 && !loading ? (
              <EmptyState icon="pi-inbox" text="Nothing was sold in this period" />
            ) : (
            <DataTable
                value={sold?.rows || []}
                size="small"
                stripedRows
                paginator
                rows={10}
                rowsPerPageOptions={[10, 25, 50]}
                loading={loading}
                emptyMessage="Nothing was sold in this period"
                sortField="revenue"
                sortOrder={-1}
              >
                <Column header="#" body={(_, o) => o.rowIndex + 1} style={{ width: "3rem" }} />
                <Column field="product" header="Product" sortable bodyClassName="font-medium" />
                <Column field="batchNumber" header="Batch" />
                <Column field="unit" header="Sold as" body={(r) => <Tag value={r.unit} severity={r.unit === "Pack" ? "info" : "warning"} />} />
                <Column field="quantity" header="Qty" sortable />
                <Column field="cost" header="Cost" sortable body={(r) => currency(r.cost)} />
                <Column field="revenue" header="Sale Amount" sortable bodyClassName="font-semibold" body={(r) => currency(r.revenue)} />
                <Column
                  header="Profit"
                  body={(r) => {
                    const p = r.revenue - r.cost;
                    return <span className={p < 0 ? "text-red-600" : p > 0 ? "text-green-600" : ""}>{currency(p)}</span>;
                  }}
                />
                <Column
                  header="Share of sales"
                  body={(r) => <ShareBar pct={sold?.totalRevenue ? (r.revenue / sold.totalRevenue) * 100 : 0} color="bg-orange-500" />}
                />
              </DataTable>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
              <Mini label="Batches added" value={added?.items ?? 0} />
              <Mini label="Packs received" value={addedQty} />
              <Mini label="Total cost" value={currency(added?.totalCost)} />
              <Mini label="Expected margin" value={`${addedMargin.toFixed(1)}%`} />
            </div>
            {(added?.rows || []).length === 0 && !loading ? (
              <EmptyState icon="pi-inbox" text="No stock was added in this period" />
            ) : (
            <DataTable
                value={added?.rows || []}
                size="small"
                stripedRows
                paginator
                rows={10}
                rowsPerPageOptions={[10, 25, 50]}
                loading={loading}
                emptyMessage="No stock was added in this period"
                sortField="cost"
                sortOrder={-1}
              >
                <Column header="#" body={(_, o) => o.rowIndex + 1} style={{ width: "3rem" }} />
                <Column field="product" header="Product" sortable bodyClassName="font-medium" />
                <Column field="batchNumber" header="Batch" />
                <Column field="distributor" header="Supplier" body={(r) => r.distributor || "—"} />
                <Column field="quantity" header="Packs" sortable />
                <Column field="purchasePrice" header="Unit Cost" body={(r) => currency(r.purchasePrice)} />
                <Column field="cost" header="Total Cost" sortable bodyClassName="font-semibold" body={(r) => currency(r.cost)} />
                <Column field="retailValue" header="Retail Value" body={(r) => currency(r.retailValue)} />
                <Column
                  header="Share of purchase"
                  body={(r) => <ShareBar pct={added?.totalCost ? (r.cost / added.totalCost) * 100 : 0} color="bg-purple-500" />}
                />
              </DataTable>
            )}
          </>
        )}
      </div>
      )}
    </div>
  );
}
