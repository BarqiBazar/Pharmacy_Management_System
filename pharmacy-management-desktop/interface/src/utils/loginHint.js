/** Remembered login (password stored encrypted by the Electron main process). */
export const loadLoginHint = async (kind) => {
  try {
    return (await window.electronAPI?.getLoginHint?.(kind)) || null;
  } catch {
    return null;
  }
};

export const saveLoginHint = (kind, login, password) => {
  try {
    window.electronAPI?.saveLoginHint?.(kind, { login, password });
  } catch {
    /* remembering the login is optional */
  }
};
