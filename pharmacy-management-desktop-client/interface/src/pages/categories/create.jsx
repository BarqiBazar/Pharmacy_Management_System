import { CategoryForm } from "../../features/categories/components/CategoryForm";

const CreateCategoryPage = () => {
  return (
    <>
      <div className="card p-4 shadow-2 border-round mx-auto w-[30rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">Add Category</div>
        </div>
        <hr />
        <CategoryForm />
      </div>
    </>
  );
};

export default CreateCategoryPage;
