"use client";

import { useEffect, useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { STAFF, STATUSES } from "@/lib/cmsData";
import { fillTemplate, fmtT } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./LeadDrawer.module.css";

export default function LeadDrawer({ leadId, onClose }) {
  const { state, updateState, toast } = useCms();
  const lead = state.leads.find((l) => l.id === leadId);

  const [tab, setTab] = useState("overview");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
  const [service, setService] = useState("");
  const [value, setValue] = useState(0);
  const [note, setNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [tplId, setTplId] = useState("");
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  const [waBody, setWaBody] = useState("");

  useEffect(() => {
    if (!lead) return;
    setTab("overview");
    setStatus(lead.status);
    setOwner(lead.owner);
    setService(lead.service);
    setValue(lead.value || 0);
    setNote("");
    setConfirmDelete(false);
    setTplId("");
    setEmailTo(lead.email);
    setEmailSubject("");
    setEmailBody("");
    setWaBody(fillTemplate(state.auto.whatsapp.body, lead));
  }, [leadId, lead?.id, state.auto.whatsapp.body]);

  if (!lead) return null;

  const handleSaveOverview = () => {
    const t = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => {
        if (l.id !== lead.id) return l;
        const nextAct = [...l.activity];
        if (status !== l.status) {
          nextAct.push({ t, k: "st", x: `Status changed to ${status}` });
        }
        if (note.trim()) {
          nextAct.push({ t, k: "nt", x: `Note: ${note.trim()}` });
        }
        return {
          ...l,
          status,
          owner,
          service,
          value: Number(value) || 0,
          activity: nextAct,
        };
      }),
    }));
    setNote("");
    toast("Lead updated");
  };

  const handleTemplateSelect = (id) => {
    setTplId(id);
    const tpl = state.templates.find((x) => x.id === id);
    setEmailSubject(tpl ? fillTemplate(tpl.subject, lead) : "");
    setEmailBody(tpl ? fillTemplate(tpl.body, lead) : "");
  };

  const handleSendEmail = () => {
    if (!emailSubject.trim() || !emailBody.trim()) {
      toast("Add a subject and message first.");
      return;
    }
    const t = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => {
        if (l.id !== lead.id) return l;
        const nextAct = [
          ...l.activity,
          { t, k: "em", x: `Email sent: "${emailSubject.trim()}"` },
        ];
        let nextStatus = l.status;
        if (l.status === "New") {
          nextStatus = "Contacted";
          nextAct.push({ t, k: "st", x: "Status changed to Contacted" });
        }
        return { ...l, status: nextStatus, activity: nextAct };
      }),
      log: [{ t, k: "em", x: `Manual email → ${lead.name}` }, ...prev.log],
    }));
    toast("Email logged (simulated in design mode)");
    setTab("activity");
  };

  const handleSendWa = () => {
    const t = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === lead.id
          ? {
              ...l,
              activity: [...l.activity, { t, k: "wa", x: "WhatsApp sent manually" }],
            }
          : l
      ),
      log: [{ t, k: "wa", x: `Manual WhatsApp → ${lead.name}` }, ...prev.log],
    }));
    toast("WhatsApp logged (simulated in design mode)");
    setTab("activity");
  };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true">
        <div className="dh">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="small muted num">
              {lead.ref} · {fmtT(lead.created)}
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>{lead.name}</h2>
            <div className="row" style={{ marginTop: 6, gap: 6 }}>
              <span className={`pill st-${lead.status}`}>{lead.status}</span>
              <span className="tag">{lead.service}</span>
              <span className="tag">{lead.area}</span>
              {lead.nri ? <span className="tag teal">NRI</span> : null}
            </div>
          </div>
          <button
            type="button"
            className="btn ghost"
            aria-label="Close"
            onClick={onClose}
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="tabs">
          {[
            ["overview", "Overview"],
            ["email", "Send email"],
            ["whatsapp", "WhatsApp"],
            ["activity", "Activity"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={tab === key ? "on" : ""}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="db">
          {tab === "overview" ? (
            <>
              <dl className={styles.kv}>
                <dt>Phone</dt>
                <dd className="num">
                  <span>{lead.phone}</span>{" "}
                  <button
                    type="button"
                    className="btn xs"
                    onClick={() => {
                      navigator.clipboard?.writeText(lead.phone);
                      toast("Phone number copied");
                    }}
                  >
                    Copy
                  </button>
                </dd>
                <dt>Email</dt>
                <dd>{lead.email || "—"}</dd>
                <dt>Source</dt>
                <dd>{lead.source}</dd>
                <dt>Message</dt>
                <dd>{lead.message || "—"}</dd>
              </dl>

              <div className="grid2">
                <label className="f">
                  Status
                  <select
                    className="in"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="f">
                  Owner
                  <select
                    className="in"
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                  >
                    {STAFF.map((s) => (
                      <option key={s.name}>{s.name}</option>
                    ))}
                  </select>
                </label>
                <label className="f">
                  Service
                  <select
                    className="in"
                    value={service}
                    onChange={(e) => setService(e.target.value)}
                  >
                    {state.services.map((s) => (
                      <option key={s.id}>{s.title}</option>
                    ))}
                  </select>
                </label>
                <label className="f">
                  Package value (₹)
                  <input
                    className="in num"
                    type="number"
                    min="0"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                  />
                </label>
              </div>

              <label className="f">
                Add a note
                <textarea
                  className="in"
                  value={note}
                  placeholder="e.g. Called, family wants night shift from Monday."
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>

              <div className="row">
                <button type="button" className="btn p" onClick={handleSaveOverview}>
                  Save changes
                </button>
                <button type="button" className="btn" onClick={() => setTab("email")}>
                  Send email
                </button>
                <button type="button" className="btn" onClick={() => setTab("whatsapp")}>
                  Send WhatsApp
                </button>
                <span className="sp" style={{ flex: 1 }} />
                <button
                  type="button"
                  className="btn s danger"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete lead
                </button>
              </div>

              {confirmDelete ? (
                <div className="note">
                  Delete {lead.name} permanently? This cannot be undone.
                  <div className="row" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn s danger"
                      onClick={() => {
                        updateState((prev) => ({
                          ...prev,
                          leads: prev.leads.filter((x) => x.id !== lead.id),
                        }));
                        toast("Lead deleted");
                        onClose();
                      }}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      className="btn s"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Keep
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {tab === "email" ? (
            <>
              <label className="f">
                Template
                <select
                  className="in"
                  value={tplId}
                  onChange={(e) => handleTemplateSelect(e.target.value)}
                >
                  <option value="">Blank email</option>
                  {state.templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="f">
                To
                <input
                  className="in"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                />
              </label>
              <label className="f">
                Subject
                <input
                  className="in"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                />
              </label>
              <label className="f">
                Message
                <textarea
                  className="in"
                  style={{ minHeight: 200 }}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                />
              </label>
              <div className="row">
                <button type="button" className="btn p" onClick={handleSendEmail}>
                  Send email
                </button>
                <span className="small muted">
                  From {state.settings.inbox} · logged to Activity
                </span>
              </div>
            </>
          ) : null}

          {tab === "whatsapp" ? (
            <>
              <div className="small muted">
                Sent through {state.auto.whatsapp.provider} WhatsApp Business API to{" "}
                <b className="num">{lead.phone}</b>.
              </div>
              <label className="f">
                Message
                <textarea
                  className="in"
                  style={{ minHeight: 130 }}
                  value={waBody}
                  onChange={(e) => setWaBody(e.target.value)}
                />
              </label>
              <div className="wa-prev">{waBody}</div>
              <div className="row">
                <button type="button" className="btn p" onClick={handleSendWa}>
                  Send WhatsApp
                </button>
                <span className="small muted">
                  Outside the 24-hour window only approved templates can be sent.
                </span>
              </div>
            </>
          ) : null}

          {tab === "activity" ? (
            <div className={styles.timeline}>
              {[...lead.activity].reverse().map((a, idx) => (
                <div className={styles.timelineEvent} key={`${a.t}-${idx}`}>
                  <b>{a.x}</b>
                  <div className={`${styles.timelineWhen} num`}>{fmtT(a.t)}</div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </aside>
    </>
  );
}
