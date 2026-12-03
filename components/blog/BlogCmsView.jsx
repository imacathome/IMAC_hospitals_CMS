"use client";

import { useRef, useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { fmtD, slugify, uid } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./BlogCmsView.module.css";

const CATEGORIES = [
  "Guides",
  "Nursing care",
  "Elderly care",
  "Physiotherapy",
  "Post-hospitalisation",
  "Newborn care",
  "Equipment",
];

const COLORS = ["#2F4164", "#07A6BD", "#1f9d6b", "#7a5bb5", "#c97a2b"];

function renderSimpleMarkdown(md) {
  return String(md || "")
    .split(/\n{2,}/)
    .map((block, i) => {
      if (block.startsWith("## ")) {
        return <h2 key={i}>{block.slice(3)}</h2>;
      }
      if (block.startsWith("### ")) {
        return <h3 key={i}>{block.slice(4)}</h3>;
      }
      if (block.startsWith("> ")) {
        return <blockquote key={i}>{block.slice(2)}</blockquote>;
      }
      if (block.startsWith("- ")) {
        const items = block.split("\n").map((l) => l.replace(/^- /, ""));
        return (
          <ul key={i} style={{ paddingLeft: 18, margin: "6px 0" }}>
            {items.map((it, idx) => (
              <li key={idx}>{it}</li>
            ))}
          </ul>
        );
      }
      return (
        <p key={i} style={{ marginBottom: 10 }}>
          {block}
        </p>
      );
    });
}

export default function BlogCmsView() {
  const { state, updateState, toast, logCmsEvent, activeStaff } = useCms();
  const [filterStatus, setFilterStatus] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [savedStamp, setSavedStamp] = useState("");
  const bodyRef = useRef(null);

  const post = state.posts.find((p) => p.id === editingId) || null;

  const updatePost = (id, patch) => {
    updateState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const createNewPost = () => {
    const newPost = {
      id: uid(),
      title: "",
      slug: "",
      cat: "Guides",
      status: "Draft",
      date: new Date().toISOString().slice(0, 10),
      area: state.areas[0]?.name || "Mumbai",
      author: activeStaff.name,
      kw: "",
      metaT: "",
      metaD: "",
      excerpt: "",
      body: "",
      color: "#2F4164",
    };
    updateState((prev) => ({ ...prev, posts: [newPost, ...prev.posts] }));
    setEditingId(newPost.id);
    setSlugTouched(false);
    setPreviewMode(false);
    setDeleteConfirm(false);
    setSavedStamp("");
  };

  const insertToken = (token) => {
    if (!post) return;
    const ta = bodyRef.current;
    if (!ta) {
      updatePost(post.id, { body: (post.body || "") + token });
      return;
    }
    const start = ta.selectionStart ?? post.body.length;
    const end = ta.selectionEnd ?? start;
    const next = post.body.slice(0, start) + token + post.body.slice(end);
    updatePost(post.id, { body: next });
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + token.length, start + token.length);
    });
  };

  if (post) {
    const words = (post.body || "").trim().split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.round(words / 200));
    const mt = post.metaT || post.title;
    const md = post.metaD || post.excerpt;
    const kw = (post.kw || "").toLowerCase().trim();
    const displaySlug = slugTouched ? post.slug : slugify(post.title);

    const checks = [
      [post.metaT.length >= 30 && post.metaT.length <= 60, "Meta title is 30–60 characters"],
      [post.metaD.length >= 120 && post.metaD.length <= 160, "Meta description is 120–160 characters"],
      [Boolean(kw && post.title.toLowerCase().includes(kw)), "Focus keyword in title"],
      [Boolean(kw && post.metaD.toLowerCase().includes(kw)), "Focus keyword in meta description"],
      [/^##\s/m.test(post.body || ""), "Uses at least one H2 subheading"],
      [words >= 600, "600+ words of body text"],
      [
        /\]\(/.test(post.body || "") || /74997/.test(post.body || ""),
        "Links to a service page or has a call CTA",
      ],
    ];

    const meterStyle = (len, lo, hi) => {
      const color =
        len === 0
          ? "var(--line)"
          : len < lo
          ? "var(--warn)"
          : len <= hi
          ? "var(--ok)"
          : "var(--bad)";
      return {
        width: `${Math.min(100, (len / hi) * 100)}%`,
        background: color,
      };
    };

    const handleSaveStatus = (nextStatus) => {
      if (!post.title.trim()) {
        toast("Add a title first.");
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      const resolved =
        nextStatus === "Published" && post.date > today ? "Scheduled" : nextStatus;
      updatePost(post.id, {
        status: resolved,
        slug: displaySlug || slugify(post.title),
      });
      setSavedStamp(
        `Saved ${new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        })}`
      );
      logCmsEvent(`Blog "${post.title}" saved as ${resolved}`);
      if (resolved === "Draft") toast("Draft saved");
      else if (resolved === "Scheduled") toast(`Scheduled for ${fmtD(post.date)}`);
      else toast("Published · live on Website Preview");
    };

    return (
      <>
        <div className="row">
          <button
            type="button"
            className="btn s"
            onClick={() => {
              if (!post.title.trim() && !(post.body || "").trim()) {
                updateState((prev) => ({
                  ...prev,
                  posts: prev.posts.filter((x) => x.id !== post.id),
                }));
              }
              setEditingId(null);
            }}
          >
            ← All posts
          </button>
          <span className="sp" style={{ flex: 1 }} />
          {savedStamp ? <span className="small muted">{savedStamp}</span> : null}
          <button
            type="button"
            className="btn"
            onClick={() => handleSaveStatus("Draft")}
          >
            Save draft
          </button>
          <button
            type="button"
            className="btn p"
            onClick={() => handleSaveStatus("Published")}
          >
            Publish
          </button>
        </div>

        <div className={styles.editor}>
          <div className="card card-b col">
            <label className="f">
              Title
              <input
                className={`in ${styles.titleInput}`}
                value={post.title}
                placeholder="e.g. Physiotherapy After Knee Replacement: A Week-by-Week Plan"
                onChange={(e) => {
                  const title = e.target.value;
                  updatePost(
                    post.id,
                    slugTouched ? { title } : { title, slug: slugify(title) }
                  );
                }}
              />
            </label>

            <label className="f">
              URL
              <div className="row" style={{ gap: 0, flexWrap: "nowrap" }}>
                <span className="small muted" style={{ whiteSpace: "nowrap", paddingRight: 4 }}>
                  {state.settings.domain}/blog/
                </span>
                <input
                  className="in"
                  value={displaySlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    updatePost(post.id, { slug: slugify(e.target.value) });
                  }}
                />
              </div>
            </label>

            <label className="f">
              Excerpt
              <textarea
                className="in"
                style={{ minHeight: 62 }}
                value={post.excerpt}
                onChange={(e) => updatePost(post.id, { excerpt: e.target.value })}
              />
            </label>

            <div>
              <div className={styles.tool}>
                {[
                  ["H2", "## "],
                  ["H3", "### "],
                  ["Bold", "**bold**"],
                  ["List", "- "],
                  ["Link", "[text](url)"],
                  ["Call CTA", `\n> Need care at home? Call ${state.settings.phone}\n`],
                ].map(([label, token]) => (
                  <button key={label} type="button" onClick={() => insertToken(token)}>
                    {label}
                  </button>
                ))}
                <span className="sp" style={{ flex: 1 }} />
                <button
                  type="button"
                  className={previewMode ? styles.toolActive : ""}
                  onClick={() => setPreviewMode((v) => !v)}
                >
                  {previewMode ? "Edit Markdown" : "Preview Article"}
                </button>
              </div>

              {previewMode ? (
                <div className={styles.mdPreview}>{renderSimpleMarkdown(post.body)}</div>
              ) : (
                <textarea
                  ref={bodyRef}
                  className={`in ${styles.bodyTextarea}`}
                  aria-label="Post body"
                  value={post.body}
                  onChange={(e) => updatePost(post.id, { body: e.target.value })}
                />
              )}
            </div>

            <div className="small muted num">
              {words} words · {readMin} min read
            </div>
          </div>

          <div className="col">
            <div className="card card-b col">
              <h2 style={{ fontSize: 14, fontWeight: 600 }}>Publishing</h2>
              <label className="f">
                Status
                <select
                  className="in"
                  value={post.status}
                  onChange={(e) => updatePost(post.id, { status: e.target.value })}
                >
                  <option value="Draft">Draft</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Published">Published</option>
                </select>
              </label>

              <label className="f">
                Publish date
                <input
                  className="in"
                  type="date"
                  value={post.date}
                  onChange={(e) => updatePost(post.id, { date: e.target.value })}
                />
              </label>

              <label className="f">
                Category
                <select
                  className="in"
                  value={post.cat}
                  onChange={(e) => updatePost(post.id, { cat: e.target.value })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>

              <label className="f">
                Location focus
                <select
                  className="in"
                  value={post.area}
                  onChange={(e) => updatePost(post.id, { area: e.target.value })}
                >
                  {state.areas.map((a) => (
                    <option key={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>

              <label className="f">
                Cover colour
                <div className="row">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`btn s ${styles.colorBtn}`}
                      aria-label={`Colour ${c}`}
                      onClick={() => updatePost(post.id, { color: c })}
                      style={{
                        background: c,
                        border:
                          c === post.color
                            ? "3px solid var(--fg)"
                            : "1px solid var(--line)",
                      }}
                    />
                  ))}
                </div>
              </label>

              {deleteConfirm ? (
                <div className="note">
                  Delete this post permanently?
                  <div className="row" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn s danger"
                      onClick={() => {
                        updateState((prev) => ({
                          ...prev,
                          posts: prev.posts.filter((x) => x.id !== post.id),
                        }));
                        setEditingId(null);
                        toast("Post deleted");
                      }}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      className="btn s"
                      onClick={() => setDeleteConfirm(false)}
                    >
                      Keep
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn s danger"
                  onClick={() => setDeleteConfirm(true)}
                >
                  Delete post
                </button>
              )}
            </div>

            <div className="card card-b col">
              <h2 style={{ fontSize: 14, fontWeight: 600 }}>SEO Optimizer</h2>
              <label className="f">
                Focus keyword
                <input
                  className="in"
                  value={post.kw}
                  placeholder="e.g. physiotherapy at home thane"
                  onChange={(e) => updatePost(post.id, { kw: e.target.value })}
                />
              </label>

              <label className="f">
                Meta title <span className="num">({post.metaT.length}/60)</span>
                <input
                  className="in"
                  value={post.metaT}
                  onChange={(e) => updatePost(post.id, { metaT: e.target.value })}
                />
                <div className={styles.meter}>
                  <i className={styles.meterFill} style={meterStyle(post.metaT.length, 30, 60)} />
                </div>
              </label>

              <label className="f">
                Meta description <span className="num">({post.metaD.length}/160)</span>
                <textarea
                  className="in"
                  style={{ minHeight: 72 }}
                  value={post.metaD}
                  onChange={(e) => updatePost(post.id, { metaD: e.target.value })}
                />
                <div className={styles.meter}>
                  <i className={styles.meterFill} style={meterStyle(post.metaD.length, 120, 160)} />
                </div>
              </label>

              <div className="small muted">Google preview</div>
              <div className="serp">
                <div className="u">
                  {state.settings.domain} › blog › {displaySlug || "…"}
                </div>
                <div className="t">{mt || "Your post title"}</div>
                <div className="muted">
                  {md || "Add a meta description so Google shows your own summary."}
                </div>
              </div>

              <div className={styles.check}>
                {checks.map(([ok, label]) => (
                  <span key={label} className={ok ? styles.checkYes : styles.checkNo}>
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const list = state.posts.filter((p) => !filterStatus || p.status === filterStatus);

  return (
    <div className="card">
      <div className="card-h">
        <h2>Blog &amp; Editorial CMS</h2>
        <span className="sp" />
        <button type="button" className="btn p" onClick={createNewPost}>
          <Icon name="plus" size={14} /> New post
        </button>
      </div>

      <div className="chips">
        {[
          ["", "All"],
          ["Published", "Published"],
          ["Scheduled", "Scheduled"],
          ["Draft", "Drafts"],
        ].map(([val, label]) => (
          <button
            key={label}
            type="button"
            className={`chip ${filterStatus === val ? "on" : ""}`}
            onClick={() => setFilterStatus(val)}
          >
            {label}{" "}
            <span className="num">
              {val
                ? state.posts.filter((p) => p.status === val).length
                : state.posts.length}
            </span>
          </button>
        ))}
      </div>

      <div className="card-b">
        {list.length ? (
          <div className={styles.posts}>
            {list.map((p) => (
              <article className={`card ${styles.post}`} key={p.id}>
                <div className={styles.cover} style={{ background: p.color }}>
                  <span>{p.cat}</span>
                  <span className="xs" style={{ opacity: 0.9 }}>
                    {p.author || "Editorial"}
                  </span>
                </div>
                <div className={styles.postBody}>
                  <div className="row" style={{ gap: 6 }}>
                    <span className={`pill st-${p.status}`}>{p.status}</span>
                    <span className="small muted num">{fmtD(p.date)}</span>
                  </div>
                  <h3>{p.title || "Untitled draft"}</h3>
                  <p className="small muted">{p.excerpt}</p>
                  <div className={styles.postFoot}>
                    <span className="tag">{p.area}</span>
                    <span className="sp" style={{ flex: 1 }} />
                    <button
                      type="button"
                      className="btn s"
                      onClick={() => {
                        setEditingId(p.id);
                        setSlugTouched(false);
                        setPreviewMode(false);
                        setDeleteConfirm(false);
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">No posts in this status filter yet.</div>
        )}
      </div>
    </div>
  );
}
