// Tampilan Timeline dan Kalender board umum (8 Des 2026): rencana tahap, target kartu, dan subtask berjadwal.
// Kelompokkan per kartu (bisa dibuka per subtask) atau per PIC (beban kerja). Mockup Page 2 nomor 17–19.

import { Check } from "lucide-react";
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

// Ringkasan kartu saat baris tertutup: satu bar dari jadwal subtask paling awal sampai deadline/target paling akhir.
function summaryItem(board, card, subs, target, color, suffix) {
  const dates = [...subs.flatMap((it) => [it.start, it.end]), target?.end].filter(Boolean).sort();
  if (!dates.length) return null;
  const done = card.subtasks.filter((s) => s.done).length;
  const a = dates[0];
  const b = dates[dates.length - 1];
  return {
    id: `sum-${card.id}`, title: card.subtasks.length ? `${done}/${card.subtasks.length} subtask` : card.title, sub: card.title,
    start: a !== b ? a : null, end: b, color, summary: true, late: subs.some((it) => it.late), href: `/tim/board/${board.slug}/kartu/${card.id}${suffix}`,
  };
}
const firstDate = (items) => items.flatMap((it) => [it.start, it.end]).filter(Boolean).sort()[0] || "9999";

export function BoardTimeline({ board, cards, people, colorOf, suffix }) {
  const [groupBy, setGroupBy] = useState("kartu");
  const [open, setOpen] = useState({});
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
    return live
      .map((c) => {
        const plans = withView(planItems(board, c), suffix);
        const targetRaw = cardTargetItem(board, c, colorOf(c.pic));
        const target = targetRaw ? withView([targetRaw], suffix)[0] : null;
        const subs = withView(c.subtasks.filter((s) => s.dueDate || s.startDate).map((s) => subtaskItem(board, c, s, colorOf(s.pic))), suffix);
        const summary = summaryItem(board, c, subs, target, colorOf(c.pic), suffix);
        return { c, plans, target, subs, summary, sort: firstDate([...plans, ...subs, ...(target ? [target] : [])]) };
      })
      .sort((a, b) => a.sort.localeCompare(b.sort))
      .flatMap(({ c, plans, target, subs, summary }) => {
        const isOpen = !!open[c.id];
        const scan = [...plans, ...subs, ...(target ? [target] : [])];
        const head = {
          key: c.id,
          open: isOpen,
          onToggle: () => setOpen((o) => ({ ...o, [c.id]: !o[c.id] })),
          href: `/tim/board/${board.slug}/kartu/${c.id}${suffix}`,
          scan,
          label: (
            <span className="tl-rowlabel">
              <strong>{c.title}</strong>
              <span className="small muted">{columnOf(board, c)?.name}{c.pic ? ` · ${c.pic}` : ""}{c.subtasks.length ? ` · ${c.subtasks.length} subtask` : ""}</span>
            </span>
          ),
          // Tertutup: rencana tahap + ringkasan + target. Terbuka: rencana + target, subtask di baris sendiri.
          items: [...plans, ...(target ? [target] : []), ...(!isOpen && summary && summary.start ? [summary] : [])],
        };
        if (!isOpen) return [head];
        const subRows = subs.map((it) => ({
          key: it.id, sub: true,
          label: <span className="tl-rowlabel"><span className={`small ${it.done ? "tl-label-done" : ""}`}>{it.done && <Check size={12} strokeWidth={3} aria-hidden="true" className="sch-check" />}{it.title}</span><span className="small muted">{it.pic || "Tanpa PIC"}</span></span>,
          items: [{ ...it, sub: c.title }],
        }));
        if (!subRows.length) subRows.push({ key: `${c.id}-empty`, sub: true, label: <span className="small muted">Belum ada subtask berjadwal</span>, items: [] });
        return [head, ...subRows];
      });
  }, [board, cards, people, colorOf, suffix, groupBy, open]);

  const toolbar = (
    <>
      <span className="subnav-label">Kelompokkan:</span>
      <span className="segmented" role="group" aria-label="Kelompokkan timeline">
        <button type="button" aria-pressed={groupBy === "kartu"} onClick={() => setGroupBy("kartu")}>{board.cardLabel}</button>
        <button type="button" aria-pressed={groupBy === "pic"} onClick={() => setGroupBy("pic")}>PIC</button>
      </span>
    </>
  );
  return (
    <Timeline rows={rows} toolbar={toolbar} unit={groupBy === "pic" ? "PIC" : board.cardLabel.toLowerCase()}
      labelTitle={groupBy === "pic" ? "PIC" : board.cardLabel} unscheduled={unscheduledOf(board, cards, suffix)} />
  );
}

export function BoardCalendar({ board, cards, colorOf, suffix }) {
  const items = useMemo(() => scheduleItems(board, cards, colorOf, suffix), [board, cards, colorOf, suffix]);
  return <CalendarView items={items} />;
}
