import React, { createContext, useState, useRef, useEffect } from 'react';
import { Toast } from 'primereact/toast';
import { clearAuthCache } from '../utils/auth/authStore';

export const GlobalToastContext = createContext(null);

const GlobalToastProvider = ({ children }) => {
  const toastRef = useRef(null);
  const [toastOptions, setToastOptions] = useState(null);

  useEffect(() => {
    if (toastOptions) {
      toastRef.current.show(toastOptions);
    }
  }, [toastOptions]);

  // Session ended (401 from the server): explain it clearly, clear the stale login and go to the login page.
  useEffect(() => {
    const onExpired = async () => {
      let role;
      try {
        role = (await window.electronAPI?.getUserData?.())?.role;
      } catch { /* ignore */ }
      try {
        clearAuthCache();
        await window.electronAPI?.deleteUserData?.();
      } catch { /* ignore */ }
      toastRef.current?.show({
        severity: 'warn',
        summary: 'Your session has ended',
        detail: 'For your security you were signed out. Please log in again - your email and password are already filled in, just click Login.',
        life: 12000,
      });
      window.location.hash = role && role !== 'admin' ? '#/staff/login' : '#/admin/login';
    };
    window.addEventListener('session-expired', onExpired);
    return () => window.removeEventListener('session-expired', onExpired);
  }, []);

  const showGlobalToast = (options) => {
    setToastOptions(options);
  };

  return (
    <GlobalToastContext.Provider value={{ showGlobalToast }}>
      {children}
      <Toast ref={toastRef} position='top-center' />
    </GlobalToastContext.Provider>
  );
};

export default GlobalToastProvider;
