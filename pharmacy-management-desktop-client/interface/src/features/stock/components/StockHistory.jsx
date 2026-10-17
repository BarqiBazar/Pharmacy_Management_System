import { useState, useEffect, useContext } from "react";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { Timeline } from "primereact/timeline";
import { Card } from "primereact/card";
import { TabView, TabPanel } from "primereact/tabview";
import { InputText } from "primereact/inputtext";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { Badge } from "primereact/badge";
import { Avatar } from "primereact/avatar";
import { Chip } from "primereact/chip";
import { ProgressSpinner } from "primereact/progressspinner";
import { ScrollPanel } from "primereact/scrollpanel";
import { OverlayPanel } from "primereact/overlaypanel";

import { useStockHistory } from "../hooks/useStock";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { stockActionLabel } from "@/utils/stockHistoryLabel";
import { StockHistoryDashboard } from "./StockHistoryDashboard";

export const StockHistory = ({ visible, onHide, stockId, stockData }) => {
    const { showGlobalToast } = useContext(GlobalToastContext);

    const [history, setHistory] = useState([]);
    const [historyCount, setHistoryCount] = useState(0);
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState(stockId ? 1 : 0);

    // Pagination and filtering for general history
    const [first, setFirst] = useState(0);
    const [rows, setRows] = useState(25);
    const [globalFilter, setGlobalFilter] = useState("");
    const [actionFilter, setActionFilter] = useState("");
    const [startDate, setStartDate] = useState(null);
    const [endDate, setEndDate] = useState(null);

    const { getHistory, getHistoryByStockId, isLoading } = useStockHistory();

    // Action type options for dropdown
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
        { label: "Bulk Stock", value: "BULK_STOCK" },
        { label: "Refund", value: "REFUND_IN" },
        { label: "Deleted", value: "DELETE" },
    ];

    useEffect(() => {
        if (visible && stockId) {
            loadStockHistory();
        }
    }, [visible, stockId]);

    const loadStockHistory = async (page = 0, rowsPerPage = rows) => {
        try {
            setLoading(true);
            const response = await getHistoryByStockId(stockId, page, rowsPerPage);
            setHistory(response?.history || []);
            setHistoryCount(response?.historyCount || 0);
        } catch (error) {
            console.error("Error loading stock history:", error);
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

    const loadAllHistory = async (page = 0, rowsPerPage = rows, overrides = {}) => {
        try {
            setLoading(true);
            const effectiveFilter  = overrides.filter      !== undefined ? overrides.filter      : globalFilter;
            const effectiveAction  = overrides.actionFilter !== undefined ? overrides.actionFilter : actionFilter;
            const effectiveStart   = overrides.startDate    !== undefined ? overrides.startDate    : startDate;
            const effectiveEnd     = overrides.endDate      !== undefined ? overrides.endDate      : endDate;

            const startDateStr = effectiveStart ? effectiveStart.toISOString().split('T')[0] : '';
            const endDateStr   = effectiveEnd   ? effectiveEnd.toISOString().split('T')[0]   : '';

            const response = await getHistory(
                page,
                rowsPerPage,
                'createdAt',
                -1,
                effectiveFilter,
                effectiveAction,
                '',
                startDateStr,
                endDateStr
            );
            setHistory(response?.history || []);
            setHistoryCount(response?.historyCount || 0);
        } catch (error) {
            console.error("Error loading history:", error);
            showGlobalToast({
                severity: "error",
                summary: "Error",
                detail: "Failed to load history",
                life: 3000,
            });
        } finally {
            setLoading(false);
        }
    };

    const handleTabChange = (e) => {
        setActiveTab(e.index);
        setFirst(0);
        if (e.index === 0 && stockId) {
            loadStockHistory();
        } else if (e.index === 1) {
            loadAllHistory();
        }
    };

    const onPageChange = (event) => {
        const pageIndex = event.first / event.rows;
        setFirst(event.first);
        setRows(event.rows);

        if (activeTab === 0) {
            loadStockHistory(pageIndex, event.rows);
        } else {
            loadAllHistory(pageIndex, event.rows);
        }
    };

    const applyFilters = () => {
        setFirst(0);
        loadAllHistory();
    };

    const clearFilters = () => {
        setGlobalFilter("");
        setActionFilter("");
        setStartDate(null);
        setEndDate(null);
        setFirst(0);
        loadAllHistory(0, rows, { filter: '', actionFilter: '', startDate: null, endDate: null });
    };

    // Action severity mapping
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
            'DELETE': 'danger',
            'REFUND_IN': 'help'
        };
        return severityMap[action] || 'info';
    };

    // Get action icon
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
                <div className="font-semibold">{rowData.performedBy?.username || 'Unknown'}</div>
                <div className="text-sm text-muted-color">{rowData.performedBy?.role || ''}</div>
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

    const timelineItemTemplate = (item) => {
        const { action, changes = {}, stock_snapshot } = item;

        return (
            <Card className="mb-3 text-start">
                <div className="flex justify-content-between align-items-start mb-2">
                    <div className="flex align-items-center gap-2">
                        <Tag
                            value={action}
                            severity={getActionSeverity(action)}
                            icon={`pi ${getActionIcon(action)}`}
                        />
                        <span className="font-semibold">{item.performedBy?.username || "Unknown User"}</span>
                    </div>
                    <small className="text-muted-color">{formatDateTime(item.createdAt)}</small>
                </div>

                {/* Reason */}
                {item.reason && (
                    <div className="mb-2">
                        <strong>Reason:</strong> {item.reason}
                    </div>
                )}

                {/* Changes */}
                {changes && Object.keys(changes).length > 0 && (
                    <div className="mt-2">
                        <strong>Details:</strong>
                        <div className="grid mt-1">
                            {action === "REFUND_IN" ? (
                                <div className="col-12 mb-1">
                                    <div className="p-3 border-round bg-blue-50">
                                        {/* Product name */}
                                        <div className="font-semibold text-blue-800 mb-1">
                                            {stock_snapshot?.product?.name || "Unknown Product"}
                                        </div>

                                        {/* Quantity refunded */}
                                        {changes.refundQty > 0 && (
                                            <div className="text-sm">
                                                Refunded:{" "}
                                                <span className="font-semibold text-blue-700">
                                                    {changes.refundQty}
                                                </span>{" "}
                                                pack(s)
                                            </div>
                                        )}
                                        {changes.refundSubUnits > 0 && (
                                            <div className="text-sm">
                                                Refunded:{" "}
                                                <span className="font-semibold text-blue-700">
                                                    {changes.refundSubUnits}
                                                </span>{" "}
                                                piece(s)
                                            </div>
                                        )}

                                        {/* Batch & unit type */}
                                        <div className="text-xs text-gray-600 mt-1">
                                            Batch: <span className="font-medium">{changes.batchNumber || "N/A"}</span>
                                            {" | "}
                                            Unit Type: <span className="font-medium">{changes.unitType || "N/A"}</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                // Default renderer for non-refund changes
                                Object.entries(changes).map(([field, val]) => {
                                    if (val && typeof val === "object" && "old" in val && "new" in val) {
                                        return (
                                            <div key={field} className="col-6 mb-1">
                                                <div className="p-2 border-round bg-gray-50">
                                                    <div className="font-semibold text-sm">{field}</div>
                                                    <div className="text-xs">
                                                        <span className="text-red-500">{val.old ?? "N/A"}</span>
                                                        <span className="mx-1">→</span>
                                                        <span className="text-green-600">{val.new ?? "N/A"}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    }
                                    return null;
                                })
                            )}
                        </div>
                    </div>
                )}
            </Card>
        );
    };

    const renderFilterSection = () => (
        <div className="grid grid-cols-12 mb-3 gap-4">
            {/* First Row */}
            <div className="col-span-2">
                <InputText
                    value={globalFilter}
                    onChange={(e) => setGlobalFilter(e.target.value)}
                    placeholder="Search..."
                    className="w-full"
                />
            </div>
            <div className="col-span-2">
                <Dropdown
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.value)}
                    options={actionOptions}
                    placeholder="Filter by Action"
                    className="w-full"
                />
            </div>

            {/* Second Row */}
            <div className="col-span-2">
                <Calendar
                    value={startDate}
                    onChange={(e) => setStartDate(e.value)}
                    placeholder="Start Date"
                    className="w-full"
                    showButtonBar
                />
            </div>
            <div className="col-span-2">
                <Calendar
                    value={endDate}
                    onChange={(e) => setEndDate(e.value)}
                    placeholder="End Date"
                    className="w-full"
                    showButtonBar
                />
            </div>

            {/* Last Row - Buttons */}
            <div className="col-span-4 flex gap-2 justify-content-center">
                <Button
                    label="Apply"
                    icon="pi pi-filter"
                    size="small"
                    onClick={applyFilters}
                />
                <Button
                    label="Clear"
                    icon="pi pi-filter-slash"
                    size="small"
                    severity="secondary"
                    onClick={clearFilters}
                />
            </div>
        </div>
    );

    const dialogHeader = (
        <div className="flex align-items-center gap-2">
            <i className="pi pi-history text-xl"></i>
            <span>Stock History</span>
            {stockData && (
                <Chip label={stockData.product?.name || 'Unknown Product'} />
            )}
        </div>
    );

    return (
      

            <TabView activeIndex={activeTab} onTabChange={handleTabChange}>
                <TabPanel header="Full History Dashboard">
                    <div style={{ minHeight: "70vh" }}>
                        <StockHistoryDashboard
                            userPermissions={{ canExport: true, canViewAll: true }}
                            isAdmin={true}
                        />
                    </div>
                </TabPanel>

                {/* Table View for all history */}
                <TabPanel header="All History" leftIcon="pi pi-table mr-2">
                    {renderFilterSection()}

                    <DataTable
                        value={history}
                        paginator
                        rows={rows}
                        rowsPerPageOptions={[10, 25, 50, 100]}
                        totalRecords={historyCount}
                        first={first}
                        loading={loading || isLoading}
                        onPage={onPageChange}
                        lazy
                        showGridlines
                        size="small"
                    >
                        <Column
                            field="createdAt"
                            header="Date/Time"
                            body={(rowData) => formatDateTime(rowData.createdAt)}
                            style={{ width: '150px' }}
                        />
                        <Column
                            field="action"
                            header="Action"
                            body={actionBodyTemplate}
                            style={{ width: '120px' }}
                        />
                        <Column
                            header="Product"
                            body={(rowData) => rowData.stock_snapshot?.product?.name ||rowData.changes?.product?.name|| 'Unknown'}
                            style={{ width: '200px' }}
                        />
                        <Column
                            header="Batch"
                            body={(rowData) => rowData.stock_snapshot?.batchNumber || 'N/A'}
                            style={{ width: '100px' }}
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
                        />
                    </DataTable>
                </TabPanel>
            </TabView>
     
    );
};