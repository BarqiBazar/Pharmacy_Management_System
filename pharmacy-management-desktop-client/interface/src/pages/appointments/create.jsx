import { AppointmentForm } from "../../features/appointments/components/AppointmentForm";

const CreateAppointmentPage = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border rounded-md w-full" style={{ minHeight: "calc(100vh - 120px)" }}>
        <div className="text-left mb-5">
          <div className="text-900 text-2xl font-bold mb-3">
            Book an Appointment
          </div>
          <hr />
        </div>
        <AppointmentForm />
      </div>
    </>
  );
};

export default CreateAppointmentPage;
