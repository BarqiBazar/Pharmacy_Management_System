import { useRef, useState, useEffect, useContext, useCallback, useMemo } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { Calendar } from "primereact/calendar";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Tag } from "primereact/tag";
import { FilterMatchMode } from "primereact/api";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputTextarea } from "primereact/inputtextarea";

import { PatientForm } from "@/features/patients/components/PatientForm";
import { usePatient } from "@/features/patients/hooks/usePatient";
import { useAppointment } from "../hooks/useAppointment";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useSettings } from "@/hooks/useSettings";
import { useDoctor } from "../../doctors/hooks/useDoctor";
/**
 * AppointmentForm — create/edit appointments
 * NOTE: UI holds referedDoctor as an ID for stable Dropdown equality.
 * On submit, we transform that ID to the FULL OBJECT to send to the API.
 */
export const AppointmentForm = ({
  initialData,
  onSuccess,
  onCancel,
  mode = "create",
}) => {
  /* ------------------------------- form state ------------------------------ */
  const [formData, setFormData] = useState({
    patientId: initialData?.patient_id || initialData?.patient?._id || null,
    appointmentDate: initialData?.appointmentDate || new Date().toISOString(),
    appointmentTime: initialData?.appointmentTime || "",
    appointmentGapSetting: initialData?.appointmentGap,
    appointmentReason: initialData?.appointmentReason || "",
    // IMPORTANT: keep ID in state for Dropdown; we will send object at submit
    referedDoctor: initialData?.referedDoctor?._id || null,
  });

  const [disabledSlots, setDisabledSlots] = useState(new Set());
  const [dialogVisible, setDialogVisible] = useState(false);

  const [availablePatients, setAvailablePatients] = useState(() => {
    if (mode === "edit" && initialData?.patient_id) {
      return [{
        label: `${initialData.patient_ref || ''} - ${initialData.patient_name || ''} - ${initialData.patient_phone || ''}`,
        value: initialData.patient_id,
      }];
    }
    return [];
  });
  const [appointments, setAppointments] = useState([]);
  const [globalFilterValue, setGlobalFilterValue] = useState("");
  const [filters, setFilters] = useState({
    global: { value: null, matchMode: FilterMatchMode.CONTAINS },
  });

  const debounceTimeoutRef = useRef(null);
  const lastFetchedPatientFilterRef = useRef(null); // de-dupes repeat fetches when PrimeReact re-fires onFilter on close/select
  const [patientFilter, setPatientFilter] = useState("");

  /* ------------------------------- app hooks ------------------------------- */
  const { settings } = useSettings();
  const { getAllPatients } = usePatient();
  const { showGlobalToast } = useContext(GlobalToastContext);
  const { isLoading, createAppointment, patchAppointmentDetails, getAppointmentsByDate } =
    useAppointment();

  // staff (registered users)
  const { getAllDoctors } = useDoctor();
  const [staffMembers, setStaffMembers] = useState([]);
  const [staffOptions, setStaffOptions] = useState([]);

  /* -------------------------------- effects -------------------------------- */
  // Replaced setIsFormValid useEffect with useMemo — prevents an extra re-render on every keystroke
  const isFormValid = useMemo(
    () =>
      Boolean(
        formData.referedDoctor &&
        formData.patientId &&
        formData.appointmentDate &&
        formData.appointmentTime &&
        formData.appointmentReason.trim().length > 0
      ),
    [
      formData.referedDoctor,
      formData.patientId,
      formData.appointmentDate,
      formData.appointmentTime,
      formData.appointmentReason,
    ]
  );

  // Pull appointmentGap from settings into form state once settings becomes available (was bugged with [] deps)
  useEffect(() => {
    if (mode === "create" && settings) {
      setFormData((prev) => ({ ...prev, appointmentGapSetting: settings.appointmentGap }));
    }
  }, [mode, settings]);

  // load staff from registered users; build label/value for dropdown (value = ID)
  useEffect(() => {
    const loadStaff = async () => {
      try {
        const response = await getAllDoctors();
        const list = Array.isArray(response.doctors) ? response.doctors : [];
        setStaffMembers(list);
        setStaffOptions(
          list.map((s) => ({
            label: s.name || s.username || s._id,
            value: s._id, // keep ID in UI
          }))
        );
      } catch (error) {
        showGlobalToast({ severity: "error", summary: "Error", detail: "Failed to load staff" });
      }
    };
    loadStaff();
  }, []);

  /* ------------------------------- generators ------------------------------ */
  // Memoized — only recomputes when settings or selected date change.
  // Used directly in render to avoid an extra useState/useEffect cycle.
  const timeSlots = useMemo(() => {
    if (!settings || !formData.appointmentDate) return [];

    const start = settings.appointmentStartTime; // "09:00"
    const end   = settings.appointmentEndTime;   // "17:00"
    const gap   = settings.appointmentGap || 5;  // minutes

    const selectedDate = new Date(formData.appointmentDate);
    const today = new Date();
    const isToday =
      selectedDate.toISOString().split("T")[0] === today.toISOString().split("T")[0];

    const currentHour   = today.getHours();
    const currentMinute = today.getMinutes();

    const slots = [];
    let currentTime = start;

    while (currentTime < end) {
      let [hours, minutes] = currentTime.split(":").map(Number);

      if (!(isToday && (hours < currentHour || (hours === currentHour && minutes < currentMinute)))) {
        slots.push(currentTime);
      }

      minutes += gap;
      if (minutes >= 60) {
        hours += 1;
        minutes -= 60;
      }

      currentTime = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    }
    return slots;
  }, [settings, formData.appointmentDate]);

  /* --------------------------------- loaders -------------------------------- */
  const loadAppointments = useCallback(async () => {
    try {
      setAppointments([]);
      const response = await getAppointmentsByDate(formData?.appointmentDate);
      if (response && response.length > 0) {
        const bookedTimes = new Set(response.map((apt) => apt?.appointmentTime));
        setDisabledSlots(bookedTimes);
        setAppointments(response);
      } else {
        setDisabledSlots(new Set());
        setAppointments([]);
      }
    } catch (error) {
      console.log(error);
      showGlobalToast({ severity: "error", summary: "Error", detail: "Failed to load appointments" });
      setAppointments([]);
    }
  }, [formData?.appointmentDate, getAppointmentsByDate, showGlobalToast]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  /* --------------------------------- loaders -------------------------------- */
  const fetchPatients = useCallback(async (filterValue = "") => {
    if (lastFetchedPatientFilterRef.current === filterValue) return; // skip duplicate request
    lastFetchedPatientFilterRef.current = filterValue;
    try {
      const response = await getAllPatients(0, 10, "patient_id", 1, filterValue);
      setAvailablePatients(
        response?.patients?.map((patient) => ({
          label: ` ${patient?.patient_id} - ${patient?.name} - ${patient?.phone}`,
          value: patient._id,
        })) || []
      );
    } catch (error) {
      console.error("Failed to load patients:", error);
      lastFetchedPatientFilterRef.current = null; // allow retry on next call
    }
  }, [getAllPatients]);

  const loadPatientsLazy = useCallback((e) => {
    const filterValue = e.filter || "";
    setPatientFilter(filterValue); // Immediate update — keeps the controlled input snappy
    if (debounceTimeoutRef.current) clearTimeout(debounceTimeoutRef.current);
    debounceTimeoutRef.current = setTimeout(() => fetchPatients(filterValue), 250);
  }, [fetchPatients]);

  // Pre-load first page of patients on mount in create mode so the dropdown isn't empty
  useEffect(() => {
    if (mode === "create") fetchPatients("");
    return () => {
      if (debounceTimeoutRef.current) clearTimeout(debounceTimeoutRef.current);
    };
  }, [mode, fetchPatients]);

  /* --------------------------------- helpers -------------------------------- */
  const formatDateDisplay = (dateString) => {
    if (!dateString) return "";
    const [year, month, day] = dateString.split("T")[0].split("-");
    return `${day}-${month}-${year}`;
  };

  const onGlobalFilterChange = (e) => {
    const value = e.target.value;
    let _filters = { ...filters };
    _filters["global"].value = value;
    setFilters(_filters);
    setGlobalFilterValue(value);
  };

  const renderHeader = () => (
    <div className="flex flex-wrap gap-2 justify-between items-center">
      <p className="!m-0 text-2xl font-semibold">
        Appointments on {formatDateDisplay(formData?.appointmentDate)}
      </p>
      <IconField iconPosition="left">
        <InputIcon className="pi pi-search" />
        <InputText value={globalFilterValue} onChange={onGlobalFilterChange} placeholder="Search by Name, Phone or ID" />
      </IconField>
    </div>
  );
  const header = renderHeader();

  const formatDate = (rowData) =>
    new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric" }).format(
      new Date(rowData?.appointmentDate)
    );

  const statusBodyTemplate = (rowData) => (
    <Tag
      value={rowData?.appointmentStatus.toUpperCase()}
      severity={rowData?.appointmentStatus === "booked" ? "primary" : "success"}
    />
  );

  /* -------------------------------- handlers -------------------------------- */
  // Functional updates + useCallback so these handlers don't churn on every formData change
  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value.trimStart() }));
  }, []);

  const openDialog = useCallback(() => setDialogVisible(true), []);
  const closeDialog = useCallback(() => setDialogVisible(false), []);

  const handleDateChange = useCallback((e) => {
    const selectedDate = e.value;
    const year = selectedDate.getFullYear();
    const month = String(selectedDate.getMonth() + 1).padStart(2, "0");
    const day = String(selectedDate.getDate()).padStart(2, "0");
    const formattedDate = `${year}-${month}-${day}`;
    setFormData((prev) => ({ ...prev, appointmentDate: formattedDate }));
  }, []);

  const handleTimeSelect = useCallback(
    (time) => setFormData((prev) => ({ ...prev, appointmentTime: time })),
    []
  );

  const handleDoctorChange = useCallback(
    (e) => setFormData((prev) => ({ ...prev, referedDoctor: e.value })),
    []
  );

  const handlePatientChange = useCallback(
    (e) => setFormData((prev) => ({ ...prev, patientId: e.value })),
    []
  );

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.appointmentTime) {
      showGlobalToast({ severity: "error", summary: "Error", detail: "Please select an appointment time." });
      return;
    }

    // === CRITICAL CHANGE ===
    // Convert referedDoctor (ID) -> full user object for the API payload.
    const selectedDoctorObj =
      staffMembers.find((u) => u?._id === formData?.referedDoctor) || null;

    const payload = {
      ...formData,
      referedDoctor: selectedDoctorObj, // send OBJECT to backend
    };

    try {
      if (mode === "edit" && initialData?._id) {
        const response = await patchAppointmentDetails(initialData._id, payload);
        showGlobalToast({ severity: "success", summary: "Success", detail: response?.message || "Appointment updated", life: 3000 });
      } else {
        const response = await createAppointment(payload);
        showGlobalToast({ severity: "success", summary: "Success", detail: `${response?.message}`, life: 3000 });
      }

      setFormData({
        patientId: "",
        appointmentDate: new Date().toISOString(),
        appointmentReason: "",
        referedDoctor: null, // reset selection
        appointmentTime: "", // keep tidy
        appointmentGapSetting: formData.appointmentGapSetting,
      });
      onSuccess?.();
    } catch (error) {
      console.error(error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: `${error?.response?.data?.message}`,
      });
    }
  };

  /* ---------------------------------- view ---------------------------------- */
  return (
    <div className="w-full">
      <div className="flex items-start gap-4">
        {/* Appointment Form */}
        <form onSubmit={handleSubmit} className="space-y-4 border p-4 rounded-md w-[30%]">
          {/* Doctor/Staff selection — value stays as ID; object sent on submit */}
          <div className="p-field">
            <label htmlFor="referedDoctor">Select Doctor</label>
            <Dropdown
              id="referedDoctor"
              name="referedDoctor"
              className="w-full .p-inputtext-sm"
              value={formData.referedDoctor}
              options={staffOptions}
              placeholder="Choose a doctor"
              onChange={handleDoctorChange}
              required
            />
          </div>

          {/* Existing patient selector */}
          <div className="p-field">
            <label htmlFor="patientName">Select or Add Patient</label>
            <div className="p-inputgroup">
              <Dropdown
                id="patientId"
                name="patientId"
                className=".p-inputtext-sm"
                value={formData.patientId}
                options={availablePatients}
                filter
                filterValue={patientFilter}
                onFilter={loadPatientsLazy}
                onChange={handlePatientChange}
                placeholder="Select or add patient"
                required
              />
              <Button type="button" icon="pi pi-plus" onClick={openDialog} tooltip="Add Patient" />
            </div>
          </div>

          {/* Date */}
          <div className="p-field">
            <label htmlFor="appointmentDate">Appointment Date</label>
            <Calendar
              id="appointmentDate"
              className="w-full .p-inputtext-sm"
              name="appointmentDate"
              value={new Date(formData.appointmentDate)}
              onChange={handleDateChange}
              dateFormat="yy-mm-dd"
              showIcon
              showTime={false}
              minDate={new Date()}
              required
            />
          </div>

          {/* Time slots */}
          <div className="p-field max-h-[200px] overflow-auto">
            <label>Select Appointment Time</label>
            <div className="grid grid-cols-3 gap-2 mt-2">
              {timeSlots.length > 0 ? (
                timeSlots.map((time) => (
                  <button
                    key={time}
                    type="button"
                    className={`w-full px-4 py-2 text-center rounded-md border 
                      ${formData.appointmentTime === time ? "bg-blue-500 text-white border-blue-600" : "bg-gray-200 text-gray-700 border-gray-300"} 
                      ${disabledSlots.has(time) ? "opacity-50 cursor-not-allowed" : "hover:bg-blue-300"}`}
                    onClick={() => !disabledSlots.has(time) && handleTimeSelect(time)}
                    disabled={disabledSlots.has(time)}
                  >
                    {time}
                  </button>
                ))
              ) : (
                <p className="text-red-500 font-semibold text-center col-span-3">
                  No available time slots for the selected date.
                </p>
              )}
            </div>
          </div>

          {/* Reason */}
          <div className="p-field">
            <label htmlFor="appointmentReason">Reason for Appointment</label>
            <InputTextarea
              autoResize
              className="w-full"
              id="appointmentReason"
              name="appointmentReason"
              value={formData.appointmentReason}
              onChange={handleChange}
              placeholder="Enter reason for an appointment"
              required
              rows={5}
              cols={30}
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2 justify-end">
            {onCancel && (
              <Button
                type="button"
                label="Cancel"
                className="w-full"
                severity="secondary"
                outlined
                size="small"
                onClick={onCancel}
              />
            )}
            <Button
              type="submit"
              className="w-full"
              label={mode === "edit" ? "Save Changes" : "Create Appointment"}
              icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
              loading={isLoading}
              disabled={!isFormValid || isLoading || timeSlots.length === 0}
              size="small"
            />
          </div>
        </form>

        {/* Appointment By Date */}
        <section className="border p-4 rounded-md w-[70%]">
          <DataTable
            value={appointments}
            showGridlines
            paginator
            rows={10}
            header={header}
            rowsPerPageOptions={[10, 25, 50]}
            className="w-full"
            emptyMessage="No appointments booked for the selected date..."
            filters={filters}
            globalFilterFields={["patient_ref", "patient_name", "patient_phone"]}
            sortField="appointmentDate"
            sortOrder={1}
          >
            <Column field="patient_ref" header="Patient ID" />
            <Column field="patient_name" header="Patient Name" />
            <Column field="patient_phone" header="Patient Phone No." />
            <Column field="appointmentDate" body={formatDate} header="Appointment Date" sortable />
            <Column field="appointmentTime" header="Appointment Time" />
            <Column field="appointmentStatus" body={statusBodyTemplate} header="Appointment Status" />
          </DataTable>
        </section>
      </div>

      <Dialog header="Add New Patient" visible={dialogVisible} style={{ width: "30rem" }} onHide={closeDialog}>
        <PatientForm
          onSuccess={(response) => {
            closeDialog();
            if (response?.patient) {
              const newOption = {
                label: `${response.patient.patient_id} - ${response.patient.name} - ${response.patient.phone}`,
                value: response.patient._id,
              };

              // Add to availablePatients so dropdown can see it
              setAvailablePatients((prev) => [newOption, ...prev]);


              setFormData((prev) => ({ ...prev, patientId: response?.patient?._id }));
            }
          }}
        />
      </Dialog>
    </div>
  );
};
