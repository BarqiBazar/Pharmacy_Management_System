import { useEffect, useState, useContext } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import jsPDF from "jspdf";
import "jspdf-autotable";

import { useProcedure } from "../hooks/useProcedure";
import { EditProcedureDialog } from "./EditProcedureDialog";
import { DeleteProcedureDialog } from "./DeleteProcedureDialog";
import { useAuth } from "@/hooks/useAuth";
import { hasPermission } from "@/utils/permissions";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";

const ProceduresDatatable = () => {
  const { getAllProcedures, deleteProcedure, updateProcedure, isLoading } =
    useProcedure(); // Use Procedure Hook
  const [procedures, setProcedures] = useState([]);
  const [totalProcedures, setTotalProcedures] = useState(0);
  const [selectedProcedure, setSelectedProcedure] = useState(null);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [viewProcedureDialogVisible, setViewProcedureDialogVisible] =
    useState(false);

  const [first, setFirst] = useState(0); // Track current page index
  const [rows, setRows] = useState(10); // Rows per page
  const [sortField, setSortField] = useState("name"); // Default sort field
  const [sortOrder, setSortOrder] = useState(1); // 1 for ascending, -1 for descending
  const [globalFilterValue, setGlobalFilterValue] = useState(""); // Current search input

  const { showGlobalToast } = useContext(GlobalToastContext);

  const [editingProcedure, setEditingProcedure] = useState(null);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);

  const { isAdmin, userPermissions } = useAuth();
  const canEdit =
    isAdmin || hasPermission(userPermissions, "distributors", "edit");
  const canDelete =
    isAdmin || hasPermission(userPermissions, "distributors", "delete");

  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

  // Fetch procedures from the backend
  const loadProcedures = async (
    page,
    rowsPerPage,
    sortField,
    sortOrder,
    filter = ""
  ) => {
    try {
      const response = await getAllProcedures(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter
      );
      setProcedures(response?.procedures);
      setTotalProcedures(response?.totalProcedures);
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  useEffect(() => {
    loadProcedures(0, rows, sortField, sortOrder, debouncedFilterValue);
  }, [rows, sortField, sortOrder, debouncedFilterValue]);

  /**
   * Handle Pagination
   */
  const onPageChange = (event) => {
    const pageIndex = event.first / event.rows;
    setFirst(event.first);
    setRows(event.rows);
    loadProcedures(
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
    loadProcedures(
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
   * Open the Edit Dialog
   */
  const openEditDialog = (rowData) => {
    setSelectedProcedure(rowData);
    setDialogVisible(true);
  };

  /**
   * Open the View Dialog
   */
  const openViewDialog = (rowData) => {
    setSelectedProcedure(rowData);
    setViewProcedureDialogVisible(true);
  };

  const handleEdit = (procedure) => {
    setEditingProcedure(procedure);
  };

  /**
   * Handle Procedure Deletion
   */
  const handleDeleteProcedure = async (rowData) => {
    try {
      await deleteProcedure(rowData?._id);
      await loadProcedures(
        first,
        rows,
        sortField,
        sortOrder,
        debouncedFilterValue
      );
    } catch (error) {
      console.error("Failed to delete procedure", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Handle Procedure Type Deletion
   */
  const handleDelete = async () => {
    try {
      let response = await deleteProcedure(selectedProcedure?._id);
      setDeleteDialogVisible(false);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: `${response?.message}`,
        life: 3000,
      });
      await loadProcedures(
        first,
        rows,
        sortField,
        sortOrder,
        debouncedFilterValue
      );
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Save changes to procedure
   */
  const saveProcedure = async () => {
    try {
      await updateProcedure(selectedProcedure.id, selectedProcedure);
      setDialogVisible(false);
      await loadProcedures(
        first,
        rows,
        sortField,
        sortOrder,
        debouncedFilterValue
      ); // Refresh the procedures list
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `Something went wrong...`,
        life: 3000,
      });
    }
  };

  /**
   * Print Procedure Rate Sheet as PDF
   */
  const printProcedureRateSheet = () => {
    if (!selectedProcedure) return;

    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`Procedure Rate Sheet: ${selectedProcedure.name}`, 15, 20);

    // Procedure Details Table
    const procedureData =
      selectedProcedure?.types?.map((type, index) => [
        index + 1,
        type,
        selectedProcedure.fees?.[index]
          ? `$${selectedProcedure.fees[index]}`
          : "N/A",
      ]) || [];

    doc.autoTable({
      startY: 30,
      head: [["#", "Procedure Type", "Fee (USD)"]],
      body: procedureData,
      theme: "grid",
    });

    doc.save(`${selectedProcedure.name}_Rate_Sheet.pdf`);
  };

  /**
   * Table Actions
   */
  const actionBodyTemplate = (rowData) => (
    <div className="flex gap-2">
      {canEdit && (
        <Button
          icon="pi pi-pencil"
          tooltip="Edit"
          severity="warning"
          className="p-button-rounded p-button-outlined"
          onClick={() => handleEdit(rowData)}
        />
      )}
      <Button
        icon="pi pi-eye"
        tooltip="View"
        className="p-button-rounded p-button-outlined"
        onClick={() => openViewDialog(rowData)}
      />
      {/* <Button
        icon="pi pi-trash"
        tooltip="Delete"
        severity="danger"
        className="p-button-rounded p-button-outlined"
        onClick={() => {
          setSelectedProcedure(rowData);
          setDeleteDialogVisible(true);
        }}
      /> */}
    </div>
  );

  const printAllProceduresRateList = () => {
    if (procedures.length === 0) {
      showGlobalToast({
        severity: "warn",
        summary: "Warning",
        detail: "No procedures available to print.",
        life: 3000,
      });
      return;
    }

    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("Complete Procedure Rate List", 15, 20);
    doc.setFontSize(12);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 15, 30);

    const allProceduresData = [];

    procedures.forEach((procedure, procedureIndex) => {
      procedure.types.forEach((type, typeIndex) => {
        allProceduresData.push([
          procedureIndex + 1,
          procedure.name,
          type,
          new Intl.NumberFormat("en-PK", {
            style: "currency",
            currency: "PKR",
          }).format(procedure.fees?.[typeIndex] || 0),
        ]);
      });
    });

    doc.autoTable({
      startY: 35,
      head: [["#", "Procedure Name", "Type", "Fee (PKR)"]],
      body: allProceduresData,
      theme: "grid",
      styles: { fontSize: 10 },
    });

    doc.save("Procedure_Rate_List.pdf");
  };

  /**
   * Render Header for the Table
   */
  const renderHeader = () => (
    <div className="flex justify-between items-center">
      <div className="flex gap-2 items-center">
        <span className="m-0 text-xl font-semibold">Procedures<sup className="!text-sm">({totalProcedures})</sup></span>
        <Button
          tooltip="Print Rate List"
          icon="pi pi-print"
          severity="danger"
          className="p-button-sm"
          onClick={printAllProceduresRateList}
        />
      </div>
      <IconField className="product-search" iconPosition="left">
        <InputIcon className="pi pi-search" />
        <InputText
          value={globalFilterValue}
          onChange={(e) => setGlobalFilterValue(e.target.value)}
          placeholder="Search By Name"
        />
      </IconField>
    </div>
  );

  return (
    <div className="card">
      {/* Data Table */}
      <DataTable
        value={procedures}
        lazy
        paginator
        rows={rows}
        rowsPerPageOptions={[10, 25, 50]}
        stripedRows
        showGridlines
        totalRecords={totalProcedures}
        header={renderHeader()}
        emptyMessage="No procedures found."
        loading={isLoading}
        first={first}
        onPage={onPageChange}
        onSort={onSort}
        sortField={sortField}
        sortOrder={sortOrder}
      >
        <Column
          header="S. No."
          body={(rowData, { rowIndex }) => rowIndex + 1}
        />
        <Column field="name" sortable header="Procedure Name" />
        <Column header="Actions" body={actionBodyTemplate} />
      </DataTable>

      {/* Edit Procedure Dialog */}
      <EditProcedureDialog
        visible={!!editingProcedure}
        procedure={editingProcedure}
        onHide={() => setEditingProcedure(null)}
        onSuccess={loadProcedures}
      />

      {/* View Procedure Dialog */}
      <Dialog
        header={`View Procedure: ${selectedProcedure?.name}`}
        visible={viewProcedureDialogVisible}
        style={{ width: "40rem", borderRadius: "12px" }}
        modal
        draggable={false}
        position="top"
        onHide={() => setViewProcedureDialogVisible(false)}
        closeOnEscape={true}
      >
        <h5 className="text-gray-900">Procedure Details</h5>
        <table className="w-full border border-gray-300 mt-2">
          <thead className="bg-gray-100">
            <tr>
              <th className="border p-2">#</th>
              <th className="border p-2">Type</th>
              <th className="border p-2">Fee</th>
            </tr>
          </thead>
          <tbody>
            {selectedProcedure?.types?.map((type, index) => (
              <tr key={index}>
                <td className="border p-2">{index + 1}</td>
                <td className="border p-2">{type}</td>
                <td className="border p-2">
                  {selectedProcedure.fees?.[index]
                    ? new Intl.NumberFormat("en-PK", {
                        style: "currency",
                        currency: "PKR",
                      }).format(selectedProcedure.fees[index])
                    : "N/A"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end gap-2 mt-4">
          <Button
            label="Print Rate Sheet"
            icon="pi pi-print"
            onClick={printProcedureRateSheet}
          />
          <Button
            label="Close"
            severity="secondary"
            onClick={() => setViewProcedureDialogVisible(false)}
          />
        </div>
      </Dialog>

      {/* Delete Procedure */}
      <DeleteProcedureDialog
        visible={deleteDialogVisible}
        procedure={selectedProcedure}
        onHide={() => setDeleteDialogVisible(false)}
        onDelete={handleDelete}
        isLoading={isLoading}
      />
    </div>
  );
};

export default ProceduresDatatable;
