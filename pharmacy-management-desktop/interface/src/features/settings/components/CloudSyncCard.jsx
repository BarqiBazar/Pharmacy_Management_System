import { useContext, useEffect, useState } from "react";
import { InputText } from "primereact/inputtext";
import { Password } from "primereact/password";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";

import { cloudSyncApi } from "../api/settingApi";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";
import { useAuth } from "@/hooks/useAuth";

const STATES = {
  off: ["bg-gray-400", "Off"],
  syncing: ["bg-blue-500", "Syncing…"],
  synced: ["bg-green-600", "Connected · all data synced"],
  error: ["bg-red-600", "Error: cannot sync. Check the server and the internet."],
};

export const CloudSyncCard = () => {
  const { isAdmin } = useAuth();
  const { showGlobalToast } = useContext(GlobalToastContext);
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({ url: "", username: "", password: "" });
  const [tested, setTested] = useState(false);
  const [locking, setLocking] = useState(false);
  const [lockPassword, setLockPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = async (fillForm) => {
    try {
      const { data } = await cloudSyncApi.getStatus();
      setStatus(data);
      if (fillForm) setForm({ url: data.url || "", username: data.username || "", password: "" });
    } catch (error) {
      console.error("Failed to load cloud sync status", error);
    }
  };

  useEffect(() => {
    if (!isAdmin) return undefined;
    refresh(true);
    const timer = setInterval(() => refresh(false), 10000);
    return () => clearInterval(timer);
  }, [isAdmin]);

  if (!isAdmin || !status) return null;

  const run = async (name, request, after) => {
    setBusy(name);
    try {
      const { data } = await request();
      showGlobalToast({ severity: "success", summary: "Success", detail: data.message });
      await after?.();
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Cloud Sync",
        detail: error?.response?.data?.message || "Request failed.",
      });
    } finally {
      setBusy("");
    }
  };

  const change = (field) => (e) => {
    setForm((previous) => ({ ...previous, [field]: e.target.value }));
    setTested(false);
  };

  const closeLockForm = () => {
    setLocking(false);
    setLockPassword("");
    setConfirm("");
  };

  const lock = () => {
    if (lockPassword !== confirm) {
      showGlobalToast({ severity: "error", summary: "Cloud Sync", detail: "The two passwords do not match." });
      return;
    }
    run("lock", () => cloudSyncApi.lock(lockPassword), async () => {
      closeLockForm();
      await refresh(true);
    });
  };

  const unlock = () =>
    run("unlock", () => cloudSyncApi.unlock(lockPassword), async () => {
      setLockPassword("");
      await refresh(true);
    });

  const [dot, text] = STATES[status.state] || STATES.off;
  const statusLine = (
    <p className="flex items-center gap-2 mt-3 mb-0">
      <span className={`inline-block w-3 h-3 rounded-full ${dot}`} />
      Status: {text}
    </p>
  );

  const secret = (id, label, value, onChange, placeholder) => (
    <div className="w-full">
      <label htmlFor={id}>{label}</label>
      <Password
        inputId={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        feedback={false}
        toggleMask
        className="w-full"
        inputClassName="w-full"
        autoComplete="new-password"
      />
    </div>
  );

  return (
    <div className="card p-fluid mx-auto w-[60rem] p-4 shadow-md mt-4">
      <fieldset className="border rounded-sm p-4">
        <legend className="text-xl font-semibold">Cloud Sync (CouchDB)</legend>
        <Tag
          severity={status.locked ? "warning" : "success"}
          icon={status.locked ? "pi pi-lock" : "pi pi-lock-open"}
          value={status.locked ? "Locked" : "Unlocked"}
        />

        {status.locked ? (
          <div className="grid grid-cols-1 gap-3 mt-3 sm:w-1/2">
            {statusLine}
            <p className="m-0">These settings are locked.</p>
            {secret("cloudUnlock", "Lock password", lockPassword, (e) => setLockPassword(e.target.value), "Enter lock password to unlock")}
            <Button type="button" label="Unlock" onClick={unlock} loading={busy === "unlock"} disabled={!lockPassword} />
          </div>
        ) : locking ? (
          <div className="grid grid-cols-1 gap-3 mt-3 sm:w-1/2">
            <p className="m-0">Only someone with this password can change the cloud settings.</p>
            {secret("cloudLock", "Lock password", lockPassword, (e) => setLockPassword(e.target.value), "At least 6 characters")}
            {secret("cloudLockConfirm", "Confirm lock password", confirm, (e) => setConfirm(e.target.value))}
            <div className="flex gap-2">
              <Button type="button" label="Cancel" outlined onClick={closeLockForm} />
              <Button type="button" label="Lock Section" icon="pi pi-lock" severity="secondary" onClick={lock} loading={busy === "lock"} />
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 mt-3 sm:grid-cols-3">
              <div className="w-full">
                <label htmlFor="cloudUrl">Server URL</label>
                <InputText id="cloudUrl" value={form.url} onChange={change("url")} placeholder="https://your-server:5984" />
              </div>
              <div className="w-full">
                <label htmlFor="cloudUser">Username</label>
                <InputText id="cloudUser" value={form.username} onChange={change("username")} autoComplete="off" />
              </div>
              {secret("cloudPassword", "Password", form.password, change("password"), status.configured ? "Saved. Leave blank to keep it." : "")}
            </div>
            <div className="flex gap-2 mt-4">
              <Button
                type="button"
                label="Test Connection"
                outlined
                loading={busy === "test"}
                disabled={!form.url || !!busy}
                onClick={() => run("test", () => cloudSyncApi.test(form), () => setTested(true))}
              />
              <Button
                type="button"
                label="Save"
                loading={busy === "save"}
                disabled={!tested || !!busy}
                onClick={() =>
                  run("save", () => cloudSyncApi.save(form), async () => {
                    setTested(false);
                    await refresh(true);
                  })
                }
              />
              <Button
                type="button"
                label="Lock"
                icon="pi pi-lock"
                severity="secondary"
                disabled={!status.configured || !!busy}
                onClick={() => setLocking(true)}
              />
            </div>
            {statusLine}
          </>
        )}
      </fieldset>
    </div>
  );
};
