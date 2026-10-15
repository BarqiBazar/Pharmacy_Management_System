import { useEffect, useMemo, useState } from "react";
import { Button } from "primereact/button";
import { useReports } from "../../reports/hooks/useReports";
import { useStaff } from "../../staff/hooks/useStaff";
import { useSettings } from "@/hooks/useSettings";
import {
    exportReportToPdf,
    printReport,
    storeFromSettings,
    pkr,
    num,
} from "@/utils/reportExport";

import { SalesByCategory, SalesByCustomer, SalesByProduct, SalesByStaff } from "./components/Breakdowns";
import { KpiStrip } from "./components/KpiStrip";
import { PeakSalesDays, PeakSalesHours } from "./components/Peaks";
import { SalesReportBar } from "./components/SalesReportBar";
import { DailySalesChart } from "./components/DailySalesChart";

const Cur = (n) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(n || 0);

const fmtPKT = (iso) =>
    iso
        ? new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Karachi",
            year: "numeric", month: "short", day: "2-digit",
            hour: "2-digit", minute: "2-digit", hour12: true,
        }).format(new Date(iso))
        : "";

const SectionHeader = ({ icon, title, iconColor = "text-blue-500", textColor = "text-blue-700" }) => (
    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-blue-100">
        <i className={`pi ${icon} text-base ${iconColor}`} />
        <span className={`font-bold text-sm ${textColor}`}>{title}</span>
    </div>
);

const BreakdownCard = ({ title, icon, iconColor, textColor, children }) => (
    <div className="rounded-2xl overflow-hidden border border-gray-100 shadow-sm bg-white">
        <div className="px-4 pt-4 pb-2">
            <SectionHeader icon={icon} title={title} iconColor={iconColor} textColor={textColor} />
        </div>
        <div className="px-4 pb-4" style={{ minHeight: 200 }}>
            {children}
        </div>
    </div>
);

const DeltaChip = ({ label, current, prev, isCurrency = true }) => {
    const delta = (current || 0) - (prev || 0);
    const pct = prev ? Math.round((delta / prev) * 100) : null;
    const up = delta >= 0;
    return (
        <div className="flex flex-col gap-1">
            <div className="text-xs text-gray-400 uppercase tracking-wide font-semibold">{label}</div>
            <div className="text-lg font-black text-gray-800">{isCurrency ? Cur(current) : current}</div>
            <div className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full w-fit ${up ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                <i className={`pi ${up ? "pi-arrow-up" : "pi-arrow-down"} text-[10px]`} />
                {isCurrency ? Cur(Math.abs(delta)) : Math.abs(delta)}
                {pct !== null && ` (${up ? "+" : ""}${pct}%)`}
            </div>
        </div>
    );
};

export function SalesSummaryPage() {
    const { isLoading, getSalesSummary } = useReports();
    const { getAllRegisteredUsers } = useStaff();
    const { settings } = useSettings();

    const [staffMembers, setStaffMembers] = useState([]);
    const [params, setParams] = useState(null);
    const [report, setReport] = useState(null);

    useEffect(() => {
        (async () => {
            const r = await getAllRegisteredUsers();
            setStaffMembers(Array.isArray(r) ? r : []);
        })();

        const today = new Date();
        const past15 = new Date();
        past15.setDate(today.getDate() - 15);
        const defaultParams = { startDate: past15.toISOString(), endDate: today.toISOString() };
        setParams(defaultParams);
        getSalesSummary(defaultParams).then((data) => setReport(data || null));
    }, []);

    const staffOptions = useMemo(
        () => (staffMembers || []).map((s) => ({ label: s.name || s.username || s._id, value: s._id })),
        [staffMembers]
    );

    const run = async ({ createdBy, startDate, endDate }) => {
        const p = { createdBy, startDate, endDate };
        setParams(p);
        const data = await getSalesSummary(p);
        setReport(data || null);
    };

    const clear = () => { setParams(null); setReport(null); };

    const buildReportModel = () => {
        const m = report?.keyMetrics || {};
        const bd = report?.breakdowns || {};
        const byProduct = bd.byProduct || [];
        const byCategory = bd.byCategory || [];
        const byCustomer = bd.byCustomer || [];
        const byStaff = bd.byStaff || [];

        return {
            store: storeFromSettings(settings),
            title: "Sales Summary Report",
            meta: [
                params?.startDate ? `Date range: ${fmtPKT(params.startDate)} → ${fmtPKT(params.endDate)}` : "",
                params?.createdBy ? "Staff filtered" : "",
                `Generated: ${new Date().toLocaleString()}`,
            ],
            kpis: [
                { label: "Gross Sales", value: pkr(m.totalSalesRevenue) },
                { label: "Discounts", value: pkr(m.totalDiscount) },
                { label: "Returns", value: pkr(m.refundRevenue) },
                { label: "COGS", value: pkr(m.cogs) },
                { label: "Net Sales", value: pkr(m.netSales) },
                { label: "Gross Profit", value: pkr(m.grossProfit) },
                { label: "Margin %", value: `${m.marginPct ?? 0}%` },
                { label: "Transactions", value: num(m.numberOfTransactions) },
                { label: "Avg. Ticket", value: pkr(m.averageTransactionValue) },
                { label: "Items Sold", value: num(m.totalItemsSold) },
            ],
            tables: [
                {
                    title: "Top Products",
                    columns: [
                        { header: "Product", align: "left" },
                        { header: "Batch", align: "left" },
                        { header: "Qty", align: "right" },
                        { header: "Revenue", align: "right" },
                        { header: "Gross Profit", align: "right" },
                    ],
                    rows: byProduct.map((r) => [
                        r.product_name ?? "—",
                        r.batchNumber ?? "",
                        num(r.quantity),
                        pkr(r.revenue),
                        pkr(r.profit ?? (r.revenue || 0) - (r.cost || 0)),
                    ]),
                },
                {
                    title: "By Category",
                    columns: [
                        { header: "Category", align: "left" },
                        { header: "Revenue", align: "right" },
                    ],
                    rows: byCategory.map((r) => [r.category ?? "Uncategorized", pkr(r.revenue)]),
                },
                {
                    title: "Top Customers",
                    columns: [
                        { header: "Customer", align: "left" },
                        { header: "Phone", align: "left" },
                        { header: "Tx", align: "right" },
                        { header: "Total Spent", align: "right" },
                    ],
                    rows: byCustomer.map((r) => [
                        r.name ?? "Walk-in",
                        r.phone ?? "",
                        num(r.transactions),
                        pkr(r.totalSpent),
                    ]),
                },
                {
                    title: "Sales by Staff",
                    columns: [
                        { header: "Staff", align: "left" },
                        { header: "Tx", align: "right" },
                        { header: "Items", align: "right" },
                        { header: "Net Sales", align: "right" },
                    ],
                    rows: byStaff.map((r) => [
                        r.name ?? "Unknown",
                        num(r.transactions),
                        num(r.items),
                        pkr(r.netSales),
                    ]),
                },
            ],
        };
    };

    const handlePdfExport = () => {
        if (!report) return;
        const ts = new Date().toISOString().split("T")[0];
        exportReportToPdf(buildReportModel(), `sales-summary-${ts}.pdf`);
    };

    const handlePrint = () => {
        if (!report) return;
        printReport(buildReportModel());
    };

    const kpis = report?.keyMetrics;
    const breakdowns = report?.breakdowns || {};
    const perf = report?.performanceIndicators || {};
    const insights = report?.optionalInsights || {};
    const dailySeries = report?.timeSeries?.daily || [];
    const prev = insights?.previousPeriodComparison;

    return (
        <div className="space-y-4 p-3">
            {/* Page header */}
            <div className="rounded-2xl border border-blue-200 bg-white px-6 py-4 flex items-center justify-between shadow-sm">
                <div>
                    <h1 className="text-xl font-black text-blue-800 m-0 leading-tight">Sales Summary</h1>
                    {params?.startDate && (
                        <div className="text-xs text-gray-400 mt-1">
                            {fmtPKT(params.startDate)} → {fmtPKT(params.endDate)}
                            {params.createdBy && " • Staff filtered"}
                        </div>
                    )}
                </div>
                <div className="flex gap-2 items-center">
                    {isLoading && <i className="pi pi-spin pi-spinner text-blue-400 text-lg" />}
                    <Button
                        label="Print"
                        icon="pi pi-print"
                        size="small"
                        outlined
                        disabled={!report}
                        onClick={handlePrint}
                    />
                    <Button
                        label="Export PDF"
                        icon="pi pi-file-pdf"
                        size="small"
                        severity="danger"
                        outlined
                        disabled={!report}
                        onClick={handlePdfExport}
                    />
                </div>
            </div>

            {/* Filter bar */}
            <SalesReportBar users={staffOptions} onRun={run} onClear={clear} isRunning={isLoading} />

            {/* KPIs */}
            {kpis && <KpiStrip metrics={kpis} />}

            {/* Chart */}
            {dailySeries.length > 0 && <DailySalesChart daily={dailySeries} />}

            {/* Peak hours + days */}
            {(perf?.peakSalesHours?.length || perf?.peakSalesDays?.length) ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <PeakSalesHours data={perf?.peakSalesHours || []} />
                    <PeakSalesDays data={perf?.peakSalesDays || []} />
                </div>
            ) : null}

            {/* Breakdowns */}
            {(breakdowns?.byProduct?.length || breakdowns?.byCategory?.length || breakdowns?.byCustomer?.length || breakdowns?.byStaff?.length) ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <BreakdownCard title="Top Products" icon="pi-box" iconColor="text-blue-500" textColor="text-blue-700">
                        <SalesByProduct rows={breakdowns?.byProduct || []} />
                    </BreakdownCard>
                    <BreakdownCard title="By Category" icon="pi-th-large" iconColor="text-green-500" textColor="text-green-700">
                        <SalesByCategory rows={breakdowns?.byCategory || []} />
                    </BreakdownCard>
                    <BreakdownCard title="Top Customers" icon="pi-users" iconColor="text-blue-400" textColor="text-blue-600">
                        <SalesByCustomer rows={breakdowns?.byCustomer || []} />
                    </BreakdownCard>
                    <BreakdownCard title="Sales by Staff" icon="pi-id-card" iconColor="text-purple-500" textColor="text-purple-700">
                        <SalesByStaff rows={breakdowns?.byStaff || []} />
                    </BreakdownCard>
                </div>
            ) : null}

            {/* Previous Period Comparison */}
            {prev && (
                <div className="rounded-2xl overflow-hidden border border-amber-200 bg-white shadow-sm">
                    <div className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex items-center gap-2">
                        <i className="pi pi-chart-bar text-amber-500 text-base" />
                        <span className="font-bold text-amber-700 text-sm">vs Previous Period</span>
                        <span className="ml-auto text-xs text-amber-400">{prev.period}</span>
                    </div>
                    <div className="p-5">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                            <DeltaChip label="Net Sales" current={kpis?.netSales} prev={prev.netSales} />
                            <DeltaChip label="Gross Profit" current={kpis?.grossProfit} prev={prev.grossProfit} />
                            <DeltaChip label="Transactions" current={kpis?.numberOfTransactions} prev={prev.transactions} isCurrency={false} />
                            <div className="flex flex-col gap-1">
                                <div className="text-xs text-gray-400 uppercase tracking-wide font-semibold">Prev Net Sales</div>
                                <div className="text-lg font-black text-gray-700">{Cur(prev.netSales)}</div>
                                <div className="text-xs text-gray-400">prior period baseline</div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {!report && !isLoading && (
                <div className="flex flex-col items-center justify-center py-20 text-gray-300">
                    <i className="pi pi-chart-bar text-6xl mb-4" />
                    <div className="text-lg font-semibold text-gray-400">Pick a date range and hit Run Report</div>
                    <div className="text-sm text-gray-300 mt-1">Your sales data will appear here</div>
                </div>
            )}
        </div>
    );
}
