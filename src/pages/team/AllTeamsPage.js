// /tim/kanban-semua — Kanban semua tim dalam satu halaman (BOD, admin). 8 Des 2026.
// Ringkas per tim; "Buka board" membuka kanban lengkap. Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3
// (artboard "Kanban: menu pilih tim + semua tim dalam satu halaman"). Tim baru (Content Creator, Sales, ...) menyusul
// setelah struktur divisi › tim dibangun.

import React, { useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { Avatar, useNow } from "../../components/ui";
import { STATUS } from "../../config";
import { daysBetween, daysLate, fmtDayShort, fmtShort, isOverdue } from "../../lib/dates";
import { canSeeDesign, isSpv } from "../../lib/roles";
import { useBoards } from "../../data/useBoards";
import { CalendarView, Timeline } from "../../components/Schedule";
import { taskItem } from "../../lib/schedule";
import { scheduleItems } from "../board/BoardSchedule";
import { boardAccess, columnTint, daysInColumn, GROUPS, groupOf, isSubtaskLate, matchesCard } from "../../data/boardModel";
import { textHas } from "../../components/PageFind";

const STUCK_DAYS = 21;
const FINISH_DAYS = 30;
const COLS = [
  { key: "request", bg: "#f8fafc" },
  { key: "on_progress", bg: "#faf6f1" },
  { key: "delay", bg: "var(--amber-50)" },
  { key: "finish", bg: "var(--brand-surface)" },
];

export default function AllTeamsPage() {
  const { tasks: allTasks, member, allMembers = [], colorOf, query } = useOutletContext();
  const [mode, setMode] = useState("ringkas"); // ringkas | timeline | kalender
  const { boards, cards: allCards, divisions } = useBoards();
  // Kotak cari header: task Desain (judul, brief, requester, divisi, PIC) dan kartu semua tim (lihat matchesCard).
  const tasks = useMemo(() => allTasks.filter((t) => textHas(query, t.title, t.description, t.requesterName, t.division, t.pic, t.category)), [allTasks, query]);
  const cards = useMemo(() => allCards.filter((c) => matchesCard(c, query, boards.find((b) => b.id === c.boardId))), [allCards, query, boards]);
  // SPV: hanya divisinya (database juga hanya memberi data divisinya). Direksi/Admin: semua divisi.
  const showDesign = canSeeDesign(member);
  const scope = isSpv(member) && member.role !== "admin" && member.role !== "bod"
    ? divisions.filter((d) => member.spvDivisions.includes(d.id)).map((d) => d.name).join(", ")
    : "Semua divisi";
  const navigate = useNavigate();
  const now = useNow(60000);
  const [attention, setAttention] = useState(false);

  const design = useMemo(() => COLS.map((c) => {
    let list = tasks.filter((t) => t.status === c.key);
    if (c.key === "finish") {
      list = list.filter((t) => t.finishedAt && daysBetween(t.finishedAt, now) < FINISH_DAYS).sort((a, b) => new Date(b.finishedAt) - new Date(a.finishedAt));
    } else {
      list = list.sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
    }
    const total = list.length;
    if (attention) list = list.filter((t) => isOverdue(t) || t.status === "delay");
    return { ...c, total, shown: list.slice(0, 2), rest: list.length - Math.min(2, list.length) };
  }), [tasks, attention, now]);
  const active = tasks.filter((t) => t.status !== "finish").length;
  const late = tasks.filter(isOverdue).length;

  return (
    <>
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page div-team" style={{ margin: 0 }}>{scope} <span className="sep" aria-hidden="true">|</span> Semua tim</h1>
          <p className="small muted" style={{ margin: 0 }}>Ringkas per tim. Klik kartu atau "Buka board" untuk kanban lengkap.</p>
        </div>
        <span className="row" style={{ gap: 8 }}>
          {mode === "ringkas" && (
            <button type="button" className={`btn ${attention ? "btn-secondary" : "btn-neutral"}`} aria-pressed={attention} onClick={() => setAttention(!attention)}
              style={attention ? { color: "#c2410c", borderColor: "#c2410c" } : undefined}>
              Hanya yang perlu perhatian
            </button>
          )}
          <span className="segmented" role="group" aria-label="Tampilan">
            {[["ringkas", "Ringkas"], ["timeline", "Timeline"], ["kalender", "Kalender"]].map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}
          </span>
        </span>
      </div>
      {mode !== "ringkas" ? (
        <TeamsSchedule mode={mode} boards={boards.filter((b) => b.kind !== "desain" && boardAccess(b, member))} cards={cards} tasks={showDesign ? tasks : []}
          designBoard={showDesign ? boards.find((b) => b.slug === "desain") : null} divisions={divisions} allMembers={allMembers} colorOf={colorOf} />
      ) : (
      <>

      {showDesign && (
      <section className="card card-pad-lg ks-section" aria-labelledby="ks-desain">
        <div className="ks-head">
          <span className="row" style={{ gap: 10, alignItems: "baseline" }}>
            <h2 id="ks-desain" className="h-section div-team" style={{ margin: 0 }}>Marketing <span className="sep" aria-hidden="true">|</span> Desain</h2>
            <span className="small muted">{active} task aktif · {late} terlambat</span>
          </span>
          <Link to="/tim" className="btn btn-secondary btn-sm">Buka board Desain</Link>
        </div>
        <div className="ks-cols">
          {design.map((c) => (
            <div key={c.key} className="ks-col" style={{ background: c.bg }}>
              <div className="row-between">
                <strong>{STATUS[c.key]?.label}{c.key === "finish" ? ` (${FINISH_DAYS} hari)` : ""}</strong>
                <span className="cond-badge" style={{ background: "#fff", border: "1px solid var(--zinc-200)" }}>{c.total}</span>
              </div>
              {c.shown.map((t) => (
                <button key={t.id} type="button" className={`ks-card ${isOverdue(t) ? "late" : ""}`} onClick={() => navigate(`/tim/task/${t.id}`)}>
                  <span style={{ fontWeight: 500 }}>{t.title}</span>
                  <span className="small muted">
                    {t.pic || "Belum ada PIC"} · {c.key === "finish" ? `selesai ${fmtShort(t.finishedAt)}` : isOverdue(t) ? `terlambat ${daysLate(t)} hari` : t.dueDate ? fmtDayShort(t.dueDate) : "tanpa deadline"}
                  </span>
                </button>
              ))}
              {c.shown.length === 0 && <span className="small muted">{attention ? "Tidak ada yang perlu perhatian" : "Kosong"}</span>}
              {c.rest > 0 && <span className="small muted">+{c.rest} lainnya</span>}
            </div>
          ))}
        </div>
      </section>
      )}

      {boards.filter((b) => b.kind !== "desain" && boardAccess(b, member)).map((b) => {
        const open = cards.filter((c) => c.boardId === b.id && !c.closed);
        const needs = (c) => groupOf(b, c) === "tertahan" || c.subtasks.some(isSubtaskLate) || (groupOf(b, c) === "berjalan" && daysInColumn(c, now) > STUCK_DAYS);
        const late = open.reduce((n, c) => n + c.subtasks.filter(isSubtaskLate).length, 0);
        return (
          <section key={b.id} className="card card-pad-lg ks-section" aria-labelledby={`ks-${b.slug}`}>
            <div className="ks-head">
              <span className="row" style={{ gap: 10, alignItems: "baseline" }}>
                <h2 id={`ks-${b.slug}`} className="h-section div-team" style={{ margin: 0 }}>{divisions.find((d) => d.id === b.divisionId)?.name} <span className="sep" aria-hidden="true">|</span> {b.name.replace(/^Tim /, "")}</h2>
                <span className="small muted">{b.columns.length} kolom · {open.length} kartu{late ? ` · ${late} subtask terlambat` : ""}</span>
              </span>
              <span className="row" style={{ gap: 6 }}>
                {["belum", "berjalan", "tertahan"].map((g) => <span key={g} className="cond-badge" style={{ background: "#fff", border: `1px solid ${GROUPS[g].dot}`, color: GROUPS[g].dot }}>{GROUPS[g].label} {open.filter((c) => groupOf(b, c) === g).length}</span>)}
                <Link to={`/tim/board/${b.slug}`} className="btn btn-secondary btn-sm">Buka board</Link>
              </span>
            </div>
            <div className="ks-cols" style={{ gridTemplateColumns: `repeat(${b.columns.length}, minmax(130px, 1fr))`, overflowX: "auto" }}>
              {b.columns.map((col, i) => {
                const list = open.filter((c) => c.columnId === col.id && (!attention || needs(c))).sort((x, y) => daysInColumn(y, now) - daysInColumn(x, now));
                return (
                  <div key={col.id} className="ks-col" style={{ background: columnTint(col, i) }}>
                    <div className="row-between" style={{ flexWrap: "nowrap", gap: 4 }}><strong className="small">{col.name}</strong><span className="cond-badge" style={{ background: "#fff", border: "1px solid var(--zinc-200)" }}>{open.filter((c) => c.columnId === col.id).length}</span></div>
                    {list.slice(0, 2).map((c) => (
                      <button key={c.id} type="button" className={`ks-card ${needs(c) ? "late" : ""}`} onClick={() => navigate(`/tim/board/${b.slug}/kartu/${c.id}`)}>
                        <span style={{ fontWeight: 500 }}>{c.title}</span>
                        <span className="small muted">{c.pic || "-"} · {daysInColumn(c, now)} hari</span>
                      </button>
                    ))}
                    {list.length > 2 && <span className="small muted">+{list.length - 2} lainnya</span>}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      </>
      )}
    </>
  );
}

// Timeline / Kalender semua tim yang boleh dilihat (SPV: divisinya; Direksi/Admin: semua). Mockup Page 2 nomor 24 dan 26.
const TEAM_COLORS = ["#00843b", "#0e7490", "#b45309", "#7c3aed", "#be185d", "#4d7c0f"];
function TeamsSchedule({ mode, boards, cards, tasks, designBoard, divisions, allMembers, colorOf }) {
  const [groupBy, setGroupBy] = useState("pic");
  const teams = [
    ...(designBoard ? [{ key: "desain", name: "Desain", division: designBoard.divisionId, members: designBoard.members, items: tasks.filter((t) => t.dueDate && t.status !== "finish").map((t) => taskItem(t, colorOf(t.pic))) }] : []),
    ...boards.map((b) => ({ key: b.slug, name: b.name.replace(/^Tim /, ""), division: b.divisionId, members: b.members, items: scheduleItems(b, cards.filter((c) => c.boardId === b.id), colorOf).filter((it) => !it.done) })),
  ].map((t, i) => ({ ...t, color: TEAM_COLORS[i % TEAM_COLORS.length] }));
  const divName = (id) => divisions.find((d) => d.id === id)?.name || "";
  if (mode === "kalender") {
    return <CalendarView items={teams.flatMap((t) => t.items.map((it) => ({ ...it, color: t.color, sub: `${t.name} · ${it.sub || ""}` })))} />;
  }
  const rows = teams.flatMap((t) => {
    const head = { key: `h-${t.key}`, head: true, label: <span><span className="dot" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: t.color, marginRight: 6 }} />{divName(t.division)} | {t.name}</span> };
    if (groupBy === "tim") return [{ key: t.key, label: <span className="tl-rowlabel"><strong>{divName(t.division)} | {t.name}</strong><span className="small muted">{t.items.length} pekerjaan berjadwal</span></span>, items: t.items.map((it) => ({ ...it, color: t.color })) }];
    const names = allMembers.filter((m) => t.members.some((x) => x.email === m.email && x.access === "anggota")).map((m) => m.name);
    const extra = [...new Set(t.items.map((it) => it.pic).filter((n) => n && !names.includes(n)))];
    const people = [...names, ...extra].map((n) => ({
      key: `${t.key}-${n}`,
      label: <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><Avatar name={n} color={colorOf(n)} size={22} /><span className="tl-rowlabel"><strong>{n}</strong><span className="small muted">{t.name}</span></span></span>,
      items: t.items.filter((it) => it.pic === n),
    }));
    const none = t.items.filter((it) => !it.pic);
    if (none.length) people.push({ key: `${t.key}-none`, label: <span className="muted small">Tanpa PIC</span>, items: none });
    return [head, ...people];
  });
  const toolbar = (
    <>
      <span className="subnav-label">Kelompokkan:</span>
      <span className="segmented" role="group" aria-label="Kelompokkan">
        <button type="button" aria-pressed={groupBy === "pic"} onClick={() => setGroupBy("pic")}>Tim › PIC</button>
        <button type="button" aria-pressed={groupBy === "tim"} onClick={() => setGroupBy("tim")}>Tim</button>
      </span>
    </>
  );
  return <Timeline rows={rows} toolbar={toolbar} unit={groupBy === "pic" ? "orang" : "tim"} labelTitle={groupBy === "pic" ? "Tim · PIC" : "Tim"} defaultScale="bulan" />;
}
