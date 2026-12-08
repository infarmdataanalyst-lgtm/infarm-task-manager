// /tim/dashboard — Dashboard: Direksi dan Admin (semua divisi), SPV (divisinya). Lihat saja.
// Bagian "Semua tim" berlaku untuk tim mana pun (board umum + Desain); bagian Prodev dan Desain hanya bila tim itu terlihat.
// Acuan tampilan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (artboard "Dashboard Direksi").

import React, { useMemo } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Avatar, useNow } from "../../components/ui";
import { fmtDate, finishedOnTime, isOverdue } from "../../lib/dates";
import { canSeeDesign } from "../../lib/roles";
import { useBoards } from "../../data/useBoards";
import { boardAccess, columnOf, daysInColumn, groupOf, isCardLate, isSubtaskLate } from "../../data/boardModel";

// Produk dianggap perlu perhatian bila tertahan, atau berjalan lebih dari sekian hari di satu tahap.
const STUCK_DAYS = 21;

function Kpi({ team, label, value, note, tone }) {
  return (
    <div className={`card db-kpi ${tone || ""}`}>
      <span className="team">{team}</span>
      <span className="small">{label}</span>
      <strong>{value}</strong>
      <span className="small muted">{note}</span>
    </div>
  );
}

const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

export default function DashboardPage() {
  const { tasks, colorOf, designers: teamDesigners, member } = useOutletContext();
  const { boards, cards, divisions } = useBoards();
  const showDesign = canSeeDesign(member);
  const prodevBoard = boards.find((b) => b.slug === "prodev");
  const showProdev = !!prodevBoard && ["edit", "view"].includes(boardAccess(prodevBoard, member));
  const scope = member.role === "spv" && member.spvDivisions?.length ? divisions.filter((d) => member.spvDivisions.includes(d.id)).map((d) => d.name).join(", ") : "Semua divisi";
  const now = useNow(60000);
  const monthStart = startOfMonth(now);
  const monthName = now.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const year = now.getFullYear();

  // Board Prodev (board umum). Kolom "selesai" = launching, kartu tertutup = dihentikan/gagal.
  const prodev = useMemo(() => {
    const board = boards.find((b) => b.slug === "prodev");
    const mine = board ? cards.filter((c) => c.boardId === board.id) : [];
    const open = mine.filter((c) => !c.closed);
    const grp = (c) => groupOf(board, c);
    const days = (c) => daysInColumn(c, now);
    const running = open.filter((c) => grp(c) === "berjalan" || grp(c) === "belum");
    const stageCount = {};
    open.filter((c) => grp(c) === "berjalan").forEach((c) => { const n = columnOf(board, c)?.name; stageCount[n] = (stageCount[n] || 0) + 1; });
    const stages = board ? board.columns.filter((c) => stageCount[c.name]).map((c) => [c.name, stageCount[c.name]]) : [];
    const launched = open.filter((c) => grp(c) === "selesai").map((c) => ({ p: c, at: c.columnSince })).sort((a, b) => new Date(b.at) - new Date(a.at));
    const alerts = open
      .filter((c) => grp(c) === "tertahan" || (grp(c) === "berjalan" && (days(c) > STUCK_DAYS || c.subtasks.some(isSubtaskLate))))
      .map((c) => ({ p: c, days: days(c), held: grp(c) === "tertahan", late: c.subtasks.filter(isSubtaskLate).length, col: columnOf(board, c)?.name }))
      .sort((a, b) => Number(b.held) - Number(a.held) || b.days - a.days)
      .slice(0, 6);
    const people = [...new Set(mine.map((c) => c.pic).filter(Boolean))].sort().map((name) => {
      const own = mine.filter((c) => c.pic === name);
      const active = own.filter((c) => !c.closed && ["berjalan", "tertahan"].includes(grp(c)));
      return {
        name, team: "Prodev",
        a: `${own.filter((c) => !c.closed && grp(c) === "berjalan").length} produk`,
        b: own.filter((c) => !c.closed && grp(c) === "tertahan").length,
        c: own.filter((c) => !c.closed && grp(c) === "selesai").length,
        d: own.filter((c) => c.closed).length,
        e: active.length ? `${Math.round(active.reduce((s, c) => s + days(c), 0) / active.length)} hari di kolom` : "–",
      };
    });
    return {
      running: running.length,
      held: open.filter((c) => grp(c) === "tertahan").length,
      launchedYear: launched.filter((x) => new Date(x.at).getFullYear() === year).length,
      launchedMonth: launched.filter((x) => new Date(x.at) >= monthStart).length,
      stopped: mine.filter((c) => c.closed).length,
      stages, launched: launched.slice(0, 6), alerts, people,
    };
  }, [boards, cards, now, year, monthStart]);

  const design = useMemo(() => {
    const finished = tasks.filter((t) => t.status === "finish" && t.finishedAt);
    const month = finished.filter((t) => new Date(t.finishedAt) >= monthStart);
    const onTime = month.filter(finishedOnTime).length;
    const weeks = [3, 2, 1, 0].map((w) => {
      const end = new Date(now); end.setHours(23, 59, 59, 999); end.setDate(end.getDate() - w * 7);
      const start = new Date(end); start.setDate(start.getDate() - 6); start.setHours(0, 0, 0, 0);
      return { label: `${start.getDate()}–${end.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`, n: finished.filter((t) => new Date(t.finishedAt) >= start && new Date(t.finishedAt) <= end).length };
    });
    const designers = teamDesigners.map((m) => {
      const mine = month.filter((t) => t.pic === m.name);
      return {
        name: m.name, team: "Desain",
        a: `${tasks.filter((t) => t.pic === m.name && t.status === "on_progress").length} task`,
        b: tasks.filter((t) => t.pic === m.name && t.status === "delay").length,
        c: mine.length, d: "–",
        e: mine.length ? `${Math.round((mine.filter(finishedOnTime).length / mine.length) * 100)}% tepat waktu` : "–",
      };
    });
    return {
      request: tasks.filter((t) => t.status === "request").length,
      progress: tasks.filter((t) => t.status === "on_progress").length,
      delay: tasks.filter((t) => t.status === "delay").length,
      month: month.length, onTime, pct: month.length ? Math.round((onTime / month.length) * 100) : null,
      weeks, designers,
    };
  }, [tasks, teamDesigners, now, monthStart]);

  const maxStage = Math.max(1, ...prodev.stages.map((s) => s[1]));
  const maxWeek = Math.max(1, ...design.weeks.map((w) => w.n));
  const people = [...(showProdev ? prodev.people : []), ...(showDesign ? design.designers : [])];

  // Semua tim yang terlihat: satu baris per tim (Desain + board umum), dikelompokkan per divisi.
  const teamRows = (() => {
    const rows = [];
    if (showDesign) {
      const d = boards.find((b) => b.slug === "desain");
      rows.push({
        key: "desain", division: d?.divisionId || "marketing", name: "Desain", href: "/tim", analytics: "/tim/analitik",
        active: tasks.filter((t) => t.status !== "finish").length, held: tasks.filter((t) => t.status === "delay").length,
        late: tasks.filter(isOverdue).length, done: design.month,
      });
    }
    boards.filter((b) => b.kind !== "desain" && ["edit", "view"].includes(boardAccess(b, member))).forEach((b) => {
      const mine = cards.filter((c) => c.boardId === b.id && !c.closed);
      const grp = (c) => groupOf(b, c);
      rows.push({
        key: b.slug, division: b.divisionId, name: b.name.replace(/^Tim /, ""), href: `/tim/board/${b.slug}`, analytics: `/tim/analitik-tim/${b.slug}`,
        active: mine.filter((c) => ["belum", "berjalan"].includes(grp(c))).length, held: mine.filter((c) => grp(c) === "tertahan").length,
        late: mine.filter((c) => grp(c) !== "selesai" && (c.subtasks.some(isSubtaskLate) || isCardLate(b, c))).length,
        done: mine.filter((c) => grp(c) === "selesai" && c.columnSince && new Date(c.columnSince) >= monthStart).length,
      });
    });
    const order = divisions.map((d) => d.id);
    return rows.sort((a, b) => order.indexOf(a.division) - order.indexOf(b.division));
  })();
  const divName = (id) => divisions.find((d) => d.id === id)?.name || "";

  return (
    <>
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page div-team" style={{ margin: 0 }}>{scope} <span className="sep" aria-hidden="true">|</span> Dashboard</h1>
          <p className="small muted" style={{ margin: 0 }}>
            Hari ini: {now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · data diperbarui otomatis dari board tiap tim
          </p>
        </div>
        <span className="tag" style={{ background: "#f1f5f9", color: "#334155" }}>Mode lihat saja</span>
      </div>

      <section className="card" aria-labelledby="db-teams" style={{ overflow: "hidden" }}>
        <div className="row-between" style={{ padding: "14px 16px 8px" }}>
          <h2 id="db-teams" className="h-section" style={{ margin: 0 }}>Semua tim</h2>
          <span className="small muted">{teamRows.length} tim · selesai = {monthName}</span>
        </div>
        <div className="table-scroll">
          <table className="data-table db-teams">
            <colgroup><col style={{ width: "30%" }} /><col /><col /><col /><col /><col style={{ width: "22%" }} /></colgroup>
            <thead><tr><th scope="col">Divisi | Tim</th><th scope="col">Aktif</th><th scope="col">Tertahan / Delay</th><th scope="col">Terlambat</th><th scope="col">Selesai bulan ini</th><th scope="col"><span className="sr-only">Buka</span></th></tr></thead>
            <tbody>
              {teamRows.map((r) => (
                <tr key={r.key}>
                  <td><strong>{divName(r.division)}</strong> <span className="muted">|</span> {r.name}</td>
                  <td>{r.active}</td>
                  <td style={{ color: r.held ? "#c2410c" : undefined }}>{r.held}</td>
                  <td>{r.late ? <span className="badge badge-late">{r.late}</span> : 0}</td>
                  <td>{r.done}</td>
                  <td><span className="row" style={{ gap: 10 }}><Link to={r.href} className="small">Board</Link><Link to={r.analytics} className="small">Analitik</Link></span></td>
                </tr>
              ))}
              {!teamRows.length && <tr><td colSpan={6} className="muted">Belum ada tim di divisi ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {(showProdev || showDesign) && (
      <section className="db-kpis" aria-label="Angka utama">
        {showProdev && <>
        <Kpi team="Prodev" label="Sedang dikembangkan" value={prodev.running} note="produk berjalan" />
        <Kpi team="Prodev" label="Tertahan" value={prodev.held} note="butuh keputusan" tone={prodev.held ? "warn" : ""} />
        <Kpi team="Prodev" label={`Launching ${year}`} value={prodev.launchedYear} note={`${prodev.launchedMonth} di ${monthName}`} />
        <Kpi team="Prodev" label="Dihentikan / gagal" value={prodev.stopped} note="semua waktu" tone="mute" />
        </>}
        {showDesign && <>
        <Kpi team="Desain" label="Task selesai" value={design.month} note={monthName} />
        <Kpi team="Desain" label="Tepat waktu" value={design.pct === null ? "–" : `${design.pct}%`} note={`${design.onTime} dari ${design.month} task`} />
        </>}
      </section>
      )}

      <div className="db-grid">
        {showProdev && <>
        <section className="card card-pad-lg stack" aria-labelledby="db-stage">
          <div className="row-between"><h2 id="db-stage" className="h-section">Prodev: produk berjalan per tahap</h2><span className="small muted">{prodev.running} produk</span></div>
          {prodev.stages.length === 0 && <p className="muted">Belum ada produk berjalan.</p>}
          {prodev.stages.map(([name, n]) => (
            <div key={name} className="db-bar">
              <span>{name}</span>
              <span className="track"><span className="fill" style={{ width: `${(n / maxStage) * 100}%`, display: "block" }} /></span>
              <strong>{n}</strong>
            </div>
          ))}
        </section>

        <section className="card card-pad-lg stack" aria-labelledby="db-alert">
          <div className="row-between"><h2 id="db-alert" className="h-section">Perlu perhatian</h2><Link to="/tim/board/prodev" className="small" style={{ fontWeight: 600 }}>Buka board Prodev</Link></div>
          {prodev.alerts.length === 0 && <p className="muted">Tidak ada produk yang tertahan atau lebih dari {STUCK_DAYS} hari di satu tahap.</p>}
          {prodev.alerts.map(({ p, days, held, late, col }) => (
            <Link key={p.id} to={`/tim/board/prodev/kartu/${p.id}`} className="db-alert">
              <span className={`cond-badge cond-${held ? "tertahan" : late ? "gagal" : "berjalan"}`}>{held ? "Tertahan" : late ? "Terlambat" : "Lama"}</span>
              <span className="grow stack" style={{ gap: 2 }}>
                <strong>{p.title}</strong>
                <span className="small muted">{col}{held ? ` · ${p.holdReason || "alasan belum ditulis"}` : late ? ` · ${late} subtask lewat deadline` : ` · lebih lama dari ${STUCK_DAYS} hari`}</span>
              </span>
              <strong className="small" style={{ whiteSpace: "nowrap" }}>{days} hari</strong>
            </Link>
          ))}
        </section>

        <section className="card card-pad-lg stack" aria-labelledby="db-launch">
          <h2 id="db-launch" className="h-section">Launching terbaru</h2>
          {prodev.launched.length === 0 && <p className="muted">Belum ada produk yang launching.</p>}
          {prodev.launched.map(({ p, at }) => (
            <div key={p.id} className="db-list-row">
              <Link to={`/tim/board/prodev/kartu/${p.id}`} style={{ fontWeight: 500 }}>{p.title}</Link>
              <span className="small muted" style={{ whiteSpace: "nowrap" }}>{fmtDate(at)} · {p.pic || "-"}</span>
            </div>
          ))}
        </section>
        </>}

        {showDesign && (
        <section className="card card-pad-lg stack" aria-labelledby="db-design">
          <div className="row-between"><h2 id="db-design" className="h-section">Tim Desain · {monthName}</h2><Link to="/tim/analitik" className="small" style={{ fontWeight: 600 }}>Analitik lengkap</Link></div>
          <div className="db-status">
            <div style={{ background: "#f1f5f9" }}><span>Request</span><strong>{design.request}</strong></div>
            <div style={{ background: "var(--brand-surface)" }}><span>On Progress</span><strong>{design.progress}</strong></div>
            <div style={{ background: "#fff7ed" }}><span>Delay</span><strong>{design.delay}</strong></div>
            <div style={{ background: "#ecfdf5" }}><span>Selesai bulan ini</span><strong>{design.month}</strong></div>
          </div>
          <span className="small" style={{ fontWeight: 600 }}>Task selesai per minggu (4 minggu terakhir)</span>
          <div className="row" style={{ alignItems: "flex-end", gap: 14, height: 120, borderBottom: "1px solid var(--zinc-200)", flexWrap: "nowrap" }}>
            {design.weeks.map((w) => (
              <div key={w.label} className="stack" style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4, height: "100%" }}>
                <strong className="small">{w.n}</strong>
                <span style={{ width: "100%", maxWidth: 56, height: `${(w.n / maxWeek) * 84}px`, background: "var(--brand-primary)", borderRadius: "6px 6px 0 0", display: "block" }} />
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
            {design.weeks.map((w) => <span key={w.label} className="small muted" style={{ flex: 1, textAlign: "center" }}>{w.label}</span>)}
          </div>
        </section>
        )}
      </div>

      {people.length > 0 && (
      <section className="card card-pad-lg stack" aria-labelledby="db-people">
        <h2 id="db-people" className="h-section">Kinerja per orang</h2>
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th scope="col">Nama</th><th scope="col">Tim</th><th scope="col">Sedang dikerjakan</th><th scope="col">Tertahan / Delay</th>
                <th scope="col">Launching / Selesai bulan ini</th><th scope="col">Dihentikan / Gagal</th><th scope="col">Rata-rata</th>
              </tr>
            </thead>
            <tbody>
              {people.map((r) => (
                <tr key={`${r.team}-${r.name}`}>
                  <td><span className="row" style={{ gap: 8 }}><Avatar name={r.name} color={colorOf(r.name)} size={22} /><strong>{r.name}</strong></span></td>
                  <td>{r.team}</td><td>{r.a}</td><td>{r.b}</td><td>{r.c}</td><td>{r.d}</td><td>{r.e}</td>
                </tr>
              ))}
                          </tbody>
          </table>
        </div>
        <p className="small muted" style={{ margin: 0 }}>{[showProdev && "Prodev: rata-rata hari di tahap sekarang (produk berjalan dan tertahan).", showDesign && "Desain: persen tepat waktu bulan ini."].filter(Boolean).join(" ")}</p>
      </section>
      )}
    </>
  );
}
