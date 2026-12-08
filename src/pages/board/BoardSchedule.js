// Tampilan Timeline dan Kalender board umum (8 Des 2026): rencana tahap, target kartu, dan subtask berjadwal.
// Kelompokkan per kartu (bisa dibuka per subtask) atau per PIC (beban kerja). Mockup Page 2 nomor 17–19.

import React, { useMemo, useState } from "react";
import { Avatar } from "../../components/ui";
import { CalendarView, Timeline } from "../../components/Schedule";
import { cardTargetItem, planItems, subtaskItem } from "../../lib/schedule";
import { columnOf, groupOf } from "../../data/boardModel";

const withView = (items, suffix) => items.map((it) => ({ ...it, href: `${it.href}${suffix}` }));

export function scheduleItems(board, cards, colorOf, suffix = "") {
  const all = [];
  cards.filter((c) => !c.closed).forEach((c) => {
    const target = cardTargetItem(board, c, colorOf(c.pic));
    if (target) all.push(target);
    c.subtasks.filter((s) => s.dueDate || s.startDate).forEach((s) => all.push(subtaskItem(board, c, s, colorOf(s.pic))));
  });
  return withView(all, suffix);
}

function unscheduledOf(board, cards, suffix) {
  const out = [];
  cards.filter((c) => !c.closed && groupOf(board, c) !== "selesai").forEach((c) => {
    const dated = c.targetDate || c.subtasks.some((s) => s.dueDate || s.startDate) || Object.keys(c.stagePlan || {}).length;
    if (!dated) out.push({ id: `u-${c.id}`, title: c.title, sub: `${columnOf(board, c)?.name || ""}${c.pic ? ` · ${c.pic}` : ""}`, href: `/tim/board/${board.slug}/kartu/${c.id}${suffix}` });
    c.subtasks.filter((s) => !s.done && !s.dueDate && !s.startDate).forEach((s) => out.push({ id: `us-${s.id}`, title: s.title, sub: `subtask · ${c.title}`, href: `/tim/board/${board.slug}/kartu/${c.id}${suffix}` }));
  });
  return out;
}

export function BoardTimeline({ board, cards, people, colorOf, suffix }) {
  const [groupBy, setGroupBy] = useState("kartu");
  const [open, setOpen] = useState({});
  const open_ = (id) => !!open[id];
  const rows = useMemo(() => {
    const live = cards.filter((c) => !c.closed);
    if (groupBy === "pic") {
      const names = [...people.map((p) => p.name), ...new Set(live.flatMap((c) => c.subtasks.map((s) => s.pic)).filter((n) => n && !people.some((p) => p.name === n)))];
      const items = scheduleItems(board, live, colorOf, suffix);
      const rowsOut = names.map((n) => ({
        key: `pic-${n}`,
        label: <span className="row" style={{ gap: 8, flexWrap: "nowrap", minWidth: 0 }}><Avatar name={n} color={colorOf(n)} size={24} /><span className="tl-rowlabel"><strong>{n}</strong><span className="small muted">{items.filter((it) => it.pic === n && !it.done && !it.target).length} subtask berjadwal</span></span></span>,
        items: items.filter((it) => it.pic === n && !it.target),
      }));
      const none = items.filter((it) => !it.pic && !it.target);
      if (none.length) rowsOut.push({ key: "pic-none", label: <span className="muted">Tanpa PIC</span>, items: none });
      return rowsOut;
    }
    return live.flatMap((c) => {
      const plans = withView(planItems(board, c), suffix);
      const target = cardTargetItem(board, c, colorOf(c.pic));
      const subs = withView(c.subtasks.filter((s) => s.dueDate || s.startDate).map((s) => subtaskItem(board, c, s, colorOf(s.pic))), suffix);
      const isOpen = open_(c.id);
      const head = {
        key: c.id,
        label: (
          <span className="row" style={{ gap: 6, flexWrap: "nowrap", minWidth: 0 }}>
            <button type="button" className="tl-toggle" aria-expanded={isOpen} aria-label={`${isOpen ? "Tutup" : "Buka"} subtask ${c.title}`} onClick={() => setOpen({ ...open, [c.id]: !isOpen })}>{isOpen ? "▾" : "▸"}</button>
            <span className="tl-rowlabel"><strong>{c.title}</strong><span className="small muted">{columnOf(board, c)?.name}{c.pic ? ` · ${c.pic}` : ""}</span></span>
          </span>
        ),
        items: [...plans, ...(target ? withView([target], suffix) : []), ...(isOpen ? [] : subs)],
      };
      if (!isOpen) return [head];
      return [head, ...subs.map((it) => ({ key: it.id, sub: true, label: <span className="tl-rowlabel"><span className={`small ${it.done ? "muted" : ""}`} style={it.done ? { textDecoration: "line-through" } : undefined}>{it.title}</span><span className="small muted">{it.pic || "Tanpa PIC"}</span></span>, items: [it] }))];
    });
  }, [board, cards, people, colorOf, suffix, groupBy, open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 8 }}>
        <span className="subnav-label">Kelompokkan:</span>
        <span className="segmented" role="group" aria-label="Kelompokkan timeline">
          <button type="button" aria-pressed={groupBy === "kartu"} onClick={() => setGroupBy("kartu")}>{board.cardLabel}</button>
          <button type="button" aria-pressed={groupBy === "pic"} onClick={() => setGroupBy("pic")}>PIC</button>
        </span>
        <span className="small muted">{groupBy === "kartu" ? "Bar tipis = rencana tahap. Buka ▸ untuk melihat subtask per baris." : "Bar bertumpuk = pekerjaan bersamaan."}</span>
      </div>
      <Timeline rows={rows} labelTitle={groupBy === "pic" ? "PIC" : board.cardLabel} unscheduled={unscheduledOf(board, cards, suffix)} />
    </div>
  );
}

export function BoardCalendar({ board, cards, colorOf, suffix }) {
  const items = useMemo(() => scheduleItems(board, cards, colorOf, suffix), [board, cards, colorOf, suffix]);
  return <CalendarView items={items} />;
}
