"use client";

import { useCms } from "@/lib/cmsContext";
import { STATUSES } from "@/lib/cmsData";
import { ago } from "@/lib/formatters";
import styles from "./DashboardView.module.css";

function BarList({ items }) {
  const max = Math.max(1, ...items.map(([, v]) => v));
  return (
    <div className={styles.bars}>
      {items.map(([label, val]) => (
        <div className={styles.bar} key={label}>
          <span title={label}>{label}</span>
          <span className={styles.barTrack}>
            <i className={styles.barFill} style={{ width: `${(val / max) * 100}%` }} />
          </span>
          <span className={`${styles.barCount} num`}>{val}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardView({ onNavigate, onSelectLead }) {
  const { state } = useCms();
  const { leads, services, areas, log, dashboardSummary } = state;

  const summary = dashboardSummary;
  const now = Date.now();
  const day = 86400000;

  const in7Count =
    summary?.kpis?.leadsLast7Days ??
    leads.filter((l) => now - new Date(l.created).getTime() < 7 * day).length;

  const prev7Count =
    summary?.kpis?.leadsPrev7Days ??
    leads.filter((l) => {
      const age = now - new Date(l.created).getTime();
      return age >= 7 * day && age < 14 * day;
    }).length;

  const delta =
    summary?.kpis?.deltaPct ??
    (prev7Count ? Math.round(((in7Count - prev7Count) / prev7Count) * 100) : 0);

  const newLeads =
    summary?.newLeadsToCall || leads.filter((l) => l.status === "New");
  const awaitingCount =
    summary?.kpis?.awaitingFirstCall ??
    leads.filter((l) => l.status === "New").length;

  const oldestNew =
    summary?.kpis?.oldestNewCreated ??
    (newLeads.length
      ? [...newLeads].sort((a, b) => new Date(a.created) - new Date(b.created))[0].created
      : null);

  const conv =
    summary?.kpis?.convertedCount ??
    leads.filter((l) => l.status === "Converted").length;
  const totalLeads = summary?.kpis?.totalLeads ?? leads.length;
  const pct =
    summary?.kpis?.conversionRate ??
    (totalLeads ? Math.round((conv / totalLeads) * 100) : 0);
  const bookedValue =
    summary?.kpis?.bookedValue ??
    leads
      .filter((l) => l.status === "Converted")
      .reduce((acc, l) => acc + (Number(l.value) || 0), 0);

  const toPairs = (arr) => (arr || []).map((x) => [x.label, x.count]);

  const groupCounts = (key, allowed) => {
    const map = {};
    allowed.forEach((k) => {
      map[k] = 0;
    });
    leads.forEach((l) => {
      map[l[key]] = (map[l[key]] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  };

  const funnel = summary?.pipeline
    ? toPairs(summary.pipeline)
    : STATUSES.map((s) => [s, leads.filter((l) => l.status === s).length]);

  const byService = summary?.byService
    ? toPairs(summary.byService)
    : groupCounts(
        "service",
        services.map((s) => s.title)
      );

  const byArea = summary?.byArea
    ? toPairs(summary.byArea)
    : groupCounts(
        "area",
        areas.map((a) => a.name)
      );

  const bySource = summary?.bySource
    ? toPairs(summary.bySource)
    : groupCounts("source", [
        "Website form",
        "Google Ads",
        "WhatsApp",
        "Phone call",
        "Meta Ads",
        "Referral",
      ]);

  const recentFeed =
    summary?.recentAutomationActivity ||
    log.filter((e) => e.k !== "cms").slice(0, 7);

  const badgeMap = {
    em: "EM",
    wa: "WA",
    al: "AL",
  };

  return (
    <>
      <div className={styles.kpis}>
        <div className={`card ${styles.kpi}`}>
          <div className={styles.kpiLabel}>Leads, last 7 days</div>
          <div className={`${styles.kpiValue} num`}>{in7Count}</div>
          <div className={`${styles.kpiDelta} ${delta >= 0 ? styles.up : styles.dn}`}>
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% vs previous 7 days
          </div>
        </div>
        <div className={`card ${styles.kpi}`}>
          <div className={styles.kpiLabel}>Awaiting first call</div>
          <div className={`${styles.kpiValue} num`}>{awaitingCount}</div>
          <div className={`${styles.kpiDelta} muted`}>
            Oldest: {oldestNew ? ago(oldestNew) : "none"}
          </div>
        </div>
        <div className={`card ${styles.kpi}`}>
          <div className={styles.kpiLabel}>Conversion rate</div>
          <div className={`${styles.kpiValue} num`}>{pct}%</div>
          <div className={`${styles.kpiDelta} muted`}>
            {conv} of {totalLeads} leads converted
          </div>
        </div>
        <div className={`card ${styles.kpi}`}>
          <div className={styles.kpiLabel}>Booked value (converted)</div>
          <div className={`${styles.kpiValue} num`}>
            ₹{Number(bookedValue || 0).toLocaleString("en-IN")}
          </div>
          <div className={`${styles.kpiDelta} muted`}>From first package per case</div>
        </div>
      </div>

      <div className={styles.dashGrid}>
        <div className="card">
          <div className="card-h">
            <h2>New leads to call</h2>
            <span className="sp" />
            <button type="button" className="btn s" onClick={() => onNavigate("leads")}>
              View all leads
            </button>
          </div>
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Service</th>
                  <th>Area</th>
                  <th>Received</th>
                  <th>Owner</th>
                </tr>
              </thead>
              <tbody>
                {newLeads.length ? (
                  newLeads.slice(0, 6).map((l) => {
                    const lid = l.id || l._id;
                    return (
                      <tr
                        key={lid}
                        className="click"
                        onClick={() => onSelectLead(lid)}
                      >
                        <td>
                          <div className="nm">{l.name}</div>
                          <div className="small muted num">{l.phone}</div>
                        </td>
                        <td>{l.service}</td>
                        <td>{l.area}</td>
                        <td className="small">{ago(l.created)}</td>
                        <td className="small">{l.owner}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="empty">
                      No new leads waiting. Nice.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Pipeline</h2>
          </div>
          <div className="card-b">
            <BarList items={funnel} />
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Leads by service</h2>
          </div>
          <div className="card-b">
            <BarList items={byService} />
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Automation activity</h2>
            <span className="sp" />
            <button type="button" className="btn s" onClick={() => onNavigate("automations")}>
              Manage
            </button>
          </div>
          <div className="card-b">
            <div className="feed">
              {recentFeed.length ? (
                recentFeed.slice(0, 7).map((entry, idx) => (
                  <div className="it" key={`${entry.t}-${idx}`}>
                    <span className={`ic ${entry.k}`}>{badgeMap[entry.k] || "•"}</span>
                    <div>
                      <div>{entry.x}</div>
                      <div className="small muted">{ago(entry.t)}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="muted small">No activity yet.</div>
              )}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Leads by area</h2>
          </div>
          <div className="card-b">
            <BarList items={byArea} />
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Leads by source</h2>
          </div>
          <div className="card-b">
            <BarList items={bySource} />
          </div>
        </div>
      </div>
    </>
  );
}
