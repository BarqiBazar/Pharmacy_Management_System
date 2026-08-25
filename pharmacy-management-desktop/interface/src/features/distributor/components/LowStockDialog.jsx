import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { useEffect, useMemo, useState } from "react";
import { useStock } from "@/features/stock/hooks/useStock";

const get = (obj, path, fallback = "") => {
    if (!obj || !path) return fallback;
    return path
        .split(".")
        .filter(Boolean)
        .reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), obj) ?? fallback;
};

export const LowStockDialog = ({
    visible,
    distributorId,
    onHide,
}) => {
    const { getLowStockByDistributorId } = useStock();

    // table state
    const [rows, setRows] = useState(10);
    const [first, setFirst] = useState(0); // 0-based index
    const pageIndex = useMemo(() => first / rows, [first, rows]);

    // server sort state (dot-notation to match controllers)
    const [sortField, setSortField] = useState("product.name");
    const [sortOrder, setSortOrder] = useState(1); // 1 | -1

    // filters
    const [filter, setFilter] = useState("");

    // data
    const [lowStockProducts, setLowStockProducts] = useState([]);
    const [stockCount, setStockCount] = useState(0);
    const [totalQuantityAllPages, setTotalQuantityAllPages] = useState(null);
    const [loading, setLoading] = useState(false);

    const loadLowStockProducts = async (
        page = pageIndex,
        perPage = rows,
        sField = sortField,
        sOrder = sortOrder,
        f = filter
    ) => {
        if (!visible || !distributorId) return;
        setLoading(true);
        try {
            const resp = await getLowStockByDistributorId(distributorId, page, perPage, sField, sOrder, f);
            setLowStockProducts(resp?.stock || []);
            setStockCount(resp?.stockCount || 0);
            setTotalQuantityAllPages(
                typeof resp?.totalQuantity === "number" ? resp.totalQuantity : null
            );
        } catch (e) {
            console.error("load low stock error:", e);
            setLowStockProducts([]);
            setStockCount(0);
            setTotalQuantityAllPages(null);
        } finally {
            setLoading(false);
        }
    };

    // Reset states when dialog opens with new distributor
    useEffect(() => {
        if (visible && distributorId) {
            setFirst(0);
            setFilter("");
            setSortField("product.name");
            setSortOrder(1);
        }
    }, [visible, distributorId]);

    useEffect(() => {
        loadLowStockProducts();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible, distributorId, pageIndex, rows, sortField, sortOrder, filter]);

    // handlers
    const onPage = (e) => {
        setFirst(e.first);
        setRows(e.rows);
    };

    const onSort = (e) => {
        setSortField(e.sortField);   // e.g. "product.name"
        setSortOrder(e.sortOrder);   // 1 | -1
    };

    const onSearchChange = (e) => {
        setFirst(0);
        setFilter(e.target.value);
    };

    // current‑page quantity fallback
    const pageQuantity = useMemo(() => {
        return (lowStockProducts || []).reduce((acc, s) => acc + (Number(s.totalStock) || 0), 0);
    }, [lowStockProducts]);

    const renderExpiry = (row) => {
        const v = row?.expiryDate;
        if (!v) return "N/A";
        const d = new Date(v);
        if (isNaN(d.getTime())) return "N/A";
        return new Intl.DateTimeFormat("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        }).format(d);
    };

    // Render stock level indicator for low stock items
    const renderStockLevel = (row) => {
        const stock = Number(row.totalStock) || 0;
        const minThreshold = Number(row.product?.minStockThreshold) || 10;

        let severity = "success";
        let label = "Normal";

        if (stock === 0) {
            severity = "danger";
            label = "Out of Stock";
        } else if (stock <= minThreshold * 0.3) {
            severity = "danger";
            label = "Critical";
        } else if (stock <= minThreshold * 0.6) {
            severity = "warning";
            label = "Low";
        }

        return (
            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${severity === 'danger' ? 'bg-red-100 text-red-800' :
                    severity === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                }`}>
                {label}
            </span>
        );
    };

    const header = (
        <div className="space-y-2">
            <div className="flex justify-between items-center gap-3">
                <span className="text-xl font-semibold">Low Stock Products</span>
                <IconField className="product-search" iconPosition="left">
                    <InputIcon className="pi pi-search" />
                    <InputText
                        value={filter}
                        onChange={onSearchChange}
                        placeholder="Search low stock..."
                        className="w-16rem"
                    />
                </IconField>
            </div>
            <div className="flex gap-6 text-sm">
                <span><strong>Items:</strong> {stockCount}</span>
                <span>
                    <strong>Total Quantity:</strong>{" "}
                    {totalQuantityAllPages ?? pageQuantity}
                    {totalQuantityAllPages == null && (
                        <em className="ml-1 opacity-70">(current page)</em>
                    )}
                </span>
            </div>
        </div>
    );

    return (
        <Dialog
            visible={visible}
            style={{ maxWidth: "1300px" }}
            header="Low Stock Products - Requires Attention"
            modal
            onHide={onHide}
            draggable={false}
            position="top"
        >
            <DataTable
                value={lowStockProducts}
                header={header}
                lazy
                loading={loading}
                paginator
                rows={rows}
                rowsPerPageOptions={[10, 25, 50]}
                totalRecords={stockCount}
                first={first}
                onPage={onPage}
                onSort={onSort}
                sortField={sortField}
                sortOrder={sortOrder}
                showGridlines
                emptyMessage="No low stock products found."
            >
                <Column field="product.name" header="Name" body={(r) => get(r, "product.name", "—")} sortable />
                <Column field="product.formula" header="Formula" body={(r) => get(r, "product.formula", "—")} />
                <Column field="product.category.name" header="Category" body={(r) => get(r, "product.category.name", "—")} />
                <Column field="distributor.title" header="Distributor" body={(r) => get(r, "distributor.title", "—")} sortable />
                <Column field="batchNumber" header="Batch Number" />
                <Column field="totalStock" header="Total Stock" sortable />
                <Column header="Stock Level" body={renderStockLevel} />
                <Column field="retailPrice" header="Retail Price" />
                <Column field="expiryDate" header="Expiry Date" body={renderExpiry} sortable />
            </DataTable>
        </Dialog>
    );
};