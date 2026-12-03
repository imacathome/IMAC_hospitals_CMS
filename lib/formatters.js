export function fmtD(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function fmtT(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ago(d) {
  if (!d) return "—";
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export function uid() {
  return Math.random().toString(36).slice(2, 9);
}

export function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function fillTemplate(tpl, lead) {
  if (!tpl) return "";
  const map = {
    first_name: (lead.name || "").split(" ")[0] || "",
    name: lead.name || "",
    phone: lead.phone || "",
    email: lead.email || "",
    service: lead.service || "",
    area: lead.area || "",
    ref: lead.ref || "",
    source: lead.source || "",
    message: lead.message || "",
    owner: lead.owner || "",
  };
  return tpl.replace(/{{(\w+)}}/g, (m, k) => (map[k] !== undefined ? map[k] : m));
}
