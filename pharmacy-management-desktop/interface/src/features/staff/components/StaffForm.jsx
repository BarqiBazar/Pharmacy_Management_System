import { useState, useContext, useMemo } from "react";
import { InputText } from "primereact/inputtext";
import { InputMask } from "primereact/inputmask";
import { Button } from "primereact/button";
import { InputNumber } from "primereact/inputnumber";
import { Password } from "primereact/password";
import { Checkbox } from "primereact/checkbox";

import { useStaff } from "../hooks/useStaff";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

/**
 * StaffForm component that handles both creation and editing
 */
export const StaffForm = ({
  initialData = null,
  onSuccess = null,
  onCancel = null,
  mode = "create", // 'create' or 'edit'
}) => {
  // Permission modules (extended & aligned with routes and navbar)
  const permissions = [
    // Core clinic ops
    { key: "appointments", label: "Appointments", actions: ["create", "view", "delete"] },
    { key: "patients", label: "Patients", actions: ["create", "view", "edit", "delete"] },
    { key: "procedures", label: "Procedures", actions: ["create", "view", "edit", "delete"] },
    { key: "diseases", label: "Diseases", actions: ["create", "view", "edit", "delete"] },
    { key: "doctors", label: "Doctors", actions: ["create", "view", "edit", "delete"] },

    // Inventory
    { key: "categories", label: "Categories", actions: ["create", "view", "edit", "delete"] },
    { key: "products", label: "Products", actions: ["create", "view", "edit", "delete"] },
    // Stock now includes special "bulkStock" to match navbar extra route
    { key: "stock", label: "Stock", actions: ["create", "view", "edit", "delete", "bulkStock","stockHistory"] },
    { key: "distributors", label: "Distributors", actions: ["create", "view", "edit", "delete"] },

    // Finance
    { key: "transactions", label: "Transactions", actions: ["create", "view"] },
    // { key: "refunds", label: "Refunds", actions: ["create", "view"] },
    { key: "expenses", label: "Expenses", actions: ["create", "view", "edit", "delete"] },
    { key: "expensecategories", label: "Expense Categories", actions: ["create", "view", "edit", "delete"] },

    // Reports (Sale Summary + Daily Inventory Ledger keyed off salesummary)
    { key: "salesummary", label: "Sales Summary", actions: ["create", "view"] },

    // Meta
    { key: "dashboard", label: "Dashboard", actions: ["view"] },
    { key: "staff", label: "Staff", actions: ["create", "view", "edit", "delete"] },
    { key: "settings", label: "Settings", actions: ["view"] },
  ];

  // Build default permissions object from the definition above
  const buildPerms = (seed) =>
    permissions.reduce((acc, { key, actions }) => {
      acc[key] = actions.reduce((actionAcc, action) => {
        // For edit mode, hydrate from initialData; otherwise defaults
        const fromInitial =
          seed?.permissions?.[key]?.[action] ??
          (key === "settings" && action === "view" ? true : false);

        actionAcc[action] = fromInitial;
        return actionAcc;
      }, {});
      return acc;
    }, {});

  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    cnic: initialData?.cnic || "",
    contactNumber: initialData?.contactNumber || "",
    username: initialData?.username || "",
    password: "",
    salary: initialData?.salary || null,
    permissions: buildPerms(initialData),
  });

  const { showGlobalToast } = useContext(GlobalToastContext);
  const { createStaff, isLoading, updateStaff } = useStaff();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleCheckboxChange = (permissionKey, action) => {
    setFormData((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [permissionKey]: {
          ...prev.permissions[permissionKey],
          [action]: !prev.permissions[permissionKey][action],
        },
      },
    }));
  };

  const handleSalaryChange = (e) => {
    setFormData({ ...formData, salary: e.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (mode === "edit" && initialData?._id) {
        let response = await updateStaff(initialData._id, formData);
        showGlobalToast({
          severity: "success",
          summary: "Success",
          detail: `${response?.message}`,
          life: 3000,
        });
      } else {
        let response = await createStaff(formData);
        showGlobalToast({
          severity: "success",
          summary: "Success",
          detail: `${response?.message}`,
          life: 3000,
        });
      }

      // Reset form (keep Settings:view true)
      setFormData({
        name: "",
        cnic: "",
        contactNumber: "",
        username: "",
        password: "",
        salary: null,
        permissions: buildPerms(null),
      });

      onSuccess?.();
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `${error?.response?.data?.message}`,
        life: 3000,
      });
    }
  };

  // Dynamically derive the union of all actions across modules.
  // This makes the table future-proof for custom actions like "bulkStock".
  const allActions = useMemo(() => {
    const set = new Set();
    permissions.forEach((p) => p.actions.forEach((a) => set.add(a)));
    // Order core CRUD first, then any custom actions alphabetically
    const core = ["create", "view", "edit", "delete"];
    const customs = [...set].filter((a) => !core.includes(a)).sort();
    return [...core, ...customs];
  }, [permissions]);

  // Pretty labels for headers
  const actionLabels = {
    create: "Create",
    view: "View",
    edit: "Edit",
    delete: "Delete",
    bulkStock: "Bulk Stock.",
    stockHistory: "Stock History",
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Personal Information */}
        <fieldset className="border rounded-sm p-4">
          <legend className="text-xl font-semibold">Personal Information</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div className="w-full">
              <label htmlFor="name" className="block">Name</label>
              <InputText
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter name"
                required
                className="w-full"
              />
            </div>
            <div className="w-full">
              <label htmlFor="cnic" className="block">CNIC</label>
              <InputMask
                id="cnic"
                name="cnic"
                value={formData.cnic}
                onChange={handleChange}
                mask="99999-9999999-9"
                placeholder="99999-9999999-9"
                required
                className="w-full"
              />
            </div>
            <div className="w-full">
              <label htmlFor="contactNumber" className="block">Contact Number</label>
              <InputMask
                id="contactNumber"
                name="contactNumber"
                value={formData.contactNumber}
                onChange={handleChange}
                mask="9999-9999999"
                placeholder="9999-9999999"
                required
                className="w-full"
              />
            </div>
            <div className="w-full">
              <label htmlFor="username" className="block">Username</label>
              <InputText
                id="username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                placeholder="Enter username"
                required
                className="w-full"
              />
            </div>
            <div className="w-full">
              <label htmlFor="password" className="block">Password</label>
              <Password
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                toggleMask
                placeholder="Enter password"
                minLength={6}
                className="w-full"
              />
            </div>
            <div className="w-full">
              <label htmlFor="salary" className="block">Salary</label>
              <InputNumber
                id="salary"
                name="salary"
                value={formData.salary}
                onChange={handleSalaryChange}
                placeholder="Enter salary"
                required
                className="w-full"
                min={0}
                minFractionDigits={0}
                maxFractionDigits={0}
              />
            </div>
          </div>
        </fieldset>

        {/* Manage Permissions */}
        <fieldset className="border rounded-sm p-4">
          <legend className="text-xl font-semibold">Manage Permissions</legend>
          <blockquote className="!mt-0 text-sm text-gray-600">
            Assign permissions carefully. POS users typically need Categories, Products, Stock (incl. Bulk Stock.), Appointments, Patients, Transactions and (optionally) Refunds.
          </blockquote>
          <table className="w-full border-collapse border mb-4 border-gray-300">
            <thead className="bg-gray-200 text-gray-700">
              <tr>
                <th className="px-4 py-2 text-left">Permissions</th>
                {allActions.map((action) => (
                  <th key={action} className="px-4 py-2">
                    {actionLabels[action] || action}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-gray-600">
              {permissions.map(({ key, label, actions }) => (
                <tr key={key} className="border-t">
                  <td className="px-4 py-2">{label}</td>
                  {allActions.map((action) => (
                    <td key={action} className="px-4 py-2 text-center">
                      {actions.includes(action) ? (
                        <Checkbox
                          checked={formData.permissions[key][action]}
                          onChange={() => handleCheckboxChange(key, action)}
                          disabled={key === "settings" && action === "view"}
                        />
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </fieldset>

        {/* Actions */}
        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button
              type="button"
              label="Cancel"
              severity="secondary"
              outlined
              icon="pi pi-times"
              size="small"
              onClick={onCancel}
            />
          )}
          <Button
            type="submit"
            label={mode === "edit" ? "Save Changes" : "Create Staff"}
            icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
            loading={isLoading}
            disabled={isLoading}
            size="small"
          />
        </div>
      </form>
    </div>
  );
};
