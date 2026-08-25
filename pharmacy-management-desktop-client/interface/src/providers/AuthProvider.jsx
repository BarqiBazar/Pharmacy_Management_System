import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { getAuthData, clearAuthCache } from "../utils/auth/authStore";

export const AuthContext = createContext({
  authData: null,
  isLoading: true,
  error: null,
  refreshAuth: async () => {},
  logout: () => {},
  isAuthenticated: false,
});

const AuthProvider = ({ children }) => {
  const [authData, setAuthData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshAuth = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getAuthData();
      setAuthData(data);
    } catch (err) {
      setError(err.message);
      setAuthData(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    clearAuthCache();
    setAuthData(null);
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const value = useMemo(
    () => ({
      authData,
      isLoading,
      error,
      refreshAuth,
      logout,
      isAuthenticated: !!authData?.token,
    }),
    [authData, isLoading, error, refreshAuth, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
