import { useEffect, useMemo, useState } from "react";
import { Card } from "primereact/card";
import { Button } from "primereact/button";
import { ProgressBar } from "primereact/progressbar";
import { Message } from "primereact/message";

import { useReports } from "../hooks/useReports";
import { useDistributor } from "../../distributor/hooks/useDistributor";
import { useCategory } from "../../categories/hooks/useCategory";
import { useStaff } from "../../staff/hooks/useStaff";
import { useProduct } from "../../products/hooks/useProduct";
import LedgerFilters from "./components/LedgerFilters";
import LedgerTable from "./components/LedgerTable";
import { useSettings } from "@/hooks/useSettings";
import {
    exportReportToPdf,
    printReport,
    storeFromSettings,
    pkr,
    num,
} from "@/utils/reportExport";

const toISO = (d) => {
    if (!d) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export function InventoryLedgerReport() {
    const { isLoading, getDailyInventoryLedger } = useReports();
    const { getAllDistributors } = useDistributor();
    const { getAllCategories } = useCategory();
    const { getAllRegisteredUsers } = useStaff();
    const { getAllProducts } = useProduct();
    const { settings } = useSettings();
    const [exporting, setExporting] = useState(false);
    // Filters
    const [dateRange, setDateRange] = useState({
        startDate: new Date(new Date().setDate(new Date().getDate() - 29)),
        endDate: new Date(),
    });
    const [search, setSearch] = useState("");
    const [staff, setStaff] = useState("");
    const [distributor, setDistributor] = useState(null);
    const [category, setCategory] = useState("");
    const [company, setCompany] = useState("");
    const [product, setProduct] = useState("");

    // Paging
    const [page, setPage] = useState(0);
    const [rows, setRows] = useState(10);

    // Data
    const [distOptions, setDistOptions] = useState([]);
    const [staffOptions, setStaffOptions] = useState([]);
    const [categoryOptions, setCategoryOptions] = useState([]);
    const [productOptions, setProductOptions] = useState([]);
    const [response, setResponse] = useState(null);
    const [error, setError] = useState("");

    // Load distributors
    useEffect(() => {
        (async () => {
            try {
                const res = await getAllDistributors(0, 2000, "title", 1, "");
                setDistOptions(res?.distributors || []);
            } catch {
                setDistOptions([]);
            }
        })();
    }, []);

    //  Load staff once (just like SalesSummaryPage)
    useEffect(() => {
        (async () => {
            try {
                const r = await getAllRegisteredUsers();
                setStaffOptions(
                    (Array.isArray(r) ? r : []).map((s) => ({
                        label: s.name || s.username || s._id,
                        value: s._id,
                    }))
                );
            } catch {
                setStaffOptions([]);
            }
        })();
    }, []);

    //  Load categories once
    useEffect(() => {
        (async () => {
            try {
                const res = await getAllCategories(0, 2000, "name", 1, "");
                const list = res?.categories || [];
                setCategoryOptions(
                    (list || []).map((c) => ({
                        label: c.name,
                        value: String(c._id || c.id),
                    }))
                );
            } catch {
                setCategoryOptions([]);
            }
        })();
    }, []);

    // Load products
    useEffect(() => {
        (async () => {
            try {
                const res = await getAllProducts(0, 2000, "name", 1, "");
                const list = res?.products || [];

                // Get unique product names (case-insensitive)
                const uniqueProducts = new Map();
                list.forEach((p) => {
                    const name = p.name?.trim();
                    if (name) {
                        const lowerName = name.toLowerCase();
                        if (!uniqueProducts.has(lowerName)) {
                            uniqueProducts.set(lowerName, name);
                        }
                    }
                });

                // Convert to dropdown options
                const options = Array.from(uniqueProducts.entries())
                    .map(([lowerName, displayName]) => ({
                        label: displayName,
                        value: lowerName, // Use lowercase for consistent filtering
                    }))
                    .sort((a, b) => a.label.localeCompare(b.label));

                setProductOptions(options);
            } catch (err) {
                console.error("Failed to load products:", err);
                setProductOptions([]);
            }
        })();
    }, []);

    const loadData = async (opts = {}) => {
        setError("");
        try {
            const params = {
                startDate: toISO(opts.startDate ?? dateRange.startDate),
                endDate: toISO(opts.endDate ?? dateRange.endDate),
                search: opts.search ?? search,
                staff: opts.staff ?? staff,
                distributor: (opts.distributor ?? distributor)?._id || "",
                category: opts.category ?? category,
                company: opts.company ?? company,
                product: opts.product ?? product,
                page: opts.page ?? page,
                rows: opts.rows ?? rows,
            };
            const data = await getDailyInventoryLedger(params);
            setResponse(data);
        } catch (e) {
            setError(e?.response?.data?.message || "Failed to load inventory ledger");
        }
    };

    // First load
    useEffect(() => {
        loadData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rows]);

    const onApplyFilters = () => {
        setPage(0);
        loadData({
            startDate: dateRange.startDate,
            endDate: dateRange.endDate,
            search,
            staff,
            distributor,
            category,
            company,
            product,
            page: 0,
            rows,
        });
    };

    const onResetFilters = () => {
        setSearch("");
        setStaff("");
        setDistributor(null);
        setCategory("");
        setCompany("");
        setProduct("");
        setDateRange({
            startDate: new Date(new Date().setDate(new Date().getDate() - 29)),
            endDate: new Date(),
        });
        setPage(0);
        loadData({
            startDate: new Date(new Date().setDate(new Date().getDate() - 29)),
            endDate: new Date(),
            search: "",
            staff: "",
            distributor: null,
            category: "",
            company: "",
            product: "",
            page: 0,
            rows,
        });
    };

    // Fetch every matching row (not just the current page) for export/print.
    const fetchAllRows = async () => {
        const params = {
            startDate: toISO(dateRange.startDate),
            endDate: toISO(dateRange.endDate),
            search,
            staff,
            distributor: distributor?._id || "",
            category,
            company,
            product,
            page: 0,
            rows: 100000,
        };
        return await getDailyInventoryLedger(params);
    };

    const buildReportModel = (data) => {
        const list = data?.rows || [];
        const g = data?.grandTotals || {};
        return {
            store: storeFromSettings(settings),
            title: "Daily Inventory Ledger",
            meta: [
                `Date range: ${data?.header?.dateRange || ""}`,
                `Generated: ${data?.header?.generatedAt || new Date().toLocaleString()}`,
            ],
            kpis: [
                { label: "Sales Qty", value: num(g.salesQty) },
                { label: "Returns Qty", value: num(g.returnsQty) },
                { label: "Gross Sales", value: pkr(g.grossSales) },
                { label: "COGS", value: pkr(g.cogs) },
                { label: "Gross Profit", value: pkr(g.grossProfit) },
            ],
            tables: [
                {
                    title: `Products with activity (${list.length})`,
                    columns: [
                        { header: "#", align: "right" },
                        { header: "Product", align: "left" },
                        { header: "Batch", align: "left" },
                        { header: "Sold", align: "right" },
                        { header: "Returns", align: "right" },
                        { header: "Gross Sales", align: "right" },
                        { header: "COGS", align: "right" },
                        { header: "Gross Profit", align: "right" },
                    ],
                    rows: list.map((r, i) => {
                        const t = r.totals || {};
                        const name = [
                            r.product?.name,
                            r.product?.formula ? `(${r.product.formula})` : "",
                        ]
                            .filter(Boolean)
                            .join(" ");
                        return [
                            i + 1,
                            name || "Unknown",
                            r.batchNumber || "N/A",
                            num(t.salesQty),
                            num(t.returnsQty),
                            pkr(t.grossSales),
                            pkr(t.cogs),
                            pkr(t.grossProfit),
                        ];
                    }),
                    foot: [
                        "",
                        "Grand Total",
                        "",
                        num(g.salesQty),
                        num(g.returnsQty),
                        pkr(g.grossSales),
                        pkr(g.cogs),
                        pkr(g.grossProfit),
                    ],
                },
            ],
        };
    };

    const onExportPdf = async () => {
        setError("");
        setExporting(true);
        try {
            const data = await fetchAllRows();
            exportReportToPdf(
                buildReportModel(data),
                `daily-inventory-ledger-${toISO(dateRange.endDate)}.pdf`
            );
        } catch (e) {
            setError("Failed to build PDF export");
        } finally {
            setExporting(false);
        }
    };

    const onPrint = async () => {
        setError("");
        setExporting(true);
        try {
            const data = await fetchAllRows();
            printReport(buildReportModel(data));
        } catch (e) {
            setError("Failed to prepare print");
        } finally {
            setExporting(false);
        }
    };

    const headerTitle = response?.header?.title || "Daily Inventory Ledger";
    const headerDateRange = response?.header?.dateRange || "";
    const generatedAt = response?.header?.generatedAt || "";
    const grand = response?.grandTotals || {
        salesQty: 0,
        returnsQty: 0,
        grossSales: 0,
        cogs: 0,
        grossProfit: 0,
    };

    const dayColumns = useMemo(() => {
        const cols = response?.columns || [];
        return cols.slice(1);
    }, [response]);

    return (
        <div className="card">
            <div className="mb-3 flex items-center justify-between">
                <div>
                    <h2 className="m-0">{headerTitle}</h2>
                    <small className="text-muted-color">
                        {headerDateRange} • Generated {generatedAt}
                    </small>
                </div>
                <div className="flex gap-2">
                    <Button label="Refresh" icon="pi pi-refresh" outlined onClick={() => loadData()} />
                    <Button
                        label="Print"
                        icon="pi pi-print"
                        outlined
                        onClick={onPrint}
                        loading={exporting}
                        disabled={exporting}
                    />
                    <Button
                        label="Export PDF"
                        icon="pi pi-file-pdf"
                        severity="danger"
                        outlined
                        onClick={onExportPdf}
                        loading={exporting}
                        disabled={exporting}
                    />
                </div>
            </div>

            <Card className="mb-3">
                <LedgerFilters
                    search={search}
                    setSearch={setSearch}
                    staff={staff}
                    setStaff={setStaff}
                    distributor={distributor}
                    setDistributor={setDistributor}
                    distributorOptions={distOptions}
                    dateRange={dateRange}
                    setDateRange={setDateRange}
                    category={category}
                    setCategory={setCategory}
                    company={company}
                    setCompany={setCompany}
                    product={product}
                    setProduct={setProduct}
                    productOptions={productOptions}
                    staffOptions={staffOptions}
                    categoryOptions={categoryOptions}
                    isLoading={isLoading}
                    onApply={onApplyFilters}
                    onReset={onResetFilters}
                />
            </Card>

            {isLoading && (
                <div className="mb-3">
                    <ProgressBar mode="indeterminate" style={{ height: 3 }} />
                </div>
            )}

            {error && <Message className="mb-3" severity="error" text={error} />}

            {/* Totals */}
            <div className="grid grid-cols-12 mb-3 gap-4">
                <div className="col-span-3">
                    <Card className="text-center">
                        <div className="text-sm text-muted-color">Sales Qty</div>
                        <div className="text-2xl font-bold text-red-600">{grand.salesQty}</div>
                    </Card>
                </div>
                <div className="col-span-2">
                    <Card className="text-center">
                        <div className="text-sm text-muted-color">Returns Qty</div>
                        <div className="text-2xl font-bold text-green-600">{grand.returnsQty}</div>
                    </Card>
                </div>
                <div className="col-span-2">
                    <Card className="text-center">
                        <div className="text-sm text-muted-color">Gross Sales</div>
                        <div className="text-2xl font-bold">{grand.grossSales?.toLocaleString()}</div>
                    </Card>
                </div>
                <div className="col-span-2">
                    <Card className="text-center">
                        <div className="text-sm text-muted-color">COGS</div>
                        <div className="text-2xl font-bold">{grand.cogs?.toLocaleString()}</div>
                    </Card>
                </div>
                <div className="col-span-3">
                    <Card className="text-center">
                        <div className="text-sm text-muted-color">Gross Profit</div>
                        <div className="text-2xl font-bold text-blue-600">{grand.grossProfit?.toLocaleString()}</div>
                    </Card>
                </div>
            </div>

            <LedgerTable
                response={response}
                dayColumns={dayColumns}
                page={page}
                rows={rows}
                onPageChange={(p) => setPage(p)}
                onRowsChange={(r) => {
                    setRows(r);
                    setPage(0);
                }}
            />
        </div>
    );
}
