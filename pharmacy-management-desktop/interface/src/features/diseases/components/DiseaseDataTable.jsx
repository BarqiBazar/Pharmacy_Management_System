import { useState, useEffect, useContext, useRef } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { OverlayPanel } from "primereact/overlaypanel";

import { hasPermission } from "@/utils/permissions";
import { DeleteDiseaseDialog } from "./DeleteDiseaseDialog";
import { EditDiseaseDialog } from "./EditDiseaseDialog";
import { useDisease } from "../hooks/useDisease";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";

/**
 * Diseases DataTable
 * - Server-side pagination, sorting, global filtering
 * - Preview of template products (overlay)
 * - Permissions for edit/delete
 */
export const DiseaseDataTable = ({ userPermissions = {}, userRole, isAdmin }) => {
  const [diseases, setDiseases] = useState([]);
  const [totalDiseases, setTotalDiseases] = useState(0);

  const [editingDisease, setEditingDisease] = useState(null);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [diseaseToDelete, setDiseaseToDelete] = useState(null);

  const [first, setFirst] = useState(0);          // paginator index (first row)
  const [rows, setRows] = useState(10);           // rows per page
  const [sortField, setSortField] = useState("name");
  const [sortOrder, setSortOrder] = useState(1);  // 1 asc, -1 desc
  const [globalFilterValue, setGlobalFilterValue] = useState("");

  const { getAllDiseases, deleteDisease, isLoading } = useDisease();
  const { showGlobalToast } = useContext(GlobalToastContext);
  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

  const canEdit =
    isAdmin ||
    hasPermission(userPermissions, "diseases.edit") ||
    userPermissions?.diseases?.edit;

  const canDelete =
    isAdmin ||
    hasPermission(userPermissions, "diseases.delete") ||
    userPermissions?.diseases?.delete;

  useEffect(() => {
    loadDiseases(0, rows, sortField, sortOrder, debouncedFilterValue);
    setFirst(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sortField, sortOrder, debouncedFilterValue]);

  const loadDiseases = async (page, rowsPerPage, sortField, sortOrder, filter = "") => {
    try {
      const response = await getAllDiseases(page, rowsPerPage, sortField, sortOrder, filter);
      setDiseases(response?.diseases || []);
      setTotalDiseases(response?.totalDiseases || 0);
    } catch (error) {
      setDiseases([]);
      setTotalDiseases(0);
      console.error(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load diseases",
      });
    }
  };

  // Pagination
  const onPageChange = (event) => {
    const pageIndex = event.first / event.rows;
    setFirst(event.first);
    setRows(event.rows);
    loadDiseases(pageIndex, event.rows, sortField, sortOrder, debouncedFilterValue);
  };

  // Sorting
  const onSort = (event) => {
    setSortField(event.sortField);
    setSortOrder(event.sortOrder);
    const pageIndex = first / rows;
    loadDiseases(pageIndex, rows, event.sortField, event.sortOrder, debouncedFilterValue);
  };

  // Global Filter
  const onGlobalFilterChange = (e) => {
    const value = e.target.value;
    setGlobalFilterValue(value);
  };

  // Edit
  const handleEdit = (disease) => setEditingDisease(disease);

  // Delete (open dialog)
  const openDeleteDiseaseModal = (disease) => {
    setDiseaseToDelete(disease);
    setDeleteDialogVisible(true);
  };

  // Delete (confirm)
  const handleDelete = async () => {
    try {
      let response = await deleteDisease(diseaseToDelete._id);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: `${response?.message}`,
        life: 3000,
      });
      const pageIndex = first / rows;
      await loadDiseases(pageIndex, rows, sortField, sortOrder, debouncedFilterValue);
    } catch (error) {
      showGlobalToast({
        severity: "warn",
        summary: "Warning",
        detail: `${error?.response?.data?.message || "Failed to delete disease"}`,
        life: 3000,
      });
    } finally {
      setDeleteDialogVisible(false);
      setDiseaseToDelete(null);
    }
  };

  // Header
  const header = (
    <div className="">
      <div className="flex justify-between items-center">
        <span className="m-0 text-xl font-semibold">Diseases</span>
        <IconField className="product-search" iconPosition="left">
          <InputIcon className="pi pi-search" />
          <InputText
            value={globalFilterValue}
            onChange={onGlobalFilterChange}
            placeholder="Search by disease name"
          />
        </IconField>
      </div>
      <div className="">
        <span className="m-0 text-lg font-semibold">
          Total: {totalDiseases}
        </span>
      </div>
    </div>
  );

  // Products preview overlay
  const opRef = useRef(null);
  const showProducts = (event, rowData) => {
    opRef.current?.toggle(event);
    setPreviewRows(
      (rowData?.products || []).map((p, i) => ({
        i: i + 1,
        name: p?.product?.name || "-",
        batch: p?.product?.batchNumber || "-",
        unit: p?.unit || "-",
        qty: p?.quantity ?? 0,
        retail: Number(p?.product?.retailPrice ?? 0),
        packing: Number(p?.product?.packing ?? 1),
      }))
    );
  };
  const [previewRows, setPreviewRows] = useState([]);

  const productsBody = (rowData) => {
    const count = rowData?.productCount || (rowData?.products?.length ?? 0);
    return (
      <div className="flex items-center gap-2">
        <Tag value={`${count} item${count === 1 ? "" : "s"}`} severity="info" />
        {count > 0 && (
          <Button
            type="button"
            size="small"
            label="View"
            icon="pi pi-eye"
            outlined
            onClick={(e) => showProducts(e, rowData)}
          />
        )}
      </div>
    );
  };

  const createdBody = (rowData) => {
    const d = rowData?.updatedAt || rowData?.createdAt;
    return d ? String(d).slice(0, 19).replace("T", " ") : "-";
  };

  // Actions
  const actionBodyTemplate = (rowData) => (
    <div className="flex items-center gap-3">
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
          onClick={() => openDeleteDiseaseModal(rowData)}
        />
      )}
    </div>
  );

  return (
    <>
      <div className="card">
        <DataTable
          value={diseases}
          lazy
          paginator
          rows={rows}
          totalRecords={totalDiseases}
          first={first}
          showGridlines
          rowsPerPageOptions={[10, 25, 50]}
          loading={isLoading}
          header={header}
          onPage={onPageChange}
          onSort={onSort}
          sortField={sortField}
          sortOrder={sortOrder}
          emptyMessage="No diseases found"
        >
          <Column
            header="#"
            body={(rowData, options) => first + options.rowIndex + 1}
            style={{ width: 70 }}
          />
          <Column field="name" header="Disease Name" sortable />
          <Column header="Template" body={productsBody} style={{ width: 200 }} />
          <Column field="productCount" sortable header="Items" style={{ width: 120 }} />
          <Column header="Updated" body={createdBody} style={{ width: 180 }} sortable sortField="updatedAt" />
          {(canEdit || canDelete) && <Column header="Actions" body={actionBodyTemplate} style={{ width: 160 }} />}
        </DataTable>
      </div>

      {/* Overlay with product lines preview */}
      <OverlayPanel ref={opRef} showCloseIcon dismissable className="w-[520px]">
        <div className="text-sm font-medium mb-2">Template Items</div>
        <div className="max-h-[45vh] overflow-auto">
          {(previewRows || []).length === 0 ? (
            <div className="text-muted-color">No items.</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2 pr-2 w-8">#</th>
                  <th className="py-2 pr-2">Product</th>
                  <th className="py-2 pr-2">Batch</th>
                  <th className="py-2 pr-2">Unit</th>
                  <th className="py-2 pr-2 text-right">Qty</th>
                </tr>
              </thead>
              <tbody>
                {previewRows.map((r) => (
                  <tr key={r.i} className="border-b last:border-0">
                    <td className="py-2 pr-2">{r.i}</td>
                    <td className="py-2 pr-2">{r.name}</td>
                    <td className="py-2 pr-2">{r.batch}</td>
                    <td className="py-2 pr-2">{r.unit}</td>
                    <td className="py-2 pr-2 text-right">{r.qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </OverlayPanel>

      {/* Edit */}
      <EditDiseaseDialog
        visible={!!editingDisease}
        disease={editingDisease}
        onHide={() => setEditingDisease(null)}
        onSuccess={() => {
          const pageIndex = first / rows;
          loadDiseases(pageIndex, rows, sortField, sortOrder, debouncedFilterValue);
        }}
      />

      {/* Delete */}
      <DeleteDiseaseDialog
        visible={deleteDialogVisible}
        disease={diseaseToDelete}
        onHide={() => {
          setDeleteDialogVisible(false);
          setDiseaseToDelete(null);
        }}
        onDelete={handleDelete}
        isLoading={isLoading}
      />
    </>
  );
};
