// Penyimpanan board umum.
// - Mode Supabase: tabel board (lihat boardModel.js). Database menegakkan akses (board_access), mencatat riwayat (trigger),
//   dan mewajibkan alasan di kolom Tertahan. Aplikasi membaca dan mengirim.
// - Mode uji coba: localStorage infarm_boards_v1, diisi data dummy Tim Prodev (boardDummy.js) saat pertama dibuka.
// Komponen membaca lewat useBoards(), mengubah lewat fungsi di file ini.

import { LOCAL_SPV, LOCAL_TEAMS, STORAGE_MODE } from "../config";
import { addLocalAnggota, readLocalMembers, readLocalMembersRaw, setLocalActive } from "./members";
import { newId } from "../lib/images";
import { localMember } from "./auth";
import { boardAccess, canCheckSubtask, cardAccess, cardVisibleTo, moveBlockers, normalizeBoard, normalizeCard, privateVisible, resolveCategory, spvSeesOwner } from "./boardModel";
import { withAccess } from "../lib/roles";
import { DUMMY_PRODEV, DUMMY_TEMPLATES } from "./boardDummy";
import { db } from "./supabaseClient";
import { createTask as createLocalTask, listTasks as listLocalTasks } from "./localStore";
import { createHelpTask } from "./supabaseStore";
import { logLocalSetting } from "./settingsLog";
import { dbOutdated } from "../lib/errors";

const remote = STORAGE_MODE === "supabase";
const LOCAL_KEY = "infarm_boards_v1";
const POLL_MS = 60000;
const CARD_SELECT = "*, subtasks(*), comments:card_comments(*), history:card_history(*)";

function friendly(error) {
  const msg = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`;
  if (msg.includes("alasan_wajib")) return new Error("Tulis alasannya dulu untuk kolom ini.");
  if (msg.includes("cards_tutup_beralasan")) return new Error("Tulis alasan menutup kartu.");
  if (msg.includes("kolom_salah")) return new Error("Kolom itu tidak ada di board ini.");
  if (msg.includes("subtask_belum_selesai")) return new Error("Masih ada subtask di tahap ini yang belum selesai. Selesaikan atau hapus dulu sebelum pindah.");
  if (msg.includes("pic_wajib")) return new Error("Pilih PIC subtask.");
  if (msg.includes("tahap_belum")) return new Error("Subtask ini ada di tahap yang belum dicapai kartu. Pindahkan kartu ke tahap itu dulu, baru tandai selesai.");
  if (msg.includes("pribadi_pemilik")) return new Error("Tugas pribadi hanya bisa dibuat untuk diri sendiri.");
  if (msg.includes("pribadi_tetap")) return new Error("Status pribadi kartu tidak bisa diubah.");
  if (msg.includes("pribadi_tamu")) return new Error("Tugas pribadi tidak bisa diberi tamu.");
  if (msg.includes("pribadi_pic")) return new Error("PIC subtask tugas pribadi hanya pemiliknya.");
  if (msg.includes("pribadi_bantuan")) return new Error("Tugas pribadi tidak bisa meminta bantuan tim lain.");
  if (msg.includes("tempat_salah")) return new Error("Pilih board tim tempat Anda menjadi anggota.");
  if (msg.includes("sudah_anggota")) return new Error("Email ini sudah terdaftar dan sudah menjadi anggota tim yang dipilih.");
  if (msg.includes("judul_wajib")) return new Error("Isi butuh bantuan apa.");
  if (msg.includes("slug_dipakai") || (msg.includes("23505") && msg.includes("boards_slug"))) return new Error("Nama board itu sudah dipakai. Pakai nama lain.");
  if (msg.includes("kolom_berisi")) return new Error("Kolom yang dihapus masih berisi kartu. Pindahkan kartunya dulu (termasuk kartu di Arsip).");
  if (msg.includes("kolom_minimal")) return new Error("Board butuh minimal 2 kolom.");
  if (msg.includes("kolom_kembar") || msg.includes("board_columns_board_id_name_key")) return new Error("Nama kolom tidak boleh sama.");
  if (msg.includes("nama_wajib")) return new Error("Isi nama dulu.");
  if (msg.includes("board_desain_tidak_ada")) return dbOutdated(msg);
  if (msg.includes("board_desain")) return new Error("Board Tim Desain tidak bisa dihapus.");
  if (msg.includes("tim_wajib")) return new Error("Pilih minimal satu tim.");
  if (msg.includes("email_tidak_valid")) return new Error("Isi Gmail yang benar, contoh nama@gmail.com.");
  if (msg.includes("sudah_terdaftar")) return new Error("Email ini sudah terdaftar dengan peran lain. Hubungi Admin.");
  if (msg.includes("board_templates_board_id_name_key") || msg.includes("board_templates_nama_unik")) return new Error("Nama kategori itu sudah ada.");
  if (msg.includes("kategori_wajib")) return new Error("Pilih kategori: board ini mewajibkan kategori.");
  if (msg.includes("kategori_tidak_ada")) return new Error("Kategori itu tidak ada di daftar board ini. Admin atau SPV bisa menambahkannya di Atur board.");
  if (msg.includes("kategori_dipakai")) return new Error("Kategori ini masih dipakai kartu (termasuk arsip), jadi tidak bisa dihapus. Ganti namanya saja.");
  if (msg.includes("23503") && msg.includes("cards")) return new Error("Board ini masih berisi kartu, jadi tidak bisa dihapus.");
  if (msg.includes("42P01") || msg.includes("PGRST200") || msg.includes("PGRST205") || msg.includes("PGRST202") || /does not exist|Could not find/.test(msg)) {
    return dbOutdated(msg);
  }
  if (msg.includes("tidak_boleh") || msg.includes("PGRST116") || msg.includes("row-level security") || msg.includes("permission denied") || msg.includes("42501")) {
    return new Error("Akun ini tidak punya akses untuk tindakan ini.");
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

function localPlan(columns, currentId, sinceAgo, closed) {
  const cur = columns.find((c) => c.id === currentId);
  if (!cur || closed) return {};
  const plan = {};
  columns.filter((c) => c.position >= cur.position && ["belum", "berjalan"].includes(c.status_group)).forEach((c) => {
    const k = c.position - cur.position;
    plan[c.id] = { start: ymdIn(-sinceAgo + k * 21), end: ymdIn(-sinceAgo + k * 21 + 20) };
  });
  return plan;
}

function seedLocal() {
  const boardId = "local-prodev";
  const columns = LOCAL_COLUMNS.map(([name, group, reason], i) => ({ id: `col-${i + 1}`, board_id: boardId, name, position: i + 1, status_group: group, reason_required: reason }));
  const colId = (name) => columns.find((c) => c.name === name).id;
  const board = {
    id: boardId, slug: "prodev", division_id: "product-development", name: "Tim Prodev", description: "Satu kartu = satu produk. Tahapan khusus produk ada di subtask.",
    role_default: null, card_label: "Produk", first_label: "Usulan produk", features: { subtask: true, tamu: true, bantuan: true }, position: 1,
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
      // Contoh jadwal: 2 dari 3 subtask punya tanggal mulai; rencana tahap 3 minggu per tahap mulai dari kolom sekarang.
      stage_plan: localPlan(columns, colId(c.column), c.columnSinceAgo, c.closed),
      subtasks: c.subtasks.map((s, i) => ({ id: s.id, column_id: colId(s.column), title: s.title, pic: s.pic, start_date: i % 3 !== 2 ? ymdIn(s.due - 3 - (i % 6)) : null, due_date: ymdIn(s.due), done: s.done, done_at: s.done ? agoIso(s.doneAgo) : null, position: s.pos })),
      comments: c.comments.map((m, i) => ({ id: `${c.id}-c${i}`, author_name: m.name, body: m.body, created_at: agoIso(m.ago) })),
      history,
    };
  });
  return migrateLocalCategories(migrateLocal({ divisions: DIVISIONS, boards: [board], cards, help }));
}

// Kategori per board (11 Des 2026) di mode uji coba, sekali saja (raw.kat1): padanan bagian migrasi di schema.sql.
// Kategori yang diketik di kartu masuk ke daftar board-nya; urutan diberi nomor; Prodev mewajibkan kategori; contoh Content Creator.
function migrateLocalCategories(raw) {
  if (raw.kat1) return raw;
  raw.boards.forEach((b) => {
    if (b.kind === "desain") return;
    b.templates = b.templates || [];
    if (b.slug === "content-creator" && !b.templates.length) {
      b.templates.push(
        { id: newId(), name: "Reels", items: [{ column: "Ide", title: "Tulis naskah dan shot list" }, { column: "Dikerjakan", title: "Shooting" }, { column: "Dikerjakan", title: "Editing dan caption" }] },
        { id: newId(), name: "Feed", items: [] },
        { id: newId(), name: "Story", items: [] },
      );
    }
    raw.cards.filter((c) => c.board_id === b.id).forEach((c) => {
      const v = (c.category || "").trim();
      if (!v) return;
      let t = b.templates.find((x) => x.name.toLowerCase() === v.toLowerCase());
      if (!t) b.templates.push((t = { id: newId(), name: v, items: [], position: 1000 }));
      c.category = t.name;
    });
    b.templates = b.templates.slice().sort((x, y) => (x.position || 0) - (y.position || 0) || x.name.localeCompare(y.name, "id")).map((t, i) => ({ ...t, position: i + 1 }));
    if (b.slug === "prodev" && b.features && b.features.kategori_wajib === undefined) b.features = { ...b.features, kategori_wajib: true };
  });
  raw.kat1 = true;
  return raw;
}

// Peran v9 (8 Des 2026) di mode uji coba: board "desain" (Tim Desain), board contoh Content Creator,
// keanggotaan dari peran lama / LOCAL_TEAMS, SPV per divisi dari LOCAL_SPV. Sekali saja (raw.v9).
function migrateLocal(raw) {
  if (raw.v9) return raw;
  const legacy = readLocalMembersRaw();
  if (!raw.boards.some((b) => b.slug === "desain")) {
    raw.boards.unshift({ id: "local-desain", slug: "desain", kind: "desain", division_id: "marketing", name: "Tim Desain", description: "Request → On Progress → Delay → Finish, dengan form request publik.", role_default: null, card_label: "Task", first_label: "Request", features: { bantuan: true }, position: 0, columns: [], templates: [], members: [] });
  }
  if (!raw.boards.some((b) => b.slug === "content-creator")) {
    const id = "local-konten";
    const columns = [["Ide", "belum", false], ["Dikerjakan", "berjalan", false], ["Tertahan", "tertahan", true], ["Selesai", "selesai", false]]
      .map(([name, group, reason], i) => ({ id: `kcol-${i + 1}`, board_id: id, name, position: i + 1, status_group: group, reason_required: reason }));
    raw.boards.push({ id, slug: "content-creator", division_id: "marketing", name: "Tim Content Creator", description: "Satu kartu = satu konten.", role_default: null, card_label: "Konten", first_label: "Konten baru", features: { subtask: true, tamu: true, bantuan: true }, position: 2, columns, templates: [], members: [] });
    const card = (cid, title, col, pic, target, subs) => ({ id: cid, board_id: id, column_id: `kcol-${col}`, title, description: "", category: "Reels", pic, target_date: ymdIn(target), position: 1, column_since: agoIso(2), hold_reason: col === 3 ? "Menunggu sampel produk dari Prodev" : null, closed: null, created_at: agoIso(5), updated_at: agoIso(2),
      subtasks: subs.map(([t, p, due, done], i) => ({ id: `${cid}-s${i}`, column_id: `kcol-${col}`, title: t, pic: p, due_date: ymdIn(due), done, done_at: done ? agoIso(1) : null, position: i + 1 })), comments: [], history: [{ id: `${cid}-h`, action: "dibuat", actor_name: pic, detail: { column: "Ide" }, created_at: agoIso(5) }] });
    raw.cards.push(
      card("konten-1", "Reels promo pupuk organik", 2, "Arum", 2, [["Tulis skrip", "Arum", 0, false], ["Ambil video", "Konten 1", 2, false]]),
      card("konten-2", "Unboxing Polybag Premium", 2, "Konten 1", 4, [["Edit video unboxing", "Arum", 4, false]]),
      card("konten-3", "Kalender konten Januari", 1, "Konten 1", 12, [["Daftar tema mingguan", "Konten 1", 6, false]]),
      card("konten-4", "Testimoni petani cabai", 3, "Konten 1", 7, []),
    );
  }
  const addMember = (slug, email) => {
    const b = raw.boards.find((x) => x.slug === slug);
    if (b && !b.members.some((m) => m.email === email)) b.members.push({ email, access: "anggota" });
  };
  Object.entries(LOCAL_TEAMS).forEach(([slug, emails]) => emails.forEach((e) => legacy.some((m) => m.email === e) && addMember(slug, e)));
  legacy.forEach((m) => {
    if (m.role === "designer") addMember("desain", m.email);
    if (m.role === "prodev") addMember("prodev", m.email);
  });
  raw.boards.forEach((b) => { b.role_default = null; });
  raw.divisions = raw.divisions.map((d) => ({ ...d, spv_email: d.spv_email ?? d.spvEmail ?? LOCAL_SPV[d.id] ?? (d.id === "marketing" ? legacy.find((m) => m.role === "spv_desain")?.email : null) ?? null }));
  raw.v9 = true;
  return raw;
}
const readLocalRaw = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || "null");
    if (raw && Array.isArray(raw.boards)) {
      if (!raw.v9 || !raw.kat1) {
        const next = migrateLocalCategories(raw.v9 ? { help: [], ...raw } : migrateLocal({ help: [], ...raw }));
        localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
        return next;
      }
      // 12 Des 2026: kartu di board 'pribadi' ditandai milik pemiliknya (padanan migrasi schema.sql).
      raw.boards.filter((b) => b.kind === "pribadi").forEach((b) => raw.cards.forEach((c) => { if (c.board_id === b.id && !c.private_owner) c.private_owner = b.owner_email; }));
      return { help: [], ...raw };
    }
  } catch {}
  const seeded = seedLocal();
  localStorage.setItem(LOCAL_KEY, JSON.stringify(seeded));
  return seeded;
};
const spvOfRaw = (raw, divisionId) => raw.divisions.find((d) => d.id === divisionId)?.spv_email || null;
const normLocalBoard = (raw, board) => normalizeBoard({ ...board, spvEmail: spvOfRaw(raw, board.division_id) });

// Akun mode uji coba beserta tim dan divisi SPV-nya (untuk localStore/taskModel: isDesignLead, dll.).
export function localAccess(member) {
  if (!member) return member;
  const c = toCache(readLocalRaw());
  return withAccess(member, c.boards, c.divisions);
}
// Divisi + SPV-nya; board membawa email SPV divisinya supaya boardAccess() bisa memberi hak edit ke SPV.
const normalizeDivision = (d) => ({ id: d.id, name: d.name, position: d.position ?? 0, spvEmail: d.spvEmail ?? d.spv_email ?? null });
function shape(divisions, boards, cards) {
  const divs = divisions.map(normalizeDivision).sort((a, b) => a.position - b.position);
  const spv = Object.fromEntries(divs.map((d) => [d.id, d.spvEmail]));
  return {
    divisions: divs,
    boards: boards.map((b) => normalizeBoard({ ...b, spvEmail: spv[b.division_id ?? b.divisionId] || null })).sort((a, b) => a.position - b.position),
    cards: cards.map(normalizeCard),
  };
}
// Mode uji coba meniru RLS: tamu hanya mendapat kartu yang terkait dengannya.
const toCache = (raw) => {
  const c = shape(raw.divisions, raw.boards, raw.cards.filter((x) => !x.deleted_at));
  const m = localMember();
  if (!m) return c;
  // Board pribadi orang lain hanya untuk yang berhak (padanan private_access()).
  const members = readLocalMembers();
  const boards = c.boards.filter((b) => b.kind !== "pribadi" || privateVisible(b, m, members, c.boards, c.divisions));
  // Kartu pribadi (12 Des 2026) terlihat walau board-nya tidak (pemilik yang sudah keluar dari tim); padanan policy "Melihat kartu".
  return { ...c, boards, cards: c.cards.filter((k) => {
    const b = c.boards.find((x) => x.id === k.boardId);
    if (k.privateOwner) {
      const owner = members.find((x) => x.email === k.privateOwner);
      return !!b && cardVisibleTo(b, k, m, owner?.role || null, spvSeesOwner(m, owner, c.boards, c.divisions));
    }
    return boards.includes(b) && cardVisibleTo(b, k, m);
  }) };
};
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
  if (!card || cardAccess(normLocalBoard(raw, board), normalizeCard(card), m) !== "edit") throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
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
  cache = shape(divisions, boards, cards);
  return cache;
}
// Data terakhir yang sudah dimuat (atau null): halaman baru langsung tampil penuh tanpa kedip "memuat".
export const peekBoards = () => cache;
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
  pic: f.pic || null,
  target_date: f.targetDate || null,
});

// Kartu baru di kolom pertama; subtask diisi dari template (kolom dicocokkan dari nama), PIC = PIC kartu.
// Tugas pribadi (12 Des 2026): input.privateOwner = email akun sendiri; PIC = akun itu, kategori tidak wajib, input.columnId = tahap awal.
export async function createCard(board, input, templateName) {
  if (!input.title?.trim()) throw new Error("Isi nama kartu.");
  const priv = !!input.privateOwner || board.kind === "pribadi";
  const fields = { ...input, category: resolveCategory(board, input.category, { help: priv }) };
  const first = board.columns.find((c) => c.id === input.columnId) || board.columns[0];
  const tpl = board.templates.find((t) => t.name === templateName);
  if (tpl?.items.length && !fields.pic) throw new Error("Pilih PIC kartu dulu: subtask dari template memakai PIC kartu.");
  const subs = (tpl?.items || []).map((it, i) => ({ column_id: board.columns.find((c) => c.name === it.column)?.id || null, title: it.title, pic: fields.pic || null, position: i + 1 }));
  if (!remote) {
    const m = localMember();
    if (boardAccess(board, m) !== "edit") throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
    const raw = readLocalRaw();
    const now = new Date().toISOString();
    const id = newId();
    const owner = board.kind === "pribadi" ? board.ownerEmail : input.privateOwner || null;
    if (owner && owner !== m.email) throw friendly({ message: "pribadi_pemilik" });
    raw.cards.push({
      id, board_id: board.id, column_id: first.id, ...cardRow(fields), ...(owner ? { private_owner: owner, pic: m.name, guests: [] } : {}),
      position: Date.now(), column_since: now, created_at: now, updated_at: now, created_by: m.email,
      subtasks: subs.map((s) => ({ ...s, id: newId(), done: false })), comments: [],
      history: [{ id: newId(), action: "dibuat", actor_name: m.name, detail: { column: first.name }, created_at: now }],
    });
    writeLocal(raw);
    return id;
  }
  const row = must(await db().from("cards").insert({ board_id: board.id, column_id: first.id, position: Date.now() / 1000, ...cardRow(fields),
    ...(input.privateOwner ? { private_owner: input.privateOwner } : {}) }).select("id").single());
  if (subs.length) must(await db().from("subtasks").insert(subs.map((s) => ({ ...s, card_id: row.id }))));
  await reload();
  return row.id;
}

// Board tugas pribadi akun ini (11 Des 2026): dibuat sekali bila belum ada (papan_pribadi() di SQL), lalu dikembalikan.
export async function ensurePrivateBoard() {
  if (!remote) {
    const m = localMember();
    if (!m) throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
    const raw = readLocalRaw();
    let b = raw.boards.find((x) => x.kind === "pribadi" && x.owner_email === m.email);
    if (!b) {
      const id = newId();
      b = {
        id, slug: `pribadi-${id.slice(0, 8).toLowerCase().replace(/[^a-z0-9]/g, "")}`, kind: "pribadi", owner_email: m.email, division_id: null, name: "Tugas pribadi",
        description: "Tugas pribadi pemiliknya.", role_default: null, card_label: "Tugas", first_label: "Tugas baru", features: { subtask: true }, position: 9999,
        columns: [["Belum mulai", "belum", false], ["Dikerjakan", "berjalan", false], ["Tertahan", "tertahan", true], ["Selesai", "selesai", false]]
          .map(([n, g, r], i) => ({ id: newId(), board_id: id, name: n, position: i + 1, status_group: g, reason_required: r })),
        templates: [], members: [{ email: m.email, access: "anggota" }],
      };
      raw.boards.push(b);
      writeLocal(raw);
    }
    return cache.boards.find((x) => x.id === b.id);
  }
  const id = must(await db().rpc("papan_pribadi"));
  await reload();
  return cache.boards.find((x) => x.id === id);
}

export async function updateCard(card, input) {
  if (!input.title?.trim()) throw new Error("Isi nama kartu.");
  // Kategori hanya diperiksa bila diubah (kartu lama tidak terkunci), sama dengan cards_before di SQL.
  const cb = cache?.boards.find((b) => b.id === card.boardId);
  const changed = (input.category || "").trim() !== (card.category || "");
  const fields = { ...input, category: changed && cb ? resolveCategory(cb, input.category, { help: !!card.helpForCard || !!card.privateOwner }) : (input.category || "").trim() };
  if (card.privateOwner) fields.pic = card.pic; // PIC tugas pribadi selalu pemiliknya (cards_before)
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

// Pindah tempat tugas pribadi (12 Des 2026): ke board tim tempat pemiliknya menjadi anggota, atau ke board 'pribadi' miliknya ("Tanpa board").
// Padanan pindah_tempat_pribadi() di SQL: kolom tujuan = kolom pertama kelompok yang sama, subtask ke kolom bernama sama, kategori dikosongkan
// bila tidak ada di board tujuan, rencana tahap dikosongkan.
export async function movePrivateCard(card, target) {
  if (!card.privateOwner) throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
  if (target.id === card.boardId) return;
  if (!remote) {
    return localEdit(card.id, (c, b, log, m, raw) => {
      const tb = raw.boards.find((x) => x.id === target.id);
      const okPlace = tb && (tb.kind === "pribadi" ? tb.owner_email === c.private_owner
        : tb.kind === "umum" && (tb.members || []).some((x) => x.email === c.private_owner && x.access === "anggota"));
      if (!okPlace) throw friendly({ message: "tempat_salah" });
      const colsOf = (id) => raw.boards.find((x) => x.id === id).columns;
      const from = colsOf(c.board_id);
      const to = colsOf(tb.id).slice().sort((x, y) => x.position - y.position);
      const g = from.find((x) => x.id === c.column_id)?.status_group;
      const col = to.find((x) => x.status_group === g) || to.find((x) => x.status_group !== "tertahan");
      c.subtasks.forEach((s) => {
        const nm = from.find((x) => x.id === s.column_id)?.name?.toLowerCase();
        s.column_id = to.find((x) => x.name.toLowerCase() === nm && x.status_group !== "tertahan")?.id || null;
      });
      if (c.category && !(tb.templates || []).some((t) => t.name.toLowerCase() === c.category.toLowerCase())) c.category = "";
      if (!col.reason_required) c.hold_reason = null;
      Object.assign(c, { board_id: tb.id, column_id: col.id, stage_plan: {}, column_since: new Date().toISOString() });
      log("pindah_tempat", { ke: tb.kind === "pribadi" ? "Tanpa board" : tb.name });
    });
  }
  must(await db().rpc("pindah_tempat_pribadi", { p_card: card.id, p_board: target.id }));
  await reload();
}

// Tamu yang diundang ke kartu (email tamu board). Hanya yang bisa mengubah kartu.
export async function setCardGuests(card, emails) {
  if (card.privateOwner) throw friendly({ message: "pribadi_tamu" });
  const list = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      const before = c.guests || [];
      c.guests = list;
      log("diubah", { changes: [{ field: "guests", before, after: list }] });
    });
  }
  must(await db().from("cards").update({ guests: list }).eq("id", card.id).select("id").single());
  await reload();
}

// Rencana tahap kartu (opsional): { [columnId]: { start, end } }; tahap tanpa tanggal tidak disimpan.
export async function updateStagePlan(card, plan) {
  const clean = {};
  Object.entries(plan || {}).forEach(([col, p]) => {
    const start = p?.start || null;
    const end = p?.end || null;
    if (start && end && start > end) throw new Error("Tanggal mulai tahap harus sebelum atau sama dengan tanggal selesai.");
    if (start || end) clean[col] = { ...(start ? { start } : {}), ...(end ? { end } : {}) };
  });
  if (!remote) {
    return localEdit(card.id, (c, b, log) => {
      const before = c.stage_plan || {};
      c.stage_plan = clean;
      if (JSON.stringify(before) !== JSON.stringify(clean)) log("diubah", { changes: [{ field: "stage_plan", before, after: clean }] });
    });
  }
  must(await db().from("cards").update({ stage_plan: clean }).eq("id", card.id).select("id").single());
  await reload();
}

// result: { links: [{id, url}], note } untuk kartu bantuan yang masuk kolom selesai (link + catatan dikirim ke peminta).
export async function moveCard(card, column, holdReason, result = null) {
  if (column.reasonRequired && !holdReason?.trim()) throw new Error("Tulis alasannya dulu untuk kolom ini.");
  const extra = result ? { result_links: result.links || [], result_note: result.note?.trim() || null } : {};
  if (!remote) {
    return localEdit(card.id, (c, b, log, m, raw) => {
      // Meniru cards_before: pindah maju ditolak selama subtask di tahap sekarang belum selesai.
      if (moveBlockers(normLocalBoard(raw, b), normalizeCard(c), column.id).length) throw friendly({ message: "subtask_belum_selesai" });
      const from = b.columns.find((x) => x.id === c.column_id);
      log("dipindah", { from: from?.name, to: column.name, from_id: c.column_id, to_id: column.id, reason: column.reasonRequired ? holdReason.trim() : null });
      c.column_id = column.id;
      c.column_since = new Date().toISOString();
      c.hold_reason = column.reasonRequired ? holdReason.trim() : null;
      Object.assign(c, extra);
    });
  }
  must(await db().from("cards").update({ column_id: column.id, hold_reason: column.reasonRequired ? holdReason.trim() : null, ...extra }).eq("id", card.id).select("id").single());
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

const subRow = (f) => {
  if (f.startDate && f.dueDate && f.startDate > f.dueDate) throw new Error("Tanggal mulai harus sebelum atau sama dengan deadline.");
  return { title: f.title?.trim(), pic: f.pic || null, start_date: f.startDate || null, due_date: f.dueDate || null, column_id: f.columnId || null };
};

export async function addSubtask(card, fields) {
  if (!fields.title?.trim()) throw new Error("Isi nama subtask.");
  if (!fields.pic) throw new Error("Pilih PIC subtask.");
  if (card.privateOwner && fields.pic !== card.pic) throw friendly({ message: "pribadi_pic" });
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
  // Padanan subtasks_before (pic_wajib): PIC yang sudah ada tidak bisa dikosongkan.
  if ("pic" in fields && !fields.pic && sub.pic) throw new Error("Pilih PIC subtask.");
  if (card.privateOwner && fields.pic && fields.pic !== card.pic) throw friendly({ message: "pribadi_pic" });
  if (!remote) {
    return localEdit(card.id, (c, b, log, m, raw) => {
      const s = c.subtasks.find((x) => x.id === sub.id);
      // Meniru trigger subtasks_before: tandai selesai bila kartu sudah sampai di tahap subtask itu (16 Des 2026, 4.2 A).
      if (fields.done && !s.done) {
        const nc = normalizeCard(c);
        if (!canCheckSubtask(normLocalBoard(raw, b), nc, nc.subtasks.find((x) => x.id === s.id))) throw friendly({ message: "tahap_belum" });
      }
      if ("done" in fields) {
        s.done = fields.done;
        s.done_at = fields.done ? new Date().toISOString() : null;
        log(fields.done ? "subtask_selesai" : "subtask_dibuka", { title: s.title, pic: s.pic, due: s.due_date });
      } else {
        const before = { title: s.title, pic: s.pic, due: s.due_date, start: s.start_date || null };
        Object.assign(s, subRow({ ...{ title: s.title, pic: s.pic, startDate: s.start_date, dueDate: s.due_date, columnId: s.column_id }, ...fields }));
        log("subtask_diubah", { title: s.title, pic: s.pic, due: s.due_date, start: s.start_date, before });
      }
    });
  }
  const patch = "done" in fields ? { done: fields.done } : subRow({ title: sub.title, pic: sub.pic, startDate: sub.startDate, dueDate: sub.dueDate, columnId: sub.columnId, ...fields });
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
    const board = normLocalBoard(raw, raw.boards.find((b) => b.id === c.board_id));
    if (!["edit", "comment"].includes(cardAccess(board, normalizeCard(c), m))) throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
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
  if (card.privateOwner) throw friendly({ message: "pribadi_bantuan" });
  if (!remote) {
    // Padanan minta_bantuan() di SQL (21 Des 2026): bantuan ke tim lain = kartu baru di kolom pertama board tujuan,
    // ditandai help_for_card; statusnya dibaca dari kartu itu di helpStatus().
    localEdit(card.id, (c, b, log, m, raw) => {
      const now = new Date().toISOString();
      let targetCard = null;
      if (target !== "desain") {
        const tb = raw.boards.find((x) => x.slug === target);
        const first = tb && [...(tb.columns || [])].sort((x, y) => x.position - y.position)[0];
        if (!tb || !first) throw new Error("Tim tujuan tidak ditemukan.");
        targetCard = newId();
        raw.cards.push({
          id: targetCard, board_id: tb.id, column_id: first.id, title: title.trim(),
          description: `[Bantuan untuk ${b.name} · ${c.title}] ${(detail || "").trim()}`.trim(), category: "", pic: null,
          requested_by: b.name, target_date: dueDate || null, help_for_card: c.id,
          position: Date.now(), column_since: now, created_at: now, updated_at: now, created_by: m.email,
          subtasks: [], comments: [],
          history: [{ id: newId(), action: "dibuat", actor_name: m.name, detail: { column: first.name }, created_at: now }],
        });
      }
      raw.help.push({ id: newId(), card_id: c.id, target, target_card: targetCard, title: title.trim(), due_date: dueDate || null, created_by_name: m.name, created_at: now, status: "request", status_group: "belum", pic: null });
      log("bantuan_diminta", { target, title: title.trim() });
    });
    return;
  }
  must(await db().rpc("minta_bantuan", { p_card: card.id, p_target: target, p_title: title.trim(), p_detail: (detail || "").trim(), p_due: dueDate || null }));
  await reload();
}

// Bantuan ke Tim Desain lewat form request desain lengkap (9 Des 2026). input = isian RequestForm.
// Hasil: task di kolom Request board Desain (brief diawali "[Bantuan untuk <tim> · <kartu>]") + catatan bantuan di kartu ini.
export async function requestDesignHelp(card, input) {
  if (!input.title?.trim()) throw new Error("Isi judul request.");
  if (card.privateOwner) throw friendly({ message: "pribadi_bantuan" });
  if (!input.dueDate) throw new Error("Isi deadline request.");
  if (!remote) {
    const m = localMember();
    const raw = readLocalRaw();
    const c = raw.cards.find((x) => x.id === card.id);
    const b = raw.boards.find((x) => x.id === c?.board_id);
    if (!c || boardAccess(normLocalBoard(raw, b), m) !== "edit") throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
    const task = await createLocalTask({ ...input, description: `[Bantuan untuk ${b.name} · ${c.title}] ${input.description || ""}`.trim() });
    localEdit(card.id, (cc, bb, log, mm, r) => {
      r.help.push({ id: newId(), card_id: cc.id, target: "desain", target_task: task.id, title: task.title, due_date: task.dueDate || null, created_by_name: mm.name, created_at: new Date().toISOString(), status: "request", status_group: "belum", pic: null });
      log("bantuan_diminta", { target: "desain", title: task.title });
    });
    return task;
  }
  const task = await createHelpTask(card.id, input);
  await reload();
  return task;
}

// Status bantuan untuk beberapa kartu sekaligus: [{ id, cardId, target, title, dueDate, createdByName, createdAt, status, group, pic }].
export async function helpStatus(cardIds) {
  if (!cardIds.length) return [];
  const map = (h) => ({ id: h.id, cardId: h.card_id, target: h.target, title: h.title, dueDate: h.due_date, createdByName: h.created_by_name, createdAt: h.created_at, status: h.status, group: h.status_group, pic: h.pic,
    targetName: h.target_name || (h.target === "desain" ? "Tim Desain" : h.target), targetTask: h.target_task || null, targetCard: h.target_card || null,
    resultLinks: Array.isArray(h.result_links) ? h.result_links : [], resultNote: h.result_note || null, finishedAt: h.finished_at || null });
  if (!remote) {
    // Mode uji coba: status bantuan diambil dari task desain atau kartu tujuannya (padanan status_bantuan() di SQL).
    const tasks = await listLocalTasks();
    const raw = readLocalRaw();
    const GROUP = { request: "belum", on_progress: "berjalan", delay: "tertahan", finish: "selesai" };
    return raw.help.filter((h) => cardIds.includes(h.card_id)).map((h) => {
      const t = h.target_task && tasks.find((x) => x.id === h.target_task);
      if (t) return map({ ...h, status: t.status, status_group: GROUP[t.status], pic: t.pic, result_links: t.resultLinks, result_note: t.resultNote, finished_at: t.finishedAt });
      const k = h.target_card && raw.cards.find((x) => x.id === h.target_card);
      const tb = k && raw.boards.find((x) => x.id === k.board_id);
      const col = tb && (tb.columns || []).find((x) => x.id === k.column_id);
      if (!k || !col) return map(h);
      return map({ ...h, status: col.name, status_group: k.closed ? "ditutup" : col.status_group, pic: k.pic, target_name: tb.name,
        result_links: k.result_links, result_note: k.result_note, finished_at: col.status_group === "selesai" ? k.column_since : null });
    });
  }
  return must(await db().rpc("status_bantuan", { p_cards: cardIds })).map(map);
}

// ─── Admin: divisi, board, kolom, template, anggota board (8 Des 2026) ──
// Database: hanya admin (RLS "Admin mengatur …", buat_board(), atur_kolom()). Mode uji coba meniru aturan yang sama.

// divisions: divisi yang disentuh aksi ini; SPV boleh bila memimpin semuanya. Tanpa divisions = khusus admin.
function localAdmin(fn, divisions = null) {
  const m = localMember();
  const raw = readLocalRaw();
  const spvOk = divisions && divisions.length && divisions.every((d) => spvOfRaw(raw, d) === m?.email);
  if (m?.role !== "admin" && !spvOk) throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
  const result = fn(raw);
  writeLocal(raw);
  return result;
}
const slugify = (text) => (text || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-+|-+$)/g, "");
const localBoard = (raw, board) => {
  const b = raw.boards.find((x) => x.id === board.id);
  if (!b) throw new Error("Board tidak ditemukan.");
  return b;
};

// Divisi baru (id dari nama) atau ubah nama / SPV.
export async function addDivision(name) {
  const n = (name || "").trim();
  if (!n) throw new Error("Isi nama divisi.");
  const id = slugify(n);
  if (!id) throw new Error("Isi nama divisi.");
  if (cache?.divisions.some((d) => d.id === id)) throw new Error("Divisi itu sudah ada.");
  const position = Math.max(0, ...(cache?.divisions || []).map((d) => d.position)) + 1;
  if (!remote) {
    const r = localAdmin((raw) => { raw.divisions.push({ id, name: n, position, spv_email: null }); return id; });
    logLocalSetting({ area: "divisi", target: n, targetKey: id, divisionIds: [id], action: "divisi_ditambah" });
    return r;
  }
  must(await db().from("divisions").insert({ id, name: n, position }));
  await reload();
  return id;
}
export async function updateDivision(division, { name, spvEmail }) {
  const row = {};
  if (name !== undefined) {
    if (!name.trim()) throw new Error("Isi nama divisi.");
    row.name = name.trim();
  }
  if (spvEmail !== undefined) row.spv_email = spvEmail || null;
  if (!remote) {
    const nameOf = (e) => readLocalMembers().find((m) => m.email === e)?.name || e || null;
    localAdmin((raw) => { Object.assign(raw.divisions.find((d) => d.id === division.id), row); });
    if (row.name !== undefined && row.name !== division.name) logLocalSetting({ area: "divisi", target: row.name, targetKey: division.id, divisionIds: [division.id], action: "divisi_diganti", changes: [{ field: "name", before: division.name, after: row.name }] });
    if (row.spv_email !== undefined && row.spv_email !== (division.spvEmail || null)) logLocalSetting({ area: "divisi", target: row.name || division.name, targetKey: division.id, divisionIds: [division.id], action: "spv_divisi", changes: [{ field: "spv", before: nameOf(division.spvEmail), after: nameOf(row.spv_email) }], important: !!row.spv_email });
    return undefined;
  }
  must(await db().from("divisions").update(row).eq("id", division.id).select("id").single());
  await reload();
}

// Board baru (tim baru) di satu divisi: kolom bawaan atau salinan kolom + template board lain. Mengembalikan slug.
export async function createBoard({ divisionId, name, cardLabel, copyFrom }) {
  if (!name?.trim()) throw new Error("Isi nama tim.");
  if (!remote) {
    return localAdmin((raw) => {
      const slug = slugify(name);
      if (!slug) throw new Error("Isi nama tim.");
      if (raw.boards.some((b) => b.slug === slug)) throw new Error("Nama board itu sudah dipakai. Pakai nama lain.");
      const id = newId();
      const src = raw.boards.find((b) => b.id === copyFrom);
      const cols = src
        ? src.columns.map((c) => ({ ...c, id: newId(), board_id: id }))
        : [["Antrean", "belum", false], ["Dikerjakan", "berjalan", false], ["Tertahan", "tertahan", true], ["Selesai", "selesai", false]]
            .map(([n, g, r], i) => ({ id: newId(), board_id: id, name: n, position: i + 1, status_group: g, reason_required: r }));
      raw.boards.push({
        id, slug, kind: "umum", division_id: divisionId, name: name.trim(), description: "", role_default: null,
        card_label: cardLabel?.trim() || "Kartu", first_label: cardLabel?.trim() || "Kartu",
        features: { subtask: true, tamu: true, bantuan: true }, position: Math.max(0, ...raw.boards.map((b) => b.position || 0)) + 1,
        columns: cols, templates: src ? src.templates.map((t) => ({ ...t, id: newId() })) : [], members: [],
      });
      return slug;
    }, [divisionId]);
  }
  const slug = must(await db().rpc("buat_board", { p_division: divisionId, p_name: name, p_slug: "", p_card_label: cardLabel || "", p_first_label: cardLabel || "", p_copy_from: copyFrom || null }));
  await reload();
  return slug;
}

// Nama, deskripsi, divisi, sebutan kartu, tombol tambah, fitur.
export async function updateBoard(board, fields) {
  const row = {};
  if (fields.name !== undefined) {
    if (!fields.name.trim()) throw new Error("Isi nama tim.");
    row.name = fields.name.trim();
  }
  if (fields.description !== undefined) row.description = fields.description.trim();
  if (fields.divisionId !== undefined) row.division_id = fields.divisionId;
  // Tombol tambah kartu selalu sama dengan sebutan kartu (18 Des 2026).
  if (fields.cardLabel !== undefined) row.card_label = row.first_label = fields.cardLabel.trim() || "Kartu";
  if (fields.features !== undefined) row.features = fields.features;
  if (!remote) return localAdmin((raw) => { Object.assign(localBoard(raw, board), row); }, [board.divisionId, row.division_id || board.divisionId]);
  must(await db().from("boards").update(row).eq("id", board.id).select("id").single());
  await reload();
}

// Hapus board: hanya bila belum pernah berisi kartu (database menolak lewat foreign key).
export async function deleteBoard(board) {
  if (!remote) {
    return localAdmin((raw) => {
      if (board.kind === "desain") throw new Error("Board Tim Desain tidak bisa dihapus.");
      if (raw.cards.some((c) => c.board_id === board.id)) throw new Error("Board ini masih berisi kartu, jadi tidak bisa dihapus.");
      raw.boards = raw.boards.filter((b) => b.id !== board.id);
    }, [board.divisionId]);
  }
  must(await db().from("boards").delete().eq("id", board.id).select("id").single());
  await reload();
}

// Semua kolom sekaligus, urutan = urutan daftar: [{ id?, name, group, reasonRequired }].
export async function saveColumns(board, cols) {
  const list = cols.map((c) => ({ id: c.id || "", name: (c.name || "").trim(), group: c.group, reason: !!c.reasonRequired }));
  if (list.length < 2) throw new Error("Board butuh minimal 2 kolom.");
  if (list.some((c) => !c.name)) throw new Error("Isi nama setiap kolom.");
  if (new Set(list.map((c) => c.name.toLowerCase())).size !== list.length) throw new Error("Nama kolom tidak boleh sama.");
  if (!remote) {
    return localAdmin((raw) => {
      const b = localBoard(raw, board);
      const keep = new Set(list.map((c) => c.id).filter(Boolean));
      if (raw.cards.some((k) => k.board_id === b.id && !keep.has(k.column_id))) throw new Error("Kolom yang dihapus masih berisi kartu. Pindahkan kartunya dulu (termasuk kartu di Arsip).");
      const ren = Object.fromEntries(b.columns.filter((c) => keep.has(c.id)).map((c) => [c.name, list.find((x) => x.id === c.id).name]));
      b.columns = list.map((c, i) => ({ id: c.id || newId(), board_id: b.id, name: c.name, position: i + 1, status_group: c.group, reason_required: c.reason }));
      b.templates = b.templates.map((t) => ({ ...t, items: t.items.filter((it) => ren[it.column]).map((it) => ({ ...it, column: ren[it.column] })) }));
    }, [board.divisionId]);
  }
  must(await db().rpc("atur_kolom", { p_board: board.id, p_cols: list }));
  await reload();
}

// ─── Kategori per board (11 Des 2026, mockup Page 11) ───────────
// Daftar kategori = board_templates: { id?, name, items: [{ column, title }] } (items boleh kosong). Diatur Admin dan SPV divisinya;
// kategori board pribadi diatur pemiliknya (dan Admin). Ganti nama ikut mengubah kartu; kategori yang dipakai kartu tidak bisa dihapus.
function localCategories(board, fn) {
  if (board.kind === "pribadi") {
    const m = localMember();
    if (boardAccess(board, m) !== "edit") throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
    const raw = readLocalRaw();
    const result = fn(raw);
    writeLocal(raw);
    return result;
  }
  return localAdmin(fn, [board.divisionId]);
}
export async function saveCategory(board, cat) {
  const name = (cat.name || "").trim();
  if (!name) throw new Error("Isi nama kategori.");
  const items = (cat.items || []).map((it) => ({ column: it.column, title: (it.title || "").trim() })).filter((it) => it.title);
  if (board.templates.some((t) => t.name.toLowerCase() === name.toLowerCase() && t.id !== cat.id)) throw new Error("Nama kategori itu sudah ada.");
  const position = Math.max(0, ...board.templates.map((t) => t.position || 0)) + 1;
  if (!remote) {
    return localCategories(board, (raw) => {
      const b = localBoard(raw, board);
      const t = b.templates.find((x) => x.id === cat.id);
      if (t) {
        if (t.name !== name) raw.cards.filter((c) => c.board_id === b.id && c.category === t.name).forEach((c) => { c.category = name; });
        Object.assign(t, { name, items });
      } else b.templates.push({ id: newId(), name, items, position });
    });
  }
  if (cat.id) must(await db().from("board_templates").update({ name, items }).eq("id", cat.id).select("id").single());
  else must(await db().from("board_templates").insert({ board_id: board.id, name, items, position }));
  await reload();
}
export async function deleteCategory(board, cat) {
  if (!remote) {
    return localCategories(board, (raw) => {
      const b = localBoard(raw, board);
      const n = raw.cards.filter((c) => c.board_id === b.id && c.category === cat.name).length;
      if (n) throw new Error("Kategori ini masih dipakai kartu (termasuk arsip), jadi tidak bisa dihapus. Ganti namanya saja.");
      b.templates = b.templates.filter((t) => t.id !== cat.id);
    });
  }
  must(await db().from("board_templates").delete().eq("id", cat.id).select("id").single());
  await reload();
}
// Geser satu kategori naik (-1) atau turun (+1); semua kategori diberi nomor urut ulang.
export async function moveCategory(board, cat, dir) {
  const list = board.templates.slice();
  const i = list.findIndex((t) => t.id === cat.id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  const order = list.map((t, k) => ({ id: t.id, position: k + 1 }));
  if (!remote) {
    return localCategories(board, (raw) => {
      const b = localBoard(raw, board);
      b.templates = order.map((o) => ({ ...b.templates.find((t) => t.id === o.id), position: o.position }));
    });
  }
  for (const o of order.filter((o) => board.templates.find((t) => t.id === o.id)?.position !== o.position)) {
    must(await db().from("board_templates").update({ position: o.position }).eq("id", o.id).select("id").single());
  }
  await reload();
}

// Anggota board: access 'anggota' (mengerjakan) / 'tamu' (lihat + komentar) / null (keluarkan).
export async function setBoardMember(board, email, access) {
  const e = (email || "").trim().toLowerCase();
  if (!e) throw new Error("Pilih orangnya dulu.");
  if (!remote) {
    const prev = (board.members || []).find((m) => m.email === e)?.access || null;
    const r = localAdmin((raw) => {
      const b = localBoard(raw, board);
      b.members = b.members.filter((m) => m.email !== e);
      if (access) b.members.push({ email: e, access });
    }, [board.divisionId]);
    if (prev !== (access || null)) {
      const who = readLocalMembers().find((m) => m.email === e)?.name || e;
      const div = cache?.divisions.find((d) => d.id === board.divisionId)?.name;
      logLocalSetting({ area: "board", target: `${div ? `${div} › ` : ""}${board.name}`, targetKey: board.slug, divisionIds: [board.divisionId], note: who,
        action: !prev ? "anggota_board_ditambah" : !access ? "anggota_board_dikeluarkan" : "anggota_board_diubah", changes: [{ field: "access", before: prev, after: access || null }] });
    }
    return r;
  }
  if (access) must(await db().from("board_members").upsert({ board_id: board.id, email: e, access }));
  else must(await db().from("board_members").delete().eq("board_id", board.id).eq("email", e));
  await reload();
}

// ─── SPV / admin: akun Anggota baru langsung ke tim, aktif/nonaktif (8 Des 2026) ──
// Database: tambah_anggota_tim() dan atur_aktif_anggota() (SPV hanya untuk tim di divisinya).
export async function addTeamMember({ email, name, color }, boardIds) {
  const e = (email || "").trim().toLowerCase();
  if (!boardIds?.length) throw new Error("Pilih minimal satu tim.");
  if (!remote) {
    const raw = readLocalRaw();
    const divs = boardIds.map((id) => raw.boards.find((b) => b.id === id)?.division_id);
    return localAdmin((r) => {
      const existing = readLocalMembers().find((m) => m.email === e);
      if (!existing) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error("Isi Gmail yang benar, contoh nama@gmail.com.");
        if (!name?.trim()) throw new Error("Isi nama.");
        addLocalAnggota({ email: e, name: name.trim(), color });
      } else if (existing.role !== "anggota") throw new Error("Email ini sudah terdaftar dengan peran lain. Hubungi Admin.");
      else if (boardIds.every((id) => r.boards.find((x) => x.id === id)?.members.some((m) => m.email === e && m.access === "anggota"))) {
        throw new Error(`Email ini sudah terdaftar atas nama ${existing.name} dan sudah menjadi anggota tim yang dipilih.`);
      }
      boardIds.forEach((id) => {
        const b = r.boards.find((x) => x.id === id);
        b.members = b.members.filter((m) => m.email !== e).concat({ email: e, access: "anggota" });
      });
    }, divs);
  }
  must(await db().rpc("tambah_anggota_tim", { p_email: e, p_name: name || "", p_color: color || "", p_boards: boardIds }));
  await reload();
}
export async function setMemberActive(email, active) {
  if (!remote) {
    const raw = readLocalRaw();
    const divs = [...new Set(raw.boards.filter((b) => b.members.some((m) => m.email === email && m.access === "anggota")).map((b) => b.division_id))];
    return localAdmin(() => setLocalActive(email, active), divs.length ? divs : null);
  }
  must(await db().rpc("atur_aktif_anggota", { p_email: email, p_active: active }));
}

// ─── Uji coba board Desain di mesin board umum (8 Des 2026) ─────
// Membuat/menyegarkan board "Desain (uji coba)" (slug desain-uji) dari task Desain. Board Desain sendiri tidak berubah.
// Database: salin_desain_ke_uji() (admin / SPV divisi Tim Desain). Mengembalikan { slug, baru, diperbarui }.
const UJI_COLUMNS = [["Request", "belum", "request"], ["On Progress", "berjalan", "on_progress"], ["Delay", "tertahan", "delay"], ["Finish", "selesai", "finish"]];
export async function copyDesignToTrial() {
  if (remote) {
    const res = must(await db().rpc("salin_desain_ke_uji"));
    await reload();
    return res;
  }
  const tasks = await listLocalTasks();
  const raw0 = readLocalRaw();
  const dz = raw0.boards.find((b) => b.slug === "desain");
  if (!dz) throw new Error("Board Tim Desain belum ada.");
  return localAdmin((raw) => {
    let b = raw.boards.find((x) => x.slug === "desain-uji");
    if (!b) {
      const id = newId();
      b = {
        id, slug: "desain-uji", kind: "umum", division_id: dz.division_id, name: "Desain (uji coba)", role_default: null,
        description: "Salinan board Desain untuk uji coba di sistem board baru. Perubahan di sini tidak mengubah board Desain.",
        card_label: "Task", first_label: "Request baru", features: { subtask: true, tamu: true, bantuan: false },
        position: Math.max(0, ...raw.boards.map((x) => x.position || 0)) + 1,
        columns: UJI_COLUMNS.map(([n, g], i) => ({ id: newId(), board_id: id, name: n, position: i + 1, status_group: g, reason_required: false })),
        templates: [], members: [],
      };
      raw.boards.push(b);
    }
    (raw.boards.find((x) => x.id === dz.id).members || []).forEach((m) => {
      if (!b.members.some((x) => x.email === m.email)) b.members.push({ ...m });
    });
    const colFor = (status) => {
      const [name, group] = UJI_COLUMNS.find((u) => u[2] === status) || [];
      return b.columns.find((c) => c.name === name) || b.columns.find((c) => c.status_group === group);
    };
    const progress = colFor("on_progress");
    let baru = 0;
    let diperbarui = 0;
    tasks.filter((t) => !t.deletedAt).forEach((t) => {
      const col = colFor(t.status);
      if (!col) return;
      const since = (t.status === "finish" ? t.finishedAt : t.status === "request" ? t.createdAt : t.startedAt || t.createdAt) || new Date().toISOString();
      const k = raw.cards.find((c) => c.board_id === b.id && c.source_task === t.id);
      const fields = { title: t.title, description: t.description || "", pic: t.pic || null, target_date: t.dueDate || null };
      if (!k) {
        raw.cards.push({
          id: newId(), board_id: b.id, column_id: col.id, ...fields, category: t.category || "", requested_by: `${t.requesterName || ""} (${t.division || ""})`.trim(),
          position: new Date(t.createdAt).getTime(), column_since: since, created_at: t.createdAt, updated_at: new Date().toISOString(), created_by: null,
          hold_reason: t.delayReason || null, source_task: t.id, guests: [], stage_plan: {},
          subtasks: (t.checklist || []).map((c, i) => ({ id: newId(), column_id: progress?.id || null, title: c.text, pic: c.assignee || null, done: !!c.done, position: i + 1 })),
          comments: [], history: [{ id: newId(), action: "dibuat", actor_name: localMember()?.name || "", detail: { column: col.name }, created_at: new Date().toISOString() }],
        });
        baru += 1;
      } else if (k.column_id !== col.id || k.title !== fields.title || k.description !== fields.description || (k.pic || null) !== fields.pic || (k.target_date || null) !== fields.target_date) {
        Object.assign(k, fields, { column_id: col.id, column_since: since, hold_reason: t.delayReason || null, updated_at: new Date().toISOString() });
        diperbarui += 1;
      }
    });
    return { slug: "desain-uji", baru, diperbarui };
  }, [dz.division_id]);
}


// ─── Notifikasi: kartu yang sudah dibuka per akun (9 Des 2026) ──
// Tabel card_reads (RLS: hanya baris akun sendiri). Mode uji coba: localStorage infarm_card_reads_<email>.
const readsKey = (email) => `infarm_card_reads_${email}`;
export async function listCardReads(email) {
  if (!email) return [];
  if (!remote) {
    try { return Object.entries(JSON.parse(localStorage.getItem(readsKey(email)) || "{}")).map(([cardId, readAt]) => ({ cardId, readAt })); } catch { return []; }
  }
  return must(await db().from("card_reads").select("card_id, read_at").eq("member_email", email)).map((r) => ({ cardId: r.card_id, readAt: r.read_at }));
}
export async function markCardsRead(cardIds, email) {
  const ids = [...new Set(cardIds)].filter(Boolean);
  if (!ids.length || !email) return;
  const now = new Date().toISOString();
  if (!remote) {
    let map = {};
    try { map = JSON.parse(localStorage.getItem(readsKey(email)) || "{}"); } catch { map = {}; }
    ids.forEach((id) => { map[id] = now; });
    localStorage.setItem(readsKey(email), JSON.stringify(map));
    return;
  }
  must(await db().from("card_reads").upsert(ids.map((id) => ({ card_id: id, member_email: email, read_at: now })), { onConflict: "card_id,member_email" }));
}

// Ganti nama akun (mode uji coba, padanan ubah_nama_anggota() di SQL): PIC kartu dan subtask ikut diganti.
export function renameLocalBoardPic(oldName, newName) {
  const raw = readLocalRaw();
  raw.cards.forEach((c) => {
    if (c.pic === oldName) c.pic = newName;
    (c.subtasks || []).forEach((st) => { if (st.pic === oldName) st.pic = newName; });
  });
  writeLocal(raw);
}

// ─── Audit (14 Des 2026, mockup Page 19) ───────────────────────

// Kartu terhapus yang boleh dilihat akun ini (RLS kartu), terbaru dulu, beserta siapa yang menghapus.
export async function listDeletedCards() {
  if (!remote) {
    const raw = readLocalRaw();
    const m = localMember();
    return raw.cards.filter((c) => c.deleted_at).map((c) => {
      const board = raw.boards.find((b) => b.id === c.board_id);
      if (!board || !m || !cardAccess(normLocalBoard(raw, board), normalizeCard(c), m)) return null;
      const h = [...(c.history || [])].reverse().find((x) => x.action === "dihapus");
      return { id: c.id, title: c.title, boardId: board.id, boardSlug: board.slug, boardName: board.kind === "pribadi" ? "Tugas pribadi" : board.name,
        divisionId: board.division_id, deletedAt: c.deleted_at, deletedBy: h?.actor_name || "", pic: c.pic };
    }).filter(Boolean).sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt));
  }
  const rows = must(await db().from("cards").select("id, title, pic, deleted_at, board:boards(id, slug, name, kind, division_id), history:card_history(actor_name, action, created_at)")
    .not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(300));
  return rows.map((c) => {
    const h = (c.history || []).filter((x) => x.action === "dihapus").sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
    return { id: c.id, title: c.title, boardId: c.board?.id, boardSlug: c.board?.slug, boardName: c.board?.kind === "pribadi" ? "Tugas pribadi" : c.board?.name,
      divisionId: c.board?.division_id, deletedAt: c.deleted_at, deletedBy: h?.actor_name || "", pic: c.pic };
  });
}

// Pulihkan kartu terhapus (RLS: akses edit board; riwayat "dipulihkan" ditulis trigger).
export async function restoreCard(cardId) {
  if (!remote) {
    const raw = readLocalRaw();
    const card = raw.cards.find((c) => c.id === cardId);
    const board = raw.boards.find((b) => b.id === card?.board_id);
    const m = localMember();
    if (!card || cardAccess(normLocalBoard(raw, board), normalizeCard(card), m) !== "edit") throw new Error("Akun ini tidak punya akses untuk tindakan ini.");
    card.deleted_at = null;
    card.history.push({ id: newId(), action: "dipulihkan", actor_name: m.name, detail: {}, created_at: new Date().toISOString() });
    writeLocal(raw);
    return;
  }
  must(await db().from("cards").update({ deleted_at: null }).eq("id", cardId).select("id").single());
  await reload();
}

// Mode uji coba: riwayat semua kartu yang terlihat akun ini (termasuk kartu terhapus), untuk halaman Audit.
export function localAuditCards() {
  const raw = readLocalRaw();
  const m = localMember();
  if (!m) return [];
  return raw.cards.map((c) => {
    const board = raw.boards.find((b) => b.id === c.board_id);
    if (!board || !cardAccess(normLocalBoard(raw, board), normalizeCard(c), m)) return null;
    return { card: c, board, division: raw.divisions.find((d) => d.id === board.division_id) || null };
  }).filter(Boolean);
}
