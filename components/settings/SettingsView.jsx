"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { cmsApi } from "@/lib/apiClient";
import { Icon } from "@/components/ui/Icons";
import styles from "./SettingsView.module.css";

export default function SettingsView({ onSignOut }) {
  const {
    user,
    state,
    updateState,
    refreshDashboardAndLogs,
    toast,
    can,
    setPasswordModalOpen,
  } = useCms();
  const { settings } = state;
  const [busy, setBusy] = useState(false);

  const canModifySettings = can("settings", "modify");

  const setField = (key, val) => {
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, [key]: val },
    }));
  };

  const saveSettingsToBackend = async (patch = {}) => {
    if (!canModifySettings) return;
    setBusy(true);
    try {
      const payload = {
        inbox: settings.inbox,
        phone: settings.phone,
        wa: settings.wa,
        hours: settings.hours,
        address: settings.address,
        theme: settings.theme,
        ...patch,
      };
      const res = await cmsApi.updateSettings(payload);
      if (res?.response) {
        updateState((prev) => ({
          ...prev,
          settings: { ...prev.settings, ...res.response },
        }));
      }
      await refreshDashboardAndLogs();
      toast(res?.message || "Business details saved");
    } catch (err) {
      toast(err.message || "Failed to save settings");
    } finally {
      setBusy(false);
    }
  };

  const isDark = settings.theme === "dark";

  return (
    <div className="grid2" style={{ alignItems: "start" }}>
      <div className="col" style={{ gap: 16 }}>
        <div className="card">
          <div className="card-h">
            <h2>Business details</h2>
          </div>
          <div className="card-b col">
            <label className="f">
              Lead inbox (sends and receives)
              <input
                className="in"
                value={settings.inbox || ""}
                disabled={!canModifySettings}
                onChange={(e) => setField("inbox", e.target.value)}
              />
            </label>
            <label className="f">
              Phone on website
              <input
                className="in"
                value={settings.phone || ""}
                disabled={!canModifySettings}
                onChange={(e) => setField("phone", e.target.value)}
              />
            </label>
            <label className="f">
              WhatsApp number
              <input
                className="in"
                value={settings.wa || ""}
                disabled={!canModifySettings}
                onChange={(e) => setField("wa", e.target.value)}
              />
            </label>
            <label className="f">
              Working hours
              <input
                className="in"
                value={settings.hours || ""}
                disabled={!canModifySettings}
                onChange={(e) => setField("hours", e.target.value)}
              />
            </label>
            <label className="f">
              Address / service area
              <textarea
                className="in"
                style={{ minHeight: 64 }}
                value={settings.address || ""}
                disabled={!canModifySettings}
                onChange={(e) => setField("address", e.target.value)}
              />
            </label>
            {canModifySettings ? (
              <div>
                <button
                  type="button"
                  className="btn p"
                  disabled={busy}
                  onClick={() => saveSettingsToBackend()}
                >
                  {busy ? "Saving…" : "Save details"}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="col" style={{ gap: 16 }}>
        <div className="card">
          <div className="card-h">
            <h2>Brand &amp; Appearance</h2>
          </div>
          <div className="card-b col">
            <div className={styles.swatches}>
              {[
                ["#07A6BD", "Primary teal"],
                ["#2F4164", "Navy"],
                ["#1f2c44", "Footer navy"],
                ["#25a244", "WhatsApp"],
              ].map(([hex, label]) => (
                <div key={hex} className={styles.swatch}>
                  <span className={styles.swatchBox} style={{ background: hex }} />
                  <span className="small num">{hex}</span>
                  <span className="small muted">{label}</span>
                </div>
              ))}
            </div>
            <div className={styles.themeRow}>
              <div>
                <div style={{ fontWeight: 500, fontSize: 13 }}>Console theme</div>
                <div className="small muted">Switch between light and dark mode</div>
              </div>
              <button
                type="button"
                className="btn s"
                disabled={busy || !canModifySettings}
                onClick={() => {
                  const next = isDark ? "light" : "dark";
                  setField("theme", next);
                  saveSettingsToBackend({ theme: next });
                }}
              >
                <Icon name={isDark ? "sun" : "moon"} size={14} />
                {isDark ? "Light mode" : "Dark mode"}
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Your Account</h2>
            <span className="sp" />
            <button type="button" className="btn s" onClick={() => setPasswordModalOpen(true)}>
              <Icon name="lock" size={14} /> Change password
            </button>
            <button type="button" className="btn s" onClick={onSignOut}>
              <Icon name="logout" size={14} /> Sign out
            </button>
          </div>
          <div className="card-b col">
            <div>
              <strong>{user?.name}</strong>{" "}
              <span className="tag teal">{user?.role?.replace("_", " ")}</span>
            </div>
            <div className="small muted">{user?.email}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
