import { CategoryDataTable } from "../../features/categories/components/CategoryDataTable";
import { useAuth } from "../../hooks/useAuth";

const CategoriesIndex = () => {
  const { userPermissions, userRole, isAdmin } = useAuth();
  return (
    <div className="max-w-5xl mx-auto">
      <CategoryDataTable
        userPermissions={isAdmin ? {} : userPermissions} 
        userRole={userRole} // Pass role (admin/staff)
        isAdmin={isAdmin} // Pass admin flag 
      />
    </div>
  );
};

export default CategoriesIndex;
