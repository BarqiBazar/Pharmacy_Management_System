import { StockHistoryDashboard } from "../../features/stock/components/StockHistoryDashboard"

const FullHistory = () => {
  return (
    <div className="p-4">
      <StockHistoryDashboard userPermissions={{ canExport: true, canViewAll: true }} isAdmin={true} />
    </div>
  )
}

export default FullHistory