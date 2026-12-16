// Data untuk grafik Dashboard bertingkat (14 Des 2026, mockup Page 17 + Page 18):
// aliran masuk vs selesai per minggu, posisi (kecepatan vs ketepatan), aliran kerja bertumpuk per status (cumulative flow),
// ritme harian (selesai per hari), dan angka per orang di satu tim. Satu tim = Tim Desain (tasks) atau board umum (cards),
// seperti di teamOverview.js. Kartu pribadi tidak ikut (useBoards().cards sudah tanpa kartu pribadi).

import { finishedOnTime, parseDay } from "./dates";
import { within } from "./periods";
import { stageMinutes, workMinutesBetween, WORKDAY_MINUTES } from "./worktime";
import { columnSegments, groupOf } from "../data/boardModel";

const DAY = 86400000;
const endOfDay = (ymd) => parseDay(ymd).getTime() + DAY - 1;
const ms = (iso) => new Date(iso).getTime();
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Pekerjaan satu tim dalam bentuk seragam: { id, createdAt, doneAt (null = belum), dueDate, pic, subtasks[], days (hari kerja sampai selesai), statusAt(t) }.
export function teamItems(team, { tasks, cards }) {
  if (team.kind === "desain") {
    return tasks.filter((t) => !t.deletedAt).map((t) => ({
      id: t.id, createdAt: t.createdAt, doneAt: t.status === "finish" ? t.finishedAt : null, dueDate: t.dueDate, pic: t.pic, subtasks: [],
      onTime: t.status === "finish" && t.dueDate ? finishedOnTime(t) : null,
      days: t.status === "finish" ? stageMinutes(t).total / WORKDAY_MINUTES : null,
      statusAt: (at) => {
        if (ms(t.createdAt) > at) return null;
        if (t.finishedAt && t.status === "finish" && ms(t.finishedAt) <= at) return "selesai";
        const s = (t.workSessions || []).find((w) => ms(w.startedAt) <= at && (!w.endedAt || ms(w.endedAt) > at));
        return s ? ({ request: "belum", on_progress: "berjalan", delay: "tertahan" }[s.status] || "belum") : t.status === "finish" ? "selesai" : "belum";
      },
    }));
  }
  const b = team.board;
  const groupById = Object.fromEntries(b.columns.map((c) => [c.id, c.group]));
  return cards.filter((c) => c.boardId === b.id).map((c) => {
    const done = !c.closed && groupOf(b, c) === "selesai" ? c.columnSince : null;
    const segs = columnSegments(c);
    return {
      id: c.id, createdAt: c.createdAt, doneAt: done, dueDate: c.targetDate, pic: c.pic, subtasks: c.subtasks || [],
      onTime: done && c.targetDate ? ms(done) <= endOfDay(c.targetDate) : null,
      days: done ? workMinutesBetween(c.createdAt, done) / WORKDAY_MINUTES : null,
      statusAt: (at) => {
        if (ms(c.createdAt) > at) return null;
        if (c.closed && c.closedAt && ms(c.closedAt) <= at) return null;
        const s = segs.find((x) => ms(x.start) <= at && (!x.end || ms(x.end) > at)) || segs[segs.length - 1];
        return groupById[s?.columnId] || "belum";
      },
    };
  });
}

// Ringkasan satu tim untuk periode + 8 minggu: masuk/selesai per minggu, tepat waktu periode ini dan sebelumnya, rata-rata hari kerja per pekerjaan.
export function teamPerf(team, ctx, { range, prev, weeks }) {
  const items = teamItems(team, ctx);
  const doneIn = (r) => items.filter((x) => x.doneAt && within(x.doneAt, r));
  const cur = doneIn(range);
  const old = doneIn(prev);
  const pct = (list) => {
    const dl = list.filter((x) => x.onTime !== null);
    return { onTime: dl.filter((x) => x.onTime).length, withDeadline: dl.length, pct: dl.length ? Math.round((dl.filter((x) => x.onTime).length / dl.length) * 100) : null };
  };
  const days = cur.map((x) => x.days).filter((d) => d !== null);
  return {
    done: cur.length, donePrev: old.length,
    ...pct(cur), prevPct: pct(old).pct,
    avgDays: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null,
    inWeekly: weeks.map((w) => items.filter((x) => within(x.createdAt, w)).length),
    outWeekly: weeks.map((w) => items.filter((x) => x.doneAt && within(x.doneAt, w)).length),
  };
}

// Aliran kerja bertumpuk: jumlah per kelompok status pada akhir tiap minggu (selesai = selesai sejak awal 8 minggu).
export function cumulativeFlow(teams, ctx, weeks) {
  const all = teams.flatMap((t) => teamItems(t, ctx));
  const start = weeks[0].from.getTime();
  return weeks.map((w) => {
    const at = Math.min(w.to.getTime() - 1, Date.now());
    const n = { belum: 0, berjalan: 0, tertahan: 0, selesai: 0 };
    all.forEach((x) => {
      const g = x.statusAt(at);
      if (!g) return;
      if (g === "selesai") { if (x.doneAt && ms(x.doneAt) >= start) n.selesai += 1; return; }
      n[g] += 1;
    });
    return n;
  });
}

// 28 hari (4 minggu Sen–Min) sampai minggu ini.
export function lastDays(weeks, n = 4) {
  const from = weeks[weeks.length - n].from;
  return Array.from({ length: n * 7 }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i));
}
const sameDay = (iso, d) => {
  const x = new Date(iso);
  return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x.getDate() === d.getDate();
};

// Selesai per hari satu tim (task/kartu), atau satu orang di tim itu (sebagai PIC + subtask miliknya).
export function dailyDone(team, ctx, days, name = null) {
  const items = teamItems(team, ctx);
  return days.map((d) => {
    let n = items.filter((x) => x.doneAt && (!name || x.pic === name) && sameDay(x.doneAt, d)).length;
    if (name) n += items.reduce((k, x) => k + x.subtasks.filter((s) => s.pic === name && s.done && s.doneAt && sameDay(s.doneAt, d)).length, 0);
    return n;
  });
}

// Angka per orang di satu tim: selesai (sekarang/lalu), tepat waktu (sekarang/lalu), median hari kerja per pekerjaan, ritme harian.
export function peopleInTeam(team, names, ctx, { range, prev, days }) {
  const items = teamItems(team, ctx);
  const row = (name, r) => {
    const own = items.filter((x) => x.pic === name && x.doneAt && within(x.doneAt, r));
    const subs = items.flatMap((x) => x.subtasks.filter((s) => s.pic === name && s.done && s.doneAt && within(s.doneAt, r)));
    const dl = [...own.filter((x) => x.onTime !== null).map((x) => x.onTime), ...subs.filter((s) => s.dueDate).map((s) => ms(s.doneAt) <= endOfDay(s.dueDate))];
    return { done: own.length + subs.length, pct: dl.length ? Math.round((dl.filter(Boolean).length / dl.length) * 100) : null, dl: dl.length, days: own.map((x) => x.days).filter((d) => d !== null) };
  };
  return names.map((name) => {
    const cur = row(name, range);
    const old = row(name, prev);
    return { name, done: cur.done, donePrev: old.done, pct: cur.pct, pctPrev: old.pct, withDeadline: cur.dl, medianDays: median(cur.days), daily: dailyDone(team, ctx, days, name) };
  });
}

export { median };
