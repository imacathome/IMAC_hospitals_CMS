"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { createSeedData, STAFF, STORAGE_KEY } from "./cmsData";
import { fillTemplate, uid } from "./formatters";

const CmsContext = createContext(null);

export function CmsProvider({ children }) {
  const [state, setState] = useState(null);
  const [toastMsg, setToastMsg] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.leads && parsed.pages && parsed.services) {
          setState(parsed);
          return;
        }
      }
    } catch {
      // fall back to seed data
    }
    setState(createSeedData());
  }, []);

  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
    const theme = state.settings?.theme || "light";
    document.documentElement.setAttribute("data-theme", theme);
  }, [state]);

  const toast = useCallback((msg) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const updateState = useCallback((updater) => {
    setState((prev) => {
      if (!prev) return prev;
      return typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
    });
  }, []);

  const logCmsEvent = useCallback((message) => {
    const t = new Date().toISOString();
    setState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        log: [{ t, k: "cms", x: message }, ...prev.log].slice(0, 60),
      };
    });
  }, []);

  const createLead = useCallback((payload) => {
    let createdLead = null;
    setState((prev) => {
      if (!prev) return prev;
      const maxNum = Math.max(
        1080,
        ...prev.leads.map((l) => Number(String(l.ref || "").split("-")[1]) || 0)
      );
      const nextNum = maxNum + 1;
      const now = new Date();
      const stamp = (ms) => new Date(now.getTime() + ms).toISOString();
      const staffNames = STAFF.map((s) => s.name);

      const lead = {
        id: uid(),
        ref: `IMC-${nextNum}`,
        name: (payload.name || "").trim(),
        phone: (payload.phone || "").trim(),
        email: (payload.email || "").trim(),
        service: payload.service,
        area: payload.area,
        source: payload.source || "Website form",
        status: "New",
        owner: staffNames[nextNum % staffNames.length],
        created: now.toISOString(),
        message: (payload.message || "").trim(),
        nri: Boolean(payload.nri),
        value: Number(payload.value) || 0,
        activity: [
          {
            t: now.toISOString(),
            k: "in",
            x: `Enquiry received via ${payload.source || "Website form"}`,
          },
        ],
      };

      const newLogs = [];
      const A = prev.auto;

      if (A.leadEmail?.on && lead.email) {
        lead.activity.push({
          t: stamp(1000),
          k: "em",
          x: `Auto email: "${fillTemplate(A.leadEmail.subject, lead)}"`,
        });
        newLogs.push({ t: stamp(1000), k: "em", x: `Thank-you email → ${lead.name}` });
      }
      if (A.whatsapp?.on) {
        lead.activity.push({
          t: stamp(2000),
          k: "wa",
          x: "Auto WhatsApp: Welcome message sent",
        });
        newLogs.push({ t: stamp(2000), k: "wa", x: `WhatsApp welcome → ${lead.name}` });
      }
      if (A.teamAlert?.on) {
        lead.activity.push({
          t: stamp(3000),
          k: "al",
          x: `Team alert emailed to ${A.teamAlert.to}`,
        });
        newLogs.push({ t: stamp(3000), k: "al", x: `Team alert for ${lead.ref}` });
      }

      createdLead = lead;
      return {
        ...prev,
        leads: [lead, ...prev.leads],
        log: [...newLogs, ...prev.log].slice(0, 60),
      };
    });
    return createdLead;
  }, []);

  const resetSampleData = useCallback(() => {
    const fresh = createSeedData();
    setState(fresh);
    toast("Sample CMS & CRM data restored");
  }, [toast]);

  const activeStaffObj =
    STAFF.find((s) => s.name === state?.settings?.activeStaff) || STAFF[0];

  return (
    <CmsContext.Provider
      value={{
        state,
        updateState,
        toast,
        logCmsEvent,
        createLead,
        resetSampleData,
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
