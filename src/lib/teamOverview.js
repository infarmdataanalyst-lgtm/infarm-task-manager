// Ringkasan kondisi tim saat ini untuk Dashboard dan ringkasan tim (10 Des 2026, mockup Page 7 nomor 7.A:
// Analitik dilebur ke Dashboard). Satu tim = Tim Desain (tabel tasks) atau satu board umum (cards).
// Hanya tim yang boleh dilihat akun ini (Desain: canSeeDesign; board: akses edit/lihat, bukan tamu).

import { canSeeDesign } from "./roles";
import { daysBetween, isOverdue, daysLate, parseDay, today } from "./dates";
import { boardAccess, columnOf, daysInColumn, groupOf, isCardLate, isSubtaskLate } from "../data/boardModel";

// Board umum: kartu dianggap lama bila berjalan lebih dari sekian hari di satu kolom.
export const STUCK_DAYS = 21;
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
export const teamName = (board) => (board ? board.name.replace(/^Tim /, "") : "Desain");

// Sejak kapan task Desain berada di kolomnya sekarang (sesi kerja yang masih terbuka).
const taskSince = (t) => {
  const open = [...(t.workSessions || [])].reverse().find((w) => !w.endedAt);
  return open?.startedAt || t.startedAt || t.createdAt;
};
const STATUS_LABEL = { request: "Request", on_progress: "On Progress", delay: "Delay", finish: "Finish" };

// Semua tim yang terlihat: { key, board, division, name, href, summary, kind } diurutkan per divisi.
export function visibleTeams({ boards, divisions, member }) {
  const out = [];
  const desain = boards.find((b) => b.slug === "desain");
  if (canSeeDesign(member)) out.push({ key: "desain", kind: "desain", board: null, division: desain?.divisionId || "marketing", name: "Desain", href: "/tim" });
  boards
    .filter((b) => b.kind !== "desain" && ["edit", "view"].includes(boardAccess(b, member)))
    .forEach((b) => out.push({ key: b.slug, kind: "board", board: b, division: b.divisionId, name: teamName(b), href: `/tim/board/${b.slug}` }));
  const order = divisions.map((d) => d.id);
  return out
    .map((t) => ({ ...t, divisionName: divisions.find((d) => d.id === t.division)?.name || "", summary: `/tim/dashboard/${t.key}` }))
    .sort((a, b) => order.indexOf(a.division) - order.indexOf(b.division));
}

// Angka sekarang satu tim: aktif, tertahan/delay, terlambat, selesai bulan ini.
export function teamNumbers(team, { tasks, cards, now = new Date() }) {
  const monthStart = startOfMonth(now);
  if (team.kind === "desain") {
    return {
      active: tasks.filter((t) => t.status !== "finish").length,
      held: tasks.filter((t) => t.status === "delay").length,
      late: tasks.filter(isOverdue).length,
      done: tasks.filter((t) => t.status === "finish" && t.finishedAt && new Date(t.finishedAt) >= monthStart).length,
    };
  }
  const b = team.board;
  const mine = cards.filter((c) => c.boardId === b.id && !c.closed);
  const grp = (c) => groupOf(b, c);
  return {
    active: mine.filter((c) => ["belum", "berjalan"].includes(grp(c))).length,
    held: mine.filter((c) => grp(c) === "tertahan").length,
    late: mine.filter((c) => grp(c) !== "selesai" && (c.subtasks.some(isSubtaskLate) || isCardLate(b, c))).length,
    done: mine.filter((c) => grp(c) === "selesai" && c.columnSince && new Date(c.columnSince) >= monthStart).length,
  };
}

// Yang perlu perhatian di satu tim: tertahan/delay, terlambat, dan (board) lebih dari STUCK_DAYS hari di satu kolom.
// Urutan: tertahan dulu, lalu terlambat, lalu yang paling lama.
export function teamAttention(team, { tasks, cards, now = new Date() }) {
  const items = [];
  if (team.kind === "desain") {
    tasks.filter((t) => t.status !== "finish").forEach((t) => {
      const held = t.status === "delay";
      const late = isOverdue(t);
      if (!held && !late) return;
      items.push({
        key: `t${t.id}`, team: team.name, title: t.title, to: `/tim/task/${t.id}`,
        tag: held ? "Delay" : "Terlambat", tone: held ? "tertahan" : "gagal", rank: held ? 0 : 1,
        sub: held ? `Delay · ${t.delayReason || "alasan belum ditulis"}${t.pic ? ` · ${t.pic}` : ""}` : `${STATUS_LABEL[t.status]} · lewat deadline${t.pic ? ` · ${t.pic}` : ""}`,
        days: held ? daysBetween(taskSince(t), now) : daysLate(t),
      });
    });
  } else {
    const b = team.board;
    cards.filter((c) => c.boardId === b.id && !c.closed).forEach((c) => {
      const g = groupOf(b, c);
      if (g === "selesai") return;
      const days = daysInColumn(c, now);
      const lateSubs = c.subtasks.filter(isSubtaskLate).length;
      const cardLate = isCardLate(b, c);
      const col = columnOf(b, c)?.name || "";
      const base = { key: `c${c.id}`, team: team.name, title: c.title, to: `/tim/board/${b.slug}/kartu/${c.id}`, days };
      if (g === "tertahan") items.push({ ...base, tag: "Tertahan", tone: "tertahan", rank: 0, sub: `${col} · ${c.holdReason || "alasan belum ditulis"}` });
      else if (lateSubs || cardLate) {
        items.push({ ...base, tag: "Terlambat", tone: "gagal", rank: 1,
          sub: `${col} · ${cardLate ? `lewat target ${daysBetween(parseDay(c.targetDate), today())} hari` : `${lateSubs} subtask lewat deadline`}` });
      } else if (g === "berjalan" && days > STUCK_DAYS) items.push({ ...base, tag: "Lama", tone: "berjalan", rank: 2, sub: `${col} · lebih dari ${STUCK_DAYS} hari di kolom ini` });
    });
  }
  return items.sort((a, b) => a.rank - b.rank || b.days - a.days);
}

// Nama PIC urut abjad; pekerjaan tanpa PIC jadi satu baris "Belum ada PIC" di akhir (16 Des 2026: dulu tidak terhitung di mana pun).
const withNoPic = (pics) => {
  const names = [...new Set(pics.filter(Boolean))].sort();
  return pics.some((p) => !p) ? [...names, ""] : names;
};

// Isi tab "Sekarang": jumlah per kolom, selesai terbaru, dan pekerjaan per orang saat ini.
export function teamNow(team, { tasks, cards, now = new Date() }) {
  if (team.kind === "desain") {
    const cols = ["request", "on_progress", "delay"].map((s) => ({ name: STATUS_LABEL[s], n: tasks.filter((t) => t.status === s).length }));
    const recent = tasks.filter((t) => t.status === "finish" && t.finishedAt).sort((a, b) => new Date(b.finishedAt) - new Date(a.finishedAt)).slice(0, 6)
      .map((t) => ({ key: t.id, title: t.title, at: t.finishedAt, who: t.pic, to: `/tim/task/${t.id}` }));
    const names = withNoPic(tasks.filter((t) => t.status !== "finish").map((t) => t.pic));
    const people = names.map((name) => {
      const own = tasks.filter((t) => (t.pic || "") === name && t.status !== "finish");
      return { name, request: own.filter((t) => t.status === "request").length, active: own.filter((t) => t.status === "on_progress").length,
        held: own.filter((t) => t.status === "delay").length, late: own.filter(isOverdue).length, noPic: !name };
    });
    return { cols, recent, recentTitle: "Selesai terbaru", people, heldLabel: "Delay", activeLabel: "On Progress", waitLabel: "Request" };
  }
  const b = team.board;
  const mine = cards.filter((c) => c.boardId === b.id && !c.closed);
  const grp = (c) => groupOf(b, c);
  const cols = b.columns.filter((col) => col.group !== "selesai").map((col) => ({ name: col.name, n: mine.filter((c) => c.columnId === col.id).length, held: col.group === "tertahan" }));
  const recent = mine.filter((c) => grp(c) === "selesai" && c.columnSince).sort((a, b2) => new Date(b2.columnSince) - new Date(a.columnSince)).slice(0, 6)
    .map((c) => ({ key: c.id, title: c.title, at: c.columnSince, who: c.pic, to: `/tim/board/${b.slug}/kartu/${c.id}` }));
  const names = withNoPic(mine.filter((c) => grp(c) !== "selesai").map((c) => c.pic));
  const people = names.map((name) => {
    const own = mine.filter((c) => (c.pic || "") === name && grp(c) !== "selesai");
    return { name, request: own.filter((c) => grp(c) === "belum").length, active: own.filter((c) => grp(c) === "berjalan").length,
      held: own.filter((c) => grp(c) === "tertahan").length, late: own.filter((c) => c.subtasks.some(isSubtaskLate) || isCardLate(b, c)).length, noPic: !name };
  });
  return { cols, recent, recentTitle: b.slug === "prodev" ? "Launching terbaru" : "Selesai terbaru", people, heldLabel: "Tertahan", activeLabel: "Berjalan", waitLabel: "Belum mulai" };
}

// Dashboard (10 Des 2026, mockup Page 9 nomor 9.5): isi kartu kondisi tim dan angka utama.
// counts = jumlah sekarang per kolom/kelompok (tanpa selesai); done/donePrev = selesai pada periode/periode sebelumnya (task Desain, kartu board);
// onTime/withDeadline = selesai pada periode yang punya deadline/target; weekly = selesai per minggu (weeks dari lastWeeks()).
export function teamFlow(team, { tasks, cards, range, prev, weeks }) {
  const inR = (iso, r) => !!iso && new Date(iso) >= r.from && new Date(iso) < r.to;
  const endOfDay = (ymd) => parseDay(ymd).getTime() + 86400000 - 1;
  if (team.kind === "desain") {
    const fin = tasks.filter((t) => t.status === "finish" && t.finishedAt);
    const cur = fin.filter((t) => inR(t.finishedAt, range));
    const dl = cur.filter((t) => t.dueDate);
    return {
      counts: [["belum", "Request", "request"], ["berjalan", "On Progress", "on_progress"], ["tertahan", "Delay", "delay"]].map(([group, label, s]) => ({ group, label, n: tasks.filter((t) => t.status === s).length })),
      done: cur.length, donePrev: fin.filter((t) => inR(t.finishedAt, prev)).length,
      withDeadline: dl.length, onTime: dl.filter((t) => new Date(t.finishedAt).getTime() <= endOfDay(t.dueDate)).length,
      weekly: weeks.map((w) => fin.filter((t) => inR(t.finishedAt, w)).length),
    };
  }
  const b = team.board;
  const mine = cards.filter((c) => c.boardId === b.id && !c.closed);
  const fin = mine.filter((c) => groupOf(b, c) === "selesai" && c.columnSince);
  const cur = fin.filter((c) => inR(c.columnSince, range));
  const dl = cur.filter((c) => c.targetDate);
  return {
    counts: [["belum", "Belum mulai"], ["berjalan", "Berjalan"], ["tertahan", "Tertahan"]].map(([group, label]) => ({ group, label, n: mine.filter((c) => groupOf(b, c) === group).length })),
    done: cur.length, donePrev: fin.filter((c) => inR(c.columnSince, prev)).length,
    withDeadline: dl.length, onTime: dl.filter((c) => new Date(c.columnSince).getTime() <= endOfDay(c.targetDate)).length,
    weekly: weeks.map((w) => fin.filter((c) => inR(c.columnSince, w)).length),
  };
}
