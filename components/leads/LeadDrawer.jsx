"use client";

import { useEffect, useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { leadsApi } from "@/lib/apiClient";
import { STAFF, STATUSES } from "@/lib/cmsData";
import { fillTemplate, fmtT } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./LeadDrawer.module.css";

export default function LeadDrawer({ leadId, onClose }) {
  const {
    user,
    state,
    updateState,
    refreshDashboardAndLogs,
    toast,
    can,
    isCommentOnlyEmployee,
  } = useCms();

  const lead = state.leads.find((l) => l.id === leadId || l._id === leadId);

  const canModifyLead = can("leads", "modify");
  const canDeleteLead = can("leads", "delete");
  const canCommentLead = can("leads", "comment");

  const [tab, setTab] = useState("overview");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
  const [service, setService] = useState("");
  const [value, setValue] = useState(0);
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const [commentText, setCommentText] = useState("");
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  const [tplId, setTplId] = useState("");
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  const [waBody, setWaBody] = useState("");

  useEffect(() => {
    if (!lead) return;
    setTab(isCommentOnlyEmployee ? "comments" : "overview");
    setStatus(lead.status);
    setOwner(lead.owner);
    setService(lead.service);
    setValue(lead.value || 0);
    setMessage(lead.message || "");
    setNote("");
    setCommentText("");
    setEditingCommentId(null);
    setEditingCommentText("");
    setConfirmDelete(false);
    setTplId("");
    setEmailTo(lead.email || "");
    setEmailSubject("");
    setEmailBody("");
    setWaBody(fillTemplate(state.auto.whatsapp?.body || "", lead));
  }, [leadId, lead?.id, isCommentOnlyEmployee, state.auto.whatsapp?.body]);

  if (!lead) return null;

  const targetId = lead._id || lead.id;
  const ownerOptions = state.users?.length
    ? state.users.filter((u) => u.isActive !== false).map((u) => u.name)
    : STAFF.map((s) => s.name);

  const replaceLeadInState = (updated) => {
    const normalized = { ...updated, id: updated.id || updated._id };
    updateState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        l.id === targetId || l._id === targetId ? normalized : l
      ),
    }));
  };

  const handleSaveOverview = async () => {
    if (!canModifyLead) return;
    setBusy(true);
    try {
      const res = await leadsApi.update(targetId, {
        status,
        owner,
        service,
        value: Number(value) || 0,
        message: message.trim(),
        note: note.trim(),
      });
      if (res?.response) replaceLeadInState(res.response);
      setNote("");
      await refreshDashboardAndLogs();
      toast(res?.message || "Lead updated");
    } catch (err) {
      toast(err.message || "Failed to update lead");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!canDeleteLead) return;
    setBusy(true);
    try {
      await leadsApi.remove(targetId);
      updateState((prev) => ({
        ...prev,
        leads: prev.leads.filter((x) => x.id !== targetId && x._id !== targetId),
      }));
      await refreshDashboardAndLogs();
      toast("Lead deleted");
      onClose();
    } catch (err) {
      toast(err.message || "Failed to delete lead");
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setBusy(true);
    try {
      const res = await leadsApi.addComment(targetId, commentText.trim());
      if (res?.response) replaceLeadInState(res.response);
      setCommentText("");
      await refreshDashboardAndLogs();
      toast("Comment added");
    } catch (err) {
      toast(err.message || "Failed to add comment");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCommentEdit = async (commentId) => {
    if (!editingCommentText.trim()) return;
    setBusy(true);
    try {
      const res = await leadsApi.updateComment(targetId, commentId, editingCommentText.trim());
      if (res?.response) replaceLeadInState(res.response);
      setEditingCommentId(null);
      setEditingCommentText("");
      await refreshDashboardAndLogs();
      toast("Comment updated");
    } catch (err) {
      toast(err.message || "Failed to update comment");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!canDeleteLead) return;
    setBusy(true);
    try {
      const res = await leadsApi.deleteComment(targetId, commentId);
      if (res?.response) replaceLeadInState(res.response);
      await refreshDashboardAndLogs();
      toast("Comment deleted");
    } catch (err) {
      toast(err.message || "Failed to delete comment");
    } finally {
      setBusy(false);
    }
  };

  const handleTemplateSelect = (id) => {
    setTplId(id);
    const tpl = state.templates.find((x) => x.id === id || x._id === id);
    setEmailSubject(tpl ? fillTemplate(tpl.subject, lead) : "");
    setEmailBody(tpl ? fillTemplate(tpl.body, lead) : "");
  };

  const handleSendEmail = async () => {
    if (!emailSubject.trim() || !emailBody.trim()) {
      toast("Add a subject and message first.");
      return;
    }
    setBusy(true);
    try {
      const res = await leadsApi.sendEmail(targetId, {
        to: emailTo,
        subject: emailSubject.trim(),
        body: emailBody.trim(),
      });
      if (res?.response) replaceLeadInState(res.response);
      await refreshDashboardAndLogs();
      toast(res?.message || "Email sent");
      setTab("activity");
    } catch (err) {
      toast(err.message || "Failed to send email");
    } finally {
      setBusy(false);
    }
  };

  const handleSendWa = async () => {
    if (!waBody.trim()) {
      toast("Add a WhatsApp message first.");
      return;
    }
    setBusy(true);
    try {
      const res = await leadsApi.sendWhatsApp(targetId, {
        message: waBody.trim(),
      });
      if (res?.response) replaceLeadInState(res.response);
      await refreshDashboardAndLogs();
      toast(res?.message || "WhatsApp sent");
      setTab("activity");
    } catch (err) {
      toast(err.message || "Failed to send WhatsApp");
    } finally {
      setBusy(false);
    }
  };

  const handleExotelCall = async () => {
    if (!canModifyLead) return;
    setBusy(true);
    try {
      const res = await leadsApi.callViaExotel(targetId, {});
      if (res?.response) replaceLeadInState(res.response);
      await refreshDashboardAndLogs();
      toast(res?.message || "Exotel call initiated");
    } catch (err) {
      toast(err.message || "Failed to start Exotel call");
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    ["overview", "Overview"],
    ["comments", `Comments (${(lead.comments || []).length})`],
    ...(canModifyLead
      ? [
          ["email", "Send email"],
          ["whatsapp", "WhatsApp"],
        ]
      : []),
    ["activity", "Activity"],
  ];

  const comments = [...(lead.comments || [])].reverse();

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
          {tabs.map(([key, label]) => (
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
                <dt>Owner</dt>
                <dd>{lead.owner || "—"}</dd>
                <dt>Message</dt>
                <dd>{lead.message || "—"}</dd>
              </dl>

              {canModifyLead ? (
                <>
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
                        {ownerOptions.map((name) => (
                          <option key={name}>{name}</option>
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
                    Enquiry message
                    <textarea
                      className="in"
                      style={{ minHeight: 70 }}
                      value={message}
                      placeholder="Patient requirements or enquiry message..."
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </label>

                  <label className="f">
                    Add activity note
                    <textarea
                      className="in"
                      value={note}
                      placeholder="e.g. Called, family wants night shift from Monday."
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </label>

                  <div className="row">
                    <button
                      type="button"
                      className="btn p"
                      disabled={busy}
                      onClick={handleSaveOverview}
                    >
                      {busy ? "Saving…" : "Save changes"}
                    </button>
                    <button type="button" className="btn" onClick={() => setTab("email")}>
                      Send email
                    </button>
                    <button type="button" className="btn" onClick={() => setTab("whatsapp")}>
                      Send WhatsApp
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={busy || !lead.phone}
                      onClick={handleExotelCall}
                    >
                      Call via Exotel
                    </button>
                    <span className="sp" style={{ flex: 1 }} />
                    {canDeleteLead ? (
                      <button
                        type="button"
                        className="btn s danger"
                        disabled={busy}
                        onClick={() => setConfirmDelete(true)}
                      >
                        Delete lead
                      </button>
                    ) : null}
                  </div>

                  {confirmDelete && canDeleteLead ? (
                    <div className="note">
                      Delete {lead.name} permanently? This cannot be undone.
                      <div className="row" style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn s danger"
                          disabled={busy}
                          onClick={handleDelete}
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
              ) : (
                <div className="note">
                  Your role has read-only access to lead details. Switch to the{" "}
                  <button
                    type="button"
                    className="btn xs"
                    onClick={() => setTab("comments")}
                  >
                    Comments
                  </button>{" "}
                  tab to add or update your lead comments.
                </div>
              )}
            </>
          ) : null}

          {tab === "comments" ? (
            <>
              {canCommentLead ? (
                <form onSubmit={handleAddComment} className="col" style={{ marginBottom: 16 }}>
                  <label className="f">
                    Add lead comment
                    <textarea
                      className="in"
                      style={{ minHeight: 82 }}
                      placeholder="e.g. Spoke with daughter; patient prefers female nurse from Monday."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      required
                      disabled={busy}
                    />
                  </label>
                  <div className="row">
                    <button type="submit" className="btn p" disabled={busy || !commentText.trim()}>
                      {busy ? "Saving…" : "Post comment"}
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="col" style={{ gap: 10 }}>
                {comments.length ? (
                  comments.map((c) => {
                    const cid = c._id || c.id;
                    const canEditThis =
                      canCommentLead &&
                      (user?.role !== "employee" || c.authorId === user?.id);
                    const isEditingThis = editingCommentId === cid;

                    return (
                      <div
                        key={cid}
                        className="card card-b"
                        style={{ background: "var(--surface-2)", gap: 8 }}
                      >
                        <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                          <div>
                            <strong>{c.authorName}</strong>{" "}
                            <span className="tag">{c.authorRole?.replace("_", " ")}</span>
                          </div>
                          <span className="small muted num">
                            {fmtT(c.createdAt)}
                            {c.isEdited ? " (edited)" : ""}
                          </span>
                        </div>

                        {isEditingThis ? (
                          <div className="col" style={{ gap: 8 }}>
                            <textarea
                              className="in"
                              value={editingCommentText}
                              onChange={(e) => setEditingCommentText(e.target.value)}
                              disabled={busy}
                            />
                            <div className="row">
                              <button
                                type="button"
                                className="btn s p"
                                disabled={busy}
                                onClick={() => handleSaveCommentEdit(cid)}
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                className="btn s"
                                onClick={() => {
                                  setEditingCommentId(null);
                                  setEditingCommentText("");
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5 }}>{c.text}</div>
                            <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                              {canEditThis ? (
                                <button
                                  type="button"
                                  className="btn xs"
                                  onClick={() => {
                                    setEditingCommentId(cid);
                                    setEditingCommentText(c.text);
                                  }}
                                >
                                  Edit comment
                                </button>
                              ) : null}
                              {canDeleteLead ? (
                                <button
                                  type="button"
                                  className="btn xs danger"
                                  disabled={busy}
                                  onClick={() => handleDeleteComment(cid)}
                                >
                                  Delete
                                </button>
                              ) : null}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="small muted">No comments added for this lead yet.</div>
                )}
              </div>
            </>
          ) : null}

          {tab === "email" && canModifyLead ? (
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
                <button
                  type="button"
                  className="btn p"
                  disabled={busy}
                  onClick={handleSendEmail}
                >
                  {busy ? "Sending…" : "Send email"}
                </button>
                <span className="small muted">
                  From {state.settings.inbox} · logged to Activity
                </span>
              </div>
            </>
          ) : null}

          {tab === "whatsapp" && canModifyLead ? (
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
                <button
                  type="button"
                  className="btn p"
                  disabled={busy}
                  onClick={handleSendWa}
                >
                  {busy ? "Sending…" : "Send WhatsApp"}
                </button>
                <span className="small muted">
                  Outside the 24-hour window only approved templates can be sent.
                </span>
              </div>
            </>
          ) : null}

          {tab === "activity" ? (
            <div className={styles.timeline}>
              {(lead.calls || []).length > 0 ? (
                <div className="note" style={{ marginBottom: 12 }}>
                  <b>Exotel Call History ({lead.calls.length})</b>
                  <div className="col" style={{ gap: 6, marginTop: 8 }}>
                    {[...lead.calls].reverse().map((c, idx) => (
                      <div key={`${c.callSid || idx}`} className="small">
                        <b>{c.direction}</b> · {c.status}
                        {c.duration > 0 ? ` · ${c.duration}s` : ""} ·{" "}
                        <span className="muted num">{fmtT(c.startedAt)}</span>
                        {c.recordingUrl ? (
                          <>
                            {" · "}
                            <a
                              href={c.recordingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: "var(--teal)", textDecoration: "underline" }}
                            >
                              Recording
                            </a>
                          </>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              {[...(lead.activity || [])].reverse().map((a, idx) => (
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
