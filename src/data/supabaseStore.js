// Penyimpanan task di Supabase (database bersama + Storage untuk lampiran).
// Antarmuka fungsinya sama persis dengan localStore.js. Skema & aturan akses: supabase/schema.sql.
//
// - Requester (tanpa login): hanya createTask (upload lampiran + insert, tanpa membaca balik).
// - Anggota tim (login Google): baca dan ubah langsung; database yang menegakkan aturan,
//   mencatat riwayat, dan membuka/menutup sesi waktu kerja (trigger).

import { STORAGE_MODE } from "../config";
import { newId } from "../lib/images";
import { db } from "./supabaseClient";
import { fromRow, normalizeChecklistItem, normalizeTask, toRow } from "./taskModel";

const BUCKET = "references";
// Task yang belum Finish selalu dimuat semua; task Finish hanya FINISHED_LIMIT yang paling baru selesai.
// Yang lebih lama tetap di database dan bisa ditemukan lewat pencarian (searchTasks).
const FINISHED_LIMIT = 500;
const ACTIVE_LIMIT = 1000; // batas aman (maks baris per permintaan Supabase)
const SEARCH_LIMIT = 50;
const SELECT_TASK = "*, checklist:task_checklist(*), workSessions:work_sessions(status, started_at, ended_at)";

// ─── Pesan error yang bisa dipahami pengguna ────────────────────

function friendlyError(error) {
  const msg = `${error?.message || ""} ${error?.details || ""} ${error?.code || ""}`;
  if (msg.includes("tasks_pic_wajib")) return new Error("Pilih PIC dulu sebelum memindah task dari Request.");
  if (msg.includes("bukan_pic")) return new Error("Hanya PIC task ini, SPV Tim Desain, atau admin yang bisa memulainya.");
  if (msg.includes("tasks_lampiran_maks")) return new Error("Maksimal 5 lampiran per request.");
  if (msg.includes("deadline_wajib")) return new Error("Isi deadline request.");
  if (msg.includes("judul_wajib")) return new Error("Isi judul request.");
  if (msg.includes("data_tidak_valid")) return new Error("Lampiran atau link tidak valid. Muat ulang halaman lalu coba lagi.");
  if (msg.includes("tidak_boleh")) return new Error("Aksi ini tidak diizinkan untuk akunmu.");
  if (msg.includes("task_terhapus")) return new Error("Task ini sudah dihapus. Hanya SPV Tim Desain atau admin yang bisa memulihkannya.");
  // Kolom/tabel/fungsi belum ada = schema.sql versi terbaru belum dijalankan di Supabase.
  if (msg.includes("42703") || msg.includes("42P01") || msg.includes("PGRST200") || msg.includes("PGRST202") || /does not exist|Could not find/.test(msg)) {
    return new Error("Struktur database belum diperbarui. Admin perlu menjalankan ulang supabase/schema.sql di Supabase (SQL Editor → Run).");
  }
  if (msg.includes("PGRST116")) return new Error("Task tidak ditemukan atau kamu tidak punya akses.");
  if (msg.includes("JWT") || msg.includes("PGRST301")) return new Error("Sesi login berakhir. Muat ulang halaman lalu masuk lagi.");
  if (msg.includes("row-level security") || msg.includes("permission denied") || msg.includes("42501")) {
    return new Error("Aksi ini tidak diizinkan untuk akunmu.");
  }
  if (msg.includes("Payload too large") || msg.includes("exceeded the maximum")) return new Error("File terlalu besar (maks 5 MB).");
  if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) return new Error("Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.");
  return new Error(error?.message || "Terjadi kesalahan di server. Coba lagi.");
}

const must = ({ data, error }) => {
  if (error) throw friendlyError(error);
  return data;
};

// ─── Cache & realtime ───────────────────────────────────────────

let cache = null;
let loading = null;
const listeners = new Set();
let channel = null;
let refetchTimer = null;

const notify = () => listeners.forEach((fn) => fn(cache));

async function fetchAll() {
  const [active, finished] = await Promise.all([
    db().from("tasks").select(SELECT_TASK).neq("status", "finish").order("created_at", { ascending: false }).limit(ACTIVE_LIMIT),
    db().from("tasks").select(SELECT_TASK).eq("status", "finish").order("finished_at", { ascending: false }).limit(FINISHED_LIMIT),
  ]);
  cache = [...must(active), ...must(finished)].map(fromRow);
  return cache;
}

// Banyak perubahan berdekatan cukup dibalas satu kali ambil ulang.
function scheduleRefetch() {
  clearTimeout(refetchTimer);
  refetchTimer = setTimeout(() => fetchAll().then(notify).catch(() => {}), 300);
}

const POLL_MS = 60000;

function ensureRealtime() {
  if (channel) return;
  channel = db()
    .channel("tasks-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, scheduleRefetch)
    .on("postgres_changes", { event: "*", schema: "public", table: "task_checklist" }, scheduleRefetch)
    .subscribe();
  // Cadangan bila Realtime terputus: ambil ulang tiap 60 detik selama tab terlihat dan ada yang memakai data.
  setInterval(() => {
    if (listeners.size && document.visibilityState === "visible") fetchAll().then(notify).catch(() => {});
  }, POLL_MS);
}

// Setelah login/keluar: buang cache dan ambil ulang dengan hak akses yang baru.
if (STORAGE_MODE === "supabase") {
  db().auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
      cache = null;
      if (listeners.size) fetchAll().then(notify).catch(() => {});
    }
  });
}

const replaceInCache = (task) => {
  cache = cache ? (cache.some((t) => t.id === task.id) ? cache.map((t) => (t.id === task.id ? task : t)) : [task, ...cache]) : [task];
  notify();
};

// ─── Lampiran ───────────────────────────────────────────────────

async function uploadBlob(path, blob, contentType) {
  must(await db().storage.from(BUCKET).upload(path, blob, { contentType, cacheControl: "31536000", upsert: false }));
  return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// Lampiran draf (punya blob) → objek tersimpan { id, name, size, type, path, url, thumbPath, thumbUrl }.
async function uploadAttachment(taskId, a) {
  const ext = a.type === "pdf" ? "pdf" : "jpg";
  const path = `${taskId}/${a.id}.${ext}`;
  const url = await uploadBlob(path, a.blob, a.type === "pdf" ? "application/pdf" : "image/jpeg");
  let thumbPath = null;
  let thumbUrl = null;
  if (a.thumbBlob) {
    thumbPath = `${taskId}/${a.id}-thumb.jpg`;
    thumbUrl = await uploadBlob(thumbPath, a.thumbBlob, "image/jpeg");
  }
  return { id: a.id, name: a.name, size: a.size, type: a.type, path, url, thumbPath, thumbUrl };
}

const attachmentPaths = (list) => list.flatMap((a) => [a.path, a.thumbPath]).filter(Boolean);

async function removeFiles(paths) {
  if (!paths.length) return;
  // Kalau gagal, task tetap benar; file yatim bisa dibersihkan belakangan.
  await db().storage.from(BUCKET).remove(paths).catch(() => {});
}

// ─── API publik (sama dengan localStore.js) ─────────────────────

export async function listTasks() {
  ensureRealtime();
  if (cache) return cache;
  if (!loading) loading = fetchAll().finally(() => (loading = null));
  return loading;
}

// Analitik rentang pilihan: task yang masuk ATAU selesai di rentang itu (termasuk yang tidak dimuat board).
export async function listTasksBetween(fromIso, toIso) {
  const [byFinish, byCreate] = await Promise.all([
    db().from("tasks").select(SELECT_TASK).is("deleted_at", null).gte("finished_at", fromIso).lt("finished_at", toIso).limit(1000),
    db().from("tasks").select(SELECT_TASK).is("deleted_at", null).gte("created_at", fromIso).lt("created_at", toIso).limit(1000),
  ]);
  const seen = new Set();
  return [...must(byFinish), ...must(byCreate)].filter((r) => !seen.has(r.id) && seen.add(r.id)).map(fromRow);
}

// Cari di database (judul, brief, requester, divisi), untuk task Finish lama yang tidak dimuat di board.
export async function searchTasks(query) {
  // Karakter khusus filter PostgREST/LIKE dibuang; spasi tetap.
  const q = String(query || "").replace(/[,()"'\\*%_:]/g, " ").trim();
  if (q.length < 2) return [];
  const p = `*${q}*`;
  const rows = must(
    await db()
      .from("tasks")
      .select(SELECT_TASK)
      .eq("status", "finish")
      .is("deleted_at", null)
      .or(`title.ilike.${p},description.ilike.${p},requester_name.ilike.${p},division.ilike.${p}`)
      .order("finished_at", { ascending: false })
      .limit(SEARCH_LIMIT)
  );
  return rows.map(fromRow);
}

export async function getTask(id) {
  const cached = cache?.find((t) => t.id === id);
  if (cached) return cached;
  const row = must(await db().from("tasks").select(SELECT_TASK).eq("id", id).maybeSingle());
  return row ? fromRow(row) : null;
}

export function subscribe(fn) {
  listeners.add(fn);
  ensureRealtime();
  return () => listeners.delete(fn);
}

// Requester mengirim request. Requester tidak bisa membaca tabel, jadi yang dikembalikan
// adalah isian yang dikirim (dipakai halaman "Request sudah masuk").
export async function createTask(input) {
  const id = newId();
  const uploaded = [];
  for (const a of input.attachments || []) uploaded.push(await uploadAttachment(id, a));
  const task = normalizeTask({ ...input, id, attachments: uploaded, status: "request", pic: null });
  const { title, category, division, requesterName, description, dueDate, attachments, referenceLinks } = task;
  must(await db().from("tasks").insert(toRow({ id, title, category, division, requesterName, description, dueDate, attachments, referenceLinks })));
  return task;
}

// Bantuan ke Tim Desain dari kartu board tim (9 Des 2026): lampiran diunggah ke folder task, lalu satu RPC membuat
// task desain + catatan bantuan di kartu peminta (minta_bantuan_desain). Peminta (mis. Prodev) tidak bisa membaca task desain.
export async function createHelpTask(cardId, input) {
  const id = newId();
  const uploaded = [];
  for (const a of input.attachments || []) uploaded.push(await uploadAttachment(id, a));
  const t = normalizeTask({ ...input, id, attachments: uploaded, status: "request", pic: null });
  try {
    must(await db().rpc("minta_bantuan_desain", {
      p_card: cardId,
      p_task: { id, title: t.title, category: t.category, division: t.division, requester_name: t.requesterName, description: t.description, due_date: t.dueDate || null, attachments: t.attachments, reference_links: t.referenceLinks },
    }));
  } catch (e) {
    await removeFiles(attachmentPaths(uploaded));
    throw e;
  }
  return t;
}

// Perubahan dari tim. patch: objek field baru, atau fungsi (task) => objek field baru.
// Aturan pindah kolom (PIC dilepas, waktu mulai/selesai, sesi kerja) dijalankan trigger database.
export async function updateTask(id, patch) {
  const current = await getTask(id);
  if (!current) throw new Error("Task tidak ditemukan. Mungkin sudah dihapus.");
  const changes = typeof patch === "function" ? patch(current) : patch;
  must(await db().from("tasks").update(toRow(changes)).eq("id", id).select("id").single());
  // Baca ulang terpisah: sesi waktu kerja dibuat trigger SETELAH update, jadi tidak ikut terbaca di permintaan yang sama.
  const updated = fromRow(must(await db().from("tasks").select(SELECT_TASK).eq("id", id).single()));
  replaceInCache(updated);
  if (changes.attachments) {
    const kept = new Set(attachmentPaths(updated.attachments));
    await removeFiles(attachmentPaths(current.attachments).filter((p) => !kept.has(p)));
  }
  return updated;
}

// ─── Penanda "sudah dilihat" per akun (badge Baru) ──────────────

export async function listReads(email) {
  const rows = must(await db().from("task_reads").select("task_id").eq("member_email", email));
  return rows.map((r) => r.task_id);
}

export async function markRead(taskId, email) {
  must(await db().from("task_reads").upsert({ task_id: taskId, member_email: email }, { onConflict: "task_id,member_email", ignoreDuplicates: true }));
}

// Tim menambah lampiran ke task (maks 5); file di-upload dulu, lalu daftar lampiran disimpan.
export async function addAttachments(taskId, drafts) {
  const current = await getTask(taskId);
  if (!current) throw new Error("Task tidak ditemukan. Mungkin sudah dihapus.");
  if (current.attachments.length + drafts.length > 5) throw new Error("Maksimal 5 lampiran per task.");
  const uploaded = [];
  for (const a of drafts) uploaded.push(await uploadAttachment(taskId, a));
  try {
    return await updateTask(taskId, (t) => ({ attachments: [...t.attachments, ...uploaded] }));
  } catch (e) {
    await removeFiles(attachmentPaths(uploaded));
    throw e;
  }
}

// Hapus satu lampiran (file di Storage ikut dihapus oleh updateTask).
export const removeAttachment = (taskId, attachmentId) =>
  updateTask(taskId, (t) => ({ attachments: t.attachments.filter((a) => a.id !== attachmentId) }));

export async function listHistory(taskId) {
  const rows = must(await db().from("task_history").select("*").eq("task_id", taskId).order("created_at", { ascending: false }).limit(200));
  return rows.map((r) => ({ id: String(r.id), createdAt: r.created_at, actorName: r.actor_name, actorEmail: r.actor_email, action: r.action, changes: r.changes || [] }));
}

// Semua riwayat lintas task (halaman Audit admin), terbaru dulu.
export async function listAllHistory(limit = 500) {
  const rows = must(await db().from("task_history").select("*, task:tasks(title, deleted_at)").order("created_at", { ascending: false }).limit(limit));
  return rows.map((r) => ({
    id: String(r.id), taskId: r.task_id, taskTitle: r.task?.title || "(task tidak ditemukan)", taskDeleted: !!r.task?.deleted_at,
    createdAt: r.created_at, actorName: r.actor_name, actorEmail: r.actor_email, action: r.action, changes: r.changes || [],
  }));
}

// ─── Checklist: setiap aksi hanya mengubah satu item ────────────

function setChecklist(taskId, fn) {
  const task = cache?.find((t) => t.id === taskId);
  if (!task) return;
  replaceInCache({ ...task, checklist: fn(task.checklist).sort((a, b) => a.position - b.position) });
}

export async function addChecklistItem(taskId, text, assignee) {
  const task = await getTask(taskId);
  const position = task ? Math.max(-1, ...task.checklist.map((c) => c.position)) + 1 : 0;
  const row = must(await db().from("task_checklist").insert({ task_id: taskId, text, assignee, position }).select().single());
  setChecklist(taskId, (list) => [...list, normalizeChecklistItem(row)]);
}

export async function updateChecklistItem(taskId, itemId, changes) {
  const row = must(await db().from("task_checklist").update(changes).eq("id", itemId).select().single());
  setChecklist(taskId, (list) => list.map((c) => (c.id === itemId ? normalizeChecklistItem(row) : c)));
}

export async function removeChecklistItem(taskId, itemId) {
  must(await db().from("task_checklist").delete().eq("id", itemId));
  setChecklist(taskId, (list) => list.filter((c) => c.id !== itemId));
}
