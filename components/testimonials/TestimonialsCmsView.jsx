"use client";

import { useEffect, useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { cmsApi } from "@/lib/apiClient";
import { Icon } from "@/components/ui/Icons";

const DEFAULT_AREAS = [
  "Western Mumbai",
  "Central Mumbai",
  "Navi Mumbai",
];

const SERVICE_OPTIONS = [
  "Nursing at home",
  "Caretaker at home",
  "Medical Equipments",
  "ICU setup at home",
  "Physiotherapy",
];

const EMPTY_FORM = {
  name: "",
  area: "Western Mumbai",
  service: "Nursing at home",
  status: "Published",
  nri: false,
  quote: "",
};

const DEFAULT_SECTION_META = {
  eyebrow: "Patient stories",
  heading: "Happy Customers",
  subheading:
    "Don’t simply take our word for it — hear what families say about their experience with IMAC AT HOME.",
  visible: true,
};

export default function TestimonialsCmsView() {
  const { state, updateState, refreshDashboardAndLogs, toast, can } = useCms();
  const canWrite = can("testimonials", "write");
  const canModify = can("testimonials", "modify");
  const canDelete = can("testimonials", "delete");
  const [filterStatus, setFilterStatus] = useState("All");
  const [editing, setEditing] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);

  const areaOptions = state.areas?.length
    ? state.areas.map((a) => a.name).filter(Boolean)
    : DEFAULT_AREAS;

  const homePage = (state.pages || []).find((p) => p.slug === "/");
  const existingSec = homePage?.sections?.find((s) => s.id === "sec-testimonials");

  const [sectionMeta, setSectionMeta] = useState(DEFAULT_SECTION_META);

  useEffect(() => {
    if (existingSec) {
      setSectionMeta({
        eyebrow: existingSec.eyebrow || DEFAULT_SECTION_META.eyebrow,
        heading: existingSec.heading || DEFAULT_SECTION_META.heading,
        subheading: existingSec.subheading || DEFAULT_SECTION_META.subheading,
        visible: existingSec.visible !== false,
      });
    }
  }, [existingSec]);

  const testimonials = state.testimonials || [];
  const filtered =
    filterStatus === "All"
      ? testimonials
      : testimonials.filter((t) => t.status === filterStatus);

  const openNew = () => {
    setEditing({
      ...EMPTY_FORM,
      area: areaOptions[0] || "Western Mumbai",
    });
    setIsNew(true);
  };

  const openEdit = (item) => {
    setEditing({
      id: item._id || item.id,
      name: item.name || "",
      area: item.area || areaOptions[0] || "Western Mumbai",
      service: item.service || "Nursing at home",
      status: item.status || "Published",
      nri: Boolean(item.nri),
      quote: item.quote || "",
    });
    setIsNew(false);
  };

  const handleSaveSectionMeta = async (e) => {
    e.preventDefault();
    if (!homePage) {
      toast("Home Page record not found in backend");
      return;
    }

    setBusy(true);
    try {
      const nextSections = [...(homePage.sections || [])];
      const idx = nextSections.findIndex((s) => s.id === "sec-testimonials");
      const updatedBlock = {
        ...(idx >= 0 ? nextSections[idx] : { id: "sec-testimonials", type: "testimonials", name: "Happy Customers" }),
        eyebrow: sectionMeta.eyebrow.trim() || DEFAULT_SECTION_META.eyebrow,
        heading: sectionMeta.heading.trim() || DEFAULT_SECTION_META.heading,
        subheading: sectionMeta.subheading.trim(),
        visible: Boolean(sectionMeta.visible),
      };

      if (idx >= 0) nextSections[idx] = updatedBlock;
      else nextSections.push(updatedBlock);

      const res = await cmsApi.updatePage(homePage._id || homePage.id, {
        sections: nextSections,
      });

      const updatedPage = {
        ...res.response,
        id: res.response.id || res.response._id,
      };
      updateState((prev) => ({
        ...prev,
        pages: (prev.pages || []).map((p) =>
          (p._id || p.id) === updatedPage.id ? updatedPage : p
        ),
      }));
      toast("Happy Customers section settings saved");
      await refreshDashboardAndLogs();
    } catch (err) {
      toast(err.message || "Failed to save section settings");
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing?.name?.trim() || !editing?.quote?.trim()) {
      toast("Customer name and quote are required");
      return;
    }

    setBusy(true);
    try {
      const payload = {
        name: editing.name.trim(),
        area: editing.area.trim() || areaOptions[0] || "Western Mumbai",
        service: editing.service.trim(),
        status: editing.status || "Published",
        nri: Boolean(editing.nri),
        quote: editing.quote.trim(),
      };

      if (isNew) {
        const res = await cmsApi.createTestimonial(payload);
        const created = {
          ...res.response,
          id: res.response.id || res.response._id,
        };
        updateState((prev) => ({
          ...prev,
          testimonials: [created, ...(prev.testimonials || [])],
        }));
        toast("Testimonial uploaded to backend");
      } else {
        const res = await cmsApi.updateTestimonial(editing.id, payload);
        const updated = {
          ...res.response,
          id: res.response.id || res.response._id,
        };
        updateState((prev) => ({
          ...prev,
          testimonials: (prev.testimonials || []).map((t) =>
            (t._id || t.id) === editing.id ? updated : t
          ),
        }));
        toast("Testimonial updated");
      }

      setEditing(null);
      setIsNew(false);
      await refreshDashboardAndLogs();
    } catch (err) {
      toast(err.message || "Failed to save testimonial");
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (item) => {
    const id = item._id || item.id;
    const nextStatus = item.status === "Published" ? "Draft" : "Published";
    setBusy(true);
    try {
      const res = await cmsApi.updateTestimonial(id, { status: nextStatus });
      const updated = {
        ...res.response,
        id: res.response.id || res.response._id,
      };
      updateState((prev) => ({
        ...prev,
        testimonials: (prev.testimonials || []).map((t) =>
          (t._id || t.id) === id ? updated : t
        ),
      }));
      toast(`Testimonial marked as ${nextStatus}`);
      await refreshDashboardAndLogs();
    } catch (err) {
      toast(err.message || "Failed to update status");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    setBusy(true);
    try {
      await cmsApi.deleteTestimonial(id);
      updateState((prev) => ({
        ...prev,
        testimonials: (prev.testimonials || []).filter(
          (t) => (t._id || t.id) !== id
        ),
      }));
      if (editing?.id === id) {
        setEditing(null);
      }
      toast("Testimonial deleted");
      await refreshDashboardAndLogs();
    } catch (err) {
      toast(err.message || "Failed to delete testimonial");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {homePage ? (
        <form className="card" onSubmit={handleSaveSectionMeta}>
          <div className="card-h">
            <div>
              <strong>Homepage Section — Happy Customers</strong>
              <div className="small muted">
                Controls visibility and heading stored in the backend Home Page document.
              </div>
            </div>
            <span className="sp" />
            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={sectionMeta.visible}
                onChange={(e) =>
                  setSectionMeta((prev) => ({ ...prev, visible: e.target.checked }))
                }
              />
              Show on homepage
            </label>
          </div>
          <div className="card-b" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="grid2">
              <label className="f">
                <span>Eyebrow</span>
                <input
                  className="in"
                  value={sectionMeta.eyebrow}
                  onChange={(e) =>
                    setSectionMeta((prev) => ({ ...prev, eyebrow: e.target.value }))
                  }
                />
              </label>
              <label className="f">
                <span>Section title</span>
                <input
                  className="in"
                  value={sectionMeta.heading}
                  onChange={(e) =>
                    setSectionMeta((prev) => ({ ...prev, heading: e.target.value }))
                  }
                />
              </label>
            </div>
            <label className="f">
              <span>Subtitle</span>
              <input
                className="in"
                value={sectionMeta.subheading}
                onChange={(e) =>
                  setSectionMeta((prev) => ({ ...prev, subheading: e.target.value }))
                }
              />
            </label>
            {canModify ? (
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button type="submit" className="btn s" disabled={busy}>
                  Save section settings
                </button>
              </div>
            ) : null}
          </div>
        </form>
      ) : null}

      <div className="card">
        <div className="card-h">
          <div>
            <strong>Customer Testimonials</strong>
            <div className="small muted">
              Upload and manage family reviews shown in the Happy Customers section.
            </div>
          </div>
          <span className="sp" />
          <div className="row" style={{ gap: 6 }}>
            {["All", "Published", "Draft"].map((st) => (
              <button
                key={st}
                type="button"
                className={`chip ${filterStatus === st ? "on" : ""}`}
                onClick={() => setFilterStatus(st)}
              >
                {st}
              </button>
            ))}
          </div>
          {canWrite ? (
            <button type="button" className="btn p s" onClick={openNew}>
              <Icon name="plus" size={14} />
              Add testimonial
            </button>
          ) : null}
        </div>

        {editing ? (
          <form
            className="card-b"
            onSubmit={handleSave}
            style={{
              borderBottom: "1px solid var(--line)",
              background: "var(--surface-2)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>
                {isNew ? "New Customer Testimonial" : "Edit Testimonial"}
              </strong>
              <button
                type="button"
                className="btn s"
                onClick={() => setEditing(null)}
                disabled={busy}
              >
                Cancel
              </button>
            </div>

            <div className="grid2">
              <label className="f">
                <span>Customer name *</span>
                <input
                  className="in"
                  required
                  placeholder="e.g. Meenakshi Joshi"
                  value={editing.name}
                  onChange={(e) =>
                    setEditing((prev) => ({ ...prev, name: e.target.value }))
                  }
                />
              </label>

              <label className="f">
                <span>Status</span>
                <select
                  className="in"
                  value={editing.status}
                  onChange={(e) =>
                    setEditing((prev) => ({ ...prev, status: e.target.value }))
                  }
                >
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                </select>
              </label>

              <label className="f">
                <span>Area / Location</span>
                <select
                  className="in"
                  value={editing.area}
                  onChange={(e) =>
                    setEditing((prev) => ({ ...prev, area: e.target.value }))
                  }
                >
                  {areaOptions.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                  {!areaOptions.includes(editing.area) && editing.area ? (
                    <option value={editing.area}>{editing.area}</option>
                  ) : null}
                </select>
              </label>

              <label className="f">
                <span>Service</span>
                <select
                  className="in"
                  value={editing.service}
                  onChange={(e) =>
                    setEditing((prev) => ({ ...prev, service: e.target.value }))
                  }
                >
                  {SERVICE_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  {!SERVICE_OPTIONS.includes(editing.service) &&
                    editing.service ? (
                    <option value={editing.service}>{editing.service}</option>
                  ) : null}
                </select>
              </label>
            </div>

            <label className="f">
              <span>Customer quote *</span>
              <textarea
                className="in"
                required
                rows={4}
                placeholder="Share what the family experienced with IMAC AT HOME..."
                value={editing.quote}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, quote: e.target.value }))
                }
              />
            </label>

            <div className="row" style={{ justifyContent: "space-between" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(editing.nri)}
                  onChange={(e) =>
                    setEditing((prev) => ({ ...prev, nri: e.target.checked }))
                  }
                />
                NRI family story
              </label>

              <button type="submit" className="btn p" disabled={busy}>
                {busy
                  ? "Saving…"
                  : isNew
                    ? "Upload testimonial"
                    : "Save changes"}
              </button>
            </div>
          </form>
        ) : null}

        <div className="card-b" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.length === 0 ? (
            <div className="small muted" style={{ padding: "18px 0" }}>
              No testimonials found. Click &ldquo;Add testimonial&rdquo; to upload one to the backend.
            </div>
          ) : (
            filtered.map((item) => {
              const id = item._id || item.id;
              return (
                <div
                  key={id}
                  className="card card-b"
                  style={{
                    background: "var(--surface-2)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
                    <div>
                      <strong>{item.name}</strong>{" "}
                      <span className="small muted">
                        · {[item.area, item.service].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    <span className="pill">{item.status || "Published"}</span>
                  </div>

                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>
                    &ldquo;{item.quote}&rdquo;
                  </p>

                  <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
                    {canModify ? (
                      <>
                        <button
                          type="button"
                          className="btn s"
                          disabled={busy}
                          onClick={() => toggleStatus(item)}
                        >
                          {item.status === "Published" ? "Move to Draft" : "Publish"}
                        </button>
                        <button
                          type="button"
                          className="btn s"
                          disabled={busy}
                          onClick={() => openEdit(item)}
                        >
                          Edit
                        </button>
                      </>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        className="btn s danger"
                        disabled={busy}
                        onClick={() => handleDelete(id)}
                      >
                        Delete
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
