"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { fmtT } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";

const ROLE_LABELS = {
  super_user: "Super User",
  business_head: "Business Head",
  employee: "Employee",
  system: "System",
  unknown: "Unknown",
};

export default function AuditTrailView() {
  const { state, refreshAuditLogs, toast } = useCms();
  const [filters, setFilters] = useState({
    q: "",
    actorRole: "",
    resource: "",
    action: "",
  });
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const handleFilter = async (nextFilters) => {
    setFilters(nextFilters);
    setLoading(true);
    try {
      await refreshAuditLogs({ ...nextFilters, limit: 120 });
    } catch (err) {
      toast(err.message || "Failed to load audit trail");
    } finally {
      setLoading(false);
    }
  };

  const logs = state.auditLogs || [];

  return (
    <div className="card">
      <div className="card-h">
        <div>
          <h2>Immutable Audit Trail</h2>
          <div className="small muted">
            Tracks all sign-ins, lead edits, comments, user role updates, and CMS changes.
          </div>
        </div>
        <span className="sp" />
        <button
          type="button"
          className="btn s"
          disabled={loading}
          onClick={() => handleFilter(filters)}
        >
          <Icon name="shield" size={14} />
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div
        className="card-b"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 10,
          borderBottom: "1px solid var(--line)",
        }}
      >
        <input
          className="in"
          placeholder="Search actor, summary, ref…"
          value={filters.q}
          onChange={(e) => handleFilter({ ...filters, q: e.target.value })}
        />
        <select
          className="in"
          value={filters.actorRole}
          onChange={(e) => handleFilter({ ...filters, actorRole: e.target.value })}
        >
          <option value="">All roles</option>
          <option value="super_user">Super User</option>
          <option value="business_head">Business Head</option>
          <option value="employee">Employee</option>
          <option value="system">System</option>
        </select>
        <select
          className="in"
          value={filters.resource}
          onChange={(e) => handleFilter({ ...filters, resource: e.target.value })}
        >
          <option value="">All resources</option>
          <option value="Lead">Lead</option>
          <option value="LeadComment">LeadComment</option>
          <option value="BlogPost">BlogPost</option>
          <option value="Testimonial">Testimonial</option>
          <option value="EmailTemplate">EmailTemplate</option>
          <option value="AutomationConfig">AutomationConfig</option>
          <option value="SiteSettings">SiteSettings</option>
          <option value="User">User</option>
          <option value="Auth">Auth</option>
        </select>
        <select
          className="in"
          value={filters.action}
          onChange={(e) => handleFilter({ ...filters, action: e.target.value })}
        >
          <option value="">All actions</option>
          <option value="CREATE">CREATE</option>
          <option value="UPDATE">UPDATE</option>
          <option value="DELETE">DELETE</option>
          <option value="COMMENT_CREATE">COMMENT_CREATE</option>
          <option value="COMMENT_UPDATE">COMMENT_UPDATE</option>
          <option value="COMMENT_DELETE">COMMENT_DELETE</option>
          <option value="EXPORT">EXPORT</option>
          <option value="EMAIL">EMAIL</option>
          <option value="WHATSAPP">WHATSAPP</option>
          <option value="USER_CREATE">USER_CREATE</option>
          <option value="USER_UPDATE">USER_UPDATE</option>
          <option value="CHANGE_PASSWORD">CHANGE_PASSWORD</option>
          <option value="LOGIN">LOGIN</option>
          <option value="FAILED_LOGIN">FAILED_LOGIN</option>
        </select>
      </div>

      <div className="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Actor</th>
              <th>Role</th>
              <th>Action</th>
              <th>Resource</th>
              <th>Summary</th>
              <th>Diff</th>
            </tr>
          </thead>
          <tbody>
            {logs.length ? (
              logs.map((entry) => {
                const id = entry.id || entry._id;
                const hasDiff = Boolean(entry.before || entry.after);
                const isOpen = expandedId === id;
                return (
                  <tr key={id}>
                    <td className="small num muted">{fmtT(entry.createdAt)}</td>
                    <td>
                      <div className="nm">{entry.actorName || "System"}</div>
                      <div className="small muted">{entry.actorEmail || entry.ip || ""}</div>
                    </td>
                    <td>
                      <span className="tag">
                        {ROLE_LABELS[entry.actorRole] || entry.actorRole}
                      </span>
                    </td>
                    <td className="small">
                      <code>{entry.action}</code>
                    </td>
                    <td className="small">{entry.resource}</td>
                    <td className="small">{entry.summary}</td>
                    <td>
                      {hasDiff ? (
                        <button
                          type="button"
                          className="btn xs"
                          onClick={() => setExpandedId(isOpen ? null : id)}
                        >
                          {isOpen ? "Hide" : "View"}
                        </button>
                      ) : (
                        <span className="small muted">—</span>
                      )}
                      {isOpen && hasDiff ? (
                        <div
                          style={{
                            marginTop: 8,
                            padding: 8,
                            background: "var(--surface-2)",
                            borderRadius: 6,
                            fontSize: 11.5,
                            maxWidth: 360,
                            overflowX: "auto",
                          }}
                        >
                          {entry.before ? (
                            <div style={{ marginBottom: 6 }}>
                              <strong>Before:</strong>
                              <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                                {JSON.stringify(entry.before, null, 2)}
                              </pre>
                            </div>
                          ) : null}
                          {entry.after ? (
                            <div>
                              <strong>After:</strong>
                              <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                                {JSON.stringify(entry.after, null, 2)}
                              </pre>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="empty">
                  No audit entries match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
