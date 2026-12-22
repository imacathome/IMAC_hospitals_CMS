"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { cmsApi } from "@/lib/apiClient";
import { fillTemplate } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./TemplatesView.module.css";

export default function TemplatesView() {
  const { state, updateState, toast, can } = useCms();
  const canWrite = can("templates", "write");
  const canModify = can("templates", "modify");
  const canDelete = can("templates", "delete");
  const [busy, setBusy] = useState(false);

  const sampleLead = state.leads[0] || {
    name: "Anjali Deshmukh",
    phone: "+91 98200 00000",
    email: "anjali@example.com",
    service: "Nursing care at home",
    area: "Western Mumbai",
    ref: "IMC-1109",
    source: "Website form",
    message: "",
    owner: "Priya S.",
  };

  const updateTpl = (id, patch) => {
    updateState((prev) => ({
      ...prev,
      templates: prev.templates.map((t) =>
        t.id === id || t._id === id ? { ...t, ...patch } : t
      ),
    }));
  };

  const addTemplate = async () => {
    setBusy(true);
    try {
      const res = await cmsApi.createTemplate({
        name: "New template",
        subject: "Follow-up from IMAC AT HOME",
        body: "Hi {{first_name}},\n\n",
      });
      const created = { ...res.response, id: res.response.id || res.response._id };
      updateState((prev) => ({ ...prev, templates: [...prev.templates, created] }));
      toast("Added new template");
    } catch (err) {
      toast(err.message || "Failed to add template");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAll = async () => {
    setBusy(true);
    try {
      await Promise.all(
        state.templates.map((t) =>
          cmsApi.updateTemplate(t._id || t.id, {
            name: t.name,
            subject: t.subject,
            body: t.body,
          })
        )
      );
      toast("Templates saved");
    } catch (err) {
      toast(err.message || "Failed to save templates");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    setBusy(true);
    try {
      await cmsApi.deleteTemplate(id);
      updateState((prev) => ({
        ...prev,
        templates: prev.templates.filter((x) => x.id !== id && x._id !== id),
      }));
      toast("Template deleted");
    } catch (err) {
      toast(err.message || "Failed to delete template");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="card-h">
        <h2>Email templates</h2>
        <span className="small muted">
          Used from a lead&apos;s &quot;Send email&quot; tab and bulk email
        </span>
        <span className="sp" />
        {canWrite ? (
          <button
            type="button"
            className="btn p s"
            disabled={busy}
            onClick={addTemplate}
          >
            <Icon name="plus" size={14} /> New template
          </button>
        ) : null}
      </div>

      <div className={`card-b ${styles.templateList}`}>
        {state.templates.map((t) => {
          const tid = t._id || t.id;
          return (
            <div key={tid} className={`card card-b ${styles.templateCard}`}>
              <div className="grid2">
                <label className="f">
                  Template name
                  <input
                    className="in"
                    value={t.name}
                    onChange={(e) => updateTpl(tid, { name: e.target.value })}
                  />
                </label>
                <label className="f">
                  Subject
                  <input
                    className="in"
                    value={t.subject}
                    onChange={(e) => updateTpl(tid, { subject: e.target.value })}
                  />
                </label>
              </div>

              <label className="f">
                Body
                <textarea
                  className={`in ${styles.bodyTextarea}`}
                  value={t.body}
                  onChange={(e) => updateTpl(tid, { body: e.target.value })}
                />
              </label>

              <details>
                <summary className={`small ${styles.previewSummary}`}>
                  Live preview for {sampleLead.name}
                </summary>
                <div className="msg-prev" style={{ marginTop: 8 }}>
                  {fillTemplate(`${t.subject}\n\n${t.body}`, sampleLead)}
                </div>
              </details>

              {canDelete ? (
                <div className="row" style={{ justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="btn s danger"
                    disabled={busy}
                    onClick={() => handleDelete(tid)}
                  >
                    Delete
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {canModify ? (
        <div className={`card-b ${styles.footerBar}`}>
          <button
            type="button"
            className="btn p"
            disabled={busy}
            onClick={handleSaveAll}
          >
            {busy ? "Saving…" : "Save templates"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
