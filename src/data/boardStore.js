// Penyimpanan board umum.
// - Mode Supabase: tabel board (lihat boardModel.js). Database menegakkan akses (board_access), mencatat riwayat (trigger),
//   dan mewajibkan alasan di kolom Tertahan. Aplikasi membaca dan mengirim.
// - Mode uji coba: localStorage infarm_boards_v1, diisi data dummy Tim Prodev (boardDummy.js) saat pertama dibuka.
// Komponen membaca lewat useBoards(), mengubah lewat fungsi di file ini.

import { STORAGE_MODE } from "../config";
import { newId } from "../lib/images";
import { localMember } from "./auth";
import { boardAccess, normalizeBoard, normalizeCard } from "./boardModel";
import { DUMMY_PRODEV, DUMMY_TEMPLATES } from "./boardDummy";
import { db } from "./supabaseClient";

const remote = STORAGE_MODE === "supabase";
const LOCAL_KEY = "infarm_boards_v1";
const POLL_MS = 60000;
const CARD_SELECT = "*, subtasks(*), comments:card_comments(*), history:card_history(*)";

function friendly(error) {
  const msg = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`;
  if (msg.includes("alasan_wajib")) return new Error("Tulis alasannya dulu untuk kolom ini.");
  if (msg.includes("cards_tutup_beralasan")) return new Error("Tulis alasan menutup kartu.");
  if (msg.includes("kolom_salah")) return new Error("Kolom itu tidak ada di board ini.");
  if (msg.includes("judul_wajib")) return new Error("Isi butuh bantuan apa.");
  if (msg.includes("42P01") || msg.includes("PGRST200") || msg.includes("PGRST205") || msg.includes("PGRST202") || /does not exist|Could not find/.test(msg)) {
    return new Error("Struktur database belum diperbarui. Admin perlu menjalankan ulang supabase/schema.sql di Supabase (SQL Editor → Run).");
  }
  if (msg.includes("tidak_boleh") || msg.includes("PGRST116") || msg.includes("row-level security") || msg.includes("permission denied") || msg.includes("42501")) {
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

let cache = null; // { divisions, boards, cards }
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(cache));

// ─── Mode uji coba ──────────────────────────────────────────────

const DAY = 86400000;
const agoIso = (days) => new Date(Date.now() - days * DAY).toISOString();
const ymdIn = (days) => {
  const d = new Date(Date.now() + days * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const LOCAL_COLUMNS = [
  ["Usulan", "belum", false], ["Riset", "berjalan", false], ["Vendor & sampling", "berjalan", false], ["Uji & izin", "berjalan", false],
  ["Persiapan launching", "berjalan", false], ["Tertahan", "tertahan", true], ["Launching", "selesai", false],
];
const DIVISIONS = [
  ["marketing", "Marketing"], ["product-development", "Product Development"], ["sales", "Sales"],
  ["supply-chain", "Supply Chain"], ["finance", "Finance, Tax & Accounting"], ["hrd-ga", "HRD-GA"],
].map(([id, name], i) => ({ id, name, position: i + 1 }));

function seedLocal() {
  const boardId = "local-prodev";
  const columns = LOCAL_COLUMNS.map(([name, group, reason], i) => ({ id: `col-${i + 1}`, board_id: boardId, name, position: i + 1, status_group: group, reason_required: reason }));
  const colId = (name) => columns.find((c) => c.name === name).id;
  const board = {
    id: boardId, slug: "prodev", division_id: "product-development", name: "Tim Prodev", description: "Satu kartu = satu produk. Tahapan khusus produk ada di subtask.",
    role_default: "prodev", card_label: "Produk", first_label: "Usulan produk", features: { subtask: true, tamu: true, bantuan: true }, position: 1,
    columns, templates: Object.entries(DUMMY_TEMPLATES).map(([name, items], i) => ({ id: `tpl-${i}`, name, items })), members: [],
  };
  const help = [];
  const cards = DUMMY_PRODEV.map((c) => {
    const history = [{ id: newId(), action: "dibuat", actor_name: c.pic, detail: { column: "Usulan" }, created_at: agoIso(c.createdAgo) }];
    c.moves.forEach((m) => history.push({ id: newId(), action: "dipindah", actor_name: c.pic, detail: { from: m.from, to: m.to, from_id: colId(m.from), to_id: colId(m.to), reason: m.reason }, created_at: agoIso(m.ago) }));
    c.subtasks.filter((s) => s.done).forEach((s) => history.push({ id: newId(), action: "subtask_selesai", actor_name: s.pic, detail: { title: s.title, pic: s.pic, due: ymdIn(s.due) }, created_at: agoIso(s.doneAgo) }));
    if (c.closed) history.push({ id: newId(), action: "ditutup", actor_name: c.pic, detail: { kind: c.closed, reason: c.closedReason }, created_at: agoIso(c.closedAgo) });
    if (c.help) {
      help.push({ id: c.help.id, card_id: c.id, target: c.help.target, title: c.help.title, due_date: ymdIn(c.help.due), created_by_name: c.pic, created_at: agoIso(c.help.ago), status: "request", status_group: "belum", pic: null });
      history.push({ id: newId(), action: "bantuan_diminta", actor_name: c.pic, detail: { target: c.help.target, title: c.help.title }, created_at: agoIso(c.help.ago) });
    }
    return {
      id: c.id, board_id: boardId, column_id: colId(c.column), title: c.title, description: c.description, category: c.category, requested_by: c.requestedBy,
      pic: c.pic, target_date: ymdIn(c.target), position: c.position, column_since: agoIso(c.columnSinceAgo), hold_reason: c.hold,
      closed: c.closed, closed_reason: c.closedReason, closed_at: c.closed ? agoIso(c.closedAgo) : null, created_at: agoIso(c.createdAgo), updated_at: agoIso(c.columnSinceAgo),
      subtasks: c.subtasks.map((s) => ({ id: s.id, column_id: colId(s.column), title: s.title, pic: s.pic, due_date: ymdIn(s.due), done: s.done, done_at: s.done ? agoIso(s.doneAgo) : null, position: s.pos })),
      comments: c.comments.map((m, i) => ({ id: `${c.id}-c${i}`, author_name: m.name, body: m.body, created_at: agoIso(m.ago) })),
      history,
    };
  });
  return { divisions: DIVISIONS, boards: [board], cards, help };
}
const readLocalRaw = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || "null");
    if (raw && Array.isArray(raw.boards)) return { help: [], ...raw };
  } catch {}
  const seeded = seedLocal();
  localStorage.setItem(LOCAL_KEY, JSON.stringify(seeded));
  return seeded;
};
const toCache = (raw) => ({
  divisions: raw.divisions,
  boards: raw.boards.map(normalizeBoard),
  cards: raw.cards.filter((c) => !c.deleted_at).map(normalizeCard),
});
function writeLocal(raw) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(raw));
  cache = toCache(raw);
  notify();
}
function localEdit(cardId, fn) {
  const m = localMember();
  const raw = readLocalRaw();
  const card = raw.cards.find((c) => c.id === cardId);
  const board = raw.boards.find((b) => b.id === card?.board_id);
  if (!card || boardAccess(normalizeBoard(board), m) !== "edit") throw new Error("Aksi ini tidak diizinkan untuk akunmu.");
  const log = (action, detail) => card.history.push({ id: newId(), action, actor_name: m.name, detail, created_at: new Date().toISOString() });
  const result = fn(card, board, log, m, raw);
  card.updated_at = new Date().toISOString();
  writeLocal(raw);
  return result;
}

// ─── Baca ───────────────────────────────────────────────────────

async function fetchAll() {
  if (!remote) {
    cache = toCache(readLocalRaw());
    return cache;
  }
  const [divisions, boards, cards] = await Promise.all([
    db().from("divisions").select("*").order("position").then(must),
    db().from("boards").select("*, columns:board_columns(*), templates:board_templates(*), members:board_members(*)").order("position").then(must),
    db().from("cards").select(CARD_SELECT).is("deleted_at", null).order("position").limit(2000).then(must),
  ]);
  cache = { divisions, boards: boards.map(normalizeBoard), cards: cards.map(normalizeCard) };
  return cache;
}
// Satu permintaan berjalan sekaligus: halaman yang membuka bersamaan memakai hasil yang sama (tidak memuat dobel).
let inflight = null;
export const loadBoards = () => {
  if (cache) return Promise.resolve(cache);
  if (!inflight) inflight = fetchAll().finally(() => { inflight = null; });
  return inflight;
};

let channel = null;
let timer = null;
const refetch = () => {
  clearTimeout(timer);
  timer = setTimeout(() => fetchAll().then(notify).catch(() => {}), 300);
};
function ensureRealtime() {
  if (!remote || channel) return;
  channel = db().channel("board-changes");
  ["cards", "subtasks", "card_comments", "card_help"].forEach((table) => channel.on("postgres_changes", { event: "*", schema: "public", table }, refetch));
  channel.subscribe();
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
} else if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => e.key === LOCAL_KEY && fetchAll().then(notify));
}
export function subscribeBoards(fn) {
  listeners.add(fn);
  ensureRealtime();
  return () => listeners.delete(fn);
}
const reload = async () => {
  await fetchAll();
  notify();
};

// ─── Kartu ──────────────────────────────────────────────────────

const cardRow = (f) => ({
  title: f.title?.trim(),
  description: (f.description || "").trim(),
  category: (f.category || "").trim(),
  requested_by: (f.requestedBy || "").trim(),
  pic: f.pic || null,
  target_date: f.targetDate || null,
});

// Kartu baru di kolom pertama; subtask diisi dari template (kolom dicocokkan dari nama), PIC = PIC kartu.
export async function createCard(board, fields, templateName) {
  if (!fields.title?.trim()) throw new Error("Isi nama kartu.");
  const first = board.columns[0];
  const tpl = board.templates.find((t) => t.name === templateName);
  const subs = (tpl?.items || []).map((it, i) => ({ column_id: board.columns.find((c) => c.name === it.column)?.id || null, title: it.title, pic: fields.pic || null, position: i + 1 }));
  if (!remote) {
    const m = localMember();
    if (boardAccess(board, m) !== "edit") throw new Error("Aksi ini tidak diizinkan untuk akunmu.");
    const raw = readLocalRaw();
    const now = new Date().toISOString();
    const id = newId();
    raw.cards.push({
      id, board_id: board.id, column_id: first.id, ...cardRow(fields), position: Date.now(), column_since: now, created_at: now, updated_at: now, created_by: m.email,
      subtasks: subs.map((s) => ({ ...s, id: newId(), done: false })), comments: [],
      history: [{ id: newId(), action: "dibuat", actor_name: m.name, detail: { column: first.name }, created_at: now }],
    });
    writeLocal(raw);
    return id;
  }
  const row = must(await db().from("cards").insert({ board_id: board.id, column_id: first.id, position: Date.now() / 1000, ...cardRow(fields) }).select("id").single());
  if (subs.length) must(await db().from("subtasks").insert(subs.map((s) => ({ ...s, card_id: row.id }))));
  await reload();
  return row.id;
}

export async function updateCard(card, fields) {
  if (!fields.title?.trim()) throw new Error("Isi nama kartu.");
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      const row = cardRow(fields);
      const changes = Object.keys(row).filter((k) => (c[k] ?? null) !== (row[k] ?? null)).map((k) => ({ field: k, before: c[k] ?? null, after: row[k] }));
      Object.assign(c, row);
      if (changes.length) log("diubah", { changes });
    });
  }
  must(await db().from("cards").update(cardRow(fields)).eq("id", card.id).select("id").single());
  await reload();
}

export async function moveCard(card, column, holdReason) {
  if (column.reasonRequired && !holdReason?.trim()) throw new Error("Tulis alasannya dulu untuk kolom ini.");
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      const from = b.columns.find((x) => x.id === c.column_id);
      log("dipindah", { from: from?.name, to: column.name, from_id: c.column_id, to_id: column.id, reason: column.reasonRequired ? holdReason.trim() : null });
      c.column_id = column.id;
      c.column_since = new Date().toISOString();
      c.hold_reason = column.reasonRequired ? holdReason.trim() : null;
    });
  }
  must(await db().from("cards").update({ column_id: column.id, hold_reason: column.reasonRequired ? holdReason.trim() : null }).eq("id", card.id).select("id").single());
  await reload();
}

export async function closeCard(card, kind, reason) {
  if (!reason?.trim()) throw new Error("Tulis alasan menutup kartu.");
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      Object.assign(c, { closed: kind, closed_reason: reason.trim(), closed_at: new Date().toISOString() });
      log("ditutup", { kind, reason: reason.trim() });
    });
  }
  must(await db().from("cards").update({ closed: kind, closed_reason: reason.trim() }).eq("id", card.id).select("id").single());
  await reload();
}

export async function reopenCard(card) {
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      Object.assign(c, { closed: null, closed_reason: null, closed_at: null });
      log("dibuka_lagi", {});
    });
  }
  must(await db().from("cards").update({ closed: null }).eq("id", card.id).select("id").single());
  await reload();
}

export async function archiveCard(card) {
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      c.deleted_at = new Date().toISOString();
      log("dihapus", {});
    });
  }
  must(await db().from("cards").update({ deleted_at: new Date().toISOString() }).eq("id", card.id).select("id").single());
  await reload();
}

// ─── Subtask ────────────────────────────────────────────────────

const subRow = (f) => ({ title: f.title?.trim(), pic: f.pic || null, due_date: f.dueDate || null, column_id: f.columnId || null });

export async function addSubtask(card, fields) {
  if (!fields.title?.trim()) throw new Error("Isi nama subtask.");
  const position = Math.max(0, ...card.subtasks.map((s) => s.position)) + 1;
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      c.subtasks.push({ id: newId(), ...subRow(fields), done: false, position });
      log("subtask_ditambah", { title: fields.title.trim(), pic: fields.pic, due: fields.dueDate });
    });
  }
  must(await db().from("subtasks").insert({ card_id: card.id, position, ...subRow(fields) }));
  await reload();
}

export async function updateSubtask(card, sub, fields) {
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      const s = c.subtasks.find((x) => x.id === sub.id);
      if ("done" in fields) {
        s.done = fields.done;
        s.done_at = fields.done ? new Date().toISOString() : null;
        log(fields.done ? "subtask_selesai" : "subtask_dibuka", { title: s.title, pic: s.pic, due: s.due_date });
      } else {
        Object.assign(s, subRow({ ...{ title: s.title, pic: s.pic, dueDate: s.due_date, columnId: s.column_id }, ...fields }));
        log("subtask_diubah", { title: s.title, pic: s.pic, due: s.due_date });
      }
    });
  }
  const patch = "done" in fields ? { done: fields.done } : subRow({ title: sub.title, pic: sub.pic, dueDate: sub.dueDate, columnId: sub.columnId, ...fields });
  must(await db().from("subtasks").update(patch).eq("id", sub.id).select("id").single());
  await reload();
}

export async function deleteSubtask(card, sub) {
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      c.subtasks = c.subtasks.filter((x) => x.id !== sub.id);
      log("subtask_dihapus", { title: sub.title });
    });
  }
  must(await db().from("subtasks").delete().eq("id", sub.id));
  await reload();
}

// ─── Komentar & bantuan ─────────────────────────────────────────

export async function addComment(card, body) {
  if (!body?.trim()) throw new Error("Tulis komentarnya dulu.");
  if (!remote) {
    const m = localMember();
    const raw = readLocalRaw();
    const c = raw.cards.find((x) => x.id === card.id);
    const board = normalizeBoard(raw.boards.find((b) => b.id === c.board_id));
    if (!["edit", "comment"].includes(boardAccess(board, m))) throw new Error("Aksi ini tidak diizinkan untuk akunmu.");
    c.comments.push({ id: newId(), author_email: m.email, author_name: m.name, body: body.trim(), created_at: new Date().toISOString() });
    writeLocal(raw);
    return;
  }
  must(await db().from("card_comments").insert({ card_id: card.id, body: body.trim() }));
  await reload();
}

// target: "desain" (request di board Tim Desain) atau slug board lain.
export async function requestHelp(card, { target, title, detail, dueDate }) {
  if (!title?.trim()) throw new Error("Isi butuh bantuan apa.");
  if (!remote) {
    localEdit(card.id, (c, b, log, m, raw) => {
      raw.help.push({ id: newId(), card_id: c.id, target, title: title.trim(), due_date: dueDate || null, created_by_name: m.name, created_at: new Date().toISOString(), status: "request", status_group: "belum", pic: null });
      log("bantuan_diminta", { target, title: title.trim() });
    });
    return;
  }
  must(await db().rpc("minta_bantuan", { p_card: card.id, p_target: target, p_title: title.trim(), p_detail: (detail || "").trim(), p_due: dueDate || null }));
  await reload();
}

// Status bantuan untuk beberapa kartu sekaligus: [{ id, cardId, target, title, dueDate, createdByName, createdAt, status, group, pic }].
export async function helpStatus(cardIds) {
  if (!cardIds.length) return [];
  const map = (h) => ({ id: h.id, cardId: h.card_id, target: h.target, title: h.title, dueDate: h.due_date, createdByName: h.created_by_name, createdAt: h.created_at, status: h.status, group: h.status_group, pic: h.pic });
  if (!remote) return readLocalRaw().help.filter((h) => cardIds.includes(h.card_id)).map(map);
  return must(await db().rpc("status_bantuan", { p_cards: cardIds })).map(map);
}
