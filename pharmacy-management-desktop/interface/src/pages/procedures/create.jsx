import { ProcedureForm } from "../../features/procedures/components/ProcedureForm";

const CreateProcedures = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border-round mx-auto w-[30rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">
            Create Procedure
          </div>
        </div>
        <hr />
        <ProcedureForm />
      </div>
    </>
  );
};

export default CreateProcedures;
