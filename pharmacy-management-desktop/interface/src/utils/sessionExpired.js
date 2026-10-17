/** Tell the app the login session has ended (401 from the server). Debounced: one notice per 5 s. */
let last = 0;
export const emitSessionExpired = () => {
  const now = Date.now();
  if (now - last < 5000) return;
  last = now;
  window.dispatchEvent(new Event("session-expired"));
};
