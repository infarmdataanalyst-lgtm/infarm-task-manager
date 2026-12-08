// Penyimpanan modul Prodev: Pengembangan.
// - Mode Supabase: tabel prodev_projects + prodev_updates. Database menegakkan hak akses (RLS), mengisi penulis,
//   memeriksa tahap, dan mencatat perjalanan produk (trigger). Aplikasi hanya membaca dan mengirim.
// - Mode uji coba: localStorage, meniru trigger tersebut.
// Komponen tidak memanggil file ini langsung untuk membaca: pakai useProdev().

import { STORAGE_MODE } from "../config";
import { newId } from "../lib/images";
import { canEditProdev } from "../lib/roles";
import { localAccess } from "./boardStore";
import { localMember } from "./auth";
import { CONDITIONS, needsReason, normalizeProject, normalizeUpdate, toProjectRow } from "./prodevModel";
import { db } from "./supabaseClient";

const remote = STORAGE_MODE === "supabase";
const LOCAL_KEY = "infarm_prodev_v1";
const SELECT = "*, updates:prodev_updates(*)";
const POLL_MS = 60000;

function friendly(error) {
  const msg = `${error?.message || ""} ${error?.details || ""} ${error?.code || ""}`;
  if (msg.includes("prodev_kondisi") || msg.includes("prodev_updates_kondisi")) return new Error("Kondisi Gagal launching belum dikenal database. Admin perlu menjalankan ulang supabase/schema.sql di Supabase dev.");
  if (msg.includes("tahap_tidak_ada") || msg.includes("prodev_tahap_ada")) return new Error("Tahap itu tidak ada di rencana tahapan produk ini.");
  if (msg.includes("update_kosong")) return new Error("Isi catatan atau link, atau ubah tahap/kondisi dulu.");
  if (msg.includes("proyek_terhapus")) return new Error("Produk ini sudah dihapus.");
  if (msg.includes("prodev_tahapan")) return new Error("Isi rencana tahapan (1–30 tahap, satu per baris).");
  if (msg.includes("42P01") || msg.includes("PGRST200") || msg.includes("PGRST205") || /does not exist|Could not find/.test(msg)) {
    return new Error("Struktur database belum diperbarui. Admin perlu menjalankan ulang supabase/schema.sql di Supabase (SQL Editor → Run).");
  }
  if (msg.includes("PGRST116") || msg.includes("row-level security") || msg.includes("permission denied") || msg.includes("42501")) {
    return new Error("Aksi ini tidak diizinkan untuk akunmu.");
  }
  if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) return new Error("Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.");
  return new Error(error?.message || "Terjadi kesalahan di server. Coba lagi.");
}

const must = ({ data, error }) => {
  if (error) throw friendly(error);
  return data;
};

// ─── Cache & langganan ──────────────────────────────────────────

let cache = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(cache));

// ─── Mode uji coba (localStorage) ───────────────────────────────

const readLocal = () => {
  try {
    const list = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
    return Array.isArray(list) ? list.map(normalizeProject) : [];
  } catch {
    return [];
  }
};
const writeLocal = (list) => {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  cache = list.filter((p) => !p.deletedAt);
  notify();
};
const localActor = () => {
  const m = localAccess(localMember());
  if (!canEditProdev(m)) throw new Error("Aksi ini tidak diizinkan untuk akunmu.");
  return m;
};
const logLocal = (p, m, entry) => ({
  ...p,
  updatedAt: new Date().toISOString(),
  updates: [normalizeUpdate({ id: Date.now() + Math.random(), projectId: p.id, createdAt: new Date().toISOString(), authorEmail: m.email, authorName: m.name, stage: p.currentStage, condition: p.condition, ...entry }), ...p.updates],
});

// ─── Baca ───────────────────────────────────────────────────────

async function fetchAll() {
  if (!remote) {
    cache = readLocal().filter((p) => !p.deletedAt);
    return cache;
  }
  const rows = must(await db().from("prodev_projects").select(SELECT).is("deleted_at", null).order("updated_at", { ascending: false }).limit(1000));
  cache = rows.map(normalizeProject);
  return cache;
}

export async function listProjects() {
  return cache || fetchAll();
}

let channel = null;
let timer = null;
const refetch = () => {
  clearTimeout(timer);
  timer = setTimeout(() => fetchAll().then(notify).catch(() => {}), 300);
};
function ensureRealtime() {
  if (!remote || channel) return;
  channel = db()
    .channel("prodev-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "prodev_projects" }, refetch)
    .on("postgres_changes", { event: "*", schema: "public", table: "prodev_updates" }, refetch)
    .subscribe();
  setInterval(() => {
    if (listeners.size && document.visibilityState === "visible") fetchAll().then(notify).catch(() => {});
  }, POLL_MS);
}
if (remote) {
  db().auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
      cache = null;
      if (listeners.size) fetchAll().then(notify).catch(() => {});
    }
  });
}

export function subscribe(fn) {
  listeners.add(fn);
  ensureRealtime();
  return () => listeners.delete(fn);
}

async function reloadOne(id) {
  if (!remote) return null;
  const row = must(await db().from("prodev_projects").select(SELECT).eq("id", id).single());
  const p = normalizeProject(row);
  cache = cache ? (cache.some((x) => x.id === id) ? cache.map((x) => (x.id === id ? p : x)) : [p, ...cache]) : [p];
  if (p.deletedAt) cache = cache.filter((x) => x.id !== id);
  notify();
  return p;
}

// Dipakai Katalog: SKU dan penerbitan ikut tercatat di perjalanan produk.
export const reloadProject = (id) => reloadOne(id);

// ─── Ubah ───────────────────────────────────────────────────────

function validate(fields) {
  if (!fields.name?.trim()) throw new Error("Isi nama produk.");
  if (!fields.stages?.length) throw new Error("Isi rencana tahapan, minimal satu tahap.");
  if (fields.stages.length > 30) throw new Error("Maksimal 30 tahap.");
}

// fields: { name, category, requestedBy, targetDate, pic, stages }. Tahap pertama jadi tahap aktif.
export async function createProject(fields) {
  validate(fields);
  if (!remote) {
    const m = localActor();
    const now = new Date().toISOString();
    const p = normalizeProject({ id: newId(), ...fields, currentStage: fields.stages[0], condition: "berjalan", stageSince: now, createdAt: now, createdBy: m.email, updatedAt: now, updates: [] });
    writeLocal([logLocal(p, m, { kind: "dibuat" }), ...readLocal()]);
    return p;
  }
  const row = must(await db().from("prodev_projects").insert({ ...toProjectRow(fields), current_stage: fields.stages[0] }).select("id").single());
  return reloadOne(row.id);
}

// Ubah data produk. Tahap aktif harus tetap ada di rencana tahapan yang baru.
export async function editProject(project, fields) {
  validate(fields);
  if (!fields.stages.includes(project.currentStage)) {
    throw new Error(`Tahap aktif "${project.currentStage}" harus tetap ada di rencana tahapan. Pindahkan tahap lewat "Tambah update" dulu bila ingin menghapusnya.`);
  }
  if (!remote) {
    const m = localActor();
    const list = readLocal();
    const old = list.find((p) => p.id === project.id);
    const next = { ...old, ...fields };
    const keys = [["name", "name"], ["category", "category"], ["requestedBy", "requested_by"], ["targetDate", "target_date"], ["pic", "pic"], ["stages", "stages"]];
    const changes = keys
      .filter(([k]) => JSON.stringify(old[k] ?? null) !== JSON.stringify(next[k] ?? null))
      .map(([k, field]) => ({ field, before: old[k] ?? null, after: next[k] ?? null }));
    writeLocal(list.map((p) => (p.id === project.id ? (changes.length ? logLocal(next, m, { kind: "diubah", changes }) : next) : p)));
    return next;
  }
  must(await db().from("prodev_projects").update(toProjectRow(fields)).eq("id", project.id).select("id").single());
  return reloadOne(project.id);
}

// update: { stage, condition, note, link, internal }. Tahap/kondisi baru langsung berlaku untuk produk (trigger).
export async function addUpdate(project, update) {
  const entry = {
    stage: update.stage || project.currentStage,
    condition: update.condition || project.condition,
    note: (update.note || "").trim(),
    link: (update.link || "").trim() || null,
    internal: !!update.internal,
  };
  if (!entry.note && !entry.link && entry.stage === project.currentStage && entry.condition === project.condition) {
    throw new Error("Isi catatan atau link, atau ubah tahap/kondisi dulu.");
  }
  if (entry.condition !== project.condition && needsReason(entry.condition) && !entry.note) {
    throw new Error(`Tulis alasannya di catatan sebelum mengubah kondisi ke ${CONDITIONS[entry.condition].label}.`);
  }
  if (!remote) {
    const m = localActor();
    const list = readLocal();
    writeLocal(list.map((p) => {
      if (p.id !== project.id) return p;
      const moved = { ...p, currentStage: entry.stage, condition: entry.condition, stageSince: entry.stage !== p.currentStage ? new Date().toISOString() : p.stageSince };
      return logLocal(moved, m, { kind: "update", ...entry });
    }));
    return;
  }
  must(await db().from("prodev_updates").insert({ project_id: project.id, stage: entry.stage, condition: entry.condition, note: entry.note, link: entry.link, internal: entry.internal }).select("id").single());
  await reloadOne(project.id);
}

// Hapus = arsip (tetap di database beserta perjalanannya).
export async function archiveProject(project) {
  if (!remote) {
    const m = localActor();
    writeLocal(readLocal().map((p) => (p.id === project.id ? logLocal({ ...p, deletedAt: new Date().toISOString() }, m, { kind: "dihapus" }) : p)));
    return;
  }
  must(await db().from("prodev_projects").update({ deleted_at: new Date().toISOString() }).eq("id", project.id).select("id").single());
  cache = (cache || []).filter((p) => p.id !== project.id);
  notify();
}

if (!remote && typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== LOCAL_KEY) return;
    fetchAll().then(notify);
  });
}
