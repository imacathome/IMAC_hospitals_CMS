"use client";

import { useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { Icon } from "@/components/ui/Icons";
import styles from "./SignInView.module.css";

export default function SignInView({ onSuccess }) {
  const { state, signIn } = useCms();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [forgotNotice, setForgotNotice] = useState(false);

  const performLogin = async (loginEmail, loginPassword) => {
    setError("");
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setError("Enter both your work email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const admin = await signIn(loginEmail.trim(), loginPassword);
      if (onSuccess) onSuccess(admin);
    } catch (err) {
      setError(err.message || "Unable to sign in. Please check your credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    performLogin(email, password);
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
            <Icon name="shield" size={13} /> Western Mumbai · Central Mumbai · Navi Mumbai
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
          <span>{state?.settings?.phone || "+91 7499 786 044"}</span>
          <span>{state?.settings?.inbox || "info@imacathome.co.in"}</span>
          <span>Connected to IMAC Backend API</span>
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
                disabled={submitting}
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
                  disabled={submitting}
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
                Accounts are provisioned by the Super User (no public sign-up). Contact{" "}
                <code>kshitij@imacathome.co.in</code> to reset your temporary password.
              </div>
            ) : null}

            <button
              type="submit"
              className={`btn p ${styles.submitBtn}`}
              disabled={submitting}
            >
              <Icon name="lock" size={14} />
              {submitting ? "Signing in…" : "Sign in to Console"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
