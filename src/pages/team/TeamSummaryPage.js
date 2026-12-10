// /tim/dashboard/:slug(/kinerja) — Ringkasan satu tim (10 Des 2026, mockup Page 7 nomor 7.A: Analitik dilebur ke Dashboard).
// Tab Sekarang = kondisi saat ini (angka, perlu perhatian, per kolom, selesai terbaru, per orang).
// Tab Kinerja = isi Analitik lama (Desain: AnalyticsPage; tim lain: TeamAnalyticsPage), periode di URL (?periode= / ?dari=&sampai=).
// Tab ada di path (bukan ?tab=) supaya pilihan periode Kinerja tidak menghapusnya.

import React, { useMemo } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router-dom";
import { ChevronLeft, Columns3 } from "lucide-react";
import { Avatar, useNow } from "../../components/ui";
import { fmtDate } from "../../lib/dates";
import { useBoards } from "../../data/useBoards";
import { teamAttention, teamNow, teamNumbers, visibleTeams } from "../../lib/teamOverview";
import { AttentionList } from "./DashboardPage";
import AnalyticsPage from "./AnalyticsPage";
import TeamAnalyticsPage from "../board/TeamAnalyticsPage";
import { canSeePeople } from "../../lib/roles";
import { personPath } from "../../lib/people";

export default function TeamSummaryPage({ tab = "sekarang" }) {
  const { slug } = useParams();
  const { search } = useLocation();
  const { tasks, member, colorOf } = useOutletContext();
  const { boards, cards, divisions, loading } = useBoards();
  const now = useNow(60000);
  const team = useMemo(() => visibleTeams({ boards, divisions, member }).find((t) => t.key === slug), [boards, divisions, member, slug]);

  if (!team) {
    return (
      <>
        <Link to="/tim/dashboard" className="back-link small"><ChevronLeft size={16} aria-hidden="true" /> Semua tim</Link>
        <p className="empty-box">{loading ? "Memuat…" : "Tim ini tidak ditemukan atau tidak tersedia untuk akunmu."}</p>
      </>
    );
  }
  const base = `/tim/dashboard/${team.key}`;
  const nums = teamNumbers(team, { tasks, cards, now });
  const attention = teamAttention(team, { tasks, cards, now });
  const info = teamNow(team, { tasks, cards, now });
  const maxCol = Math.max(1, ...info.cols.map((c) => c.n));
  const monthName = now.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const empty = team.kind === "board" && !cards.some((c) => c.boardId === team.board.id);

  return (
    <>
      <div className="stack" style={{ gap: 10 }}>
        <Link to="/tim/dashboard" className="back-link small"><ChevronLeft size={16} aria-hidden="true" /> Semua tim</Link>
        <div className="pd-title-row">
          <h1 className="h-page div-team" style={{ margin: 0 }}>{team.divisionName} <span className="sep" aria-hidden="true">|</span> {team.name}</h1>
          <div className="row" style={{ gap: 10 }}>
            <div className="segmented" role="tablist" aria-label="Ringkasan tim">
              <Link to={base} role="tab" aria-selected={tab === "sekarang"} className={`seg-link ${tab === "sekarang" ? "on" : ""}`}>Sekarang</Link>
              <Link to={`${base}/kinerja${tab === "kinerja" ? search : ""}`} role="tab" aria-selected={tab === "kinerja"} className={`seg-link ${tab === "kinerja" ? "on" : ""}`}>Kinerja</Link>
            </div>
            <Link to={team.href} className="btn btn-outline"><Columns3 size={16} aria-hidden="true" /> Buka board</Link>
          </div>
        </div>
      </div>

      {tab === "kinerja" ? (
        team.kind === "desain" ? <AnalyticsPage embedded /> : <TeamAnalyticsPage embedded />
      ) : empty ? (
        <p className="empty-box">Tim ini belum punya kartu, jadi belum ada ringkasan dan kinerja.</p>
      ) : (
        <>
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
              <h2 id="ts-alert" className="h-section" style={{ margin: 0 }}>Perlu perhatian</h2>
              <AttentionList items={attention} showTeam={false} />
            </section>
            <section className="card card-pad-lg stack" aria-labelledby="ts-cols">
              <div className="row-between"><h2 id="ts-cols" className="h-section" style={{ margin: 0 }}>Belum selesai per kolom</h2><span className="small muted">{nums.active + nums.held} {team.kind === "desain" ? "task" : "kartu"}</span></div>
              {info.cols.map((c) => (
                <div key={c.name} className="db-bar">
                  <span>{c.name}</span>
                  <span className="track"><span className="fill" style={{ width: `${(c.n / maxCol) * 100}%`, display: "block", background: c.held || c.name === "Delay" ? "#d97706" : undefined }} /></span>
                  <strong>{c.n}</strong>
                </div>
              ))}
            </section>
            <section className="card card-pad-lg stack" aria-labelledby="ts-recent">
              <h2 id="ts-recent" className="h-section" style={{ margin: 0 }}>{info.recentTitle}</h2>
              {info.recent.length === 0 && <p className="muted" style={{ margin: 0 }}>Belum ada.</p>}
              {info.recent.map((r) => (
                <div key={r.key} className="db-list-row">
                  <Link to={r.to} style={{ fontWeight: 500 }}>{r.title}</Link>
                  <span className="small muted" style={{ whiteSpace: "nowrap" }}>{fmtDate(r.at)} · {r.who || "-"}</span>
                </div>
              ))}
            </section>
            <section className="card card-pad-lg stack" aria-labelledby="ts-people">
              <h2 id="ts-people" className="h-section" style={{ margin: 0 }}>Pekerjaan per orang saat ini</h2>
              {info.people.length === 0 ? <p className="muted" style={{ margin: 0 }}>Belum ada pekerjaan ber-PIC yang belum selesai.</p> : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead><tr><th scope="col">PIC</th><th scope="col">{info.waitLabel}</th><th scope="col">{info.activeLabel}</th><th scope="col">{info.heldLabel}</th><th scope="col">Terlambat</th></tr></thead>
                    <tbody>
                      {info.people.map((p) => (
                        <tr key={p.name}>
                          <td><span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><Avatar name={p.name} color={colorOf(p.name)} size={22} /><strong>{canSeePeople(member) ? <Link to={personPath(p.name)} className="person-link">{p.name}</Link> : p.name}</strong></span></td>
                          <td>{p.request}</td><td>{p.active}</td>
                          <td style={{ color: p.held ? "#c2410c" : undefined }}>{p.held}</td>
                          <td>{p.late ? <span className="badge badge-late">{p.late}</span> : 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="small muted" style={{ margin: 0 }}>Kinerja per periode (selesai, tepat waktu, rata-rata waktu) ada di tab Kinerja.</p>
            </section>
          </div>
        </>
      )}
    </>
  );
}
