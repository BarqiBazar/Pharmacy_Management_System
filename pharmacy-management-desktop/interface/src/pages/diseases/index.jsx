import { DiseaseDataTable } from "../../features/diseases/components/DiseaseDataTable";
import { useAuth } from "../../hooks/useAuth";

const DiseasesIndex = () => {
  const { userPermissions, userRole, isAdmin } = useAuth();
  return (
    <div className="max-w-5xl mx-auto">
      <DiseaseDataTable
        userPermissions={isAdmin ? {} : userPermissions} 
        userRole={userRole} // Pass role (admin/staff)
        isAdmin={isAdmin} // Pass admin flag 
      />
    </div>
  );
};

export default DiseasesIndex;
