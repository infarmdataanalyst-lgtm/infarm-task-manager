// /tim/dashboard/orang/:nama — Profil satu orang lintas tim (10 Des 2026, mockup Page 9 nomor 9.3, cara membuka 10.A: klik nama/kartu orang
// di Dashboard dan di tab Kinerja). Hanya SPV (orang di divisinya), Direksi, dan Admin (canSeePeople).
// Isi: angka periode (selesai, tepat waktu, dikerjakan bersamaan, terlambat sekarang), pegangan sekarang per tim, kinerja per tim, selesai per minggu, perlu perhatian.

import React, { useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { Avatar, useAction, useNow } from "../../components/ui";
import { useBoards } from "../../data/useBoards";
import { canSeePeople, roleLabel } from "../../lib/roles";
import { comparePeriods, rangeLabel } from "../../lib/periods";
import { visibleTeams } from "../../lib/teamOverview";
import { doneText, fmtLoad, lastWeeks, personStats, visiblePeople, withTeamContext } from "../../lib/people";
import { fmtDuration } from "../../lib/worktime";
import { StatusPill } from "./PeopleViews";
import { cardAccess, columnOf, groupOf } from "../../data/boardModel";
import { daysBetween, fmtDayShort, parseDay, today } from "../../lib/dates";
import CardDetail from "../board/CardDetail";
import { CardFormDialog } from "../board/CardDialogs";

// Tugas pribadi orang ini (12 Des 2026, mockup Page 14 nomor 14.1): hanya Direksi dan Admin (database juga hanya mengirim datanya ke mereka,
// private_card_access()). Di board tim dibuka di board-nya; Tanpa board dibuka sebagai pop-up di halaman ini (Direksi lihat saja, Admin bisa mengubah).
const PRIV_LIMIT = 10;
function PrivateTasks({ person, cards, boards, member, members, colorOf, showToast, cardReads }) {
  const [tab, setTab] = useState("belum");
  const [all, setAll] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [run, busy] = useAction(showToast);
  const navigate = useNavigate();
  const rows = cards.filter((c) => c.privateOwner === person.email && !c.closed).map((c) => {
    const b = boards.find((x) => x.id === c.boardId);
    return b ? { c, b, done: groupOf(b, c) === "selesai" } : null;
  }).filter(Boolean);
  const open = rows.filter((r) => !r.done).sort((a, b2) => (a.c.targetDate || "9999").localeCompare(b2.c.targetDate || "9999"));
  const done = rows.filter((r) => r.done && r.c.columnSince && daysBetween(r.c.columnSince, new Date()) <= 30)
    .sort((a, b2) => new Date(b2.c.columnSince) - new Date(a.c.columnSince));
  const list = tab === "belum" ? open : done;
  const shown = all ? list : list.slice(0, PRIV_LIMIT);
  const openRow = (r) => (r.b.kind === "pribadi" ? setOpenId(r.c.id) : navigate(`/tim/board/${r.b.slug}/kartu/${r.c.id}`));
  const sel = openId ? rows.find((r) => r.c.id === openId) : null;
  const owner = members.filter((m) => m.email === person.email);
  return (
    <section className="card stack pp-priv" aria-labelledby="pp-priv" style={{ padding: 0, gap: 0, overflow: "hidden" }}>
      <div className="row pp-priv-head">
        <h2 id="pp-priv" className="h-section" style={{ margin: 0 }}>Tugas pribadi</h2>
        <span className="tag priv-tag">Hanya terlihat oleh {person.name}, SPV divisinya, Direksi, dan Admin</span>
        <span className="segmented" role="group" aria-label="Saring tugas pribadi" style={{ marginLeft: "auto" }}>
          <button type="button" aria-pressed={tab === "belum"} onClick={() => { setTab("belum"); setAll(false); }}>Belum selesai <span className="mt-count">{open.length}</span></button>
          <button type="button" aria-pressed={tab === "selesai"} onClick={() => { setTab("selesai"); setAll(false); }}>Selesai 30 hari <span className="mt-count">{done.length}</span></button>
        </span>
      </div>
      {!shown.length ? <p className="muted pp-priv-empty">{tab === "belum" ? "Tidak ada tugas pribadi yang belum selesai." : "Tidak ada tugas pribadi yang selesai 30 hari terakhir."}</p> : (
        <div className="pp-priv-table" role="table" aria-label="Daftar tugas pribadi">
          <div className="pp-priv-row pp-priv-th" role="row"><span role="columnheader">Judul</span><span role="columnheader">Tempat</span><span role="columnheader">Kategori</span><span role="columnheader">Tahap</span><span role="columnheader">Subtask</span><span role="columnheader">Deadline</span></div>
          {shown.map((r) => {
            const late = !r.done && r.c.targetDate && parseDay(r.c.targetDate) < today();
            return (
              <div key={r.c.id} className="pp-priv-row" role="row">
                <span role="cell"><button type="button" className="btn-link-plain" onClick={() => openRow(r)}><strong>{r.c.title}</strong></button></span>
                <span role="cell" className="small">{r.b.kind === "pribadi" ? "Tanpa board" : `${r.b.divisionName || ""}${r.b.divisionName ? " › " : ""}${r.b.name.replace(/^Tim /, "")}`}</span>
                <span role="cell" className="small muted">{r.c.category || "-"}</span>
                <span role="cell"><span className="tag" style={r.done ? { background: "var(--brand-primary)", color: "#fff" } : { background: "var(--zinc-100)", color: "var(--zinc-700)" }}>{columnOf(r.b, r.c)?.name}</span></span>
                <span role="cell" className="small">{r.c.subtasks.filter((x) => x.done).length}/{r.c.subtasks.length}</span>
                <span role="cell" style={{ textAlign: "right" }}>{late ? <span className="badge badge-late">Lewat {fmtDayShort(r.c.targetDate)}</span> : <span className="small muted">{r.c.targetDate ? fmtDayShort(r.c.targetDate) : "-"}</span>}</span>
              </div>
            );
          })}
        </div>
      )}
      {list.length > PRIV_LIMIT && <div className="pp-priv-foot"><button type="button" className="btn btn-text btn-sm" onClick={() => setAll(!all)}>{all ? "Tampilkan 10 saja" : `Tampilkan semua (${list.length})`}</button></div>}
      {sel && (
        <CardDetail key={sel.c.id} board={sel.b} boards={boards} card={sel.c} access={cardAccess(sel.b, sel.c, member)} people={owner} allMembers={members}
          colorOf={colorOf} run={run} busy={busy} me={member} cardReads={cardReads} onClose={() => setOpenId(null)} onEdit={() => setEditing(sel)} />
      )}
      {editing && (
        <CardFormDialog board={editing.b} card={editing.c} people={owner} me={member} run={run} busy={busy} onClose={() => setEditing(null)}
          onSaved={(id) => { setEditing(null); if (!id) setOpenId(null); }} />
      )}
    </section>
  );
}

const TEAM_COLORS = ["#6b4e3d", "#86c99a", "#0e7490", "#be185d", "#4d7c0f", "#b45309"];

export default function PersonPage() {
  const { nama } = useParams();
  const name = decodeURIComponent(nama || "");
  const { tasks, member, members = [], colorOf, showToast, cardReads } = useOutletContext();
  const { boards, allBoards = [], divisions, privateBoards = [], allCards: cards = [], loading } = useBoards();
  const now = useNow(60000);
  const [params, setParams] = useSearchParams();
  const periodKey = params.get("periode") === "minggu" ? "this_week" : "this_month";
  const cmp = useMemo(() => comparePeriods(periodKey, now), [periodKey, now]);
  const weeks = useMemo(() => lastWeeks(now), [now]);
  // Semua orang yang terlihat dihitung supaya label status memakai pembanding rekan setim (withTeamContext), sama dengan Dashboard.
  const s = useMemo(() => {
    const all = visiblePeople(visibleTeams({ boards, divisions, member }), { boards, members, member, privateBoards, divisions }).map((p) => personStats(p, { tasks, cards, range: cmp.current, now }));
    return withTeamContext(all).find((x) => x.person.name === name) || null;
  }, [boards, divisions, member, members, privateBoards, name, tasks, cards, cmp, now]);
  const person = s?.person;

  const back = <Link to="/tim/dashboard" className="back-link small"><ChevronLeft size={16} aria-hidden="true" /> Dashboard</Link>;
  if (!canSeePeople(member)) return <>{back}<p className="empty-box">Halaman ini tidak tersedia untuk peranmu.</p></>;
  if (!person || !s) return <>{back}<p className="empty-box">{loading ? "Memuat…" : "Orang ini tidak ditemukan atau tidak ada di tim yang bisa kamu lihat."}</p></>;

  const role = members.find((m) => m.email === person.email)?.role;
  const maxWeek = Math.max(1, ...weeks.map((_, i) => s.per.reduce((n, x) => n + x.weekly[i], 0)));
  const periodWord = periodKey === "this_week" ? "minggu ini" : "bulan ini";

  return (
    <>
      <div className="stack" style={{ gap: 10 }}>
        {back}
        <div className="pd-title-row">
          <span className="row" style={{ gap: 12, flexWrap: "nowrap" }}>
            <Avatar name={person.name} color={person.color} size={44} />
            <span className="stack" style={{ gap: 2 }}>
              <span className="row" style={{ gap: 10 }}><h1 className="h-page" style={{ margin: 0 }}>{person.name}</h1><StatusPill status={s.status} /></span>
              <span className="small muted">{role ? `${roleLabel(role)} · ` : ""}{person.teams.map((t) => `${t.divisionName} › ${t.name}`).join(" · ")}</span>
            </span>
          </span>
          <div className="segmented" role="group" aria-label="Periode">
            <button type="button" aria-pressed={periodKey === "this_week"} onClick={() => setParams({ periode: "minggu" })}>Minggu ini</button>
            <button type="button" aria-pressed={periodKey === "this_month"} onClick={() => setParams({})}>Bulan ini</button>
          </div>
        </div>
        <span className="small muted">{rangeLabel(cmp.current)} · angka per orang hanya terlihat oleh SPV, Direksi, dan Admin</span>
      </div>

      <section className="pg-kpis" aria-label="Ringkasan orang">
        <div className="card pg-kpi"><span className="small muted">Selesai {periodWord}</span><strong className="pg-val">{s.doneTotal}</strong><span className="small muted">{doneText(s.done)}</span></div>
        <div className="card pg-kpi"><span className="small muted">Tepat waktu</span><strong className="pg-val">{s.onTimePct === null ? "–" : `${s.onTimePct}%`}</strong><span className="small muted">{s.withDeadline ? `${s.onTime} dari ${s.withDeadline} yang punya deadline` : "belum ada yang selesai dengan deadline"}</span></div>
        <div className="card pg-kpi"><span className="small muted">Dikerjakan bersamaan</span><strong className="pg-val">{s.concurrentNow}</strong><span className="small muted">sekarang · rata-rata {fmtLoad(s.loadAvg)}, paling banyak {s.loadMax ?? "–"} di periode</span></div>
        <div className="card pg-kpi"><span className="small muted">Pegangan sekarang</span><strong className="pg-val">{s.active}</strong><span className="small muted">{doneText(s.activeParts, "tidak ada")} belum selesai</span></div>
        <div className="card pg-kpi"><span className="small muted">Terlambat sekarang</span><strong className="pg-val" style={{ color: s.late ? "#b91c1c" : undefined }}>{s.late}</strong><span className="small muted">lewat deadline/target</span></div>
      </section>

      <section className="card" style={{ overflow: "hidden" }} aria-labelledby="pp-team">
        <div style={{ padding: "14px 16px 6px" }}><h2 id="pp-team" className="h-section" style={{ margin: 0 }}>Kinerja per tim</h2></div>
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th scope="col">Tim</th><th scope="col">Pegangan sekarang</th><th scope="col">Selesai {periodWord}</th><th scope="col">Tepat waktu</th><th scope="col">Median pengerjaan</th></tr></thead>
            <tbody>
              {s.per.map((x, i) => (
                <tr key={x.team.key}>
                  <th scope="row" style={{ textAlign: "left" }}><span className="row" style={{ gap: 8 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: TEAM_COLORS[i % TEAM_COLORS.length], display: "inline-block" }} /><Link to={x.team.summary}>{x.team.divisionName} › {x.team.name}</Link></span></th>
                  <td>{doneText(x.activeParts, "0")}{x.late ? <span className="small" style={{ color: "#b91c1c" }}> · {x.late} terlambat</span> : ""}</td>
                  <td>{doneText(x.done, "0")}</td>
                  <td>{x.withDeadline ? `${Math.round((x.onTime / x.withDeadline) * 100)}% (${x.onTime} dari ${x.withDeadline})` : "–"}</td>
                  <td>{x.team.kind === "desain" ? (x.medianMin === null ? "–" : `${fmtDuration(x.medianMin)} (On Progress)`) : x.medianDays === null ? "–" : `${String(Math.round(x.medianDays * 10) / 10).replace(".", ",")} hari kerja per kartu`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card card-pad-lg stack" aria-labelledby="pp-week">
        <div className="row-between">
          <h2 id="pp-week" className="h-section" style={{ margin: 0 }}>Selesai per minggu, 8 minggu</h2>
          <span className="row pg-legend">{s.per.map((x, i) => <span key={x.team.key}><i style={{ background: TEAM_COLORS[i % TEAM_COLORS.length] }} />{x.team.name}</span>)}</span>
        </div>
        <div className="pg-weeks" role="img" aria-label={`Selesai per minggu: ${weeks.map((w, i) => s.per.reduce((n, x) => n + x.weekly[i], 0)).join(", ")}`}>
          {weeks.map((w, i) => {
            const total = s.per.reduce((n, x) => n + x.weekly[i], 0);
            return (
              <div key={w.from.toISOString()} title={`Minggu ${w.from.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}: ${total} selesai`}>
                <strong style={{ color: "#18181b" }}>{total || ""}</strong>
                <span className="pg-stack" style={{ height: `${(total / maxWeek) * 100}px` }}>
                  {s.per.map((x, j) => x.weekly[i] ? <span key={x.team.key} style={{ height: `${(x.weekly[i] / total) * 100}%`, background: TEAM_COLORS[j % TEAM_COLORS.length] }} /> : null)}
                </span>
                <span>{w.from.toLocaleDateString("id-ID", { day: "numeric", month: "numeric" })}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 12 Des 2026 sore: SPV ikut melihat (lihat saja) tugas pribadi Anggota di divisinya; database yang menyaring. */}
      {["bod", "admin", "spv"].includes(member.role) && (
        <PrivateTasks person={person} cards={cards} member={member} members={members} colorOf={colorOf} showToast={showToast} cardReads={cardReads}
          boards={allBoards.map((b) => ({ ...b, divisionName: divisions.find((d) => d.id === b.divisionId)?.name || "" }))} />
      )}

      <section className="card card-pad-lg stack" aria-labelledby="pp-attn">
        <h2 id="pp-attn" className="h-section" style={{ margin: 0 }}>Perlu perhatian</h2>
        {s.attention.length === 0 && <p className="muted" style={{ margin: 0 }}>Tidak ada pekerjaan yang terlambat atau tertahan.</p>}
        {s.attention.map((a) => (
          <Link key={a.key} to={a.to} className="db-alert">
            <span className={`cond-badge cond-${a.tone}`}>{a.tag}</span>
            <span className="grow stack" style={{ gap: 2, minWidth: 0 }}><strong>{a.title}</strong><span className="small muted">{a.sub}</span></span>
          </Link>
        ))}
      </section>
    </>
  );
}
