import { Chart } from "primereact/chart";
import { useMemo } from "react";

const Cur = (n) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(n || 0);

export const PeakSalesHours = ({ data = [] }) => {
    const chartData = useMemo(() => {
        const max = Math.max(...data.map((d) => Number(d.revenue || 0)), 1);
        return {
            labels: data.map((d) => d.hour),
            datasets: [{
                label: "Revenue",
                data: data.map((d) => Number(d.revenue || 0)),
                backgroundColor: data.map((d) => {
                    const pct = Number(d.revenue || 0) / max;
                    if (pct > 0.7) return "rgba(59,130,246,0.85)";
                    if (pct > 0.4) return "rgba(59,130,246,0.50)";
                    return "rgba(59,130,246,0.20)";
                }),
                borderColor: "#3B82F6",
                borderWidth: 1,
                borderRadius: 6,
                hoverBackgroundColor: "#2563EB",
            }],
        };
    }, [data]);

    const options = useMemo(() => ({
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: "#1E3A5F",
                padding: 10,
                callbacks: { label: (ctx) => `  Revenue: ${Cur(ctx.parsed.y)}` },
            },
        },
        scales: {
            y: { beginAtZero: true, ticks: { callback: (v) => Cur(v), font: { size: 9 } }, grid: { color: "rgba(59,130,246,0.06)" } },
            x: { ticks: { font: { size: 9 } }, grid: { display: false } },
        },
    }), []);

    if (!data || data.length === 0) return null;

    return (
        <div className="rounded-2xl overflow-hidden border border-blue-100 shadow-sm bg-white">
            <div className="px-5 py-3 flex items-center gap-2 bg-blue-50 border-b border-blue-100">
                <i className="pi pi-clock text-blue-500 text-lg" />
                <span className="font-bold text-blue-700 text-sm">Peak Sales Hours</span>
                <span className="ml-auto text-xs text-blue-400">Darker = busier</span>
            </div>
            <div className="p-4">
                <div style={{ height: 200 }}>
                    <Chart type="bar" data={chartData} options={options} />
                </div>
            </div>
        </div>
    );
};

export const PeakSalesDays = ({ data = [] }) => {
    const DAY_COLORS = {
        Mon: "#3B82F6", Tue: "#60A5FA", Wed: "#10B981",
        Thu: "#F59E0B", Fri: "#EF4444", Sat: "#8B5CF6", Sun: "#06B6D4",
    };
    const max = Math.max(...data.map((d) => Number(d.revenue || 0)), 1);

    if (!data || data.length === 0) return null;

    return (
        <div className="rounded-2xl overflow-hidden border border-blue-100 shadow-sm bg-white">
            <div className="px-5 py-3 flex items-center gap-2 bg-blue-50 border-b border-blue-100">
                <i className="pi pi-calendar text-blue-500 text-lg" />
                <span className="font-bold text-blue-700 text-sm">Revenue by Day of Week</span>
            </div>
            <div className="p-5 space-y-3">
                {data.map((d, i) => {
                    const pct = Math.round((Number(d.revenue || 0) / max) * 100);
                    const color = DAY_COLORS[d.day] || "#6B7280";
                    return (
                        <div key={i} className="flex items-center gap-3">
                            <div className="w-9 text-xs font-bold text-right" style={{ color }}>{d.day}</div>
                            <div className="flex-1 h-5 bg-gray-100 rounded-lg overflow-hidden">
                                <div
                                    className="h-full rounded-lg flex items-center justify-end px-2"
                                    style={{
                                        width: `${Math.max(pct, 4)}%`,
                                        background: color,
                                        opacity: 0.75,
                                        transition: "width 0.5s ease",
                                    }}
                                >
                                    {pct > 15 && (
                                        <span className="text-[10px] text-white font-bold">{pct}%</span>
                                    )}
                                </div>
                            </div>
                            <div className="w-28 text-xs text-right font-bold" style={{ color }}>{Cur(d.revenue)}</div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
