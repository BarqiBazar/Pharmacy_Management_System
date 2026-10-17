import { useState, useEffect, useContext, useMemo } from "react";
import { Dialog } from "primereact/dialog";
import { Tag } from "primereact/tag";
import { ProgressSpinner } from "primereact/progressspinner";

import { useStockHistory } from "../hooks/useStock";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

/**
 * Stock history for ONE stock batch.
 *  - "In / Out" view: IN STOCK (left) and OUT STOCK (right), newest first.
 *  - "Timeline" view: everything in order (oldest first) with the stock left after each step.
 * Sale lines of the same order are merged ("1 pack + 5 loose"), boilerplate reasons are hidden
 * and every entry shows how the stock moved (before -> after).
 * Price / expiry / batch / status edits do not move stock, so they sit in "Other updates".
 */

const num = (v) => Number(v) || 0;
const round2 = (v) => Math.round(v * 100) / 100;
const packsText = (v) => `${round2(v)} pack${Math.abs(round2(v)) === 1 ? "" : "s"}`;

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

// reasons the system writes by itself - not worth showing
const BOILERPLATE = [/^Sale transaction deduction$/i, /^Initial stock creation/i, /^Customer refund$/i, /^Stock (increased|decreased) by/i];

/** Turn a raw history record into one display entry. */
const classify = (item) => {
  const action = item.action;
  const after = item.stock_snapshot;
  const before = item.previous_snapshot;
  const ch = item.changes || {};

  const afterQty = after?.totalStock !== undefined ? round2(num(after.totalStock)) : null;
  let beforeQty = before?.totalStock !== undefined ? round2(num(before.totalStock)) : null;
  if (beforeQty === null && action === "CREATE") beforeQty = 0;

  let delta = null;
  if (afterQty !== null && beforeQty !== null) delta = round2(afterQty - beforeQty);
  else if (action === "DELETE" && afterQty !== null) {
    delta = -afterQty; // deleting a batch removes what was left in it
    beforeQty = afterQty;
  }

  let side = null;
  let label = OTHER_LABELS[action] || action;
  const restock = num(ch.presale_deducted) > 0;
  switch (action) {
    case "CREATE":
      side = "in";
      label = restock ? "Restock" : "Stock purchase";
      break;
    case "BULK_STOCK":
      side = delta !== null && delta < 0 ? "out" : "in";
      label = side === "in" ? (restock ? "Restock" : "Stock added") : "Stock removed";
      break;
    case "REFUND_IN":
      side = "in";
      label = "Sales return";
      break;
    case "SALE":
      side = "out";
      label = "Sale";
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
        label = ch.settled_by_stock_id ? "Pre-selling settled by restock" : restock ? "Restock" : delta > 0 ? "Adjustment +" : "Adjustment −";
      }
      break;
    default:
      break;
  }

  // quantity as the person at the counter thinks of it
  let packs = 0;
  let loose = 0;
  if (action === "SALE" && ch.soldUnits !== undefined) {
    if (ch.unitType === "subUnit") loose = num(ch.soldPacking ?? ch.soldUnits);
    else packs = num(ch.soldUnits);
  } else if (action === "REFUND_IN") {
    packs = num(ch.refundQty);
    loose = num(ch.refundSubUnits);
  }

  // plain-language note instead of the system's boilerplate
  let note = item.reason && !BOILERPLATE.some((re) => re.test(item.reason)) ? item.reason : "";
  if (restock && action !== "STOCK_ADJUSTMENT") note = `${round2(num(ch.presale_deducted))} pre-sold pack(s) were deducted from this restock`;
  if (restock && action === "STOCK_ADJUSTMENT") note = `${round2(num(ch.presale_deducted))} pre-sold pack(s) deducted`;
  if (ch.settled_by_stock_id) note = "Packs sold while out of stock were covered by a restock";

  return {
    id: item._id,
    action,
    side,
    label,
    packs,
    loose,
    delta,
    before: beforeQty,
    balance: afterQty,
    user: item.performedBy?.username || "Unknown",
    when: item.createdAt || item.timestamp,
    note,
    ref: ch.orderNumber ? `Order ${ch.orderNumber}` : null,
    orderKey: action === "SALE" && ch.orderNumber ? ch.orderNumber : null,
  };
};

/** Merge the lines of one sale order (pack line + loose line) into a single entry. Input: oldest first. */
const mergeSales = (rows) => {
  const out = [];
  for (const r of rows) {
    const prev = out[out.length - 1];
    if (r.orderKey && prev && prev.orderKey === r.orderKey) {
      prev.packs += r.packs;
      prev.loose += r.loose;
      prev.delta = round2(num(prev.delta) + num(r.delta));
      prev.balance = r.balance;
      continue;
    }
    out.push({ ...r });
  }
  // final sale label: tell apart normal sales from sales that went below zero (pre-selling)
  for (const e of out) {
    if (e.action === "SALE") {
      e.label =
        e.balance !== null && e.balance < 0
          ? e.before !== null && e.before > 0
            ? "Sale + pre-selling"
            : "Pre-selling (sold without stock)"
          : "Sale";
      if (e.balance !== null && e.balance < 0) e.note = "Sold without enough stock - will be deducted from the next restock";
    }
  }
  return out;
};

const qtyText = (e) => {
  const parts = [];
  if (e.packs > 0) parts.push(`${round2(e.packs)} pack${round2(e.packs) === 1 ? "" : "s"}`);
  if (e.loose > 0) parts.push(`${round2(e.loose)} loose`);
  if (parts.length) return parts.join(" + ");
  return e.delta ? packsText(Math.abs(e.delta)) : "";
};

const balanceText = (v) => (v === null ? "-" : v < 0 ? `${v} (pre-sold)` : `${v}`);

const Entry = ({ e, tone }) => (
  <div className="rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 p-3">
    <div className="flex items-start justify-between gap-2">
      <span className="font-semibold text-gray-800 dark:text-gray-100">{e.label}</span>
      <span className={`font-bold whitespace-nowrap ${tone === "in" ? "text-green-600" : "text-red-600"}`}>
        {tone === "in" ? "+" : "−"} {qtyText(e)}
      </span>
    </div>
    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
      {fmtDateTime(e.when)} · {e.user}
      {e.ref ? ` · ${e.ref}` : ""}
    </div>
    {e.note && <div className="text-sm text-gray-600 dark:text-gray-300 mt-1">{e.note}</div>}
    {e.balance !== null && (
      <div className="mt-2 inline-flex items-center gap-2 rounded bg-gray-100 dark:bg-gray-700 px-2 py-1 text-xs text-gray-700 dark:text-gray-200">
        Stock: <strong>{e.before !== null ? e.before : "?"}</strong> → <strong className={e.balance < 0 ? "text-red-600" : ""}>{balanceText(e.balance)}</strong>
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
          {entries.length} {entries.length === 1 ? "entry" : "entries"} · {packsText(total)}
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

const Timeline = ({ rows }) => (
  <div className="rounded-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
    <div className="hidden sm:grid grid-cols-12 gap-2 bg-gray-50 dark:bg-gray-900/40 px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
      <div className="col-span-3">When</div>
      <div className="col-span-4">What happened</div>
      <div className="col-span-2 text-right">Change</div>
      <div className="col-span-3 text-right">Stock after</div>
    </div>
    {rows.map((e, i) => {
      const inn = e.side === "in";
      return (
        <div
          key={e.id}
          className={`grid grid-cols-12 gap-2 items-center px-3 py-2 border-l-4 ${inn ? "border-green-500" : "border-red-500"} ${i > 0 ? "border-t border-gray-100 dark:border-gray-700" : ""}`}
        >
          <div className="col-span-12 sm:col-span-3 text-xs text-gray-500 dark:text-gray-400">
            {fmtDateTime(e.when)}
            <div>{e.user}</div>
          </div>
          <div className="col-span-7 sm:col-span-4">
            <div className="font-semibold text-gray-800 dark:text-gray-100">{e.label}</div>
            {(e.ref || e.note) && <div className="text-xs text-gray-500 dark:text-gray-400">{[e.ref, e.note].filter(Boolean).join(" · ")}</div>}
          </div>
          <div className={`col-span-2 text-right font-bold whitespace-nowrap ${inn ? "text-green-600" : "text-red-600"}`}>
            {inn ? "+" : "−"} {qtyText(e)}
          </div>
          <div className={`col-span-3 text-right font-bold ${e.balance !== null && e.balance < 0 ? "text-red-600" : "text-gray-800 dark:text-gray-100"}`}>
            {balanceText(e.balance)}
          </div>
        </div>
      );
    })}
  </div>
);

export const StockHistoryDialog = ({ visible, onHide, stockId, stockData }) => {
  const { showGlobalToast } = useContext(GlobalToastContext);
  const { getHistoryByStockId } = useStockHistory();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState("inout"); // "inout" | "timeline"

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

  const { ins, outs, others, moves, totalIn, totalOut } = useMemo(() => {
    const ascending = history
      .map(classify)
      .sort((a, b) => new Date(a.when) - new Date(b.when));
    const merged = mergeSales(ascending);
    const moves = merged.filter((r) => r.side); // oldest first
    const newestFirst = [...merged].reverse();
    const ins = newestFirst.filter((r) => r.side === "in");
    const outs = newestFirst.filter((r) => r.side === "out");
    const others = newestFirst.filter((r) => !r.side);
    const sum = (list) => round2(list.reduce((a, r) => a + Math.abs(num(r.delta)), 0));
    return { ins, outs, others, moves, totalIn: sum(ins), totalOut: sum(outs) };
  }, [history]);

  const nowStock = stockData?.totalStock !== undefined ? round2(num(stockData.totalStock)) : round2(totalIn - totalOut);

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
          {/* summary + plain sentence */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-md bg-green-50 dark:bg-green-900/30 px-3 py-2">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total in</p>
              <p className="font-bold text-green-700 dark:text-green-300">{packsText(totalIn)}</p>
            </div>
            <div className="rounded-md bg-red-50 dark:bg-red-900/30 px-3 py-2">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total out</p>
              <p className="font-bold text-red-700 dark:text-red-300">{packsText(totalOut)}</p>
            </div>
            <div className="rounded-md bg-blue-50 dark:bg-blue-900/30 px-3 py-2">
              <p className="text-xs text-gray-500 dark:text-gray-400">In stock now</p>
              <p className={`font-bold ${nowStock < 0 ? "text-red-600" : "text-blue-700 dark:text-blue-300"}`}>
                {packsText(nowStock)}
                {nowStock < 0 ? " (pre-sold)" : ""}
              </p>
            </div>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 -mt-1">
            <strong>{packsText(totalIn)}</strong> came in, <strong>{packsText(totalOut)}</strong> went out, so <strong>{packsText(nowStock)}</strong> {nowStock < 0 ? "are owed to customers" : "are left"}.
          </p>

          {/* view switch */}
          <div className="inline-flex self-start rounded-md overflow-hidden border border-gray-300 dark:border-gray-600">
            {[
              ["inout", "In / Out", "pi-arrows-h"],
              ["timeline", "Timeline", "pi-list"],
            ].map(([key, label, icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`px-3 py-1.5 text-sm flex items-center gap-2 ${view === key ? "bg-blue-600 text-white" : "bg-transparent text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"}`}
              >
                <i className={`pi ${icon}`} /> {label}
              </button>
            ))}
          </div>

          {view === "inout" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Side title="IN STOCK" icon="pi-arrow-down-left" tone="in" entries={ins} total={totalIn} />
              <Side title="OUT STOCK" icon="pi-arrow-up-right" tone="out" entries={outs} total={totalOut} />
            </div>
          ) : (
            <Timeline rows={moves} />
          )}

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
                    {o.note ? ` · ${o.note}` : ""}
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
