// Model data modul Prodev: Pengembangan (tahap MD-2). Tabel: prodev_projects + prodev_updates (supabase/schema.sql).

// Nilai di database tetap (selesai/batal) supaya data lama tidak berubah; labelnya mengikuti keputusan 8 Des 2026.
export const CONDITIONS = {
  berjalan: { label: "Berjalan", dot: "#00843b" },
  tertahan: { label: "Tertahan", dot: "#c2410c" },
  selesai: { label: "Sudah launching", dot: "#14532d" },
  batal: { label: "Dihentikan", dot: "#64748b" },
  gagal: { label: "Gagal launching", dot: "#e11d48" },
};
export const CONDITION_ORDER = ["berjalan", "tertahan", "selesai", "batal", "gagal"];
// Kondisi yang menghentikan pengembangan (tahap berikutnya tidak dikerjakan).
export const isStopped = (c) => c === "batal" || c === "gagal";
// Selain Berjalan dan Sudah launching, alasan (catatan) wajib diisi saat kondisi diubah.
export const needsReason = (c) => c === "tertahan" || isStopped(c);

// Saran saja: tahapan bebas per produk dan bisa ditambah.
export const STAGE_SUGGESTIONS = ["Riset ide", "Cari vendor", "Sampling", "Uji/QC", "Kemasan", "Izin", "Produksi perdana", "Siap jual"];
// Kategori produk Infarm (sama dengan awalan kode SKU): NT, BCA, GT, MT, PKT, BAG, POT.
// Kategori baku Infarm (awalan kode SKU): NT, BCA, GT, MT, PKT, BAG, POT.
export const CATEGORY_SUGGESTIONS = ["Fertilizer", "Benih BCA", "Garden Tools", "Media Tanam", "Paket", "Polybag & Planter Bag", "Pot"];
export const REQUESTER_SUGGESTIONS = ["Sales", "Marketing", "Purchasing", "CS", "Management", "Prodev"];

const arr = (v) => (Array.isArray(v) ? v : []);

export function normalizeUpdate(u) {
  return {
    id: u.id,
    projectId: u.projectId ?? u.project_id,
    createdAt: u.createdAt ?? u.created_at,
    authorEmail: u.authorEmail ?? u.author_email ?? null,
    authorName: u.authorName ?? u.author_name ?? "",
    kind: u.kind || "update",
    stage: u.stage ?? null,
    condition: u.condition ?? null,
    note: u.note || "",
    link: u.link || null,
    internal: !!u.internal,
    changes: arr(u.changes),
  };
}

export function normalizeProject(p) {
  return {
    id: p.id,
    name: p.name || "",
    category: p.category || "Lainnya",
    requestedBy: p.requestedBy ?? p.requested_by ?? "",
    targetDate: p.targetDate ?? p.target_date ?? null,
    pic: p.pic || null,
    stages: arr(p.stages),
    currentStage: p.currentStage ?? p.current_stage ?? "",
    condition: p.condition || "berjalan",
    stageSince: p.stageSince ?? p.stage_since ?? null,
    createdAt: p.createdAt ?? p.created_at ?? null,
    createdBy: p.createdBy ?? p.created_by ?? null,
    updatedAt: p.updatedAt ?? p.updated_at ?? null,
    deletedAt: p.deletedAt ?? p.deleted_at ?? null,
    updates: arr(p.updates).map(normalizeUpdate).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt) || b.id - a.id),
  };
}

// Kolom yang boleh diisi aplikasi (sisanya diisi trigger).
export const toProjectRow = (f) => ({
  name: f.name?.trim(),
  category: f.category?.trim() || "Lainnya",
  requested_by: f.requestedBy?.trim() || "",
  target_date: f.targetDate || null,
  pic: f.pic || null,
  stages: f.stages,
});

// Teks tahapan (satu per baris) → daftar unik tanpa baris kosong.
export function parseStages(text) {
  const seen = new Set();
  return String(text || "")
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()));
}

export const stageIndex = (p) => Math.max(0, p.stages.indexOf(p.currentStage));
// Tanggal per tahap dari perjalanan produk (urut waktu): kapan masuk dan kapan selesai tiap tahap.
// state: done | current | todo. date: selesai (done), mulai (current), kosong (todo).
export function stageTimeline(p) {
  const asc = [...p.updates].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || a.id - b.id);
  const entered = {};
  const finished = {};
  let cur = null;
  let launchedAt = null;
  let cond = null;
  for (const u of asc) {
    if (u.stage && u.stage !== cur) {
      if (cur) finished[cur] = u.createdAt;
      entered[u.stage] = u.createdAt;
      cur = u.stage;
    }
    if (u.condition && u.condition !== cond) {
      if (u.condition === "selesai") launchedAt = u.createdAt;
      cond = u.condition;
    }
  }
  const idx = stageIndex(p);
  const launched = p.condition === "selesai";
  return p.stages.map((name, i) => {
    if (launched || i < idx) {
      const next = p.stages[i + 1];
      const date = finished[name] || (next && entered[next]) || (i === p.stages.length - 1 ? launchedAt : null) || entered[name] || null;
      return { name, state: "done", date };
    }
    if (i === idx) return { name, state: "current", date: p.stageSince || entered[name] || p.createdAt };
    return { name, state: "todo", date: null };
  });
}

// Potongan waktu per tahap: [{ stage, start, end }] (end null = masih di tahap ini). Untuk analitik "hari per tahap".
export function stageSegments(p) {
  const asc = [...p.updates].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || a.id - b.id);
  const out = [];
  let cur = null;
  for (const u of asc) {
    if (!u.stage || u.stage === cur?.stage) continue;
    if (cur) cur.end = u.createdAt;
    cur = { stage: u.stage, start: u.createdAt, end: null };
    out.push(cur);
  }
  if (cur && p.condition !== "berjalan" && p.condition !== "tertahan") {
    cur.end = conditionInfo(p).since;
  }
  return out;
}

// Sejak kapan kondisi sekarang berlaku dan alasannya (catatan pada update yang mengubah kondisi).
export function conditionInfo(p) {
  const asc = [...p.updates].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || a.id - b.id);
  let cond = null;
  let since = p.createdAt;
  let note = "";
  for (const u of asc) {
    if (!u.condition) continue;
    if (u.condition !== cond) {
      cond = u.condition;
      since = u.createdAt;
      note = u.kind === "update" ? u.note : "";
    } else if (!note && u.kind === "update" && u.note) {
      note = u.note;
    }
  }
  return { since, note };
}

export const progressPct = (p) => (p.condition === "selesai" ? 100 : Math.round(((stageIndex(p) + 1) / Math.max(1, p.stages.length)) * 100));

// Urutan daftar: berjalan → tertahan → selesai → batal; di dalamnya target terdekat dulu (tanpa target paling bawah).
export function byConditionThenTarget(a, b) {
  const c = CONDITION_ORDER.indexOf(a.condition) - CONDITION_ORDER.indexOf(b.condition);
  if (c) return c;
  if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
  if (a.targetDate) return -1;
  if (b.targetDate) return 1;
  return new Date(b.updatedAt) - new Date(a.updatedAt);
}

export const matchesProject = (p, q) => {
  const s = q.trim().toLowerCase();
  return !s || [p.name, p.category, p.requestedBy, p.pic, p.currentStage].some((v) => (v || "").toLowerCase().includes(s));
};

const FIELD_LABEL = {
  name: "nama",
  category: "kategori",
  requested_by: "peminta",
  target_date: "target",
  pic: "PIC",
  stages: "rencana tahapan",
  current_stage: "tahap",
  condition: "kondisi",
};
const show = (field, v) => {
  if (v === null || v === undefined || v === "") return "-";
  if (field === "stages") return arr(v).join(" → ");
  if (field === "condition") return CONDITIONS[v]?.label || v;
  return String(v);
};

// Teks satu baris perjalanan produk untuk entri buatan sistem.
export function describeUpdate(u) {
  if (u.kind === "dibuat") return "membuat produk ini";
  if (u.kind === "dihapus") return "menghapus produk ini";
  if (u.kind === "dipulihkan") return "memulihkan produk ini";
  if (u.kind === "diterbitkan") return "menerbitkan produk ini ke katalog";
  if (u.kind === "diubah") {
    const sku = u.changes.find((c) => c.field === "sku");
    if (sku) {
      if (!sku.before) return `menambah SKU ${sku.after}`;
      if (!sku.after) return `menghapus SKU ${sku.before}`;
      return `mengubah SKU ${sku.before} → ${sku.after}`;
    }
    return "mengubah " + u.changes.map((c) => `${FIELD_LABEL[c.field] || c.field}: ${show(c.field, c.before)} → ${show(c.field, c.after)}`).join("; ");
  }
  return "";
}
