import { useCallback, useMemo } from "react";
import { useElectronAuth } from "./useElectronAuth";
import { canDelete } from "../utils/permissions";

export const useAuth = () => {
    const { authData } = useElectronAuth();

    const userPermissions = authData?.permissions || {};
    const userRole = authData?.role || "";
    const isAdmin = userRole === "admin";

    const hasDeletePermission = useCallback(
        (module) => isAdmin || canDelete(userPermissions, module),
        [isAdmin, userPermissions]
    );

    return useMemo(
        () => ({ userPermissions, userRole, isAdmin, hasDeletePermission }),
        [userPermissions, userRole, isAdmin, hasDeletePermission]
    );
};
