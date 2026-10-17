import { useState, useContext, useEffect } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Password } from "primereact/password";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { loadLoginHint, saveLoginHint } from "@/utils/loginHint";
import { clearAuthCache } from "@/utils/auth/authStore";
import { useElectronAuth } from "@/hooks/useElectronAuth";

function AdminLogin() {
  const { showGlobalToast } = useContext(GlobalToastContext);
  const { refreshAuth } = useElectronAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  const [buttonLoading, setButtonLoading] = useState(false);

  // Fill in the last login so, after a session ends, one click on Login is enough
  useEffect(() => {
    loadLoginHint("admin").then((h) => {
      if (h?.login) setEmail(h.login);
      if (h?.password) setPassword(h.password);
    });
  }, []);

  // The client connects to the Pharmacy POS server over the LAN. Use the server
  // address configured on the Staff Login screen (falls back to localhost).
  const [base, setBase] = useState("http://localhost:8200/");

  useEffect(() => {
    (async () => {
      try {
        const saved = await window.electronAPI.getServerUrl();
        if (saved && /^https?:\/\/.+/i.test(saved)) {
          setBase(saved.replace(/\/+$/g, "") + "/");
        }
      } catch (err) {
        console.error("Error loading saved server:", err);
      }
    })();
  }, []);

  // Try multiple mount points in order
  const LOGIN_PATHS = [
    "admin/login",
  ];

  const postWithFallbacks = async (payload) => {
    let lastErr = null;
    for (const path of LOGIN_PATHS) {
      const url = base + path;
      try {
        // 200/201 -> OK, 401 -> auth failed (stop & surface)
        const res = await axios.post(url, payload);
        return { res, url };
      } catch (err) {
        const status = err?.response?.status;
        // If the server is up but this path isn't mounted (404/405),
        // try the next candidate. For 401/400 etc., stop and return the error.
        if (status === 404 || status === 405) {
          lastErr = err;
          continue;
        }
        throw err;
      }
    }
    // If we exhausted all fallbacks, throw the last error we saw (or a generic one)
    throw (
      lastErr || new Error(`All admin login endpoints are unreachable on ${base}`)
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const responseData = { role: "", id: "", token: "" };

    try {
      setButtonLoading(true);

      const { res, url } = await postWithFallbacks({ email, password });
      // Populate
      responseData.role = res?.data?.role || "admin";
      responseData.id = res?.data?._id || res?.data?.id || "";
      responseData.token = res?.data?.token || "";

      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: res?.data?.message || `Login Successful (${url})`,
      });

      // Persist session in Electron and refresh AuthProvider so consumers see the new auth immediately
      await window.electronAPI.saveUserData(responseData);
      saveLoginHint("admin", email, password);
      clearAuthCache();
      await refreshAuth();

      // Route to app home
      navigate("/");
    } catch (error) {
      const status = error?.response?.status;
      const detail =
        error?.response?.data?.message ||
        (status === 401
          ? "Invalid email or password."
          : error?.code === "ERR_NETWORK"
            ? `Cannot reach ${base}. Is the server running and the address correct?`
            : "Something went wrong during login.");
      showGlobalToast({ severity: "error", summary: "Error", detail });
      console.error("Admin Login Error:", error);
    } finally {
      setButtonLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center h-full w-full">
      <div className="card p-4 shadow-2 border-round w-[30rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">Admin Login</div>
        </div>
        <hr />
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="email" className="block text-900 font-medium mb-2">
              Email
            </label>
            <InputText
              id="email"
              type="email"
              placeholder="Email address"
              className="w-full p-inputtext-sm mb-3"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div className="mb-3">
            <label htmlFor="password" className="block text-900 font-medium mb-2">
              Password
            </label>
            <div className="p-fluid">
              <Password
                id="password"
                feedback={false}
                tabIndex={1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter Password"
                className="p-inputtext-sm"
                toggleMask
                required
              />
            </div>
          </div>
          <Button
            type="submit"
            label="Sign In"
            className="w-full mb-4"
            size="small"
            disabled={buttonLoading}
            loading={buttonLoading}
          />
          <Button
            label="Login as Staff"
            size="small"
            className="p-button-outlined w-full"
            onClick={() => navigate("/staff/login")}
          />
        </form>
      </div>
    </div>
  );
}

export default AdminLogin;
