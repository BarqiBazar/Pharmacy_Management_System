import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { Tooltip } from "primereact/tooltip";

const Cur = (n) => {
    if (n == null) return "—";
    try {
        return new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(n);
    } catch { return String(n); }
};

const fmtQty = (n) => {
    const v = Number(n || 0);
    return Number.isInteger(v) ? String(v) : v.toFixed(2);
};

const cellBg = (cell) => {
    if (!cell) return "transparent";
    const hasSales = (cell.sold || 0) > 0;
    const hasIn = (cell.purchased || 0) + (cell.returned || 0) > 0;
    const hasAdj = (cell.adjusted || 0) !== 0;
    if (hasSales && hasIn) return "rgba(59,130,246,0.06)";
    if (hasSales) return "rgba(239,68,68,0.06)";
    if (hasIn) return "rgba(16,185,129,0.06)";
    if (hasAdj) return "rgba(245,158,11,0.06)";
    return "transparent";
};

export default function LedgerTable({ response, dayColumns, page, rows, onPageChange, onRowsChange }) {
    const data = response?.rows || [];
    const perDayTotals = response?.perDayTotals || [];
    const perDayMap = perDayTotals.reduce((acc, r) => { acc[r.date] = r; return acc; }, {});

    const productCell = (row) => {
        const live = Number(row.liveStock || 0);
        const healthColor = live <= 0 ? "#EF4444" : live < 10 ? "#F59E0B" : "#10B981";
        const healthBg = live <= 0 ? "bg-red-50 text-red-600 border-red-200" : live < 10 ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-green-50 text-green-700 border-green-200";

        return (
            <div>
                <div className="font-bold text-sm text-gray-800">{row.product?.name || "Unknown"}</div>
                {row.product?.formula && (
                    <div className="text-xs text-gray-400">{row.product.formula}</div>
                )}
                <div className="text-xs text-gray-400">
                    {[row.product?.company, row.product?.category].filter(Boolean).join(" • ")}
                </div>
                {row.distributor?.title && (
                    <div className="text-xs text-gray-400">{row.distributor.title}</div>
                )}
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                    <Tag value={`Batch: ${row.batchNumber || "N/A"}`} severity="info" className="text-xs" />
                    <span className={`text-xs px-1.5 py-0.5 rounded border font-semibold ${healthBg}`}>
                        {fmtQty(live)} live
                    </span>
                </div>
                {/* Stock health bar */}
                <div className="mt-1.5 h-1 bg-gray-100 rounded-full overflow-hidden">
                    <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.min(live, 100)}%`, background: healthColor, opacity: 0.6 }}
                    />
                </div>
            </div>
        );
    };

    const dayCell = (row, colDate, i) => {
        const cell = (row.days || [])[i];
        if (!cell) return (
            <div className="flex items-center justify-center" style={{ minHeight: 44 }}>
                <span className="text-gray-200 text-xs">—</span>
            </div>
        );

        const safeId = `tip-${row.stock_id}-${colDate}`.replace(/[^a-zA-Z0-9_-]/g, "_");
        const closingUp = cell.closing >= cell.opening;

        return (
            <div style={{ background: cellBg(cell), borderRadius: 8, padding: "6px 8px" }}>
                {/* Opening → Closing */}
                <div className="flex items-center gap-1 font-bold text-xs">
                    <span className="text-gray-500">{fmtQty(cell.opening)}</span>
                    <i className={`pi pi-arrow-right text-[9px] ${closingUp ? "text-green-400" : "text-red-400"}`} />
                    <span className={closingUp ? "text-green-700" : "text-red-600"}>{fmtQty(cell.closing)}</span>
                    {!cell.reconciled && (
                        <i
                            id={safeId}
                            className="pi pi-exclamation-triangle text-amber-500 ml-0.5"
                            style={{ fontSize: "10px" }}
                        />
                    )}
                </div>

                {/* Movement badges — light style matching app */}
                {(cell.purchased > 0 || cell.returned > 0 || cell.sold > 0 || cell.adjusted !== 0) && (
                    <div className="flex flex-wrap gap-0.5 mt-1">
                        {cell.purchased > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700 border border-green-200">
                                +{fmtQty(cell.purchased)}
                            </span>
                        )}
                        {cell.returned > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 border border-blue-200">
                                R+{fmtQty(cell.returned)}
                            </span>
                        )}
                        {cell.sold > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200">
                                -{fmtQty(cell.sold)}
                            </span>
                        )}
                        {cell.adjusted !== 0 && (
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${cell.adjusted < 0 ? "bg-amber-100 text-amber-700 border-amber-200" : "bg-gray-100 text-gray-600 border-gray-200"}`}>
                                A{cell.adjusted > 0 ? "+" : ""}{fmtQty(cell.adjusted)}
                            </span>
                        )}
                    </div>
                )}

                {/* Money side */}
                {cell.grossSales > 0 && (
                    <div className="mt-1 text-[10px] text-gray-500 leading-tight">
                        {Cur(cell.grossSales)}{" "}
                        <b className={cell.grossProfit < 0 ? "text-red-500" : "text-green-600"}>
                            GP {Cur(cell.grossProfit)}
                        </b>
                    </div>
                )}

                <Tooltip
                    target={`#${safeId}`}
                    content={
                        `Opening: ${fmtQty(cell.opening)}\n` +
                        `Purchased: ${fmtQty(cell.purchased)}\n` +
                        `Returned: ${fmtQty(cell.returned)}\n` +
                        `Sold: ${fmtQty(cell.sold)}\n` +
                        `Adjusted: ${fmtQty(cell.adjusted)}\n` +
                        `Closing: ${fmtQty(cell.closing)}\n\n` +
                        `Gross Sales: ${Cur(cell.grossSales)}\n` +
                        `COGS: ${Cur(cell.cogs)}\n` +
                        `Gross Profit: ${Cur(cell.grossProfit)}\n` +
                        `Returns Value: ${Cur(cell.returnsValue)}` +
                        (!cell.reconciled ? "\n\n⚠ Ledger mismatch" : "")
                    }
                    position="top"
                />
            </div>
        );
    };

    const totalsCell = (row) => {
        const t = row.totals || {};
        return (
            <div className="text-xs space-y-1">
                <div className="flex items-center gap-1 font-bold">
                    <span className="text-gray-500">{fmtQty(t.opening)}</span>
                    <i className="pi pi-arrow-right text-[9px] text-gray-300" />
                    <span className="text-blue-700 font-black">{fmtQty(t.closing)}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">
                        -{fmtQty(t.sold)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700 border border-green-200">
                        +{fmtQty((t.purchased || 0) + (t.returned || 0))}
                    </span>
                    {t.adjusted !== 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">
                            A{fmtQty(t.adjusted)}
                        </span>
                    )}
                </div>
                <div className="text-[10px] text-gray-500 leading-tight">
                    {Cur(t.grossSales)}{" "}
                    <b className={t.grossProfit < 0 ? "text-red-500" : "text-green-600"}>
                        GP {Cur(t.grossProfit)}
                    </b>
                </div>
            </div>
        );
    };

    const totalRecords = response?.paging?.totalStocks ?? data.length;

    return (
        <div className="rounded-2xl overflow-hidden border border-blue-100 shadow-sm bg-white">
            {/* Per-day totals strip */}
            {dayColumns.length > 0 && (
                <div className="px-4 py-3 bg-blue-50 border-b border-blue-100">
                    <div className="text-xs text-blue-500 font-bold mb-2 uppercase tracking-wider">
                        Net Sale Per Day
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                        {dayColumns.map((d) => {
                            const t = perDayMap[d];
                            const sale = t?.netSales || 0;
                            return (
                                <div
                                    key={d}
                                    className="flex-shrink-0 rounded-xl px-3 py-2 border border-blue-200 bg-white"
                                    style={{ minWidth: 120 }}
                                >
                                    <div className="text-xs text-gray-400 font-medium">{d}</div>
                                    <div className="text-sm font-black text-blue-700 mt-0.5">{Cur(sale)}</div>
                                    <div className="text-xs text-gray-400">{t?.txCount || 0} tx</div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <DataTable
                value={data}
                dataKey="stock_id"
                scrollable
                scrollHeight="60vh"
                showGridlines
                size="small"
                paginator
                lazy
                first={page * rows}
                rows={rows}
                totalRecords={totalRecords}
                onPage={(e) => {
                    if (e.rows !== rows) onRowsChange(e.rows);
                    if (e.page !== page) onPageChange(e.page);
                }}
                paginatorTemplate="RowsPerPageDropdown FirstPageLink PrevPageLink CurrentPageReport NextPageLink LastPageLink"
                currentPageReportTemplate="Page {currentPage} of {totalPages}"
                rowsPerPageOptions={[10, 25, 50, 100]}
                emptyMessage="No stock movement in this period. Toggle 'Show all stocks' to include zero-movement items."
            >
                <Column
                    header="Product"
                    body={productCell}
                    style={{ minWidth: 200 }}
                    frozen
                    headerStyle={{ background: "#EFF6FF", color: "#1D4ED8", fontWeight: 700, borderBottom: "2px solid #BFDBFE" }}
                />

                {dayColumns.map((d, idx) => (
                    <Column
                        key={d}
                        header={d}
                        body={(row) => dayCell(row, d, idx)}
                        style={{ minWidth: 160 }}
                        headerStyle={{ background: "#F8FAFC", color: "#475569", fontWeight: 600, fontSize: "11px", borderBottom: "2px solid #E2E8F0" }}
                    />
                ))}

                <Column
                    header="Range Totals"
                    body={totalsCell}
                    alignFrozen="right"
                    frozen
                    style={{ minWidth: 200 }}
                    headerStyle={{ background: "#F0FDF4", color: "#15803D", fontWeight: 700, borderBottom: "2px solid #BBF7D0" }}
                />
            </DataTable>
        </div>
    );
}
