"use client";

import { useEffect, useState } from "react";
import { CmsProvider, useCms } from "@/lib/cmsContext";
import AdminShell, { ROUTES } from "@/components/layout/AdminShell";
import SignInView from "@/components/auth/SignInView";
import ChangePasswordModal from "@/components/auth/ChangePasswordModal";
import DashboardView from "@/components/dashboard/DashboardView";
import BlogCmsView from "@/components/blog/BlogCmsView";
import TestimonialsCmsView from "@/components/testimonials/TestimonialsCmsView";
import LeadsView from "@/components/leads/LeadsView";
import LeadDrawer from "@/components/leads/LeadDrawer";
import AutomationsView from "@/components/automations/AutomationsView";
import TemplatesView from "@/components/templates/TemplatesView";
// import AuditTrailView from "@/components/audit/AuditTrailView";
import UsersView from "@/components/users/UsersView";
import SettingsView from "@/components/settings/SettingsView";

const ROUTE_BY_KEY = new Map(ROUTES.map((r) => [r.key, r]));

function CmsWorkspace({ initialSignedOut = false }) {
  const { user, authChecking, loadingData, signOut, hasModule, isSuperUser } = useCms();
  const [activeView, setActiveView] = useState("dashboard");
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [forceSignInScreen, setForceSignInScreen] = useState(initialSignedOut);

  const canAccessView = (key) => {
    const route = ROUTE_BY_KEY.get(key);
    if (!route) return false;
    return route.superUserOnly ? isSuperUser : hasModule(key);
  };

  const firstAllowedView =
    ROUTES.find((r) => (r.superUserOnly ? isSuperUser : hasModule(r.key)))?.key || "leads";

  useEffect(() => {
    const syncFromHash = () => {
      const h = window.location.hash.replace(/^#/, "");
      const route = ROUTE_BY_KEY.get(h);
      if (route && (!user || (route.superUserOnly ? isSuperUser : hasModule(h)))) {
        setActiveView(h);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, [user, hasModule, isSuperUser]);

  useEffect(() => {
    const route = ROUTE_BY_KEY.get(activeView);
    const allowed = route ? (route.superUserOnly ? isSuperUser : hasModule(activeView)) : false;
    if (user && !allowed) {
      setActiveView(firstAllowedView);
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#${firstAllowedView}`);
      }
    }
  }, [user, activeView, firstAllowedView, hasModule, isSuperUser]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setSelectedLeadId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navigate = (view) => {
    const candidate = canAccessView(view) ? view : firstAllowedView;
    setActiveView(candidate);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${candidate}`);
      window.scrollTo(0, 0);
    }
  };

  const handleSignInSuccess = (signedUser) => {
    setForceSignInScreen(false);
    const defaultTarget =
      signedUser?.role === "employee" && !signedUser?.modules?.includes("dashboard")
        ? "leads"
        : signedUser?.modules?.[0] || "dashboard";

    if (typeof window !== "undefined" && window.location.pathname.includes("/signin")) {
      window.location.href = `/#${defaultTarget}`;
      return;
    }
    setActiveView(defaultTarget);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${defaultTarget}`);
    }
  };

  const handleSignOut = async () => {
    setSelectedLeadId(null);
    await signOut();
  };

  if (authChecking) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          color: "var(--muted)",
        }}
      >
        Connecting to IMAC At Home Backend…
      </div>
    );
  }

  if (!user || forceSignInScreen) {
    return <SignInView onSuccess={handleSignInSuccess} />;
  }

  return (
    <AdminShell
      activeView={activeView}
      onNavigate={navigate}
      onSignOut={handleSignOut}
    >
      {loadingData ? (
        <div className="note">Syncing latest data from backend…</div>
      ) : null}

      {activeView === "dashboard" && hasModule("dashboard") ? (
        <DashboardView
          onNavigate={navigate}
          onSelectLead={(id) => setSelectedLeadId(id)}
        />
      ) : null}
      {activeView === "leads" && hasModule("leads") ? (
        <LeadsView onSelectLead={(id) => setSelectedLeadId(id)} />
      ) : null}
      {activeView === "blog" && hasModule("blog") ? <BlogCmsView /> : null}
      {activeView === "testimonials" && hasModule("testimonials") ? (
        <TestimonialsCmsView />
      ) : null}
      {activeView === "automations" && hasModule("automations") ? (
        <AutomationsView />
      ) : null}
      {activeView === "templates" && hasModule("templates") ? (
        <TemplatesView />
      ) : null}
      {/* {activeView === "audit" && hasModule("audit") ? <AuditTrailView /> : null} */}
      {activeView === "users" && isSuperUser ? <UsersView /> : null}
      {activeView === "settings" && hasModule("settings") ? (
        <SettingsView onSignOut={handleSignOut} />
      ) : null}

      <LeadDrawer
        leadId={selectedLeadId}
        onClose={() => setSelectedLeadId(null)}
      />
      <ChangePasswordModal />
    </AdminShell>
  );
}

export default function ImacCmsApp({ initialSignedOut = false }) {
  return (
    <CmsProvider>
      <CmsWorkspace initialSignedOut={initialSignedOut} />
    </CmsProvider>
  );
}
