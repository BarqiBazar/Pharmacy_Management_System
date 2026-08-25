import { useState, useEffect } from "react";
import { canDelete } from "../utils/permissions";

export const useAuth = () => {
    const [userPermissions, setUserPermissions] = useState({});
    const [userRole, setUserRole] = useState("");
    const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
        const fetchUserData = async () => {
            const userData = await window.electronAPI.getUserData();
            const role = userData?.role || "";

            setUserRole(role);
            setIsAdmin(role === "admin");
            setUserPermissions(userData?.permissions || {});
        };

        fetchUserData();
    }, []);

    /**
     * Check if the user has permission to delete for a given module
     * @param {string} module - The module to check (e.g., 'categories', 'products')
     * @returns {boolean} - True if the user has delete permission, false otherwise
     */
    const hasDeletePermission = (module) => {
        return isAdmin || canDelete(userPermissions, module);
    };

    return { userPermissions, userRole, isAdmin, hasDeletePermission };
};