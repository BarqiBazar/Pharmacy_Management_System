import { Chart } from "primereact/chart";
import { useMemo } from "react";

const Cur = (n) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(n || 0);

export const DailySalesChart = ({ daily = [] }) => {
    const data = useMemo(() => ({
        labels: daily.map((d) => d.date),
        datasets: [
            {
                label: "Gross Sales",
                data: daily.map((d) => Number(d.grossSales || 0)),
                fill: true,
                borderColor: "#3B82F6",
                backgroundColor: "rgba(59,130,246,0.10)",
                tension: 0.4,
                pointRadius: 4,
                pointHoverRadius: 7,
                pointBackgroundColor: "#3B82F6",
                pointBorderColor: "#fff",
                pointBorderWidth: 2,
                borderWidth: 2.5,
            },
            {
                label: "Net Sales",
                data: daily.map((d) => Number(d.netSales || 0)),
                fill: true,
                borderColor: "#60A5FA",
                backgroundColor: "rgba(96,165,250,0.06)",
                tension: 0.4,
                pointRadius: 3,
                pointHoverRadius: 6,
                pointBackgroundColor: "#60A5FA",
                pointBorderColor: "#fff",
                pointBorderWidth: 2,
                borderWidth: 2,
            },
            {
                label: "Gross Profit",
                data: daily.map((d) => Number(d.grossProfit || 0)),
                fill: false,
                borderColor: "#10B981",
                tension: 0.4,
                pointRadius: 3,
                pointHoverRadius: 6,
                pointBackgroundColor: "#10B981",
                pointBorderColor: "#fff",
                pointBorderWidth: 2,
                borderWidth: 2,
                borderDash: [5, 4],
            },
        ],
    }), [daily]);

    const options = useMemo(() => ({
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
            legend: {
                position: "top",
                labels: { usePointStyle: true, padding: 20, font: { size: 11 } },
            },
            tooltip: {
                backgroundColor: "#1E3A5F",
                padding: 12,
                cornerRadius: 8,
                callbacks: { label: (ctx) => `  ${ctx.dataset.label}: ${Cur(ctx.parsed.y)}` },
            },
        },
        scales: {
            y: {
                beginAtZero: true,
                ticks: { callback: (v) => Cur(v), font: { size: 10 } },
                grid: { color: "rgba(59,130,246,0.06)" },
            },
            x: {
                ticks: { font: { size: 10 } },
                grid: { display: false },
            },
        },
    }), []);

    if (!daily || daily.length === 0) return null;

    return (
        <div className="rounded-2xl overflow-hidden border border-blue-100 shadow-sm bg-white">
            <div className="px-5 py-3 flex items-center gap-2 bg-blue-50 border-b border-blue-100">
                <i className="pi pi-chart-line text-blue-500 text-lg" />
                <span className="font-bold text-blue-700 text-sm">Sales Trend</span>
                <span className="text-blue-400 text-xs ml-auto">{daily.length} data points</span>
            </div>
            <div className="p-4">
                <div style={{ height: 260 }}>
                    <Chart type="line" data={data} options={options} />
                </div>
            </div>
        </div>
    );
};
