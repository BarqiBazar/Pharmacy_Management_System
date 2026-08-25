import { BulkStockUpdate } from "../../features/stock/components/bulkStock/BulkStockUpdate";
import { useAuth } from "../../hooks/useAuth";

const BulkStock = () => {
    const { userPermissions, userRole, isAdmin } = useAuth();
    return (
        <div className="">
            <BulkStockUpdate
                userPermissions={isAdmin ? {} : userPermissions}
                userRole={userRole} // Pass role (admin/staff)
                isAdmin={isAdmin} // Pass admin flag
            />
        </div>
    );
};

export default BulkStock;
