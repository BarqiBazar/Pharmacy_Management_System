import { useState, useContext,useEffect } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { useNavigate } from "react-router-dom";
import { Password } from "primereact/password";
import axios from "axios";

import { useStaff } from "@/features/staff/hooks/useStaff.js";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { loadLoginHint, saveLoginHint } from "@/utils/loginHint";
import { routePermissions } from "@/conf/routePermissions";
import { clearAuthCache } from "@/utils/auth/authStore";
import { useElectronAuth } from "@/hooks/useElectronAuth";
import { setApiBaseUrl } from "@/utils/api/apiClient";

function StaffLogin() {
  const { showGlobalToast } = useContext(GlobalToastContext);
  const { refreshAuth } = useElectronAuth();

  const [credentials, setCredentials] = useState({
    server: "http://192.168.x.x:8200",
    username: "",
    password: "",
  });
  const navigate = useNavigate();

  const [buttonLoading, setButtonLoading] = useState(false);

  // Fill in the last login so, after a session ends, one click on Login is enough
  useEffect(() => {
    loadLoginHint("staff").then((h) => {
      if (h?.login || h?.password) {
        setCredentials((c) => ({ ...c, username: h.login || c.username, password: h.password || c.password }));
      }
    });
  }, []);
  // Whether a valid server address is already saved. When it is, the address
  // field stays hidden so staff only type username + password.
  const [serverConfigured, setServerConfigured] = useState(false);
  const [editServer, setEditServer] = useState(false);
  const { login } = useStaff();

  const isConfigured = (url) =>
    !!url && !/x\.x/i.test(url) && /^https?:\/\/.+/i.test(url);

  // 🟢 Load saved server URL when app starts
  useEffect(() => {
    const fetchSavedServer = async () => {
      try {
        const savedServer = await window.electronAPI.getServerUrl();
        if (isConfigured(savedServer)) {
          console.log("Loaded saved server:", savedServer);
          setCredentials((prev) => ({ ...prev, server: savedServer }));
          setServerConfigured(true);
        } else {
          console.log("No saved server found, using default");
          setCredentials((prev) => ({ ...prev, server: "http://192.168.x.x:8200" }));
          setServerConfigured(false);
        }
      } catch (err) {
        console.error("Error loading saved server:", err);
      }
    };
    fetchSavedServer();
  }, []);

  const normalizeServer = (raw) => {
    let s = (raw || "").trim();
    if (!/^https?:\/\//i.test(s)) s = "http://" + s;
    // remove trailing slashes
    s = s.replace(/\/+$/g, "");
    return s;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setButtonLoading(true);
    const responseData = { id: "", token: "", permissions: {} };

    try {
      // 🟢 Normalize + persist server URL once
      const server = normalizeServer(credentials.server);
      const result = await window.electronAPI.saveServerUrl(server);
      const savedServer = result?.saved || server;
      // Live-update the in-memory axios baseURL so subsequent requests don't keep hitting the old IP
      setApiBaseUrl(savedServer);
      setServerConfigured(true);
      setEditServer(false);
      console.log("Server URL saved as:", savedServer);

      // 🟢 Login API
      const response = await axios.post(`${savedServer}/staff/login`, {
        username: credentials.username,
        password: credentials.password,
      });

      // 3) Fill response data consistently with your controller shape
      responseData.id = response?.data?.id || response?.data?._id || "";
      responseData.token = response?.data?.token || "";
      responseData.permissions = response?.data?.permissions || {};
      responseData.featurePermissions = response?.data?.featurePermissions || {};
      responseData.role = response?.data?.role || "staff";
      responseData.name = response?.data?.name || "";

      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: response?.data?.message || "Login Successful",
      });

      await window.electronAPI.saveUserData(responseData);
      saveLoginHint("staff", credentials.username, credentials.password);
      // Bust the in-memory auth cache and let AuthProvider re-read so navbar/permissions update without full reload
      clearAuthCache();
      await refreshAuth();

      // Determine redirection based on permissions
      const permissions = responseData.permissions;
      const defaultRoute = getDefaultRoute(permissions);

      if (defaultRoute) {
        navigate(defaultRoute);
      } else {
        throw new Error("No accessible routes for the current user.");
      }
    } catch (error) {
      console.error(error);
      console.error("Staff login error:", error);
      const detail =
        error?.response?.data?.message ||
        (error?.code === "ERR_NETWORK"
          ? "Could not reach the server. Check the address and network."
          : "Invalid credentials or access denied.");
      showGlobalToast({
        severity: "error",
        summary: "Login Failed",
        detail,
      });
    } finally {
      setButtonLoading(false);
    }
  };

  const getDefaultRoute = (permissions) => {
    for (const [path, permissionKey] of Object.entries(routePermissions)) {
      if (!permissionKey) continue; // skip login routes
      const [module, action] = permissionKey.split(".");
      if (permissions[module]?.[action]) {
        return path;
      }
    }
    return null;
  };

  return (
    <div className="flex items-center justify-center h-full w-full">
      <div className="card p-4 shadow-2 border-round w-[30rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">Staff Login</div>
        </div>
        <hr />

        <form onSubmit={handleSubmit}>
          {/* Server Address — shown only on first run or when changing it */}
          {(!serverConfigured || editServer) ? (
            <div className="mb-3">
              <label htmlFor="server" className="block text-900 font-medium mb-2">
                Server Address
              </label>
              <InputText
                id="server"
                type="text"
                placeholder="Enter server address (e.g. http://192.168.1.50:8200)"
                className="w-full mb-1 p-inputtext-sm"
                value={credentials.server}
                onChange={(e) =>
                  setCredentials({ ...credentials, server: e.target.value })
                }
                required
              />
              <small className="text-gray-500">
                The address of the Pharmacy POS server PC on your network.
              </small>
            </div>
          ) : (
            <div className="mb-3 flex items-center justify-between text-sm text-gray-600 bg-gray-50 border rounded px-3 py-2">
              <span className="truncate">
                <i className="pi pi-server mr-2 text-gray-400" />
                {credentials.server}
              </span>
              <button
                type="button"
                className="text-blue-600 hover:underline ml-2 shrink-0"
                onClick={() => setEditServer(true)}
              >
                Change
              </button>
            </div>
          )}

          {/* Username */}
          <div className="mb-3">
            <label htmlFor="username" className="block text-900 font-medium mb-2">
              User Name
            </label>
            <InputText
              id="username"
              type="text"
              placeholder="Enter username"
              className="w-full mb-3 p-inputtext-sm"
              value={credentials.username}
              onChange={(e) =>
                setCredentials({ ...credentials, username: e.target.value })
              }
              required
            />
          </div>

          {/* Password */}
          <div className="mb-3">
            <label htmlFor="password" className="block text-900 font-medium mb-2">
              Password
            </label>
            <div className="p-fluid">
              <Password
                id="password"
                feedback={false}
                tabIndex={1}
                className="p-inputtext-sm"
                value={credentials.password}
                onChange={(e) =>
                  setCredentials({ ...credentials, password: e.target.value })
                }
                placeholder="Enter Password"
                toggleMask
                required
              />
            </div>
          </div>

          <div>
            <Button
              type="submit"
              label="Sign In"
              className="w-full mb-4"
              size="small"
              disabled={buttonLoading}
              loading={buttonLoading}
            />
            <Button
              type="button"
              size="small"
              label="Login as Admin"
              className="p-button-outlined w-full"
              onClick={() => navigate("/admin/login")}
            />
          </div>
        </form>
      </div>
    </div>
  );
}

export default StaffLogin;
