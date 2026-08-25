import { useState, useContext } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { InputMask } from "primereact/inputmask";

import { useDistributor } from "../hooks/useDistributor";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

/**
 * DistributorForm component that handles both creation and editing
 */
export const DistributorForm = ({
  initialData,
  onSuccess,
  onCancel,
  mode = "create", // 'create' or 'edit'
}) => {
  const [formData, setFormData] = useState({
    title: initialData?.title || "",
    address: initialData?.address || "",
    phone: initialData?.phone || "",
    booker: initialData?.booker || "",
    accountNumber: initialData?.accountNumber || "",
    ntn: initialData?.ntn || "",
  });

  const { showGlobalToast } = useContext(GlobalToastContext);

  const { createDistributor, updateDistributor, isLoading } = useDistributor();

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (mode === "edit" && initialData?._id) {
        let response = await updateDistributor(initialData._id, formData);
        showGlobalToast({
          severity: "success",
          summary: "Success",
          detail: `${response?.message}`,
          life: 3000,
        });
      } else {
        let response = await createDistributor(formData);
        showGlobalToast({
          severity: "success",
          summary: "Success",
          detail: `${response?.message}`,
          life: 3000,
        });
      }
      setFormData({
        title: "",
        address: "",
        phone: "",
        booker: "",
        accountNumber: "",
        ntn: "",
      });
      onSuccess?.();
    } catch (error) {
      console.error(error);
      showGlobalToast({
        severity: 'error',
        summary: 'Error',
        detail: `Something went wrong`,
        life: 3000,
      });
    }
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4 mb-3">
          <div className="w-full">
            <label htmlFor="title" className="block text-900 font-medium mb-2">
              Enter Distributor Title
            </label>
            <InputText
              id="title"
              name="title"
              type="text"
              placeholder="Distributor Title"
              className="w-full p-inputtext-sm"
              value={formData.title}
              maxLength={40}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              required
            />
          </div>
          <div className="w-full">
            <label
              htmlFor="address"
              className="block text-900 font-medium mb-2"
            >
              Enter Distributor Address
            </label>
            <InputText
              id="address"
              name="address"
              type="text"
              placeholder="Distributor Address"
              className="w-full p-inputtext-sm"
              value={formData.address}
              maxLength={40}
              onChange={(e) =>
                setFormData({ ...formData, address: e.target.value })
              }
              required
            />
          </div>
        </div>

        <div className="flex items-center gap-4 mb-3">
          <div className="w-full">
            <label htmlFor="phone" className="block text-900 font-medium mb-2">
              Distributor Phone Number
            </label>
            <InputMask
              id="phone"
              name="phone"
              value={formData.phone}
              placeholder="(999)-999-99999"
              required
              className="w-full p-inputtext-sm"
              mask="(999)-999-99999"
              onChange={(e) => setFormData({ ...formData, phone: e.value })}
            />
          </div>
          <div className="w-full">
            <label htmlFor="booker" className="block text-900 font-medium mb-2">
              Booker Phone Number
            </label>
            <InputMask
              id="booker"
              name="booker"
              value={formData.booker}
              placeholder="(999)-999-99999"
              required
              className="w-full p-inputtext-sm"
              mask="(999)-999-99999"
              onChange={(e) => setFormData({ ...formData, booker: e.value })}
            />
          </div>
        </div>

        <div className="flex items-center gap-4 mb-3">
          <div className="w-full">
            <label
              htmlFor="accountNumber"
              className="block text-900 font-medium mb-2"
            >
              Account Number
            </label>
            <InputText
              id="accountNumber"
              className="w-full p-inputtext-sm"
              name="accountNumber"
              value={formData.accountNumber}
              placeholder="Account Number"
              maxLength={25}
              onChange={(e) =>
                setFormData({ ...formData, accountNumber: e.target.value })
              }
            />
          </div>
          <div className="w-full">
            <label htmlFor="ntn" className="block text-900 font-medium mb-2">
              NTN Number
            </label>
            <InputText
              id="ntn"
              name="ntn"
              className="w-full p-inputtext-sm"
              value={formData.ntn}
              placeholder="Enter NTN Number"
              onChange={(e) =>
                setFormData({ ...formData, ntn: e.target.value })
              }
              maxLength={15}
            />
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button
              type="button"
              label="Cancel"
              severity="secondary"
              size="small"
              outlined
              icon="pi pi-times"
              onClick={onCancel}
            />
          )}
          <Button
            type="submit"
            label={mode === "edit" ? "Save Changes" : "Create Distributor"}
            icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
            loading={isLoading}
            size="small"
            disabled={isLoading}
          />
        </div>
      </form>
    </div>
  );
};
