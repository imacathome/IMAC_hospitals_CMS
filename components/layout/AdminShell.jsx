"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { Icon } from "@/components/ui/Icons";
import styles from "./AdminShell.module.css";

export const ROUTES = [
  { key: "dashboard", label: "Dashboard", icon: "dash", section: "Manage" },
  { key: "leads", label: "Leads", icon: "leads", section: "Manage" },
  { key: "blog", label: "Blog", icon: "blog", section: "Manage" },
  { key: "automations", label: "Automations", icon: "auto", section: "Manage" },
  { key: "templates", label: "Email templates", icon: "tpl", section: "Manage" },
  { key: "website", label: "Website preview", icon: "site", section: "Front end" },
  { key: "settings", label: "Settings", icon: "set", section: "Account" },
];

export default function AdminShell({ activeView, onNavigate, onSignOut, children }) {
  const { state, activeStaff } = useCms();
  const [railOpen, setRailOpen] = useState(false);

  const totalLeadsCount = state.leads.length;
  const newLeadsCount = state.leads.filter((l) => l.status === "New").length;
  const currentRoute = ROUTES.find((r) => r.key === activeView) || ROUTES[0];
  const sections = ["Manage", "Front end", "Account"];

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
            <small>Admin console</small>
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
              {ROUTES.filter((r) => r.section === sec).map((r) => (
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
          <button
            type="button"
            className={styles.signOutBtn}
            onClick={onSignOut}
          >
            <Icon name="logout" size={14} />
            Sign out
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.top}>
          <button
            type="button"
            className={`btn ghost ${styles.menuBtn}`}
            aria-label="Open menu"
            onClick={() => setRailOpen((v) => !v)}
          >
            <Icon name="menu" size={18} />
          </button>
          <h1>{currentRoute.label}</h1>
          <div className={styles.sp} />
          <span className={styles.proto}>
            Prototype · sample data · no real messages sent
          </span>
          <div
            className={styles.avatar}
            title={`${activeStaff.name} · ${activeStaff.role}`}
          >
            {activeStaff.initials}
          </div>
        </header>

        <main className={styles.view}>{children}</main>
      </div>
    </div>
  );
}
