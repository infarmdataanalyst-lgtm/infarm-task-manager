// /tim/dashboard/divisi/:div — Dashboard satu divisi (14 Des 2026, mockup Page 17 nomor 17.2 + Page 18 nomor 18.2).
// Angka utama divisi, kartu per tim (klik = ringkasan tim), aliran kerja bertumpuk per status 8 minggu, tim periode ini vs sebelumnya
// (dumbbell), ritme harian per tim (heatmap), Kinerja pegawai divisi ini (SPV, Direksi, Admin), Perlu perhatian divisi.
// SPV langsung ke sini dari /tim/dashboard (hanya satu divisi yang terlihat).

import React, { useMemo } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router-dom";
import { useBoards } from "../../data/useBoards";
import { teamAttention, visibleTeams } from "../../lib/teamOverview";
import { canSeePeople } from "../../lib/roles";
import { cumulativeFlow, dailyDone, lastDays } from "../../lib/dashData";
import { AreaCard, AttentionList, DashKpis, DashPart, DashTop, exportTeams, rollup, useDashPeriod } from "./DashboardPage";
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
        <p className="empty-box">{loading ? "Memuat…" : "Divisi ini tidak ditemukan atau tidak tersedia untuk akun ini."}</p>
      </>
    );
  }
  const crumbs = manyDivs ? [{ label: "Dashboard", to: "/tim/dashboard" }, { label: division.name }] : [{ label: `Dashboard ${division.name}` }];
  const by = (f) => r.rows.filter((x) => f(x)).map((x) => `${x.name} ${f(x)}`).join(" · ");
  // Label sumbu = tanggal Senin tiap minggu (dulu "M-7 … kini" yang tidak jelas artinya).
  const flowLabels = period.weekLabels || period.weeks.map((w) => w.from.toLocaleDateString("id-ID", { day: "numeric", month: "short" }));
  const prevWord = period.cmp.prevLabel;

  return (
    <>
      <DashTop crumbs={crumbs} sub={`${teams.length} tim · ${period.periodWord}`} period={period}
        onExport={() => exportTeams(teams, { tasks, cards, showToast }, `divisi-${division.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`)} />
      <DashPart id="dv-sum" first title="Ringkasan" desc={`Gabungan semua tim di ${division.name}, ${period.periodWord}.`}>
        <DashKpis r={r} period={period} lateBy={by((x) => x.late)} activeBy={by((x) => x.active) || "tidak ada"} heldBy={by((x) => x.held)} />
      </DashPart>

      <DashPart id="dv-teams" title="Kinerja tim" desc="Penyelesaian, antrean, dan ketepatan waktu tiap tim. Klik kartu untuk membuka ringkasan timnya." right={<FlowLegend />}>
        <div className="dh-grid" data-tour="kartu-tim">
          {r.rows.map((t) => <AreaCard key={t.key} to={`${t.summary}${search}`} title={t.name} r={{ ...t, done: t.perf.done, pct: t.perf.pct, inWeekly: t.perf.inWeekly, outWeekly: t.perf.outWeekly }} period={period} />)}
        </div>

      <div className="dh-two wide-left">
        <section className="card card-pad-lg stack" aria-labelledby="dv-flow">
          <div className="dh-sec-head"><h3 id="dv-flow" className="dh-h2">Jumlah pekerjaan per status, 8 minggu terakhir</h3><FlowStatusLegend /></div>
          {flow.length > 0 && <CumulativeFlow data={flow} labels={flowLabels} />}
          <p className="small muted" style={{ margin: 0 }}>Tiap titik menunjukkan jumlah pekerjaan per status pada akhir minggu itu. Bila lapisan hijau makin tebal, makin banyak yang selesai. Bila lapisan cokelat ikut menebal, pekerjaan yang sedang berjalan menumpuk.</p>
        </section>
        <section className="card card-pad-lg stack" aria-labelledby="dv-cmp">
          <div className="dh-sec-head"><h3 id="dv-cmp" className="dh-h2">Perbandingan tim: {period.periodWord} dan {prevWord}</h3></div>
          <span className="small muted">Titik penuh = {period.periodWord}, titik kosong = {prevWord}. Garis hijau berarti membaik, garis merah berarti menurun. Angka dalam kurung = {prevWord}.</span>
          <h4 className="dh-h3">Pekerjaan selesai</h4>
          <Dumbbell rows={r.rows.map((t) => ({ key: t.key, label: t.name, now: t.perf.done, prev: t.perf.donePrev }))} prevLabel={prevWord} />
          <h4 className="dh-h3">Tepat waktu</h4>
          <Dumbbell rows={r.rows.map((t) => ({ key: t.key, label: t.name, now: t.perf.pct, prev: t.perf.prevPct }))} max={100} unit="%" prevLabel={prevWord} />
          <p className="small muted" style={{ margin: 0 }}>Satuan tiap tim berbeda (task desain, kartu produk, konten), jadi yang dibandingkan adalah arah perubahannya, bukan besar angkanya.</p>
        </section>
      </div>

      <section className="card card-pad-lg stack" aria-labelledby="dv-rhythm">
        <h3 id="dv-rhythm" className="dh-h2">Pekerjaan selesai per hari, 4 minggu terakhir</h3>
        <p className="small muted" style={{ margin: 0 }}>Satu baris per tim, satu kotak per hari (Senin sampai Minggu). Makin gelap hijaunya, makin banyak pekerjaan yang selesai hari itu. Angka di kanan = total 4 minggu.</p>
        <Heatmap rows={rhythm} days={days} />
      </section>
      </DashPart>

      {canSeePeople(member) && (
        <DashPart id="dv-people" title="Kinerja pegawai" desc={`Beban kerja dan hasil tiap orang di ${division.name}, ${period.periodWord}. Klik nama untuk membuka profilnya.`}>
          <PeopleSection teams={teams} cmp={period.cmp} now={period.now} weeks={period.weeks} tasks={tasks} periodWord={period.periodWord} title="Daftar pegawai" />
        </DashPart>
      )}

      <DashPart id="dv-alert" title="Perlu perhatian" desc={`Pekerjaan yang tertahan, ditunda (Delay), atau terlambat di ${division.name}.`}>
        <section className="card card-pad-lg stack" aria-label="Daftar perlu perhatian">
          <AttentionList items={attention} limit={5} bars />
        </section>
      </DashPart>
      {manyDivs && <Link to={`/tim/dashboard${search}`} className="back-link small">‹ Semua divisi</Link>}
    </>
  );
}
