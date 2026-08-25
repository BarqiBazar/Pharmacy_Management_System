import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { Tooltip } from "primereact/tooltip";
import { Card } from "primereact/card";

function currency(n) {
    if (n == null) return "-";
    try {
        return new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(n);
    } catch {
        return String(n);
    }
}

export default function LedgerTable({
    response,
    dayColumns,
    page,
    rows,
    onPageChange,
    onRowsChange,
}) {
    const data = response?.rows || [];

    // const paginatorTemplate = {
    //     layout:
    //         "RowsPerPageDropdown FirstPageLink PrevPageLink CurrentPageReport NextPageLink LastPageLink",
    //     CurrentPageReport: (options) => (
    //         <span className="mx-2">
    //             Page {options.page + 1} of {options.totalPages}
    //         </span>
    //     ),
    // };
    const paginatorTemplate = "RowsPerPageDropdown FirstPageLink PrevPageLink CurrentPageReport NextPageLink LastPageLink";


    // Left product cell
    const productCell = (row) => (
        <div className="">
            <div className="font-semibold">{row.product?.name || "Unknown"}</div>
            <div className="text-xs text-muted-color">
                {row.product?.formula || ""} {row.product?.packing ? `• Pk ${row.product.packing}` : ""}
            </div>
            <div className="text-xs text-muted-color">
                {row.product?.company || ""} {row.product?.category ? `• ${row.product.category}` : ""}
            </div>
            <div className="text-xs text-muted-color">
                {row.distributor?.title && <span className="ml-2 text-muted-color">{row.distributor.title}</span>}
            </div>
            <div className="text-xs">
                <Tag value={`Batch: ${row.batchNumber || "N/A"}`} severity="info" className="text-xs" />
            </div>
        </div>
    );

    // Per-day summary cell
    const dayCell = (row, colDate, i) => {
        const cell = (row.days || [])[i];
        if (!cell) return <span className="text-300">—</span>;

        const safeId = `tooltip-${row.stock_id}-${colDate}`.replace(/[^a-zA-Z0-9_-]/g, "_");
        const negCls = (v) => (v < 0 ? "text-red-600" : "");

        return (
            <>
                <div id={safeId} className="text-xs line-height-2">
                    <div>
                        <span className="mr-2">Sold <b>{cell.salesQty}</b></span>
                        <span className="mr-2">Ret <b>{cell.returnsQty}</b></span>
                    </div>
                    <div className="text-500">
                        {currency(cell.grossSales)} / GP {currency(cell.grossProfit)}
                    </div>
                </div>
                <Tooltip
                    target={`#${safeId}`}
                    content={
                        `Sold: ${cell.salesQty}\n` +
                        `Returns: ${cell.returnsQty}\n` +
                        `Gross Sales: ${currency(cell.grossSales)}\n` +
                        `COGS: ${currency(cell.cogs)}\n` +
                        `Gross Profit: ${currency(cell.grossProfit)}`
                    }
                    position="top"
                />
            </>
        );
    };

    // Totals column
    const totalsCell = (row) => {
        const t = row.totals || {};
        return (
            <div className="text-xs">
                <div className="mb-1">
                    <span className="mr-2">Sold <b className="text-red-600">{t.salesQty ?? 0}</b></span>
                    <span>Ret <b className="text-green-600">{t.returnsQty ?? 0}</b></span>
                </div>
                <div>
                    <span className="mr-2">Sales <b>{currency(t.grossSales)}</b></span>
                    <span className="mr-2">COGS <b>{currency(t.cogs)}</b></span>
                    <span>GP <b className="text-blue-600">{currency(t.grossProfit)}</b></span>
                </div>
            </div>
        );
    };

    const totalRecords = response?.paging?.totalStocks ?? data.length;

    return (
        <Card>
            <DataTable
                value={data}
                dataKey="stock_id"
                scrollable
                scrollHeight="65vh"
                showGridlines
                size="small"
                paginator
                lazy
                first={page * rows}
                rows={rows}
                totalRecords={totalRecords}
                onRowsPerPageChange={(e) => onRowsChange(e.value)}
                onPage={(e) => {
                    // e.page = 0-based page index, e.rows = page size
                    if (e.rows !== rows) onRowsChange(e.rows);
                    if (e.page !== page) onPageChange(e.page);
                }}
                paginatorTemplate={paginatorTemplate}
                currentPageReportTemplate="Page {currentPage} of {totalPages}"
                rowsPerPageOptions={[10, 25, 50, 100]}
            >
                {/* Product (frozen left) */}
                <Column header="Product" body={productCell} style={{ minWidth: "180px" }} frozen />

                {/* Dynamic day columns */}
                {dayColumns.map((d, idx) => (
                    <Column
                        key={d}
                        header={d}
                        body={(row) => dayCell(row, d, idx)}
                        style={{ minWidth: "170px" }}
                    />
                ))}

                {/* Totals (frozen right) */}
                <Column
                    header="Window Totals"
                    body={totalsCell}
                    alignFrozen="right"
                    frozen
                    style={{ minWidth: "260px" }}
                />
            </DataTable>
        </Card>
    );
}
