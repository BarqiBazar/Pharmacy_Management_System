const Cur = (n) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(n || 0);
const Num = (n) => new Intl.NumberFormat("en-PK").format(Number(n || 0));

const MetricCard = ({ icon, label, value, sub, bg, border, iconColor, valueColor }) => (
    <div className={`rounded-xl p-4 flex flex-col gap-1 border ${bg} ${border}`}>
        <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</span>
            <i className={`pi ${icon} text-xl ${iconColor}`} />
        </div>
        <div className={`text-xl font-black leading-tight mt-1 ${valueColor}`}>{value}</div>
        {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
    </div>
);

export const KpiStrip = ({ metrics }) => {
    const m = metrics || {};
    const {
        totalSalesRevenue = 0,
        totalDiscount = 0,
        refundRevenue = 0,
        crossPeriodRefundRevenue = 0,
        netSales = 0,
        cogs = 0,
        grossProfit = 0,
        marginPct = 0,
        numberOfTransactions = 0,
        averageTransactionValue = 0,
        totalItemsSold = 0,
        refundQty = 0,
    } = m;

    return (
        <div className="space-y-4">
            {/* HERO — white card with blue accent */}
            <div className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div>
                        <div className="text-xs uppercase tracking-widest text-blue-400 font-semibold mb-2 flex items-center gap-2">
                            <i className="pi pi-chart-line text-blue-400" />
                            Total Net Sales — Selected Range
                        </div>
                        <div className="text-5xl font-black text-blue-700 leading-none">
                            {Cur(netSales)}
                        </div>
                        <div className="text-sm text-gray-400 mt-2 flex items-center gap-3">
                            <span><i className="pi pi-receipt mr-1 text-blue-300" />{Num(numberOfTransactions)} transactions</span>
                            <span className="text-gray-200">|</span>
                            <span><i className="pi pi-tag mr-1 text-blue-300" />{Num(totalItemsSold)} items</span>
                        </div>
                    </div>
                    <div className="flex gap-8">
                        <div className="text-right">
                            <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Gross Profit</div>
                            <div className="text-3xl font-black text-green-600">{Cur(grossProfit)}</div>
                            <div className="text-xs text-gray-400 mt-1">{marginPct}% margin</div>
                        </div>
                        <div className="text-right">
                            <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Avg. Ticket</div>
                            <div className="text-3xl font-black text-blue-500">{Cur(averageTransactionValue)}</div>
                            <div className="text-xs text-gray-400 mt-1">per transaction</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 10-tile KPI grid — light tinted cards, app-style */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <MetricCard icon="pi-shopping-cart" label="Gross Sales" value={Cur(totalSalesRevenue)}
                    bg="bg-blue-50" border="border-blue-200" iconColor="text-blue-400" valueColor="text-blue-700" />
                <MetricCard icon="pi-percentage" label="Discounts" value={Cur(totalDiscount)}
                    bg="bg-amber-50" border="border-amber-200" iconColor="text-amber-400" valueColor="text-amber-700" />
                <MetricCard icon="pi-replay" label="Returns" value={Cur(refundRevenue)}
                    sub={`${Num(refundQty)} units returned`}
                    bg="bg-purple-50" border="border-purple-200" iconColor="text-purple-400" valueColor="text-purple-700" />
                <MetricCard icon="pi-box" label="COGS" value={Cur(cogs)}
                    bg="bg-gray-50" border="border-gray-200" iconColor="text-gray-400" valueColor="text-gray-700" />
                <MetricCard icon="pi-chart-bar" label="Net Sales" value={Cur(netSales)}
                    bg="bg-blue-50" border="border-blue-200" iconColor="text-blue-400" valueColor="text-blue-700" />

                <MetricCard icon="pi-users" label="Transactions" value={Num(numberOfTransactions)}
                    bg="bg-green-50" border="border-green-200" iconColor="text-green-500" valueColor="text-green-700" />
                <MetricCard icon="pi-credit-card" label="Avg. Tx Value" value={Cur(averageTransactionValue)}
                    bg="bg-blue-50" border="border-blue-100" iconColor="text-blue-300" valueColor="text-blue-600" />
                <MetricCard icon="pi-tag" label="Items Sold" value={Num(totalItemsSold)}
                    bg="bg-orange-50" border="border-orange-200" iconColor="text-orange-400" valueColor="text-orange-700" />
                <MetricCard icon="pi-dollar" label="Gross Profit" value={Cur(grossProfit)}
                    bg="bg-green-50" border="border-green-200" iconColor="text-green-500" valueColor="text-green-700" />
                <MetricCard
                    icon="pi-chart-pie" label="Margin %" value={`${marginPct}%`}
                    bg={grossProfit >= 0 ? "bg-green-50" : "bg-red-50"}
                    border={grossProfit >= 0 ? "border-green-200" : "border-red-200"}
                    iconColor={grossProfit >= 0 ? "text-green-500" : "text-red-400"}
                    valueColor={grossProfit >= 0 ? "text-green-700" : "text-red-600"}
                />
            </div>

            {crossPeriodRefundRevenue > 0 && (
                <div className="flex items-start gap-3 px-4 py-3 rounded-xl border border-amber-200 bg-amber-50">
                    <i className="pi pi-exclamation-triangle text-amber-500 mt-0.5" />
                    <div className="text-sm text-amber-800">
                        <b>{Cur(crossPeriodRefundRevenue)}</b> of refunds were for sales <b>outside</b> this window (cross-period).
                        Excluded from Net Sales to keep the math clean.
                    </div>
                </div>
            )}
        </div>
    );
};
