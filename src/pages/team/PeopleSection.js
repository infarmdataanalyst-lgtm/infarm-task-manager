// Kinerja pegawai (dipindah dari Dashboard utama ke tingkat divisi, 14 Des 2026, mockup Page 17 nomor 17.2).
// Kartu / Peta, saringan divisi/tim/status/cari, 15 orang per halaman (16.4). Hanya SPV (divisinya), Direksi, Admin (canSeePeople).

import React, { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Pager } from "../../components/ui";
import { Select } from "../../components/Controls";
import { canSeePeople } from "../../lib/roles";
import { lastWeeks, personStats, PETA_FROM, STATUS, visiblePeople, withTeamContext } from "../../lib/people";
import { PeopleCards, PeopleMap, useIsPhone } from "./PeopleViews";
import { useBoards } from "../../data/useBoards";

const PEOPLE_PAGE = 15;

export default function PeopleSection({ teams, cmp, now, weeks: weeksProp, tasks: tasksProp, periodWord, title = "Kinerja pegawai" }) {
  const { tasks: outletTasks, member, members = [] } = useOutletContext();
  const tasks = tasksProp || outletTasks;
  const { boards, divisions, privateBoards = [], allCards = [] } = useBoards();
  const phone = useIsPhone();
  const weeks = useMemo(() => weeksProp || lastWeeks(now), [weeksProp, now]);
  const showPeople = canSeePeople(member);
  const stats = useMemo(() => {
    if (!showPeople) return [];
    return withTeamContext(visiblePeople(teams, { boards, members, member, privateBoards, divisions }).map((p) => personStats(p, { tasks, cards: allCards, range: cmp.current, now, weeks })))
      .sort((a, b) => STATUS[a.status].rank - STATUS[b.status].rank || b.late - a.late || a.person.name.localeCompare(b.person.name));
  }, [showPeople, teams, boards, members, member, privateBoards, divisions, tasks, allCards, cmp, now, weeks]);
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


  if (!showPeople) return null;
  return (

        <section className="stack" style={{ gap: 10 }} aria-labelledby="db-people">
          <div className="row-between">
            <span className="row" style={{ gap: 10 }}>
              <h2 id="db-people" className="h-section" style={{ margin: 0 }}>{title}</h2>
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
        );
}
