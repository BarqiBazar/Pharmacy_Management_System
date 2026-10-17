import { useState, useEffect, useContext, useRef } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { InputText } from "primereact/inputtext";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { Card } from "primereact/card";
import { Chart } from "primereact/chart";
import { Badge } from "primereact/badge";
import { Avatar } from "primereact/avatar";
import { Chip } from "primereact/chip";
import { Panel } from "primereact/panel";
import { Toast } from "primereact/toast";
import { Skeleton } from "primereact/skeleton";
import { OverlayPanel } from "primereact/overlaypanel";

import { useStockHistory } from "../hooks/useStock";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { stockActionLabel } from "@/utils/stockHistoryLabel";
import { useDebounce } from "@/hooks/useDebounce";

export const StockHistoryDashboard = ({ userPermissions, isAdmin }) => {
    const { showGlobalToast } = useContext(GlobalToastContext);
    const toast = useRef(null);

    const [history, setHistory] = useState([]);
    const [historyCount, setHistoryCount] = useState(0);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(false);
    const [statsLoading, setStatsLoading] = useState(false);

    // Pagination and filtering
    const [first, setFirst] = useState(0);
    const [rows, setRows] = useState(10);
    const [sortField, setSortField] = useState('createdAt');
    const [sortOrder, setSortOrder] = useState(-1);
    const [globalFilter, setGlobalFilter] = useState("");
    const [actionFilter, setActionFilter] = useState("");
    const [startDate, setStartDate] = useState(null);
    const [endDate, setEndDate] = useState(null);
    const [selectedUser, setSelectedUser] = useState("");

    const { getHistory, getHistoryStats, isLoading } = useStockHistory();
    const debouncedFilter = useDebounce(globalFilter, 500);

    // Action type options
    const actionOptions = [
        { label: "All Actions", value: "" },
        { label: "Sale", value: "SALE" },
        { label: "Created", value: "CREATE" },
        { label: "Updated", value: "UPDATE" },
        { label: "Stock Adjusted", value: "STOCK_ADJUSTMENT" },
        { label: "Price Updated", value: "PRICE_UPDATE" },
        { label: "Expiry Updated", value: "EXPIRY_UPDATE" },
        { label: "Batch Updated", value: "BATCH_UPDATE" },
        { label: "Status Changed", value: "STATUS_CHANGE" },
        { label: "Bulk STOCK", value: "BULK_STOCK" },
        { label: "Refund", value: "REFUND_IN" },
        { label: "Deleted", value: "DELETE" }
    ];

    useEffect(() => {
        loadHistory();
        loadStats();
    }, []);

    const loadHistory = async (page = 0, rowsPerPage = rows, overrides = {}) => {
        try {
            setLoading(true);
            const effectiveFilter     = overrides.filter      !== undefined ? overrides.filter      : debouncedFilter;
            const effectiveAction     = overrides.actionFilter !== undefined ? overrides.actionFilter : actionFilter;
            const effectiveStartDate  = overrides.startDate    !== undefined ? overrides.startDate    : startDate;
            const effectiveEndDate    = overrides.endDate      !== undefined ? overrides.endDate      : endDate;
            const effectiveUser       = overrides.selectedUser !== undefined ? overrides.selectedUser : selectedUser;

            const startDateStr = effectiveStartDate ? effectiveStartDate.toISOString().split('T')[0] : '';
            const endDateStr   = effectiveEndDate   ? effectiveEndDate.toISOString().split('T')[0]   : '';

            const response = await getHistory(
                page,
                rowsPerPage,
                sortField,
                sortOrder,
                effectiveFilter,
                effectiveAction,
                '',
                startDateStr,
                endDateStr,
                effectiveUser
            );

            setHistory(response?.history || []);
            setHistoryCount(response?.historyCount || 0);
        } catch (error) {
            console.error("Error loading history:", error);
            showGlobalToast({
                severity: "error",
                summary: "Error",
                detail: "Failed to load stock history",
                life: 3000,
            });
        } finally {
            setLoading(false);
        }
    };

    const loadStats = async () => {
        try {
            setStatsLoading(true);
            const response = await getHistoryStats();
            setStats(response);
        } catch (error) {
            console.error("Error loading stats:", error);
        } finally {
            setStatsLoading(false);
        }
    };

    const onPageChange = (event) => {
        const pageIndex = event.first / event.rows;
        setFirst(event.first);
        setRows(event.rows);
        loadHistory(pageIndex, event.rows);
    };

    const onSort = (event) => {
        setSortField(event.sortField);
        setSortOrder(event.sortOrder);
        setFirst(0);
        loadHistory(0, rows);
    };

    const clearFilters = () => {
        setGlobalFilter("");
        setActionFilter("");
        setStartDate(null);
        setEndDate(null);
        setSelectedUser("");
        setFirst(0);
        loadHistory(0, rows, { filter: '', actionFilter: '', startDate: null, endDate: null, selectedUser: '' });
    };

    const exportData = () => {
        // Implementation for exporting data
        showGlobalToast({
            severity: "info",
            summary: "Export",
            detail: "Export functionality to be implemented",
            life: 3000,
        });
    };

    // Template functions
    const getActionSeverity = (action) => {
        const severityMap = {
            'CREATE': 'success',
            'UPDATE': 'info',
            'SALE': 'secondary',
            'STOCK_ADJUSTMENT': 'warning',
            'PRICE_UPDATE': 'info',
            'EXPIRY_UPDATE': 'warning',
            'BATCH_UPDATE': 'info',
            'STATUS_CHANGE': 'warning',
            'BULK_STOCK': 'warning',
            'REFUND_IN': 'help',
            'DELETE': 'danger'
        };
        return severityMap[action] || 'info';
    };

    const getActionIcon = (action) => {
        const iconMap = {
            'CREATE': 'pi-plus',
            'UPDATE': 'pi-pencil',
            'SALE': 'pi-shopping-cart',
            'STOCK_ADJUSTMENT': 'pi-sort-numeric-up-alt',
            'PRICE_UPDATE': 'pi-dollar',
            'EXPIRY_UPDATE': 'pi-calendar',
            'BATCH_UPDATE': 'pi-tag',
            'STATUS_CHANGE': 'pi-circle',
            'BULK_STOCK': 'pi-list',
            'DELETE': 'pi-trash',
            'REFUND_IN': 'pi-replay',
        };
        return iconMap[action] || 'pi-info-circle';
    };

    const formatDateTime = (dateString) => {
        return new Date(dateString).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    };

    const actionBodyTemplate = (rowData) => (
        <Tag
            value={stockActionLabel(rowData)}
            severity={getActionSeverity(rowData.action)}
            icon={`pi ${getActionIcon(rowData.action)}`}
        />
    );

    const userBodyTemplate = (rowData) => (
        <div className="flex align-items-center gap-2">
            <Avatar
                label={rowData.performedBy?.username?.charAt(0)?.toUpperCase() || 'U'}
                size="small"
                shape="circle"
            />
            <div>
                <div className="font-semibold text-sm">{rowData.performedBy?.username || 'Unknown'}</div>
                <div className="text-xs text-muted-color">{rowData.performedBy?.role || ''}</div>
            </div>
        </div>
    );

    const changesBodyTemplate = (rowData) => {
        if (!rowData.changes || Object.keys(rowData.changes).length === 0) {
            return <span className="text-muted-color">No changes</span>;
        }

        const fields = Object.keys(rowData.changes);
        const shownFields = fields.slice(0, 2);
        const hiddenFields = fields.slice(2);

        let op; // overlay ref

        const renderDetail = (field, val) => {
            if (rowData.action === "REFUND_IN") {
                // Custom handling for refunds
                if (field === "refundQty" && val > 0) {
                    return <div key={field}>Refunded: <strong>{val}</strong> pack(s)</div>;
                }
                if (field === "refundSubUnits" && val > 0) {
                    return <div key={field}>Refunded: <strong>{val}</strong> piece(s)</div>;
                }
                if (field === "batchNumber" || field === "unitType") {
                    return <div key={field}>{field}: <strong>{val}</strong></div>;
                }
                return null;
            }

            // Default: old → new
            if (val && typeof val === "object" && "old" in val && "new" in val) {
                return (
                    <div key={field}>
                        {field}: <span className="line-through text-red-500">{val.old ?? "N/A"}</span> →{" "}
                        <span className="text-green-600">{val.new ?? "N/A"}</span>
                    </div>
                );
            }
            return <div key={field}>{field}: {String(val)}</div>;
        };

        return (
            <div className="flex flex-wrap gap-1">
                {/* Always show count badge */}
                <Badge value={`${fields.length} changes`} severity="info" />

                {/* Show up to 2 tags */}
                {shownFields.map((field) => (
                    <Chip key={field} label={field} className="text-xs" />
                ))}

                {/* Show "+N more" as clickable chip */}
                {hiddenFields.length > 0 && (
                    <>
                        <Chip
                            label={`+${hiddenFields.length} more`}
                            className="text-xs cursor-pointer"
                            onClick={(e) => op.toggle(e)}
                        />
                        <OverlayPanel ref={(el) => (op = el)}>
                            <div className="text-sm space-y-1">
                                {hiddenFields.map((field) =>
                                    renderDetail(field, rowData.changes[field])
                                )}
                            </div>
                        </OverlayPanel>
                    </>
                )}
            </div>
        );
    };

    const stockInfoTemplate = (rowData) => (
        <div>
            <div className="font-semibold">{rowData.stock_snapshot?.product?.name || 'Unknown Product'}</div>
            <div className="text-sm text-muted-color">
                Batch: {rowData.stock_snapshot?.batchNumber || 'N/A'} |
                Stock: {rowData.stock_snapshot?.totalStock || 0}
            </div>
        </div>
    );

    // Stats card templates
    const renderStatsCards = () => {
        if (statsLoading || !stats) {
            return (
                <div className="grid mb-4">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="col-12 md:col-6 lg:col-3">
                            <Card className="h-full">
                                <Skeleton height="80px" />
                            </Card>
                        </div>
                    ))}
                </div>
            );
        }

        return (
            <div className="flex mb-4 gap-4">
                <div className = "w-full">
                    <Card className="h-full bg-blue-50 border-blue-200">
                        <div className="flex align-items-center">
                            <div className="flex-1">
                                <div className="text-2xl font-bold text-blue-600">{stats.total_entries}</div>
                                <div className="text-blue-500">Total History Entries</div>
                            </div>
                            <i className="pi pi-history text-3xl text-blue-400"></i>
                        </div>
                    </Card>
                </div>

                <div className = "w-full">
                    <Card className="h-full bg-green-50 border-green-200">
                        <div className="flex align-items-center">
                            <div className="flex-1">
                                <div className="text-2xl font-bold text-green-600">
                                    {stats.actions?.STOCK_ADJUSTMENT || 0}
                                </div>
                                <div className="text-green-500">Stock Adjustments</div>
                            </div>
                            <i className="pi pi-sort-numeric-up-alt text-3xl text-green-400"></i>
                        </div>
                    </Card>
                </div>

                <div className = "w-full">
                    <Card className="h-full bg-orange-50 border-orange-200">
                        <div className="flex align-items-center">
                            <div className="flex-1">
                                <div className="text-2xl font-bold text-orange-600">
                                    {stats.actions?.CREATE || 0}
                                </div>
                                <div className="text-orange-500">Items Created</div>
                            </div>
                            <i className="pi pi-plus text-3xl text-orange-400"></i>
                        </div>
                    </Card>
                </div>

                <div className = "w-full">
                    <Card className="h-full bg-purple-50 border-purple-200">
                        <div className="flex align-items-center">
                            <div className="flex-1">
                                <div className="text-2xl font-bold text-purple-600">
                                    {stats.actions?.REFUND_IN || 0}
                                </div>
                                <div className="text-purple-500">Items Refund</div>
                            </div>
                            <i className="pi pi-replay text-3xl text-purple-400"></i>
                        </div>
                    </Card>
                </div>

                <div className = "w-full">
                    <Card className="h-full bg-red-50 border-red-200">
                        <div className="flex align-items-center">
                            <div className="flex-1">
                                <div className="text-2xl font-bold text-red-600">
                                    {stats.actions?.DELETE || 0}
                                </div>
                                <div className="text-red-500">Items Deleted</div>
                            </div>
                            <i className="pi pi-trash text-3xl text-red-400"></i>
                        </div>
                    </Card>
                </div>
            </div>
        );
    };

    // Chart data for actions
    const getChartData = () => {
        if (!stats?.actions) return null;

        const labels = Object.keys(stats.actions);
        const data = Object.values(stats.actions);
        const colors = [
            '#10B981', '#3B82F6', '#F59E0B', '#EF4444',
            '#8B5CF6', '#06B6D4', '#84CC16', '#F97316'
        ];

        return {
            labels,
            datasets: [
                {
                    data,
                    backgroundColor: colors.slice(0, labels.length),
                    borderColor: colors.slice(0, labels.length),
                    borderWidth: 2
                }
            ]
        };
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'right'
            }
        }
    };

    const toolbarEnd = (
        <div className="flex gap-2">
            <Button
                label="Clear Filters"
                icon="pi pi-filter-slash"
                severity="secondary"
                outlined
                onClick={clearFilters}
                size="small"
            />
            <Button
                label="Export"
                icon="pi pi-download"
                onClick={exportData}
                size="small"
            />
        </div>
    );

    return (
        <div className="stock-history-dashboard">
            <Toast ref={toast} />

            {/* Stats Cards */}
            {renderStatsCards()}

            {/* Charts Row */}
            {stats && (
                <div className="grid grid-cols-12 gap-4 mb-4">
                    <div className="col-span-6">
                        <Card title="Recent Activity" className="h-full">
                            {stats?.recent_activity?.length > 0 ? (
                                <div className="timeline-container" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                                    {stats.recent_activity.map((activity, index) => (
                                        <div key={index} className="flex align-items-center gap-3 mb-3 pb-3 border-bottom-1 surface-border">
                                            <Tag
                                                value={activity.action}
                                                severity={getActionSeverity(activity.action)}
                                                icon={`pi ${getActionIcon(activity.action)}`}
                                            />
                                            <div className="flex-1">
                                                <div className="font-semibold">
                                                    {activity.stock_snapshot?.product?.name||activity.changes?.product?.name|| 'Unknown Product'}
                                                </div>
                                                <div className="text-sm text-muted-color">
                                                    by {activity.performedBy?.username} • {formatDateTime(activity.createdAt)}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center text-muted-color">No recent activity</div>
                            )}
                        </Card>
                    </div>

                    <div className="col-span-6">
                        <Card title="Actions Distribution" className="h-full">
                            {getChartData() ? (
                                <Chart
                                    type="doughnut"
                                    data={getChartData()}
                                    options={chartOptions}
                                    style={{ height: '250px' }}
                                />
                            ) : (
                                <div className="text-center text-muted-color">No data available</div>
                            )}
                        </Card>
                    </div>
                </div>
            )}

            { /* Filters Panel */}
            <Panel header="Filters" toggleable collapsed className="mb-4">
                <div className="grid grid-cols-12 gap-4">
                    <div className="col-span-2">
                        <label className="block text-sm font-medium mb-1">Search</label>
                        <InputText
                            value={globalFilter}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            placeholder="Search history..."
                            className="w-full"
                        />
                    </div>

                    <div className="col-span-2">
                        <label className="block text-sm font-medium mb-1">Action Type</label>
                        <Dropdown
                            value={actionFilter}
                            onChange={(e) => setActionFilter(e.value)}
                            options={actionOptions}
                            placeholder="All Actions"
                            className="w-full"
                        />
                    </div>

                    <div className="col-span-2">
                        <label className="block text-sm font-medium mb-1">Start Date</label>
                        <Calendar
                            value={startDate}
                            onChange={(e) => setStartDate(e.value)}
                            placeholder="Start Date"
                            className="w-full"
                            showButtonBar
                        />
                    </div>

                    <div className="col-span-2">
                        <label className="block text-sm font-medium mb-1">End Date</label>
                        <Calendar
                            value={endDate}
                            onChange={(e) => setEndDate(e.value)}
                            placeholder="End Date"
                            className="w-full"
                            showButtonBar
                        />
                    </div>

                    <div className="col-span-4 flex align-items-end gap-2">
                        <Button
                            label="Apply Filters"
                            icon="pi pi-filter"
                            onClick={() => loadHistory()}
                            className="w-full"
                            size="small"
                        />
                        <Button
                            label="Clear"
                            icon="pi pi-filter-slash"
                            onClick={clearFilters}
                            className="w-full"
                            severity="secondary"
                            outlined
                            size="small"
                        />
                    </div>
                </div>
            </Panel>

            {/* History Data Table */}
            <Card title={`History Records (${historyCount})`}>
                <DataTable
                    value={history}
                    paginator
                    rows={rows}
                    rowsPerPageOptions={[10, 25, 50, 100]}
                    totalRecords={historyCount}
                    first={first}
                    loading={loading || isLoading}
                    onPage={onPageChange}
                    onSort={onSort}
                    sortField={sortField}
                    sortOrder={sortOrder}
                    lazy
                    showGridlines
                    size="small"
                    stripedRows
                >
                    <Column
                        field="createdAt"
                        header="Date/Time"
                        body={(rowData) => formatDateTime(rowData.createdAt)}
                        sortable
                        style={{ width: '150px' }}
                    />

                    <Column
                        field="action"
                        header="Action"
                        body={actionBodyTemplate}
                        sortable
                        style={{ width: '120px' }}
                    />

                    <Column
                        header="Stock Item"
                        body={stockInfoTemplate}
                        style={{ minWidth: '200px' }}
                    />

                    <Column
                        header="User"
                        body={userBodyTemplate}
                        style={{ width: '150px' }}
                    />

                    <Column
                        header="Changes"
                        body={changesBodyTemplate}
                        style={{ width: '200px' }}
                    />

                    <Column
                        field="reason"
                        header="Reason"
                        body={(rowData) => rowData.reason || 'N/A'}
                        style={{ minWidth: '150px' }}
                    />
                </DataTable>
            </Card>
        </div>
    );
};