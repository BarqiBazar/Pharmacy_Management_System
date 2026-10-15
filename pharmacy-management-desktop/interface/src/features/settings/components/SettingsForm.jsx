import { useEffect, useState, useContext } from "react";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import { Dropdown } from "primereact/dropdown";
import { Button } from "primereact/button";

const EXPIRY_POLICIES = [
  { label: "Warn only (allow sale)", value: "warn" },
  { label: "Block expired batches", value: "block" },
];

const BACKUP_FREQUENCIES = [
  { label: "Off (no automatic backup)", value: "off" },
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
];

import { useSetting } from "../hooks/useSetting";
import { backupApi } from "../api/settingApi";
import { useMacAddress } from "@/hooks/useMacAddress";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useSettings } from "@/hooks/useSettings";

export const SettingsForm = ({ initialData, onSuccess, onCancel }) => {
  const { showGlobalToast } = useContext(GlobalToastContext);
  const { settings, bookedAppointmentsCount } = useSettings();
  const [isValidTime, setIsValidTime] = useState(true);

  // Consolidate all form data including systemType, serverIp, macAddress
  const [formData, setFormData] = useState({
    clinicName: initialData?.clinicName || "",
    clinicLocation: initialData?.clinicLocation || "",
    clinicContactNumber: initialData?.clinicContactNumber || "",
    clinicSecondContactNumber: initialData?.clinicSecondContactNumber || "",
    licenseNumber: initialData?.licenseNumber || "",
    expiryPolicy: initialData?.expiryPolicy || "warn",
    backupFrequency: initialData?.backupFrequency || "off",
    appointmentGap: initialData?.appointmentGap || 5,
    appointmentStartTime: initialData?.appointmentStartTime || "09:00",
    appointmentEndTime: initialData?.appointmentEndTime || "17:00",
    logo: initialData?.logo || "",
  });

  const [previewImage, setPreviewImage] = useState(formData.logo || "");
  const { createSetting, isLoading } = useSetting();
  const [isFormValid, setIsFormValid] = useState(false);

  // Local backup status (last run, location, recent backups).
  const [backupStatus, setBackupStatus] = useState(null);
  const [backupRunning, setBackupRunning] = useState(false);

  useEffect(() => {
    loadSettings();
  }, [settings]);

  useEffect(() => {
    refreshBackupStatus();
  }, []);

  const refreshBackupStatus = async () => {
    try {
      const status = await backupApi.getStatus();
      setBackupStatus(status);
    } catch (error) {
      // Non-fatal: the backup panel just shows "unavailable".
      console.error("Failed to load backup status", error);
    }
  };

  const formatDateTime = (iso) => {
    if (!iso) return "Never";
    try {
      return new Date(iso).toLocaleString("en-PK", {
        timeZone: "Asia/Karachi",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "numeric",
        hour12: true,
      });
    } catch {
      return iso;
    }
  };

  const handleBackupNow = async () => {
    try {
      setBackupRunning(true);
      const result = await backupApi.runNow();
      showGlobalToast({
        severity: "success",
        summary: "Backup Complete",
        detail: `${result?.totalDocs ?? 0} records backed up.`,
      });
      await refreshBackupStatus();
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Backup Failed",
        detail: error?.response?.data?.message || "Could not create a backup.",
      });
    } finally {
      setBackupRunning(false);
    }
  };

  const loadSettings = async () => {
    try {
      setFormData((prevData) => ({
        ...prevData,
        clinicName: settings?.clinicName || "",
        clinicLocation: settings?.clinicLocation || "",
        clinicContactNumber: settings?.clinicContactNumber || "",
        clinicSecondContactNumber: settings?.clinicSecondContactNumber || "",
        licenseNumber: settings?.licenseNumber || "",
        expiryPolicy: settings?.expiryPolicy || "warn",
        backupFrequency: settings?.backupFrequency || "off",
        appointmentGap: settings?.appointmentGap || 5,
        appointmentStartTime: settings?.appointmentStartTime || "09:00",
        appointmentEndTime: settings?.appointmentEndTime || "17:00",
        logo: settings?.logo || "",
      }));
      setPreviewImage(settings?.logo || "");
    } catch (error) {
      console.error("Error loading settings", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to load settings",
      });
    }
  };

  const validateTime = (appointmentStartTime, appointmentEndTime) => {
    const [startH, startM] = appointmentStartTime.split(":").map(Number);
    const [endH, endM] = appointmentEndTime.split(":").map(Number);
    const isValid = startH < endH || (startH === endH && startM < endM);
    setIsValidTime(isValid);
  };

  const validateForm = (data) => {
    const requiredFields = [
      "clinicName",
      "clinicLocation",
      "clinicContactNumber",
      "appointmentStartTime",
      "appointmentEndTime",
    ];

    const isValid = requiredFields.every(
      (field) => data[field]?.trim().length > 0
    );
    setIsFormValid(isValid);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    const trimmedValue = value.trimStart(); // Trim spaces only from the beginning while typing

    setFormData((prevData) => ({ ...prevData, [name]: trimmedValue }));
    validateForm({ ...formData, [name]: trimmedValue });

    if (name === "appointmentStartTime" || name === "appointmentEndTime") {
      validateTime(
        name === "appointmentStartTime"
          ? trimmedValue
          : formData.appointmentStartTime,
        name === "appointmentEndTime"
          ? trimmedValue
          : formData.appointmentEndTime
      );
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showGlobalToast({
        severity: "error",
        summary: "Invalid File",
        detail: "Please select a valid image file.",
      });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result;
      setFormData((prevData) => ({ ...prevData, logo: base64 }));
      setPreviewImage(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleNumberChange = (e, field) => {
    if (e.value >= 5 && e.value <= 60) {
      setFormData((prevData) => ({ ...prevData, [field]: e.value }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      bookedAppointmentsCount > 0 &&
      formData.appointmentGap !== settings.appointmentGap
    ) {
      showGlobalToast({
        severity: "error",
        summary: "Cannot Update",
        detail: `There are ${bookedAppointmentsCount} booked appointments using the current gap. You cannot change the appointment gap.`,
      });
      return;
    }

    // Trim all input values before saving
    const cleanedData = {
      ...formData,
      clinicName: formData.clinicName.trim(),
      clinicLocation: formData.clinicLocation.trim(),
      clinicContactNumber: formData.clinicContactNumber.trim(),
      clinicSecondContactNumber: formData.clinicSecondContactNumber.trim(),
      licenseNumber: (formData.licenseNumber || "").trim(),
      expiryPolicy: formData.expiryPolicy || "warn",
      appointmentStartTime: formData.appointmentStartTime.trim(),
      appointmentEndTime: formData.appointmentEndTime.trim(),
    };

    // Validate again before submission
    validateForm(cleanedData);
    if (!isFormValid) {
      showGlobalToast({
        severity: "error",
        summary: "Invalid Input",
        detail: "Please fill in all required fields properly.",
      });
      return;
    }

    if (!isValidTime) {
      showGlobalToast({
        severity: "error",
        summary: "Invalid Time",
        detail: "Start time must be before end time.",
      });
      return;
    }

    try {
      let response = await createSetting(cleanedData);
      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: `${response?.message}`,
      });
      onSuccess?.();
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="p-d-flex p-jc-center justify-center items-center h-full">
      <div className="card p-fluid mx-auto w-[60rem] p-4 shadow-md">
        <h2 className="p-text-center text-center text-2xl mb-4 font-bold w-full mx-auto text-gray-900">
          Settings
        </h2>
        <hr />
        <form className="space-y-4" onSubmit={handleSubmit}>
          <fieldset className="border rounded-sm p-4">
            <legend className="text-xl font-semibold">
              Pharmacy Details
            </legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Pharmacy Name */}
              <div className="w-full">
                <label htmlFor="clinicName">Pharmacy Name</label>
                <InputText
                  id="clinicName"
                  name="clinicName"
                  value={formData.clinicName}
                  placeholder="Pharmacy Name"
                  required
                  onChange={handleChange}
                  className=".p-inputtext-sm"
                />
              </div>

              {/* Address */}
              <div className="w-full">
                <label htmlFor="clinicLocation">Address</label>
                <InputText
                  id="clinicLocation"
                  name="clinicLocation"
                  value={formData.clinicLocation}
                  placeholder="Pharmacy Address"
                  required
                  onChange={handleChange}
                  className=".p-inputtext-sm"
                />
              </div>

              {/* Contact Numbers */}
              <div className="w-full">
                <label htmlFor="clinicContactNumber">
                  Contact Number
                </label>
                <InputText
                  id="clinicContactNumber"
                  name="clinicContactNumber"
                  value={formData.clinicContactNumber}
                  placeholder="9999-9999999"
                  required
                  onChange={handleChange}
                  className=".p-inputtext-sm"
                />
              </div>
              <div className="w-full">
                <label htmlFor="clinicSecondContactNumber">
                  Second Contact Number
                </label>
                <InputText
                  id="clinicSecondContactNumber"
                  name="clinicSecondContactNumber"
                  value={formData.clinicSecondContactNumber}
                  placeholder="9999-9999999"
                  onChange={handleChange}
                  className=".p-inputtext-sm"
                />
              </div>

              {/* Drug License Number */}
              <div className="w-full">
                <label htmlFor="licenseNumber">Drug License No.</label>
                <InputText
                  id="licenseNumber"
                  name="licenseNumber"
                  value={formData.licenseNumber}
                  placeholder="Drug sale license #"
                  onChange={handleChange}
                  className=".p-inputtext-sm"
                />
              </div>

              {/* Expiry policy at checkout */}
              <div className="w-full">
                <label htmlFor="expiryPolicy">Expired batch at checkout</label>
                <Dropdown
                  id="expiryPolicy"
                  value={formData.expiryPolicy}
                  options={EXPIRY_POLICIES}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, expiryPolicy: e.value }))
                  }
                  placeholder="Select policy"
                  className="w-full"
                />
              </div>
              {/* Logo */}
              <div className="w-full">
                <label htmlFor="logo">Logo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                />
              </div>
              {/* Logo Preview */}
              {previewImage && (
                <div className="w-full">
                  <label>Preview:</label>
                  <img
                    src={previewImage}
                    alt="Logo Preview"
                    style={{
                      width: "100px",
                      height: "100px",
                      objectFit: "cover",
                    }}
                  />
                </div>
              )}
            </div>
          </fieldset>
          <hr />
          {/* Local Backup Settings */}
          <fieldset className="border rounded-sm p-4">
            <legend className="text-xl font-semibold">Local Backup</legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="w-full">
                <label htmlFor="backupFrequency">Automatic Backup</label>
                <Dropdown
                  id="backupFrequency"
                  value={formData.backupFrequency}
                  options={BACKUP_FREQUENCIES}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, backupFrequency: e.value }))
                  }
                  placeholder="Select backup frequency"
                  className="w-full"
                />
                <small className="text-gray-500 block mt-1">
                  Data is saved automatically on this schedule to a local folder.
                </small>
              </div>

              <div className="w-full flex flex-col justify-end">
                <Button
                  type="button"
                  label={backupRunning ? "Backing up..." : "Backup Now"}
                  icon="pi pi-save"
                  className="p-button-outlined"
                  onClick={handleBackupNow}
                  disabled={backupRunning}
                  loading={backupRunning}
                />
              </div>
            </div>

            <div className="mt-3 text-sm text-gray-600 space-y-1">
              <p className="m-0">
                <strong>Last backup:</strong>{" "}
                {formatDateTime(backupStatus?.lastBackupAt)}
              </p>
              {backupStatus?.directory && (
                <p className="m-0 break-all">
                  <strong>Location:</strong> {backupStatus.directory}
                </p>
              )}
              {typeof backupStatus?.totalBackups === "number" && (
                <p className="m-0">
                  <strong>Saved backups:</strong> {backupStatus.totalBackups}
                </p>
              )}
            </div>
          </fieldset>
          <hr />
          {/* Appointment Settings */}
          <fieldset className="border rounded-sm p-4">
            <legend className="text-xl font-semibold">
              Appointment Settings
            </legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              <div className="w-full">
                <label htmlFor="appointmentGap">
                  <strong>Appointment Duration</strong>
                  <em>(In Minutes, Min 5 - Max 60)</em>
                </label>
                <InputNumber
                  id="appointmentGap"
                  name="appointmentGap"
                  value={formData.appointmentGap}
                  placeholder="Appointment Duration"
                  required
                  min={5}
                  step={5}
                  max={60}
                  className=".p-inputtext-sm"
                  onChange={(e) => handleNumberChange(e, "appointmentGap")}
                  disabled={bookedAppointmentsCount > 0}
                />
              </div>
              {/* Appointment Start Time */}
              <div className="w-full">
                <label>
                  <strong>Appointment Start Time</strong>
                  <em>(When daily booking hours begin)</em>
                </label>
                <InputText
                  id="appointmentStartTime"
                  name="appointmentStartTime"
                  value={formData.appointmentStartTime}
                  onChange={handleChange}
                  placeholder="HH:MM"
                  className=".p-inputtext-sm"
                  disabled={bookedAppointmentsCount > 0}
                />
              </div>

              {/* Appointment End time */}
              <div className="w-full">
                <label>
                  <strong>Appointment Start Time</strong>
                  <em>(When daily booking hours ends)</em>
                </label>
                <InputText
                  id="appointmentEndTime"
                  name="appointmentEndTime"
                  value={formData.appointmentEndTime}
                  onChange={handleChange}
                  placeholder="HH:MM"
                  className=".p-inputtext-sm"
                  disabled={bookedAppointmentsCount > 0}
                />
              </div>
            </div>
            {!isValidTime && (
              <p className="mt-2 text-red-500">
                Start time must be before end time!
              </p>
            )}

            {bookedAppointmentsCount > 0 && (
              <p className="mt-2 text-red-500">
                Cannot change appointment settings as {bookedAppointmentsCount}{" "}
                booked appointments exists that are created while these settings are active.
              </p>
            )}
          </fieldset>

          <Button
            type="submit"
            label={isLoading ? "Saving..." : "Save"}
            className="p-mt-2 p-button-primary"
            disabled={isLoading || !isValidTime || !isFormValid}
            loading={isLoading}
          />
        </form>
      </div>
    </div>
  );
};
