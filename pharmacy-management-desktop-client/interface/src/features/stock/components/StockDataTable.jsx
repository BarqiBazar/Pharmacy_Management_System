import { useState, useEffect, useContext, useRef } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { ConfirmDialog } from "primereact/confirmdialog";
import { Tag } from "primereact/tag";
import { InputIcon } from "primereact/inputicon";
import { IconField } from "primereact/iconfield";
import { InputText } from "primereact/inputtext";
import { Badge } from "primereact/badge";
import { Menu } from "primereact/menu";

import printJS from "print-js";
import JsBarcode from "jsbarcode";

import { useStock } from "../hooks/useStock";
import { DeleteStockDialog } from "./DeleteStockDialog";
import { EditStockDialog } from "./EditStockDialog";
import { StockHistoryDialog } from "./StockHistoryDialog";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";
import { Dialog } from "primereact/dialog";
import { useFeaturePermission } from "@/hooks/useFeaturePermission";

export const StockDataTable = ({ userPermissions, userRole, isAdmin }) => {

  const [templateDialogVisible, setTemplateDialogVisible] = useState(false);
  const [templateJSON, setTemplateJSON] = useState(null);

  const { showGlobalToast } = useContext(GlobalToastContext);

  const [stock, setStock] = useState([]);
  const [stockCount, setStockCount] = useState(0);
  const [editingStock, setEditingStock] = useState(null);
  const [stockToDelete, setStockToDelete] = useState(null);

  const [historyStock, setHistoryStock] = useState(null);
  const [historyDialogVisible, setHistoryDialogVisible] = useState(false);
  const [selectedRowData, setSelectedRowData] = useState(null);

  const { deleteStock, getAllStock, isLoading, updateStock, } = useStock();

  const [first, setFirst] = useState(0);
  const [rows, setRows] = useState(10);
  const [sortField, setSortField] = useState("product.name");
  const [sortOrder, setSortOrder] = useState(1);
  const [globalFilterValue, setGlobalFilterValue] = useState("");

  const canEdit = isAdmin || userPermissions?.stock?.edit;
  const canDelete = isAdmin || userPermissions?.stock?.delete;
  const canViewHistory = isAdmin || userPermissions?.stock?.view;

  const { canFeature } = useFeaturePermission();
  const canSeeHistory  = canFeature("stock", "viewItemHistory");
  const canPrintBarcode = canFeature("stock", "printBarcode");

  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

  // ✅ FIX: useRef for menu instead of useState
  const actionMenu = useRef(null);

  const getActionMenuItems = (rowData) => {
    const items = [
      {
        label: "Edit",
        icon: "pi pi-pencil",
        disabled: !canEdit,
        command: () => handleEdit(rowData),
      },
    ];
    if (canSeeHistory) {
      items.push({
        label: "View History",
        icon: "pi pi-history",
        disabled: !canViewHistory,
        command: () => handleViewHistory(rowData),
      });
    }
    if (canPrintBarcode) {
      items.push({ separator: true });
      items.push({
        label: "Print Barcode",
        icon: "pi pi-print",
        command: () => printBarcode(rowData),
      });
    }
    items.push({ separator: true });
    items.push({
      label: "Delete",
      icon: "pi pi-trash",
      disabled: !canDelete,
      className: "text-red-500",
      command: () => { setStockToDelete(rowData); },
    });
    return items;
  };

  const printBarcode = (rowData) => {
    const canvas = document.createElement("canvas");
    canvas.width = 360;
    canvas.height = 100;

    JsBarcode(canvas, rowData.barcode, {
      format: "CODE128",
      displayValue: false,
      fontSize: 18,
      width: 1.5,
      height: 50,
    });

    const barcodeImage = canvas.toDataURL("image/png");

    const img = new Image();
    img.src = barcodeImage;

    img.onload = () => {
      const printContent = `
        <div>
          <div style="font-size: 12px; margin-bottom: 5px; display:block;">
            ${rowData?.product?.name || "Unknown Product"}
          </div>
          <img src="${barcodeImage}" style="display: block;" alt="Barcode" />
        </div>
      `;

      const printElement = document.createElement("div");
      printElement.innerHTML = printContent;
      document.body.appendChild(printElement);

      printJS({
        printable: printElement,
        type: "html",
        onPrintDialogClose: () => {
          document.body.removeChild(printElement);
        },
      });
    };

    img.onerror = () => {
      console.error("Failed to load the barcode image for printing.");
    };
  };

  useEffect(() => {
    loadStock(0, rows, sortField, sortOrder, debouncedFilterValue);
  }, [rows, sortField, sortOrder, debouncedFilterValue]);

  const loadStock = async (
    page,
    rowsPerPage,
    sortField,
    sortOrder,
    filter = ""
  ) => {
    try {
      const response = await getAllStock(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter
      );
      setStock(response?.stock);
      setStockCount(response?.stockCount);
    } catch (error) {
      console.log(error);
      setStock([]);
      setStockCount(0);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load stock",
      });
    }
  };

  const onPageChange = (event) => {
    const pageIndex = event.first / event.rows;
    setFirst(event.first);
    setRows(event.rows);
    loadStock(pageIndex, event.rows, sortField, sortOrder, debouncedFilterValue);
  };

  const onSort = (event) => {
    setSortField(event.sortField);
    setSortOrder(event.sortOrder);
    loadStock(first / rows, rows, event.sortField, event.sortOrder, debouncedFilterValue);
  };

  const onGlobalFilterChange = (e) => {
    const value = e.target.value;
    setGlobalFilterValue(value);
    setFirst(0);
  };

  const handleEdit = (stock) => {
    setEditingStock(stock);
  };

  const handleViewHistory = (stock) => {
    setHistoryStock(stock);
    setHistoryDialogVisible(true);
  };

  const handleUpdate = async () => {
    try {
      let response = await updateStock(editingStock._id);
      await loadStock(first, rows, sortField, sortOrder, debouncedFilterValue);
      setEditingStock(null);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: "Stock updated successfully",
        life: 3000,
      });
    } catch (error) {
      console.error("Update failed:", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to update stock",
        life: 3000,
      });
    }
  };

  const handleDelete = async (reason = "") => {
    try {
      const response = await deleteStock(stockToDelete._id, reason);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: response?.message || "Stock deleted successfully",
        life: 3000,
      });
      await loadStock(first, rows, sortField, sortOrder, debouncedFilterValue);
      setStockToDelete(null);
    } catch (error) {
      showGlobalToast({
        severity: "warn",
        summary: "Warning",
        detail: error?.response?.data?.message || "Failed to delete stock",
        life: 3000,
      });
      setStockToDelete(null);
    }
  };

  const renderHeader = () => {
    return (
      <div>
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="m-0 text-xl font-semibold">Stock Management</span>
            <Badge value={stockCount} severity="info" />
          </div>
          {/* Search Bar and import Export */}
          <div className="flex gap-2 items-center">
            <IconField className="product-search" iconPosition="left">
              <InputIcon className="pi pi-search" />
              <InputText
                value={globalFilterValue}
                onChange={onGlobalFilterChange}
                placeholder="Search stock..."
              />
            </IconField>
          </div>
          {/*  */}
        </div>
        <div className="mt-2">
          <span className="text-muted-color">
            Total Records: <strong>{stockCount}</strong>
          </span>
        </div>
      </div>
    );
  };
  const header = renderHeader();

  const actionBodyTemplate = (rowData) => (
    <div className="flex items-center gap-2">
      {canEdit && (
        <Button
          icon="pi pi-pencil"
          severity="warning"
          outlined
          rounded
          size="small"
          tooltip="Edit"
          tooltipOptions={{ position: "top" }}
          onClick={() => handleEdit(rowData)}
        />
      )}

      {canViewHistory && (
        <Button
          icon="pi pi-history"
          severity="info"
          outlined
          rounded
          size="small"
          tooltip="View History"
          tooltipOptions={{ position: "top" }}
          onClick={() => handleViewHistory(rowData)}
        />
      )}

      <Button
        icon="pi pi-print"
        severity="secondary"
        outlined
        size="small"
        rounded
        tooltip="Print Barcode"
        tooltipOptions={{ position: "top" }}
        onClick={() => printBarcode(rowData)}
      />

      <Button
        icon="pi pi-ellipsis-v"
        severity="secondary"
        text
        rounded
        size="small"
        tooltip="More Actions"
        tooltipOptions={{ position: "top" }}
        onClick={(event) => {
          setSelectedRowData(rowData);
          actionMenu.current?.toggle(event);
        }}
      />
    </div>
  );

  const formatDate = (rowData) => {
    const date = new Date(rowData.expiryDate);
    if (!rowData.expiryDate || isNaN(date.getTime())) {
      return "N/A";
    }

    const today = new Date();
    const daysUntilExpiry = Math.ceil((date - today) / (1000 * 60 * 60 * 24));

    const formattedDate = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);

    if (daysUntilExpiry <= 30 && daysUntilExpiry > 0) {
      return (
        <div className="flex items-center gap-1">
          <i className="pi pi-exclamation-triangle text-orange-500"></i>
          <span className="text-orange-600">{formattedDate}</span>
          <small className="text-xs">({daysUntilExpiry}d left)</small>
        </div>
      );
    } else if (daysUntilExpiry <= 0) {
      return (
        <div className="flex items-center gap-1">
          <i className="pi pi-times-circle text-red-500"></i>
          <span className="text-red-600">{formattedDate}</span>
          <small className="text-xs">(Expired)</small>
        </div>
      );
    }

    return formattedDate;
  };

  const stockBodyTemplate = (rowData) => {
    const isLowStock =
      parseInt(rowData.totalStock) <= parseInt(rowData.stockWarning);
    const isOutOfStock = parseInt(rowData.totalStock) === 0;

    let severity = "success";
    let icon = "pi-check-circle";

    if (isOutOfStock) {
      severity = "danger";
      icon = "pi-times-circle";
    } else if (isLowStock) {
      severity = "warning";
      icon = "pi-exclamation-triangle";
    }

    return (
      <div className="flex items-center gap-2">
        <Tag severity={severity} value={rowData.totalStock} icon={`pi ${icon}`} />
        {isLowStock && !isOutOfStock && (
          <small className="text-orange-600">Low Stock</small>
        )}
        {isOutOfStock && (
          <small className="text-red-600">Out of Stock</small>
        )}
      </div>
    );
  };

  const productBodyTemplate = (rowData) => (
    <div>
      <div className="font-semibold">
        {rowData.product?.name || "Unknown Product"}
      </div>
      {rowData.product?.formula && (
        <small className="text-muted-color">{rowData.product.formula}</small>
      )}
    </div>
  );

  const distributorBodyTemplate = (rowData) => (
    <div>
      <div>{rowData.distributor?.title || "Unknown Distributor"}</div>
      {rowData.distributor?.contact && (
        <small className="text-muted-color">{rowData.distributor.contact}</small>
      )}
    </div>
  );

  const priceBodyTemplate = (rowData, field) => {
    const price = rowData[field] || 0;
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: "PKR",
    }).format(price);
  };

  return (
    <>
      <div className="card">
        <ConfirmDialog />

        {/* ✅ Fixed Action Menu */}
        <Dialog header="Import Template" visible={templateDialogVisible} style={{ width: '700px' }} modal onHide={() => setTemplateDialogVisible(false)}>
          <div className="mb-3">
            <pre style={{ maxHeight: 300, overflow: 'auto' }}>{JSON.stringify(templateJSON, null, 2)}</pre>
            <div className="flex gap-2 mt-2">
              <Button label="Copy" icon="pi pi-copy" onClick={() => { navigator.clipboard.writeText(JSON.stringify(templateJSON, null, 2)); showGlobalToast({ severity: 'success', summary: 'Copied', detail: 'Template copied to clipboard' }); }} />
              <Button label="Download JSON" icon="pi pi-download" onClick={() => {
                const blob = new Blob([JSON.stringify(templateJSON, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `stock_template.json`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              }} />
              <Button label="CSV Headers" icon="pi pi-file" onClick={() => {
                const headers = ["product_id", "distributor_id", "regularStock", "bonusStock", "stockWarning", "purchasePrice", "retailPrice", "tradePrice", "decreaseSalePercent", "withHoldingTax", "batchNumber", "expiryDate", "barcode", "qrCode", "status"];
                const csv = headers.join(",");
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `stock_headers.csv`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              }} />
            </div>
          </div>
        </Dialog>

        <Menu
          model={selectedRowData ? getActionMenuItems(selectedRowData) : []}
          popup
          ref={actionMenu}
        />

        <DataTable
          header={header}
          value={stock}
          lazy
          showGridlines
          paginator
          rows={rows}
          rowsPerPageOptions={[10, 25, 50, 100]}
          totalRecords={stockCount}
          first={first}
          loading={isLoading}
          onPage={onPageChange}
          onSort={onSort}
          sortField={sortField}
          sortOrder={sortOrder}
          stripedRows
          size="small"
        >
          <Column
            body={(rowData, options) => options?.rowIndex + 1}
            header="S.No"
            style={{ width: "60px" }}
          />
          <Column
            field="product.name"
            body={productBodyTemplate}
            sortable
            header="Product"
            style={{ minWidth: "200px" }}
          />
          <Column
            body={distributorBodyTemplate}
            header="Distributor"
            style={{ minWidth: "150px" }}
          />
          <Column field="batchNumber" header="Batch No" style={{ width: "120px" }} />
          <Column
            field="totalStock"
            header="Stock"
            body={stockBodyTemplate}
            sortable
            style={{ width: "120px" }}
          />
          <Column
            field="purchasePrice"
            body={(rowData) => priceBodyTemplate(rowData, "purchasePrice")}
            header="Purchase Price"
            style={{ width: "130px" }}
          />
          <Column
            field="retailPrice"
            body={(rowData) => priceBodyTemplate(rowData, "retailPrice")}
            header="Retail Price"
            style={{ width: "130px" }}
          />
          <Column
            field="expiryDate"
            header="Expiry Date"
            body={formatDate}
            style={{ width: "150px" }}
          />
          <Column
            field="decreaseSalePercent"
            header="D.S.P (%)"
            style={{ width: "80px" }}
          />
          <Column
            field="withHoldingTax"
            header="W.H.T (%)"
            style={{ width: "80px" }}
          />
          <Column
            body={actionBodyTemplate}
            header="Actions"
            style={{ width: "180px" }}
            frozen
            alignFrozen="right"
          />
        </DataTable>

        <EditStockDialog
          visible={!!editingStock}
          stock={editingStock}
          onHide={() => setEditingStock(null)}
          onSuccess={loadStock}
          onUpdate={handleUpdate}
        />

        <DeleteStockDialog
          visible={!!stockToDelete}
          stock={stockToDelete}
          onHide={() => setStockToDelete(null)}
          onDelete={handleDelete}
          isLoading={isLoading}
        />

        <StockHistoryDialog
          visible={historyDialogVisible}
          onHide={() => {
            setHistoryDialogVisible(false);
            setHistoryStock(null);
          }}
          stockId={historyStock?._id}
          stockData={historyStock}
        />
      </div>
    </>
  );
};
