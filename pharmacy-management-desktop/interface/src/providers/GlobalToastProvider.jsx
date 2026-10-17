import React, { createContext, useState, useRef, useEffect } from 'react';
import { Toast } from 'primereact/toast';
import { Button } from 'primereact/button';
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

  // Session ended (401 from the server): sign out the stale login and show a short red message
  // with a Reload button that opens the login screen (form already filled in).
  const sessionToastOpen = useRef(false);
  useEffect(() => {
    const onExpired = async () => {
      if (sessionToastOpen.current) return;
      let role;
      let hadSession = false;
      try {
        const u = await window.electronAPI?.getUserData?.();
        role = u?.role;
        hadSession = !!u?.token;
      } catch { /* ignore */ }
      // not logged in (e.g. the login page itself) -> there is no session to end
      if (!hadSession) return;
      sessionToastOpen.current = true;
      try {
        clearAuthCache();
        await window.electronAPI?.deleteUserData?.();
      } catch { /* ignore */ }
      const loginHash = role && role !== 'admin' ? '#/staff/login' : '#/admin/login';
      toastRef.current?.show({
        severity: 'error',
        sticky: true,
        closable: false,
        content: () => (
          <div className="flex items-center justify-between gap-4 w-full">
            <div>
              <div className="font-bold">Session ended</div>
              <div className="text-sm">Please log in again.</div>
            </div>
            <Button
              label="Reload"
              icon="pi pi-refresh"
              size="small"
              severity="danger"
              onClick={() => {
                sessionToastOpen.current = false;
                toastRef.current?.clear();
                window.location.hash = loginHash;
                window.location.reload();
              }}
            />
          </div>
        ),
      });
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
