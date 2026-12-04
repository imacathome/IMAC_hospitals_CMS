"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { fmtD } from "@/lib/formatters";
import styles from "./WebsitePreviewView.module.css";

export default function WebsitePreviewView({ onNavigate }) {
  const { state, createLead, toast } = useCms();
  const { services, areas, posts, settings } = state;

  const [viewport, setViewport] = useState("desktop");
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    service: services[0]?.title || "Nursing care at home",
    area: areas[0]?.name || "Mumbai",
    message: "",
    nri: false,
  });
  const [submittedRef, setSubmittedRef] = useState("");

  const today = new Date().toISOString().slice(0, 10);
  const publishedPosts = posts.filter(
    (p) => p.status === "Published" || (p.status === "Scheduled" && p.date <= today)
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await createLead(
        {
          ...form,
          source: "Website form",
        },
        { isPublic: true }
      );
      setForm({
        name: "",
        phone: "",
        email: "",
        service: services[0]?.title || "Nursing care at home",
        area: areas[0]?.name || "Mumbai",
        message: "",
        nri: false,
      });
      setSubmittedRef(created?.ref || "IMC-NEW");
      toast(`${created?.ref || "Lead"} landed in Leads`);
    } catch (err) {
      toast(err.message || "Failed to submit callback request");
    } finally {
      setSubmitting(false);
    }
  };

  const vpClass =
    viewport === "mobile"
      ? styles.vpMobile
      : viewport === "tablet"
      ? styles.vpTablet
      : styles.vpDesktop;

  return (
    <>
      <div className={`note ${styles.toolbar}`}>
        <span>
          This is the public site using the same brand, services and areas as the admin. Submit the form and the lead appears in{" "}
          <button
            type="button"
            className="btn xs"
            onClick={() => onNavigate("leads")}
          >
            Leads
          </button>{" "}
          with its automations logged.
        </span>
        <span className={styles.sp} />
        <div className="row" style={{ gap: 6 }}>
          {[
            ["desktop", "Desktop"],
            ["tablet", "Tablet"],
            ["mobile", "Mobile"],
          ].map(([vp, label]) => (
            <button
              key={vp}
              type="button"
              className={`chip ${viewport === vp ? "on" : ""}`}
              onClick={() => setViewport(vp)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={`${styles.previewFrame} ${vpClass}`}>
        <div className={styles.siteWrap}>
          <div className={styles.site}>
            <div className={styles.sBar}>
              <span className="num">{settings.phone}</span>
              <span>{settings.inbox}</span>
              <span>{settings.hours}</span>
            </div>

            <div className={styles.sNav}>
              <div className={styles.sLogo}>
                <div className={styles.sMark}>IM</div>
                {settings.siteTitle || "IMAC At Home"}
              </div>
              <span className={styles.sp} />
              <nav className={styles.sNavLinks}>
                <span>Services</span>
                <span>Areas</span>
                <span>Packages</span>
                <span>Blog</span>
                <span>Contact</span>
              </nav>
            </div>

            <section className={styles.sHero}>
              <div>
                <h1>
                  Home nursing, elder care and physiotherapy across Mumbai, Thane and Navi Mumbai
                </h1>
                <p style={{ marginTop: 10 }}>
                  Verified nurses, caregivers and physiotherapists at your door, usually within 24 hours. One coordinator manages the whole plan.
                </p>
                <div className={styles.trust}>
                  <span>✓ Police-verified staff</span>
                  <span>✓ Replacement within 24 h</span>
                  <span>✓ Prepaid packages, no hidden fees</span>
                </div>
              </div>

              <form className={styles.sForm} onSubmit={handleSubmit}>
                <h3>Request a call back</h3>
                <div className="small" style={{ color: "#5f6f83" }}>
                  We call within 30 minutes, 8 am – 10 pm.
                </div>
                <input
                  className="in"
                  placeholder="Your name"
                  required
                  aria-label="Your name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
                <input
                  className="in"
                  placeholder="Phone number"
                  required
                  inputMode="tel"
                  aria-label="Phone number"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
                <input
                  className="in"
                  type="email"
                  placeholder="Email (optional)"
                  aria-label="Email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
                <select
                  className="in"
                  aria-label="Service"
                  value={form.service}
                  onChange={(e) => setForm((f) => ({ ...f, service: e.target.value }))}
                >
                  {services.map((s) => (
                    <option key={s.id}>{s.title}</option>
                  ))}
                </select>
                <select
                  className="in"
                  aria-label="Area"
                  value={form.area}
                  onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                >
                  {areas.map((a) => (
                    <option key={a.id}>{a.name}</option>
                  ))}
                </select>
                <textarea
                  className="in"
                  style={{ minHeight: 60 }}
                  placeholder="Tell us about the patient (optional)"
                  aria-label="Message"
                  value={form.message}
                  onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                />
                <label className="row small" style={{ color: "#5f6f83", gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={form.nri}
                    onChange={(e) => setForm((f) => ({ ...f, nri: e.target.checked }))}
                  />
                  I&apos;m arranging care from outside India
                </label>
                <button type="submit" className="btn p" disabled={submitting}>
                  {submitting ? "Submitting…" : "Get a call back"}
                </button>
                {submittedRef ? (
                  <div className="small" style={{ color: "#1f9d6b", fontWeight: 500 }}>
                    Thank you. Your reference is {submittedRef}. We&apos;ll call you shortly.
                  </div>
                ) : null}
              </form>
            </section>

            <section className={styles.sSec}>
              <h2>Services</h2>
              <p style={{ color: "#5f6f83" }}>Seven services, one care coordinator.</p>
              <div className={styles.sCards}>
                {services.map((s) => (
                  <div className={styles.sCard} key={s.id}>
                    <b>{s.title}</b>
                    <p>{s.blurb}</p>
                    <div className={styles.pr}>{s.priceLabel}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className={`${styles.sSec} ${styles.sSecAlt}`}>
              <h2>Areas we cover</h2>
              <div className={styles.sAreas}>
                {areas.map((a) => (
                  <span key={a.id}>{a.name}</span>
                ))}
              </div>
            </section>

            <section className={styles.sSec}>
              <h2>From the blog</h2>
              <div className={styles.sCards}>
                {publishedPosts.length ? (
                  publishedPosts.map((p) => (
                    <div className={styles.sCard} key={p.id || p._id}>
                      {p.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.coverImage}
                          alt={p.coverImageAlt || p.title}
                          style={{
                            width: "100%",
                            height: 110,
                            objectFit: "cover",
                            borderRadius: 6,
                            marginBottom: 6,
                          }}
                        />
                      ) : null}
                      <div className="small" style={{ color: "#07A6BD", fontWeight: 500 }}>
                        {p.cat} · {fmtD(p.date)}
                      </div>
                      <b style={{ marginTop: 4 }}>{p.title}</b>
                      <p>{p.excerpt}</p>
                    </div>
                  ))
                ) : (
                  <p style={{ color: "#5f6f83" }}>
                    Publish a post in the Blog section to see it here.
                  </p>
                )}
              </div>
            </section>

            <footer className={styles.sFoot}>
              <div>
                <b>IMAC At Home</b>
                <br />
                {settings.address}
              </div>
              <div>
                <b>Contact</b>
                <br />
                <span className="num">{settings.phone}</span>
                <br />
                {settings.inbox}
              </div>
              <div>
                <b>Policies</b>
                <br />
                Privacy Policy · Terms · Refund Policy
              </div>
            </footer>
          </div>

          <button
            type="button"
            className={styles.sWa}
            onClick={() =>
              toast(
                `Opens WhatsApp chat with ${settings.wa} (logged as a WhatsApp lead on the live site)`
              )
            }
          >
            WhatsApp us
          </button>
        </div>
      </div>
    </>
  );
}
