// /tim/dashboard/:slug(/kinerja) — Ringkasan satu tim (10 Des 2026, mockup Page 7 nomor 7.A: Analitik dilebur ke Dashboard).
// Tab Sekarang = kondisi saat ini (angka, perlu perhatian, per kolom, selesai terbaru, per orang).
// Tab Kinerja = isi Analitik lama (Desain: AnalyticsPage; tim lain: TeamAnalyticsPage), periode di URL (?periode= / ?dari=&sampai=).
// Tab ada di path (bukan ?tab=) supaya pilihan periode Kinerja tidak menghapusnya.

import React, { useMemo } from "react";
import { DashTop, useDashPeriod } from "./DashboardPage";
import { Beeswarm, Dumbbell, Heatmap, Lollipop, PersonLabel } from "./DashCharts";
import { lastDays, median, peopleInTeam } from "../../lib/dashData";
import { Link, useLocation, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { customPeriods, rangeError } from "../../lib/periods";
import { Columns3 } from "lucide-react";
import { Avatar, useNow } from "../../components/ui";
import { fmtDate } from "../../lib/dates";
import { useBoards } from "../../data/useBoards";
import { teamAttention, teamNow, teamNumbers, visibleTeams } from "../../lib/teamOverview";
import { AttentionList, PartHead } from "./DashboardPage";
import AnalyticsPage from "./AnalyticsPage";
import TeamAnalyticsPage from "../board/TeamAnalyticsPage";
import { canSeePeople } from "../../lib/roles";
import { personPath } from "../../lib/people";

export default function TeamSummaryPage({ tab = "sekarang" }) {
  const { slug } = useParams();
  const { search } = useLocation();
  const { tasks, member, colorOf, members = [], allMembers = [] } = useOutletContext();
  const { boards, cards, divisions, loading } = useBoards();
  const now = useNow(60000);
  const team = useMemo(() => visibleTeams({ boards, divisions, member }).find((t) => t.key === slug), [boards, divisions, member, slug]);

  const allTeams = visibleTeams({ boards, divisions, member });
  const manyDivs = new Set(allTeams.map((t) => t.division)).size > 1;
  const divTeams = team ? allTeams.filter((t) => t.division === team.division).length : 0;
  // Jejak (14 Des 2026, Page 17): Dashboard › Divisi › Tim; tingkat yang dilewati (satu divisi / satu tim) tidak ditulis.
  const crumbs = [
    ...(manyDivs ? [{ label: "Dashboard", to: "/tim/dashboard" }] : []),
    ...(team && (manyDivs || divTeams > 1) ? [{ label: team.divisionName || "Divisi", to: `/tim/dashboard/divisi/${team.division}` }] : []),
    { label: team ? team.name : "Tim" },
  ];
  if (!manyDivs && crumbs.length === 1) crumbs[0] = { label: `Dashboard ${crumbs[0].label}` };

  if (!team) {
    return (
      <>
        <DashTop crumbs={[{ label: "Dashboard", to: "/tim/dashboard" }, { label: "Tim" }]} />
        <p className="empty-box">{loading ? "Memuat…" : "Tim ini tidak ditemukan atau tidak tersedia untuk akun ini."}</p>
      </>
    );
  }
  const base = `/tim/dashboard/${team.key}`;
  const nums = teamNumbers(team, { tasks, cards, now });
  const attention = teamAttention(team, { tasks, cards, now });
  const info = teamNow(team, { tasks, cards, now });
  const maxCol = Math.max(1, ...info.cols.map((c) => c.n));
  // PIC yang sudah dikeluarkan dari tim (15 Des 2026): kartu/task-nya tetap memakai namanya sampai PIC diganti, jadi ditandai.
  const teamBoard = team.board || boards.find((b) => b.slug === team.key);
  const teamNames = teamBoard ? new Set(teamBoard.members.filter((x) => x.access === "anggota").map((x) => allMembers.find((m) => m.email === x.email)?.name).filter(Boolean)) : null;
  const notInTeam = (name) => !!teamNames && !teamNames.has(name);
  const monthName = now.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const empty = team.kind === "board" && !cards.some((c) => c.boardId === team.board.id);

  return (
    <>
      <DashTop crumbs={crumbs} extra={(
        <>
          <div className="segmented" role="tablist" aria-label="Ringkasan tim">
            <Link to={base} role="tab" aria-selected={tab === "sekarang"} className={`seg-link ${tab === "sekarang" ? "on" : ""}`}>Sekarang</Link>
            <Link to={`${base}/kinerja${tab === "kinerja" ? search : ""}`} role="tab" aria-selected={tab === "kinerja"} className={`seg-link ${tab === "kinerja" ? "on" : ""}`}>Kinerja</Link>
          </div>
          <Link to={team.href} className="btn btn-outline"><Columns3 size={16} aria-hidden="true" /> Buka board</Link>
        </>
      )} />

      {tab === "kinerja" ? (
        team.kind === "desain" ? <AnalyticsPage embedded /> : (
          <>
            <TeamAnalyticsPage embedded />
            {canSeePeople(member) && <PeopleCompare team={team} members={members} tasks={tasks} cards={cards} />}
          </>
        )
      ) : empty ? (
        <p className="empty-box">Tim ini belum punya kartu, jadi belum ada ringkasan dan kinerja.</p>
      ) : (
        <>
          <PartHead id="ts-part-team" title="Kondisi tim saat ini" desc={`Pekerjaan ${team.name} yang belum selesai, yang perlu perhatian, dan yang baru selesai.`} className="first" />
          <section className="db-kpis" aria-label="Kondisi saat ini">
            {[
              ["Aktif", nums.active, "belum selesai", ""],
              [team.kind === "desain" ? "Delay" : "Tertahan", nums.held, nums.held ? "lihat Perlu perhatian" : "tidak ada", nums.held ? "warn" : ""],
              ["Terlambat", nums.late, team.kind === "desain" ? "lewat deadline" : "kartu atau subtask lewat tanggal", nums.late ? "late" : ""],
              ["Selesai bulan ini", nums.done, monthName, ""],
            ].map(([label, value, note, tone]) => (
              <div key={label} className={`card db-kpi ${tone}`}>
                <span className="small">{label}</span>
                <strong>{value}</strong>
                <span className="small muted">{note}</span>
              </div>
            ))}
          </section>

          <div className="db-grid">
            <section className="card card-pad-lg stack" aria-labelledby="ts-alert">
              <h3 id="ts-alert" className="dh-h2">Perlu perhatian</h3>
              <AttentionList items={attention} showTeam={false} />
            </section>
            <section className="card card-pad-lg stack" aria-labelledby="ts-cols">
              <div className="row-between"><h3 id="ts-cols" className="dh-h2">Belum selesai per kolom</h3><span className="small muted">{nums.active + nums.held} {team.kind === "desain" ? "task" : "kartu"}</span></div>
              {info.cols.map((c) => (
                <div key={c.name} className="db-bar">
                  <span>{c.name}</span>
                  <span className="track"><span className="fill" style={{ width: `${(c.n / maxCol) * 100}%`, display: "block", background: c.held || c.name === "Delay" ? "#d97706" : undefined }} /></span>
                  <strong>{c.n}</strong>
                </div>
              ))}
            </section>
            <section className="card card-pad-lg stack" aria-labelledby="ts-recent">
              <h3 id="ts-recent" className="dh-h2">{info.recentTitle}</h3>
              {info.recent.length === 0 && <p className="muted" style={{ margin: 0 }}>Belum ada.</p>}
              {info.recent.map((r) => (
                <div key={r.key} className="db-list-row">
                  <Link to={r.to} style={{ fontWeight: 500 }}>{r.title}</Link>
                  <span className="small muted" style={{ whiteSpace: "nowrap" }}>{fmtDate(r.at)} · {r.who || "-"}</span>
                </div>
              ))}
            </section>
          </div>

          <PartHead id="ts-part-people" title="Pekerjaan per orang" desc="Pekerjaan yang sedang dikerjakan tiap PIC saat ini. Kinerja per periode ada di tab Kinerja." />
          <div className="db-grid one">
            <section className="card card-pad-lg stack" aria-label="Pekerjaan per orang saat ini">
              {info.people.length === 0 ? <p className="muted" style={{ margin: 0 }}>Tidak ada pekerjaan yang belum selesai.</p> : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead><tr><th scope="col">PIC</th><th scope="col">{info.waitLabel}</th><th scope="col">{info.activeLabel}</th><th scope="col">{info.heldLabel}</th><th scope="col">Terlambat</th></tr></thead>
                    <tbody>
                      {info.people.map((p) => (
                        <tr key={p.name || "-"}>
                          <td>{p.noPic ? <span className="muted"><em>Belum ada PIC</em></span> : <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><Avatar name={p.name} color={colorOf(p.name)} size={22} /><strong>{canSeePeople(member) ? <Link to={personPath(p.name, window.location.search)} className="person-link">{p.name}</Link> : p.name}</strong>{notInTeam(p.name) && <span className="badge badge-muted" title="Sudah dikeluarkan dari tim ini. Ganti PIC pekerjaannya di board.">bukan anggota tim</span>}</span>}</td>
                          <td>{p.request}</td><td>{p.active}</td>
                          <td style={{ color: p.held ? "#c2410c" : undefined }}>{p.held}</td>
                          <td>{p.late ? <span className="badge badge-late">{p.late}</span> : 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

// Per orang di satu tim board (14 Des 2026, mockup Page 18 nomor 18.3; hanya SPV, Direksi, Admin): selesai (lollipop, urut terbanyak),
// tepat waktu periode lalu → sekarang (dumbbell), sebaran median hari kerja per pekerjaan (beeswarm), ritme harian per orang (heatmap).
// Periode = Minggu ini / Bulan ini dari ?periode= (sama dengan Dashboard); tab Kinerja di bawahnya punya pilihan periodenya sendiri.
function PeopleCompare({ team, members, tasks, cards }) {
  // Periode = pilihan di tab Kinerja di atasnya (Minggu ini / Bulan ini / Pilih tanggal), dari URL.
  const period = useDashPeriod();
  const [params] = useSearchParams();
  const dari = params.get("dari");
  const sampai = params.get("sampai");
  const custom = !!dari && !!sampai && !rangeError(dari, sampai);
  const cmp = useMemo(() => (custom ? customPeriods(dari, sampai, period.now) : period.cmp), [custom, dari, sampai, period.now, period.cmp]);
  const [showAll, setShowAll] = React.useState(false);
  const names = useMemo(() => {
    const emails = new Set((team.board?.members || []).filter((m) => m.access === "anggota").map((m) => m.email));
    const fromBoard = members.filter((m) => emails.has(m.email)).map((m) => m.name);
    const fromCards = cards.filter((c) => c.boardId === team.board.id).flatMap((c) => [c.pic, ...c.subtasks.map((x) => x.pic)]).filter(Boolean);
    return [...new Set([...fromBoard, ...fromCards])];
  }, [team, members, cards]);
  const days = useMemo(() => lastDays(period.weeks), [period.weeks]);
  const rows = useMemo(() => peopleInTeam(team, names, { tasks, cards }, { range: cmp.current, prev: cmp.previous, days }), [team, names, tasks, cards, cmp, days]);
  if (!names.length) return null;
  const byDone = [...rows].sort((a, b) => b.done - a.done || a.name.localeCompare(b.name));
  const shown = showAll ? byDone : byDone.slice(0, 8);
  const label = (n) => <PersonLabel name={n} to={personPath(n, window.location.search)} />;
  const med = median(rows.map((x) => x.medianDays).filter((x) => x !== null));
  const pw = custom ? "pada periode ini" : period.periodWord;
  return (
    <section className="stack" style={{ gap: 12 }} aria-labelledby="ts-people-cmp">
      <div className="dh-sec-head">
        <h3 id="ts-people-cmp" className="dh-h2">Perbandingan antarorang</h3>
        <span className="small muted">Periode mengikuti pilihan di atas</span>
      </div>
      <div className="dh-two">
        <div className="card card-pad-lg stack">
          <h3 className="dh-h3">Pekerjaan selesai {pw}</h3>
          <span className="small muted">Kartu yang dipegang sebagai PIC ditambah subtask miliknya, urut dari yang terbanyak. Angka dalam kurung = {cmp.prevLabel}.</span>
          <Lollipop rows={shown.map((x) => ({ key: x.name, label: label(x.name), value: x.done, prev: x.donePrev }))} note={(r) => `(${cmp.prevLabel}: ${r.prev})`} />
          {byDone.length > 8 && <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setShowAll(!showAll)}>{showAll ? "Tampilkan 8 saja" : `Tampilkan ${byDone.length - 8} lainnya`}</button>}
        </div>
        <div className="card card-pad-lg stack">
          <h3 className="dh-h3">Tepat waktu {pw}</h3>
          <span className="small muted">Hanya pekerjaan yang punya deadline atau target. Titik penuh = {pw}, titik kosong = {cmp.prevLabel}. Garis hijau berarti membaik, garis merah berarti menurun.</span>
          <Dumbbell rows={shown.map((x) => ({ key: x.name, name: x.name, label: label(x.name), now: x.pct, prev: x.pctPrev }))} max={100} unit="%" prevLabel={cmp.prevLabel} />
        </div>
      </div>
      <div className="card card-pad-lg stack">
        <h3 className="dh-h3">Lama pengerjaan per kartu {pw}</h3>
        <span className="small muted">Tiap titik = satu orang (nilai tengah hari kerja dari kartu dibuat sampai selesai). Garis putus-putus = nilai tengah tim. Titik merah = jauh lebih lama dari biasanya di tim ini.</span>
        <Beeswarm points={rows.map((x) => ({ name: x.name, value: x.medianDays }))} median={med} />
      </div>
      <div className="card card-pad-lg stack">
        <h3 className="dh-h3">Pekerjaan selesai per hari, 4 minggu terakhir</h3>
        <span className="small muted">Satu baris per orang, satu kotak per hari (Senin sampai Minggu). Makin gelap hijaunya, makin banyak yang selesai hari itu.</span>
        <Heatmap rows={shown.map((x) => ({ key: x.name, label: x.name, values: x.daily }))} days={days} />
      </div>
    </section>
  );
}
