import { useEffect, useMemo, useState, useContext } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";

import { useStock } from "@/features/stock/hooks/useStock";
import { useDebounce } from "@/hooks/useDebounce";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

/**
 * Phase 3 — Expiry dashboard.
 * Surfaces expired + near-expiry stock in three buckets (expired / <=30d / <=90d),
 * each item with days-to-expiry and estimated write-off value (qty x purchase price).
 */
const BUCKETS = [
  { key: "all", label: "All" },
  { key: "expired", label: "Expired" },
  { key: "within30", label: "≤ 30 days" },
  { key: "within90", label: "31–90 days" },
];

const money = (n) =>
  (Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const ExpiryReport = () => {
  const { getExpiryReport, isLoading } = useStock();
  const { showGlobalToast } = useContext(GlobalToastContext);

  const [report, setReport] = useState(null);
  const [activeBucket, setActiveBucket] = useState("all");
  const [filterValue, setFilterValue] = useState("");
  const debouncedFilter = useDebounce(filterValue, 500);

  const load = async (filter = "") => {
    try {
      const response = await getExpiryReport(filter);
      setReport(response);
    } catch (error) {
      console.error(error);
      setReport(null);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load expiry report",
        life: 3000,
      });
    }
  };

  useEffect(() => {
    load(debouncedFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedFilter]);

  const b = report?.buckets;

  // Flatten buckets into one list, tagging each item with its bucket.
  const rows = useMemo(() => {
    if (!b) return [];
    const tag = (items, bucket) => (items || []).map((it) => ({ ...it, bucket }));
    const all = [
      ...tag(b.expired?.items, "expired"),
      ...tag(b.within30?.items, "within30"),
      ...tag(b.within90?.items, "within90"),
    ];
    const filtered = activeBucket === "all" ? all : all.filter((r) => r.bucket === activeBucket);
    return filtered.sort((a, c) => (a.daysToExpiry ?? 0) - (c.daysToExpiry ?? 0));
  }, [b, activeBucket]);

  const kpi = (bucket, title, tone) => {
    const data = b?.[bucket];
    return (
      <div className={`flex-1 min-w-[12rem] p-4 rounded border ${tone}`}>
        <div className="text-sm font-medium opacity-80">{title}</div>
        <div className="text-3xl font-bold mt-1">{data?.count ?? 0}</div>
        <div className="text-sm mt-1">Write-off ≈ Rs {money(data?.writeOffValue)}</div>
      </div>
    );
  };

  const expiryBody = (row) => {
    const d = row.daysToExpiry;
    const date = (row.expiryDate || "").split("T")[0] || "—";
    let severity = "info";
    let text = `${d} days left`;
    if (d < 0) {
      severity = "danger";
      text = `Expired ${Math.abs(d)}d ago`;
    } else if (d <= 30) {
      severity = "warning";
    }
    return (
      <div className="flex flex-col gap-1">
        <span>{date}</span>
        <Tag severity={severity} value={text} />
      </div>
    );
  };

  return (
    <div className="card p-3">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-3">
        <span className="text-xl font-semibold">Expiry Report</span>
        <div className="flex gap-2">
          <IconField iconPosition="left">
            <InputIcon className="pi pi-search" />
            <InputText
              value={filterValue}
              onChange={(e) => setFilterValue(e.target.value)}
              placeholder="Search product / batch / distributor..."
            />
          </IconField>
          <Button
            icon="pi pi-refresh"
            label="Refresh"
            size="small"
            onClick={() => load(debouncedFilter)}
            loading={isLoading}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        {kpi("expired", "Expired (in stock)", "bg-red-50 border-red-200 text-red-800")}
        {kpi("within30", "Expiring ≤ 30 days", "bg-orange-50 border-orange-200 text-orange-800")}
        {kpi("within90", "Expiring 31–90 days", "bg-blue-50 border-blue-200 text-blue-800")}
      </div>

      <div className="flex gap-2 mb-3">
        {BUCKETS.map((bk) => (
          <Button
            key={bk.key}
            label={bk.label}
            size="small"
            outlined={activeBucket !== bk.key}
            severity={bk.key === "expired" ? "danger" : "secondary"}
            onClick={() => setActiveBucket(bk.key)}
          />
        ))}
      </div>

      <DataTable
        value={rows}
        loading={isLoading}
        showGridlines
        paginator
        rows={10}
        rowsPerPageOptions={[10, 25, 50]}
        emptyMessage="No expired or near-expiry stock in the next 90 days."
      >
        <Column body={(_, o) => o.rowIndex + 1} header="S. No" />
        <Column field="product.name" header="Product" />
        <Column field="product.formula" header="Generic" />
        <Column field="batchNumber" header="Batch" />
        <Column header="Expiry" body={expiryBody} />
        <Column field="totalStock" header="Qty" />
        <Column field="product.shelfNumber" header="Rack/Shelf" />
        <Column header="Write-off (Rs)" body={(row) => money(row.writeOffValue)} />
      </DataTable>
    </div>
  );
};
