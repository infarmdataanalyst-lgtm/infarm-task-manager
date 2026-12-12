// /tim/dashboard — Dashboard semua tim yang terlihat akun ini. 10 Des 2026 sore (mockup Page 9 nomor 9.5, menggantikan tabel Semua tim 7.A):
// angka utama + tren, kartu Kondisi tim (batang status), Kinerja pegawai (Kartu 9.5A / Peta 9.5B, otomatis Peta bila lebih dari PETA_FROM orang,
// tombol Kartu | Peta diingat per akun, HP selalu Kartu; hanya SPV/Direksi/Admin), dan Perlu perhatian (5 teratas).
// Klik tim = ringkasan tim (/tim/dashboard/:tim); klik orang = profil (/tim/dashboard/orang/:nama).

import React, { useMemo, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { Pager, useNow } from "../../components/ui";
import { Select } from "../../components/Controls";
import { canSeePeople } from "../../lib/roles";
import { lastWeeks, personStats, PETA_FROM, STATUS, visiblePeople, withTeamContext } from "../../lib/people";
import { GROUP_COLOR, GROUP_LEGEND, PeopleCards, PeopleMap, Spark, StackBar, useIsPhone } from "./PeopleViews";
import { useBoards } from "../../data/useBoards";
import { teamAttention, teamFlow, teamNumbers, visibleTeams } from "../../lib/teamOverview";
import { ChevronRight, Download } from "lucide-react";
import { cardRow, downloadText, taskRow, unifiedCsv } from "../../lib/csv";
import { comparePeriods, toYmd } from "../../lib/periods";

const PEOPLE_PAGE = 15;

export function AttentionList({ items, showTeam = true, limit = 8, empty = "Tidak ada yang perlu perhatian." }) {
  const [all, setAll] = useState(false);
  const [page, setPage] = useState(0);
  // "Tampilkan semua" dibagi 15 per halaman supaya daftar tetap pendek walau ada ratusan kartu (16.4).
  const pages = Math.max(1, Math.ceil(items.length / PEOPLE_PAGE));
  const pageNow = Math.min(page, pages - 1);
  const shown = all ? items.slice(pageNow * PEOPLE_PAGE, (pageNow + 1) * PEOPLE_PAGE) : items.slice(0, limit);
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
      {all && pages > 1 && <Pager label="perlu perhatian" unit="baris" pageSize={PEOPLE_PAGE} page={pageNow} pages={pages} total={items.length} onPage={setPage} />}
      {items.length > limit && (
        <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => { setAll(!all); setPage(0); }}>
          {all ? "Tampilkan lebih sedikit" : `Tampilkan semua (${items.length})`}
        </button>
      )}
    </>
  );
}

// Kelompok divisi berurutan seperti visibleTeams (urutan divisi).
function divGroups(rows) {
  const m = new Map();
  rows.forEach((r) => { if (!m.has(r.divisionName)) m.set(r.divisionName, []); m.get(r.divisionName).push(r); });
  return [...m.entries()];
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
  // Banyak pegawai (16.4): saring divisi, tim, status, cari nama; 15 orang per halaman. Saringan diingat per akun.
  const pfKey = `infarm_dash_people_${member.email}`;
  const [pf, setPfRaw] = useState(() => { try { const saved = JSON.parse(localStorage.getItem(pfKey) || "{}"); return { div: saved.div || "", team: saved.team || "", status: saved.status || "", q: "" }; } catch { return { div: "", team: "", status: "", q: "" }; } });
  const [pPage, setPPage] = useState(0);
  const setPf = (patch) => {
    const next = { ...pf, ...patch };
    setPfRaw(next);
    setPPage(0);
    try { localStorage.setItem(pfKey, JSON.stringify({ div: next.div, team: next.team, status: next.status })); } catch {}
  };
  const peopleDivs = [...new Map(stats.flatMap((s) => s.person.teams).filter((t) => t.division).map((t) => [t.division, t.divisionName])).entries()];
  const peopleTeams = [...new Map(stats.flatMap((s) => s.person.teams).filter((t) => !pf.div || t.division === pf.div).map((t) => [t.key, `${t.divisionName} › ${t.name}`])).entries()];
  const pNeedle = pf.q.trim().toLowerCase();
  const baseStats = stats.filter((s) => (!pf.div || s.person.teams.some((t) => t.division === pf.div)) && (!pf.team || s.person.teams.some((t) => t.key === pf.team))
    && (!pNeedle || s.person.name.toLowerCase().includes(pNeedle)));
  const shownStats = baseStats.filter((s) => !pf.status || s.status === pf.status);
  const pPages = Math.max(1, Math.ceil(shownStats.length / PEOPLE_PAGE));
  const pNow = Math.min(pPage, pPages - 1);
  const pageStats = shownStats.slice(pNow * PEOPLE_PAGE, (pNow + 1) * PEOPLE_PAGE);
  const [showFilter, setShowFilter] = useState(false);
  const filterCount = [pf.div, pf.team, pf.status].filter(Boolean).length;

  // Kondisi tim per divisi (16.4): divisi yang punya tim perlu perhatian terbuka, lainnya dilipat (bisa dibuka). 2 divisi atau kurang: semua terbuka.
  const [divOpen, setDivOpen] = useState({});
  const attentionTeams = new Set(attention.map((a) => a.teamKey || a.team));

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
        {divGroups(rows).map(([divName, list], gi, arr) => {
          const warn = list.filter((r) => r.late > 0 || r.held > 0 || attentionTeams.has(r.key) || attentionTeams.has(r.name));
          const isOpen = divOpen[divName] ?? (arr.length <= 2 || warn.length > 0);
          return (
          <div key={divName} className={arr.length > 1 ? `card pg-div ${isOpen ? "open" : ""}` : "pg-div-plain"}>
            {arr.length > 1 && (
              <button type="button" className="pg-div-head" aria-expanded={isOpen} onClick={() => setDivOpen({ ...divOpen, [divName]: !isOpen })}>
                <ChevronRight size={16} aria-hidden="true" className={isOpen ? "open" : ""} />
                <strong>{divName || "Tanpa divisi"}</strong>
                <span className="small muted">{list.length} tim</span>
                <span className={`small ${warn.length ? "bad" : "muted"}`} style={{ marginLeft: "auto" }}>{warn.length ? `${warn.length} tim perlu perhatian` : "aman"}</span>
              </button>
            )}
            {isOpen && (
        <div className="pg-teams-grid">
          {list.map((r) => {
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
        </div>
            )}
          </div>
          );
        })}
        {!rows.length && <p className="empty-box">Belum ada tim yang bisa kamu lihat.</p>}
      </section>

      {showPeople && (
        <section className="stack" style={{ gap: 10 }} aria-labelledby="db-people">
          <div className="row-between">
            <span className="row" style={{ gap: 10 }}>
              <h2 id="db-people" className="h-section" style={{ margin: 0 }}>Kinerja pegawai</h2>
              <span className="small muted">{shownStats.length === stats.length ? `${stats.length} orang` : `${shownStats.length} dari ${stats.length} orang`} · {periodWord} · urut yang perlu perhatian dulu</span>
            </span>
            {!phone && stats.length > 0 && (
              <div className="segmented" role="group" aria-label="Tampilan kinerja pegawai">
                <button type="button" aria-pressed={view === "kartu"} onClick={() => choose("kartu")}>Kartu</button>
                <button type="button" aria-pressed={view === "peta"} onClick={() => choose("peta")}>Peta</button>
              </div>
            )}
          </div>
          {stats.length > 0 && (
            <>
              <div className={`pg-filter ${phone && !showFilter ? "collapsed" : ""}`}>
                <input className="input" type="search" placeholder="Cari nama" aria-label="Cari pegawai" value={pf.q} onChange={(e) => setPf({ q: e.target.value })} />
                {phone && <button type="button" className="btn btn-outline" aria-expanded={showFilter} onClick={() => setShowFilter(!showFilter)}>Saring{filterCount ? ` (${filterCount})` : ""}</button>}
                {(!phone || showFilter) && (
                  <>
                    {peopleDivs.length > 1 && (
                      <Select className="select" aria-label="Saring divisi" value={pf.div} onChange={(e) => setPf({ div: e.target.value, team: "" })}>
                        <option value="">Semua divisi</option>
                        {peopleDivs.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                      </Select>
                    )}
                    <Select className="select" aria-label="Saring tim" value={pf.team} onChange={(e) => setPf({ team: e.target.value })}>
                      <option value="">Semua tim</option>
                      {peopleTeams.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                    </Select>
                  </>
                )}
              </div>
              <div className="member-chips" role="group" aria-label="Saring status">
                {Object.entries(STATUS).map(([k, st]) => {
                  const n = baseStats.filter((x) => x.status === k).length;
                  if (!n && pf.status !== k) return null;
                  return <button key={k} type="button" className={`chip-filter ${k === "beban" ? "red" : k === "perhatian" ? "warn" : ""} ${pf.status === k ? "on" : ""}`} aria-pressed={pf.status === k} onClick={() => setPf({ status: pf.status === k ? "" : k })}>{st.label} {n}</button>;
                })}
                {(filterCount > 0 || pf.q) && <button type="button" className="btn btn-text btn-sm" onClick={() => setPf({ div: "", team: "", status: "", q: "" })}>Reset</button>}
              </div>
            </>
          )}
          {!stats.length ? <p className="empty-box">Belum ada anggota tim yang bisa diukur.</p>
            : !shownStats.length ? <p className="empty-box">Tidak ada pegawai yang cocok dengan saringan ini.</p>
            : view === "peta" ? <div className="card card-pad-lg"><PeopleMap stats={pageStats} weeks={weeks} /><p className="small muted" style={{ margin: "8px 0 0" }}>Kotak per minggu = pekerjaan selesai (task Desain, kartu, dan subtask); makin gelap makin banyak. Bandingkan orang di dalam timnya, bukan antartim.</p></div>
            : <PeopleCards stats={pageStats} />}
          {pPages > 1 && <Pager label="kinerja pegawai" unit="orang" pageSize={PEOPLE_PAGE} page={pNow} pages={pPages} total={shownStats.length} onPage={setPPage} />}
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
