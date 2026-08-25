import { ProductForm } from "../../features/products/components/ProductForm";

const CreateProductPage = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border-round mx-auto w-[70rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">Add Product</div>
        </div>
        <hr />
        <ProductForm />
      </div>
    </>
  );
};

export default CreateProductPage;
