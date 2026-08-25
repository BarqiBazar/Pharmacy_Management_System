import { useState, useEffect, useContext, useMemo } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { Tag } from "primereact/tag";

import { useTransaction } from "../hooks/useTransaction";
import { ViewTransactionsDialog } from "./ViewTransactionDialog";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";
import { useStaff } from "../../staff/hooks/useStaff";
import { TransactionsReportBar } from "./TransactionsReportBar";
import { RefundDialog } from "../../refund/components/RefundDialog";
import { useFeaturePermission } from "@/hooks/useFeaturePermission";

export const TransactionsDataTable = ({ defaultStatus = "all", title }) => {
  const { showGlobalToast } = useContext(GlobalToastContext);
  const { canFeature } = useFeaturePermission();

  // table data
  const [transactions, setTransactions] = useState([]);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [transactionsCount, setTransactionsCount] = useState(0);

  // dialogs/state
  const [viewTransaction, setViewTransaction] = useState(null);
  const [refundTransaction, setRefundTransaction] = useState(null);

  // hooks
  const {
    getAllTransactions,
    getTransactionsByStatus,
    getTransactionsReport,
    softDeleteTransaction,
    isLoading,
  } = useTransaction();
  const { getAllRegisteredUsers } = useStaff();

  // staff options (for "Created By" filter)
  const [staffMembers, setStaffMembers] = useState([]);
  const staffOptions = useMemo(
    () =>
      (staffMembers || []).map((s) => ({
        label: s.name || s.username || s._id,
        value: s._id,
      })),
    [staffMembers]
  );

  // table controls
  const [first, setFirst] = useState(0);
  const [rows, setRows] = useState(10);
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState(-1);
  const [globalFilterValue, setGlobalFilterValue] = useState("");
  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

  // filtering tabs
  const [statusFilter, setStatusFilter] = useState(defaultStatus); // "all" | "paid" | "delete" | "refund"

  // report state
  const [reportParams, setReportParams] = useState(null);   // { createdBy, startDate, endDate }
  const [reportTotals, setReportTotals] = useState(null);   // aggregates from backend
  const [reportWindow, setReportWindow] = useState(null);   // { createdBy, startISO, endISO }

  // load staff once
  useEffect(() => {
    (async () => {
      try {
        const response = await getAllRegisteredUsers();
        setStaffMembers(Array.isArray(response) ? response : []);
      } catch {
        showGlobalToast({ severity: "error", summary: "Error", detail: "Failed to load staff" });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // load data whenever controls change
  useEffect(() => {
    loadTransactions(first / rows, rows, sortField, sortOrder, debouncedFilterValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sortField, sortOrder, debouncedFilterValue, statusFilter, reportParams]);

  const loadTransactions = async (page, rowsPerPage, sField, sOrder, filter = "") => {
    try {
      // Priority: Report → Status → All
      if (reportParams) {
        const response = await getTransactionsReport({
          ...reportParams,
          page,
          rows: rowsPerPage,
          sortField: sField,
          sortOrder: sOrder,
          filter,
        });
        setTransactions(response?.transactions || []);
        setTransactionsCount(response?.totalTransactions || 0);
        setReportTotals(response?.reportTotals || null);
        setReportWindow(response?.window || null);
        return;
      }

      const fetchFn =
        statusFilter === "all"
          ? getAllTransactions
          : (p, r, f, o, q) => getTransactionsByStatus(statusFilter, p, r, f, o, q);

      const response = await fetchFn(page, rowsPerPage, sField, sOrder, filter);
      setTransactions(response?.transactions || []);
      setTotalTransactions(response?.totalTransactions || 0);
      setTransactionsCount(response?.totalTransactions || 0);
      setReportTotals(null);
      setReportWindow(null);
    } catch (error) {
      console.error("TransactionDataTable load error:", error);
      showGlobalToast({ severity: "error", summary: "Error", detail: "Failed to load Transactions" });
    }
  };

  // table handlers
  const onPageChange = (e) => {
    const pageIndex = e.first / e.rows;
    setFirst(e.first);
    setRows(e.rows);
    loadTransactions(pageIndex, e.rows, sortField, sortOrder, debouncedFilterValue);
  };

  const onSort = (e) => {
    setSortField(e.sortField);
    setSortOrder(e.sortOrder);
    loadTransactions(first / rows, rows, e.sortField, e.sortOrder, debouncedFilterValue);
  };

  const onGlobalFilterChange = (e) => {
    setGlobalFilterValue(e.target.value);
    setFirst(0);
  };

  const onStatusChange = (e) => {
    setStatusFilter(e.value);
    setReportParams(null); // leaving report mode
    setReportTotals(null);
    setReportWindow(null);
    setFirst(0);
  };

  // report handlers
  const handleRunReport = ({ createdBy, startDate, endDate }) => {
    setReportParams({ createdBy, startDate, endDate });
    setStatusFilter("all"); // report ignores status tabs
    setFirst(0);
  };

  const handleClearReport = () => {
    setReportParams(null);
    setReportTotals(null);
    setReportWindow(null);
    setFirst(0);
  };

  // ui helpers
  const formatDate = (rowData) => {
    const d = new Date(rowData.createdAt);
    if (!rowData.createdAt || isNaN(d.getTime())) return "N/A";
    return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric" }).format(d);
  };

  const statusBodyTemplate = (rowData) => {
    const status = (rowData?.status || "").toLowerCase();
    const severity = status === "paid" ? "success" : status === "delete" ? "danger" : "warning";
    return <Tag severity={severity} value={status.toUpperCase()} />;
  };

  const confirmSoftDelete = (rowData) => {
    confirmDialog({
      message: "Are you sure you want to mark this transaction as deleted?",
      header: "Confirm Delete",
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Yes, delete",
      rejectLabel: "Cancel",
      acceptClassName: "p-button-danger",
      accept: async () => {
        try {
          await softDeleteTransaction(rowData._id);
          showGlobalToast({ severity: "success", summary: "Deleted", detail: "Transaction marked as deleted." });
          const pageIndex = first / rows;
          await loadTransactions(pageIndex, rows, sortField, sortOrder, debouncedFilterValue);
        } catch (err) {
          console.error("Soft delete failed:", err);
          showGlobalToast({ severity: "error", summary: "Failed", detail: "Could not delete transaction." });
        }
      },
    });
  };

  const handleRefundSuccess = async () => {
    const pageIndex = first / rows;
    await loadTransactions(pageIndex, rows, sortField, sortOrder, debouncedFilterValue);
  };

  const actionBodyTemplate = (rowData) => {
    const isDeleted = (rowData?.status || "").toLowerCase() === "delete";
    return (
      <div className="flex items-center gap-2">
        {canFeature("transactions", "viewDetails") && (
          <Button
            icon="pi pi-eye"
            severity="info"
            outlined rounded
            tooltip="View" tooltipOptions={{ position: "bottom" }}
            onClick={() => setViewTransaction(rowData)}
          />
        )}
        {!isDeleted && canFeature("transactions", "softDelete") && (
          <Button
            icon="pi pi-trash"
            severity="danger"
            outlined rounded
            tooltip="Delete (soft)" tooltipOptions={{ position: "bottom" }}
            onClick={() => confirmSoftDelete(rowData)}
          />
        )}
        {!isDeleted && canFeature("transactions", "processRefund") && (
          <Button
            icon="pi pi-undo"
            severity="warning"
            outlined rounded
            tooltip="Refund" tooltipOptions={{ position: "bottom" }}
            onClick={() => setRefundTransaction(rowData)}
          />
        )}
      </div>
    );
  };

  const rowClassName = (data) =>
    (data?.status || "").toLowerCase() === "delete" ? "opacity-70 bg-gray-50 italic" : "";

  const refNoBody = (rowData) => {
    const isDeleted = (rowData?.status || "").toLowerCase() === "delete";
    return <span className={isDeleted ? "line-through decoration-1" : ""}>{rowData?.orderNumber}</span>;
  };

  // header
  const renderHeader = () => {
    const statusOptions = [
      { label: "All", value: "all" },
      { label: "Paid", value: "paid" },
      { label: "Delete", value: "delete" },
      { label: "Refund", value: "refund" },
    ];

    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-3 justify-between items-center">
          <span className="m-0 text-lg font-semibold">{title || "Transactions"}({totalTransactions})</span>

          <div className="flex items-center gap-3">
            {/* Status dropdown (disabled in report mode) */}
            <Dropdown
              value={statusFilter}
              options={statusOptions}
              onChange={onStatusChange}
              className="w-40"
              placeholder="Status"
              disabled={!!reportParams}
            />

            <IconField iconPosition="left">
              <InputIcon className="pi pi-search" />
              <InputText value={globalFilterValue} onChange={onGlobalFilterChange} placeholder="Search..." />
            </IconField>
          </div>
        </div>

        {/* Report controls + KPIs */}
        {canFeature("transactions", "runReport") && (
          <TransactionsReportBar
            users={staffOptions}
            onRun={handleRunReport}
            onClear={handleClearReport}
            isRunning={isLoading}
            reportTotals={reportTotals}
            reportWindow={reportWindow}
          />
        )}
      </div>
    );
  };

  const header = renderHeader();

  return (
    <>
      <div className="card">
        <ConfirmDialog />
        <DataTable
          header={header}
          value={transactions}
          lazy
          showGridlines
          paginator
          first={first}
          rows={rows}
          onPage={onPageChange}
          rowsPerPageOptions={[10, 25, 50]}
          onSort={onSort}
          sortField={sortField}
          sortOrder={sortOrder}
          totalRecords={transactionsCount}
          loading={isLoading}
          rowClassName={rowClassName}
        >
          <Column body={(rowData, options) => options?.rowIndex + 1} header="S. No" />
          <Column field="orderNumber" header="REF No" body={refNoBody} />
          <Column header="Created By" body={(r) => r?.createdByUser?.name || "---"} />
          <Column header="Patient ID" body={(r) => r?.patient_ref || "N/A"} />
          <Column header="Patient Name" body={(r) => r?.patient_name || "Walk In"} />
          <Column header="Phone No" body={(r) => r?.patient_phone || "N/A"} />
          <Column field="status" header="Status" body={statusBodyTemplate} sortable />
          <Column
            header="Total"
            body={(r) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(r.grandTotal || 0)}
          />
          <Column
            header="Paid Amount"
            body={(r) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(r.paidAmount || 0)}
          />
          <Column field="createdAt" header="Date" body={formatDate} sortable />
          <Column header="Actions" body={actionBodyTemplate} />
        </DataTable>
      </div>

      <ViewTransactionsDialog
        visible={!!viewTransaction}
        transaction={viewTransaction}
        onHide={() => setViewTransaction(null)}
        onSuccess={() => {
          const pageIndex = first / rows;
          loadTransactions(pageIndex, rows, sortField, sortOrder, debouncedFilterValue);
        }}
      />

      <RefundDialog
        visible={!!refundTransaction}
        transaction={refundTransaction}
        onHide={() => setRefundTransaction(null)}
        onSuccess={handleRefundSuccess}
      />
    </>
  );
};
