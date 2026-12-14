// /tim/dashboard/divisi/:div — Dashboard satu divisi (14 Des 2026, mockup Page 17 nomor 17.2 + Page 18 nomor 18.2).
// Angka utama divisi, kartu per tim (klik = ringkasan tim), aliran kerja bertumpuk per status 8 minggu, tim periode ini vs sebelumnya
// (dumbbell), ritme harian per tim (heatmap), Kinerja pegawai divisi ini (SPV, Direksi, Admin), Perlu perhatian divisi.
// SPV langsung ke sini dari /tim/dashboard (hanya satu divisi yang terlihat).

import React, { useMemo } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router-dom";
import { useBoards } from "../../data/useBoards";
import { teamAttention, visibleTeams } from "../../lib/teamOverview";
import { cumulativeFlow, dailyDone, lastDays } from "../../lib/dashData";
import { AreaCard, AttentionList, DashKpis, DashTop, exportTeams, rollup, useDashPeriod } from "./DashboardPage";
import { CumulativeFlow, Dumbbell, FlowLegend, FlowStatusLegend, Heatmap } from "./DashCharts";
import PeopleSection from "./PeopleSection";

export default function DivisionPage() {
  const { div } = useParams();
  const { search } = useLocation();
  const { tasks: loadedTasks, member, showToast } = useOutletContext();
  const { boards, cards, divisions, loading } = useBoards();
  const period = useDashPeriod(loadedTasks);
  const tasks = period.tasks;
  const allTeams = useMemo(() => visibleTeams({ boards, divisions, member }), [boards, divisions, member]);
  const teams = useMemo(() => allTeams.filter((t) => t.division === div), [allTeams, div]);
  const division = divisions.find((d) => d.id === div);
  const manyDivs = new Set(allTeams.map((t) => t.division)).size > 1;
  const ctx = { tasks, cards, now: period.now };
  const r = useMemo(() => rollup(teams, ctx, period), [teams, tasks, cards, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const flow = useMemo(() => (teams.length ? cumulativeFlow(teams, ctx, period.weeks) : []), [teams, tasks, cards, period.weeks]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => lastDays(period.weeks), [period.weeks]);
  const rhythm = useMemo(() => teams.map((t) => ({ key: t.key, label: t.name, values: dailyDone(t, ctx, days) })), [teams, tasks, cards, days]); // eslint-disable-line react-hooks/exhaustive-deps
  const attention = useMemo(() => teams.flatMap((t) => teamAttention(t, { tasks, cards, now: period.now })).sort((a, b) => a.rank - b.rank || b.days - a.days), [teams, tasks, cards, period.now]);

  if (!division || !teams.length) {
    return (
      <>
        <DashTop crumbs={[{ label: "Dashboard", to: "/tim/dashboard" }, { label: division?.name || "Divisi" }]} />
        <p className="empty-box">{loading ? "Memuat…" : "Divisi ini tidak ditemukan atau tidak tersedia untuk akunmu."}</p>
      </>
    );
  }
  const crumbs = manyDivs ? [{ label: "Dashboard", to: "/tim/dashboard" }, { label: division.name }] : [{ label: `Dashboard ${division.name}` }];
  const by = (f) => r.rows.filter((x) => f(x)).map((x) => `${x.name} ${f(x)}`).join(" · ");
  const flowLabels = period.weeks.map((w, i) => (i === period.weeks.length - 1 ? "kini" : `M-${period.weeks.length - 1 - i}`));
  const prevWord = period.cmp.prevLabel;

  return (
    <>
      <DashTop crumbs={crumbs} sub={`${teams.length} tim · ${period.periodWord}`} period={period}
        onExport={() => exportTeams(teams, { tasks, cards, showToast }, `divisi-${division.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`)} />
      <DashKpis r={r} period={period} lateBy={by((x) => x.late)} activeBy={by((x) => x.active) || "tidak ada"} />

      <section className="stack" style={{ gap: 10 }} aria-labelledby="dv-teams">
        <div className="dh-sec-head"><h2 id="dv-teams" className="h-section" style={{ margin: 0 }}>Kinerja per tim</h2><FlowLegend /></div>
        <div className="dh-grid">
          {r.rows.map((t) => <AreaCard key={t.key} to={`${t.summary}${search}`} title={t.name} r={{ ...t, done: t.perf.done, pct: t.perf.pct, inWeekly: t.perf.inWeekly, outWeekly: t.perf.outWeekly }} period={period} />)}
        </div>
      </section>

      <div className="dh-two wide-left">
        <section className="card card-pad-lg stack" aria-labelledby="dv-flow">
          <div className="dh-sec-head"><h2 id="dv-flow" className="h-section" style={{ margin: 0 }}>Masuk dan selesai, 8 minggu terakhir</h2><FlowStatusLegend /></div>
          {flow.length > 0 && <CumulativeFlow data={flow} labels={flowLabels} />}
          <p className="small muted" style={{ margin: 0 }}>Jumlah pekerjaan per status di akhir tiap minggu. Lapisan hijau yang menebal = makin banyak yang selesai; lapisan cokelat yang ikut menebal = pekerjaan berjalan menumpuk.</p>
        </section>
        <section className="card card-pad-lg stack" aria-labelledby="dv-cmp">
          <div className="dh-sec-head"><h2 id="dv-cmp" className="h-section" style={{ margin: 0 }}>Tim: {period.periodWord} vs {prevWord}</h2></div>
          <span className="small muted">Titik kosong = {prevWord}, titik penuh = {period.periodWord}; hijau membaik, merah memburuk.</span>
          <strong className="small">Selesai</strong>
          <Dumbbell rows={r.rows.map((t) => ({ key: t.key, label: t.name, now: t.perf.done, prev: t.perf.donePrev }))} prevLabel="lalu" />
          <strong className="small">Tepat waktu</strong>
          <Dumbbell rows={r.rows.map((t) => ({ key: t.key, label: t.name, now: t.perf.pct, prev: t.perf.prevPct }))} max={100} unit="%" prevLabel="lalu" />
          <p className="small muted" style={{ margin: 0 }}>Satuan tiap tim berbeda (task desain, kartu produk, konten); bandingkan arahnya, bukan besarnya.</p>
        </section>
      </div>

      <section className="card card-pad-lg stack" aria-labelledby="dv-rhythm">
        <h2 id="dv-rhythm" className="h-section" style={{ margin: 0 }}>Ritme harian</h2>
        <Heatmap rows={rhythm} days={days} />
      </section>

      <PeopleSection teams={teams} cmp={period.cmp} now={period.now} weeks={period.weeks} tasks={tasks} periodWord={period.periodWord} title="Pegawai divisi ini" />

      <section className="card card-pad-lg stack" aria-labelledby="dv-alert">
        <div className="dh-sec-head"><h2 id="dv-alert" className="h-section" style={{ margin: 0 }}>Perlu perhatian</h2><span className="small muted">tertahan, delay, dan terlambat di {division.name}</span></div>
        <AttentionList items={attention} limit={5} bars />
      </section>
      {manyDivs && <Link to={`/tim/dashboard${search}`} className="back-link small">‹ Semua divisi</Link>}
    </>
  );
}
