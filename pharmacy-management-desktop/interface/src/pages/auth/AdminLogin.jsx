import { useState, useContext, useEffect } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Password } from "primereact/password";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { loadLoginHint, saveLoginHint } from "@/utils/loginHint";

function AdminLogin() {
  const { showGlobalToast } = useContext(GlobalToastContext);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState("login"); // "login" | "register"
  const navigate = useNavigate();
  const [buttonLoading, setButtonLoading] = useState(false);

  // Fill in the last login so, after a session ends, one click on Login is enough
  useEffect(() => {
    loadLoginHint("admin").then((h) => {
      if (h?.login) setEmail(h.login);
      if (h?.password) setPassword(h.password);
    });
  }, []);

  // Always use local server for the server-UI bundle
  const base = "http://localhost:8200/";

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
      lastErr || new Error("All admin login endpoints are unreachable on localhost:8200")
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

      // Persist session in Electron
      window.electronAPI.saveUserData(responseData);
      saveLoginHint("admin", email, password);

      // Route to app home
      navigate("/");
    } catch (error) {
      const status = error?.response?.status;
      const detail =
        error?.response?.data?.message ||
        (status === 401
          ? "Invalid email or password."
          : error?.code === "ERR_NETWORK"
            ? "Cannot reach http://localhost:8200. Is the server running?"
            : "Something went wrong during login.");
      showGlobalToast({ severity: "error", summary: "Error", detail });
      console.error("Admin Login Error:", error);
    } finally {
      setButtonLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      showGlobalToast({ severity: "warn", summary: "Name required", detail: "Enter the owner's name." });
      return;
    }
    if (password.length < 8) {
      showGlobalToast({ severity: "warn", summary: "Weak password", detail: "Password must be at least 8 characters." });
      return;
    }
    try {
      setButtonLoading(true);
      await axios.post(base + "admin/register", { name: name.trim(), email, password });
      showGlobalToast({
        severity: "success",
        summary: "Account created",
        detail: "Admin registered. You can sign in now.",
      });
      setMode("login");
      setName("");
    } catch (error) {
      const detail =
        error?.response?.data?.message ||
        (error?.code === "ERR_NETWORK"
          ? "Cannot reach http://localhost:8200. Is the server running?"
          : "Registration failed.");
      showGlobalToast({ severity: "error", summary: "Error", detail });
    } finally {
      setButtonLoading(false);
    }
  };

  const isRegister = mode === "register";

  return (
    <div className="flex items-center justify-center h-full w-full">
      <div className="card p-4 shadow-2 border-round w-[30rem]">
        <div className="text-center mb-5">
          <div className="text-900 text-3xl font-bold mb-3">
            {isRegister ? "Register Admin" : "Admin Login"}
          </div>
        </div>
        <hr />
        <form onSubmit={isRegister ? handleRegister : handleSubmit}>
          {isRegister && (
            <div className="mb-3">
              <label htmlFor="name" className="block text-900 font-medium mb-2">
                Name
              </label>
              <InputText
                id="name"
                type="text"
                placeholder="Owner / pharmacy name"
                className="w-full p-inputtext-sm mb-3"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}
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
            label={isRegister ? "Create Admin Account" : "Sign In"}
            className="w-full mb-3"
            size="small"
            disabled={buttonLoading}
            loading={buttonLoading}
          />
          <div className="text-center mb-3">
            <Button
              type="button"
              label={isRegister ? "Have an account? Sign in" : "New here? Register an admin"}
              link
              size="small"
              onClick={() => setMode(isRegister ? "login" : "register")}
            />
          </div>
          {!isRegister && (
            <Button
              type="button"
              label="Login as Staff"
              size="small"
              className="p-button-outlined w-full"
              onClick={() => navigate("/staff/login")}
            />
          )}
        </form>
      </div>
    </div>
  );
}

export default AdminLogin;
