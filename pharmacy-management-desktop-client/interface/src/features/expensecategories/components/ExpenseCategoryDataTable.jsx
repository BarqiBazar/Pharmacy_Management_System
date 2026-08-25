import { useState, useEffect, useContext } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";

import { hasPermission } from "@/utils/permissions";
import { DeleteExpenseCategoryDialog } from "./DeleteExpenseCategoryDialog";
import { EditExpenseCategoryDialog } from "./EditExpenseCategoryDialog";
import { useExpenseCategory } from "../hooks/useExpenseCategory";
import { DateRangeSelector } from "./DateRangeSelector"; // adjust path as needed
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";

export const ExpenseCategoryDataTable = ({ userPermissions, userRole, isAdmin }) => {
  const [categories, setCategories] = useState([]);
  const [totalCategories, setTotalCategories] = useState(0);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryName, setCategoryName] = useState("");
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [first, setFirst] = useState(0); // Track current page index
  const [rows, setRows] = useState(10); // Rows per page
  const [sortField, setSortField] = useState("name"); // Default sort field
  const [sortOrder, setSortOrder] = useState(1); // 1 for ascending, -1 for descending
  const [globalFilterValue, setGlobalFilterValue] = useState(""); // Current search input
  const { getAllCategories, updateCategory, deleteCategory, isLoading } = useExpenseCategory();
  const canEdit = isAdmin || userPermissions.categories?.edit;
  const canDelete = isAdmin || userPermissions.categories?.delete;
  const { showGlobalToast } = useContext(GlobalToastContext);
  const debouncedFilterValue = useDebounce(globalFilterValue, 500);
  const [dateRange, setDateRange] = useState(null);
  const [isDateFilterActive, setIsDateFilterActive] = useState(false);
  // Fetch categories whenever debounced filter value changes
  useEffect(() => {
    loadCategories(0, rows, sortField, sortOrder, debouncedFilterValue);
  }, [rows, sortField, sortOrder, debouncedFilterValue]);
  /**
   * Load Categories with Pagination
   */
  const loadCategories = async (
    page,
    rowsPerPage,
    sortField,
    sortOrder,
    filter = "",
    startDate = null,
    endDate = null
  ) => {
    try {
      const response = await getAllCategories(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter,
        startDate,
        endDate
      );
      setCategories(response?.categories);
      setTotalCategories(response?.totalCategories || 0);
    } catch (error) {
      setCategories([]);
      setTotalCategories(0);
      console.error(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load categories",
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

    const [start, end] = isDateFilterActive && dateRange ?
      [dateRange[0]?.toISOString(), dateRange[1]?.toISOString()] : [null, null];

    loadCategories(
      pageIndex,
      event.rows,
      sortField,
      sortOrder,
      debouncedFilterValue,
      start,
      end
    );
  };

  /**
   * Handle Sorting
   */
  const onSort = (event) => {
    setSortField(event.sortField);
    setSortOrder(event.sortOrder);

    const [start, end] = isDateFilterActive && dateRange ?
      [dateRange[0]?.toISOString(), dateRange[1]?.toISOString()] : [null, null];

    loadCategories(
      first / rows,
      rows,
      event.sortField,
      event.sortOrder,
      debouncedFilterValue,
      start,
      end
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
   * Open edit category modal
   * @param {*} category
   */
  const handleEdit = (category) => {
    setEditingCategory(category);
    setCategoryName(category.name);
  };

  /**
   * Update Category
   */
  const handleUpdate = async () => {
    try {
      await updateCategory(editingCategory._id, categoryName);
      await loadCategories(first, rows, sortField, sortOrder, debouncedFilterValue);

      setEditingCategory(null);
    } catch (error) {
      console.error("Update failed:", error);
    }
  };

  /**
 * Open delete category modal
 * @param {*} category
 */
  const openDeleteCategoryModal = (category) => {
    setCategoryToDelete(category);
  };

  /**
   * Delete Category
   */
  const handleDelete = async () => {
    try {
      let response = await deleteCategory(categoryToDelete._id);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: `${response?.message}`,
        life: 3000,
      });
      await loadCategories(first, rows, sortField, sortOrder, debouncedFilterValue);
      setCategoryToDelete(null);
    } catch (error) {
      showGlobalToast({
        severity: "warn",
        summary: "Warning",
        detail: `${error?.response?.data?.message}`,
        life: 3000,
      });
      setCategoryToDelete(null);
    }
  };
  const handleApplyDateRange = (range) => {
    if (range && range.length === 2) {
      const [start, end] = range;
      setIsDateFilterActive(true);
      setFirst(0);
      loadCategories(
        0,
        rows,
        sortField,
        sortOrder,
        debouncedFilterValue,
        start.toISOString(),
        end.toISOString()
      );
    }
  };

  const handleClearDateRange = () => {
    setDateRange(null);
    setIsDateFilterActive(false);
    setFirst(0);
    loadCategories(0, rows, sortField, sortOrder, debouncedFilterValue);
  };
  /**
   * Render Header
   */
  const renderHeader = () => {
    return (
      <div className="">
        <div className="flex justify-between items-center mb-3">
          <span className="m-0 text-xl font-semibold">Categories({totalCategories})</span>
          <IconField className="product-search" iconPosition="left">
            <InputIcon className="pi pi-search" />
            <InputText
              value={globalFilterValue}
              onChange={onGlobalFilterChange}
              placeholder="Search By Category Name"
            />
          </IconField>
        </div>

        {/* Date Range Selector */}
        <div className="mb-3">
          <DateRangeSelector
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            onApply={handleApplyDateRange}
            onClear={handleClearDateRange}
          />
          {isDateFilterActive && (
            <div className="mt-2 text-sm text-blue-600">
              Showing data for: {dateRange[0]?.toLocaleDateString()} - {dateRange[1]?.toLocaleDateString()}
            </div>
          )}
        </div>
      </div>
    );
  };
  const header = renderHeader();
  /**
   * Render Action Column
   */
  const actionBodyTemplate = (rowData) => (
    <div className="flex items-center gap-4">
      {canEdit && (
        <Button
          icon="pi pi-pencil"
          severity="info"
          outlined
          rounded
          tooltip="Edit"
          tooltipOptions={{ position: "bottom" }}
          onClick={() => handleEdit(rowData)}
        />
      )}
      {canDelete && (
        <Button
          icon="pi pi-trash"
          severity="danger"
          outlined
          rounded
          tooltip="Delete"
          tooltipOptions={{ position: "bottom" }}
          onClick={() => openDeleteCategoryModal(rowData)}
        />
      )}
    </div>
  );

  return (
    <>
      <div className="card">
        <DataTable
          value={categories}
          lazy
          paginator
          rows={rows}
          totalRecords={totalCategories}
          first={first}
          showGridlines
          rowsPerPageOptions={[10, 25, 50]}
          loading={isLoading}
          globalFilterFields={["name"]}
          header={header}
          onPage={onPageChange}
          onSort={onSort}
          sortField={sortField}
          sortOrder={sortOrder}
        >
          <Column
            body={(rowData, options) => options.rowIndex + 1}
            header="S. No"
          />
          <Column field="name" header="Category Name" sortable />
          <Column
            field="expenseCount"
            header="Expense Count"
            sortable
            body={(rowData) => rowData.expenseCount || 0}
          />
          <Column
            field="totalAmount"
            header="Total Amount"
            sortable
            body={(rowData) => new Intl.NumberFormat("en-PK", {
              style: "currency",
              currency: "PKR",
            }).format(rowData.totalAmount || 0)}
          />
          {canEdit && <Column header="Actions" body={actionBodyTemplate} />}
        </DataTable>
      </div>

      <EditExpenseCategoryDialog
        visible={!!editingCategory}
        category={editingCategory}
        onHide={() => setEditingCategory(null)}
        onUpdate={handleUpdate}
        onSuccess={() => loadCategories(first / rows, rows)}
      />

      <DeleteExpenseCategoryDialog
        visible={!!categoryToDelete}
        category={categoryToDelete}
        onHide={() => setCategoryToDelete(null)}
        onDelete={handleDelete}
        isLoading={isLoading}
      />
    </>
  );
};
