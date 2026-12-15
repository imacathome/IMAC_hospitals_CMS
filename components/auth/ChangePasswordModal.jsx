"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { Icon } from "@/components/ui/Icons";

export default function ChangePasswordModal() {
  const { user, passwordModalOpen, setPasswordModalOpen, changePassword } = useCms();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!passwordModalOpen || !user) return null;

  const isForced = Boolean(user.mustChangePassword);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!oldPassword || !newPassword) {
      setError("Enter both your current password and new password.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setBusy(true);
    try {
      await changePassword(oldPassword, newPassword);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.message || "Failed to update password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div
        className="scrim"
        style={{ zIndex: 60 }}
        onClick={() => {
          if (!isForced) setPasswordModalOpen(false);
        }}
      />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        style={{ zIndex: 61, maxWidth: 440 }}
      >
        <div className="dh">
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 17, fontWeight: 600 }}>Change password</h2>
            <div className="small muted">
              {isForced
                ? "Please replace your temporary password with a personal password."
                : `Update password for ${user.email}`}
            </div>
          </div>
          {!isForced ? (
            <button
              type="button"
              className="btn ghost"
              aria-label="Close"
              onClick={() => setPasswordModalOpen(false)}
            >
              <Icon name="x" size={18} />
            </button>
          ) : null}
        </div>

        <form className="db" onSubmit={handleSubmit}>
          {error ? (
            <div className="note" style={{ borderColor: "var(--bad)", color: "var(--bad)" }}>
              {error}
            </div>
          ) : null}

          <label className="f">
            Current (old) password
            <input
              className="in"
              type="password"
              autoComplete="current-password"
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              required
              disabled={busy}
            />
          </label>

          <label className="f">
            New password (min 8 characters)
            <input
              className="in"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              disabled={busy}
            />
          </label>

          <label className="f">
            Confirm new password
            <input
              className="in"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              disabled={busy}
            />
          </label>

          <div className="row" style={{ marginTop: 8 }}>
            <button type="submit" className="btn p" disabled={busy}>
              <Icon name="lock" size={14} />
              {busy ? "Updating…" : "Update password"}
            </button>
            {!isForced ? (
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => setPasswordModalOpen(false)}
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </aside>
    </>
  );
}
