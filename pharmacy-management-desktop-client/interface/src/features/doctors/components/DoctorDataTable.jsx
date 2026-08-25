import { useState, useEffect, useContext } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";

import { hasPermission } from "@/utils/permissions";
import { DeleteDoctorDialog } from "./DeleteDoctorDialog";
import { EditDoctorDialog } from "./EditDoctorDialog";
import { useDoctor } from "../hooks/useDoctor";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useDebounce } from "@/hooks/useDebounce";

export const DoctorDataTable = ({ userPermissions, userRole, isAdmin }) => {
  const [doctors, setDoctors] = useState([]);



  const [totalDoctors, setTotalDoctors] = useState(0);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [doctorName, setDoctorName] = useState("");
  const [specialization, setSpecialization] = useState([]);
  const [username, setUsername] = useState([]);
  const [password, setPassword] = useState([]);
  const [role, setRole] = useState("Doctor");
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [doctorToDelete, setDoctorToDelete] = useState(null);
  const [first, setFirst] = useState(0); // Track current page index
  const [rows, setRows] = useState(10); // Rows per page
  const [sortField, setSortField] = useState("name"); // Default sort field
  const [sortOrder, setSortOrder] = useState(1); // 1 for ascending, -1 for descending
  const [globalFilterValue, setGlobalFilterValue] = useState(""); // Current search input
  const { getAllDoctors, updateDoctor, deleteDoctor, isLoading } =
    useDoctor();
  const canEdit = isAdmin || userPermissions.doctors?.edit;
  const canDelete = isAdmin || userPermissions.doctors?.delete;

  const { showGlobalToast } = useContext(GlobalToastContext);
  const debouncedFilterValue = useDebounce(globalFilterValue, 500);

  // Fetch doctors whenever debounced filter value changes
  useEffect(() => {
    loadDoctors(0, rows, sortField, sortOrder, debouncedFilterValue);
  }, [rows, sortField, sortOrder, debouncedFilterValue]);

  /**
   * Load Doctors with Pagination
   */
  const loadDoctors = async (
    page,
    rowsPerPage,
    sortField,
    sortOrder,
    filter = ""
  ) => {
    try {
      const response = await getAllDoctors(
        page,
        rowsPerPage,
        sortField,
        sortOrder,
        filter
      );
      setDoctors(response?.doctors);

      setTotalDoctors(response?.totalDoctors || 0);
    } catch (error) {
      setDoctors([]);
      setTotalDoctors(0);
      console.error(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load doctors",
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
    loadDoctors(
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
    loadDoctors(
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
   * Open edit doctor modal
   * @param {*} doctor
   */
  const handleEdit = (doctor) => {
    setEditingDoctor(doctor);
    setDoctorName(doctor.name);
    setUsername(doctor?.username)
    setSpecialization(doctor?.specialization)
    setPassword(doctor?.password)
    setRole(doctor.role)
  };

  /**
   * Update Doctor
   */
  const handleUpdate = async () => {
    try {
      await updateDoctor(editingDoctor._id, doctorName, specialization, username, password, role);
      await loadDoctors(first, rows, sortField, sortOrder, debouncedFilterValue);

      setEditingDoctor(null);
    } catch (error) {
      console.error("Update failed:", error);
    }
  };

  /**
 * Open delete doctor modal
 * @param {*} doctor
 */
  const openDeleteDoctorModal = (doctor) => {
    setDoctorToDelete(doctor);
  };

  /**
   * Delete Doctor
   */
  const handleDelete = async () => {
    try {
      let response = await deleteDoctor(doctorToDelete._id);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: `${response?.message}`,
        life: 3000,
      });
      await loadDoctors(first, rows, sortField, sortOrder, debouncedFilterValue);
      setDoctorToDelete(null);
    } catch (error) {
      showGlobalToast({
        severity: "warn",
        summary: "Warning",
        detail: `${error?.response?.data?.message}`,
        life: 3000,
      });
      setDoctorToDelete(null);
    }
  };

  /**
   * Render Header
   */
  const renderHeader = () => {
    return (
      <div className="">
        <div className="flex justify-between items-center">
          <span className="m-0 text-xl font-semibold">Doctors</span>
          <IconField className="product-search" iconPosition="left">
            <InputIcon className="pi pi-search" />
            <InputText
              value={globalFilterValue}
              onChange={onGlobalFilterChange}
              placeholder="Search By Doctor Name"
            />
          </IconField>
        </div>
        <div className="">
          <span className="m-0 text-lg font-semibold">
            Doctors Count: {totalDoctors}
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
          onClick={() => openDeleteDoctorModal(rowData)}
        />
      )}
    </div>
  );

  return (
    <>
      <div className="card">
        <DataTable
          value={doctors}
          lazy
          paginator
          rows={rows}
          totalRecords={totalDoctors}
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
          <Column field="name" header="Doctor Name" sortable />
          <Column field="username" header="Username" />
          <Column field="specialization" header="Specialization" />
          {/* <Column field="password" header="Password" /> */}
          {canEdit && <Column header="Actions" body={actionBodyTemplate} />}
        </DataTable>
      </div>

      <EditDoctorDialog
        visible={!!editingDoctor}
        doctor={editingDoctor}
        onHide={() => setEditingDoctor(null)}
        onUpdate={handleUpdate}
        onSuccess={() => loadDoctors(first / rows, rows)}
      />

      <DeleteDoctorDialog
        visible={!!doctorToDelete}
        doctor={doctorToDelete}
        onHide={() => setDoctorToDelete(null)}
        onDelete={handleDelete}
        isLoading={isLoading}
      />
    </>
  );
};
