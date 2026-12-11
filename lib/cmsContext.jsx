"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { STAFF } from "./cmsData";
import {
  authApi,
  automationsApi,
  blogsApi,
  cmsApi,
  dashboardApi,
  getAccessToken,
  getRefreshToken,
  isTokenExpired,
  leadsApi,
  refreshAccessToken,
  setAccessToken,
  setRefreshToken,
  setUnauthorizedHandler,
} from "./apiClient";

const CmsContext = createContext(null);

function normalizeDoc(doc) {
  if (!doc || typeof doc !== "object") return doc;
  return { ...doc, id: doc.id || doc._id };
}

function normalizeList(arr) {
  return Array.isArray(arr) ? arr.map(normalizeDoc) : [];
}

const EMPTY_STATE = {
  services: [],
  areas: [],
  pages: [],
  posts: [],
  testimonials: [],
  leads: [],
  templates: [],
  auto: {
    leadEmail: { on: true, delay: 0, subject: "", body: "" },
    teamAlert: { on: true, to: "info@imacathome.co.in", subject: "", body: "" },
    whatsapp: { on: true, provider: "Interakt", apiKey: "", template: "", body: "" },
    followUp: { on: false, hours: 24, body: "" },
  },
  log: [],
  settings: {
    siteTitle: "IMAC At Home",
    domain: "imacathome.co.in",
    inbox: "info@imacathome.co.in",
    phone: "+91 7499 786 044",
    wa: "+91 7499 786 044",
    hours: "8 am – 10 pm, all days",
    address: "Mumbai (service area: Western Mumbai, Central Mumbai, Navi Mumbai)",
    theme: "light",
    activeStaff: "Kshitij N.",
  },
  dashboardSummary: null,
};

export function CmsProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [state, setState] = useState(EMPTY_STATE);
  const [toastMsg, setToastMsg] = useState("");

  const toast = useCallback((msg) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    const theme = state.settings?.theme || "light";
    document.documentElement.setAttribute("data-theme", theme);
  }, [state.settings?.theme]);

  const handleForcedSignOut = useCallback(() => {
    setAccessToken(null);
    setRefreshToken(null);
    setAdmin(null);
    setState(EMPTY_STATE);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleForcedSignOut);
    return () => setUnauthorizedHandler(null);
  }, [handleForcedSignOut]);

  const refreshAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [
        summaryRes,
        leadsRes,
        blogsRes,
        servicesRes,
        areasRes,
        pagesRes,
        templatesRes,
        testimonialsRes,
        autoRes,
        settingsRes,
        logsRes,
      ] = await Promise.all([
        dashboardApi.summary(),
        leadsApi.list(),
        blogsApi.list(),
        cmsApi.listServices(),
        cmsApi.listAreas(),
        cmsApi.listPages(),
        cmsApi.listTemplates(),
        cmsApi.listTestimonials(),
        automationsApi.get(),
        cmsApi.getSettings(),
        cmsApi.getLogs(30),
      ]);

      setState((prev) => ({
        ...prev,
        dashboardSummary: summaryRes?.response || null,
        leads: normalizeList(leadsRes?.response),
        posts: normalizeList(blogsRes?.response),
        services: normalizeList(servicesRes?.response),
        areas: normalizeList(areasRes?.response),
        pages: normalizeList(pagesRes?.response),
        templates: normalizeList(templatesRes?.response),
        testimonials: normalizeList(testimonialsRes?.response),
        auto: autoRes?.response || prev.auto,
        settings: {
          ...prev.settings,
          ...(settingsRes?.response || {}),
          activeStaff: admin?.name || prev.settings.activeStaff || "Kshitij N.",
        },
        log: normalizeList(logsRes?.response),
      }));
    } catch (err) {
      toast(err.message || "Failed to load data from backend");
    } finally {
      setLoadingData(false);
    }
  }, [admin?.name, toast]);

  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      let token = getAccessToken();
      if (!token) {
        if (active) setAuthChecking(false);
        return;
      }

      if (isTokenExpired(token)) {
        const refreshed = getRefreshToken() ? await refreshAccessToken() : null;
        if (!refreshed) {
          setAccessToken(null);
          setRefreshToken(null);
          if (active) {
            setAdmin(null);
            setAuthChecking(false);
          }
          return;
        }
        token = refreshed;
      }

      try {
        const res = await authApi.me();
        if (active && res?.response) {
          setAdmin(res.response);
        }
      } catch {
        setAccessToken(null);
        setRefreshToken(null);
        if (active) setAdmin(null);
      } finally {
        if (active) setAuthChecking(false);
      }
    };
    checkSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (admin) {
      refreshAll();
    }
  }, [admin, refreshAll]);

  const signIn = useCallback(
    async (email, password) => {
      const res = await authApi.login(email, password);
      if (res?.accessToken) {
        setAccessToken(res.accessToken);
      }
      if (res?.refreshToken) {
        setRefreshToken(res.refreshToken);
      }
      setAdmin(res.admin);
      toast(`Welcome back, ${res.admin?.name || "Admin"}`);
      return res.admin;
    },
    [toast]
  );

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network error during logout
    }
    setAccessToken(null);
    setRefreshToken(null);
    setAdmin(null);
    setState(EMPTY_STATE);
    toast("Signed out");
  }, [toast]);

  const updateState = useCallback((updater) => {
    setState((prev) =>
      typeof updater === "function" ? updater(prev) : { ...prev, ...updater }
    );
  }, []);

  const refreshDashboardAndLogs = useCallback(async () => {
    try {
      const [summaryRes, logsRes] = await Promise.all([
        dashboardApi.summary(),
        cmsApi.getLogs(30),
      ]);
      setState((prev) => ({
        ...prev,
        dashboardSummary: summaryRes?.response || prev.dashboardSummary,
        log: normalizeList(logsRes?.response),
      }));
    } catch {
      // non-fatal background refresh
    }
  }, []);

  const createLead = useCallback(
    async (payload, { isPublic = false } = {}) => {
      if (isPublic) {
        const res = await leadsApi.createPublic(payload);
        const [leadsRes] = await Promise.all([
          leadsApi.list(),
          refreshDashboardAndLogs(),
        ]);
        setState((prev) => ({
          ...prev,
          leads: normalizeList(leadsRes?.response),
        }));
        return res?.response;
      }

      const res = await leadsApi.create(payload);
      const created = normalizeDoc(res?.response);
      if (created) {
        setState((prev) => ({
          ...prev,
          leads: [created, ...prev.leads],
        }));
      }
      await refreshDashboardAndLogs();
      return created;
    },
    [refreshDashboardAndLogs]
  );

  const activeStaffObj = admin
    ? {
      name: admin.name,
      initials: admin.initials || "KN",
      role: admin.role || "Admin",
      access: admin.access || "Full CMS, automations, leads & exports",
    }
    : STAFF[0];

  return (
    <CmsContext.Provider
      value={{
        admin,
        authChecking,
        loadingData,
        state,
        updateState,
        refreshAll,
        refreshDashboardAndLogs,
        signIn,
        signOut,
        toast,
        createLead,
        activeStaff: activeStaffObj,
      }}
    >
      {children}
      {toastMsg ? (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      ) : null}
    </CmsContext.Provider>
  );
}

export function useCms() {
  const ctx = useContext(CmsContext);
  if (!ctx) {
    throw new Error("useCms must be used inside CmsProvider");
  }
  return ctx;
}
