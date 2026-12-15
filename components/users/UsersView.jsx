"use client";

import { useMemo, useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { authApi } from "@/lib/apiClient";
import { fmtT } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./UsersView.module.css";

const ALL_MODULES = [
  ["dashboard", "Dashboard"],
  ["leads", "Leads"],
  ["blog", "Blog CMS"],
  ["testimonials", "Testimonials"],
  ["automations", "Automations"],
  ["templates", "Email templates"],
  ["settings", "Settings"],
  // ["audit", "Audit trail"],
];

const ROLE_LABELS = {
  super_user: "Super User",
  business_head: "Business Head",
  employee: "Employee",
};

const ROLE_PRESETS = {
  super_user: {
    permissions: { read: true, write: true, modify: true, delete: true, commentsOnly: false },
    modules: ALL_MODULES.map(([k]) => k),
    leadVisibility: "all",
  },
  business_head: {
    permissions: { read: true, write: true, modify: true, delete: false, commentsOnly: false },
    modules: ["dashboard", "leads", "blog", "testimonials", "automations", "templates", "settings"],
    leadVisibility: "all",
  },
  employee: {
    permissions: { read: true, write: false, modify: false, delete: false, commentsOnly: true },
    modules: ["leads"],
    leadVisibility: "all",
  },
};

const EMPTY_USER_FORM = {
  name: "",
  email: "",
  password: "",
  mustChangePassword: true,
  role: "business_head",
  ...ROLE_PRESETS.business_head,
};

function getInitials(u) {
  if (u?.initials) return u.initials;
  const parts = String(u?.name || "U").trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "U";
}

export default function UsersView() {
  const { user, state, refreshUsers, refreshDashboardAndLogs, toast } = useCms();

  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [userFormOpen, setUserFormOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);
  const [issuedCredentials, setIssuedCredentials] = useState(null);

  const users = state.users || [];

  const counts = useMemo(() => {
    const active = users.filter((u) => u.isActive !== false).length;
    const superUsers = users.filter((u) => u.role === "super_user").length;
    const businessHeads = users.filter((u) => u.role === "business_head").length;
    const employees = users.filter((u) => u.role === "employee").length;
    return { total: users.length, active, superUsers, staff: businessHeads + employees };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter === "active" && u.isActive === false) return false;
      if (statusFilter === "inactive" && u.isActive !== false) return false;
      if (q) {
        const hay = `${u.name || ""} ${u.email || ""} ${u.role || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshUsers();
      toast("Users refreshed");
    } catch (err) {
      toast(err.message || "Failed to refresh users");
    } finally {
      setRefreshing(false);
    }
  };

  const openCreateUser = () => {
    setEditingUserId(null);
    setUserForm(EMPTY_USER_FORM);
    setIssuedCredentials(null);
    setUserFormOpen(true);
  };

  const openEditUser = (u) => {
    setEditingUserId(u.id || u._id);
    setUserForm({
      name: u.name || "",
      email: u.email || "",
      password: "",
      mustChangePassword: Boolean(u.mustChangePassword),
      role: u.role || "employee",
      permissions: {
        read: Boolean(u.permissions?.read),
        write: Boolean(u.permissions?.write),
        modify: Boolean(u.permissions?.modify),
        delete: Boolean(u.permissions?.delete),
        commentsOnly: Boolean(u.permissions?.commentsOnly),
      },
      modules: Array.isArray(u.modules) ? u.modules : ["leads"],
      leadVisibility: u.leadVisibility || "all",
    });
    setIssuedCredentials(null);
    setUserFormOpen(true);
  };

  const handleRoleChange = (role) => {
    const preset = ROLE_PRESETS[role] || ROLE_PRESETS.employee;
    setUserForm((prev) => ({
      ...prev,
      role,
      permissions: { ...preset.permissions },
      modules: [...preset.modules],
      leadVisibility: preset.leadVisibility,
    }));
  };

  const toggleCrudFlag = (flag) => {
    setUserForm((prev) => {
      const nextPerms = { ...prev.permissions, [flag]: !prev.permissions[flag] };
      if (flag !== "commentsOnly" && (nextPerms.write || nextPerms.modify || nextPerms.delete)) {
        nextPerms.commentsOnly = false;
      }
      return { ...prev, permissions: nextPerms };
    });
  };

  const toggleModule = (mod) => {
    setUserForm((prev) => {
      const exists = prev.modules.includes(mod);
      const next = exists ? prev.modules.filter((m) => m !== mod) : [...prev.modules, mod];
      return { ...prev, modules: next };
    });
  };

  const handleUserSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (userForm.password && userForm.password.trim().length < 8) {
        toast("Password must be at least 8 characters");
        setBusy(false);
        return;
      }

      if (editingUserId) {
        await authApi.updateUser(editingUserId, {
          name: userForm.name,
          role: userForm.role,
          permissions: userForm.permissions,
          modules: userForm.modules,
          leadVisibility: userForm.leadVisibility,
          mustChangePassword: userForm.mustChangePassword,
          ...(userForm.password.trim() ? { password: userForm.password.trim() } : {}),
        });
        if (userForm.password.trim()) {
          setIssuedCredentials({
            email: userForm.email,
            password: userForm.password.trim(),
            simulated: true,
          });
        }
        toast(userForm.password.trim() ? "User & password updated" : "User permissions updated");
        setUserFormOpen(false);
      } else {
        const res = await authApi.createUser({
          name: userForm.name,
          email: userForm.email,
          role: userForm.role,
          permissions: userForm.permissions,
          modules: userForm.modules,
          leadVisibility: userForm.leadVisibility,
          mustChangePassword: userForm.mustChangePassword,
          ...(userForm.password.trim() ? { password: userForm.password.trim() } : {}),
        });
        setIssuedCredentials({
          email: res.response?.email,
          password: res.temporaryPassword,
          simulated: Boolean(res.emailDispatch?.simulated),
        });
        toast(res?.message || "User created");
        setUserFormOpen(false);
      }
      await refreshUsers();
      await refreshDashboardAndLogs();
    } catch (err) {
      toast(err.message || "Failed to save user");
    } finally {
      setBusy(false);
    }
  };

  const handleResetUserPassword = async (targetUser) => {
    setBusy(true);
    try {
      const res = await authApi.resetUserPassword(targetUser.id || targetUser._id);
      setIssuedCredentials({
        email: targetUser.email,
        password: res.temporaryPassword,
        simulated: Boolean(res.emailDispatch?.simulated),
      });
      toast(res?.message || "Temporary password reset");
      await refreshDashboardAndLogs();
    } catch (err) {
      toast(err.message || "Failed to reset password");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (targetUser) => {
    setBusy(true);
    try {
      await authApi.updateUser(targetUser.id || targetUser._id, {
        isActive: !targetUser.isActive,
      });
      await refreshUsers();
      await refreshDashboardAndLogs();
      toast(targetUser.isActive ? "User deactivated" : "User activated");
    } catch (err) {
      toast(err.message || "Failed to update user status");
    } finally {
      setBusy(false);
    }
  };

  const formatPerms = (u) => {
    if (u.role === "super_user") return "R / W / M / D (All)";
    if (u.role === "employee" && u.permissions?.commentsOnly) return "Leads Comments Only";
    const flags = [
      u.permissions?.read ? "R" : null,
      u.permissions?.write ? "W" : null,
      u.permissions?.modify ? "M" : null,
      u.permissions?.delete ? "D" : null,
    ].filter(Boolean);
    return `${flags.join("/") || "None"} (${(u.modules || []).length} modules)`;
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.stats}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Total Users</span>
          <span className={`${styles.statValue} num`}>{counts.total}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Active Accounts</span>
          <span className={`${styles.statValue} num`}>{counts.active}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Super Users</span>
          <span className={`${styles.statValue} num`}>{counts.superUsers}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Business Heads &amp; Staff</span>
          <span className={`${styles.statValue} num`}>{counts.staff}</span>
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <div>
            <h2>Users &amp; Role Permissions</h2>
            <div className="small muted">
              Manage CMS team accounts, module visibility, CRUD permissions, and password resets.
            </div>
          </div>
          <span className="sp" />
          <button
            type="button"
            className="btn s"
            disabled={refreshing || busy}
            onClick={handleRefresh}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
          <button type="button" className="btn p s" onClick={openCreateUser}>
            <Icon name="plus" size={14} /> Create user
          </button>
        </div>

        <div className={`card-b ${styles.filters}`}>
          <input
            className="in"
            placeholder="Search by name or work email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="in"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All roles</option>
            <option value="super_user">Super User</option>
            <option value="business_head">Business Head</option>
            <option value="employee">Employee</option>
          </select>
          <select
            className="in"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>
        </div>

        {issuedCredentials ? (
          <div className="card-b" style={{ borderBottom: "1px solid var(--line)" }}>
            <div className="note">
              <div>
                <strong>Temporary credentials for {issuedCredentials.email}</strong>
              </div>
              <div style={{ marginTop: 4 }}>
                Password: <code>{issuedCredentials.password}</code>{" "}
                <button
                  type="button"
                  className="btn xs"
                  onClick={() => {
                    navigator.clipboard?.writeText(issuedCredentials.password);
                    toast("Password copied");
                  }}
                >
                  Copy
                </button>
              </div>
              <div className="small muted" style={{ marginTop: 4 }}>
                {issuedCredentials.simulated
                  ? "SMTP is not configured on backend, so share this temporary password securely."
                  : "Welcome email with these credentials was dispatched to the user."}
              </div>
            </div>
          </div>
        ) : null}

        {userFormOpen ? (
          <form
            onSubmit={handleUserSubmit}
            className="card-b col"
            style={{ borderBottom: "1px solid var(--line)", background: "var(--surface-2)" }}
          >
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{editingUserId ? "Edit user permissions" : "Create new user"}</strong>
              <button
                type="button"
                className="btn xs"
                onClick={() => setUserFormOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="grid2">
              <label className="f">
                Full name
                <input
                  className="in"
                  required
                  value={userForm.name}
                  onChange={(e) => setUserForm((p) => ({ ...p, name: e.target.value }))}
                />
              </label>
              <label className="f">
                Work email
                <input
                  className="in"
                  type="email"
                  required
                  disabled={Boolean(editingUserId)}
                  value={userForm.email}
                  onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))}
                />
              </label>
              <label className="f">
                Role
                <select
                  className="in"
                  value={userForm.role}
                  onChange={(e) => handleRoleChange(e.target.value)}
                >
                  <option value="business_head">Business Head</option>
                  <option value="employee">Employee (Leads Comments)</option>
                  <option value="super_user">Super User</option>
                </select>
              </label>
              <label className="f">
                Lead visibility
                <select
                  className="in"
                  value={userForm.leadVisibility}
                  onChange={(e) =>
                    setUserForm((p) => ({ ...p, leadVisibility: e.target.value }))
                  }
                >
                  <option value="all">All leads</option>
                  <option value="assigned">Assigned leads only</option>
                </select>
              </label>
              <label className="f">
                {editingUserId
                  ? "New password (optional)"
                  : "Password (optional — auto-generates if blank)"}
                <input
                  className="in"
                  type="text"
                  placeholder="Min 8 characters"
                  value={userForm.password}
                  onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
                />
              </label>
            </div>

            <label className={styles.checkLabel}>
              <input
                type="checkbox"
                checked={Boolean(userForm.mustChangePassword)}
                onChange={(e) =>
                  setUserForm((p) => ({ ...p, mustChangePassword: e.target.checked }))
                }
              />
              Prompt user to change password on next sign-in
            </label>

            {userForm.role !== "super_user" ? (
              <>
                <div className="f">
                  <span>CRUD permissions (chosen per user)</span>
                  <div className={styles.checkGrid}>
                    {[
                      ["read", "Read (R)"],
                      ["write", "Write / Create (W)"],
                      ["modify", "Modify / Update (M)"],
                      ["delete", "Delete (D)"],
                      ["commentsOnly", "Lead Comments Only"],
                    ].map(([flag, label]) => (
                      <label key={flag} className={styles.checkLabel}>
                        <input
                          type="checkbox"
                          checked={Boolean(userForm.permissions?.[flag])}
                          onChange={() => toggleCrudFlag(flag)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="f">
                  <span>Allowed modules</span>
                  <div className={styles.checkGrid}>
                    {ALL_MODULES.map(([mod, label]) => (
                      <label key={mod} className={styles.checkLabel}>
                        <input
                          type="checkbox"
                          checked={userForm.modules.includes(mod)}
                          onChange={() => toggleModule(mod)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="small muted">
                Super User always has full Read, Write, Modify, Delete, and User Management access.
              </div>
            )}

            <div className="row">
              <button type="submit" className="btn p s" disabled={busy}>
                {busy
                  ? "Saving…"
                  : editingUserId
                  ? "Save user permissions"
                  : "Create & Email Password"}
              </button>
            </div>
          </form>
        ) : null}

        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>CRUD &amp; Modules</th>
                <th>Status &amp; Last Login</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="small muted" style={{ textAlign: "center", padding: 24 }}>
                    No users match the current filter.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const uid = u.id || u._id;
                  const isSelf = uid === user?.id;
                  return (
                    <tr key={uid}>
                      <td>
                        <div className={styles.userCell}>
                          <span className={styles.avatar}>{getInitials(u)}</span>
                          <div>
                            <div className="nm">
                              {u.name}{" "}
                              {isSelf ? <span className="tag teal">You</span> : null}
                            </div>
                            <div className="small muted">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="small">
                        <span className={`tag ${u.role === "super_user" ? "teal" : ""}`}>
                          {ROLE_LABELS[u.role] || u.role?.replace("_", " ")}
                        </span>
                      </td>
                      <td className="small muted">
                        <div>{formatPerms(u)}</div>
                        {u.role !== "super_user" ? (
                          <div className="small muted">
                            Leads: {u.leadVisibility === "assigned" ? "Assigned only" : "All"}
                          </div>
                        ) : null}
                      </td>
                      <td className="small">
                        <div>
                          {u.isActive === false ? (
                            <span className="tag">Inactive</span>
                          ) : (
                            <span className="tag teal">Active</span>
                          )}
                        </div>
                        <div className="small muted" style={{ marginTop: 3 }}>
                          {u.lastLoginAt ? `Last: ${fmtT(u.lastLoginAt)}` : "Never signed in"}
                        </div>
                      </td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          <button
                            type="button"
                            className="btn xs"
                            disabled={busy}
                            onClick={() => openEditUser(u)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn xs"
                            disabled={busy}
                            onClick={() => handleResetUserPassword(u)}
                          >
                            Reset pwd
                          </button>
                          {!isSelf ? (
                            <button
                              type="button"
                              className="btn xs danger"
                              disabled={busy}
                              onClick={() => handleToggleActive(u)}
                            >
                              {u.isActive === false ? "Activate" : "Deactivate"}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
