"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { cmsApi } from "@/lib/apiClient";
import { Icon } from "@/components/ui/Icons";
import styles from "./AdminShell.module.css";

export const ROUTES = [
  { key: "dashboard", label: "Dashboard", icon: "dash", section: "Manage" },
  { key: "leads", label: "Leads", icon: "leads", section: "Manage" },
  { key: "blog", label: "Blog", icon: "blog", section: "Manage" },
  { key: "testimonials", label: "Testimonials", icon: "quote", section: "Manage" },
  { key: "automations", label: "Automations", icon: "auto", section: "Manage" },
  { key: "templates", label: "Email templates", icon: "tpl", section: "Manage" },
  { key: "users", label: "Users", icon: "users", section: "Account", superUserOnly: true },
  // { key: "audit", label: "Audit trail", icon: "shield", section: "Account" },
  { key: "settings", label: "Settings", icon: "set", section: "Account" },
];

export default function AdminShell({ activeView, onNavigate, onSignOut, children }) {
  const {
    state,
    updateState,
    refreshDashboardAndLogs,
    toast,
    can,
    activeStaff,
    hasModule,
    isSuperUser,
    setPasswordModalOpen,
  } = useCms();
  const [railOpen, setRailOpen] = useState(false);
  const [themeBusy, setThemeBusy] = useState(false);

  const isDark = state.settings?.theme === "dark";
  const canModifySettings = can("settings", "modify");

  const handleToggleTheme = async () => {
    const prevTheme = state.settings?.theme || "light";
    const nextTheme = isDark ? "light" : "dark";
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, theme: nextTheme },
    }));

    if (!canModifySettings) return;
    setThemeBusy(true);
    try {
      const res = await cmsApi.updateSettings({
        inbox: state.settings.inbox,
        phone: state.settings.phone,
        wa: state.settings.wa,
        hours: state.settings.hours,
        address: state.settings.address,
        theme: nextTheme,
      });
      if (res?.response) {
        updateState((prev) => ({
          ...prev,
          settings: { ...prev.settings, ...res.response },
        }));
      }
      await refreshDashboardAndLogs();
      toast(nextTheme === "dark" ? "Dark mode enabled" : "Light mode enabled");
    } catch (err) {
      updateState((prev) => ({
        ...prev,
        settings: { ...prev.settings, theme: prevTheme },
      }));
      toast(err.message || "Failed to save theme preference");
    } finally {
      setThemeBusy(false);
    }
  };

  const visibleRoutes = ROUTES.filter((r) =>
    r.superUserOnly ? isSuperUser : hasModule(r.key)
  );
  const totalLeadsCount = state.leads.length;
  const newLeadsCount = state.leads.filter((l) => l.status === "New").length;
  const currentRoute = visibleRoutes.find((r) => r.key === activeView) || visibleRoutes[0] || ROUTES[1];
  const sections = ["Manage", "Account"].filter((sec) =>
    visibleRoutes.some((r) => r.section === sec)
  );

  return (
    <div className={styles.app}>
      {railOpen ? (
        <div
          className="scrim"
          style={{ zIndex: 45 }}
          onClick={() => setRailOpen(false)}
        />
      ) : null}

      <aside className={`${styles.rail} ${railOpen ? styles.railOpen : ""}`}>
        <div className={styles.brand}>
          <div className={styles.mark}>IM</div>
          <div>
            <b>IMAC At Home</b>
            <small>{activeStaff.role} console</small>
          </div>
          <button
            type="button"
            className={styles.railClose}
            aria-label="Close navigation"
            onClick={() => setRailOpen(false)}
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Admin Navigation">
          {sections.map((sec) => (
            <div key={sec}>
              <div className={styles.sec}>{sec}</div>
              {visibleRoutes
                .filter((r) => r.section === sec)
                .map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    className={`${styles.navItem} ${
                      activeView === r.key ? styles.navItemOn : ""
                    }`}
                    onClick={() => {
                      onNavigate(r.key);
                      setRailOpen(false);
                    }}
                  >
                    <Icon name={r.icon} size={16} />
                    <span>{r.label}</span>
                    {r.key === "leads" && totalLeadsCount > 0 ? (
                      <span
                        className={`${styles.cnt} num`}
                        title={`${newLeadsCount} new · ${totalLeadsCount} total`}
                      >
                        {totalLeadsCount}
                      </span>
                    ) : null}
                  </button>
                ))}
            </div>
          ))}
        </nav>

        <div className={styles.foot}>
          <div>
            Signed in as <strong style={{ color: "#fff" }}>{activeStaff.name}</strong> ·{" "}
            {activeStaff.role}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
            <button
              type="button"
              className={styles.signOutBtn}
              onClick={() => setPasswordModalOpen(true)}
            >
              <Icon name="lock" size={14} />
              Change password
            </button>
            <button
              type="button"
              className={styles.signOutBtn}
              onClick={onSignOut}
            >
              <Icon name="logout" size={14} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <main className={styles.main}>
        <div className={styles.topbar}>
          <button
            type="button"
            className={`btn ghost ${styles.burger}`}
            aria-label="Menu"
            onClick={() => setRailOpen(true)}
          >
            <Icon name="menu" size={18} />
          </button>
          <div className={styles.pageTitle}>{currentRoute.label}</div>
          <span className={styles.sp} />
          <button
            type="button"
            className={`btn s ${styles.themeBtn}`}
            disabled={themeBusy}
            onClick={handleToggleTheme}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            <Icon name={isDark ? "sun" : "moon"} size={14} />
            <span className={styles.themeLabel}>{isDark ? "Light mode" : "Dark mode"}</span>
          </button>
          <div className={styles.staffBadge} title={activeStaff.access}>
            <span className={styles.staffDot}>{activeStaff.initials}</span>
            <span>{activeStaff.name}</span>
          </div>
        </div>

        <div className={styles.content}>{children}</div>
      </main>
    </div>
  );
}
