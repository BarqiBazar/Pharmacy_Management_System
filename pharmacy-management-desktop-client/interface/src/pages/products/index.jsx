import { ProductsDataTable } from "../../features/products/components/ProductsDataTable";
import { useAuth } from "../../hooks/useAuth";

const ProductsIndex = () => {
  const { userPermissions, userRole, isAdmin } = useAuth();
  return (
    <div className="">
      <ProductsDataTable
        userPermissions={isAdmin ? {} : userPermissions}
        userRole={userRole}
        isAdmin={isAdmin} 
      />
    </div>
  );
};

export default ProductsIndex;
