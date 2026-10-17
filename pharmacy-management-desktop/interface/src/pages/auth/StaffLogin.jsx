import { useState, useContext, useEffect } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { useNavigate } from "react-router-dom";
import { Password } from "primereact/password";

import { useStaff } from "@/features/staff/hooks/useStaff.js";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { loadLoginHint, saveLoginHint } from "@/utils/loginHint";
import { routePermissions } from "@/conf/routePermissions";

function StaffLogin() {
  const { showGlobalToast } = useContext(GlobalToastContext);

  const [credentials, setCredentials] = useState({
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
  const { login } = useStaff();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setButtonLoading(true);

    try {
      // The server always runs locally on this machine (localhost:8200) and is
      // resolved centrally by apiClient — staff never need to type a server URL.
      const data = await login({
        username: credentials.username,
        password: credentials.password,
      });

      const responseData = {
        id: data?.id || data?._id || "",
        token: data?.token || "",
        permissions: data?.permissions || {},
      };

      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: data?.message || "Login Successful",
      });

      await window.electronAPI.saveUserData(responseData);
      saveLoginHint("staff", credentials.username, credentials.password);

      // Determine redirection based on permissions
      const defaultRoute = getDefaultRoute(responseData.permissions);

      if (defaultRoute) {
        navigate(defaultRoute);
      } else {
        throw new Error("No accessible routes for the current user.");
      }
    } catch (error) {
      console.error("Staff login error:", error);
      const detail =
        error?.response?.data?.message ||
        (error?.code === "ERR_NETWORK"
          ? "Could not reach the server. Make sure the Pharmacy POS app is running."
          : error?.message || "Invalid credentials or access denied.");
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
