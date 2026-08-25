import { useState, useEffect, useContext } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Tag } from "primereact/tag";
import { InputText } from "primereact/inputtext";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";

import { useRefund } from "../hooks/useRefund";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";

export const RefundManagement = () => {
    const { showGlobalToast } = useContext(GlobalToastContext);
    const { listRefunds, voidRefund, isLoading } = useRefund();

    // State
    const [refunds, setRefunds] = useState([]);
    const [totalRefunds, setTotalRefunds] = useState(0);
    const [summary, setSummary] = useState({ totalAmount: 0 });
    const [selectedRefund, setSelectedRefund] = useState(null);
    const [showDetails, setShowDetails] = useState(false);

    // Filters and pagination
    const [first, setFirst] = useState(0);
    const [rows, setRows] = useState(10);
    const [sortField, setSortField] = useState("createdAt");
    const [sortOrder, setSortOrder] = useState(-1);
    const [globalFilterValue, setGlobalFilterValue] = useState("");
    const [dateRange, setDateRange] = useState([null, null]);
    const [methodFilter, setMethodFilter] = useState("");

    const debouncedFilterValue = useDebounce(globalFilterValue, 500);

    // Load refunds
    const loadRefunds = async () => {
        try {
            const params = {
                page: Math.floor(first / rows),
                rows,
                sortField,
                sortOrder: sortOrder === 1 ? "1" : "-1",
                filter: debouncedFilterValue,
            };

            // Add date range if selected
            if (dateRange[0] && dateRange[1]) {
                params.startDate = dateRange[0].toISOString();
                params.endDate = dateRange[1].toISOString();
            }

            // Add method filter
            if (methodFilter) {
                params.method = methodFilter;
            }

            const response = await listRefunds(params);

            setRefunds(response?.refunds || []);
            setTotalRefunds(response?.totalRefunds || 0);
            setSummary(response?.summary || { totalAmount: 0 });
        } catch (error) {
            console.error("Error loading refunds:", error);
            showGlobalToast({
                severity: "error",
                summary: "Error",
                detail: "Failed to load refunds"
            });
        }
    };

    // Effects
    useEffect(() => {
        loadRefunds();
    }, [first, rows, sortField, sortOrder, debouncedFilterValue, dateRange, methodFilter]);

    // Event handlers
    const onPageChange = (event) => {
        setFirst(event.first);
        setRows(event.rows);
    };

    const onSort = (event) => {
        setSortField(event.sortField);
        setSortOrder(event.sortOrder);
    };

    const onGlobalFilterChange = (e) => {
        setGlobalFilterValue(e.target.value);
        setFirst(0);
    };

    const onDateRangeChange = (e) => {
        setDateRange(e.value);
        setFirst(0);
    };

    const onMethodFilterChange = (e) => {
        setMethodFilter(e.value);
        setFirst(0);
    };

    // Void refund
    const handleVoidRefund = (refund) => {
        confirmDialog({
            message: `Are you sure you want to void refund ${refund.refundNumber}? This will reverse the refund and restore inventory.`,
            header: "Confirm Void Refund",
            icon: "pi pi-exclamation-triangle",
            acceptLabel: "Yes, Void",
            rejectLabel: "Cancel",
            acceptClassName: "p-button-danger",
            accept: async () => {
                try {
                    await voidRefund(refund.refundId);
                    showGlobalToast({
                        severity: "success",
                        summary: "Refund Voided",
                        detail: `Refund ${refund.refundNumber} has been voided successfully.`
                    });
                    loadRefunds(); // Reload the data
                } catch (error) {
                    showGlobalToast({
                        severity: "error",
                        summary: "Failed",
                        detail: error.message || "Could not void refund."
                    });
                }
            }
        });
    };

    // Template functions
    const formatCurrency = (amount) => {
        return new Intl.NumberFormat("en-PK", {
            style: "currency",
            currency: "PKR"
        }).format(Number(amount) || 0);
    };

    const formatDate = (dateString) => {
        if (!dateString) return "N/A";
        return new Intl.DateTimeFormat("en-US", {
            year: "numeric",
            month: "short",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        }).format(new Date(dateString));
    };

    const refundNumberTemplate = (rowData) => (
        <div className="flex items-center gap-2">
            <span className="font-medium text-blue-600">{rowData.refundNumber}</span>
            {rowData.voidedAt && (
                <Tag severity="danger" value="VOIDED" className="text-xs" />
            )}
        </div>
    );

    const orderNumberTemplate = (rowData) => (
        <span className="font-medium">{rowData.orderNumber}</span>
    );

    const methodTemplate = (rowData) => {
        const methodColors = {
            cash: "success",
            card: "info",
            bank_transfer: "warning",
            store_credit: "secondary"
        };

        return (
            <Tag
                severity={methodColors[rowData.method] || "secondary"}
                value={rowData.method?.toUpperCase()}
            />
        );
    };

    const amountTemplate = (rowData) => (
        <span className={`font-semibold ${rowData.voidedAt ? 'line-through text-gray-400' : 'text-green-600'}`}>
            {formatCurrency(rowData.refundTotal)}
        </span>
    );

    const dateTemplate = (rowData) => (
        <span className="text-sm">{formatDate(rowData.createdAt)}</span>
    );

    const reasonTemplate = (rowData) => (
        <span className="text-sm" title={rowData.reason}>
            {rowData.reason?.length > 30 ? `${rowData.reason.substring(0, 30)}...` : rowData.reason}
        </span>
    );

    const actionTemplate = (rowData) => (
        <div className="flex items-center gap-2">
            <Button
                icon="pi pi-eye"
                severity="info"
                outlined
                rounded
                size="small"
                tooltip="View Details"
                onClick={() => {
                    setSelectedRefund(rowData);
                    setShowDetails(true);
                }}
            />
            {!rowData.voidedAt && (
                <Button
                    icon="pi pi-ban"
                    severity="danger"
                    outlined
                    rounded
                    size="small"
                    tooltip="Void Refund"
                    onClick={() => handleVoidRefund(rowData)}
                />
            )}
        </div>
    );

    const renderHeader = () => {
        const methodOptions = [
            { label: "All Methods", value: "" },
            { label: "Cash", value: "cash" },
            { label: "Card", value: "card" },
            { label: "Bank Transfer", value: "bank_transfer" },
            { label: "Store Credit", value: "store_credit" }
        ];

        return (
            <div className="space-y-4">
                {/* Title and Summary */}
                <div className="flex justify-between items-start">
                    <div>
                        <h2 className="text-xl font-semibold text-gray-800">Refund Management</h2>
                        <p className="text-sm text-gray-600 mt-1">
                            Total Refunds: {totalRefunds} | Total Amount: {formatCurrency(summary.totalAmount)}
                        </p>
                    </div>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-3 items-center">
                    <IconField iconPosition="left" className="flex-1 min-w-64">
                        <InputIcon className="pi pi-search" />
                        <InputText
                            value={globalFilterValue}
                            onChange={onGlobalFilterChange}
                            placeholder="Search refunds..."
                            className="w-full"
                        />
                    </IconField>

                    <Calendar
                        value={dateRange}
                        onChange={onDateRangeChange}
                        selectionMode="range"
                        placeholder="Select Date Range"
                        showIcon
                        className="w-64"
                    />

                    <Dropdown
                        value={methodFilter}
                        options={methodOptions}
                        onChange={onMethodFilterChange}
                        placeholder="Payment Method"
                        className="w-40"
                    />

                    {(dateRange[0] || methodFilter || globalFilterValue) && (
                        <Button
                            icon="pi pi-filter-slash"
                            label="Clear Filters"
                            outlined
                            onClick={() => {
                                setGlobalFilterValue("");
                                setDateRange([null, null]);
                                setMethodFilter("");
                                setFirst(0);
                            }}
                        />
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="card">
            <ConfirmDialog />

            <DataTable
                value={refunds}
                header={renderHeader()}
                lazy
                first={first}
                rows={rows}
                totalRecords={totalRefunds}
                onPage={onPageChange}
                onSort={onSort}
                sortField={sortField}
                sortOrder={sortOrder}
                loading={isLoading}
                paginator
                rowsPerPageOptions={[10, 25, 50]}
                showGridlines
                emptyMessage="No refunds found"
                rowClassName={(data) => data.voidedAt ? 'opacity-60' : ''}
            >
                <Column
                    body={(rowData, options) => options.rowIndex + first + 1}
                    header="#"
                    style={{ width: "60px" }}
                />
                <Column
                    field="refundNumber"
                    header="Refund No"
                    body={refundNumberTemplate}
                    sortable
                />
                <Column
                    field="orderNumber"
                    header="Order No"
                    body={orderNumberTemplate}
                    sortable
                />
                <Column
                    field="method"
                    header="Method"
                    body={methodTemplate}
                />
                <Column
                    field="refundTotal"
                    header="Amount"
                    body={amountTemplate}
                    sortable
                />
                <Column
                    field="reason"
                    header="Reason"
                    body={reasonTemplate}
                />
                <Column
                    field="createdAt"
                    header="Date"
                    body={dateTemplate}
                    sortable
                />
                <Column
                    header="Actions"
                    body={actionTemplate}
                    style={{ width: "120px" }}
                />
            </DataTable>

            {/* Refund Details Dialog */}
            <Dialog
                header={`Refund Details - ${selectedRefund?.refundNumber || ''}`}
                visible={showDetails}
                onHide={() => setShowDetails(false)}
                style={{ width: "600px", maxWidth: "95vw" }}
                modal
            >
                {selectedRefund && (
                    <div className="space-y-4">
                        {selectedRefund.voidedAt && (
                            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                <div className="flex items-center gap-2">
                                    <i className="pi pi-ban text-red-500"></i>
                                    <span className="font-medium text-red-700">This refund has been voided</span>
                                </div>
                                <div className="text-sm text-red-600 mt-1">
                                    Voided on: {formatDate(selectedRefund.voidedAt)}
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-600">Refund Number</label>
                                <div className="text-lg font-semibold text-blue-600">
                                    {selectedRefund.refundNumber}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-600">Order Number</label>
                                <div className="font-medium">{selectedRefund.orderNumber}</div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-600">Refund Amount</label>
                                <div className="text-lg font-semibold text-green-600">
                                    {formatCurrency(selectedRefund.refundTotal)}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-600">Method</label>
                                <div>{selectedRefund.method?.toUpperCase()}</div>
                            </div>
                            <div className="col-span-2">
                                <label className="block text-sm font-medium text-gray-600">Reason</label>
                                <div className="text-gray-800">{selectedRefund.reason}</div>
                            </div>
                            {selectedRefund.notes && (
                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-gray-600">Notes</label>
                                    <div className="text-gray-800">{selectedRefund.notes}</div>
                                </div>
                            )}
                        </div>

                        {/* Refunded Items */}
                        <div>
                            <h3 className="font-medium text-gray-800 mb-2">Refunded Items</h3>
                            <div className="border rounded overflow-hidden">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="p-2 text-left">Product</th>
                                            <th className="p-2 text-center">Type</th>
                                            <th className="p-2 text-center">Quantity</th>
                                            <th className="p-2 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selectedRefund.items?.map((item, index) => (
                                            <tr key={index} className="border-t">
                                                <td className="p-2">
                                                    <div className="font-medium">{item.product_name}</div>
                                                    {item.batchNumber && (
                                                        <div className="text-xs text-gray-500">
                                                            Batch: {item.batchNumber}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-2 text-center">
                                                    <span className={`px-2 py-1 rounded text-xs ${item.unitType === "product"
                                                            ? "bg-blue-100 text-blue-700"
                                                            : "bg-green-100 text-green-700"
                                                        }`}>
                                                        {item.unitType === "product" ? "Pack" : "Piece"}
                                                    </span>
                                                </td>
                                                <td className="p-2 text-center font-medium">
                                                    {item.unitType === "product" ? item.refundQty : item.refundSubUnits}
                                                </td>
                                                <td className="p-2 text-right font-medium">
                                                    {formatCurrency(item.lineAmount)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <Button
                                label="Close"
                                icon="pi pi-times"
                                onClick={() => setShowDetails(false)}
                            />
                        </div>
                    </div>
                )}
            </Dialog>
        </div>
    );
};