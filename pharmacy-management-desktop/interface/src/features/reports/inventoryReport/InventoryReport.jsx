import { useEffect, useState, useContext, useCallback } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";

import { useStock } from "@/features/stock/hooks/useStock";
import { useTransaction } from "@/features/transaction/hooks/useTransaction";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useSettings } from "@/hooks/useSettings";
import {
  exportReportToPdf,
  printReport,
  storeFromSettings,
  pkr,
  num,
} from "@/utils/reportExport";

/**
 * Phase 7 — Inventory report: stock valuation + fast/slow movers.
 * (Expiry write-off lives in the Expiry Report — see Reports → Expiry Report.)
 */
const money = (n) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(Number(n) || 0);

const isoDaysAgo = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split("T")[0];
};
const isoToday = () => new Date().toISOString().split("T")[0];

const Kpi = ({ title, value, tone = "" }) => (
  <div className={`flex-1 min-w-[11rem] p-4 rounded border ${tone}`}>
    <div className="text-sm font-medium opacity-80">{title}</div>
    <div className="text-2xl font-bold mt-1">{value}</div>
  </div>
);

export const InventoryReport = () => {
  const { getValuation } = useStock();
  const { getMovers, isLoading } = useTransaction();
  const { showGlobalToast } = useContext(GlobalToastContext);
  const { settings } = useSettings();

  const [valuation, setValuation] = useState(null);
  const [movers, setMovers] = useState(null);
  const [startDate, setStartDate] = useState(isoDaysAgo(30));
  const [endDate, setEndDate] = useState(isoToday());

  const loadValuation = useCallback(async () => {
    try {
      setValuation(await getValuation());
    } catch (e) {
      console.error(e);
      showGlobalToast({ severity: "error", summary: "Error", detail: "Failed to load valuation", life: 3000 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadMovers = useCallback(async () => {
    try {
      setMovers(await getMovers(startDate, endDate));
    } catch (e) {
      console.error(e);
      showGlobalToast({ severity: "error", summary: "Error", detail: "Failed to load movers", life: 3000 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);

  useEffect(() => {
    loadValuation();
    loadMovers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rank movers: top 5 = fast, bottom 5 = slow.
  const moverRows = (movers?.movers || []).map((m, i, arr) => {
    let rank = "";
    if (arr.length > 4) {
      if (i < 5) rank = "fast";
      else if (i >= arr.length - 5) rank = "slow";
    }
    return { ...m, rank };
  });

  const rankBody = (row) => {
    if (row.rank === "fast") return <Tag severity="success" value="FAST" />;
    if (row.rank === "slow") return <Tag severity="secondary" value="SLOW" />;
    return null;
  };

  const hasData = !!(valuation || movers);

  const buildReportModel = () => {
    const cat = valuation?.byCategory || [];
    return {
      store: storeFromSettings(settings),
      title: "Inventory Report",
      meta: [
        `Movers window: ${startDate} to ${endDate}`,
        `Generated: ${new Date().toLocaleString()}`,
      ],
      kpis: [
        { label: "Stock value (at cost)", value: pkr(valuation?.totalCostValue) },
        { label: "Retail value", value: pkr(valuation?.totalRetailValue) },
        { label: "Potential profit", value: pkr(valuation?.potentialProfit) },
        { label: "SKUs", value: num(valuation?.skuCount ?? 0) },
        { label: "Batches", value: num(valuation?.batchCount ?? 0) },
      ],
      tables: [
        {
          title: "Stock Valuation by Category",
          columns: [
            { header: "Category", align: "left" },
            { header: "Qty (packs)", align: "right" },
            { header: "Batches", align: "right" },
            { header: "Value (cost)", align: "right" },
            { header: "Value (retail)", align: "right" },
          ],
          rows: cat.map((r) => [
            r.category ?? "—",
            num(r.qty),
            num(r.batches),
            pkr(r.costValue),
            pkr(r.retailValue),
          ]),
          foot: [
            "Total",
            num(cat.reduce((s, r) => s + (Number(r.qty) || 0), 0)),
            num(cat.reduce((s, r) => s + (Number(r.batches) || 0), 0)),
            pkr(valuation?.totalCostValue),
            pkr(valuation?.totalRetailValue),
          ],
        },
        {
          title: `Fast / Slow Movers (${movers?.transactionCount ?? 0} paid sales)`,
          columns: [
            { header: "#", align: "right" },
            { header: "Product", align: "left" },
            { header: "Units sold", align: "right" },
            { header: "Revenue", align: "right" },
            { header: "Sale lines", align: "right" },
            { header: "Rank", align: "left" },
          ],
          rows: moverRows.map((r, i) => [
            i + 1,
            r.product ?? "—",
            num(r.qtySold),
            pkr(r.revenue),
            num(r.lines),
            r.rank ? r.rank.toUpperCase() : "",
          ]),
        },
      ],
    };
  };

  const onExportPdf = () => {
    if (!hasData) return;
    exportReportToPdf(buildReportModel(), `inventory-report-${isoToday()}.pdf`);
  };

  const onPrint = () => {
    if (!hasData) return;
    printReport(buildReportModel());
  };

  return (
    <div className="card p-3">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xl font-semibold">Inventory Report</span>
        <div className="flex gap-2">
          <Button
            label="Print"
            icon="pi pi-print"
            size="small"
            outlined
            onClick={onPrint}
            disabled={!hasData}
          />
          <Button
            label="Export PDF"
            icon="pi pi-file-pdf"
            severity="danger"
            size="small"
            outlined
            onClick={onExportPdf}
            disabled={!hasData}
          />
        </div>
      </div>

      {/* ---- Stock valuation ---- */}
      <h3 className="text-lg font-semibold mb-2">Stock Valuation</h3>
      <div className="flex flex-wrap gap-3 mb-3">
        <Kpi title="Stock value (at cost)" value={money(valuation?.totalCostValue)} tone="bg-blue-50 border-blue-200 text-blue-800" />
        <Kpi title="Retail value" value={money(valuation?.totalRetailValue)} tone="bg-green-50 border-green-200 text-green-800" />
        <Kpi title="Potential profit" value={money(valuation?.potentialProfit)} tone="bg-emerald-50 border-emerald-200 text-emerald-800" />
        <Kpi title="SKUs" value={valuation?.skuCount ?? 0} tone="bg-gray-50 border-gray-200 text-gray-800" />
        <Kpi title="Batches" value={valuation?.batchCount ?? 0} tone="bg-gray-50 border-gray-200 text-gray-800" />
      </div>

      <DataTable
        value={valuation?.byCategory || []}
        showGridlines
        className="mb-6"
        emptyMessage="No stock on hand."
      >
        <Column field="category" header="Category" />
        <Column header="Qty (packs)" body={(r) => r.qty} />
        <Column header="Batches" body={(r) => r.batches} />
        <Column header="Value (cost)" body={(r) => money(r.costValue)} />
        <Column header="Value (retail)" body={(r) => money(r.retailValue)} />
      </DataTable>

      {/* ---- Fast / slow movers ---- */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-2">
        <h3 className="text-lg font-semibold m-0">Fast / Slow Movers</h3>
        <div className="flex items-end gap-2">
          <div>
            <label className="block text-sm mb-1">From</label>
            <input type="date" className="p-2 border rounded" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm mb-1">To</label>
            <input type="date" className="p-2 border rounded" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <Button label="Apply" icon="pi pi-search" size="small" loading={isLoading} onClick={loadMovers} />
        </div>
      </div>
      <p className="text-sm text-gray-500 mb-2">
        Units sold (normalized to loose units) across {movers?.transactionCount ?? 0} paid sales in range.
      </p>

      <DataTable
        value={moverRows}
        loading={isLoading}
        showGridlines
        paginator={moverRows.length > 10}
        rows={10}
        emptyMessage="No sales in the selected range."
      >
        <Column body={(_, o) => o.rowIndex + 1} header="#" />
        <Column field="product" header="Product" />
        <Column header="Units sold" body={(r) => r.qtySold} sortable sortField="qtySold" />
        <Column header="Revenue" body={(r) => money(r.revenue)} />
        <Column header="Sale lines" body={(r) => r.lines} />
        <Column header="Rank" body={rankBody} />
      </DataTable>
    </div>
  );
};
