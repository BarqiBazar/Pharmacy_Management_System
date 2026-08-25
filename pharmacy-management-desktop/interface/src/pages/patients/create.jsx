import { PatientForm } from "../../features/patients/components/PatientForm";

const CreatePatientPage = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border-round mx-auto w-[30rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">Add Customer</div>
        </div>
        <hr />
        <PatientForm />
      </div>
    </>
  );
};

export default CreatePatientPage;
