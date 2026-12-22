// /tim/kanban-semua — Kanban semua tim dalam satu halaman (BOD, admin). 8 Des 2026.
// Ringkas per tim; "Buka board" membuka kanban lengkap. Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3
// (artboard "Kanban: menu pilih tim + semua tim dalam satu halaman"). Tim baru (Content Creator, Sales, ...) menyusul
// setelah struktur divisi › tim dibangun.

import React, { useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { Avatar, useNow } from "../../components/ui";
import { Select } from "../../components/Controls";
import { STATUS } from "../../config";
import { daysBetween, daysLate, fmtDayShort, fmtShort, isOverdue } from "../../lib/dates";
import { canSeeDesign, isSpv } from "../../lib/roles";
import { useBoards } from "../../data/useBoards";
import { CalendarView, Timeline, useNarrow } from "../../components/Schedule";
import { ActiveFilters, FilterButton, FilterCheck, FilterField } from "../../components/FilterSheet";
import { taskItem } from "../../lib/schedule";
import { scheduleItems } from "../board/BoardSchedule";
import { boardAccess, columnTint, daysInColumn, GROUPS, groupOf, isSubtaskLate } from "../../data/boardModel";

const STUCK_DAYS = 21;
const FINISH_DAYS = 30;
const MODES = [["ringkas", "Ringkas"], ["timeline", "Timeline"], ["kalender", "Kalender"]];
const COLS = [
  { key: "request", bg: "#f8fafc" },
  { key: "on_progress", bg: "#faf6f1" },
  { key: "delay", bg: "var(--amber-50)" },
  { key: "finish", bg: "var(--brand-surface)" },
];

export default function AllTeamsPage() {
  const { tasks, member, allMembers = [], colorOf } = useOutletContext();
  const [mode, setMode] = useState("ringkas"); // ringkas | timeline | kalender
  const { boards, cards, divisions } = useBoards();
  // SPV: hanya divisinya (database juga hanya memberi data divisinya). Direksi/Admin: semua divisi.
  const showDesign = canSeeDesign(member);
  const scope = isSpv(member) && member.role !== "admin" && member.role !== "bod"
    ? divisions.filter((d) => member.spvDivisions.includes(d.id)).map((d) => d.name).join(", ")
    : "Semua divisi";
  const navigate = useNavigate();
  const now = useNow(60000);
  // Banyak tim (16.7): bawaan "Hanya yang perlu perhatian" bila lebih dari 6 tim; saring divisi + cari tim; kelompok per divisi.
  const teamBoards = boards.filter((b) => b.kind !== "desain" && boardAccess(b, member));
  const teamCount = teamBoards.length + (showDesign ? 1 : 0);
  const [attentionPick, setAttention] = useState(null);
  const attention = attentionPick ?? teamCount > 6;
  const [divFilter, setDivFilter] = useState("");
  const [teamQ, setTeamQ] = useState("");
  // Saringan Timeline / Kalender; di HP diatur dari tombol Saring yang sama dengan Ringkas.
  const [groupBy, setGroupBy] = useState("pic");
  const [teamPick, setTeamPick] = useState("");
  const [who, setWho] = useState("");
  const narrow = useNarrow();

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

  const needsOf = (b) => (c) => groupOf(b, c) === "tertahan" || c.subtasks.some(isSubtaskLate) || (groupOf(b, c) === "berjalan" && daysInColumn(c, now) > STUCK_DAYS);
  const divName = (id) => divisions.find((d) => d.id === id)?.name || "";
  const designBoard = boards.find((b) => b.slug === "desain");
  const allSections = [
    ...(showDesign ? [{ key: "desain", division: designBoard?.divisionId || "marketing", name: "Desain", needs: late > 0 || tasks.some((t) => t.status === "delay"), render: designSection }] : []),
    ...teamBoards.map((b) => ({ key: b.slug, division: b.divisionId, name: b.name.replace(/^Tim /, ""), needs: cards.some((c) => c.boardId === b.id && !c.closed && needsOf(b)(c)), render: () => boardSection(b) })),
  ].map((x) => ({ ...x, divName: divName(x.division) }));
  const order = divisions.map((d) => d.id);
  const tq = teamQ.trim().toLowerCase();
  const matched = allSections.filter((x) => (!divFilter || x.division === divFilter) && (!tq || `${x.divName} ${x.name}`.toLowerCase().includes(tq)))
    .sort((a, b) => order.indexOf(a.division) - order.indexOf(b.division));
  const sections = attention ? matched.filter((x) => x.needs) : matched;
  const hiddenCalm = matched.length - sections.length;
  const sectionDivs = [...new Set(allSections.map((x) => x.division))];

  // HP (22 Des 2026): satu baris Saring + tampilan; isi lembar Saring mengikuti tampilan yang dibuka.
  const byWho = mode === "timeline" && groupBy === "pic";
  const filters = mode === "ringkas" ? [
    ...(attention ? [{ key: "perhatian", label: "Perlu perhatian", clear: () => setAttention(false) }] : []),
    ...(divFilter ? [{ key: "divisi", label: divName(divFilter), clear: () => setDivFilter("") }] : []),
    ...(tq ? [{ key: "cari", label: `"${teamQ.trim()}"`, clear: () => setTeamQ("") }] : []),
  ] : [
    ...(teamPick ? [{ key: "tim", label: allSections.find((x) => x.key === teamPick)?.name || "", clear: () => setTeamPick("") }] : []),
    ...(byWho && who.trim() ? [{ key: "orang", label: `"${who.trim()}"`, clear: () => setWho("") }] : []),
  ];
  const clearFilters = () => filters.forEach((f) => f.clear());
  const divSelect = sectionDivs.length > 1 && (
    <Select className="select" aria-label="Saring divisi" value={divFilter} onChange={(e) => setDivFilter(e.target.value)}>
      <option value="">{`Semua divisi (${sectionDivs.length})`}</option>
      {divisions.filter((d) => sectionDivs.includes(d.id)).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
    </Select>
  );
  const teamSearch = <input className="input ks-search" type="search" placeholder="Cari tim" aria-label="Cari tim" value={teamQ} onChange={(e) => setTeamQ(e.target.value)} />;
  const teamSelect = allSections.length > 1 && (
    <Select className="select" aria-label="Saring tim" value={teamPick} onChange={(e) => setTeamPick(e.target.value)}>
      <option value="">{`Semua tim (${allSections.length})`}</option>
      {allSections.map((x) => <option key={x.key} value={x.key}>{`${x.divName} › ${x.name}`}</option>)}
    </Select>
  );
  const whoSearch = <input className="input ks-search" type="search" placeholder="Cari orang" aria-label="Cari orang" value={who} onChange={(e) => setWho(e.target.value)} />;

  return (
    <>
      {narrow ? (
        <div className="bm">
          <h1 className="sr-only">{scope}: semua tim</h1>
          <div className="bm-bar">
            <FilterButton title="Saring tim" filters={filters} onClear={clearFilters} apply={mode === "ringkas" ? `Tampilkan ${sections.length} tim` : "Tampilkan hasil"}>
              {mode === "ringkas" ? (
                <>
                  <FilterCheck checked={attention} onChange={setAttention}>Hanya yang perlu perhatian</FilterCheck>
                  {divSelect && <FilterField label="Divisi">{divSelect}</FilterField>}
                  {teamCount > 6 && <FilterField label="Nama tim">{teamSearch}</FilterField>}
                </>
              ) : (
                <>
                  {teamSelect && <FilterField label="Tim">{teamSelect}</FilterField>}
                  {byWho && <FilterField label="Orang">{whoSearch}</FilterField>}
                </>
              )}
            </FilterButton>
            <Select className="select bm-view ks-view" aria-label="Tampilan" value={mode} onChange={(e) => setMode(e.target.value)}>
              {MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
            <span className="small muted ks-count">{`${teamCount} tim`}</span>
          </div>
          <ActiveFilters filters={filters} onClear={clearFilters} text={mode === "ringkas" ? `Menampilkan ${sections.length} dari ${teamCount} tim` : "Saringan aktif"} />
        </div>
      ) : (
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page div-team" style={{ margin: 0 }}>{scope} <span className="sep" aria-hidden="true">|</span> Semua tim</h1>
          <p className="small muted" style={{ margin: 0 }}>Ringkas per tim. Klik kartu atau "Buka board" untuk kanban lengkap.</p>
        </div>
        <span className="row" style={{ gap: 8 }}>
          <span className="segmented" role="group" aria-label="Tampilan">
            {MODES.map(([k, l]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}
          </span>
        </span>
      </div>
      )}
      {mode !== "ringkas" ? (
        <TeamsSchedule mode={mode} boards={boards.filter((b) => b.kind !== "desain" && boardAccess(b, member))} cards={cards} tasks={showDesign ? tasks : []}
          designBoard={showDesign ? boards.find((b) => b.slug === "desain") : null} divisions={divisions} allMembers={allMembers} colorOf={colorOf}
          groupBy={groupBy} setGroupBy={setGroupBy} teamPick={narrow || mode === "timeline" ? teamPick : ""} who={byWho ? who : ""} tools={narrow ? null : <>{teamSelect}{byWho && whoSearch}</>} />
      ) : (
      <>
      {/* 12 Des 2026 (mockup Page 12): saringan khusus Ringkas di baris kedua kiri (setara Kelompokkan di Timeline), supaya baris judul tidak berubah. */}
      {!narrow && <div className="tl-toolbar">
        <div className="row tl-toolbar-left" style={{ gap: 8 }}>
          <button type="button" className={`btn ${attention ? "btn-secondary" : "btn-neutral"}`} data-tour="perhatian" aria-pressed={attention} onClick={() => setAttention(!attention)}
            style={attention ? { color: "#c2410c", borderColor: "#c2410c" } : undefined}>
            Hanya yang perlu perhatian
          </button>
          {divSelect}
          {teamCount > 6 && teamSearch}
        </div>
        <div className="row tl-toolbar-right">
          <span className="small muted">{teamCount} tim</span>
        </div>
      </div>}

      {sections.map((sec) => (
        <React.Fragment key={sec.key}>
          {sec.render()}
        </React.Fragment>
      ))}
      {!sections.length && <p className="empty-box">{attention && hiddenCalm ? "Tidak ada tim yang perlu perhatian." : "Tidak ada tim yang cocok dengan saringan ini."}</p>}
      {attention && hiddenCalm > 0 && (
        <p className="small muted ks-calm">{hiddenCalm} tim lain tanpa masalah · <button type="button" className="btn btn-text btn-sm" onClick={() => setAttention(false)}>Tampilkan semua tim</button></p>
      )}
      </>
      )}
    </>
  );

  function designSection() {
    return (
      <section key="desain" className="card card-pad-lg ks-section" aria-labelledby="ks-desain">
        <div className="ks-head">
          <span className="row" style={{ gap: 10, alignItems: "baseline" }}>
            <h2 id="ks-desain" className="h-section div-team" style={{ margin: 0 }}>Marketing <span className="sep" aria-hidden="true">|</span> Desain</h2>
            <span className="small muted">{active} task aktif · {late} terlambat</span>
          </span>
          <Link to="/tim" className="btn btn-secondary btn-sm">Buka board{narrow ? "" : " Desain"}</Link>
        </div>
        <div className="ks-cols">
          {design.map((c) => (
            <div key={c.key} className="ks-col" style={{ background: "var(--col-bg)" }}>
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
    );
  }

  function boardSection(b) {
        const open = cards.filter((c) => c.boardId === b.id && !c.closed);
        const needs = needsOf(b);
        // HP: saat hanya yang perlu perhatian, kolom tanpa hasil disembunyikan supaya kartunya langsung terlihat tanpa digeser.
        const cols = narrow && attention ? b.columns.filter((col) => open.some((c) => c.columnId === col.id && needs(c))) : b.columns;
        const late = open.reduce((n, c) => n + c.subtasks.filter(isSubtaskLate).length, 0);
        return (
          <section key={b.id} className="card card-pad-lg ks-section" aria-labelledby={`ks-${b.slug}`}>
            <div className="ks-head">
              <span className="row" style={{ gap: 10, alignItems: "baseline" }}>
                <h2 id={`ks-${b.slug}`} className="h-section div-team" style={{ margin: 0 }}>{divisions.find((d) => d.id === b.divisionId)?.name} <span className="sep" aria-hidden="true">|</span> {b.name.replace(/^Tim /, "")}</h2>
                <span className="small muted">{b.columns.length} kolom · {open.length} kartu{late ? ` · ${late} subtask terlambat` : ""}</span>
              </span>
              <span className="row ks-head-act" style={{ gap: 6 }}>
                <span className="ks-badges">
                {["belum", "berjalan", "tertahan"].map((g) => <span key={g} className="cond-badge" style={{ background: "#fff", border: `1px solid ${GROUPS[g].dot}`, color: GROUPS[g].dot }}>{GROUPS[g].label} {open.filter((c) => groupOf(b, c) === g).length}</span>)}
                </span>
                <Link to={`/tim/board/${b.slug}`} className="btn btn-secondary btn-sm">Buka board</Link>
              </span>
            </div>
            <div className="ks-cols" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(130px, 1fr))`, overflowX: "auto" }}>
              {cols.map((col, i) => {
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
  }
}

// Timeline / Kalender semua tim yang boleh dilihat (SPV: divisinya; Direksi/Admin: semua). Mockup Page 2 nomor 24 dan 26.
const TEAM_COLORS = ["#00843b", "#0e7490", "#b45309", "#7c3aed", "#be185d", "#4d7c0f"];
function TeamsSchedule({ mode, boards, cards, tasks, designBoard, divisions, allMembers, colorOf, groupBy, setGroupBy, teamPick, who, tools }) {
  // Banyak orang (16.7): saring tim + cari orang (tools, dari halaman); Timeline sudah 10 baris per halaman.
  const allTeams = [
    ...(designBoard ? [{ key: "desain", name: "Desain", division: designBoard.divisionId, members: designBoard.members, items: tasks.filter((t) => t.dueDate && t.status !== "finish").map((t) => taskItem(t, colorOf(t.pic))) }] : []),
    ...boards.map((b) => ({ key: b.slug, name: b.name.replace(/^Tim /, ""), division: b.divisionId, members: b.members, items: scheduleItems(b, cards.filter((c) => c.boardId === b.id), colorOf).filter((it) => !it.done) })),
  ].map((t, i) => ({ ...t, color: TEAM_COLORS[i % TEAM_COLORS.length] }));
  const teams = allTeams.filter((t) => !teamPick || t.key === teamPick);
  const whoQ = who.trim().toLowerCase();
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
    if (none.length && !whoQ) people.push({ key: `${t.key}-none`, label: <span className="muted small">Tanpa PIC</span>, items: none });
    const hits = whoQ ? people.filter((p) => p.key.slice(t.key.length + 1).toLowerCase().includes(whoQ)) : people;
    return hits.length ? [head, ...hits] : [];
  });
  const toolbar = (
    <>
      <span className="subnav-label">Kelompokkan</span>
      <span className="segmented" role="group" aria-label="Kelompokkan">
        <button type="button" aria-pressed={groupBy === "pic"} onClick={() => setGroupBy("pic")}>Tim › PIC</button>
        <button type="button" aria-pressed={groupBy === "tim"} onClick={() => setGroupBy("tim")}>Tim</button>
      </span>
      {tools}
    </>
  );
  return <Timeline rows={rows} toolbar={toolbar} unit={groupBy === "pic" ? "orang" : "tim"} labelTitle={groupBy === "pic" ? "Tim · PIC" : "Tim"} defaultScale="bulan" />;
}
