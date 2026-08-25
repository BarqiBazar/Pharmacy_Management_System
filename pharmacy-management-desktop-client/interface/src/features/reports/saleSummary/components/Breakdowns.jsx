const Cur = (n) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(n || 0);
const Num = (n) => new Intl.NumberFormat("en-PK").format(Number(n || 0));
const profitOf = (r) => Number(r?.profit ?? ((r?.revenue || 0) - (r?.cost || 0)));

const RANK_GRADIENTS = [
    "linear-gradient(135deg, #D97706, #FCD34D)",
    "linear-gradient(135deg, #6B7280, #D1D5DB)",
    "linear-gradient(135deg, #92400E, #D97706)",
];
const PALETTE = ["#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4", "#F97316"];

const RankBadge = ({ rank }) => (
    <div
        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black text-white flex-shrink-0 shadow"
        style={{ background: RANK_GRADIENTS[rank - 1] || "linear-gradient(135deg, #374151, #6B7280)" }}
    >
        {rank}
    </div>
);

const Bar = ({ pct, gradient }) => (
    <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, background: gradient, transition: "width 0.4s ease" }} />
    </div>
);

const EmptyState = () => (
    <div className="flex flex-col items-center justify-center py-10 text-gray-300">
        <i className="pi pi-inbox text-4xl mb-2" />
        <span className="text-sm">No data for this period</span>
    </div>
);

export const SalesByProduct = ({ rows = [] }) => {
    const maxRev = Math.max(...rows.map((r) => r.revenue || 0), 1);
    return (
        <div className="space-y-1">
            {rows.length === 0 && <EmptyState />}
            {rows.slice(0, 12).map((r, i) => {
                const p = profitOf(r);
                const pct = Math.round(((r.revenue || 0) / maxRev) * 100);
                return (
                    <div key={i} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-gray-50 transition-colors group">
                        <RankBadge rank={i + 1} />
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-sm truncate">{r.product_name || "Unknown"}</span>
                                <span className="font-black text-sm text-indigo-700 whitespace-nowrap">{Cur(r.revenue)}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                                <Bar pct={pct} gradient="linear-gradient(90deg, #4F46E5, #0EA5E9)" />
                                <span className={`text-xs font-semibold whitespace-nowrap ${p >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                                    GP {Cur(p)}
                                </span>
                            </div>
                            <div className="text-xs text-gray-400 mt-0.5">
                                Qty: {Num(r.quantity)}{r.batchNumber ? ` • Batch: ${r.batchNumber}` : ""}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export const SalesByCategory = ({ rows = [] }) => {
    const total = Math.max(rows.reduce((s, r) => s + (r.revenue || 0), 0), 1);
    return (
        <div className="space-y-2">
            {rows.length === 0 && <EmptyState />}
            {rows.slice(0, 10).map((r, i) => {
                const pct = Math.round(((r.revenue || 0) / total) * 100);
                const color = PALETTE[i % PALETTE.length];
                return (
                    <div key={i} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-gray-50 transition-colors">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: color }} />
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-sm truncate">{r.category || "Uncategorized"}</span>
                                <span className="font-black text-xs whitespace-nowrap" style={{ color }}>{pct}%</span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                                <Bar pct={pct} gradient={color} />
                                <span className="text-xs text-gray-500 whitespace-nowrap">{Cur(r.revenue)}</span>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export const SalesByCustomer = ({ rows = [] }) => {
    const maxSpent = Math.max(...rows.map((r) => r.totalSpent || 0), 1);
    return (
        <div className="space-y-1">
            {rows.length === 0 && <EmptyState />}
            {rows.slice(0, 10).map((r, i) => {
                const pct = Math.round(((r.totalSpent || 0) / maxSpent) * 100);
                return (
                    <div key={i} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-gray-50 transition-colors">
                        <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-black flex-shrink-0 shadow"
                            style={{ background: "linear-gradient(135deg, #0EA5E9, #4F46E5)" }}
                        >
                            {(r.name || "?").charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-sm truncate">{r.name || "Walk-in"}</span>
                                <span className="font-black text-sm text-indigo-700 whitespace-nowrap">{Cur(r.totalSpent)}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                                <Bar pct={pct} gradient="linear-gradient(90deg, #0EA5E9, #4F46E5)" />
                                <span className="text-xs text-gray-400 whitespace-nowrap">{Num(r.transactions)} tx</span>
                            </div>
                            {r.phone && <div className="text-xs text-gray-400">{r.phone}</div>}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export const SalesByStaff = ({ rows = [] }) => {
    const maxSales = Math.max(...rows.map((r) => r.netSales || 0), 1);
    const STAFF_COLORS = ["#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#8B5CF6", "#EF4444", "#06B6D4", "#F97316"];
    return (
        <div className="space-y-2">
            {rows.length === 0 && <EmptyState />}
            {rows.slice(0, 8).map((r, i) => {
                const pct = Math.round(((r.netSales || 0) / maxSales) * 100);
                const color = STAFF_COLORS[i % STAFF_COLORS.length];
                return (
                    <div key={i} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-gray-50 transition-colors">
                        <div
                            className="w-9 h-9 rounded-full flex items-center justify-center text-white font-black text-sm flex-shrink-0 shadow"
                            style={{ background: `linear-gradient(135deg, ${color}, ${color}88)` }}
                        >
                            {(r.name || "?").charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-sm truncate">{r.name || "Unknown"}</span>
                                <span className="font-black text-sm whitespace-nowrap" style={{ color }}>{Cur(r.netSales)}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                                <Bar pct={pct} gradient={color} />
                                <span className="text-xs text-gray-400 whitespace-nowrap">{Num(r.transactions)} tx • {Num(r.items)} items</span>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
