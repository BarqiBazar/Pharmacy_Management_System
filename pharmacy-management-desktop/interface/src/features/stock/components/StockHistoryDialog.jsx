import { useState, useEffect, useContext, useMemo } from "react";
import { Dialog } from "primereact/dialog";
import { Tag } from "primereact/tag";
import { ProgressSpinner } from "primereact/progressspinner";

import { useStockHistory } from "../hooks/useStock";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

/**
 * Stock history for ONE stock batch, split into two simple sides:
 *   IN STOCK  (left)  - stock purchase / added, sales return, adjustment +
 *   OUT STOCK (right) - sale, purchase return, adjustment -
 * Price / expiry / batch / status edits do not move stock, so they sit in a small
 * "Other updates" list underneath.
 */

const num = (v) => Number(v) || 0;
const round2 = (v) => Math.round(v * 100) / 100;

const fmtDateTime = (d) =>
  new Date(d).toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true,
  });

const OTHER_LABELS = {
  PRICE_UPDATE: "Price updated",
  EXPIRY_UPDATE: "Expiry updated",
  BATCH_UPDATE: "Batch updated",
  STATUS_CHANGE: "Status changed",
  UPDATE: "Details updated",
};

/** Turn a raw history record into { side, label, qty, ... } */
const classify = (item) => {
  const action = item.action;
  const after = item.stock_snapshot;
  const before = item.previous_snapshot;
  const ch = item.changes || {};

  // movement in packs (fractional when loose pieces were involved)
  let delta = null;
  if (after && before && after.totalStock !== undefined && before.totalStock !== undefined) {
    delta = round2(num(after.totalStock) - num(before.totalStock));
  } else if (action === "CREATE" && after) {
    delta = round2(num(after.totalStock));
  } else if (action === "DELETE" && after) {
    delta = -round2(num(after.totalStock)); // deleting a batch removes what was left in it
  }

  let side = null;
  let label = OTHER_LABELS[action] || action;
  switch (action) {
    case "CREATE":
      side = "in";
      label = Number(ch.presale_deducted) > 0 ? "Restock" : "Stock purchase";
      break;
    case "BULK_STOCK":
      side = delta !== null && delta < 0 ? "out" : "in";
      label = side === "in" ? (Number(ch.presale_deducted) > 0 ? "Restock" : "Stock added") : "Stock removed";
      break;
    case "REFUND_IN":
      side = "in";
      label = "Sales return";
      break;
    case "SALE":
      side = "out";
      label = after && Number(after.totalStock) < 0 ? (before && Number(before.totalStock) > 0 ? "Sale + pre-selling" : "Pre-selling (sold without stock)") : "Sale";
      break;
    case "DELETE":
      side = "out";
      label = "Stock deleted";
      break;
    case "PURCHASE_RETURN":
      side = "out";
      label = "Purchase return";
      break;
    case "STOCK_ADJUSTMENT":
      if (delta !== null && delta !== 0) {
        side = delta > 0 ? "in" : "out";
        label = ch.settled_by_stock_id
          ? "Pre-selling settled by restock"
          : Number(ch.presale_deducted) > 0
          ? "Restock"
          : delta > 0
          ? "Adjustment +"
          : "Adjustment −";
      }
      break;
    default:
      break;
  }

  // readable quantity
  let qty = null;
  if (action === "SALE" && ch.soldUnits !== undefined) {
    // soldUnits is in packs; for loose sales the piece count is in soldPacking
    qty =
      ch.unitType === "subUnit"
        ? `${num(ch.soldPacking ?? ch.soldUnits)} loose`
        : `${num(ch.soldUnits)} pack(s)`;
  } else if (action === "REFUND_IN") {
    const parts = [];
    if (num(ch.refundQty) > 0) parts.push(`${num(ch.refundQty)} pack(s)`);
    if (num(ch.refundSubUnits) > 0) parts.push(`${num(ch.refundSubUnits)} loose`);
    if (parts.length) qty = parts.join(" + ");
  }
  if (!qty && delta !== null && delta !== 0) qty = `${Math.abs(delta)} pack(s)`;

  return {
    id: item._id,
    side,
    label,
    qty,
    delta,
    balance: after?.totalStock !== undefined ? round2(num(after.totalStock)) : null,
    user: item.performedBy?.username || "Unknown",
    when: item.createdAt || item.timestamp,
    reason: item.reason,
    ref: ch.orderNumber ? `Order ${ch.orderNumber}` : null,
  };
};

const Entry = ({ e, tone }) => (
  <div className="rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 p-3">
    <div className="flex items-start justify-between gap-2">
      <span className="font-semibold text-gray-800 dark:text-gray-100">{e.label}</span>
      {e.qty && (
        <span className={`font-bold whitespace-nowrap ${tone === "in" ? "text-green-600" : "text-red-600"}`}>
          {tone === "in" ? "+" : "−"} {e.qty}
        </span>
      )}
    </div>
    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
      {fmtDateTime(e.when)} · {e.user}
      {e.ref ? ` · ${e.ref}` : ""}
    </div>
    {e.reason && <div className="text-sm text-gray-600 dark:text-gray-300 mt-1">{e.reason}</div>}
    {e.balance !== null && (
      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
        Stock after: <strong>{e.balance}</strong> pack(s)
      </div>
    )}
  </div>
);

const Side = ({ title, icon, tone, entries, total }) => {
  const head =
    tone === "in"
      ? "bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800"
      : "bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800";
  return (
    <div className="flex flex-col min-w-0">
      <div className={`flex items-center justify-between rounded-md border px-3 py-2 mb-3 ${head}`}>
        <span className="font-bold flex items-center gap-2">
          <i className={`pi ${icon}`} /> {title}
        </span>
        <span className="text-sm font-semibold">
          {entries.length} {entries.length === 1 ? "entry" : "entries"} · {total} pack(s)
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {entries.length === 0 ? (
          <div className="rounded-md border border-dashed border-gray-300 dark:border-gray-600 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
            Nothing here yet
          </div>
        ) : (
          entries.map((e) => <Entry key={e.id} e={e} tone={tone} />)
        )}
      </div>
    </div>
  );
};

export const StockHistoryDialog = ({ visible, onHide, stockId, stockData }) => {
  const { showGlobalToast } = useContext(GlobalToastContext);
  const { getHistoryByStockId } = useStockHistory();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !stockId) return;
    (async () => {
      try {
        setLoading(true);
        const response = await getHistoryByStockId(stockId, 0, 500);
        setHistory(response?.history || []);
      } catch (error) {
        console.error("Error loading stock history:", error);
        showGlobalToast({ severity: "error", summary: "Error", detail: "Failed to load stock history", life: 3000 });
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, stockId]);

  const { ins, outs, others, totalIn, totalOut } = useMemo(() => {
    const rows = history
      .map(classify)
      .sort((a, b) => new Date(b.when) - new Date(a.when));
    const ins = rows.filter((r) => r.side === "in");
    const outs = rows.filter((r) => r.side === "out");
    const others = rows.filter((r) => !r.side);
    const sum = (list) => round2(list.reduce((a, r) => a + Math.abs(num(r.delta)), 0));
    return { ins, outs, others, totalIn: sum(ins), totalOut: sum(outs) };
  }, [history]);

  const header = (
    <div className="flex flex-wrap items-center gap-2">
      <i className="pi pi-history text-xl" />
      <span>Stock History</span>
      {stockData?.product?.name && <Tag value={stockData.product.name} severity="info" />}
      {stockData?.batchNumber && <Tag value={`Batch ${stockData.batchNumber}`} severity="secondary" />}
    </div>
  );

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
      header={header}
      style={{ width: "60rem", maxWidth: "95vw" }}
      modal
      draggable={false}
      dismissableMask
    >
      {loading ? (
        <div className="flex items-center justify-center p-6">
          <ProgressSpinner style={{ width: "50px", height: "50px" }} />
        </div>
      ) : history.length === 0 ? (
        <div className="text-center p-6 text-gray-500 dark:text-gray-400">
          <i className="pi pi-info-circle text-4xl" />
          <p className="mt-2">No history available for this stock item</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-md bg-green-50 dark:bg-green-900/30 px-3 py-2">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total in</p>
              <p className="font-bold text-green-700 dark:text-green-300">{totalIn} pack(s)</p>
            </div>
            <div className="rounded-md bg-red-50 dark:bg-red-900/30 px-3 py-2">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total out</p>
              <p className="font-bold text-red-700 dark:text-red-300">{totalOut} pack(s)</p>
            </div>
            <div className="rounded-md bg-blue-50 dark:bg-blue-900/30 px-3 py-2">
              <p className="text-xs text-gray-500 dark:text-gray-400">In stock now</p>
              <p className="font-bold text-blue-700 dark:text-blue-300">
                {stockData?.totalStock !== undefined ? round2(num(stockData.totalStock)) : round2(totalIn - totalOut)} pack(s)
              </p>
            </div>
          </div>

          {/* two sides */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Side title="IN STOCK" icon="pi-arrow-down-left" tone="in" entries={ins} total={totalIn} />
            <Side title="OUT STOCK" icon="pi-arrow-up-right" tone="out" entries={outs} total={totalOut} />
          </div>

          {/* edits that do not move stock */}
          {others.length > 0 && (
            <details className="rounded-md border border-gray-200 dark:border-gray-600 px-3 py-2">
              <summary className="cursor-pointer font-semibold text-gray-700 dark:text-gray-200">
                Other updates ({others.length}) <span className="font-normal text-xs text-gray-500">- price, expiry, batch, status</span>
              </summary>
              <ul className="mt-2 flex flex-col gap-1 text-sm text-gray-600 dark:text-gray-300">
                {others.map((o) => (
                  <li key={o.id}>
                    <strong>{o.label}</strong> · {fmtDateTime(o.when)} · {o.user}
                    {o.reason ? ` · ${o.reason}` : ""}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </Dialog>
  );
};
