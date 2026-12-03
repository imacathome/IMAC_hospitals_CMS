"use client";

import { useState } from "react";
import { STAFF } from "@/lib/cmsData";
import { useCms } from "@/lib/cmsContext";
import { Icon } from "@/components/ui/Icons";
import styles from "./SignInView.module.css";

const STAFF_EMAILS = {
  "Kshitij N.": "kshitij@imacathome.co.in",
  "Priya S.": "priya@imacathome.co.in",
  "Rahul M.": "rahul@imacathome.co.in",
};

export default function SignInView({ onSuccess }) {
  const { state, updateState, toast } = useCms();
  const [email, setEmail] = useState("kshitij@imacathome.co.in");
  const [password, setPassword] = useState("imac@2026");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [forgotNotice, setForgotNotice] = useState(false);

  const completeSignIn = (staffMember) => {
    updateState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        activeStaff: staffMember.name,
      },
    }));
    toast(`Welcome back, ${staffMember.name}`);
    onSuccess(staffMember.name);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password.trim()) {
      setError("Enter both your work email and password.");
      return;
    }

    const matched =
      STAFF.find((s) => STAFF_EMAILS[s.name]?.toLowerCase() === trimmedEmail) ||
      STAFF[0];
    completeSignIn(matched);
  };

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.brand}>
          <div className={styles.mark}>IM</div>
          <div>
            <div className={styles.brandName}>
              {state?.settings?.siteTitle || "IMAC At Home"}
            </div>
            <div className={styles.brandSub}>Admin &amp; Content Console</div>
          </div>
        </div>

        <div className={styles.heroBody}>
          <span className={styles.badge}>
            <Icon name="shield" size={13} /> Mumbai · Thane · Navi Mumbai
          </span>
          <h2 className={styles.heroTitle}>
            Manage patient leads, editorial SEO, and automated care outreach in one place.
          </h2>
          <p className={styles.heroDesc}>
            Sign in to respond to callback requests, publish healthcare guides, configure
            WhatsApp &amp; email workflows, and preview the live public site.
          </p>

          <div className={styles.featureList}>
            {[
              "Instant callback & WhatsApp lead tracking with activity timelines",
              "Built-in blog editor with live Google SERP & SEO score checks",
              "Automated team alerts, welcome emails, and reusable templates",
              "Live website preview synced directly with your admin settings",
            ].map((item) => (
              <div className={styles.featureItem} key={item}>
                <span className={styles.featureIcon}>
                  <Icon name="check" size={12} />
                </span>
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.heroFoot}>
          <span>{state?.settings?.phone || "+91 74997 86044"}</span>
          <span>{state?.settings?.inbox || "info@imacathome.co.in"}</span>
          <span>Prototype · No backend API</span>
        </div>
      </section>

      <section className={styles.formCol}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <h1>Sign in</h1>
            <p>Access the IMAC At Home admin console</p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            {error ? <div className={styles.errorBox}>{error}</div> : null}

            <label className="f">
              Work email
              <input
                className="in"
                type="email"
                autoComplete="email"
                placeholder="name@imacathome.co.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="f">
              Password
              <div className={styles.passwordWrap}>
                <input
                  className={`in ${styles.passwordInput}`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <Icon name={showPassword ? "eyeOff" : "eye"} size={16} />
                </button>
              </div>
            </label>

            <div className={styles.formMeta}>
              <label className="row small" style={{ gap: 6, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Keep me signed in
              </label>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => setForgotNotice((v) => !v)}
              >
                Forgot password?
              </button>
            </div>

            {forgotNotice ? (
              <div className="note">
                Design preview mode: any password works for the team emails below, or use a quick sign-in card.
              </div>
            ) : null}

            <button type="submit" className={`btn p ${styles.submitBtn}`}>
              <Icon name="lock" size={14} />
              Sign in to Console
            </button>
          </form>

          <div className={styles.divider}>or quick sign-in as team member</div>

          <div className={styles.demoList}>
            {STAFF.map((member) => (
              <button
                key={member.name}
                type="button"
                className={styles.demoBtn}
                onClick={() => completeSignIn(member)}
              >
                <span className={styles.demoAvatar}>{member.initials}</span>
                <div className={styles.demoMeta}>
                  <div className={styles.demoName}>{member.name}</div>
                  <div className={styles.demoRole}>
                    {member.role} · {STAFF_EMAILS[member.name]}
                  </div>
                </div>
                <span className="small" style={{ color: "var(--teal)", fontWeight: 500 }}>
                  Enter →
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
