export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "https://imac-hospitals-backend.onrender.com"
).replace(/\/$/, "");

const TOKEN_KEY = "imac-cms-access-token";
const REFRESH_KEY = "imac-cms-refresh-token";

export function getAccessToken() {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token) {
  if (typeof window === "undefined") return;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getRefreshToken() {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token) {
  if (typeof window === "undefined") return;
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isTokenExpired(token, bufferSeconds = 30) {
  if (!token) return true;
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return true;
    const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(base64));
    if (!json?.exp) return false;
    return Date.now() >= (json.exp - bufferSeconds) * 1000;
  } catch {
    return true;
  }
}

let unauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

let refreshPromise = null;

export async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const storedRefresh = getRefreshToken();
      if (!storedRefresh) {
        return null;
      }
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: storedRefresh }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.accessToken) {
        setAccessToken(data.accessToken);
        return data.accessToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    headers = {},
    skipAuth = false,
    _retried = false,
  } = options;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const reqHeaders = { ...headers };

  if (!isFormData && body !== undefined && !reqHeaders["Content-Type"]) {
    reqHeaders["Content-Type"] = "application/json";
  }

  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: "include",
    headers: reqHeaders,
    body:
      body === undefined
        ? undefined
        : isFormData
        ? body
        : typeof body === "string"
        ? body
        : JSON.stringify(body),
  });

  if (
    res.status === 401 &&
    !skipAuth &&
    !_retried &&
    !path.startsWith("/api/auth/login") &&
    !path.startsWith("/api/auth/refresh")
  ) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return apiRequest(path, { ...options, _retried: true });
    }
    setAccessToken(null);
    if (unauthorizedHandler) unauthorizedHandler();
  }

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const err = new Error(
      data?.message || data?.error || `Request failed (${res.status})`
    );
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export async function apiDownload(path, fallbackFilename) {
  const token = getAccessToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (res.status === 401) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return apiDownload(path, fallbackFilename);
    }
    setAccessToken(null);
    if (unauthorizedHandler) unauthorizedHandler();
    throw new Error("Session expired. Please sign in again.");
  }

  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }

  const blob = await res.blob();
  const disp = res.headers.get("content-disposition") || "";
  const match = disp.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const authApi = {
  login: (email, password) =>
    apiRequest("/api/auth/login", {
      method: "POST",
      body: { email, password },
      skipAuth: true,
    }),
  me: () => apiRequest("/api/auth/me"),
  logout: () =>
    apiRequest("/api/auth/logout", {
      method: "POST",
      body: { refreshToken: getRefreshToken() },
    }),
  changePassword: (oldPassword, newPassword) =>
    apiRequest("/api/auth/change-password", {
      method: "POST",
      body: { oldPassword, newPassword },
    }),
  listUsers: () => apiRequest("/api/auth/users"),
  createUser: (payload) =>
    apiRequest("/api/auth/users", { method: "POST", body: payload }),
  updateUser: (id, payload) =>
    apiRequest(`/api/auth/users/${id}`, { method: "PATCH", body: payload }),
  resetUserPassword: (id) =>
    apiRequest(`/api/auth/users/${id}/reset-password`, { method: "POST" }),
};

export const auditApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/api/audit-logs${suffix}`);
  },
};

export const dashboardApi = {
  summary: () => apiRequest("/api/dashboard/summary"),
};

export const leadsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "" && v !== false) {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest(`/api/leads${suffix}`);
  },
  getById: (id) => apiRequest(`/api/leads/${id}`),
  create: (payload) =>
    apiRequest("/api/leads", { method: "POST", body: payload }),
  createPublic: (payload) =>
    apiRequest("/api/public/leads", {
      method: "POST",
      body: payload,
      skipAuth: true,
    }),
  update: (id, payload) =>
    apiRequest(`/api/leads/${id}`, { method: "PATCH", body: payload }),
  remove: (id) =>
    apiRequest(`/api/leads/${id}`, { method: "DELETE" }),
  bulkStatus: (ids, status) =>
    apiRequest("/api/leads/bulk/status", {
      method: "PATCH",
      body: { ids, status },
    }),
  bulkAssign: (ids, owner) =>
    apiRequest("/api/leads/bulk/assign", {
      method: "PATCH",
      body: { ids, owner },
    }),
  bulkEmail: (ids, subject, body) =>
    apiRequest("/api/leads/bulk/email", {
      method: "POST",
      body: { ids, subject, body },
    }),
  sendEmail: (id, payload) =>
    apiRequest(`/api/leads/${id}/email`, { method: "POST", body: payload }),
  sendWhatsApp: (id, payload) =>
    apiRequest(`/api/leads/${id}/whatsapp`, { method: "POST", body: payload }),
  callViaExotel: (id, payload = {}) =>
    apiRequest(`/api/leads/${id}/call`, { method: "POST", body: payload }),
  addComment: (id, text) =>
    apiRequest(`/api/leads/${id}/comments`, { method: "POST", body: { text } }),
  updateComment: (id, commentId, text) =>
    apiRequest(`/api/leads/${id}/comments/${commentId}`, {
      method: "PATCH",
      body: { text },
    }),
  deleteComment: (id, commentId) =>
    apiRequest(`/api/leads/${id}/comments/${commentId}`, { method: "DELETE" }),
  exportFile: (format, params = {}, ids = []) => {
    const qs = new URLSearchParams({ format });
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "" && v !== false) {
        qs.set(k, String(v));
      }
    });
    if (ids.length) qs.set("ids", ids.join(","));
    const stamp = new Date().toISOString().slice(0, 10);
    return apiDownload(`/api/leads/export?${qs.toString()}`, `imac-leads-${stamp}.${format}`);
  },
};

export const blogsApi = {
  list: () => apiRequest("/api/blogs"),
  getById: (id) => apiRequest(`/api/blogs/${id}`),
  create: (payload) =>
    apiRequest("/api/blogs", { method: "POST", body: payload }),
  update: (id, payload) =>
    apiRequest(`/api/blogs/${id}`, { method: "PATCH", body: payload }),
  remove: (id) =>
    apiRequest(`/api/blogs/${id}`, { method: "DELETE" }),
  uploadCover: (file, { alt = "", title = "" } = {}) => {
    const fd = new FormData();
    fd.append("file", file);
    if (alt) fd.append("alt", alt);
    if (title) fd.append("title", title);
    return apiRequest("/api/blogs/upload-cover", { method: "POST", body: fd });
  },
};

export const automationsApi = {
  get: () => apiRequest("/api/automations"),
  update: (payload) =>
    apiRequest("/api/automations", { method: "PUT", body: payload }),
  testLead: (email) =>
    apiRequest("/api/automations/test-lead", {
      method: "POST",
      body: email ? { email } : {},
    }),
  runFollowUps: () =>
    apiRequest("/api/automations/run-followups", { method: "POST" }),
};

export const cmsApi = {
  listServices: () => apiRequest("/api/cms/services"),
  listAreas: () => apiRequest("/api/cms/areas"),
  listPages: () => apiRequest("/api/cms/pages"),
  updatePage: (id, payload) =>
    apiRequest(`/api/cms/pages/${id}`, { method: "PATCH", body: payload }),
  listMedia: (folder) =>
    apiRequest(folder ? `/api/cms/media?folder=${encodeURIComponent(folder)}` : "/api/cms/media"),
  uploadMedia: (fileOrFormData, { title = "", folder = "Blog", alt = "", url = "" } = {}) => {
    let fd;
    if (typeof FormData !== "undefined" && fileOrFormData instanceof FormData) {
      fd = fileOrFormData;
    } else {
      fd = new FormData();
      if (fileOrFormData) fd.append("file", fileOrFormData);
      if (title) fd.append("title", title);
      if (folder) fd.append("folder", folder);
      if (alt) fd.append("alt", alt);
      if (url) fd.append("url", url);
    }
    return apiRequest("/api/cms/media/upload", {
      method: "POST",
      body: fd,
    });
  },
  listTemplates: () => apiRequest("/api/cms/templates"),
  createTemplate: (payload) =>
    apiRequest("/api/cms/templates", { method: "POST", body: payload }),
  updateTemplate: (id, payload) =>
    apiRequest(`/api/cms/templates/${id}`, { method: "PATCH", body: payload }),
  deleteTemplate: (id) =>
    apiRequest(`/api/cms/templates/${id}`, { method: "DELETE" }),
  listTestimonials: () => apiRequest("/api/cms/testimonials"),
  createTestimonial: (payload) =>
    apiRequest("/api/cms/testimonials", { method: "POST", body: payload }),
  updateTestimonial: (id, payload) =>
    apiRequest(`/api/cms/testimonials/${id}`, { method: "PATCH", body: payload }),
  deleteTestimonial: (id) =>
    apiRequest(`/api/cms/testimonials/${id}`, { method: "DELETE" }),
  getSettings: () => apiRequest("/api/cms/settings"),
  updateSettings: (payload) =>
    apiRequest("/api/cms/settings", { method: "PUT", body: payload }),
  getLogs: (limit = 25) => apiRequest(`/api/cms/logs?limit=${limit}`),
};
