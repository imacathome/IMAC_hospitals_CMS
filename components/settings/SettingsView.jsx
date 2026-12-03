"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { STAFF } from "@/lib/cmsData";
import { Icon } from "@/components/ui/Icons";
import styles from "./SettingsView.module.css";

export default function SettingsView({ onSignOut }) {
  const { state, updateState, resetSampleData, toast } = useCms();
  const { settings } = state;
  const [confirmReset, setConfirmReset] = useState(false);

  const setField = (key, val) => {
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, [key]: val },
    }));
  };

  const isDark = settings.theme === "dark";

  return (
    <div className="grid2" style={{ alignItems: "start" }}>
      <div className="card">
        <div className="card-h">
          <h2>Business details</h2>
        </div>
        <div className="card-b col">
          <label className="f">
            Lead inbox (sends and receives)
            <input
              className="in"
              value={settings.inbox}
              onChange={(e) => setField("inbox", e.target.value)}
            />
          </label>
          <label className="f">
            Phone on website
            <input
              className="in"
              value={settings.phone}
              onChange={(e) => setField("phone", e.target.value)}
            />
          </label>
          <label className="f">
            WhatsApp number
            <input
              className="in"
              value={settings.wa}
              onChange={(e) => setField("wa", e.target.value)}
            />
          </label>
          <label className="f">
            Working hours
            <input
              className="in"
              value={settings.hours}
              onChange={(e) => setField("hours", e.target.value)}
            />
          </label>
          <label className="f">
            Address / service area
            <textarea
              className="in"
              style={{ minHeight: 64 }}
              value={settings.address}
              onChange={(e) => setField("address", e.target.value)}
            />
          </label>
          <div className="small muted">
            Changes here update the website header, footer and outgoing emails.
          </div>
          <div>
            <button
              type="button"
              className="btn p"
              onClick={() => toast("Business details saved")}
            >
              Save details
            </button>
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
            <div>
              <div className="small muted">Typeface</div>
              <div className={styles.typeSample}>Poppins</div>
              <div className="small muted">400 body · 500 labels · 600 headings</div>
            </div>
            <div className={styles.themeRow}>
              <div>
                <div style={{ fontWeight: 500, fontSize: 13 }}>Console theme</div>
                <div className="small muted">Switch between light and dark mode</div>
              </div>
              <button
                type="button"
                className="btn s"
                onClick={() => {
                  const next = isDark ? "light" : "dark";
                  setField("theme", next);
                  toast(`Switched to ${next} mode`);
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
            <h2>Team</h2>
            <span className="sp" />
            <button type="button" className="btn s" onClick={onSignOut}>
              <Icon name="logout" size={14} /> Switch user / Sign in
            </button>
          </div>
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Can do</th>
                </tr>
              </thead>
              <tbody>
                {STAFF.map((member) => (
                  <tr key={member.name}>
                    <td>
                      {member.name}{" "}
                      {settings.activeStaff === member.name ? (
                        <span className="tag teal">Signed in</span>
                      ) : null}
                    </td>
                    <td>{member.role}</td>
                    <td className="small muted">{member.access}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Prototype data</h2>
          </div>
          <div className="card-b col">
            <div className="small muted">
              Sample leads and posts are kept only in this browser. Reset to start again with the sample set.
            </div>
            {confirmReset ? (
              <div className="note">
                Replace everything with the original sample data?
                <div className="row" style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn s danger"
                    onClick={() => {
                      resetSampleData();
                      setConfirmReset(false);
                    }}
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    className="btn s"
                    onClick={() => setConfirmReset(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => setConfirmReset(true)}
                >
                  Reset sample data
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
