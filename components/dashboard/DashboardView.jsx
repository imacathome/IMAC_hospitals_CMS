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
  const { leads, services, areas, log } = state;

  const now = Date.now();
  const day = 86400000;
  const in7 = leads.filter((l) => now - new Date(l.created).getTime() < 7 * day);
  const prev7 = leads.filter((l) => {
    const age = now - new Date(l.created).getTime();
    return age >= 7 * day && age < 14 * day;
  });
  const conv = leads.filter((l) => l.status === "Converted").length;
  const newLeads = leads.filter((l) => l.status === "New");
  const pct = leads.length ? Math.round((conv / leads.length) * 100) : 0;
  const delta = prev7.length
    ? Math.round(((in7.length - prev7.length) / prev7.length) * 100)
    : 0;
  const bookedValue = leads
    .filter((l) => l.status === "Converted")
    .reduce((acc, l) => acc + (Number(l.value) || 0), 0);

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

  const funnel = STATUSES.map((s) => [s, leads.filter((l) => l.status === s).length]);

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
          <div className={`${styles.kpiValue} num`}>{in7.length}</div>
          <div className={`${styles.kpiDelta} ${delta >= 0 ? styles.up : styles.dn}`}>
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% vs previous 7 days
          </div>
        </div>
        <div className={`card ${styles.kpi}`}>
          <div className={styles.kpiLabel}>Awaiting first call</div>
          <div className={`${styles.kpiValue} num`}>{newLeads.length}</div>
          <div className={`${styles.kpiDelta} muted`}>
            Oldest:{" "}
            {newLeads.length
              ? ago(
                  [...newLeads].sort(
                    (a, b) => new Date(a.created) - new Date(b.created)
                  )[0].created
                )
              : "none"}
          </div>
        </div>
        <div className={`card ${styles.kpi}`}>
          <div className={styles.kpiLabel}>Conversion rate</div>
          <div className={`${styles.kpiValue} num`}>{pct}%</div>
          <div className={`${styles.kpiDelta} muted`}>
            {conv} of {leads.length} leads converted
          </div>
        </div>
        <div className={`card ${styles.kpi}`}>
          <div className={styles.kpiLabel}>Booked value (converted)</div>
          <div className={`${styles.kpiValue} num`}>
            ₹{bookedValue.toLocaleString("en-IN")}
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
                  newLeads.slice(0, 6).map((l) => (
                    <tr
                      key={l.id}
                      className="click"
                      onClick={() => onSelectLead(l.id)}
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
                  ))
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
            <BarList
              items={groupCounts(
                "service",
                services.map((s) => s.title)
              )}
            />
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
              {log.filter((e) => e.k !== "cms").slice(0, 7).map((entry, idx) => (
                <div className="it" key={`${entry.t}-${idx}`}>
                  <span className={`ic ${entry.k}`}>{badgeMap[entry.k] || "•"}</span>
                  <div>
                    <div>{entry.x}</div>
                    <div className="small muted">{ago(entry.t)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Leads by area</h2>
          </div>
          <div className="card-b">
            <BarList
              items={groupCounts(
                "area",
                areas.map((a) => a.name)
              )}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <h2>Leads by source</h2>
          </div>
          <div className="card-b">
            <BarList
              items={groupCounts("source", [
                "Website form",
                "Google Ads",
                "WhatsApp",
                "Phone call",
                "Meta Ads",
                "Referral",
              ])}
            />
          </div>
        </div>
      </div>
    </>
  );
}
