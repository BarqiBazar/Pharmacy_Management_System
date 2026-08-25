import { useState, useEffect, useContext } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { ConfirmDialog } from "primereact/confirmdialog";
import { DeleteStaffDialog } from "./DeleteStaffDialog";
import { EditStaffDialog } from "./EditStaffDialog";
import { FilterMatchMode } from "primereact/api";
import { InputIcon } from "primereact/inputicon";
import { IconField } from "primereact/iconfield";
import { InputText } from "primereact/inputtext";

import { useStaff } from "../hooks/useStaff";
import { useElectronAuth } from "@/hooks/useElectronAuth";

import { GlobalToastContext } from "@/providers/GlobalToastProvider";

export const StaffDataTable = () => {
  const { showGlobalToast } = useContext(GlobalToastContext);

  const [staffMembers, setStaffMembers] = useState([]);
  const [editingStaffMember, setEditingStaffMember] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    password: "",
    role: null,
    salary: 0,
  });
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState(null);
  const { createStaff, deleteStaff, getAllStaff, isLoading, updateStaff } =
    useStaff();
  const { authData } = useElectronAuth();

  const [globalFilterValue, setGlobalFilterValue] = useState("");
  const [filters, setFilters] = useState({
    global: { value: null, matchMode: FilterMatchMode.STARTS_WITH },
  });
  const onGlobalFilterChange = (e) => {
    const value = e.target.value;
    let _filters = { ...filters };

    _filters["global"].value = value;

    setFilters(_filters);
    setGlobalFilterValue(value);
  };

  useEffect(() => {
    loadStaff();
  }, []);

  /**
   * Load Staff
   */
  const loadStaff = async () => {
    try {
      const response = await getAllStaff();
      setStaffMembers(response);
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load staff",
      });
    }
  };

  /**
   * Delete staff
   */
  const handleDelete = async () => {
    try {
      await deleteStaff(staffToDelete._id);
      setStaffMembers(
        staffMembers.filter((staff) => staff._id !== staffToDelete._id)
      );
      setDeleteDialogVisible(false);
      showGlobalToast({
        severity: "success",
        summary: "Deleted",
        detail: `${staffToDelete.name} has been removed.`,
        life: 3000,
      });
    } catch (error) {
      console.error("Staff Deletion failed:", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: error?.response?.data?.message || "Failed to delete staff.",
        life: 3000,
      });
    }
  };

  /**
   * Open edit category modal
   * @param {*} category
   */
  const handleEdit = (staff) => {
    setEditingStaffMember(staff);
    setFormData({
      name: staff.name,
      username: staff.username,
      salary: staff.salary,
      password: staff.password,
      role: staff.role,
    });
  };

  /**
   * Update Category
   */
  const handleUpdate = async () => {
    try {
      await updateStaff(editingStaffMember._id, formData);
      await loadStaff();
      setEditingStaffMember(null);
      setFormData({
        name: "",
        username: "",
        password: "",
        role: null,
        salary: 0,
      });
    } catch (error) {
      console.error("Update failed:", error);
    }
  };

  const actionBodyTemplate = (rowData) => (
    <div className="flex items-center gap-4">
      <Button
        icon="pi pi-pencil"
        severity="warning"
        outlined
        rounded
        tooltip="Edit"
        tooltipOptions={{ position: "bottom" }}
        onClick={() => handleEdit(rowData)}
      />
      <Button
        icon="pi pi-trash"
        severity="danger"
        outlined
        rounded
        tooltip="Delete"
        tooltipOptions={{ position: "bottom" }}
        onClick={() => {
          setStaffToDelete(rowData);
          setDeleteDialogVisible(true);
        }}
      />
    </div>
  );

  const renderHeader = () => {
    return (
      <div className="flex justify-between items-center">
        <span className="m-0 text-xl font-semibold">Staff Members</span>
        <IconField className="product-search" iconPosition="left">
          <InputIcon className="pi pi-search" />
          <InputText
            value={globalFilterValue}
            onChange={onGlobalFilterChange}
            placeholder="Search By Name or Role"
          />
        </IconField>
      </div>
    );
  };
  const header = renderHeader();

  /**
   * Format date
   *
   */
  const formatDate = (rowData) => {
    const date = new Date(rowData.createdAt);
    if (!rowData.createdAt || isNaN(date.getTime())) {
      return "N/A";
    }

    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  };

  return (
    <>
      <div className="card">
        <ConfirmDialog />
        <DataTable
          value={staffMembers}
          loading={isLoading}
          paginator
          rows={10}
          className="p-datatable-sm"
          sortField="name"
          sortOrder={1}
          stripedRows
          header={header}
          showGridlines
          globalFilterFields={["name", "role"]}
          filters={filters}
        >
          <Column field="name" header="Name" sortable />
          <Column field="username" header="Username" />
          <Column field="cnic" header="CNIC" />
          <Column field="contactNumber" header="Contact Number" />
          <Column field="salary" 
           body={(rowData) =>
            new Intl.NumberFormat("en-PK",{style: 'currency', currency: 'PKR' }).format(rowData.salary)
          }
          header="Salary" />
          <Column field="lastLogin" body={formatDate} header="Last Login" />
          <Column body={actionBodyTemplate} header="Actions" />
        </DataTable>

        <DeleteStaffDialog
          visible={deleteDialogVisible}
          staff={staffToDelete}
          onHide={() => setDeleteDialogVisible(false)}
          onDelete={handleDelete}
          isLoading={isLoading}
        />

        <EditStaffDialog
          visible={!!editingStaffMember}
          staff={editingStaffMember}
          onHide={() => setEditingStaffMember(null)}
          onUpdate={handleUpdate}
          onSuccess={loadStaff}
        />
      </div>
    </>
  );
};
