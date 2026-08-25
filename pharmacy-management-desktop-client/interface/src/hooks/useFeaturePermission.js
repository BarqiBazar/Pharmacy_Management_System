import { useCallback, useMemo } from "react";
import { useElectronAuth } from "./useElectronAuth";

/**
 * Returns a stable canFeature(section, key) helper that checks featurePermissions.
 * Admins always get true. Old accounts without featurePermissions default to true.
 */
export const useFeaturePermission = () => {
  const { authData } = useElectronAuth();
  const isAdmin = authData?.role === "admin";
  const fp = authData?.featurePermissions;

  const canFeature = useCallback(
    (section, key) => {
      if (isAdmin) return true;
      if (!fp || fp[section] === undefined) return true;
      if (fp[section][key] === undefined) return true;
      return fp[section][key] === true;
    },
    [isAdmin, fp]
  );

  return useMemo(() => ({ canFeature, isAdmin }), [canFeature, isAdmin]);
};
