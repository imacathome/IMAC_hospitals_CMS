"use client";

import { useRef, useState } from "react";
import { useCms } from "@/lib/cmsContext";
import { blogsApi, cmsApi } from "@/lib/apiClient";
import { fmtD, slugify } from "@/lib/formatters";
import { Icon } from "@/components/ui/Icons";
import styles from "./BlogCmsView.module.css";

const CATEGORIES = [
  "Guides",
  "Clinical Guides",
  "Nursing care",
  "Elderly care",
  "Physiotherapy",
  "Post-hospitalisation",
  "Newborn care",
  "Equipment",
];

const COLORS = ["#154734", "#006B6B", "#009999", "#BFA161", "#0f3626"];

function parseMarkdownTable(block) {
  const lines = block
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2 || !lines[0].includes("|") || !/^[\s|:-]+$/.test(lines[1])) {
    return null;
  }
  const splitRow = (line) =>
    line
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((c) => c.trim());

  const headers = splitRow(lines[0]);
  const rows = lines.slice(2).map(splitRow);
  return { headers, rows };
}

function renderSimpleMarkdown(md) {
  return String(md || "")
    .split(/\n{2,}/)
    .map((block, i) => {
      const table = parseMarkdownTable(block);
      if (table) {
        return (
          <div className={styles.tableScroll} key={i}>
            <table className={styles.mdTable}>
              <thead>
                <tr>
                  {table.headers.map((h, idx) => (
                    <th key={idx}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {table.headers.map((_, cIdx) => (
                      <td key={cIdx}>{row[cIdx] || ""}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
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

function getInitials(name) {
  return String(name || "IM")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

export default function BlogCmsView() {
  const { state, updateState, refreshDashboardAndLogs, toast, activeStaff, can } = useCms();
  const canWriteBlog = can("blog", "write");
  const canModifyBlog = can("blog", "modify");
  const canDeleteBlog = can("blog", "delete");
  const [filterStatus, setFilterStatus] = useState("");
  const [editingPost, setEditingPost] = useState(null);
  const [isNewPost, setIsNewPost] = useState(false);
  const canSaveBlog = isNewPost ? canWriteBlog : canModifyBlog;
  const [previewMode, setPreviewMode] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [savedStamp, setSavedStamp] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [mediaPickerTarget, setMediaPickerTarget] = useState(null);
  const [mediaLibrary, setMediaLibrary] = useState([]);

  const bodyRef = useRef(null);
  const coverInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  const normalizeAuthorProfile = (p) => {
    const fallbackName =
      typeof p.author === "string"
        ? p.author
        : p.author?.name || activeStaff.name;
    return {
      name: p.authorProfile?.name || fallbackName || "",
      role: p.authorProfile?.role || "Home Healthcare Editorial",
      avatar: p.authorProfile?.avatar || "",
      bio: p.authorProfile?.bio || "",
    };
  };

  const openExisting = (p) => {
    const authorProfile = normalizeAuthorProfile(p);
    setEditingPost({
      ...p,
      title: p.title || "",
      slug: p.slug || "",
      excerpt: p.excerpt || "",
      body: p.body || "",
      kw: p.kw || "",
      metaT: p.metaT || "",
      metaD: p.metaD || "",
      cat: p.cat || "Guides",
      area: p.area || state.areas[0]?.name || "Western Mumbai",
      date: p.date || new Date().toISOString().slice(0, 10),
      color: p.color || "#154734",
      coverImage: p.coverImage || "",
      coverImageAlt: p.coverImageAlt || "",
      author: authorProfile.name,
      authorProfile,
      keyTakeaways: Array.isArray(p.keyTakeaways) ? p.keyTakeaways : [],
      tableData:
        p.tableData && Array.isArray(p.tableData.headers) && p.tableData.headers.length
          ? {
              caption: p.tableData.caption || "",
              headers: [...p.tableData.headers],
              rows: Array.isArray(p.tableData.rows)
                ? p.tableData.rows.map((r) => [...r])
                : [],
            }
          : null,
    });
    setIsNewPost(false);
    setSlugTouched(Boolean(p.slug));
    setPreviewMode(false);
    setDeleteConfirm(false);
    setSavedStamp("");
    setMediaPickerTarget(null);
  };

  const createNewPost = () => {
    setEditingPost({
      title: "",
      slug: "",
      cat: "Guides",
      status: "Draft",
      date: new Date().toISOString().slice(0, 10),
      area: state.areas[0]?.name || "Western Mumbai",
      author: activeStaff.name,
      authorProfile: {
        name: activeStaff.name,
        role: activeStaff.role || "Editorial",
        avatar: "",
        bio: "",
      },
      coverImage: "",
      coverImageAlt: "",
      keyTakeaways: [],
      tableData: null,
      kw: "",
      metaT: "",
      metaD: "",
      excerpt: "",
      body: "",
      color: "#154734",
    });
    setIsNewPost(true);
    setSlugTouched(false);
    setPreviewMode(false);
    setDeleteConfirm(false);
    setSavedStamp("");
    setMediaPickerTarget(null);
  };

  const patchEditing = (patch) => {
    setEditingPost((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const patchAuthorProfile = (patch) => {
    setEditingPost((prev) => {
      if (!prev) return prev;
      const nextProfile = { ...(prev.authorProfile || {}), ...patch };
      return {
        ...prev,
        author: nextProfile.name || prev.author,
        authorProfile: nextProfile,
      };
    });
  };

  const readFileAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleImageUpload = async (file, target) => {
    if (!file || !editingPost) return;
    const isCover = target === "cover";
    if (isCover) setUploadingCover(true);
    else setUploadingAvatar(true);

    try {
      const res = await cmsApi.uploadMedia(file, {
        title: isCover
          ? editingPost.title || file.name
          : editingPost.authorProfile?.name || file.name,
        folder: isCover ? "Blog" : "Team",
        alt: isCover
          ? editingPost.coverImageAlt || editingPost.title || file.name
          : `${editingPost.authorProfile?.name || "Author"} avatar`,
      });

      let uploadedUrl = res?.response?.url || "";
      if (!uploadedUrl) {
        // Fallback when Cloudinary keys aren't configured on backend yet
        uploadedUrl = await readFileAsDataUrl(file);
        toast("Uploaded to Media record (using local preview until Cloudinary keys are set)");
      } else {
        toast(isCover ? "Cover image uploaded" : "Author avatar uploaded");
      }

      if (isCover) {
        patchEditing({
          coverImage: uploadedUrl,
          coverImageAlt: editingPost.coverImageAlt || editingPost.title || file.name,
        });
      } else {
        patchAuthorProfile({ avatar: uploadedUrl });
      }
    } catch (err) {
      toast(err.message || "Image upload failed");
    } finally {
      if (isCover) setUploadingCover(false);
      else setUploadingAvatar(false);
    }
  };

  const toggleMediaPicker = async (target) => {
    if (mediaPickerTarget === target) {
      setMediaPickerTarget(null);
      return;
    }
    setMediaPickerTarget(target);
    try {
      const res = await cmsApi.listMedia();
      setMediaLibrary((res?.response || []).filter((m) => Boolean(m.url)));
    } catch {
      setMediaLibrary([]);
    }
  };

  const insertToken = (token) => {
    if (!editingPost) return;
    const ta = bodyRef.current;
    const body = editingPost.body || "";
    if (!ta) {
      patchEditing({ body: body + token });
      return;
    }
    const start = ta.selectionStart ?? body.length;
    const end = ta.selectionEnd ?? start;
    const next = body.slice(0, start) + token + body.slice(end);
    patchEditing({ body: next });
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + token.length, start + token.length);
    });
  };

  if (editingPost) {
    const post = editingPost;
    const words = (post.body || "").trim().split(/\s+/).filter(Boolean).length;
    const readMin = Math.max(1, Math.round(words / 200));
    const mt = post.metaT || post.title;
    const md = post.metaD || post.excerpt;
    const kw = (post.kw || "").toLowerCase().trim();
    const displaySlug = slugTouched ? post.slug : slugify(post.title);
    const authorProfile = post.authorProfile || normalizeAuthorProfile(post);

    const checks = [
      [post.metaT.length >= 30 && post.metaT.length <= 60, "Meta title is 30–60 characters"],
      [post.metaD.length >= 120 && post.metaD.length <= 160, "Meta description is 120–160 characters"],
      [Boolean(kw && post.title.toLowerCase().includes(kw)), "Focus keyword in title"],
      [Boolean(kw && post.metaD.toLowerCase().includes(kw)), "Focus keyword in meta description"],
      [/^##\s/m.test(post.body || ""), "Uses at least one H2 subheading"],
      [words >= 600, "600+ words of body text"],
      [
        /\]\(/.test(post.body || "") || /7499\s?786\s?044|74997|022\s*4934\s*5444|02249345444/.test(post.body || ""),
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

    const handleSaveStatus = async (nextStatus) => {
      if (!post.title.trim()) {
        toast("Add a title first.");
        return;
      }
      setBusy(true);
      try {
        const payload = {
          title: post.title.trim(),
          slug: displaySlug || slugify(post.title),
          cat: post.cat,
          status: nextStatus,
          date: post.date,
          area: post.area,
          author: authorProfile.name || post.author || activeStaff.name,
          authorProfile: {
            name: authorProfile.name || post.author || activeStaff.name,
            role: authorProfile.role || "Home Healthcare Editorial",
            avatar: authorProfile.avatar || "",
            bio: authorProfile.bio || "",
          },
          coverImage: post.coverImage || "",
          coverImageAlt: post.coverImageAlt || "",
          keyTakeaways: Array.isArray(post.keyTakeaways)
            ? post.keyTakeaways.map((x) => x.trim()).filter(Boolean)
            : [],
          tableData:
            post.tableData && post.tableData.headers?.length
              ? {
                  caption: post.tableData.caption || "",
                  headers: post.tableData.headers,
                  rows: post.tableData.rows || [],
                }
              : { caption: "", headers: [], rows: [] },
          kw: post.kw,
          metaT: post.metaT,
          metaD: post.metaD,
          excerpt: post.excerpt,
          body: post.body,
          color: post.color,
        };

        let saved;
        if (isNewPost || (!post._id && !post.id)) {
          const res = await blogsApi.create(payload);
          saved = { ...res.response, id: res.response.id || res.response._id };
          updateState((prev) => ({
            ...prev,
            posts: [saved, ...prev.posts],
          }));
          setIsNewPost(false);
        } else {
          const targetId = post._id || post.id;
          const res = await blogsApi.update(targetId, payload);
          saved = { ...res.response, id: res.response.id || res.response._id };
          updateState((prev) => ({
            ...prev,
            posts: prev.posts.map((x) =>
              x.id === targetId || x._id === targetId ? saved : x
            ),
          }));
        }

        const savedAuthor = normalizeAuthorProfile(saved);
        setEditingPost({
          ...saved,
          metaT: saved.metaT || "",
          metaD: saved.metaD || "",
          kw: saved.kw || "",
          excerpt: saved.excerpt || "",
          body: saved.body || "",
          coverImage: saved.coverImage || "",
          coverImageAlt: saved.coverImageAlt || "",
          authorProfile: savedAuthor,
        });
        setSavedStamp(
          `Saved ${new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          })}`
        );
        await refreshDashboardAndLogs();
        if (saved.status === "Draft") toast("Draft saved");
        else if (saved.status === "Scheduled") toast(`Scheduled for ${fmtD(saved.date)}`);
        else toast("Published · live on public site");
      } catch (err) {
        toast(err.message || "Failed to save blog post");
      } finally {
        setBusy(false);
      }
    };

    const handleDelete = async () => {
      if (isNewPost || (!post._id && !post.id)) {
        setEditingPost(null);
        return;
      }
      setBusy(true);
      try {
        const targetId = post._id || post.id;
        await blogsApi.remove(targetId);
        updateState((prev) => ({
          ...prev,
          posts: prev.posts.filter((x) => x.id !== targetId && x._id !== targetId),
        }));
        await refreshDashboardAndLogs();
        setEditingPost(null);
        toast("Post deleted");
      } catch (err) {
        toast(err.message || "Failed to delete post");
      } finally {
        setBusy(false);
      }
    };

    return (
      <>
        <div className="row">
          <button
            type="button"
            className="btn s"
            onClick={() => setEditingPost(null)}
          >
            ← All posts
          </button>
          <span className="sp" style={{ flex: 1 }} />
          {savedStamp ? <span className="small muted">{savedStamp}</span> : null}
          {canSaveBlog ? (
            <>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => handleSaveStatus("Draft")}
              >
                Save draft
              </button>
              <button
                type="button"
                className="btn p"
                disabled={busy}
                onClick={() => handleSaveStatus("Published")}
              >
                {busy ? "Saving…" : "Publish"}
              </button>
            </>
          ) : null}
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
                  patchEditing(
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
                    patchEditing({ slug: slugify(e.target.value) });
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
                onChange={(e) => patchEditing({ excerpt: e.target.value })}
              />
            </label>

            <div>
              <div className={styles.tool}>
                {[
                  ["H2", "## "],
                  ["H3", "### "],
                  ["Bold", "**bold**"],
                  ["List", "- "],
                  ["Table", "\n| Aspect | Option A | Option B |\n| --- | --- | --- |\n| Detail 1 | Value | Value |\n"],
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
                  onChange={(e) => patchEditing({ body: e.target.value })}
                />
              )}
            </div>

            <div className="small muted num">
              {words} words · {readMin} min read
            </div>

            <label className="f">
              Key Takeaways (one bullet per line — shown at top of article)
              <textarea
                className="in"
                style={{ minHeight: 74 }}
                placeholder="e.g. Patient Attendants assist with daily living, while Home Nurses perform clinical IV & wound care."
                value={(post.keyTakeaways || []).join("\n")}
                onChange={(e) =>
                  patchEditing({
                    keyTakeaways: e.target.value.split("\n"),
                  })
                }
              />
            </label>

            <div className={styles.tableBox}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <strong style={{ fontSize: 13.5 }}>Comparison / Data Table</strong>
                  <div className="xs muted">
                    Renders as a structured comparison table inside the published blog post.
                  </div>
                </div>
                {post.tableData ? (
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn xs"
                      onClick={() => {
                        const t = post.tableData;
                        const nextHeaders = [...t.headers, `Column ${t.headers.length + 1}`];
                        const nextRows = (t.rows || []).map((r) => [...r, ""]);
                        patchEditing({
                          tableData: { ...t, headers: nextHeaders, rows: nextRows },
                        });
                      }}
                    >
                      <Icon name="plus" size={12} /> Column
                    </button>
                    <button
                      type="button"
                      className="btn xs"
                      onClick={() => {
                        const t = post.tableData;
                        const emptyRow = t.headers.map(() => "");
                        patchEditing({
                          tableData: { ...t, rows: [...(t.rows || []), emptyRow] },
                        });
                      }}
                    >
                      <Icon name="plus" size={12} /> Row
                    </button>
                    <button
                      type="button"
                      className="btn xs danger"
                      onClick={() => patchEditing({ tableData: null })}
                    >
                      Remove table
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn s"
                    onClick={() =>
                      patchEditing({
                        tableData: {
                          caption: "Comparison Matrix",
                          headers: ["Aspect", "Option A", "Option B"],
                          rows: [
                            ["Qualification", "Trained Caregiver", "Registered Nurse"],
                            ["Daily Cost", "₹900 / shift", "₹1,200 / shift"],
                          ],
                        },
                      })
                    }
                  >
                    <Icon name="plus" size={13} /> Add Table
                  </button>
                )}
              </div>

              {post.tableData ? (
                <>
                  <label className="f">
                    Table Caption
                    <input
                      className="in"
                      value={post.tableData.caption || ""}
                      placeholder="e.g. Comparison Matrix: Home Nurse vs. Patient Care Attendant"
                      onChange={(e) =>
                        patchEditing({
                          tableData: { ...post.tableData, caption: e.target.value },
                        })
                      }
                    />
                  </label>

                  <div className={styles.tableScroll}>
                    <table className={styles.builderTable}>
                      <thead>
                        <tr>
                          {post.tableData.headers.map((head, cIdx) => (
                            <th key={cIdx}>
                              <div className={styles.colHeaderWrap}>
                                <input
                                  className={styles.cellInput}
                                  style={{ fontWeight: 600 }}
                                  value={head}
                                  placeholder={`Header ${cIdx + 1}`}
                                  onChange={(e) => {
                                    const nextHeaders = [...post.tableData.headers];
                                    nextHeaders[cIdx] = e.target.value;
                                    patchEditing({
                                      tableData: { ...post.tableData, headers: nextHeaders },
                                    });
                                  }}
                                />
                                {post.tableData.headers.length > 1 ? (
                                  <button
                                    type="button"
                                    className="btn xs ghost danger"
                                    title="Remove column"
                                    onClick={() => {
                                      const nextHeaders = post.tableData.headers.filter(
                                        (_, i) => i !== cIdx
                                      );
                                      const nextRows = post.tableData.rows.map((r) =>
                                        r.filter((_, i) => i !== cIdx)
                                      );
                                      patchEditing({
                                        tableData: {
                                          ...post.tableData,
                                          headers: nextHeaders,
                                          rows: nextRows,
                                        },
                                      });
                                    }}
                                  >
                                    ×
                                  </button>
                                ) : null}
                              </div>
                            </th>
                          ))}
                          <th style={{ width: 40 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {(post.tableData.rows || []).map((row, rIdx) => (
                          <tr key={rIdx}>
                            {post.tableData.headers.map((_, cIdx) => (
                              <td key={cIdx}>
                                <input
                                  className={styles.cellInput}
                                  value={row[cIdx] || ""}
                                  placeholder="Cell text"
                                  onChange={(e) => {
                                    const nextRows = post.tableData.rows.map((r, idx) => {
                                      if (idx !== rIdx) return r;
                                      const copy = [...r];
                                      copy[cIdx] = e.target.value;
                                      return copy;
                                    });
                                    patchEditing({
                                      tableData: { ...post.tableData, rows: nextRows },
                                    });
                                  }}
                                />
                              </td>
                            ))}
                            <td style={{ textAlign: "center" }}>
                              <button
                                type="button"
                                className="btn xs ghost danger"
                                title="Delete row"
                                onClick={() =>
                                  patchEditing({
                                    tableData: {
                                      ...post.tableData,
                                      rows: post.tableData.rows.filter((_, i) => i !== rIdx),
                                    },
                                  })
                                }
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          <div className="col">
            <div className="card card-b col">
              <h2 style={{ fontSize: 14, fontWeight: 600 }}>Cover Image</h2>
              <div className={styles.coverPreview}>
                {post.coverImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.coverImage}
                    alt={post.coverImageAlt || post.title || "Blog cover preview"}
                    className={styles.coverPreviewImg}
                  />
                ) : (
                  <div className={styles.coverPlaceholder}>
                    No cover image uploaded yet
                  </div>
                )}
              </div>

              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageUpload(file, "cover");
                  e.target.value = "";
                }}
              />

              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn s p"
                  disabled={uploadingCover}
                  onClick={() => coverInputRef.current?.click()}
                >
                  <Icon name="plus" size={13} />
                  {uploadingCover ? "Uploading…" : "Upload cover"}
                </button>
                <button
                  type="button"
                  className="btn s"
                  onClick={() => toggleMediaPicker("cover")}
                >
                  Media library
                </button>
                {post.coverImage ? (
                  <button
                    type="button"
                    className="btn xs danger"
                    onClick={() => patchEditing({ coverImage: "" })}
                  >
                    Remove
                  </button>
                ) : null}
              </div>

              {mediaPickerTarget === "cover" ? (
                <div className={styles.mediaPickerGrid}>
                  {mediaLibrary.length ? (
                    mediaLibrary.map((m) => (
                      <button
                        key={m._id || m.id}
                        type="button"
                        className={styles.mediaPickerItem}
                        onClick={() => {
                          patchEditing({
                            coverImage: m.url,
                            coverImageAlt: post.coverImageAlt || m.alt || m.title,
                          });
                          setMediaPickerTarget(null);
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.url} alt={m.alt || m.title} className={styles.mediaPickerThumb} />
                        <span className="xs muted">{m.title}</span>
                      </button>
                    ))
                  ) : (
                    <span className="xs muted" style={{ gridColumn: "1 / -1", padding: 6 }}>
                      No uploaded image URLs in media library yet.
                    </span>
                  )}
                </div>
              ) : null}

              <label className="f">
                Cover image URL
                <input
                  className="in"
                  value={post.coverImage}
                  placeholder="https://res.cloudinary.com/..."
                  onChange={(e) => patchEditing({ coverImage: e.target.value })}
                />
              </label>

              <label className="f">
                Cover image alt text
                <input
                  className="in"
                  value={post.coverImageAlt}
                  placeholder="Describe the cover photo for SEO"
                  onChange={(e) => patchEditing({ coverImageAlt: e.target.value })}
                />
              </label>

              <label className="f">
                Fallback cover colour
                <div className="row">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`btn s ${styles.colorBtn}`}
                      aria-label={`Colour ${c}`}
                      onClick={() => patchEditing({ color: c })}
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
            </div>

            <div className="card card-b col">
              <h2 style={{ fontSize: 14, fontWeight: 600 }}>Author &amp; Avatar</h2>
              <div className={styles.avatarUploadRow}>
                <div className={styles.avatarPreview}>
                  {authorProfile.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={authorProfile.avatar}
                      alt={authorProfile.name || "Author avatar"}
                      className={styles.avatarPreviewImg}
                    />
                  ) : (
                    getInitials(authorProfile.name || post.author)
                  )}
                </div>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImageUpload(file, "avatar");
                    e.target.value = "";
                  }}
                />

                <div className="col" style={{ gap: 6, flex: 1 }}>
                  <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn xs s"
                      onClick={() => patchAuthorProfile({ avatar: "/images/avatars/avatar-female.svg" })}
                    >
                      Female icon
                    </button>
                    <button
                      type="button"
                      className="btn xs s"
                      onClick={() => patchAuthorProfile({ avatar: "/images/avatars/avatar-male.svg" })}
                    >
                      Male icon
                    </button>
                    <button
                      type="button"
                      className="btn s"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      {uploadingAvatar ? "Uploading…" : "Upload avatar"}
                    </button>
                    {authorProfile.avatar ? (
                      <button
                        type="button"
                        className="btn xs danger"
                        onClick={() => patchAuthorProfile({ avatar: "" })}
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                  <span className="xs muted">Choose Female/Male icon (auto-set from name if left blank)</span>
                </div>
              </div>

              <label className="f">
                Avatar URL
                <input
                  className="in"
                  value={authorProfile.avatar}
                  placeholder="https://res.cloudinary.com/..."
                  onChange={(e) => patchAuthorProfile({ avatar: e.target.value })}
                />
              </label>

              <div className="grid2">
                <label className="f">
                  Author name
                  <input
                    className="in"
                    value={authorProfile.name}
                    placeholder="e.g. Dr. Priya Sharma, MD"
                    onChange={(e) => patchAuthorProfile({ name: e.target.value })}
                  />
                </label>
                <label className="f">
                  Author role
                  <input
                    className="in"
                    value={authorProfile.role}
                    placeholder="e.g. Clinical Director"
                    onChange={(e) => patchAuthorProfile({ role: e.target.value })}
                  />
                </label>
              </div>

              <label className="f">
                Author bio
                <textarea
                  className="in"
                  style={{ minHeight: 58 }}
                  value={authorProfile.bio}
                  placeholder="Short clinical credentials shown below the article"
                  onChange={(e) => patchAuthorProfile({ bio: e.target.value })}
                />
              </label>
            </div>

            <div className="card card-b col">
              <h2 style={{ fontSize: 14, fontWeight: 600 }}>Publishing</h2>
              <label className="f">
                Status
                <select
                  className="in"
                  value={post.status}
                  onChange={(e) => patchEditing({ status: e.target.value })}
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
                  onChange={(e) => patchEditing({ date: e.target.value })}
                />
              </label>

              <label className="f">
                Category
                <select
                  className="in"
                  value={post.cat}
                  onChange={(e) => patchEditing({ cat: e.target.value })}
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
                  onChange={(e) => patchEditing({ area: e.target.value })}
                >
                  {state.areas.map((a) => (
                    <option key={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>

              {canDeleteBlog ? (
                deleteConfirm ? (
                  <div className="note">
                    Delete this post permanently?
                    <div className="row" style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        className="btn s danger"
                        disabled={busy}
                        onClick={handleDelete}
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
                    disabled={busy}
                    onClick={() => setDeleteConfirm(true)}
                  >
                    Delete post
                  </button>
                )
              ) : null}
            </div>

            <div className="card card-b col">
              <h2 style={{ fontSize: 14, fontWeight: 600 }}>SEO Optimizer</h2>
              <label className="f">
                Focus keyword
                <input
                  className="in"
                  value={post.kw}
                  placeholder="e.g. physiotherapy at home thane"
                  onChange={(e) => patchEditing({ kw: e.target.value })}
                />
              </label>

              <label className="f">
                Meta title <span className="num">({post.metaT.length}/60)</span>
                <input
                  className="in"
                  value={post.metaT}
                  onChange={(e) => patchEditing({ metaT: e.target.value })}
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
                  onChange={(e) => patchEditing({ metaD: e.target.value })}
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
        {canWriteBlog ? (
          <button type="button" className="btn p" onClick={createNewPost}>
            <Icon name="plus" size={14} /> New post
          </button>
        ) : null}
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
            {list.map((p) => {
              const authorName = p.authorProfile?.name || p.author || "Editorial";
              const avatarUrl = p.authorProfile?.avatar || "";
              return (
                <article className={`card ${styles.post}`} key={p.id || p._id}>
                  <div
                    className={styles.cover}
                    style={
                      p.coverImage
                        ? { backgroundImage: `url(${p.coverImage})` }
                        : { background: p.color || "#154734" }
                    }
                  >
                    {p.coverImage ? <div className={styles.coverOverlay} /> : null}
                    <span className={styles.coverLabel}>{p.cat}</span>
                    <span className={`${styles.postAuthorMini} xs`}>
                      {avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={avatarUrl} alt={authorName} />
                      ) : null}
                      {authorName}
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
                        onClick={() => openExisting(p)}
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty">No posts in this status filter yet.</div>
        )}
      </div>
    </div>
  );
}
