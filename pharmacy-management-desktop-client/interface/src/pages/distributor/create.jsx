import { DistributorForm } from "../../features/distributor/components/DistributorForm";

const CreateDistributorPage = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border-round mx-auto w-[40rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">
            Add Distributor
          </div>
        </div>
        <hr />
        <DistributorForm />
      </div>
    </>
  );
};

export default CreateDistributorPage;
