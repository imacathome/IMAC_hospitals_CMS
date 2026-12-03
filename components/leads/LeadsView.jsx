"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { useCms } from "@/lib/cmsContext";
import { SOURCES, STAFF, STATUSES } from "@/lib/cmsData";
import { fillTemplate, fmtT } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./LeadsView.module.css";

export default function LeadsView({ onSelectLead }) {
  const { state, updateState, createLead, toast } = useCms();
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

  const [newLead, setNewLead] = useState({
    name: "",
    phone: "",
    email: "",
    source: SOURCES[0],
    service: state.services[0]?.title || "",
    area: state.areas[0]?.name || "",
    message: "",
    nri: false,
  });

  const [bulkTplId, setBulkTplId] = useState(state.templates[0]?.id || "");
  const [bulkSubject, setBulkSubject] = useState(state.templates[0]?.subject || "");
  const [bulkBody, setBulkBody] = useState(state.templates[0]?.body || "");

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

  const exportLeads = (kind) => {
    const list = selectedIds.size
      ? state.leads.filter((l) => selectedIds.has(l.id))
      : filteredLeads;
    if (!list.length) {
      toast("Nothing to export. Adjust filters first.");
      return;
    }
    const rows = list.map((l) => ({
      Ref: l.ref,
      Received: fmtT(l.created),
      Name: l.name,
      Phone: l.phone,
      Email: l.email,
      Service: l.service,
      Area: l.area,
      Source: l.source,
      Status: l.status,
      Owner: l.owner,
      NRI: l.nri ? "Yes" : "No",
      Message: l.message,
    }));
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = `imac-leads-${stamp}.${kind}`;

    if (kind === "csv") {
      const headers = Object.keys(rows[0]);
      const csv =
        "\uFEFF" +
        [headers, ...rows.map((r) => headers.map((k) => r[k]))]
          .map((row) => row.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
          .join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast(`Exported ${list.length} leads as CSV`);
    } else {
      const ws = XLSX.utils.json_to_sheet(rows);
      ws["!cols"] = Object.keys(rows[0]).map((k) => ({
        wch: k === "Message" ? 50 : k === "Email" ? 28 : 16,
      }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Leads");
      XLSX.writeFile(wb, filename);
      toast(`Exported ${list.length} leads as Excel`);
    }
  };

  const handleBulkStatus = (nextStatus) => {
    if (!nextStatus) return;
    const t = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        selectedIds.has(l.id) && l.status !== nextStatus
          ? {
              ...l,
              status: nextStatus,
              activity: [
                ...l.activity,
                { t, k: "st", x: `Status changed to ${nextStatus} (bulk)` },
              ],
            }
          : l
      ),
    }));
    toast(`${selectedIds.size} leads marked ${nextStatus}`);
  };

  const handleBulkOwner = (nextOwner) => {
    if (!nextOwner) return;
    updateState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) =>
        selectedIds.has(l.id) ? { ...l, owner: nextOwner } : l
      ),
    }));
    toast(`${selectedIds.size} leads assigned to ${nextOwner}`);
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    createLead(newLead);
    setAddOpen(false);
    setNewLead({
      name: "",
      phone: "",
      email: "",
      source: SOURCES[0],
      service: state.services[0]?.title || "",
      area: state.areas[0]?.name || "",
      message: "",
      nri: false,
    });
    toast("Lead added · automations logged");
  };

  const openBulkComposer = () => {
    const firstTpl = state.templates[0];
    setBulkTplId(firstTpl?.id || "");
    setBulkSubject(firstTpl?.subject || "");
    setBulkBody(firstTpl?.body || "");
    setBulkOpen(true);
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
          <button type="button" className="btn s" onClick={() => setAddOpen(true)}>
            <Icon name="plus" size={14} /> Add lead
          </button>
          <button type="button" className="btn s" onClick={() => exportLeads("csv")}>
            <Icon name="dl" size={14} /> CSV
          </button>
          <button type="button" className="btn s p" onClick={() => exportLeads("xlsx")}>
            <Icon name="dl" size={14} /> Excel
          </button>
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
            {SOURCES.map((s) => (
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

        {selectedIds.size > 0 ? (
          <div className={`row ${styles.bulkBar}`}>
            <span className="small">
              <b className="num">{selectedIds.size}</b> selected
            </span>
            <select
              className={`in ${styles.autoSelect}`}
              value=""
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
              onChange={(e) => handleBulkOwner(e.target.value)}
            >
              <option value="">Assign to…</option>
              {STAFF.map((s) => (
                <option key={s.name}>{s.name}</option>
              ))}
            </select>
            <button type="button" className="btn s" onClick={openBulkComposer}>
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
                <th>
                  <input
                    type="checkbox"
                    checked={allChecked}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                    aria-label="Select all"
                  />
                </th>
                <th>Ref</th>
                <th>Lead</th>
                <th>Service</th>
                <th>Area</th>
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
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(l.id)}
                        onChange={(e) => toggleSelect(l.id, e.target.checked)}
                        aria-label={`Select ${l.name}`}
                      />
                    </td>
                    <td className="small num muted">{l.ref}</td>
                    <td>
                      <div className="nm">
                        {l.name} {l.nri ? <span className="tag teal">NRI</span> : null}
                      </div>
                      <div className="small muted num">{l.phone}</div>
                    </td>
                    <td>{l.service}</td>
                    <td>{l.area}</td>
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
                  <td colSpan={9} className="empty">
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
                Notes
                <textarea
                  className="in"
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
                <button type="submit" className="btn p">
                  Save lead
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
                  onClick={() => {
                    const t = new Date().toISOString();
                    updateState((prev) => ({
                      ...prev,
                      leads: prev.leads.map((l) =>
                        selectedIds.has(l.id)
                          ? {
                              ...l,
                              activity: [
                                ...l.activity,
                                {
                                  t,
                                  k: "em",
                                  x: `Email sent: "${fillTemplate(bulkSubject, l)}"`,
                                },
                              ],
                            }
                          : l
                      ),
                      log: [
                        { t, k: "em", x: `Bulk email → ${bulkList.length} leads` },
                        ...prev.log,
                      ],
                    }));
                    setSelectedIds(new Set());
                    setBulkOpen(false);
                    toast(`${bulkList.length} emails queued (simulated)`);
                  }}
                >
                  Send to {bulkList.length}
                </button>
              </div>
            </div>
          </aside>
        </>
      ) : null}
    </>
  );
}
