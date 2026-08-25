import { useState, useEffect, useContext } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { ConfirmDialog } from "primereact/confirmdialog";
import { Badge } from 'primereact/badge';

import { useDistributor } from "../hooks/useDistributor";
import { EditDistributorDialog } from "./EditDistributorDialog";
import { DeleteDistributorDialog } from "./DeleteDistributorDialog";
import { AllProductsDialog } from "./AllProductsDialog";
import { LowStockDialog } from "./LowStockDialog";
import { useAuth } from "@/hooks/useAuth";
import { hasPermission } from "@/utils/permissions";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";
import { PaymentDialog } from "./PaymentDialog";
import { InvoiceBasedProducts } from './InvoiceBasedProducts';

export const DistributorDataTable = ({
  userPermissions,
  userRole,
  isAdmin,
}) => {
  const [distributors, setDistributors] = useState([]);
  const [distributorId, setDistributorId] = useState(null);
  const [paymentDialogVisible, setPaymentDialogVisible] = useState(false);
  const [paymentDistributor, setPaymentDistributor] = useState(null);

  // Separate visibility states for each dialog
  const [allProductsDialogVisible, setAllProductsDialogVisible] = useState(false);
  const [lowStockDialogVisible, setLowStockDialogVisible] = useState(false);
  const [invoiceDialogVisible, setInvoiceDialogVisible] = useState(false);

  const [editingDistributor, setEditingDistributor] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    address: "",
    phone: "",
    booker: "",
    accountNumber: "",
    ntn: "",
  });
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [distributorToDelete, setDistributorToDelete] = useState(null);
  const {
    isLoading,
    getAllDistributors,
    updateDistributor,
    deleteDistributor,
  } = useDistributor();
  const [totalDistributors, setTotalDistributors] = useState(0);
  const [first, setFirst] = useState(0); // Track current page index
  const [rows, setRows] = useState(10); // Rows per page
  const [sortField, setSortField] = useState("name"); // Default sort field
  const [sortOrder, setSortOrder] = useState(1); // 1 for ascending, -1 for descending
  const [filterType, setFilterType] = useState("all");
  const [globalFilterValue, setGlobalFilterValue] = useState(""); // Current search input

  const canEdit = isAdmin || userPermissions?.distributors?.edit;
  const canDelete = isAdmin || userPermissions?.distributors?.delete;

  const { showGlobalToast } = useContext(GlobalToastContext);
  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

  useEffect(() => {
    loadDistributor(0, rows, sortField, sortOrder, debouncedFilterValue, filterType);
  }, [rows, sortField, sortOrder, debouncedFilterValue, filterType]);

  /**
   * Load Distributors
   */
  const loadDistributor = async (
    page,
    rowsPerPage,
    sortField,
    sortOrder,
    filter = "",
    filterType = 'all',
  ) => {
    try {
      const response = await getAllDistributors(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter,
        filterType,
      );
      setDistributors(response?.distributors);
      setTotalDistributors(response?.totalDistributors);
    } catch (error) {
      setDistributors([]);
      setTotalDistributors(0);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Handle Pagination
   */
  const onPageChange = (event) => {
    const pageIndex = event.first / event.rows;
    setFirst(event.first);
    setRows(event.rows);
    loadDistributor(
      pageIndex,
      event.rows,
      sortField,
      sortOrder,
      debouncedFilterValue
    );
  };

  /**
   * Handle Sorting
   */
  const onSort = (event) => {
    setSortField(event.sortField);
    setSortOrder(event.sortOrder);
    loadDistributor(
      first / rows,
      rows,
      event.sortField,
      event.sortOrder,
      debouncedFilterValue
    );
  };

  /**
   * Handle Global Filter Change
   */
  const onGlobalFilterChange = (e) => {
    const value = e.target.value;
    setGlobalFilterValue(value); // Update immediately
    setFirst(0); // Reset pagination
  };

  /**
   * Delete Distributor
   */
  const handleDelete = async () => {
    try {
      let response = await deleteDistributor(distributorToDelete._id);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: `${response?.message}`,
        life: 3000,
      });
      await loadDistributor(first, rows, sortField, sortOrder, debouncedFilterValue);
      setDistributorToDelete(null);
    } catch (error) {
      showGlobalToast({
        severity: "warn",
        summary: "Warning",
        detail: `${error?.response?.data?.message}`,
        life: 3000,
      });
      setDistributorToDelete(null);
    }
  };

  /**
   * Open edit distributor modal
   * @param {*} distributor
   */
  const handleEdit = (distributor) => {
    setEditingDistributor(distributor);
  };

  /**
   * Update distributor
   */
  const handleUpdate = async () => {
    try {
      await updateDistributor(editingDistributor._id, formData);
      await loadDistributor(first, rows, sortField, sortOrder, debouncedFilterValue);
      setEditingDistributor(null);
    } catch (error) {
      console.error("Update failed:", error);
    }
  };

  /**
   * View all products of distributor
   */
  const handleViewAllProducts = async (distributor) => {
    try {
      setDistributorId(distributor?._id);
      setAllProductsDialogVisible(true);
    } catch (error) {
      console.error("Error viewing all products: ", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong..`,
        life: 3000,
      });
    }
  };

  const handleViewAllInvoice = async (distributor) => {
    try {
      setDistributorId(distributor?._id);
      setInvoiceDialogVisible(true);
    } catch (error) {
      console.error("Error viewing all products: ", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong..`,
        life: 3000,
      });
    }
  };

  const handleCloseInvoiceDialog = () => {
    setInvoiceDialogVisible(false);
    setDistributorId(null);
    // Reload distributors to update remaining amounts
    loadDistributor(first / rows, rows, sortField, sortOrder, debouncedFilterValue, filterType);
  };

  /**
   * View low stock products of distributor
   */
  const handleViewLowStock = async (distributor) => {
    try {
      setDistributorId(distributor?._id);
      setLowStockDialogVisible(true);
    } catch (error) {
      console.error("Error viewing low stock products: ", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Close all products dialog
   */
  const handleCloseAllProducts = () => {
    setAllProductsDialogVisible(false);
    setDistributorId(null);
  };

  /**
   * Close low stock dialog
   */
  const handleCloseLowStock = () => {
    setLowStockDialogVisible(false);
    setDistributorId(null);
  };

  const handlePayment = (distributor) => {
    setPaymentDistributor(distributor);
    setPaymentDialogVisible(true);
  };

  const actionBodyTemplate = (rowData) => {
    return (
      <div className="flex items-center gap-4">
        {canEdit && (
          <Button
            icon="pi pi-pencil"
            severity="warning"
            outlined
            rounded
            size="small"
            tooltip="Edit"
            tooltipOptions={{ position: "bottom" }}
            onClick={() => handleEdit(rowData)}
          />
        )}
        <Button
          icon="pi pi-box"
          severity="info"
          outlined
          rounded
          size="small"
          tooltip="View All Products"
          tooltipOptions={{ position: "bottom" }}
          onClick={() => handleViewAllProducts(rowData)}
        />
        <Button
          icon="pi pi-exclamation-triangle"
          severity="warning"
          outlined
          rounded
          size="small"
          tooltip="View Low Stock"
          tooltipOptions={{ position: "bottom" }}
          onClick={() => handleViewLowStock(rowData)}
        />
        <Button
          icon="pi pi-file"
          severity="info"
          outlined
          rounded
          size="small"
          tooltip="View All Products Invoices"
          tooltipOptions={{ position: "bottom" }}
          onClick={() => handleViewAllInvoice(rowData)}
        />
        {/* <Button
          icon="pi pi-dollar"
          severity="success"
          outlined
          rounded
          size="small"
          tooltip="Make Payment"
          tooltipOptions={{ position: "bottom" }}
          onClick={() => handlePayment(rowData)}
        /> */}
        {canDelete && (
          <Button
            icon="pi pi-trash"
            tooltip="Delete"
            severity="danger"
            outlined
            rounded
            size="small"
            tooltipOptions={{ position: "bottom" }}
            onClick={() => {
              setDistributorToDelete(rowData);
            }}
          />
        )}
      </div>
    );
  };

  const renderHeader = () => {
    const filterOptions = [
      { label: "All", value: "all" },
      { label: "Remaining", value: "remaining" },
    ];
    return (
      <div>
        <div className="flex justify-between items-center">
          <span className="m-0 text-xl font-semibold">Distributors</span>
          <div className="flex items-center gap-3">
            {/* New Filter Dropdown */}
            <Dropdown
              value={filterType}
              options={filterOptions}
              onChange={(e) => setFilterType(e.value)}
              className="w-40"
              placeholder="Filter"
            />

            <IconField className="product-search" iconPosition="left">
              <InputIcon className="pi pi-search" />
              <InputText
                value={globalFilterValue}
                onChange={onGlobalFilterChange}
                placeholder="Search By Title or Phone"
              />
            </IconField>
          </div>
        </div>
        <div className="">
          <span className="m-0 text-lg font-semibold">
            Total Distributors: {totalDistributors}
          </span>
        </div>
      </div>
    );
  };
  const header = renderHeader();

  return (
    <>
      <div className="card">
        <ConfirmDialog />
        <DataTable
          lazy
          value={distributors}
          showGridlines
          paginator
          rows={rows}
          rowsPerPageOptions={[10, 25, 50]}
          header={header}
          first={first}
          onPage={onPageChange}
          onSort={onSort}
          sortField={sortField}
          sortOrder={sortOrder}
          totalRecords={totalDistributors}
        >
          <Column
            body={(rowData, options) => options?.rowIndex + 1}
            header="S. No"
          />
          <Column field="title" header="Title" sortable />
          <Column field="address" header="Address" />
          <Column field="phone" header="Phone Number" />
          <Column field="booker" header="Booker" sortable />
          <Column field="accountNumber" header="Account Number" />
          <Column field="ntn" header="NTN" />
          <Column
            field="invoices"
            header="Invoices"
            body={(rowData) => {
              const invoiceCount = rowData.ledger?.length || 0;
              return (
                <Badge
                  value={invoiceCount}
                  severity={invoiceCount > 0 ? "info" : "secondary"}
                />
              );
            }}
          />
          <Column
            field="totalRemaining"
            header="Total Remaining"
            body={(rowData) => {
              const remaining = rowData.totalRemaining || 0;
              return (
                <span className={remaining > 0 ? "text-red-500 font-bold" : "text-green-500"}>
                  {new Intl.NumberFormat('en-PK', {
                    style: 'currency',
                    currency: 'PKR',
                  }).format(remaining)}
                </span>
              );
            }}
          />
          <Column field="totalRemaining" header="Remaining" body={(rowData) => rowData.totalRemaining || 0} />

          <Column header="Actions" body={actionBodyTemplate} />
        </DataTable>

        {/* Edit Distributor Dialog */}
        <EditDistributorDialog
          visible={!!editingDistributor}
          distributor={editingDistributor}
          onHide={() => setEditingDistributor(null)}
          onSuccess={loadDistributor}
          onUpdate={handleUpdate}
        />

        <InvoiceBasedProducts
          visible={invoiceDialogVisible}
          distributorId={distributorId}
          onHide={handleCloseInvoiceDialog}
        />

        {/* All Products Dialog */}
        <AllProductsDialog
          visible={allProductsDialogVisible}
          distributorId={distributorId}
          onHide={handleCloseAllProducts}
        />

        {/* Low Stock Dialog */}
        <LowStockDialog
          visible={lowStockDialogVisible}
          distributorId={distributorId}
          onHide={handleCloseLowStock}
        />

        {/* Delete Distributor Dialog */}
        <DeleteDistributorDialog
          visible={!!distributorToDelete}
          distributor={distributorToDelete}
          onHide={() => setDistributorToDelete(null)}
          onDelete={handleDelete}
          isLoading={isLoading}
        />

        <PaymentDialog
          visible={paymentDialogVisible}
          distributor={paymentDistributor}
          onHide={() => {
            setPaymentDialogVisible(false);
            setPaymentDistributor(null);
          }}
        />
      </div>
    </>
  );
};