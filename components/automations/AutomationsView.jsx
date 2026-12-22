"use client";

import { useRef, useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { automationsApi, leadsApi } from "@/lib/apiClient";
import { ago, fillTemplate } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./AutomationsView.module.css";

const VARS = ["first_name", "name", "phone", "service", "area", "ref", "source", "message"];
const PROVIDERS = ["Interakt", "WATI", "Gupshup", "AiSensy", "Meta Cloud API"];

export default function AutomationsView() {
  const { state, updateState, refreshDashboardAndLogs, toast, can } = useCms();
  const canModify = can("automations", "modify");
  const canWrite = can("automations", "write");
  const { auto, log, settings } = state;
  const focusedRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const demo = state.leads[0] || {
    name: "Anjali Deshmukh",
    phone: "+91 98200 00000",
    email: "a@example.com",
    service: state.services[0]?.title || "Nursing care at home",
    area: state.areas[0]?.name || "Western Mumbai",
    ref: "IMC-1109",
    source: "Website form",
    message: "",
    owner: "Priya S.",
  };

  const setAutoField = (group, key, val) => {
    updateState((prev) => ({
      ...prev,
      auto: {
        ...prev.auto,
        [group]: { ...prev.auto[group], [key]: val },
      },
    }));
  };

  const persistAutomations = async (nextAuto, successMessage) => {
    setBusy(true);
    try {
      const payload = {
        leadEmail: nextAuto.leadEmail,
        teamAlert: nextAuto.teamAlert,
        whatsapp: nextAuto.whatsapp,
        followUp: nextAuto.followUp,
        exotel: nextAuto.exotel,
      };
      const res = await automationsApi.update(payload);
      if (res?.response) {
        updateState((prev) => ({ ...prev, auto: res.response }));
      }
      await refreshDashboardAndLogs();
      toast(successMessage || res?.message || "Automations saved");
    } catch (err) {
      toast(err.message || "Failed to save automations");
    } finally {
      setBusy(false);
    }
  };

  const insertVar = (group, field, token) => {
    const el = focusedRef.current;
    const currentVal = auto[group][field] || "";
    if (el && el.dataset.group === group && el.dataset.field === field) {
      const s = el.selectionStart ?? currentVal.length;
      const e = el.selectionEnd ?? s;
      const next = currentVal.slice(0, s) + token + currentVal.slice(e);
      setAutoField(group, field, next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(s + token.length, s + token.length);
      });
    } else {
      setAutoField(group, field, `${currentVal}${token}`);
    }
  };

  const renderVars = (group, field) => (
    <div className={styles.vars}>
      {VARS.map((v) => (
        <button
          key={v}
          type="button"
          className={styles.vbtn}
          onClick={() => insertVar(group, field, `{{${v}}}`)}
        >
          <code>{`{{${v}}}`}</code>
        </button>
      ))}
    </div>
  );

  const renderSwitch = (group) => (
    <label className={styles.switch} aria-label={`Toggle ${group}`}>
      <input
        type="checkbox"
        checked={Boolean(auto[group]?.on)}
        disabled={!canModify}
        onChange={(e) => {
          const checked = e.target.checked;
          const nextAuto = {
            ...auto,
            [group]: { ...auto[group], on: checked },
          };
          updateState((prev) => ({ ...prev, auto: nextAuto }));
          persistAutomations(nextAuto, checked ? "Turned on" : "Turned off");
        }}
      />
      <span />
    </label>
  );

  const handleTestLead = async () => {
    setBusy(true);
    try {
      const res = await automationsApi.testLead();
      const leadsRes = await leadsApi.list();
      updateState((prev) => ({
        ...prev,
        leads: (leadsRes?.response || []).map((l) => ({ ...l, id: l.id || l._id })),
      }));
      await refreshDashboardAndLogs();
      toast(res?.message || `${res?.response?.ref || "Test lead"} created`);
    } catch (err) {
      toast(err.message || "Failed to send test lead");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className={styles.trigger}>
        <Icon name="auto" size={18} />
        <div>
          <b>When a new lead arrives</b> from the website form, Google Ads, Meta lead forms,
          WhatsApp or manual entry, these steps run automatically in order.
        </div>
      </div>

      <div className={styles.flow}>
        <div className={`card ${styles.rule}`}>
          <div className={`${styles.ruleIndex} ic em`}>1</div>
          <div className="col" style={{ minWidth: 0 }}>
            <div>
              <h3>Thank-you email to the lead</h3>
              <div className="small muted">
                Sent instantly from {settings.inbox} when the lead provided an email.
              </div>
            </div>
            <label className="f">
              Subject
              <input
                className="in"
                data-group="leadEmail"
                data-field="subject"
                onFocus={(e) => (focusedRef.current = e.target)}
                value={auto.leadEmail?.subject || ""}
                onChange={(e) => setAutoField("leadEmail", "subject", e.target.value)}
              />
            </label>
            <label className="f">
              Body
              <textarea
                className="in"
                style={{ minHeight: 150 }}
                data-group="leadEmail"
                data-field="body"
                onFocus={(e) => (focusedRef.current = e.target)}
                value={auto.leadEmail?.body || ""}
                onChange={(e) => setAutoField("leadEmail", "body", e.target.value)}
              />
            </label>
            {renderVars("leadEmail", "body")}
            <details>
              <summary className="small" style={{ cursor: "pointer", color: "var(--teal)" }}>
                Preview with {demo.name}
              </summary>
              <div className="msg-prev" style={{ marginTop: 8 }}>
                {fillTemplate(
                  `${auto.leadEmail?.subject || ""}\n\n${auto.leadEmail?.body || ""}`,
                  demo
                )}
              </div>
            </details>
          </div>
          {renderSwitch("leadEmail")}
        </div>

        <div className={`card ${styles.rule}`}>
          <div className={`${styles.ruleIndex} ic wa`}>2</div>
          <div className="col" style={{ minWidth: 0 }}>
            <div>
              <h3>WhatsApp welcome to the lead</h3>
              <div className="small muted">
                Uses an approved WhatsApp Business template. Needs a provider account and API key.
              </div>
            </div>
            <div className="grid2">
              <label className="f">
                Provider
                <select
                  className="in"
                  value={auto.whatsapp?.provider || "Interakt"}
                  onChange={(e) => setAutoField("whatsapp", "provider", e.target.value)}
                >
                  {PROVIDERS.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label className="f">
                Approved template name
                <input
                  className="in"
                  value={auto.whatsapp?.template || ""}
                  onChange={(e) => setAutoField("whatsapp", "template", e.target.value)}
                />
              </label>
            </div>
            <label className="f">
              API key
              <input
                className="in"
                type="password"
                value={auto.whatsapp?.apiKey || ""}
                placeholder="Paste key from provider dashboard"
                onChange={(e) => setAutoField("whatsapp", "apiKey", e.target.value)}
              />
            </label>
            <label className="f">
              Message
              <textarea
                className="in"
                data-group="whatsapp"
                data-field="body"
                onFocus={(e) => (focusedRef.current = e.target)}
                value={auto.whatsapp?.body || ""}
                onChange={(e) => setAutoField("whatsapp", "body", e.target.value)}
              />
            </label>
            {renderVars("whatsapp", "body")}
            <div className="wa-prev">{fillTemplate(auto.whatsapp?.body || "", demo)}</div>
            {!auto.whatsapp?.apiKey ? (
              <div className="note">
                No API key yet. Messages are logged in simulation mode until the provider is connected.
              </div>
            ) : null}
          </div>
          {renderSwitch("whatsapp")}
        </div>

        <div className={`card ${styles.rule}`}>
          <div className={`${styles.ruleIndex} ic al`}>3</div>
          <div className="col" style={{ minWidth: 0 }}>
            <div>
              <h3>Alert email to the IMAC team</h3>
              <div className="small muted">
                So no enquiry waits. Add several addresses separated by commas.
              </div>
            </div>
            <label className="f">
              Send to
              <input
                className="in"
                value={auto.teamAlert?.to || ""}
                onChange={(e) => setAutoField("teamAlert", "to", e.target.value)}
              />
            </label>
            <label className="f">
              Subject
              <input
                className="in"
                value={auto.teamAlert?.subject || ""}
                onChange={(e) => setAutoField("teamAlert", "subject", e.target.value)}
              />
            </label>
            <label className="f">
              Body
              <textarea
                className="in"
                style={{ minHeight: 140 }}
                value={auto.teamAlert?.body || ""}
                onChange={(e) => setAutoField("teamAlert", "body", e.target.value)}
              />
            </label>
          </div>
          {renderSwitch("teamAlert")}
        </div>

        <div className={`card ${styles.rule}`}>
          <div className={`${styles.ruleIndex} ${styles.ruleIndexMuted}`}>4</div>
          <div className="col" style={{ minWidth: 0 }}>
            <div>
              <h3>Follow-up if still &quot;New&quot;</h3>
              <div className="small muted">
                Optional. Sends a WhatsApp nudge if nobody has updated the lead.
              </div>
            </div>
            <label className="f">
              Send after (hours)
              <input
                className="in num"
                type="number"
                min="1"
                style={{ maxWidth: 130 }}
                value={auto.followUp?.hours || 24}
                onChange={(e) =>
                  setAutoField("followUp", "hours", Number(e.target.value) || 1)
                }
              />
            </label>
            <label className="f">
              Message
              <textarea
                className="in"
                value={auto.followUp?.body || ""}
                onChange={(e) => setAutoField("followUp", "body", e.target.value)}
              />
            </label>
          </div>
          {renderSwitch("followUp")}
        </div>

        <div className={`card ${styles.rule}`}>
          <div className={`${styles.ruleIndex} ${styles.ruleIndexMuted}`}>5</div>
          <div className="col" style={{ minWidth: 0 }}>
            <div>
              <h3>Exotel Click-to-Call &amp; Auto-Call</h3>
              <div className="small muted">
                Website &ldquo;Call now&rdquo; buttons and CRM click-to-call always connect via Exotel (ExoPhone {auto.exotel?.callerId || "02249345444"}). Turn this switch ON to also auto-call every new web form lead.
              </div>
            </div>
            <div className="grid2">
              <label className="f">
                Coordinator / Agent Phone
                <input
                  className="in num"
                  value={auto.exotel?.agentNumber || ""}
                  placeholder="+91 7499 786 044"
                  onChange={(e) => setAutoField("exotel", "agentNumber", e.target.value)}
                />
              </label>
              <label className="f">
                Exotel ExoPhone (Caller ID)
                <input
                  className="in num"
                  value={auto.exotel?.callerId || "02249345444"}
                  onChange={(e) => setAutoField("exotel", "callerId", e.target.value)}
                />
              </label>
            </div>
            <label className="row" style={{ gap: 8, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={auto.exotel?.record !== false}
                onChange={(e) => setAutoField("exotel", "record", e.target.checked)}
              />
              <span className="small">Record Exotel calls and save recording links in Lead Activity</span>
            </label>
            <div className="note small">
              <div>
                <b>Inbound Passthru URL:</b>{" "}
                <code className="num">https://imac-hospitals-backend.onrender.com/api/public/exotel/webhook/incoming</code>
              </div>
              <div style={{ marginTop: 4 }}>
                <b>Call Status Callback URL:</b>{" "}
                <code className="num">https://imac-hospitals-backend.onrender.com/api/public/exotel/webhook/status</code>
              </div>
            </div>
          </div>
          <label className="row" title={auto.exotel?.autoCallOnLead ? "Auto-call ON" : "Auto-call OFF"}>
            <input
              type="checkbox"
              className="switch"
              disabled={!canModify}
              checked={Boolean(auto.exotel?.autoCallOnLead)}
              onChange={(e) => {
                const next = {
                  ...auto,
                  exotel: { ...auto.exotel, autoCallOnLead: e.target.checked },
                };
                updateState((prev) => ({ ...prev, auto: next }));
                persistAutomations(
                  next,
                  `Exotel auto-call turned ${e.target.checked ? "on" : "off"}`
                );
              }}
            />
          </label>
        </div>
      </div>

      <div className="row">
        {canModify ? (
          <button
            type="button"
            className="btn p"
            disabled={busy}
            onClick={() => persistAutomations(auto, "Automations saved")}
          >
            {busy ? "Saving…" : "Save automations"}
          </button>
        ) : null}
        {canWrite ? (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={handleTestLead}
          >
            Send test lead
          </button>
        ) : null}
        <span className="small muted">
          A test lead runs every switched-on step and shows up in Leads.
        </span>
      </div>

      <div className="card">
        <div className="card-h">
          <h2>Message log</h2>
          <span className="small muted">Last 20</span>
        </div>
        <div className="card-b">
          <div className="feed">
            {log.slice(0, 20).map((entry, idx) => (
              <div className="it" key={`${entry.t}-${idx}`}>
                <span className={`ic ${entry.k}`}>
                  {{ em: "EM", wa: "WA", al: "AL", cms: "CMS" }[entry.k] || "•"}
                </span>
                <div>
                  <div>{entry.x}</div>
                  <div className="small muted">{ago(entry.t)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
