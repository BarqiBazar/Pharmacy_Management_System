import { StockDataTable } from "../../features/stock/components/StockDataTable";
import { useAuth } from "../../hooks/useAuth";

const ProductsIndex = () => {
  const { userPermissions, userRole, isAdmin } = useAuth();
  return (
    <div className="">
      <StockDataTable
        userPermissions={isAdmin ? {} : userPermissions}
        userRole={userRole} // Pass role (admin/staff)
        isAdmin={isAdmin} // Pass admin flag
      />
    </div>
  );
};

export default ProductsIndex;
