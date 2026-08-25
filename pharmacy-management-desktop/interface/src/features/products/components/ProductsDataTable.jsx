import { useState, useEffect, useContext, useRef } from "react";
import Papa from "papaparse";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { FileUpload } from "primereact/fileupload";
import { Button } from "primereact/button";
import { InputIcon } from "primereact/inputicon";
import { IconField } from "primereact/iconfield";
import { InputText } from "primereact/inputtext";
//
import { useProduct } from "../hooks/useProduct";
import { ConfirmDialog } from "primereact/confirmdialog";
import { EditProductDialog } from "./EditProductDialog";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { ViewProductDialog } from "./ViewProductDialog";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";

export const ProductsDataTable = ({ userPermissions, userRole, isAdmin }) => {
  const [uploadLabel, setUploadLabel] = useState("Upload CSV");
  const [products, setProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [editingProduct, setEditingProduct] = useState(null);
  const [viewProduct, setViewProduct] = useState(null);
  const [productToDelete, setProductToDelete] = useState(null);
  const [rowsToExport, setRowsToExport] = useState("all");//for CSV to select number of data
  const fileUploadRef = useRef(null);
  const { showGlobalToast } = useContext(GlobalToastContext);

  const { isLoading, getAllProducts, updateProduct, deleteProduct, getAllProductsForCSV, importFromCSV } =
    useProduct();
  const [first, setFirst] = useState(0); // Track current page index
  const [rows, setRows] = useState(10); // Rows per page
  const [sortField, setSortField] = useState("name"); // Default sort field
  const [sortOrder, setSortOrder] = useState(1); // 1 for ascending, -1 for descending
  const [globalFilterValue, setGlobalFilterValue] = useState(""); // Current search input
  const [CSVLoader, setCSVLoader] = useState(false);

  const canEdit = isAdmin || userPermissions?.products?.edit;
  const canDelete = isAdmin || userPermissions?.products?.delete;

  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

  useEffect(() => {
    loadProducts(0, rows, sortField, sortOrder, debouncedFilterValue);
  }, [rows, sortField, sortOrder, debouncedFilterValue]);

  /**
   * Load products
   */
  // Imort CSV
  const handleUpload = ({ files }) => {
    setUploadLabel("Importing...");
    const file = files[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (result) => {
        const data = result.data;
        const { imported, skipped } = await importCSVProducts(data);

      },
    });
    setUploadLabel("Upload CSV");

    // 👇 This clears the file from FileUpload component
    fileUploadRef.current.clear();
  };
  //


  // Fixed import function in your component
  const importCSVProducts = async (rawRows) => {
    try {
      const response = await importFromCSV(rawRows);

      showGlobalToast({
        severity: "success",
        summary: "Import Complete",
        detail: `${response.imported.length} products imported, ${response.skipped.length} skipped.`,
      });

      // Show detailed skip reasons in console for debugging
      if (response.skipped.length > 0) {
        console.group("Skipped Products Details:");
        response.skipped.forEach(skip => {
          console.log(`Row ${skip.index}: ${skip.productName} - ${skip.reason}`);
          if (skip.categorySearched) {
            console.log(`  Searched for category: "${skip.categorySearched}"`);
          }
          if (skip.availableCategories) {
            console.log(`  Available categories: ${skip.availableCategories.join(", ")}`);
          }
        });
        console.groupEnd();
      }

      // Reload the products table
      await loadProducts(0, rows, sortField, sortOrder, debouncedFilterValue);

    } catch (err) {
      console.error("Import error:", err);
      showGlobalToast({
        severity: "error",
        summary: "Import Failed",
        detail: err?.response?.data?.message || "Something went wrong",
      });
    }
  };

  // Fixed export function in your component
  // Even safer CSV export function
  const exportToCSV = async (rowsToExport = "all") => {
    setCSVLoader(true);
    try {
      const response = await getAllProductsForCSV(rowsToExport);
      const CSVproducts = response?.products || [];

      if (!CSVproducts.length) {
        showGlobalToast({
          severity: "warn",
          summary: "No Data",
          detail: "No products available to export",
          life: 3000,
        });
        return;
      }

      const headers = [
        "Product Name",
        "Category",
        "Formula",
        "Company",
        "Packing",
        "Doses",
        "Shelf Number",
        "Strength",
        "Dosage Form",
        "Rx Required",
      ];

      // Helper function to safely convert any value to CSV-safe string
      const sanitizeForCSV = (value) => {
        if (value === null || value === undefined) return "";
        const stringValue = String(value);
        // Escape quotes by doubling them
        const escapedValue = stringValue.replace(/"/g, '""');
        return `"${escapedValue}"`;
      };

      const rows = CSVproducts.map((product) => [
        sanitizeForCSV(product.name),
        sanitizeForCSV(product.category?.name),
        sanitizeForCSV(product.formula),
        sanitizeForCSV(product.company),
        sanitizeForCSV(product.packing),
        sanitizeForCSV(product.doses),
        sanitizeForCSV(product.shelfNumber),
        sanitizeForCSV(product.strength),
        sanitizeForCSV(product.dosageForm),
        sanitizeForCSV(product.scheduleFlag ? "Yes" : "No"),
      ]);

      // Create CSV content
      const csvContent = [
        headers.map(header => sanitizeForCSV(header)),
        ...rows
      ].map(row => row.join(",")).join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `products_export_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showGlobalToast({
        severity: "success",
        summary: "Export Complete",
        detail: `${CSVproducts.length} products exported successfully`,
        life: 3000,
      });

    } catch (error) {
      console.error("CSV export error:", error);
      showGlobalToast({
        severity: "error",
        summary: "Export Failed",
        detail: error?.response?.data?.message || "Something went wrong",
        life: 3000,
      });
    } finally {
      setCSVLoader(false);
    }
  };

  const loadProducts = async (
    page,
    rowsPerPage,
    sortField,
    sortOrder,
    filter = ""
  ) => {
    try {
      const response = await getAllProducts(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter
      );
      setProducts(response?.products);
      setTotalProducts(response?.totalProducts);
    } catch (error) {
      setProducts([]);
      setTotalProducts(0);
      console.log(error);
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
    loadProducts(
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
    loadProducts(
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
   * Open edit product modal
   * @param {*} product
   */
  const handleEdit = (product) => {
    setEditingProduct(product);
  };

  /**
   * Open view product modal
   * @param {*} product
   */
  const handleViewProduct = (product) => {
    setViewProduct(product);
  };

  /**
   * Update distributor
   */
  const handleUpdate = async () => {
    try {
      await updateProduct(editingProduct._id, formData);
      await loadProducts(first, rows, sortField, sortOrder, debouncedFilterValue);
      setEditingProduct(null);
    } catch (error) {
      console.error("Update failed:", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Open delete product modal
   * @param {*} param rowdata
   */
  const openDeleteProductModal = (param) => {
    setProductToDelete(param);
  };

  /**
   * Delete Product
   */
  const handleDelete = async () => {
    try {
      let response = await deleteProduct(productToDelete._id);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: `${response?.message}`,
        life: 3000,
      });
      await loadProducts(first, rows, sortField, sortOrder, debouncedFilterValue);
      setProductToDelete(null);
    } catch (error) {
      showGlobalToast({
        severity: "warn",
        summary: "Error",
        detail: error?.response?.data?.message,
        life: 3000,
      });
      setProductToDelete(null);
    }
  };
  const renderHeader = () => {
    return (
      <div className="mb-3">
        <div className="flex justify-between items-center">
          <span className="m-0 text-xl font-semibold">Products</span>
          <div className="flex gap-2">
            <IconField className="product-search" iconPosition="left">
              <InputIcon className="pi pi-search" />
              <InputText
                value={globalFilterValue}
                onChange={onGlobalFilterChange}
                placeholder="Search..."
              />
            </IconField>
            <select
              className="p-2 border rounded"
              value={rowsToExport}
              onChange={(e) => setRowsToExport(e.target.value)}
            >
              <option value="all">All</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="500">500</option>
            </select>

            <Button
              label="Export CSV"
              icon="pi pi-download"
              className="p-button-sm"
              onClick={() => exportToCSV(rowsToExport)}
            />
            <FileUpload
              mode="basic"
              accept=".csv"
              chooseLabel={uploadLabel}
              disabled={isLoading}
              ref={fileUploadRef}
              customUpload
              uploadHandler={handleUpload}
            />
            {CSVLoader && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <i className="pi pi-spinner pi-spin text-primary"></i>
                Downloading CSV...
              </div>
            )}

          </div>
        </div>
        <div className="mt-2">
          <span className="m-0 text-md font-semibold">
            Total Products: {totalProducts}
          </span>
        </div>
      </div>
    );
  };

  const header = renderHeader();

  const actionBodyTemplate = (rowData) => (
    <div className="flex items-center gap-4">
      <Button
        icon="pi pi-eye"
        severity="info"
        size="small"
        outlined
        rounded
        tooltip="View Product"
        tooltipOptions={{ position: "left" }}
        onClick={() => handleViewProduct(rowData)}
      />
      {canEdit && (
        <Button
          icon="pi pi-pencil"
          severity="info"
          outlined
          size="small"
          rounded
          tooltip="Edit"
          tooltipOptions={{ position: "left" }}
          onClick={() => handleEdit(rowData)}
        />
      )}
      {canDelete && (
        <Button
          icon="pi pi-trash"
          severity="danger"
          outlined
          size="small"
          rounded
          tooltip="Delete"
          tooltipOptions={{ position: "left" }}
          onClick={() => openDeleteProductModal(rowData)}
        />
      )}
    </div>
  );

  return (
    <>
      <div className="card">
        <ConfirmDialog />
        <DataTable
          dataKey="_id"
          header={header}
          value={products}
          lazy
          showGridlines
          paginator
          rows={rows}
          totalRecords={totalProducts}
          rowsPerPageOptions={[10, 25, 50]}
          first={first}
          loading={isLoading}
          onPage={onPageChange}
          onSort={onSort}
          sortField={sortField}
          sortOrder={sortOrder}
        >
          <Column
            body={(rowData, options) => options.rowIndex + 1}
            header="S. No"
          />
          <Column field="name" sortable header="Product Name" />
          <Column field="category.name" header="Category" />
          <Column field="formula" header="Generic Name" />
          <Column field="strength" header="Strength" />
          <Column field="dosageForm" header="Dosage Form" />
          <Column field="company" header="Manufacturer" />
          <Column
            header="Rx"
            body={(rowData) =>
              rowData?.scheduleFlag ? (
                <span className="px-2 py-1 text-xs font-semibold rounded bg-red-100 text-red-700">
                  Rx
                </span>
              ) : null
            }
          />
          <Column field="packing" header="Packing" />
          <Column field="doses" header="Doses" />
          <Column field="shelfNumber" header="Rack/Shelf" />
          <Column body={actionBodyTemplate} header="Actions" />
        </DataTable>

        <ViewProductDialog
          visible={!!viewProduct}
          product={viewProduct}
          onHide={() => setViewProduct(null)}
        />

        <EditProductDialog
          visible={!!editingProduct}
          product={editingProduct}
          onHide={() => setEditingProduct(null)}
          onSuccess={loadProducts}
          onUpdate={handleUpdate}
        />

        <DeleteProductDialog
          visible={!!productToDelete}
          product={productToDelete}
          onHide={() => setProductToDelete(null)}
          onDelete={handleDelete}
          isLoading={isLoading}
        />
      </div>
    </>
  );
};
