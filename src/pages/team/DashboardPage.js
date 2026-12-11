// /tim/dashboard — Dashboard semua tim yang terlihat akun ini. 10 Des 2026 sore (mockup Page 9 nomor 9.5, menggantikan tabel Semua tim 7.A):
// angka utama + tren, kartu Kondisi tim (batang status), Kinerja pegawai (Kartu 9.5A / Peta 9.5B, otomatis Peta bila lebih dari PETA_FROM orang,
// tombol Kartu | Peta diingat per akun, HP selalu Kartu; hanya SPV/Direksi/Admin), dan Perlu perhatian (5 teratas).
// Klik tim = ringkasan tim (/tim/dashboard/:tim); klik orang = profil (/tim/dashboard/orang/:nama).

import React, { useMemo, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { useNow } from "../../components/ui";
import { canSeePeople } from "../../lib/roles";
import { lastWeeks, personStats, PETA_FROM, STATUS, visiblePeople, withTeamContext } from "../../lib/people";
import { GROUP_COLOR, GROUP_LEGEND, PeopleCards, PeopleMap, Spark, StackBar, useIsPhone } from "./PeopleViews";
import { useBoards } from "../../data/useBoards";
import { teamAttention, teamFlow, teamNumbers, visibleTeams } from "../../lib/teamOverview";
import { Download } from "lucide-react";
import { cardRow, downloadText, taskRow, unifiedCsv } from "../../lib/csv";
import { comparePeriods, toYmd } from "../../lib/periods";

export function AttentionList({ items, showTeam = true, limit = 8, empty = "Tidak ada yang perlu perhatian." }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, limit);
  return (
    <>
      {items.length === 0 && <p className="muted" style={{ margin: 0 }}>{empty}</p>}
      {shown.map((a) => (
        <Link key={a.key} to={a.to} className="db-alert">
          <span className={`cond-badge cond-${a.tone}`}>{a.tag}</span>
          <span className="grow stack" style={{ gap: 2, minWidth: 0 }}>
            <strong>{a.title}</strong>
            <span className="small muted">{a.sub}</span>
          </span>
          <span className="stack" style={{ gap: 2, alignItems: "flex-end" }}>
            <strong className="small" style={{ whiteSpace: "nowrap" }}>{a.days} hari</strong>
            {showTeam && <span className="small muted" style={{ whiteSpace: "nowrap" }}>{a.team}</span>}
          </span>
        </Link>
      ))}
      {items.length > limit && (
        <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAll(!all)}>
          {all ? "Tampilkan lebih sedikit" : `Tampilkan semua (${items.length})`}
        </button>
      )}
    </>
  );
}

export default function DashboardPage() {
  const { tasks, member, members = [], showToast } = useOutletContext();
  const { boards, cards, divisions, privateBoards = [], allCards = [] } = useBoards();
  const now = useNow(60000);
  const phone = useIsPhone();
  const [params, setParams] = useSearchParams();
  const periodKey = params.get("periode") === "minggu" ? "this_week" : "this_month";
  const cmp = useMemo(() => comparePeriods(periodKey, now), [periodKey, now]);
  const periodWord = periodKey === "this_week" ? "minggu ini" : "bulan ini";
  const scope = member.role === "spv" && member.spvDivisions?.length ? divisions.filter((d) => member.spvDivisions.includes(d.id)).map((d) => d.name).join(", ") : member.role === "anggota" ? "Timku" : "Semua divisi";

  const teams = useMemo(() => visibleTeams({ boards, divisions, member }), [boards, divisions, member]);
  const weeks = useMemo(() => lastWeeks(now), [now]);
  const rows = useMemo(() => teams.map((t) => ({ ...t, ...teamNumbers(t, { tasks, cards, now }), flow: teamFlow(t, { tasks, cards, range: cmp.current, prev: cmp.previous, weeks }) })), [teams, tasks, cards, now, cmp, weeks]);
  const attention = useMemo(() => teams.flatMap((t) => teamAttention(t, { tasks, cards, now })).sort((a, b) => a.rank - b.rank || b.days - a.days), [teams, tasks, cards, now]);
  const sum = (f) => rows.reduce((n, r) => n + f(r), 0);
  const totals = {
    active: sum((r) => r.active), late: sum((r) => r.late), held: sum((r) => r.held),
    done: sum((r) => r.flow.done), donePrev: sum((r) => r.flow.donePrev),
    onTime: sum((r) => r.flow.onTime), withDeadline: sum((r) => r.flow.withDeadline),
    weekly: weeks.map((_, i) => sum((r) => r.flow.weekly[i])),
  };
  const perTeam = (f) => rows.filter((r) => f(r)).map((r) => `${r.name} ${f(r)}`).join(" · ") || "tidak ada";

  // Kinerja pegawai: hanya SPV (divisinya), Direksi, Admin.
  const showPeople = canSeePeople(member);
  const stats = useMemo(() => {
    if (!showPeople) return [];
    return withTeamContext(visiblePeople(teams, { boards, members, member, privateBoards, divisions }).map((p) => personStats(p, { tasks, cards: allCards, range: cmp.current, now })))
      .sort((a, b) => STATUS[a.status].rank - STATUS[b.status].rank || b.late - a.late || a.person.name.localeCompare(b.person.name));
  }, [showPeople, teams, boards, members, member, privateBoards, divisions, tasks, allCards, cmp, now]);
  const viewKey = `infarm_dash_view_${member.email}`;
  const [chosen, setChosen] = useState(() => {
    try {
      return localStorage.getItem(viewKey);
    } catch {
      return null;
    }
  });
  const choose = (v) => {
    setChosen(v);
    try {
      localStorage.setItem(viewKey, v);
    } catch {}
  };
  const view = phone ? "kartu" : chosen || (stats.length > PETA_FROM ? "peta" : "kartu");

  // Export CSV semua tim yang terlihat (10 Des 2026, format gabungan): task Desain yang dimuat (aktif + Finish terbaru) dan semua kartu
  // board tim (termasuk yang ditutup), satu baris per task/kartu, urut per divisi › tim.
  const exportAll = () => {
    const out = teams.flatMap((t) => {
      const team = { name: t.name, divisionName: t.divisionName };
      if (t.kind === "desain") return tasks.map((x) => taskRow(x, team));
      return cards.filter((c) => c.boardId === t.board.id).map((c) => cardRow(t.board, c, team));
    });
    if (!out.length) return showToast?.("Belum ada task atau kartu untuk diekspor.", "error");
    downloadText(unifiedCsv(out), `infarm-semua-tim-${toYmd(new Date())}.csv`);
    showToast?.(`${out.length} task dan kartu dari ${teams.length} tim diekspor.`);
  };
  const diff = totals.done - totals.donePrev;
  const onTimePct = totals.withDeadline ? Math.round((totals.onTime / totals.withDeadline) * 100) : null;

  return (
    <>
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page div-team" style={{ margin: 0 }}>{scope} <span className="sep" aria-hidden="true">|</span> Dashboard</h1>
          <p className="small muted" style={{ margin: 0 }}>Diperbarui otomatis dari board tiap tim. Klik tim untuk ringkasan dan kinerjanya{showPeople ? ", klik orang untuk profilnya" : ""}.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <div className="segmented" role="group" aria-label="Periode">
            <button type="button" aria-pressed={periodKey === "this_week"} onClick={() => setParams({ periode: "minggu" })}>Minggu ini</button>
            <button type="button" aria-pressed={periodKey === "this_month"} onClick={() => setParams({})}>Bulan ini</button>
          </div>
          <button type="button" className="btn btn-outline" onClick={exportAll} title="Semua task dan kartu dari tim yang terlihat, satu format">
            <Download size={16} aria-hidden="true" /> Export CSV semua tim
          </button>
        </div>
      </div>

      <section className="pg-kpis" aria-label="Angka utama">
        <div className="card pg-kpi"><span className="small muted">Pekerjaan aktif</span><strong className="pg-val">{totals.active}</strong><span className="small muted">{perTeam((r) => r.active)}</span></div>
        <div className="card pg-kpi">
          <span className="small muted">Selesai {periodWord}</span>
          <span className="row-between" style={{ alignItems: "flex-end" }}><strong className="pg-val">{totals.done}</strong><Spark values={totals.weekly} color="#14532d" width={96} label={`Selesai per minggu, 8 minggu: ${totals.weekly.join(", ")}`} /></span>
          <span className="small"><span className={diff > 0 ? "good" : diff < 0 ? "bad" : "muted"}>{diff === 0 ? "sama dengan" : `${diff > 0 ? "+" : "−"}${Math.abs(diff)} dari`} {cmp.prevLabel}</span></span>
        </div>
        <div className="card pg-kpi"><span className="small muted">Tepat waktu {periodWord}</span><strong className="pg-val">{onTimePct === null ? "–" : `${onTimePct}%`}</strong><span className="small muted">{totals.withDeadline ? `${totals.onTime} dari ${totals.withDeadline} yang punya deadline/target` : "belum ada yang selesai dengan deadline"}</span></div>
        <div className="card pg-kpi"><span className="small muted">Terlambat sekarang</span><strong className="pg-val" style={{ color: totals.late ? "#b91c1c" : undefined }}>{totals.late}</strong><span className="small muted">{perTeam((r) => r.late)}</span></div>
        <div className="card pg-kpi"><span className="small muted">Tertahan / Delay</span><strong className="pg-val" style={{ color: totals.held ? "#c2410c" : undefined }}>{totals.held}</strong><span className="small muted">{perTeam((r) => r.held)}</span></div>
      </section>

      <section className="stack" style={{ gap: 10 }} aria-labelledby="db-teams">
        <div className="row-between">
          <h2 id="db-teams" className="h-section" style={{ margin: 0 }}>Kondisi tim</h2>
          <span className="row pg-legend" aria-hidden="true">{GROUP_LEGEND.map((g) => <span key={g.group}><i style={{ background: GROUP_COLOR[g.group] }} />{g.group === "tertahan" ? "Tertahan / Delay" : g.group === "selesai" ? `Selesai ${periodWord}` : g.label}</span>)}</span>
        </div>
        <div className="pg-teams-grid">
          {rows.map((r) => {
            const parts = [...r.flow.counts, { group: "selesai", label: `Selesai ${periodWord}`, n: r.flow.done }];
            const empty = !parts.some((p) => p.n) && !r.flow.weekly.some(Boolean);
            return (
              <Link key={r.key} to={r.summary} className="card pg-team">
                <span className="row-between" style={{ alignItems: "flex-start", gap: 10 }}>
                  <span style={{ minWidth: 0 }}><span className="small muted">{r.divisionName} ›</span><strong className="pg-name" style={{ display: "block" }}>{r.name}</strong></span>
                  <span className="stack" style={{ gap: 4, alignItems: "flex-end" }}>
                    <strong className="small">{r.active} aktif</strong>
                    {r.late > 0 && <span className="cond-badge cond-gagal">{r.late} terlambat</span>}
                  </span>
                </span>
                {empty ? <span className="small muted">Belum ada pekerjaan di tim ini.</span> : (
                  <>
                    <StackBar parts={parts} />
                    <span className="row-between"><span className="small muted">selesai per minggu</span><Spark values={r.flow.weekly} color="#14532d" /></span>
                  </>
                )}
              </Link>
            );
          })}
          {!rows.length && <p className="empty-box">Belum ada tim yang bisa kamu lihat.</p>}
        </div>
      </section>

      {showPeople && (
        <section className="stack" style={{ gap: 10 }} aria-labelledby="db-people">
          <div className="row-between">
            <span className="row" style={{ gap: 10 }}>
              <h2 id="db-people" className="h-section" style={{ margin: 0 }}>Kinerja pegawai</h2>
              <span className="small muted">{stats.length} orang · {periodWord} · urut yang perlu perhatian dulu</span>
            </span>
            {!phone && stats.length > 0 && (
              <div className="segmented" role="group" aria-label="Tampilan kinerja pegawai">
                <button type="button" aria-pressed={view === "kartu"} onClick={() => choose("kartu")}>Kartu</button>
                <button type="button" aria-pressed={view === "peta"} onClick={() => choose("peta")}>Peta</button>
              </div>
            )}
          </div>
          {!stats.length ? <p className="empty-box">Belum ada anggota tim yang bisa diukur.</p>
            : view === "peta" ? <div className="card card-pad-lg"><PeopleMap stats={stats} weeks={weeks} /><p className="small muted" style={{ margin: "8px 0 0" }}>Kotak per minggu = pekerjaan selesai (task Desain, kartu, dan subtask); makin gelap makin banyak. Bandingkan orang di dalam timnya, bukan antartim.</p></div>
            : <PeopleCards stats={stats} />}
        </section>
      )}

      <section className="card card-pad-lg stack" aria-labelledby="db-alert">
        <div className="row-between">
          <h2 id="db-alert" className="h-section" style={{ margin: 0 }}>Perlu perhatian</h2>
          <span className="small muted">tertahan, delay, dan terlambat dari semua tim</span>
        </div>
        <AttentionList items={attention} limit={5} />
      </section>
    </>
  );
}
