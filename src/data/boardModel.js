// Model board umum (8 Des 2026): Divisi › Board tim › Kolom › Kartu › Subtask. Tabel di supabase/schema.sql
// (divisions, boards, board_columns, board_members, board_templates, cards, subtasks, card_comments, card_history, card_help).

import { daysBetween, parseDay, today } from "../lib/dates";

// Kelompok status: setiap kolom board mana pun masuk ke salah satu, supaya dashboard bisa membandingkan semua tim.
// Warna titik per kelompok status = aturan kolom Desain (15 Des 2026, mockup Page 24 nomor 24.3): abu, soil, amber, hijau.
// Dulu Berjalan dan Selesai sama-sama hijau.
export const GROUPS = {
  belum: { label: "Belum mulai", dot: "#71717a" },
  berjalan: { label: "Berjalan", dot: "#6b4e3d" },
  tertahan: { label: "Tertahan", dot: "#d97706" },
  selesai: { label: "Selesai", dot: "#00843b" },
};
export const CLOSED = {
  dihentikan: { label: "Dihentikan", note: "Pengembangan tidak dilanjutkan" },
  gagal: { label: "Gagal launching", note: "Sudah sampai akhir tetapi tidak bisa dijual" },
};
// Warna latar kolom mengikuti urutan (soft, sesuai design system Infarm).
// Latar kolom sama untuk semua kolom (15 Des 2026); warna tahap hanya di titik kecil. COLUMN_TINTS tidak dipakai lagi.
export const columnTint = () => "var(--col-bg)";

const arr = (v) => (Array.isArray(v) ? v : []);
const byPos = (a, b) => (a.position ?? 0) - (b.position ?? 0);

export function normalizeBoard(b) {
  return {
    id: b.id,
    slug: b.slug,
    divisionId: b.divisionId ?? b.division_id,
    name: b.name,
    description: b.description || "",
    kind: b.kind || "umum", // "desain" = Tim Desain (board lama, task di tabel tasks); hanya untuk divisi dan keanggotaan; "pribadi" = tugas pribadi satu akun
    ownerEmail: b.ownerEmail ?? b.owner_email ?? null,
    cardLabel: b.cardLabel ?? b.card_label ?? "Kartu",
    // 18 Des 2026: tombol tambah kartu = sebutan kartu (isian "Tombol tambah kartu" dihapus); first_label di database dibiarkan.
    firstLabel: b.cardLabel ?? b.card_label ?? "Kartu",
    features: b.features || {},
    position: b.position ?? 0,
    spvEmail: b.spvEmail ?? null, // SPV divisi board ini (diisi boardStore dari tabel divisions)
    columns: arr(b.columns).map((c) => ({
      id: c.id, boardId: c.boardId ?? c.board_id, name: c.name, position: c.position ?? 0,
      group: c.group ?? c.status_group, reasonRequired: !!(c.reasonRequired ?? c.reason_required),
    })).sort(byPos),
    // Daftar kategori kartu board ini (11 Des 2026): nama + subtask per tahap (boleh kosong), urutan = position.
    templates: arr(b.templates).map((t) => ({ id: t.id, name: t.name, items: arr(t.items), position: t.position ?? 0 }))
      .sort((a, b2) => a.position - b2.position || a.name.localeCompare(b2.name, "id")),
    members: arr(b.members).map((m) => ({ email: m.email, access: m.access })),
  };
}

export function normalizeCard(c) {
  return {
    id: c.id,
    boardId: c.boardId ?? c.board_id,
    columnId: c.columnId ?? c.column_id,
    title: c.title || "",
    description: c.description || "",
    category: c.category || "",
    requestedBy: c.requestedBy ?? c.requested_by ?? "",
    pic: c.pic || null,
    targetDate: c.targetDate ?? c.target_date ?? null,
    position: c.position ?? 0,
    columnSince: c.columnSince ?? c.column_since ?? null,
    // Rencana tahap (opsional): { [columnId]: { start, end } }.
    stagePlan: c.stagePlan ?? c.stage_plan ?? {},
    guests: arr(c.guests), // email tamu yang diundang ke kartu ini
    sourceTask: c.sourceTask ?? c.source_task ?? null, // board Desain (uji coba): id task asal
    holdReason: c.holdReason ?? c.hold_reason ?? null,
    closed: c.closed || null,
    closedReason: c.closedReason ?? c.closed_reason ?? null,
    closedAt: c.closedAt ?? c.closed_at ?? null,
    helpForCard: c.helpForCard ?? c.help_for_card ?? null,
    // Tugas pribadi (12 Des 2026, mockup Page 13): email pemilik; null = kartu biasa. Hanya pemilik, SPV divisinya (12 Des sore), Direksi, dan Admin yang melihatnya.
    privateOwner: c.privateOwner ?? c.private_owner ?? null,
    // Hasil bantuan (9 Des 2026): diisi penolong saat kartu bantuan masuk kolom selesai.
    resultLinks: arr(c.resultLinks ?? c.result_links),
    resultNote: c.resultNote ?? c.result_note ?? null,
    createdBy: c.createdBy ?? c.created_by ?? null,
    createdAt: c.createdAt ?? c.created_at ?? null,
    updatedAt: c.updatedAt ?? c.updated_at ?? null,
    deletedAt: c.deletedAt ?? c.deleted_at ?? null,
    subtasks: arr(c.subtasks).map((s) => ({
      id: s.id, cardId: s.cardId ?? s.card_id ?? c.id, columnId: s.columnId ?? s.column_id ?? null, title: s.title, pic: s.pic || null,
      startDate: s.startDate ?? s.start_date ?? null, dueDate: s.dueDate ?? s.due_date ?? null, done: !!s.done, doneAt: s.doneAt ?? s.done_at ?? null, position: s.position ?? 0, createdAt: s.createdAt ?? s.created_at ?? null,
    })).sort(byPos),
    comments: arr(c.comments).map((m) => ({ id: m.id, authorEmail: m.authorEmail ?? m.author_email, authorName: m.authorName ?? m.author_name ?? "", body: m.body, createdAt: m.createdAt ?? m.created_at }))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    history: arr(c.history).map((h) => ({ id: h.id, actorName: h.actorName ?? h.actor_name ?? "", action: h.action, detail: h.detail || {}, createdAt: h.createdAt ?? h.created_at }))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt) || (b.id > a.id ? 1 : -1)),
  };
}

// Hak akses (padanan board_access() di SQL; database yang menegakkan).
export function boardAccess(board, member) {
  if (!member) return null;
  // Board pribadi (11 Des 2026): pemilik dan Admin mengubah; yang lain hanya melihat. Siapa yang boleh melihat sudah disaring saat
  // memuat (RLS private_access() di Supabase, privateVisible() di mode uji coba), jadi board yang sampai ke sini memang boleh dilihat.
  if (board.kind === "pribadi") return board.ownerEmail === member.email || member.role === "admin" ? "edit" : "view";
  if (member.role === "admin") return "edit";
  if (board.spvEmail && board.spvEmail === member.email) return "edit";
  const m = board.members.find((x) => x.email === member.email);
  if (m?.access === "anggota") return "edit";
  if (m?.access === "tamu") return "comment";
  if (member.role === "bod") return "view";
  return null;
}

// Kategori kartu per board (11 Des 2026, mockup Page 11): daftar kategori = board.templates (diatur Admin/SPV di Atur board; board pribadi
// oleh pemiliknya). Tahap = kolom board, sama untuk semua kategori; kategori hanya menentukan subtask yang otomatis muncul di tiap tahap.
// Board tanpa kategori tidak menampilkan isian Kategori. Padanan aturan SQL di cards_before (kategori_tidak_ada, kategori_wajib).
export function usesCategory(board) {
  return (board?.templates || []).length > 0;
}
export function categoryRequired(board) {
  return !!board && board.kind !== "pribadi" && board.features?.kategori_wajib === true && usesCategory(board);
}
// Nama kategori sesuai daftar board (huruf besar/kecil disamakan); "" bila kosong. Melempar pesan yang sama dengan database.
export function resolveCategory(board, value, { help = false } = {}) {
  const v = (value || "").trim();
  if (!v) {
    if (!help && categoryRequired(board)) throw new Error("Pilih kategori: board ini mewajibkan kategori.");
    return "";
  }
  const t = (board?.templates || []).find((x) => x.name.toLowerCase() === v.toLowerCase());
  if (!t) throw new Error("Kategori itu tidak ada di daftar board ini. Admin atau SPV bisa menambahkannya di Atur board.");
  return t.name;
}

// Padanan private_access() di SQL (dipakai mode uji coba untuk menyaring board pribadi). members = semua akun (dengan peran);
// boards = semua board (untuk mencari tim Anggota pemilik); divisions = divisi dengan spvEmail.
export function privateVisible(board, member, members, boards, divisions) {
  if (!member) return false;
  if (board.ownerEmail === member.email || member.role === "admin") return true;
  const owner = members.find((m) => m.email === board.ownerEmail);
  if (!owner) return false;
  if (member.role === "bod") return owner.role === "anggota" || owner.role === "spv";
  return spvSeesOwner(member, owner, boards, divisions);
}

// 12 Des 2026 sore (keputusan pemilik proyek, membatalkan aturan siang): SPV melihat (tanpa mengubah) tugas pribadi Anggota
// yang menjadi anggota tim di divisinya. Padanan cabang SPV di private_access() dan private_card_access().
export function spvSeesOwner(member, owner, boards, divisions) {
  if (!member || member.role !== "spv" || !owner || owner.role !== "anggota") return false;
  const mine = new Set(divisions.filter((d) => d.spvEmail === member.email).map((d) => d.id));
  return boards.some((b) => b.kind !== "pribadi" && mine.has(b.divisionId) && b.members.some((x) => x.email === owner.email && x.access === "anggota"));
}

// Tugas pribadi (12 Des 2026, mockup Page 13). Padanan private_card_access() di SQL: pemilik dan Admin = edit,
// Direksi = view (milik Anggota/SPV), SPV = view (milik Anggota di divisinya, 12 Des 2026 sore), selain itu tidak ada.
// ownerRole dan spvSees hanya dipakai mode uji coba; di Supabase kartu yang sampai ke browser sudah disaring RLS.
export const isPrivateCard = (card) => !!card?.privateOwner;
export function privateCardAccess(card, member, ownerRole = null, spvSees = null) {
  if (!member || !card?.privateOwner) return null;
  if (card.privateOwner === member.email || member.role === "admin") return "edit";
  if (member.role === "bod" && (ownerRole === null || ["anggota", "spv"].includes(ownerRole))) return "view";
  if (member.role === "spv" && (spvSees === null || spvSees)) return "view";
  return null;
}
// Hak atas satu kartu: kartu pribadi mengikuti privateCardAccess, selain itu board-nya.
export const cardAccess = (board, card, member) => (isPrivateCard(card) ? privateCardAccess(card, member) : boardAccess(board, member));
// Board tim tempat akun ini boleh menaruh tugas pribadi: board umum tempat ia menjadi anggota (padanan pindah_tempat_pribadi()).
export const privatePlaces = (boards, member) => boards.filter((b) => b.kind === "umum" && b.members.some((x) => x.email === member?.email && x.access === "anggota"));

// Tamu board hanya melihat kartu yang terkait (padanan card_access() di SQL): diundang, PIC kartu/subtask, pernah berkomentar.
export function cardVisibleTo(board, card, member, ownerRole = null, spvSees = null) {
  if (isPrivateCard(card)) return !!privateCardAccess(card, member, ownerRole, spvSees);
  const a = boardAccess(board, member);
  if (a !== "comment") return !!a;
  return card.guests.includes(member.email) || card.createdBy === member.email || card.pic === member.name
    || card.subtasks.some((s) => s.pic === member.name) || card.comments.some((m) => m.authorEmail === member.email);
}

export const columnOf = (board, card) => board.columns.find((c) => c.id === card.columnId);
export const groupOf = (board, card) => columnOf(board, card)?.group || "belum";
export const daysInColumn = (card, now = new Date()) => (card.columnSince ? Math.max(0, daysBetween(card.columnSince, now)) : 0);

export const isSubtaskLate = (s) => !s.done && !!s.dueDate && parseDay(s.dueDate) < today();
export const isSubtaskToday = (s) => !s.done && !!s.dueDate && parseDay(s.dueDate).getTime() === today().getTime();
// Kartu terlambat: target lewat dan belum di kolom Selesai (kartu tertutup tidak dihitung).
// Gaya Desain (10 Des 2026): board Desain uji coba memakai istilah, kartu angka, filter, dan tombol kartu yang sudah biasa dipakai
// tim Desain (Request/On Progress/Delay/Finish, tombol PIC, Mulai kerjakan), di atas mesin board umum.
export const isDesainLook = (board) => board?.slug === "desain-uji" || board?.features?.tampilan === "desain";
export const DESAIN_DOT = { belum: "#71717a", berjalan: "#6b4e3d", tertahan: "#d97706", selesai: "#00843b" };
export const DESAIN_NOTE = { belum: "tentukan PIC di sini", berjalan: "waktu berjalan", tertahan: "waktu berhenti", selesai: "bulan ini" };
// Kolom/kartu angka "selesai" = bulan ini (18 Des 2026, audit Direksi 2A: sama dengan Dashboard; dulu 30 hari terakhir).
export const inThisMonth = (iso) => { if (!iso) return false; const d = new Date(iso); const n = new Date(); return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth(); };
export const recentlyDone = (board, card) => groupOf(board, card) === "selesai" && inThisMonth(card.columnSince);

export const isCardLate = (board, card) => !card.closed && groupOf(board, card) !== "selesai" && !!card.targetDate && parseDay(card.targetDate) < today();

// Subtask yang sedang dikerjakan: subtask belum selesai paling awal di kolom kartu (atau mana pun).
// Subtask yang sedang dikerjakan untuk wajah kartu ("Sekarang: …"). Dengan board, subtask di tahap yang belum dicapai kartu
// tidak dipilih (16 Des 2026: dulu kartu di Vendor & sampling bisa menampilkan subtask tahap Uji & izin).
export function currentSubtask(card, board = null) {
  const open = card.subtasks.filter((s) => !s.done && (!board || subtaskStage(board, card, s) !== "nanti"));
  const here = board ? activeStageId(board, card) : card.columnId;
  return open.find((s) => s.columnId === here) || open.sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"))[0] || null;
}

// Tanggal masuk Selesai / ditutup dari riwayat.
export function finishedAt(board, card) {
  const doneCols = new Set(board.columns.filter((c) => c.group === "selesai").map((c) => c.id));
  if (!doneCols.has(card.columnId)) return null;
  return card.columnSince;
}

// Potongan waktu per kolom dari riwayat (untuk analitik): [{ columnId, name, start, end }].
export function columnSegments(card) {
  const moves = [...card.history].filter((h) => h.action === "dipindah").sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const segs = [];
  let start = card.createdAt;
  let colId = moves[0]?.detail?.from_id ?? card.columnId;
  let name = moves[0]?.detail?.from ?? "";
  for (const m of moves) {
    segs.push({ columnId: colId, name, start, end: m.createdAt });
    colId = m.detail.to_id;
    name = m.detail.to;
    start = m.createdAt;
  }
  segs.push({ columnId: colId, name, start, end: card.closed ? card.closedAt : null });
  return segs;
}

// Tahap aktif kartu (9 Des 2026 sore): kolom kartu sekarang; bila kartu di kolom kelompok Tertahan = kolom tempat kartu berhenti
// (asal pindahan terakhir ke kolom itu). Padanan SQL: card_active_stage(). null = tidak diketahui (tidak membatasi).
export function activeStageId(board, card) {
  const col = columnOf(board, card);
  if (col?.group !== "tertahan") return card.columnId;
  const mv = card.history.filter((h) => h.action === "dipindah" && h.detail?.to_id === card.columnId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  return mv?.detail?.from_id || null;
}

// Pindah maju (10 Des 2026): kartu tidak bisa pindah ke tahap sesudahnya selama subtask di tahap sekarang (dan tahap yang dilewati)
// belum selesai. Selesaikan atau hapus subtask itu dulu. Ke Tertahan, mundur, dan menutup kartu tetap boleh. Padanan SQL: cards_before (subtask_belum).
export function moveBlockers(board, card, targetId) {
  const target = board.columns.find((c) => c.id === targetId);
  if (!target || target.group === "tertahan") return [];
  const stage = board.columns.find((c) => c.id === activeStageId(board, card));
  if (!stage || target.position <= stage.position) return [];
  const between = new Set(board.columns.filter((c) => c.group !== "tertahan" && c.position >= stage.position && c.position < target.position).map((c) => c.id));
  return card.subtasks.filter((s) => !s.done && s.columnId && between.has(s.columnId))
    .sort((a, b) => (board.columns.find((c) => c.id === a.columnId)?.position || 0) - (board.columns.find((c) => c.id === b.columnId)?.position || 0) || a.position - b.position);
}

// Letak tahap subtask terhadap tahap aktif kartu: "lalu" (sudah dilewati), "sekarang", "nanti" (belum dicapai), atau null
// (subtask tanpa tahap / tahap aktif tidak diketahui).
export function subtaskStage(board, card, sub) {
  const col = sub.columnId && board.columns.find((c) => c.id === sub.columnId);
  const stage = col && board.columns.find((c) => c.id === activeStageId(board, card));
  if (!col || !stage) return null;
  if (col.id === stage.id) return "sekarang";
  return col.position < stage.position ? "lalu" : "nanti";
}

// Subtask hanya bisa ditandai selesai bila tahapnya sudah dicapai kartu (16 Des 2026, mockup kemudahan 4.2 A; dulu 9 Des 2026 sore:
// hanya tepat di tahap itu). Subtask tahap yang sudah dilewati tetap bisa diselesaikan. Membuka lagi subtask selalu boleh;
// subtask tanpa tahap tidak dibatasi. Padanan SQL: subtasks_before (pesan tahap_belum).
export function canCheckSubtask(board, card, sub) {
  if (sub.done) return true;
  return subtaskStage(board, card, sub) !== "nanti";
}

// Asal bantuan dari teks brief/deskripsi yang ditulis minta_bantuan(): "[Bantuan untuk <tim> · <kartu>] …".
// Dipakai untuk label "Bantuan untuk Prodev › Polybag Premium 40x40" di task Desain dan kartu board tim penolong.
export function helpOrigin(text) {
  const m = /^\[Bantuan untuk (.+?) · (.+?)\]\s*/.exec(text || "");
  return m ? { team: m[1], card: m[2], rest: (text || "").slice(m[0].length) } : null;
}
// Kartu bantuan (penolong): dibuat oleh minta_bantuan() di board tujuan.
export const isHelpCard = (card) => !!card.helpForCard || !!helpOrigin(card.description);

// Ringkasan bantuan yang diminta sebuah kartu, untuk baris tanda di kartu board.
export function helpSummary(list) {
  if (!list?.length) return null;
  const done = list.filter((h) => h.group === "selesai");
  const links = done.reduce((n, h) => n + (h.resultLinks?.length || 0), 0);
  const first = list[0];
  const label = list.length === 1 ? `Bantuan ${first.targetName || "tim lain"}` : `${list.length} bantuan`;
  const status = list.length === 1
    ? (first.group === "selesai" ? `Selesai${links ? ` · ${links} link hasil` : ""}` : helpStatusText(first))
    : `${done.length} selesai${links ? ` · ${links} link hasil` : ""}`;
  return { label, status, done: done.length === list.length };
}

// Lama kartu di tiap kolom (hari kalender) untuk pop-up detail (9 Des 2026, mockup Page 4).
// Kolom kelompok "selesai": waktu berhenti saat kartu masuk (seperti Finish di Desain).
// Waktu di kolom Tertahan juga dicatat ke kolom tempat kartu berhenti (holdMs), untuk tampilan langkah (board > 4 kolom).
export function columnTimes(board, card, now = new Date()) {
  const groupOfCol = (id) => board.columns.find((c) => c.id === id)?.group;
  const ms = {};
  const holdMs = {};
  const range = {};
  let total = 0;
  let prevCol = null;
  for (const seg of columnSegments(card)) {
    const start = new Date(seg.start);
    const isDone = groupOfCol(seg.columnId) === "selesai";
    const end = seg.end ? new Date(seg.end) : isDone ? start : now;
    const d = Math.max(0, end - start);
    ms[seg.columnId] = (ms[seg.columnId] || 0) + d;
    total += d;
    const r = range[seg.columnId] || (range[seg.columnId] = { start: seg.start, end: seg.end });
    r.end = seg.end;
    r.last = seg.start; // masuk terakhir kali (kartu bisa kembali ke kolom yang sama)
    if (groupOfCol(seg.columnId) === "tertahan") {
      if (prevCol) holdMs[prevCol] = (holdMs[prevCol] || 0) + d;
    } else {
      prevCol = seg.columnId;
    }
  }
  return { ms, holdMs, range, total, lastStep: prevCol };
}

// "3 hari", "5 jam", "kurang dari 1 jam" (hari kalender, untuk board tim).
export function fmtSpan(ms) {
  const h = ms / 3600000;
  if (h < 1) return "kurang dari 1 jam";
  if (h < 24) return `${Math.floor(h)} jam`;
  return `${Math.floor(h / 24)} hari`;
}

// Pencarian kartu (kotak cari header): judul, kategori, PIC, peminta, deskripsi, alasan tertahan/ditutup, kolom,
// subtask (nama + PIC), dan komentar (isi + penulis). Tidak peka huruf besar/kecil, cocok sebagian.
export const matchesCard = (card, q, board = null) => {
  const s = (q || "").trim().toLowerCase();
  if (!s) return true;
  const has = (v) => (v || "").toLowerCase().includes(s);
  return [card.title, card.category, card.pic, card.requestedBy, card.description, card.holdReason, card.closedReason, board ? columnOf(board, card)?.name : ""].some(has)
    || card.subtasks.some((t) => has(t.title) || has(t.pic))
    || (card.comments || []).some((m) => has(m.body) || has(m.authorName));
};

const FIELD = { title: "judul", description: "deskripsi", category: "kategori", requested_by: "peminta", pic: "PIC", target_date: "target", stage_plan: "rencana tahap", guests: "tamu kartu" };
// Ringkasan perubahan subtask untuk riwayat, mis. " (deadline 12 Des → 15 Des, PIC Prodev 1 → Prodev 2)".
function subtaskChange(d) {
  const b = d.before;
  if (!b) return "";
  const day = (v) => (v ? new Date(`${v}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" }) : "kosong");
  const parts = [];
  if (b.title !== d.title) parts.push(`nama dari "${b.title}"`);
  if (b.pic !== d.pic) parts.push(`PIC ${b.pic || "kosong"} → ${d.pic || "kosong"}`);
  if (b.start !== d.start) parts.push(`mulai ${day(b.start)} → ${day(d.start)}`);
  if (b.due !== d.due) parts.push(`deadline ${day(b.due)} → ${day(d.due)}`);
  return parts.length ? ` (${parts.join(", ")})` : "";
}

// Rencana tahap: rentang kolom ini (bila diisi) dan apakah kartu sudah lewat rencananya (tidak mengikat, bukan "terlambat").
export const planOf = (card, columnId) => card.stagePlan?.[columnId] || null;
export function isPastPlan(card, todayYmd = new Date().toISOString().slice(0, 10)) {
  const p = planOf(card, card.columnId);
  return !!(p?.end && !card.closed && p.end < todayYmd);
}

// Tanda "Lewat rencana tahap <kolom>" (11, audit Direksi 18 Des 2026): abu (tidak mengikat), dengan tooltip yang membedakan rencana tahap dan target.
export function pastPlanBadge(board, card) {
  if (!isPastPlan(card)) return null;
  const col = board?.columns?.find((c) => c.id === card.columnId);
  const end = planOf(card, card.columnId)?.end;
  const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  return {
    label: `Lewat rencana tahap${col ? ` ${col.name}` : ""}`,
    title: `Rencana tahap${col ? ` ${col.name}` : ""} berakhir ${fmt(end)}${card.targetDate ? `; target kartu ${fmt(card.targetDate)}` : ""}. Rencana tahap tidak mengikat, jadi bukan terlambat.`,
  };
}

// Teks satu baris riwayat kartu.
export function describeHistory(h) {
  const d = h.detail || {};
  switch (h.action) {
    case "dibuat": return `membuat kartu di ${d.column || "kolom pertama"}`;
    case "dipindah": return `memindahkan ke ${d.to}${d.reason ? ` (alasan: ${d.reason})` : ""}`;
    case "ditutup": return `menutup kartu: ${CLOSED[d.kind]?.label || d.kind} (${d.reason})`;
    case "dibuka_lagi": return "membuka lagi kartu";
    case "dihapus": return "menghapus kartu";
    case "dipulihkan": return "memulihkan kartu";
    case "subtask_ditambah": return `menambah subtask "${d.title}"`;
    case "subtask_selesai": return `menyelesaikan subtask "${d.title}"`;
    case "subtask_dibuka": return `membuka lagi subtask "${d.title}"`;
    case "subtask_dihapus": return `menghapus subtask "${d.title}"`;
    case "subtask_diubah": return `mengubah subtask "${d.title}"${subtaskChange(d)}`;
    case "pindah_tempat": return `memindahkan tugas pribadi ke ${d.ke}`;
    case "bantuan_diminta": return `meminta bantuan ${d.target === "desain" ? "Tim Desain" : d.target}: ${d.title}`;
    case "diubah": return "mengubah " + (d.changes || []).map((c) => FIELD[c.field] || c.field).join(", ");
    default: return h.action;
  }
}

// Label status bantuan (dari status_bantuan()).
// Status bantuan ke Tim Desain dalam bahasa peminta (9 Des 2026). Bantuan ke board tim memakai nama kolomnya.
export const HELP_STATUS = { request: "Belum diambil", on_progress: "Dikerjakan", delay: "Ditunda", finish: "Selesai" };
// Status bantuan dengan PIC penolong (12, audit Direksi 18 Des 2026): "Menunggu dimulai Denny" (dulu "Belum diambil · PIC Denny"),
// "Belum ada PIC", "Dikerjakan Denny", "Ditunda". Kartu bantuan di board tim: kelompok status kolomnya.
export function helpStatusText(h) {
  const st = h.group === "belum" ? "request" : h.group === "berjalan" ? "on_progress" : h.group === "tertahan" ? "delay" : h.status;
  if (st === "request" || !st) return h.pic ? `Menunggu dimulai ${h.pic}` : "Belum ada PIC";
  if (st === "on_progress") return h.pic ? `Dikerjakan ${h.pic}` : "Dikerjakan";
  return HELP_STATUS[st] || st;
}

// Pekerjaan yang belum selesai milik satu nama di satu board (15 Des 2026): dipakai saat orang dikeluarkan dari tim,
// karena kartu dan subtask yang PIC-nya dia tidak ikut berpindah (PIC menyimpan nama). Kartu ditutup dan kolom selesai tidak dihitung.
export function openWorkOf(board, cards, name) {
  if (!board || !name) return { cards: 0, subtasks: 0 };
  const live = cards.filter((c) => c.boardId === board.id && !c.closed && groupOf(board, c) !== "selesai");
  return {
    cards: live.filter((c) => c.pic === name).length,
    subtasks: live.reduce((n, c) => n + c.subtasks.filter((s) => !s.done && s.pic === name).length, 0),
  };
}
// Pesan setelah dikeluarkan: sebut pekerjaan yang masih memakai namanya supaya PIC-nya diganti.
export function removedMessage(name, boardName, work) {
  const parts = [work.cards ? `${work.cards} kartu` : "", work.subtasks ? `${work.subtasks} subtask` : ""].filter(Boolean);
  return parts.length
    ? `${name} dikeluarkan dari ${boardName}. Ia masih PIC ${parts.join(" dan ")} yang belum selesai di board itu; ganti PIC-nya di board.`
    : `${name} dikeluarkan dari ${boardName}.`;
}

// Judul dialog kartu baru: "<sebutan> baru", kecuali sebutannya sudah memuat kata "baru" (mis. "Produk Baru").
export const newCardTitle = (board) => {
  const label = (board?.cardLabel || "Kartu").trim();
  return /\bbaru\b/i.test(label) ? label : `${label} baru`;
};
