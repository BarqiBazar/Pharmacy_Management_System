import { DistributorDataTable } from "../../features/distributor/components/DistributorDataTable";
import { useAuth } from "../../hooks/useAuth";

const DistributorIndex = () => {
  const { userPermissions, userRole, isAdmin } = useAuth();

  return (
    <div className="">
      <DistributorDataTable
        userPermissions={isAdmin ? {} : userPermissions}
        userRole={userRole} // Pass role (admin/staff)
        isAdmin={isAdmin} // Pass admin flag
      />
    </div>
  );
};

export default DistributorIndex;
