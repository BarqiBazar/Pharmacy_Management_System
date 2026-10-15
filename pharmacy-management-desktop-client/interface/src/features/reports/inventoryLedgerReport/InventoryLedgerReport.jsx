import { useEffect, useMemo, useState } from "react";
import { Button } from "primereact/button";
import { ProgressBar } from "primereact/progressbar";
import { Message } from "primereact/message";
import { ToggleButton } from "primereact/togglebutton";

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

const Cur = (n) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(n || 0);
const Num = (n) => {
    const v = Number(n || 0);
    return Number.isInteger(v) ? String(v) : v.toFixed(2);
};

const KpiCard = ({ icon, label, value, bg, border, iconColor, valueColor, sub }) => (
    <div className={`rounded-xl p-4 border flex flex-col gap-1 ${bg} ${border}`}>
        <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</span>
            <i className={`pi ${icon} text-xl ${iconColor}`} />
        </div>
        <div className={`text-xl font-black leading-tight mt-1 ${valueColor}`}>{value}</div>
        {sub && <div className="text-xs text-gray-400">{sub}</div>}
    </div>
);

export function InventoryLedgerReport() {
    const { isLoading, getDailyInventoryLedger } = useReports();
    const { getAllDistributors } = useDistributor();
    const { getAllCategories } = useCategory();
    const { getAllRegisteredUsers } = useStaff();
    const { getAllProducts } = useProduct();
    const { settings } = useSettings();
    const [exporting, setExporting] = useState(false);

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
    const [showAll, setShowAll] = useState(false);

    const [page, setPage] = useState(0);
    const [rows, setRows] = useState(10);

    const [distOptions, setDistOptions] = useState([]);
    const [staffOptions, setStaffOptions] = useState([]);
    const [categoryOptions, setCategoryOptions] = useState([]);
    const [productOptions, setProductOptions] = useState([]);
    const [companyOptions, setCompanyOptions] = useState([]);
    const [response, setResponse] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        (async () => {
            try {
                const res = await getAllDistributors(0, 2000, "title", 1, "");
                setDistOptions(res?.distributors || []);
            } catch { setDistOptions([]); }
        })();
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const r = await getAllRegisteredUsers();
                setStaffOptions(
                    (Array.isArray(r) ? r : []).map((s) => ({ label: s.name || s.username || s._id, value: s._id }))
                );
            } catch { setStaffOptions([]); }
        })();
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const res = await getAllCategories(0, 2000, "name", 1, "");
                setCategoryOptions(
                    (res?.categories || []).map((c) => ({ label: c.name, value: String(c._id || c.id) }))
                );
            } catch { setCategoryOptions([]); }
        })();
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const res = await getAllProducts(0, 2000, "name", 1, "");
                const list = res?.products || [];

                const uniqueProducts = new Map();
                list.forEach((p) => {
                    const name = p.name?.trim();
                    if (name) {
                        const lower = name.toLowerCase();
                        if (!uniqueProducts.has(lower)) uniqueProducts.set(lower, name);
                    }
                });
                setProductOptions(
                    Array.from(uniqueProducts.entries())
                        .map(([lower, display]) => ({ label: display, value: lower }))
                        .sort((a, b) => a.label.localeCompare(b.label))
                );

                const uniqueCompanies = [...new Set(list.map((p) => p.company?.trim()).filter(Boolean))].sort();
                setCompanyOptions(uniqueCompanies.map((c) => ({ label: c, value: c.toLowerCase() })));
            } catch {
                setProductOptions([]);
                setCompanyOptions([]);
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
                showAll: String(opts.showAll ?? showAll),
                page: opts.page ?? page,
                rows: opts.rows ?? rows,
            };
            const data = await getDailyInventoryLedger(params);
            setResponse(data);
        } catch (e) {
            setError(e?.response?.data?.message || "Failed to load inventory ledger");
        }
    };

    useEffect(() => {
        loadData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rows]);

    const onApplyFilters = () => {
        setPage(0);
        loadData({ startDate: dateRange.startDate, endDate: dateRange.endDate, search, staff, distributor, category, company, product, showAll, page: 0, rows });
    };

    const onResetFilters = () => {
        setSearch(""); setStaff(""); setDistributor(null); setCategory(""); setCompany(""); setProduct("");
        const newStart = new Date(new Date().setDate(new Date().getDate() - 29));
        setDateRange({ startDate: newStart, endDate: new Date() });
        setPage(0);
        loadData({ startDate: newStart, endDate: new Date(), search: "", staff: "", distributor: null, category: "", company: "", product: "", page: 0, rows });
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
            showAll: String(showAll),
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
                { label: "Gross Sales", value: pkr(g.grossSales) },
                { label: "COGS", value: pkr(g.cogs) },
                { label: "Gross Profit", value: pkr(g.grossProfit) },
                { label: "Sales Qty", value: num(g.salesQty) },
                { label: "Returns Qty", value: num(g.returnsQty) },
                { label: "Opening → Closing", value: `${num(g.opening)} → ${num(g.closing)}` },
            ],
            orientation: "landscape",
            tables: [
                {
                    title: `Products with activity (${list.length})`,
                    columns: [
                        { header: "#", align: "right" },
                        { header: "Product", align: "left" },
                        { header: "Batch", align: "left" },
                        { header: "Opening", align: "right" },
                        { header: "Sold", align: "right" },
                        { header: "Returns", align: "right" },
                        { header: "Purchased", align: "right" },
                        { header: "Closing", align: "right" },
                        { header: "Gross Sales", align: "right" },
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
                            num(t.opening),
                            num(t.sold),
                            num(t.returned),
                            num(t.purchased),
                            num(t.closing),
                            pkr(t.grossSales),
                            pkr(t.grossProfit),
                        ];
                    }),
                    foot: [
                        "",
                        "Grand Total",
                        "",
                        num(g.opening),
                        num(g.salesQty),
                        num(g.returnsQty),
                        num(g.purchased),
                        num(g.closing),
                        pkr(g.grossSales),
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

    const grand = response?.grandTotals || {};
    const headerDateRange = response?.header?.dateRange || "";
    const generatedAt = response?.header?.generatedAt || "";

    const dayColumns = useMemo(() => {
        const cols = response?.columns || [];
        return cols.slice(1);
    }, [response]);

    return (
        <div className="space-y-4 p-3">
            {/* Page header — white with blue accent */}
            <div className="rounded-2xl border border-blue-200 bg-white px-6 py-4 shadow-sm">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl font-black text-blue-800 m-0 leading-tight">Daily Inventory Ledger</h1>
                        {headerDateRange && (
                            <div className="text-xs text-gray-400 mt-1">{headerDateRange} • Generated {generatedAt}</div>
                        )}
                    </div>

                    {/* Hero metric */}
                    {grand.totalSale != null && (
                        <div className="flex gap-8 items-center">
                            <div className="text-center">
                                <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Total Net Sale</div>
                                <div className="text-3xl font-black text-blue-700">{Cur(grand.totalSale)}</div>
                            </div>
                            <div className="text-center">
                                <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Gross Profit</div>
                                <div className="text-3xl font-black text-green-600">{Cur(grand.grossProfit)}</div>
                            </div>
                        </div>
                    )}

                    <div className="flex gap-2 items-center">
                        {isLoading && <i className="pi pi-spin pi-spinner text-blue-400 text-lg" />}
                        <Button label="Refresh" icon="pi pi-refresh" outlined size="small" onClick={() => loadData()} />
                        <Button label="Print" icon="pi pi-print" outlined size="small" onClick={onPrint} loading={exporting} disabled={exporting} />
                        <Button label="Export PDF" icon="pi pi-file-pdf" severity="danger" outlined size="small" onClick={onExportPdf} loading={exporting} disabled={exporting} />
                    </div>
                </div>
            </div>

            {isLoading && <ProgressBar mode="indeterminate" style={{ height: 3 }} />}
            {error && <Message severity="error" text={error} />}

            {/* Filters */}
            <div className="rounded-2xl border border-blue-100 bg-white overflow-hidden shadow-sm">
                <div className="px-5 py-2.5 bg-blue-50 border-b border-blue-100 flex items-center gap-2">
                    <i className="pi pi-filter text-blue-500" />
                    <span className="text-sm font-bold text-blue-700">Filters</span>
                </div>
                <div className="p-4">
                    <LedgerFilters
                        search={search} setSearch={setSearch}
                        staff={staff} setStaff={setStaff}
                        distributor={distributor} setDistributor={setDistributor}
                        distributorOptions={distOptions}
                        dateRange={dateRange} setDateRange={setDateRange}
                        category={category} setCategory={setCategory}
                        company={company} setCompany={setCompany}
                        companyOptions={companyOptions}
                        product={product} setProduct={setProduct}
                        productOptions={productOptions}
                        staffOptions={staffOptions}
                        categoryOptions={categoryOptions}
                        isLoading={isLoading}
                        onApply={onApplyFilters}
                        onReset={onResetFilters}
                    />
                </div>
            </div>

            {/* KPI Grid — app-style light tinted cards */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                <KpiCard icon="pi-shopping-cart" label="Gross Sales" value={Cur(grand.grossSales)}
                    bg="bg-blue-50" border="border-blue-200" iconColor="text-blue-400" valueColor="text-blue-700" />
                <KpiCard icon="pi-box" label="COGS" value={Cur(grand.cogs)}
                    bg="bg-gray-50" border="border-gray-200" iconColor="text-gray-400" valueColor="text-gray-700" />
                <KpiCard icon="pi-tag" label="Sales Qty" value={Num(grand.salesQty)}
                    bg="bg-red-50" border="border-red-100" iconColor="text-red-400" valueColor="text-red-600" />
                <KpiCard icon="pi-replay" label="Returns Qty" value={Num(grand.returnsQty)}
                    bg="bg-blue-50" border="border-blue-100" iconColor="text-blue-300" valueColor="text-blue-600" />
                <KpiCard icon="pi-arrow-circle-down" label="Stock In" value={Num(grand.purchased)}
                    bg="bg-green-50" border="border-green-200" iconColor="text-green-500" valueColor="text-green-700" />
                <KpiCard
                    icon="pi-sliders-h" label="Adjustments" value={Num(grand.adjusted)}
                    bg={grand.adjusted < 0 ? "bg-amber-50" : "bg-gray-50"}
                    border={grand.adjusted < 0 ? "border-amber-200" : "border-gray-200"}
                    iconColor={grand.adjusted < 0 ? "text-amber-400" : "text-gray-400"}
                    valueColor={grand.adjusted < 0 ? "text-amber-700" : "text-gray-700"}
                />
            </div>

            {/* Opening → Closing flow */}
            <div className="rounded-2xl border border-green-100 bg-green-50 p-4 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-6">
                    <div className="text-center">
                        <div className="text-xs text-green-600 font-semibold uppercase tracking-wide mb-1">Opening Stock</div>
                        <div className="text-3xl font-black text-green-800 bg-white rounded-xl px-5 py-2 border border-green-200 shadow-sm">
                            {Num(grand.opening)}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">start of range</div>
                    </div>

                    <div className="flex flex-col items-center gap-1">
                        <i className="pi pi-arrow-right text-2xl text-green-400" />
                        <div className="text-xs text-gray-400 font-medium">flow</div>
                    </div>

                    <div className="text-center">
                        <div className="text-xs text-blue-600 font-semibold uppercase tracking-wide mb-1">Closing Stock</div>
                        <div className="text-3xl font-black text-blue-800 bg-white rounded-xl px-5 py-2 border border-blue-200 shadow-sm">
                            {Num(grand.closing)}
                        </div>
                        <div className="text-xs text-gray-400 mt-1">end of range</div>
                    </div>

                    {grand.opening != null && grand.closing != null && (
                        <div className={`flex flex-col items-center px-4 py-2 rounded-xl text-sm font-bold border ${grand.closing >= grand.opening ? "bg-green-100 text-green-700 border-green-200" : "bg-red-50 text-red-600 border-red-200"}`}>
                            <i className={`pi ${grand.closing >= grand.opening ? "pi-arrow-up" : "pi-arrow-down"} text-lg`} />
                            <span>{Num(Math.abs((grand.closing || 0) - (grand.opening || 0)))}</span>
                            <span className="text-xs font-normal opacity-60">net change</span>
                        </div>
                    )}
                </div>

                <ToggleButton
                    checked={showAll}
                    onChange={(e) => { setShowAll(e.value); setPage(0); loadData({ showAll: e.value, page: 0 }); }}
                    onLabel="Showing all stocks"
                    offLabel="Show all stocks"
                    onIcon="pi pi-eye"
                    offIcon="pi pi-eye-slash"
                />
            </div>

            {/* Table */}
            <LedgerTable
                response={response}
                dayColumns={dayColumns}
                page={page}
                rows={rows}
                onPageChange={(p) => setPage(p)}
                onRowsChange={(r) => { setRows(r); setPage(0); }}
            />
        </div>
    );
}
