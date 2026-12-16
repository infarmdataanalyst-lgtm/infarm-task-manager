// Kinerja pegawai lintas tim (10 Des 2026, mockup Page 9 nomor 9.3 dan 9.5): Dashboard "Kinerja pegawai" (Kartu / Peta) dan profil orang.
// Satu orang = anggota (bukan tamu) dari tim yang terlihat akun ini. Pekerjaannya dihitung dari nama PIC:
// task Desain (PIC), kartu board tim (PIC), dan subtask (PIC). Angka per orang hanya untuk SPV (divisinya), Direksi, dan Admin (canSeePeople).
// Tepat waktu hanya menghitung pekerjaan yang punya deadline/target (keputusan 10 Des 2026, daftar A nomor 1).

import { finishedOnTime, isOverdue, parseDay } from "./dates";
import { within } from "./periods";
import { workMinutesBetween, stageMinutes, WORKDAY_MINUTES } from "./worktime";
import { columnSegments, groupOf, isCardLate, isSubtaskLate } from "../data/boardModel";

const DAY = 86400000;
// Batas label status (bisa diubah setelah dipakai): dipegang bersamaan sekarang >= OVERLOAD = Kelebihan beban; terlambat >= LATE_ALERT = Perlu perhatian.
export const OVERLOAD = 5;
export const LATE_ALERT = 3;
// Dashboard otomatis memakai Peta bila orang yang terlihat lebih dari angka ini (keputusan 10 Des 2026).
export const PETA_FROM = 6;
export const WEEKS = 8;

export const STATUS = {
  beban: { label: "Kelebihan beban", rank: 0, tone: "gagal" },
  perhatian: { label: "Perlu perhatian", rank: 1, tone: "tertahan" },
  normal: { label: "Normal", rank: 2, tone: "selesai" },
  kosong: { label: "Belum ada data", rank: 3, tone: "netral" },
};

// `search` = periode dari URL halaman asal (?periode= / ?dari=&sampai=) supaya profil memakai periode yang sama.
export const personPath = (name, search = "") => `/tim/dashboard/orang/${encodeURIComponent(name)}${search}`;

// Orang yang terlihat: anggota tim-tim dari visibleTeams(). SPV hanya tim di divisinya. members = anggota aktif (nama, warna, peran).
// privateBoards (11 Des 2026): board tugas pribadi yang boleh dilihat akun ini (sudah disaring RLS / privateVisible); ikut sebagai "tim"
// Tugas pribadi pemiliknya, sehingga SPV yang tidak menjadi anggota tim mana pun tetap terukur. Direksi dan Admin tidak diukur.
export function visiblePeople(teams, { boards, members, member, privateBoards = [], divisions = [] }) {
  const scoped = member?.role === "admin" || member?.role === "bod" ? teams : teams.filter((t) => (member?.spvDivisions || []).includes(t.division));
  const byEmail = new Map();
  scoped.forEach((t) => {
    const board = t.kind === "desain" ? boards.find((b) => b.slug === "desain") : t.board;
    (board?.members || []).filter((x) => x.access === "anggota").forEach((x) => {
      const m = members.find((y) => y.email === x.email);
      if (!m) return;
      const p = byEmail.get(m.email) || { email: m.email, name: m.name, color: m.color, teams: [] };
      p.teams.push(t);
      byEmail.set(m.email, p);
    });
  });
  privateBoards.forEach((b) => {
    const m = members.find((y) => y.email === b.ownerEmail);
    if (!m || !["anggota", "spv"].includes(m.role) || m.email === member?.email) return;
    const p = byEmail.get(m.email) || { email: m.email, name: m.name, color: m.color, teams: [] };
    const divId = m.role === "spv" ? divisions.find((d) => d.spvEmail === m.email)?.id : p.teams[0]?.division;
    p.teams.push({ key: `pribadi:${b.id}`, kind: "board", board: b, name: "Tugas pribadi", division: divId || null,
      divisionName: divisions.find((d) => d.id === divId)?.name || "Tanpa divisi", summary: `/tim/board/${b.slug}` });
    byEmail.set(m.email, p);
  });
  return [...byEmail.values()].filter((p) => !["bod", "admin"].includes(members.find((y) => y.email === p.email)?.role));
}

// Senin pukul 00.00 dari minggu tanggal d.
const mondayOf = (d) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
export function lastWeeks(now = new Date(), n = WEEKS) {
  const start = mondayOf(now);
  return Array.from({ length: n }, (_, i) => {
    const from = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7 * (n - 1 - i));
    return { from, to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7) };
  });
}
// Hari kerja (Sen–Jum) pada rentang, sampai hari ini.
function workdays(range, now) {
  const out = [];
  const end = Math.min(range.to.getTime(), now.getTime());
  for (let d = new Date(range.from); d.getTime() < end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    if (d.getDay() !== 0 && d.getDay() !== 6) out.push(d);
  }
  return out;
}
const overlapsDay = (start, end, d) => {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8).getTime();
  const e = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 17).getTime();
  return new Date(start).getTime() < e && new Date(end).getTime() > s;
};
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const endOfDay = (ymd) => parseDay(ymd).getTime() + DAY - 1;

// Angka satu orang di satu tim. ctx = { tasks, cards, range, now, weeks }.
export function teamStats(name, team, { tasks, cards, range, now, weeks }) {
  const r = { team, active: 0, activeParts: { task: 0, kartu: 0, subtask: 0 }, concurrentNow: 0, late: 0, done: { task: 0, kartu: 0, subtask: 0 }, onTime: 0, withDeadline: 0,
    weekly: weeks.map(() => 0), firstAt: null, intervals: [], medianMin: null, medianDays: null, attention: [] };
  const seen = (iso) => { if (iso && (!r.firstAt || new Date(iso) < new Date(r.firstAt))) r.firstAt = iso; };
  const addWeekly = (iso) => { const i = weeks.findIndex((w) => within(iso, w)); if (i >= 0) r.weekly[i] += 1; };
  if (team.kind === "desain") {
    const mine = tasks.filter((t) => t.pic === name);
    const workMins = [];
    mine.forEach((t) => {
      seen(t.createdAt);
      if (t.status !== "finish") {
        r.active += 1;
        r.activeParts.task += 1;
        if (t.status === "on_progress" || t.status === "delay") r.concurrentNow += 1;
        if (isOverdue(t)) { r.late += 1; r.attention.push({ key: `t${t.id}`, title: t.title, tag: "Terlambat", tone: "gagal", sub: `${team.name} · lewat deadline`, to: `/tim/task/${t.id}` }); }
        else if (t.status === "delay") r.attention.push({ key: `t${t.id}`, title: t.title, tag: "Delay", tone: "tertahan", sub: `${team.name} · ${t.delayReason || "alasan belum ditulis"}`, to: `/tim/task/${t.id}` });
      }
      if (t.status === "finish" && t.finishedAt) {
        addWeekly(t.finishedAt);
        if (within(t.finishedAt, range)) {
          r.done.task += 1;
          workMins.push(stageMinutes(t).on_progress);
          if (t.dueDate) { r.withDeadline += 1; if (finishedOnTime(t)) r.onTime += 1; }
        }
      }
      (t.workSessions || []).filter((w) => w.status === "on_progress" || w.status === "delay").forEach((w) => r.intervals.push([w.startedAt, w.endedAt || now]));
    });
    r.medianMin = median(workMins);
    return r;
  }
  const b = team.board;
  const groupById = Object.fromEntries(b.columns.map((c) => [c.id, c.group]));
  const boardCards = cards.filter((c) => c.boardId === b.id);
  const leadDays = [];
  boardCards.forEach((c) => {
    if (c.pic === name) {
      seen(c.createdAt);
      const g = groupOf(b, c);
      if (!c.closed && g !== "selesai") {
        r.active += 1;
        r.activeParts.kartu += 1;
        if (g === "berjalan" || g === "tertahan") r.concurrentNow += 1;
        if (isCardLate(b, c)) { r.late += 1; r.attention.push({ key: `c${c.id}`, title: c.title, tag: "Terlambat", tone: "gagal", sub: `${team.name} · lewat target`, to: `/tim/board/${b.slug}/kartu/${c.id}` }); }
        else if (g === "tertahan") r.attention.push({ key: `c${c.id}`, title: c.title, tag: "Tertahan", tone: "tertahan", sub: `${team.name} · ${c.holdReason || "alasan belum ditulis"}`, to: `/tim/board/${b.slug}/kartu/${c.id}` });
      }
      if (!c.closed && g === "selesai" && c.columnSince) {
        addWeekly(c.columnSince);
        if (within(c.columnSince, range)) {
          r.done.kartu += 1;
          leadDays.push(workMinutesBetween(c.createdAt, c.columnSince) / WORKDAY_MINUTES);
          if (c.targetDate) { r.withDeadline += 1; if (new Date(c.columnSince).getTime() <= endOfDay(c.targetDate)) r.onTime += 1; }
        }
      }
      columnSegments(c).forEach((s) => {
        const g2 = groupById[s.columnId];
        if (g2 === "berjalan" || g2 === "tertahan") r.intervals.push([s.start, s.end || now]);
      });
    }
    c.subtasks.filter((s) => s.pic === name).forEach((s) => {
      seen(s.createdAt);
      if (!s.done && !c.closed) {
        r.active += 1;
        r.activeParts.subtask += 1;
        if (isSubtaskLate(s)) { r.late += 1; r.attention.push({ key: `s${s.id}`, title: s.title, tag: "Subtask terlambat", tone: "gagal", sub: `${team.name} · ${c.title}`, to: `/tim/board/${b.slug}/kartu/${c.id}` }); }
      }
      if (s.done && s.doneAt) {
        addWeekly(s.doneAt);
        if (within(s.doneAt, range)) {
          r.done.subtask += 1;
          if (s.dueDate) { r.withDeadline += 1; if (new Date(s.doneAt).getTime() <= endOfDay(s.dueDate)) r.onTime += 1; }
        }
      }
    });
  });
  r.medianDays = median(leadDays);
  return r;
}

// Gabungan semua tim satu orang + label status. ctx = { tasks, cards, range, now }.
export function personStats(person, ctx) {
  const weeks = ctx.weeks || lastWeeks(ctx.now);
  const per = person.teams.map((t) => teamStats(person.name, t, { ...ctx, weeks }));
  const sum = (f) => per.reduce((n, x) => n + f(x), 0);
  const done = { task: sum((x) => x.done.task), kartu: sum((x) => x.done.kartu), subtask: sum((x) => x.done.subtask) };
  const firstAt = per.map((x) => x.firstAt).filter(Boolean).sort()[0] || null;
  const weekly = weeks.map((w, i) => (firstAt && w.to > new Date(firstAt) ? sum((x) => x.weekly[i]) : null));
  // Beban bersamaan: rata-rata dan maksimum jumlah pekerjaan yang dipegang (berjalan/tertahan) per hari kerja pada periode.
  const days = workdays(ctx.range, ctx.now);
  const intervals = per.flatMap((x) => x.intervals);
  const perDay = days.map((d) => intervals.filter(([s, e]) => overlapsDay(s, e, d)).length);
  const used = perDay.filter((_, i) => !firstAt || days[i] >= new Date(new Date(firstAt).toDateString()));
  const loadAvg = used.length ? Math.round((used.reduce((a, b) => a + b, 0) / used.length) * 10) / 10 : null;
  const out = {
    person, per, done, doneTotal: done.task + done.kartu + done.subtask,
    active: sum((x) => x.active), activeParts: { task: sum((x) => x.activeParts.task), kartu: sum((x) => x.activeParts.kartu), subtask: sum((x) => x.activeParts.subtask) }, concurrentNow: sum((x) => x.concurrentNow), late: sum((x) => x.late),
    onTime: sum((x) => x.onTime), withDeadline: sum((x) => x.withDeadline), weekly, loadAvg, loadMax: used.length ? Math.max(...used) : null,
    attention: per.flatMap((x) => x.attention),
    hasData: !!firstAt,
  };
  out.onTimePct = out.withDeadline ? Math.round((out.onTime / out.withDeadline) * 100) : null;
  out.status = !out.hasData ? "kosong" : out.concurrentNow >= OVERLOAD ? "beban" : out.late >= LATE_ALERT ? "perhatian" : "normal";
  return out;
}

// Teks "38 task · 3 kartu · 11 subtask" (bagian 0 tidak ditulis).
export const doneText = (done, none = "belum ada") => [["task", done.task], ["kartu", done.kartu], ["subtask", done.subtask]].filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(" · ") || none;

// Kelebihan beban dibanding rekan setim (10 Des 2026): "Kelebihan beban" hanya bila dikerjakan bersamaan >= OVERLOAD dan juga
// >= 1,5 kali median rekan di tim yang sama. Tim yang memang memegang banyak pekerjaan paralel (mis. Prodev, satu kartu = satu produk)
// tidak otomatis dianggap kelebihan beban. Dipakai setelah personStats() untuk semua orang yang terlihat.
export function withTeamContext(stats) {
  return stats.map((s) => {
    if (s.status !== "beban") return s;
    const keys = new Set(s.person.teams.map((t) => t.key));
    const peers = stats.filter((x) => x.person.teams.some((t) => keys.has(t.key))).map((x) => x.concurrentNow);
    const mid = median(peers) || 0;
    if (s.concurrentNow >= 1.5 * mid) return s;
    return { ...s, status: s.late >= LATE_ALERT ? "perhatian" : "normal" };
  });
}
export const fmtLoad = (x) => (x === null || x === undefined ? "–" : String(x).replace(".", ","));
