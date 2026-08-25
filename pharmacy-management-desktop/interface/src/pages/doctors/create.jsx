import  DoctorForm  from "../../features/doctors/components/DoctorForm";

const CreateDoctorPage = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border-round mx-auto max-w-5xl">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">Add Doctor</div>
        </div>
        <hr />
        <DoctorForm/>
      </div>
    </>
  );
};

export default CreateDoctorPage;
