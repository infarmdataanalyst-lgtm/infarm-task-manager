// /tim/dashboard — Dashboard semua tim yang terlihat akun ini (10 Des 2026, mockup Page 7 nomor 7.A: Analitik dilebur ke Dashboard).
// Isi: tabel "Semua tim" (kondisi saat ini) + "Perlu perhatian" dari semua tim. Tidak ada bagian khusus Prodev/Desain,
// jadi halaman tidak memanjang saat tim bertambah. Klik nama tim = ringkasan tim (/tim/dashboard/:tim, tab Sekarang · Kinerja).
// Sama untuk semua peran; yang berbeda hanya tim yang terlihat (Direksi/Admin semua, SPV divisinya, Anggota timnya).

import React, { useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useNow } from "../../components/ui";
import { useBoards } from "../../data/useBoards";
import { teamAttention, teamNumbers, visibleTeams } from "../../lib/teamOverview";
import { Download } from "lucide-react";
import { cardRow, downloadText, taskRow, unifiedCsv } from "../../lib/csv";
import { toYmd } from "../../lib/periods";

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
  const { tasks, member, showToast } = useOutletContext();
  const { boards, cards, divisions } = useBoards();
  const now = useNow(60000);
  const monthName = now.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const scope = member.role === "spv" && member.spvDivisions?.length ? divisions.filter((d) => member.spvDivisions.includes(d.id)).map((d) => d.name).join(", ") : member.role === "anggota" ? "Timku" : "Semua divisi";

  const teams = useMemo(() => visibleTeams({ boards, divisions, member }), [boards, divisions, member]);
  const rows = useMemo(() => teams.map((t) => ({ ...t, ...teamNumbers(t, { tasks, cards, now }) })), [teams, tasks, cards, now]);
  const attention = useMemo(() => teams.flatMap((t) => teamAttention(t, { tasks, cards, now })).sort((a, b) => a.rank - b.rank || b.days - a.days), [teams, tasks, cards, now]);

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

  return (
    <>
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page div-team" style={{ margin: 0 }}>{scope} <span className="sep" aria-hidden="true">|</span> Dashboard</h1>
          <p className="small muted" style={{ margin: 0 }}>Kondisi saat ini, diperbarui otomatis dari board tiap tim. Klik nama tim untuk ringkasan dan kinerjanya.</p>
        </div>
      </div>

      <section className="card" aria-labelledby="db-teams" style={{ overflow: "hidden" }}>
        <div className="row-between" style={{ padding: "14px 16px 8px" }}>
          <h2 id="db-teams" className="h-section" style={{ margin: 0 }}>Semua tim</h2>
          <span className="row" style={{ gap: 12 }}>
            <span className="small muted">{rows.length} tim · kondisi saat ini · selesai = {monthName}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={exportAll} title="Semua task dan kartu dari tim yang terlihat, satu format">
              <Download size={15} aria-hidden="true" /> Export CSV semua tim
            </button>
          </span>
        </div>
        <div className="table-scroll">
          <table className="data-table db-teams">
            <colgroup><col style={{ width: "32%" }} /><col /><col /><col /><col /><col style={{ width: "22%" }} /></colgroup>
            <thead><tr><th scope="col">Divisi › Tim</th><th scope="col">Aktif</th><th scope="col">Tertahan / Delay</th><th scope="col">Terlambat</th><th scope="col">Selesai bulan ini</th><th scope="col"><span className="sr-only">Buka</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td><Link to={r.summary} className="db-team-link"><span className="muted">{r.divisionName} ›</span> <strong>{r.name}</strong></Link></td>
                  <td>{r.active}</td>
                  <td style={{ color: r.held ? "#c2410c" : undefined }}>{r.held}</td>
                  <td>{r.late ? <span className="badge badge-late">{r.late}</span> : 0}</td>
                  <td>{r.done}</td>
                  <td><span className="row" style={{ gap: 12, justifyContent: "flex-end", flexWrap: "nowrap" }}><Link to={r.href} className="small">Board</Link><Link to={r.summary} className="small" style={{ fontWeight: 600 }}>Ringkasan tim ›</Link></span></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="muted">Belum ada tim yang bisa kamu lihat.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card card-pad-lg stack" aria-labelledby="db-alert">
        <div className="row-between">
          <h2 id="db-alert" className="h-section" style={{ margin: 0 }}>Perlu perhatian</h2>
          <span className="small muted">tertahan, delay, dan terlambat dari semua tim</span>
        </div>
        <AttentionList items={attention} />
      </section>
    </>
  );
}
