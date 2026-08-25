import { DiseaseForm } from "../../features/diseases/components/DiseaseForm";

const CreateDiseasePage = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border-round mx-auto w-full">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">Add Disease</div>
        </div>
        <hr />
        <DiseaseForm />
      </div>
    </>
  );
};

export default CreateDiseasePage;
