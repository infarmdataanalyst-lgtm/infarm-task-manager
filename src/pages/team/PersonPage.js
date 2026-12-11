// /tim/dashboard/orang/:nama — Profil satu orang lintas tim (10 Des 2026, mockup Page 9 nomor 9.3, cara membuka 10.A: klik nama/kartu orang
// di Dashboard dan di tab Kinerja). Hanya SPV (orang di divisinya), Direksi, dan Admin (canSeePeople).
// Isi: angka periode (selesai, tepat waktu, dikerjakan bersamaan, terlambat sekarang), pegangan sekarang per tim, kinerja per tim, selesai per minggu, perlu perhatian.

import React, { useMemo } from "react";
import { Link, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { Avatar, useNow } from "../../components/ui";
import { useBoards } from "../../data/useBoards";
import { canSeePeople, roleLabel } from "../../lib/roles";
import { comparePeriods, rangeLabel } from "../../lib/periods";
import { visibleTeams } from "../../lib/teamOverview";
import { doneText, fmtLoad, lastWeeks, personStats, visiblePeople, withTeamContext } from "../../lib/people";
import { fmtDuration } from "../../lib/worktime";
import { StatusPill } from "./PeopleViews";

const TEAM_COLORS = ["#6b4e3d", "#86c99a", "#0e7490", "#be185d", "#4d7c0f", "#b45309"];

export default function PersonPage() {
  const { nama } = useParams();
  const name = decodeURIComponent(nama || "");
  const { tasks, member, members = [] } = useOutletContext();
  const { boards, divisions, privateBoards = [], allCards: cards = [], loading } = useBoards();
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
