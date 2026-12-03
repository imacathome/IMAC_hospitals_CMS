"use client";

import { useCms } from "@/lib/cmsContext";
import { fillTemplate, uid } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./TemplatesView.module.css";

export default function TemplatesView() {
  const { state, updateState, toast } = useCms();
  const sampleLead = state.leads[0] || {
    name: "Anjali Deshmukh",
    phone: "+91 98200 00000",
    email: "anjali@example.com",
    service: "Nursing care at home",
    area: "Thane",
    ref: "IMC-1109",
    source: "Website form",
    message: "",
    owner: "Priya S.",
  };

  const updateTpl = (id, patch) => {
    updateState((prev) => ({
      ...prev,
      templates: prev.templates.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  };

  const addTemplate = () => {
    const item = {
      id: uid(),
      name: "New template",
      subject: "Follow-up from IMAC At Home",
      body: "Hi {{first_name}},\n\n",
    };
    updateState((prev) => ({ ...prev, templates: [...prev.templates, item] }));
    toast("Added new template");
  };

  return (
    <div className="card">
      <div className="card-h">
        <h2>Email templates</h2>
        <span className="small muted">
          Used from a lead&apos;s &quot;Send email&quot; tab and bulk email
        </span>
        <span className="sp" />
        <button type="button" className="btn p s" onClick={addTemplate}>
          <Icon name="plus" size={14} /> New template
        </button>
      </div>

      <div className={`card-b ${styles.templateList}`}>
        {state.templates.map((t) => (
          <div key={t.id} className={`card card-b ${styles.templateCard}`}>
            <div className="grid2">
              <label className="f">
                Template name
                <input
                  className="in"
                  value={t.name}
                  onChange={(e) => updateTpl(t.id, { name: e.target.value })}
                />
              </label>
              <label className="f">
                Subject
                <input
                  className="in"
                  value={t.subject}
                  onChange={(e) => updateTpl(t.id, { subject: e.target.value })}
                />
              </label>
            </div>

            <label className="f">
              Body
              <textarea
                className={`in ${styles.bodyTextarea}`}
                value={t.body}
                onChange={(e) => updateTpl(t.id, { body: e.target.value })}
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

            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn s danger"
                onClick={() => {
                  updateState((prev) => ({
                    ...prev,
                    templates: prev.templates.filter((x) => x.id !== t.id),
                  }));
                  toast("Template deleted");
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className={`card-b ${styles.footerBar}`}>
        <button
          type="button"
          className="btn p"
          onClick={() => toast("Templates saved")}
        >
          Save templates
        </button>
      </div>
    </div>
  );
}
