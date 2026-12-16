// Jadwal untuk Timeline dan Kalender (8 Des 2026): tanggal sederhana (YYYY-MM-DD, zona lokal) dan pembentuk item
// dari board umum (kartu, subtask, rencana tahap) dan board Desain (task). Satu bentuk item untuk semua tim:
// { id, title, sub, start, end, color, late, done, held, heldWord, href }  — start kosong = hanya deadline (titik di tanggal end).

import { GROUPS, groupOf, isSubtaskLate } from "../data/boardModel";

export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseYmd = (s) => (s ? new Date(`${s.slice(0, 10)}T00:00:00`) : null);
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const dayDiff = (a, b) => Math.round((parseYmd(ymd(b)) - parseYmd(ymd(a))) / 86400000);
export const startOfWeek = (d) => {
  const x = parseYmd(ymd(d));
  return addDays(x, -((x.getDay() + 6) % 7)); // Senin
};
export const todayYmd = () => ymd(new Date());
const localDay = (iso) => (iso ? ymd(new Date(iso)) : null);

// Yang sudah selesai berakhir di tanggal selesainya, bukan di deadline (14 Des 2026): selesai lebih awal = bar lebih pendek,
// selesai terlambat = bar memanjang sampai tanggal selesai. Deadline tetap disebut di keterangan.
const fmtShort = (s) => parseYmd(s).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
function doneSpan(start, end, doneDay) {
  if (!doneDay) return { start, end, note: "" };
  const s = start && start <= doneDay ? start : null;
  const note = ` · selesai ${fmtShort(doneDay)}${end && end !== doneDay ? ` (deadline ${fmtShort(end)})` : ""}`;
  return { start: s && s !== doneDay ? s : null, end: doneDay, note };
}

// Rentang item: [awal, akhir] (YYYY-MM-DD). Hanya satu tanggal = titik.
export const itemSpan = (it) => [it.start || it.end, it.end || it.start];

// Item subtask (board umum).
export function subtaskItem(board, card, s, color) {
  const span = doneSpan(s.startDate, s.dueDate, s.done ? localDay(s.doneAt) : null);
  return {
    id: `s-${s.id}`, title: s.title, sub: `${card.title}${s.pic ? ` · ${s.pic}` : ""}${span.note}`, start: span.start, end: span.end,
    color, late: isSubtaskLate(s), done: s.done, held: !s.done && groupOf(board, card) === "tertahan",
    href: `/tim/board/${board.slug}/kartu/${card.id}`, pic: s.pic, cardId: card.id, boardSlug: board.slug,
  };
}

// Rencana tahap kartu sebagai bar tipis (warna kelompok status kolom).
export function planItems(board, card) {
  return board.columns
    .filter((c) => card.stagePlan?.[c.id] && (card.stagePlan[c.id].start || card.stagePlan[c.id].end))
    .map((c) => ({
      id: `p-${card.id}-${c.id}`, title: c.name, sub: card.title, start: card.stagePlan[c.id].start || null, end: card.stagePlan[c.id].end || null,
      color: GROUPS[c.group]?.dot || "#71717a", plan: true, href: `/tim/board/${board.slug}/kartu/${card.id}`,
    }));
}

// Target kartu (titik) bila ada.
export function cardTargetItem(board, card, color) {
  if (!card.targetDate) return null;
  const done = groupOf(board, card) === "selesai";
  const span = doneSpan(null, card.targetDate, done ? localDay(card.columnSince) : null);
  return {
    id: `k-${card.id}`, title: done ? card.title : `Target: ${card.title}`, sub: `${board.name}${span.note}`, start: null, end: span.end, color,
    done, href: `/tim/board/${board.slug}/kartu/${card.id}`, pic: card.pic, cardId: card.id, boardSlug: board.slug, target: true,
  };
}

// Task Desain: mulai dikerjakan (atau masuk) sampai deadline.
export function taskItem(t, color) {
  const start0 = t.status === "request" ? null : localDay(t.startedAt || t.createdAt);
  const due = t.dueDate || null;
  const span = t.status === "finish" && t.finishedAt
    ? doneSpan(start0, due, localDay(t.finishedAt))
    : { start: start0 && due && start0 > due ? due : start0, end: due, note: "" };
  return {
    id: `t-${t.id}`, title: t.title, sub: `${t.requesterName} (${t.division})${t.pic ? ` · ${t.pic}` : ""}${span.note}`,
    start: span.start, end: span.end, color,
    late: t.status !== "finish" && !!due && due < todayYmd(), done: t.status === "finish",
    held: t.status === "delay", heldWord: "Delay", // 7.2–7.3 (16 Des 2026): Delay = tertahan, digambar oranye bergaris miring
    href: `/tim/task/${t.id}`, pic: t.pic, boardSlug: "desain",
  };
}

// Item berjadwal yang menyentuh rentang [from, to].
export const inRange = (it, from, to) => {
  const [a, b] = itemSpan(it);
  return !!a && a <= to && b >= from;
};

// Warna tim/orang yang konsisten.
export const PALETTE = ["#00843b", "#b45309", "#0e7490", "#7c3aed", "#be185d", "#4d7c0f", "#c2410c", "#3f3f46"];
