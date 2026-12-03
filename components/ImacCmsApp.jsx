"use client";

import { useEffect, useState } from "react";
import { CmsProvider, useCms } from "@/lib/cmsContext";
import AdminShell, { ROUTES } from "@/components/layout/AdminShell";
import SignInView from "@/components/auth/SignInView";
import DashboardView from "@/components/dashboard/DashboardView";
import BlogCmsView from "@/components/blog/BlogCmsView";
import LeadsView from "@/components/leads/LeadsView";
import LeadDrawer from "@/components/leads/LeadDrawer";
import AutomationsView from "@/components/automations/AutomationsView";
import TemplatesView from "@/components/templates/TemplatesView";
import WebsitePreviewView from "@/components/website/WebsitePreviewView";
import SettingsView from "@/components/settings/SettingsView";

const AUTH_KEY = "imac-cms-auth";
const VALID_VIEWS = new Set(ROUTES.map((r) => r.key));

function CmsWorkspace({ initialSignedOut = false }) {
  const { state, toast } = useCms();
  const [signedIn, setSignedIn] = useState(null);
  const [activeView, setActiveView] = useState("dashboard");
  const [selectedLeadId, setSelectedLeadId] = useState(null);

  useEffect(() => {
    if (initialSignedOut) {
      setSignedIn(false);
      return;
    }
    try {
      setSignedIn(localStorage.getItem(AUTH_KEY) === "1");
    } catch {
      setSignedIn(false);
    }
  }, [initialSignedOut]);

  useEffect(() => {
    const syncFromHash = () => {
      const h = window.location.hash.replace(/^#/, "");
      if (VALID_VIEWS.has(h)) setActiveView(h);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setSelectedLeadId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navigate = (view) => {
    const next = VALID_VIEWS.has(view) ? view : "dashboard";
    setActiveView(next);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${next}`);
      window.scrollTo(0, 0);
    }
  };

  const handleSignInSuccess = () => {
    try {
      localStorage.setItem(AUTH_KEY, "1");
    } catch {
      // ignore
    }
    setSignedIn(true);
    if (typeof window !== "undefined" && window.location.pathname.includes("/signin")) {
      window.location.href = "/#dashboard";
      return;
    }
    navigate("dashboard");
  };

  const handleSignOut = () => {
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch {
      // ignore
    }
    setSelectedLeadId(null);
    setSignedIn(false);
    toast("Signed out");
  };

  if (!state || signedIn === null) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          color: "var(--muted)",
        }}
      >
        Loading IMAC At Home Admin…
      </div>
    );
  }

  if (!signedIn) {
    return <SignInView onSuccess={handleSignInSuccess} />;
  }

  return (
    <AdminShell
      activeView={activeView}
      onNavigate={navigate}
      onSignOut={handleSignOut}
    >
      {activeView === "dashboard" ? (
        <DashboardView
          onNavigate={navigate}
          onSelectLead={(id) => setSelectedLeadId(id)}
        />
      ) : null}
      {activeView === "leads" ? (
        <LeadsView onSelectLead={(id) => setSelectedLeadId(id)} />
      ) : null}
      {activeView === "blog" ? <BlogCmsView /> : null}
      {activeView === "automations" ? <AutomationsView /> : null}
      {activeView === "templates" ? <TemplatesView /> : null}
      {activeView === "website" ? (
        <WebsitePreviewView onNavigate={navigate} />
      ) : null}
      {activeView === "settings" ? (
        <SettingsView onSignOut={handleSignOut} />
      ) : null}

      <LeadDrawer
        leadId={selectedLeadId}
        onClose={() => setSelectedLeadId(null)}
      />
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
