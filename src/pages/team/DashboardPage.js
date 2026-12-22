// /tim/dashboard — Dashboard utama (14 Des 2026, mockup Page 17 nomor 17.1 + Page 18 nomor 18.1): semua divisi yang terlihat,
// satu kartu per divisi (angka, aliran masuk vs selesai 8 minggu, meter tepat waktu), posisi divisi (gelembung), Perlu perhatian.
// Kinerja pegawai pindah ke tingkat divisi (DivisionPage). Akun yang hanya melihat satu divisi langsung dialihkan ke divisinya,
// Anggota dengan satu tim langsung ke ringkasan timnya.
// Riwayat: /tim/dashboard — Dashboard semua tim yang terlihat akun ini. 10 Des 2026 sore (mockup Page 9 nomor 9.5, menggantikan tabel Semua tim 7.A):
// angka utama + tren, kartu Kondisi tim (batang status), Kinerja pegawai (Kartu 9.5A / Peta 9.5B, otomatis Peta bila lebih dari PETA_FROM orang,
// tombol Kartu | Peta diingat per akun, HP selalu Kartu; hanya SPV/Direksi/Admin), dan Perlu perhatian (5 teratas).
// Klik tim = ringkasan tim (/tim/dashboard/:tim); klik orang = profil (/tim/dashboard/orang/:nama).

import { Select } from "../../components/Controls";
import React, { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useOutletContext, useSearchParams } from "react-router-dom";
import { Pager, useNow } from "../../components/ui";
import { useBoards } from "../../data/useBoards";
import { teamAttention, teamNumbers, visibleTeams } from "../../lib/teamOverview";
import { CalendarDays, Download } from "lucide-react";
import { RangePanel } from "../../components/RangePanel";
import * as actions from "../../data/taskActions";
import { STORAGE_MODE } from "../../config";
import { cardRow, downloadText, taskRow, unifiedCsv } from "../../lib/csv";
import { comparePeriods, customPeriods, rangeError, rangeLabel, rangePresets, toYmd } from "../../lib/periods";
import { lastWeeks } from "../../lib/people";
import { teamPerf } from "../../lib/dashData";
import { FlowChart, FlowLegend, flowVerdict, Meter } from "./DashCharts";
import { DashPart } from "./DashPart";
export { DashPart, PartHead } from "./DashPart";

const PEOPLE_PAGE = 15;

export function AttentionList({ items, showTeam = true, limit = 8, empty = "Tidak ada yang perlu perhatian.", bars = false }) {
  const maxDays = Math.max(1, ...items.map((a) => a.days || 0));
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
          {bars && <span className="db-alert-bar" aria-hidden="true"><span style={{ width: `${Math.max(4, ((a.days || 0) / maxDays) * 100)}%`, background: a.tone === "gagal" ? "#b91c1c" : "#d97706" }} /></span>}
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

// Periode Dashboard dari URL, dipakai semua tingkat: ?periode=minggu (Minggu ini), tanpa parameter (Bulan ini), atau
// ?dari=YYYY-MM-DD&sampai=YYYY-MM-DD (Pilih tanggal, 14 Des 2026; sama dengan Analitik). Aliran 8 minggu = 8 minggu yang berakhir
// pada akhir periode (atau hari ini bila periode masih berjalan). Untuk rentang pilihan, task Desain pada rentang itu juga diambil dari
// database (`loadedTasks` hanya memuat 500 Finish terbaru); hasil gabungannya di `period.tasks`.
export function useDashPeriod(loadedTasks = null) {
  const now = useNow(60000);
  const [params, setParams] = useSearchParams();
  const dari = params.get("dari");
  const sampai = params.get("sampai");
  const custom = !!dari && !!sampai && !rangeError(dari, sampai);
  const periodKey = custom ? "custom" : params.get("periode") === "minggu" ? "this_week" : "this_month";
  const cmp = useMemo(() => (custom ? customPeriods(dari, sampai, now) : comparePeriods(periodKey, now)), [custom, dari, sampai, periodKey, now]);
  const anchor = custom && cmp.current.to <= now ? new Date(cmp.current.to.getTime() - 1) : now;
  const anchorKey = anchor.getTime();
  const weeks = useMemo(() => lastWeeks(new Date(anchorKey)), [anchorKey]);
  // Minggu terakhir = "minggu ini" bila periode masih berjalan; rentang lampau memakai tanggal minggunya.
  const weekLabels = weeks.map((w, i) => (i === weeks.length - 1 && anchor === now ? "minggu ini" : w.from.toLocaleDateString("id-ID", { day: "numeric", month: "short" })));

  const [extra, setExtra] = useState([]);
  const fetchFrom = Math.min(cmp.previous.from.getTime(), weeks[0].from.getTime());
  const fetchTo = Math.max(cmp.current.to.getTime(), weeks[weeks.length - 1].to.getTime());
  useEffect(() => {
    if (!custom || !loadedTasks || STORAGE_MODE !== "supabase") return setExtra([]);
    let alive = true;
    actions.listTasksBetween(new Date(fetchFrom).toISOString(), new Date(fetchTo).toISOString())
      .then((list) => alive && setExtra(list))
      .catch(() => alive && setExtra([]));
    return () => {
      alive = false;
    };
  }, [custom, fetchFrom, fetchTo, !!loadedTasks]); // eslint-disable-line react-hooks/exhaustive-deps
  const tasks = useMemo(() => {
    if (!loadedTasks || !extra.length) return loadedTasks;
    const ids = new Set(loadedTasks.map((t) => t.id));
    return [...loadedTasks, ...extra.filter((t) => !ids.has(t.id) && !t.deletedAt)];
  }, [loadedTasks, extra]);

  const periodWord = custom ? rangeLabel(cmp.current) : periodKey === "this_week" ? "minggu ini" : "bulan ini";
  const setPeriod = (k) => setParams(k === "this_week" ? { periode: "minggu" } : {});
  const setRange = (from, to) => setParams({ dari: from, sampai: to });
  return { now, periodKey, custom, dari, sampai, cmp, weeks, weekLabels, periodWord, setPeriod, setRange, tasks };
}

// Tombol periode bersama: Minggu ini · Bulan ini · Pilih tanggal (panel pilihan cepat + dari/sampai, sama dengan Analitik).
export function PeriodControl({ period }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="segmented" role="group" aria-label="Periode">
        <button type="button" aria-pressed={period.periodKey === "this_week"} onClick={() => period.setPeriod("this_week")}>Minggu ini</button>
        <button type="button" aria-pressed={period.periodKey === "this_month"} onClick={() => period.setPeriod("this_month")}>Bulan ini</button>
        <button type="button" aria-pressed={period.custom} aria-haspopup="dialog" onClick={() => setOpen(true)} className="range-btn">
          <CalendarDays size={15} aria-hidden="true" /> {period.custom ? rangeLabel(period.cmp.current) : "Pilih tanggal"}
        </button>
      </div>
      {open && (
        <RangePanel
          initial={period.custom ? { from: period.dari, to: period.sampai } : rangePresets()[0]}
          onApply={(from, to) => { period.setRange(from, to); setOpen(false); }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

// Periode sebagai dropdown untuk HP (22 Des 2026, dipakai Audit): Minggu ini, Bulan ini, atau pilih tanggal (panel yang sama).
export function PeriodSelect({ period }) {
  const [open, setOpen] = useState(false);
  const pick = (v) => (v === "tanggal" ? setOpen(true) : v !== "rentang" && period.setPeriod(v));
  return (
    <>
      <Select className="select bm-period" aria-label="Periode" value={period.custom ? "rentang" : period.periodKey} onChange={(e) => pick(e.target.value)}>
        <option value="this_week">Minggu ini</option>
        <option value="this_month">Bulan ini</option>
        {period.custom && <option value="rentang">{rangeLabel(period.cmp.current).replace(` ${new Date().getFullYear()}`, "")}</option>}
        <option value="tanggal">{period.custom ? "Ganti tanggal…" : "Pilih tanggal…"}</option>
      </Select>
      {open && (
        <RangePanel
          initial={period.custom ? { from: period.dari, to: period.sampai } : rangePresets()[0]}
          onApply={(from, to) => { period.setRange(from, to); setOpen(false); }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

// Angka gabungan sekelompok tim (satu divisi, atau semua): sekarang (aktif, terlambat, tertahan) + periode (selesai, tepat waktu, rata-rata hari, aliran 8 minggu).
export function rollup(teams, ctx, period) {
  const rows = teams.map((t) => ({ ...t, ...teamNumbers(t, ctx), perf: teamPerf(t, ctx, { range: period.cmp.current, prev: period.cmp.previous, weeks: period.weeks }) }));
  const sum = (f) => rows.reduce((n, r) => n + f(r), 0);
  const withDays = rows.filter((r) => r.perf.avgDays !== null);
  const daysDone = withDays.reduce((n, r) => n + r.perf.done, 0);
  const onTime = sum((r) => r.perf.onTime);
  const withDeadline = sum((r) => r.perf.withDeadline);
  return {
    rows,
    active: sum((r) => r.active), late: sum((r) => r.late), held: sum((r) => r.held),
    done: sum((r) => r.perf.done), donePrev: sum((r) => r.perf.donePrev), onTime, withDeadline,
    pct: withDeadline ? Math.round((onTime / withDeadline) * 100) : null,
    avgDays: daysDone ? withDays.reduce((n, r) => n + r.perf.avgDays * r.perf.done, 0) / daysDone : null,
    inWeekly: period.weeks.map((_, i) => sum((r) => r.perf.inWeekly[i])),
    outWeekly: period.weeks.map((_, i) => sum((r) => r.perf.outWeekly[i])),
  };
}

// Export CSV format gabungan untuk tim tertentu (10 Des 2026).
export function exportTeams(teams, { tasks, cards, showToast }, name) {
  const out = teams.flatMap((t) => {
    const team = { name: t.name, divisionName: t.divisionName };
    if (t.kind === "desain") return tasks.map((x) => taskRow(x, team));
    return cards.filter((c) => c.boardId === t.board.id).map((c) => cardRow(t.board, c, team));
  });
  if (!out.length) return showToast?.("Belum ada task atau kartu untuk diekspor.", "error");
  downloadText(unifiedCsv(out), `infarm-${name}-${toYmd(new Date())}.csv`);
  showToast?.(`${out.length} task dan kartu dari ${teams.length} tim diekspor.`);
}

// Jejak + periode + Export CSV di atas setiap tingkat Dashboard.
export function DashTop({ crumbs, sub, period, onExport, exportLabel = "Export CSV", extra }) {
  const { search } = useLocation();
  return (
    <div className="pd-title-row">
      <div className="stack" style={{ gap: 4 }}>
        <h1 className="dh-crumb">
          {crumbs.map((c, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span className="sep" aria-hidden="true">›</span>}
              {c.to && i < crumbs.length - 1 ? <Link to={`${c.to}${search}`}>{c.label}</Link> : <strong>{c.label}</strong>}
            </React.Fragment>
          ))}
        </h1>
        {sub && <p className="small muted" style={{ margin: 0 }}>{sub}</p>}
      </div>
      <div className="row" style={{ gap: 8 }}>
        {extra}
        {period && <PeriodControl period={period} />}
        {onExport && <button type="button" className="btn btn-outline" data-tour="export" onClick={onExport}><Download size={16} aria-hidden="true" /> {exportLabel}</button>}
      </div>
    </div>
  );
}

// Angka utama: Selesai (+ aliran 8 minggu), Tepat waktu (meter), Terlambat sekarang, Aktif, Tertahan.
export function DashKpis({ r, period, lateBy, activeBy, heldBy }) {
  const diff = r.done - r.donePrev;
  return (
    <section className="dh-kpis" aria-label="Ringkasan">
      <div className="card dh-kpi dh-kpi-main">
        <span className="stack" style={{ gap: 2 }}>
          <span className="small muted">Selesai {period.periodWord}</span>
          <strong className="pg-val" style={{ fontSize: 34 }}>{r.done}</strong>
          {/* 4 (audit Direksi): naik/turun jumlah selesai bergantung pada request yang masuk, jadi abu netral; merah/hijau hanya untuk Terlambat dan Tepat waktu. */}
          <span className="small muted">{diff === 0 ? `sama dengan ${period.cmp.prevLabel}` : `${diff > 0 ? "naik" : "turun"} ${Math.abs(diff)} dari ${period.cmp.prevLabel}`}</span>
        </span>
        <span className="dh-kpi-chart">
          {/* Legenda di baris judul grafik (5.2, 16 Des 2026). */}
          <span className="dh-kpi-chart-head"><span className="small muted">Masuk dan selesai, 8 minggu</span><FlowLegend short /></span>
          <FlowChart inn={r.inWeekly} out={r.outWeekly} labels={period.weekLabels} height={70} axis={false} />
        </span>
      </div>
      <div className="card dh-kpi">
        <span className="small muted">Tepat waktu {period.periodWord}</span>
        <strong className="pg-val">{r.pct === null ? "–" : `${r.pct}%`}</strong>
        <Meter pct={r.pct} width={150} />
        <span className="small muted">{r.withDeadline ? `${r.onTime} dari ${r.withDeadline} yang punya deadline/target` : "belum ada pekerjaan selesai yang punya deadline"}</span>
      </div>
      <div className="card dh-kpi">
        <span className="small muted">Terlambat sekarang</span>
        <strong className="pg-val" style={{ color: r.late ? "#b91c1c" : undefined }}>{r.late}</strong>
        <span className="small muted">{lateBy || "tidak ada"}</span>
      </div>
      {/* Aktif dan Tertahan dipisah jadi dua kotak (5.1, 16 Des 2026). */}
      <div className="card dh-kpi">
        <span className="small muted">Aktif</span>
        <strong className="pg-val">{r.active}</strong>
        <span className="small muted">{activeBy || (r.active ? "sedang berjalan" : "tidak ada")}</span>
      </div>
      <div className="card dh-kpi">
        <span className="small muted">Tertahan</span>
        <strong className="pg-val" style={{ color: r.held ? "#c2410c" : undefined }}>{r.held}</strong>
        <span className="small muted">{r.held ? (heldBy || "menunggu sesuatu sebelum lanjut") : "tidak ada"}</span>
      </div>
    </section>
  );
}

// Kartu satu divisi atau satu tim: angka, aliran masuk vs selesai, kesimpulan antrean, meter tepat waktu. Klik = tingkat berikutnya.
export function AreaCard({ to, title, sub, r, period }) {
  const verdict = flowVerdict(r.inWeekly, r.outWeekly);
  const warn = r.late > 0 || r.held > 0;
  const empty = !r.active && !r.held && !r.outWeekly.some(Boolean) && !r.inWeekly.some(Boolean);
  return (
    <Link to={to} className={`card dh-card ${warn ? "warn" : ""}`}>
      <span className="dh-card-head"><span style={{ minWidth: 0 }}><strong>{title}</strong>{sub && <span className="small muted" style={{ display: "block" }}>{sub}</span>}</span><span className="small" style={{ color: "var(--brand-primary)", fontWeight: 700, whiteSpace: "nowrap" }}>Buka ›</span></span>
      {empty ? <span className="small muted">Belum ada pekerjaan.</span> : (
        <>
          {/* Angka kartu = kotak kecil sendiri-sendiri (15 Des 2026), seperti ringkasan di atas halaman. */}
          <span className="dh-mini">
            <span className="dh-mini-item"><b>{r.done}</b><small>selesai {period.periodWord}</small></span>
            <span className={`dh-mini-item ${r.late ? "late" : ""}`}><b>{r.late}</b><small>terlambat</small></span>
            <span className="dh-mini-item"><b>{r.active}</b><small>aktif</small></span>
            <span className={`dh-mini-item ${r.held ? "held" : ""}`}><b>{r.held}</b><small>tertahan</small></span>
          </span>
          <FlowChart inn={r.inWeekly} out={r.outWeekly} labels={period.weekLabels} />
          <span className={`small ${verdict.tone}`} style={{ fontWeight: 600 }}>{verdict.text}</span>
          <span className="row-between small muted">Tepat waktu <Meter pct={r.pct} /></span>
        </>
      )}
    </Link>
  );
}

const by = (rows, f, name = (x) => x.name) => rows.filter((x) => f(x)).map((x) => `${name(x)} ${f(x)}`).join(" · ");

export default function DashboardPage() {
  const { tasks: loadedTasks, member, showToast } = useOutletContext();
  const { boards, cards, divisions } = useBoards();
  const period = useDashPeriod(loadedTasks);
  const tasks = period.tasks;
  const { search } = useLocation();
  const teams = useMemo(() => visibleTeams({ boards, divisions, member }), [boards, divisions, member]);
  const ctx = { tasks, cards, now: period.now };
  const divs = useMemo(() => divisions.filter((d) => teams.some((t) => t.division === d.id)), [divisions, teams]);
  const all = useMemo(() => rollup(teams, ctx, period), [teams, tasks, cards, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const perDiv = useMemo(() => divs.map((d) => {
    const list = teams.filter((t) => t.division === d.id);
    return { ...d, teams: list, r: rollup(list, ctx, period), people: new Set(list.flatMap((t) => (t.board?.members || boards.find((b) => b.slug === "desain")?.members || []).filter((m) => m.access === "anggota").map((m) => m.email))).size };
  }), [divs, teams, tasks, cards, period, boards]); // eslint-disable-line react-hooks/exhaustive-deps
  const attention = useMemo(() => teams.flatMap((t) => teamAttention(t, { tasks, cards, now: period.now }).map((a) => ({ ...a, team: `${t.divisionName} › ${t.name}` })))
    .sort((a, b) => a.rank - b.rank || b.days - a.days), [teams, tasks, cards, period.now]);

  // Satu divisi saja (SPV, Anggota): langsung ke tingkat berikutnya.
  if (divs.length === 1) {
    const only = teams.length === 1 && member.role === "anggota";
    return <Navigate to={`${only ? teams[0].summary : `/tim/dashboard/divisi/${divs[0].id}`}${search}`} replace />;
  }

  return (
    <>
      <DashTop crumbs={[{ label: "Dashboard" }]} sub={`${member.role === "bod" ? "Direksi" : "Admin"} · ${divs.length} divisi, ${teams.length} tim · ${rangeLabel(period.cmp.current)}`}
        period={period} onExport={() => exportTeams(teams, { tasks, cards, showToast }, "semua-tim")} exportLabel="Export CSV semua tim" />
      <DashPart id="db-sum" first title="Ringkasan" desc={`Gabungan semua divisi, ${period.periodWord}.`}>
        <DashKpis r={all} period={period} lateBy={by(perDiv, (d) => d.r.late)} activeBy={`di ${divs.length} divisi, ${teams.length} tim`} heldBy={by(perDiv, (d) => d.r.held)} />
      </DashPart>

      <DashPart id="db-divs" title="Kinerja divisi" desc="Penyelesaian, antrean, dan ketepatan waktu tiap divisi. Klik kartu untuk membuka divisinya." right={<FlowLegend />}>
        <div className="dh-grid" data-tour="kartu-divisi">
          {perDiv.map((d) => <AreaCard key={d.id} to={`/tim/dashboard/divisi/${d.id}${search}`} title={d.name} sub={`${d.teams.length} tim · ${d.people} orang`} r={d.r} period={period} />)}
        </div>
        {!teams.length && <p className="empty-box">Belum ada tim yang bisa dilihat akun ini.</p>}
        <section className="card card-pad-lg stack" aria-labelledby="db-pos">
          <div className="dh-sec-head"><h3 id="db-pos" className="dh-h2">Kondisi divisi</h3><span className="small muted">{period.periodWord}</span></div>
          {/* 13A (audit Direksi, 18 Des 2026): tabel ringkas menggantikan grafik gelembung; angkanya sama, dibaca tanpa penjelasan. */}
          <div className="table-wrap">
            <table className="dh-cond-table">
              <thead><tr><th>Divisi</th><th>Tepat waktu</th><th>Rata-rata per pekerjaan</th><th>Aktif</th><th>Terlambat</th></tr></thead>
              <tbody>
                {perDiv.map((d) => (
                  <tr key={d.id}>
                    <td><Link to={`/tim/dashboard/divisi/${d.id}${search}`}><strong>{d.name}</strong></Link></td>
                    <td>{d.r.pct === null ? "–" : `${d.r.pct}%`}{d.r.withDeadline ? <span className="small muted"> ({d.r.onTime} dari {d.r.withDeadline})</span> : null}</td>
                    <td>{d.r.avgDays === null ? "–" : `${String(Math.round(d.r.avgDays * 10) / 10).replace(".", ",")} hari kerja`}</td>
                    <td>{d.r.active}</td>
                    <td className={d.r.late ? "late" : ""}>{d.r.late}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ margin: 0 }}>Tepat waktu dihitung dari pekerjaan yang selesai {period.periodWord} dan punya deadline/target. Rata-rata per pekerjaan = hari kerja dari masuk sampai selesai.</p>
        </section>
      </DashPart>

      <DashPart id="db-alert" title="Perlu perhatian" desc="Pekerjaan yang tertahan, ditunda (Delay), atau terlambat di semua divisi.">
        <section className="card card-pad-lg stack" aria-label="Daftar perlu perhatian">
          <AttentionList items={attention} limit={5} bars />
        </section>
      </DashPart>
    </>
  );
}
