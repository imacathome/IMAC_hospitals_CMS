"use client";

import { useMemo, useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { leadsApi } from "@/lib/apiClient";
import { SOURCES, STAFF, STATUSES } from "@/lib/cmsData";
import { fillTemplate, fmtT } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./LeadsView.module.css";

export default function LeadsView({ onSelectLead }) {
  const {
    state,
    updateState,
    createLead,
    refreshDashboardAndLogs,
    toast,
    can,
    isCommentOnlyEmployee,
  } = useCms();
  const canCreateLead = can("leads", "write");
  const canModifyLead = can("leads", "modify");
  const canExportLead = can("leads", "read") && !isCommentOnlyEmployee;
  const [filters, setFilters] = useState({
    q: "",
    status: "",
    service: "",
    area: "",
    source: "",
    range: "all",
    nri: false,
  });
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [newLead, setNewLead] = useState({
    name: "",
    phone: "",
    email: "",
    source: SOURCES[0],
    service: state.services[0]?.title || "Nursing care at home",
    area: state.areas[0]?.name || "Western Mumbai",
    message: "",
    nri: false,
  });

  const [bulkTplId, setBulkTplId] = useState(state.templates[0]?.id || "");
  const [bulkSubject, setBulkSubject] = useState(state.templates[0]?.subject || "");
  const [bulkBody, setBulkBody] = useState(state.templates[0]?.body || "");

  const sourceOptions = useMemo(() => {
    const seen = new Set(SOURCES);
    for (const l of state.leads) {
      if (l.source) seen.add(l.source);
    }
    return Array.from(seen);
  }, [state.leads]);

  const filteredLeads = useMemo(() => {
    const now = Date.now();
    const day = 86400000;
    const lim = { today: 1, 7: 7, 30: 30, 90: 90 }[filters.range];
    const q = filters.q.trim().toLowerCase();

    return state.leads
      .filter(
        (l) =>
          (!filters.status || l.status === filters.status) &&
          (!filters.service || l.service === filters.service) &&
          (!filters.area || l.area === filters.area) &&
          (!filters.source || l.source === filters.source) &&
          (!filters.nri || l.nri) &&
          (!lim || now - new Date(l.created).getTime() < lim * day) &&
          (!q ||
            [l.name, l.phone, l.email, l.ref, l.message]
              .join(" ")
              .toLowerCase()
              .includes(q))
      )
      .sort((a, b) => new Date(b.created) - new Date(a.created));
  }, [state.leads, filters]);

  const toggleSelect = (id, checked) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleSelectAll = (checked) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredLeads.forEach((l) => (checked ? next.add(l.id) : next.delete(l.id)));
      return next;
    });
  };

  const exportLeads = async (kind) => {
    const count = selectedIds.size ? selectedIds.size : filteredLeads.length;
    if (!count) {
      toast("Nothing to export. Adjust filters first.");
      return;
    }
    try {
      await leadsApi.exportFile(
        kind,
        filters,
        selectedIds.size ? [...selectedIds] : []
      );
      toast(`Exported ${count} leads as ${kind.toUpperCase()}`);
    } catch (err) {
      toast(err.message || "Export failed");
    }
  };

  const handleBulkStatus = async (nextStatus) => {
    if (!nextStatus || !selectedIds.size) return;
    setBusy(true);
    try {
      const ids = [...selectedIds];
      await leadsApi.bulkStatus(ids, nextStatus);
      const res = await leadsApi.list();
      updateState((prev) => ({
        ...prev,
        leads: (res?.response || []).map((l) => ({ ...l, id: l.id || l._id })),
      }));
      await refreshDashboardAndLogs();
      toast(`${ids.length} leads marked ${nextStatus}`);
    } catch (err) {
      toast(err.message || "Failed to update status");
    } finally {
      setBusy(false);
    }
  };

  const handleBulkOwner = async (nextOwner) => {
    if (!nextOwner || !selectedIds.size) return;
    setBusy(true);
    try {
      const ids = [...selectedIds];
      await leadsApi.bulkAssign(ids, nextOwner);
      updateState((prev) => ({
        ...prev,
        leads: prev.leads.map((l) =>
          selectedIds.has(l.id) ? { ...l, owner: nextOwner } : l
        ),
      }));
      await refreshDashboardAndLogs();
      toast(`${ids.length} leads assigned to ${nextOwner}`);
    } catch (err) {
      toast(err.message || "Failed to assign leads");
    } finally {
      setBusy(false);
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await createLead(newLead);
      setAddOpen(false);
      setNewLead({
        name: "",
        phone: "",
        email: "",
        source: SOURCES[0],
        service: state.services[0]?.title || "Nursing care at home",
        area: state.areas[0]?.name || "Western Mumbai",
        message: "",
        nri: false,
      });
      toast(`${created?.ref || "Lead"} added · automations ran`);
    } catch (err) {
      toast(err.message || "Failed to create lead");
    } finally {
      setBusy(false);
    }
  };

  const openBulkComposer = () => {
    const firstTpl = state.templates[0];
    setBulkTplId(firstTpl?.id || "");
    setBulkSubject(firstTpl?.subject || "");
    setBulkBody(firstTpl?.body || "");
    setBulkOpen(true);
  };

  const handleBulkEmailSend = async () => {
    if (!bulkSubject.trim() || !bulkBody.trim()) {
      toast("Add a subject and message first.");
      return;
    }
    setBusy(true);
    try {
      const ids = [...selectedIds];
      await leadsApi.bulkEmail(ids, bulkSubject, bulkBody);
      const res = await leadsApi.list();
      updateState((prev) => ({
        ...prev,
        leads: (res?.response || []).map((l) => ({ ...l, id: l.id || l._id })),
      }));
      await refreshDashboardAndLogs();
      setSelectedIds(new Set());
      setBulkOpen(false);
      toast(`${ids.length} emails processed`);
    } catch (err) {
      toast(err.message || "Failed to send bulk email");
    } finally {
      setBusy(false);
    }
  };

  const bulkList = state.leads.filter((l) => selectedIds.has(l.id));
  const allChecked =
    filteredLeads.length > 0 && filteredLeads.every((l) => selectedIds.has(l.id));

  return (
    <>
      <div className="card">
        <div className="card-h">
          <h2>All leads</h2>
          <span className="small muted num">
            {filteredLeads.length} of {state.leads.length}
          </span>
          <span className="sp" />
          {canCreateLead ? (
            <button type="button" className="btn s" onClick={() => setAddOpen(true)}>
              <Icon name="plus" size={14} /> Add lead
            </button>
          ) : null}
          {canExportLead ? (
            <>
              <button type="button" className="btn s" onClick={() => exportLeads("csv")}>
                <Icon name="dl" size={14} /> CSV
              </button>
              <button type="button" className="btn s p" onClick={() => exportLeads("xlsx")}>
                <Icon name="dl" size={14} /> Excel
              </button>
            </>
          ) : null}
        </div>

        <div className="chips">
          {[["", "All"], ...STATUSES.map((s) => [s, s])].map(([val, label]) => (
            <button
              key={label}
              type="button"
              className={`chip ${filters.status === val ? "on" : ""}`}
              onClick={() => setFilters((f) => ({ ...f, status: val }))}
            >
              {label}{" "}
              <span className="num">
                {val
                  ? state.leads.filter((l) => l.status === val).length
                  : state.leads.length}
              </span>
            </button>
          ))}
        </div>

        <div className={styles.filters}>
          <input
            className="in"
            placeholder="Search name, phone, email, ref…"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            aria-label="Search leads"
          />
          <select
            className="in"
            value={filters.service}
            onChange={(e) => setFilters((f) => ({ ...f, service: e.target.value }))}
            aria-label="Filter by service"
          >
            <option value="">All services</option>
            {state.services.map((s) => (
              <option key={s.id}>{s.title}</option>
            ))}
          </select>
          <select
            className="in"
            value={filters.area}
            onChange={(e) => setFilters((f) => ({ ...f, area: e.target.value }))}
            aria-label="Filter by area"
          >
            <option value="">All areas</option>
            {state.areas.map((a) => (
              <option key={a.id}>{a.name}</option>
            ))}
          </select>
          <select
            className="in"
            value={filters.source}
            onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value }))}
            aria-label="Filter by source"
          >
            <option value="">All sources</option>
            {sourceOptions.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            className="in"
            value={filters.range}
            onChange={(e) => setFilters((f) => ({ ...f, range: e.target.value }))}
            aria-label="Filter by date range"
          >
            <option value="all">Any time</option>
            <option value="today">Today</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
          <label className="row small" style={{ gap: 6 }}>
            <input
              type="checkbox"
              checked={filters.nri}
              onChange={(e) => setFilters((f) => ({ ...f, nri: e.target.checked }))}
            />
            NRI families only
          </label>
        </div>

        {canModifyLead && selectedIds.size > 0 ? (
          <div className={`row ${styles.bulkBar}`}>
            <span className="small">
              <b className="num">{selectedIds.size}</b> selected
            </span>
            <select
              className={`in ${styles.autoSelect}`}
              value=""
              disabled={busy}
              onChange={(e) => handleBulkStatus(e.target.value)}
            >
              <option value="">Change status…</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select
              className={`in ${styles.autoSelect}`}
              value=""
              disabled={busy}
              onChange={(e) => handleBulkOwner(e.target.value)}
            >
              <option value="">Assign to…</option>
              {STAFF.map((s) => (
                <option key={s.name}>{s.name}</option>
              ))}
            </select>
            <button
              type="button"
              className="btn s"
              disabled={busy}
              onClick={openBulkComposer}
            >
              Email selected
            </button>
            <button
              type="button"
              className="btn s ghost"
              onClick={() => setSelectedIds(new Set())}
            >
              Clear
            </button>
          </div>
        ) : null}

        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>
                {canModifyLead ? (
                  <th>
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      aria-label="Select all"
                    />
                  </th>
                ) : null}
                <th>Ref</th>
                <th>Lead</th>
                <th>Service</th>
                <th>Area</th>
                <th>Message</th>
                <th>Source</th>
                <th>Status</th>
                <th>Owner</th>
                <th>Received</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeads.length ? (
                filteredLeads.map((l) => (
                  <tr
                    key={l.id}
                    className="click"
                    onClick={(e) => {
                      if (e.target.closest("input,select,button")) return;
                      onSelectLead(l.id);
                    }}
                  >
                    {canModifyLead ? (
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(l.id)}
                          onChange={(e) => toggleSelect(l.id, e.target.checked)}
                          aria-label={`Select ${l.name}`}
                        />
                      </td>
                    ) : null}
                    <td className="small num muted">{l.ref}</td>
                    <td>
                      <div className="nm">
                        {l.name} {l.nri ? <span className="tag teal">NRI</span> : null}
                      </div>
                      <div className="small muted num">{l.phone}</div>
                    </td>
                    <td>{l.service}</td>
                    <td>{l.area}</td>
                    <td
                      className="small muted"
                      title={l.message || ""}
                      style={{ maxWidth: 220, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                    >
                      {l.message || "—"}
                    </td>
                    <td className="small">{l.source}</td>
                    <td>
                      <span className={`pill st-${l.status}`}>{l.status}</span>
                    </td>
                    <td className="small">{l.owner}</td>
                    <td className="small num">{fmtT(l.created)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={canModifyLead ? 10 : 9} className="empty">
                    No leads match these filters. Clear a filter to see more.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {addOpen ? (
        <>
          <div className="scrim" onClick={() => setAddOpen(false)} />
          <aside className="drawer" role="dialog" aria-modal="true">
            <div className="dh">
              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: 17, fontWeight: 600 }}>Add lead</h2>
                <div className="small muted">
                  For phone calls and walk-ins. Automations run the same as website leads.
                </div>
              </div>
              <button
                type="button"
                className="btn ghost"
                aria-label="Close"
                onClick={() => setAddOpen(false)}
              >
                <Icon name="x" size={18} />
              </button>
            </div>
            <form className="db" onSubmit={handleAddSubmit}>
              <div className="grid2">
                <label className="f">
                  Name
                  <input
                    className="in"
                    required
                    value={newLead.name}
                    onChange={(e) => setNewLead((d) => ({ ...d, name: e.target.value }))}
                  />
                </label>
                <label className="f">
                  Phone
                  <input
                    className="in"
                    required
                    inputMode="tel"
                    value={newLead.phone}
                    onChange={(e) => setNewLead((d) => ({ ...d, phone: e.target.value }))}
                  />
                </label>
                <label className="f">
                  Email
                  <input
                    className="in"
                    type="email"
                    value={newLead.email}
                    onChange={(e) => setNewLead((d) => ({ ...d, email: e.target.value }))}
                  />
                </label>
                <label className="f">
                  Source
                  <select
                    className="in"
                    value={newLead.source}
                    onChange={(e) => setNewLead((d) => ({ ...d, source: e.target.value }))}
                  >
                    {SOURCES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="f">
                  Service
                  <select
                    className="in"
                    value={newLead.service}
                    onChange={(e) => setNewLead((d) => ({ ...d, service: e.target.value }))}
                  >
                    {state.services.map((s) => (
                      <option key={s.id}>{s.title}</option>
                    ))}
                  </select>
                </label>
                <label className="f">
                  Area
                  <select
                    className="in"
                    value={newLead.area}
                    onChange={(e) => setNewLead((d) => ({ ...d, area: e.target.value }))}
                  >
                    {state.areas.map((a) => (
                      <option key={a.id}>{a.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="f">
                Message
                <textarea
                  className="in"
                  placeholder="Patient care needs, preferred timing, or enquiry details..."
                  value={newLead.message}
                  onChange={(e) => setNewLead((d) => ({ ...d, message: e.target.value }))}
                />
              </label>
              <label className="row small">
                <input
                  type="checkbox"
                  checked={newLead.nri}
                  onChange={(e) => setNewLead((d) => ({ ...d, nri: e.target.checked }))}
                />
                Family is based outside India (NRI)
              </label>
              <div className="row">
                <button type="submit" className="btn p" disabled={busy}>
                  {busy ? "Saving…" : "Save lead"}
                </button>
              </div>
            </form>
          </aside>
        </>
      ) : null}

      {bulkOpen && bulkList.length ? (
        <>
          <div className="scrim" onClick={() => setBulkOpen(false)} />
          <aside className="drawer" role="dialog" aria-modal="true">
            <div className="dh">
              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: 17, fontWeight: 600 }}>
                  Email {bulkList.length} leads
                </h2>
                <div className="small muted">
                  Each person gets their own personalised copy with their details filled in.
                </div>
              </div>
              <button
                type="button"
                className="btn ghost"
                aria-label="Close"
                onClick={() => setBulkOpen(false)}
              >
                <Icon name="x" size={18} />
              </button>
            </div>
            <div className="db">
              <label className="f">
                Template
                <select
                  className="in"
                  value={bulkTplId}
                  onChange={(e) => {
                    const tpl = state.templates.find((x) => x.id === e.target.value);
                    setBulkTplId(e.target.value);
                    if (tpl) {
                      setBulkSubject(tpl.subject);
                      setBulkBody(tpl.body);
                    }
                  }}
                >
                  {state.templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="f">
                Subject
                <input
                  className="in"
                  value={bulkSubject}
                  onChange={(e) => setBulkSubject(e.target.value)}
                />
              </label>
              <label className="f">
                Message
                <textarea
                  className="in"
                  style={{ minHeight: 190 }}
                  value={bulkBody}
                  onChange={(e) => setBulkBody(e.target.value)}
                />
              </label>
              <div className="small muted">Preview for {bulkList[0].name}:</div>
              <div className="msg-prev">
                {fillTemplate(`${bulkSubject}\n\n${bulkBody}`, bulkList[0])}
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn p"
                  disabled={busy}
                  onClick={handleBulkEmailSend}
                >
                  {busy ? "Sending…" : `Send to ${bulkList.length}`}
                </button>
              </div>
            </div>
          </aside>
        </>
      ) : null}
    </>
  );
}
