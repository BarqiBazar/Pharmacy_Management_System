import { useState, useEffect, useContext } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";

import { hasPermission } from "@/utils/permissions";
import { DeleteCategoryDialog } from "./DeleteCategoryDialog";
import { EditCategoryDialog } from "./EditCategoryDialog";
import { useCategory } from "../hooks/useCategory";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";

export const CategoryDataTable = ({ userPermissions, userRole, isAdmin }) => {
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
  const { getAllCategories, updateCategory, deleteCategory, isLoading } =
    useCategory();
  const canEdit = isAdmin || userPermissions.categories?.edit;
  const canDelete = isAdmin || userPermissions.categories?.delete;

  const { showGlobalToast } = useContext(GlobalToastContext);
  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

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
    filter = ""
  ) => {
    try {
      const response = await getAllCategories(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter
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
    loadCategories(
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
    loadCategories(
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

  /**
   * Render Header
   */
  const renderHeader = () => {
    return (
      <div className="">
        <div className="flex justify-between items-center">
          <span className="m-0 text-xl font-semibold">Categories</span>
          <IconField className="product-search" iconPosition="left">
            <InputIcon className="pi pi-search" />
            <InputText
              value={globalFilterValue}
              onChange={onGlobalFilterChange}
              placeholder="Search By Category Name"
            />
          </IconField>
        </div>
        <div className="">
          <span className="m-0 text-lg font-semibold">
            Categories Count: {totalCategories}
          </span>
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
          <Column field="productCount" sortable header="Quantity" />
          {canEdit && <Column header="Actions" body={actionBodyTemplate} />}
        </DataTable>
      </div>

      <EditCategoryDialog
        visible={!!editingCategory}
        category={editingCategory}
        onHide={() => setEditingCategory(null)}
        onUpdate={handleUpdate}
        onSuccess={() => loadCategories(first / rows, rows)}
      />

      <DeleteCategoryDialog
        visible={!!categoryToDelete}
        category={categoryToDelete}
        onHide={() => setCategoryToDelete(null)}
        onDelete={handleDelete}
        isLoading={isLoading}
      />
    </>
  );
};
