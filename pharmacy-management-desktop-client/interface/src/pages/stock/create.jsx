import { StockForm } from "../../features/stock/components/StockForm";

const CreateStockPage = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border-round mx-auto w-[70rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">Add Stock</div>
        </div>
        <hr />
        <StockForm />
      </div>
    </>
  );
};

export default CreateStockPage;
