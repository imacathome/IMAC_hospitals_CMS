"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  auditApi,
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

const ROLE_LABELS = {
  super_user: "Super User",
  business_head: "Business Head",
  employee: "Employee",
};

function normalizeDoc(doc) {
  if (!doc || typeof doc !== "object") return doc;
  return { ...doc, id: doc.id || doc._id };
}

function normalizeList(arr) {
  return Array.isArray(arr) ? arr.map(normalizeDoc) : [];
}

function checkModuleAccess(user, moduleName) {
  if (!user) return false;
  if (user.role === "super_user") return true;
  return Array.isArray(user.modules) && user.modules.includes(moduleName);
}

function checkPermission(user, moduleName, action = "read") {
  if (!user) return false;
  if (user.role === "super_user") return true;
  if (moduleName && !checkModuleAccess(user, moduleName)) return false;

  const perms = user.permissions || {};
  if (action === "comment") {
    return moduleName === "leads" && Boolean(perms.commentsOnly || perms.write || perms.modify);
  }
  if (user.role === "employee" && perms.commentsOnly && action !== "read") {
    return false;
  }
  return Boolean(perms[action]);
}

const EMPTY_STATE = {
  services: [],
  areas: [],
  pages: [],
  posts: [],
  testimonials: [],
  leads: [],
  templates: [],
  users: [],
  auditLogs: [],
  auto: {
    leadEmail: { on: true, delay: 0, subject: "", body: "" },
    teamAlert: { on: true, to: "info@imacathome.co.in, imacatyourhome@gmail.com", subject: "", body: "" },
    whatsapp: { on: true, provider: "Interakt", apiKey: "", template: "", body: "" },
    followUp: { on: false, hours: 24, body: "" },
    exotel: { autoCallOnLead: false, agentNumber: "+91 7499 786 044", callerId: "02249345444", record: true },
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
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [state, setState] = useState(EMPTY_STATE);
  const [toastMsg, setToastMsg] = useState("");
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const toast = useCallback((msg) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    const theme = state.settings?.theme || "light";
    document.documentElement.setAttribute("data-theme", theme);
  }, [state.settings?.theme]);

  const handleForcedSignOut = useCallback(() => {
    setAccessToken(null);
    setRefreshToken(null);
    setUser(null);
    setPasswordModalOpen(false);
    setState(EMPTY_STATE);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleForcedSignOut);
    return () => setUnauthorizedHandler(null);
  }, [handleForcedSignOut]);

  const safeCall = (allowed, fn) =>
    allowed ? fn().catch(() => null) : Promise.resolve(null);

  const refreshAll = useCallback(
    async (targetUser = user) => {
      if (!targetUser) return;
      setLoadingData(true);
      try {
        const canDash = checkPermission(targetUser, "dashboard", "read");
        const canLeads = checkPermission(targetUser, "leads", "read");
        const canBlog = checkPermission(targetUser, "blog", "read");
        const canTestimonials = checkPermission(targetUser, "testimonials", "read");
        const canTemplates = checkPermission(targetUser, "templates", "read");
        const canAuto = checkPermission(targetUser, "automations", "read");
        const canSettings = checkPermission(targetUser, "settings", "read");
        // const canAudit = checkPermission(targetUser, "audit", "read");
        const isSuper = targetUser.role === "super_user";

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
          auditRes,
          usersRes,
        ] = await Promise.all([
          safeCall(canDash, () => dashboardApi.summary()),
          safeCall(canLeads, () => leadsApi.list()),
          safeCall(canBlog, () => blogsApi.list()),
          safeCall(true, () => cmsApi.listServices()),
          safeCall(true, () => cmsApi.listAreas()),
          safeCall(canTestimonials, () => cmsApi.listPages()),
          safeCall(canTemplates, () => cmsApi.listTemplates()),
          safeCall(canTestimonials, () => cmsApi.listTestimonials()),
          safeCall(canAuto, () => automationsApi.get()),
          safeCall(canSettings, () => cmsApi.getSettings()),
          safeCall(canDash || canAuto, () => cmsApi.getLogs(30)),
          // safeCall(canAudit, () => auditApi.list({ limit: 100 })),
          Promise.resolve(null),
          safeCall(isSuper, () => authApi.listUsers()),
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
          users: normalizeList(usersRes?.response),
          auditLogs: normalizeList(auditRes?.response),
          auto: autoRes?.response || prev.auto,
          settings: {
            ...prev.settings,
            ...(settingsRes?.response || {}),
            activeStaff: targetUser.name || prev.settings.activeStaff,
          },
          log: normalizeList(logsRes?.response),
        }));
      } catch (err) {
        toast(err.message || "Failed to load data from backend");
      } finally {
        setLoadingData(false);
      }
    },
    [user, toast]
  );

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
            setUser(null);
            setAuthChecking(false);
          }
          return;
        }
        token = refreshed;
      }

      try {
        const res = await authApi.me();
        if (active && res?.response) {
          setUser(res.response);
          if (res.response.mustChangePassword) {
            setPasswordModalOpen(true);
          }
        }
      } catch {
        setAccessToken(null);
        setRefreshToken(null);
        if (active) setUser(null);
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
    if (user) {
      refreshAll(user);
    }
  }, [user, refreshAll]);

  const signIn = useCallback(
    async (email, password) => {
      const res = await authApi.login(email, password);
      const signedUser = res?.user || res?.admin;
      if (res?.accessToken) {
        setAccessToken(res.accessToken);
      }
      if (res?.refreshToken) {
        setRefreshToken(res.refreshToken);
      }
      setUser(signedUser);
      if (signedUser?.mustChangePassword) {
        setPasswordModalOpen(true);
      }
      toast(`Welcome back, ${signedUser?.name || "User"}`);
      return signedUser;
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
    setUser(null);
    setPasswordModalOpen(false);
    setState(EMPTY_STATE);
    toast("Signed out");
  }, [toast]);

  const changePassword = useCallback(
    async (oldPassword, newPassword) => {
      const res = await authApi.changePassword(oldPassword, newPassword);
      if (res?.accessToken) {
        setAccessToken(res.accessToken);
      }
      if (res?.user) {
        setUser(res.user);
      }
      setPasswordModalOpen(false);
      toast(res?.message || "Password updated successfully");
      return res;
    },
    [toast]
  );

  const updateState = useCallback((updater) => {
    setState((prev) =>
      typeof updater === "function" ? updater(prev) : { ...prev, ...updater }
    );
  }, []);

  const refreshDashboardAndLogs = useCallback(async () => {
    if (!user) return;
    try {
      const [summaryRes, logsRes, auditRes] = await Promise.all([
        safeCall(checkPermission(user, "dashboard", "read"), () => dashboardApi.summary()),
        safeCall(
          checkPermission(user, "dashboard", "read") || checkPermission(user, "automations", "read"),
          () => cmsApi.getLogs(30)
        ),
        safeCall(checkPermission(user, "audit", "read"), () => auditApi.list({ limit: 100 })),
      ]);
      setState((prev) => ({
        ...prev,
        ...(summaryRes?.response ? { dashboardSummary: summaryRes.response } : {}),
        ...(logsRes?.response ? { log: normalizeList(logsRes.response) } : {}),
        ...(auditRes?.response ? { auditLogs: normalizeList(auditRes.response) } : {}),
      }));
    } catch {
      // non-fatal background refresh
    }
  }, [user]);

  const refreshAuditLogs = useCallback(async (filters = {}) => {
    const res = await auditApi.list(filters);
    setState((prev) => ({
      ...prev,
      auditLogs: normalizeList(res?.response),
    }));
    return res?.response || [];
  }, []);

  const refreshUsers = useCallback(async () => {
    const res = await authApi.listUsers();
    const normalized = normalizeList(res?.response);
    setState((prev) => ({
      ...prev,
      users: normalized,
    }));
    return normalized;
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

  const hasModule = useCallback(
    (moduleName) => checkModuleAccess(user, moduleName),
    [user]
  );

  const can = useCallback(
    (moduleName, action = "read") => checkPermission(user, moduleName, action),
    [user]
  );

  const activeStaffObj = user
    ? {
        name: user.name,
        initials: user.initials || "US",
        role: ROLE_LABELS[user.role] || user.role,
        rawRole: user.role,
        access: user.role === "super_user"
          ? "Full R/W/M/D + Users"
          : user.permissions?.commentsOnly
          ? "Leads comments only"
          : "Custom role permissions",
      }
    : { name: "User", initials: "US", role: "Employee", rawRole: "employee", access: "" };

  return (
    <CmsContext.Provider
      value={{
        user,
        admin: user,
        isSuperUser: user?.role === "super_user",
        isCommentOnlyEmployee: Boolean(
          user?.role === "employee" && user?.permissions?.commentsOnly
        ),
        hasModule,
        can,
        authChecking,
        loadingData,
        state,
        updateState,
        refreshAll,
        refreshDashboardAndLogs,
        refreshAuditLogs,
        refreshUsers,
        signIn,
        signOut,
        changePassword,
        passwordModalOpen,
        setPasswordModalOpen,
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
