
import { useState, useContext } from "react";
import { InputText } from 'primereact/inputtext';
import { Button } from "primereact/button";
import { useDoctor } from "../hooks/useDoctor";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

const DoctorForm = ({
  initialData,
  onSuccess,
  onCancel,
  mode = "create", // 'create' or 'edit'
}) => {
  const [doctorName, setDoctorname] = useState(initialData?.name || "");
  const [specialization, setSpecialization] = useState(initialData?.specialization || "");
  const [username, setUsername] = useState(initialData?.username || "");
  const [password, setPassword] = useState(initialData?.password || "");
  const [role, setRole] = useState("Doctor");


  const { createDoctor, updateDoctor, isLoading } = useDoctor();
  const { showGlobalToast } = useContext(GlobalToastContext)
  const isFormValid = doctorName && specialization && username && password;
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (mode === "edit" && initialData?._id) {
        let response = await updateDoctor(initialData._id, doctorName, specialization, username, password, role);
        showGlobalToast({
          severity: 'success',
          summary: 'Success',
          detail: `${response?.message}`,
          life: 3000,
        });
      } else {
        let response = await createDoctor(doctorName, specialization, username, password, role);
        showGlobalToast({
          severity: 'success',
          summary: 'Success',
          detail: `${response?.message}`,
          life: 3000,
        });
      }

      setDoctorname("");
      setSpecialization("")
      setUsername("")
      setPassword("")
      onSuccess?.();
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <div className="flex gap-2  justify-around items-center">
          <div className="flex flex-col  w-full gap-5 ">
            <label htmlFor="name">Enter Doctor</label>
            <InputText
              id="name"
              aria-describedby="name-help"
              type="text"
              placeholder="Name"
              className="w-full mb-3"
              value={doctorName}
              onChange={(e) => setDoctorname(e.target.value)}
              required />
          </div>
          <div className="flex flex-col w-full gap-5">
            <label htmlFor="specialization">Enter Specialization</label>
            <InputText
              id="specialization"
              aria-describedby="specialization-help"
              type="text"
              placeholder="Specialization Name"
              className="w-full mb-3"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              required />
          </div>
        </div>
        <div className="flex gap-2 justify-around items-center">
          <div className="flex flex-col gap-2 w-full">
            <label htmlFor="username">Enter Username</label>
            <InputText
              id="username"
              aria-describedby="username-help"
              type="text"
              placeholder="Username"
              className="w-full mb-3"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required />
          </div>
          <div className="flex flex-col gap-2 w-full">
            <label htmlFor="password">Enter Password</label>
            <InputText
              id="password"
              aria-describedby="password-help"
              type="text"
              placeholder="Password "
              className="w-full mb-3"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required />
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button
              type="button"
              label="Cancel"
              severity="secondary"
              outlined
              size="small"
              icon="pi pi-times"
              onClick={onCancel}
            />
          )}
          <Button
            type="submit"
            label={mode === "edit" ? "Save Changes" : "Create Doctor"}
            icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
            loading={isLoading}
            disabled={!isFormValid||isLoading}
            size="small"
          />
        </div>
      </form>
    </>
  )
}

export default DoctorForm