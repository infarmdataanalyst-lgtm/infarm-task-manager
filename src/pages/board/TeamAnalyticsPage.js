// Tab Kinerja ringkasan tim board umum: /tim/dashboard/:slug/kinerja (10 Des 2026: Analitik dilebur ke Dashboard; dulu /tim/analitik-tim/:slug,
// sebelumnya khusus Prodev di /tim/analitik-prodev). Judul tim dan tab ada di TeamSummaryPage.
// Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (artboard "Analitik per tim").
// Semua angka dari board umum (cards, subtasks, card_history): kolom kelompok "selesai" = selesai (Prodev: launching), kartu tertutup = dihentikan/gagal.
// Kata yang tampil mengikuti board (WORDS): Prodev memakai "produk" dan "launching", tim lain sebutan kartunya dan "selesai".
// Periode sama dengan analitik Desain: Minggu ini / Bulan ini / Pilih tanggal (9 Des 2026: Tahun ini dihapus), dibanding periode tepat sebelumnya.
// Disimpan di URL: ?periode=minggu, atau ?dari=YYYY-MM-DD&sampai=YYYY-MM-DD; tanpa parameter = Bulan ini.

import React, { useMemo, useState } from "react";
import { Link, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { CalendarDays, Download } from "lucide-react";
import { cardsToCsv, downloadText } from "../../lib/csv";
import { teamName } from "../../lib/teamOverview";
import { canSeePeople } from "../../lib/roles";
import { personPath } from "../../lib/people";
import { RangePanel } from "../../components/RangePanel";
import { Avatar, useNow } from "../../components/ui";
import { PartHead } from "../team/DashPart";
import { comparePeriods, customPeriods, rangeError, rangeLabel, rangePresets, toYmd } from "../../lib/periods";
import { parseDay } from "../../lib/dates";
import { useBoards } from "../../data/useBoards";
import { columnSegments, groupOf, usesCategory } from "../../data/boardModel";

const DAY = 86400000;

// Kata per board: Prodev = produk/launching; tim lain = sebutan kartu/selesai.
function wordsFor(board) {
  if (!board || board.slug === "prodev") return { item: "produk", Item: "Produk", done: "launching", Done: "Launching", doneAdj: "sudah launching", lead: "Lama pengembangan" };
  const item = (board.cardLabel || "kartu").toLowerCase();
  return { item, Item: item.charAt(0).toUpperCase() + item.slice(1), done: "selesai", Done: "Selesai", doneAdj: "selesai", lead: "Lama pengerjaan" };
}
const PERIOD_OPTS = [
  { key: "this_week", label: "Minggu ini" },
  { key: "this_month", label: "Bulan ini" },
];

const inR = (iso, r) => !!iso && new Date(iso) >= r.from && new Date(iso) < r.to;
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const daysOf = (a, b) => Math.max(0, (new Date(b) - new Date(a)) / DAY);
const round = (x) => (x === null ? null : Math.round(x));

// Ukuran satu periode untuk sekumpulan kartu board Prodev. Kolom kelompok "selesai" = launching.
function measure(board, cards, r, picName) {
  const launched = cards.filter((c) => !c.closed && groupOf(board, c) === "selesai").map((c) => ({ c, at: c.columnSince })).filter((x) => inR(x.at, r));
  const withTarget = launched.filter((x) => x.c.targetDate);
  const onTarget = withTarget.filter((x) => new Date(x.at) <= new Date(parseDay(x.c.targetDate).getTime() + DAY - 1));
  const doneCols = new Set(board.columns.filter((c) => c.group === "selesai").map((c) => c.id));
  const segs = cards.flatMap((c) => columnSegments(c).filter((s) => s.end && inR(s.end, r) && !doneCols.has(s.columnId)));
  const byStage = {};
  segs.forEach((s) => { (byStage[s.name] = byStage[s.name] || []).push(daysOf(s.start, s.end)); });
  const subs = cards.flatMap((c) => c.subtasks).filter((s) => s.done && inR(s.doneAt, r) && (!picName || s.pic === picName));
  const subsOnTime = subs.filter((s) => !s.dueDate || new Date(s.doneAt) <= new Date(parseDay(s.dueDate).getTime() + DAY - 1));
  return {
    launched: launched.length,
    launchedNames: launched.map((x) => x.c.title),
    leadTime: round(avg(launched.map((x) => daysOf(x.c.createdAt, x.at)))),
    onTargetPct: withTarget.length ? Math.round((onTarget.length / withTarget.length) * 100) : null,
    onTargetText: `${onTarget.length} dari ${withTarget.length} bertarget`,
    created: cards.filter((c) => inR(c.createdAt, r)).length,
    stageDays: Object.fromEntries(Object.entries(byStage).map(([k, v]) => [k, avg(v)])),
    perStage: round(avg(segs.map((s) => daysOf(s.start, s.end)))),
    updates: subs.length,
    subsOnTimePct: subs.length ? Math.round((subsOnTime.length / subs.length) * 100) : null,
  };
}

// Selisih vs periode sebelumnya. lowerIsBetter: angka turun = membaik (hari).
function Delta({ cur, prev, unit = "", lowerIsBetter = false, prevLabel }) {
  if (cur === null || prev === null || cur === undefined || prev === undefined) return <span className="ap-delta flat">belum bisa dibandingkan</span>;
  const d = cur - prev;
  if (d === 0) return <span className="ap-delta flat">sama dengan {prevLabel}</span>;
  const better = lowerIsBetter ? d < 0 : d > 0;
  return <span className={`ap-delta ${better ? "good" : "bad"}`}>{d > 0 ? "naik" : "turun"} {Math.abs(d)}{unit} dari {prevLabel}</span>;
}

export default function TeamAnalyticsPage() {
  const { slug = "prodev" } = useParams();
  const { colorOf, showToast, member } = useOutletContext();
  const { boards, cards: allCards, divisions = [], loading } = useBoards();
  const board = boards.find((b) => b.slug === slug && b.kind !== "desain");
  const W = wordsFor(board);
  const projects = useMemo(() => (board ? allCards.filter((c) => c.boardId === board.id) : []), [allCards, board]);
  const now = useNow(60000);
  const [params, setParams] = useSearchParams();
  const [allPics, setAllPics] = useState(false);
  const dari = params.get("dari");
  const sampai = params.get("sampai");
  const isCustom = !!dari && !!sampai && !rangeError(dari, sampai);
  const periodKey = isCustom ? "custom" : params.get("periode") === "minggu" ? "this_week" : "this_month";
  const [panelOpen, setPanelOpen] = useState(false);
  const cmp = useMemo(() => (isCustom ? customPeriods(dari, sampai, now) : comparePeriods(periodKey, now)), [isCustom, dari, sampai, periodKey, now]);
  const choose = (key) => setParams(key === "this_week" ? { periode: "minggu" } : {});

  const data = useMemo(() => {
    const empty = { cur: measure({ columns: [] }, [], cmp.current), prev: measure({ columns: [] }, [], cmp.previous), held: 0, heldDays: null, stages: [], worst: null, months: [], pics: [], cats: [] };
    if (!board) return empty;
    const cur = measure(board, projects, cmp.current);
    const prev = measure(board, projects, cmp.previous);
    const open = projects.filter((c) => !c.closed);
    const held = open.filter((c) => groupOf(board, c) === "tertahan");
    const heldDays = round(avg(held.map((c) => daysOf(c.columnSince, now))));
    const order = board.columns.map((c) => c.name);
    const stages = Object.keys(cur.stageDays).map((k) => ({ name: k, days: cur.stageDays[k], prev: prev.stageDays[k] ?? null })).sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    const ranked = [...stages].sort((a, b) => b.days - a.days);
    const worst = ranked.length > 1 && Math.round(ranked[0].days) > Math.round(ranked[1].days) ? ranked[0].name : null;
    const months = [5, 4, 3, 2, 1, 0].map((back) => {
      const from = new Date(now.getFullYear(), now.getMonth() - back, 1);
      const r = { from, to: new Date(from.getFullYear(), from.getMonth() + 1, 1) };
      return { label: from.toLocaleDateString("id-ID", { month: "short" }), launched: open.filter((c) => groupOf(board, c) === "selesai" && inR(c.columnSince, r)).length, stopped: projects.filter((c) => c.closed && inR(c.closedAt, r)).length };
    });
    const names = [...new Set(projects.flatMap((c) => [c.pic, ...c.subtasks.map((s) => s.pic)]).filter(Boolean))].sort();
    const pics = names.map((name) => {
      const mine = projects.filter((c) => c.pic === name);
      return {
        name,
        running: mine.filter((c) => !c.closed && groupOf(board, c) === "berjalan").length,
        held: mine.filter((c) => !c.closed && groupOf(board, c) === "tertahan").length,
        cur: { ...measure(board, mine, cmp.current), ...{ updates: measure(board, projects, cmp.current, name).updates, subsOnTimePct: measure(board, projects, cmp.current, name).subsOnTimePct } },
        prev: { ...measure(board, mine, cmp.previous), ...{ updates: measure(board, projects, cmp.previous, name).updates, subsOnTimePct: measure(board, projects, cmp.previous, name).subsOnTimePct } },
      };
    });
    const cats = [...new Set(projects.map((c) => c.category || "Tanpa kategori"))].sort().map((cat) => {
      const mine = projects.filter((c) => (c.category || "Tanpa kategori") === cat);
      const launched = mine.filter((c) => !c.closed && groupOf(board, c) === "selesai");
      return {
        name: cat,
        running: mine.filter((c) => !c.closed && groupOf(board, c) === "berjalan").length,
        held: mine.filter((c) => !c.closed && groupOf(board, c) === "tertahan").length,
        launched: launched.length,
        lead: round(avg(launched.map((c) => daysOf(c.createdAt, c.columnSince)))),
      };
    });
    return { cur, prev, held: held.length, heldDays, stages, worst, months, pics, cats };
  }, [board, projects, cmp, now]);

  // Export CSV (10 Des 2026, format gabungan semua tim): kartu yang dibuat, selesai, atau ditutup pada periode terpilih.
  const exportPeriod = () => {
    if (!board) return;
    const r = cmp.current;
    const list = projects.filter((c) => inR(c.createdAt, r) || (c.closed ? inR(c.closedAt, r) : groupOf(board, c) === "selesai" && inR(c.columnSince, r)))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    if (!list.length) return showToast?.(`Tidak ada ${W.item} yang dibuat, selesai, atau ditutup pada periode ini.`, "error");
    const team = { name: teamName(board), divisionName: divisions.find((d) => d.id === board.divisionId)?.name || "" };
    downloadText(cardsToCsv(board, list, team), `infarm-kinerja-${board.slug}-${toYmd(r.from)}_${toYmd(new Date(r.to.getTime() - 1))}.csv`);
    showToast?.(`${list.length} ${W.item} diekspor (${rangeLabel(r)}).`);
  };
  const { cur, prev } = data;
  const maxStage = Math.max(1, ...data.stages.map((s) => s.days));
  const maxMonth = Math.max(1, ...data.months.map((m) => m.launched));
  const pl = cmp.prevLabel;

  return (
    <>
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <p className="small muted" style={{ margin: 0 }}>{rangeLabel(cmp.current)} dibanding {pl} ({rangeLabel(cmp.previous)}). Hijau = membaik, merah = memburuk.</p>
        </div>
        {(() => {
          const periodCtl = (
            <div className="segmented" role="group" aria-label="Periode">
              {PERIOD_OPTS.map((o) => <button key={o.key} type="button" aria-pressed={periodKey === o.key} onClick={() => choose(o.key)}>{o.label}</button>)}
              <button type="button" aria-pressed={isCustom} aria-haspopup="dialog" onClick={() => setPanelOpen(true)} className="range-btn">
                <CalendarDays size={15} aria-hidden="true" /> {isCustom ? rangeLabel(cmp.current) : "Pilih tanggal"}
              </button>
            </div>
          );
          return (
            <div className="row" style={{ gap: 8 }}>
              {periodCtl}
              <button type="button" className="btn btn-outline" onClick={exportPeriod} disabled={!board} title={`${W.Item} yang dibuat, selesai, atau ditutup pada periode ini`}>
                <Download size={16} aria-hidden="true" /> Export CSV
              </button>
            </div>
          );
        })()}
      </div>
      {panelOpen && (
        <RangePanel
          initial={isCustom ? { from: dari, to: sampai } : rangePresets()[0]}
          onApply={(from, to) => { setParams({ dari: from, sampai: to }); setPanelOpen(false); }}
          onClose={() => setPanelOpen(false)}
        />
      )}
      {loading && <p className="muted">Memuat…</p>}
      {!loading && !board && <p className="empty-box">Tim ini tidak ditemukan atau tidak tersedia untuk akun ini.</p>}

      <PartHead id="ap-part-team" title="Kinerja tim" desc={`Hasil ${board?.name || "tim ini"} pada periode ini dibanding ${pl}.`} className="first" />
      <section className="ap-kpis" aria-label="Ringkasan">
        <div className="card ap-kpi">
          <span className="small">{W.Item} {W.done}</span><strong>{cur.launched}</strong>
          <Delta cur={cur.launched} prev={prev.launched} prevLabel={pl} />
          <span className="small muted">{cur.launchedNames.slice(0, 2).join(", ") || "belum ada"}{cur.launchedNames.length > 2 ? ", …" : ""}</span>
        </div>
        <div className="card ap-kpi">
          <span className="small">{W.lead}</span><strong>{cur.leadTime === null ? "–" : `${cur.leadTime} hari`}</strong>
          <Delta cur={cur.leadTime} prev={prev.leadTime} unit=" hari" lowerIsBetter prevLabel={pl} />
          <span className="small muted">rata-rata dari dibuat sampai {W.done}</span>
        </div>
        <div className="card ap-kpi">
          <span className="small">Tepat target</span><strong>{cur.onTargetPct === null ? "–" : `${cur.onTargetPct}%`}</strong>
          <Delta cur={cur.onTargetPct} prev={prev.onTargetPct} unit=" poin" prevLabel={pl} />
          <span className="small muted">{cur.onTargetText}</span>
        </div>
        <div className="card ap-kpi">
          <span className="small">{W.Item} baru masuk</span><strong>{cur.created}</strong>
          <Delta cur={cur.created} prev={prev.created} prevLabel={pl} />
          <span className="small muted">dibuat pada periode ini</span>
        </div>
      </section>

      <div className="db-grid">
        <section className="card card-pad-lg stack" aria-labelledby="ap-stage">
          <h3 id="ap-stage" className="dh-h2">Rata-rata hari di tiap kolom</h3>
          <p className="small muted" style={{ margin: 0 }}>Dari kartu yang keluar dari kolom itu pada periode ini. Oranye = paling lama (hambatan utama).</p>
          {data.stages.length === 0 && <p className="muted">Belum ada kartu yang pindah kolom pada periode ini.</p>}
          {data.stages.map((s) => (
            <div key={s.name} className="ap-bar">
              <span>{s.name}</span>
              <span className="track"><span className={`fill ${s.name === data.worst ? "worst" : ""}`} style={{ width: `${(s.days / maxStage) * 100}%` }} /></span>
              <span className="val"><strong>{s.days > 0 && s.days < 0.5 ? "kurang dari 1 hari" : `${Math.round(s.days)} hari`}</strong>{" "}
                {s.prev !== null && Math.round(s.days) !== Math.round(s.prev) && (
                  <span className={`ap-delta ${s.days < s.prev ? "good" : "bad"}`}>{s.days < s.prev ? "lebih cepat" : "lebih lama"} {Math.abs(Math.round(s.days) - Math.round(s.prev))} hari</span>
                )}
              </span>
            </div>
          ))}
        </section>

        <section className="card card-pad-lg stack" aria-labelledby="ap-month">
          <h3 id="ap-month" className="dh-h2">{W.Done} per bulan</h3>
          <p className="small muted" style={{ margin: 0 }}>6 bulan terakhir. Keterangan abu-abu = dihentikan atau gagal di bulan itu.</p>
          <div className="row" style={{ alignItems: "flex-end", gap: 14, height: 170, borderBottom: "1px solid var(--zinc-200)", flexWrap: "nowrap", padding: "0 6px" }}>
            {data.months.map((m) => (
              <div key={m.label} className="stack" style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4, height: "100%" }}>
                <strong className="small">{m.launched}</strong>
                <span style={{ width: "100%", maxWidth: 48, height: `${(m.launched / maxMonth) * 120 + 2}px`, background: "var(--brand-primary)", borderRadius: "6px 6px 0 0", display: "block" }} />
                <span className="small" style={{ color: "#64748b", minHeight: 16 }}>{m.stopped ? `${m.stopped} berhenti` : ""}</span>
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 14, flexWrap: "nowrap", padding: "0 6px" }}>
            {data.months.map((m) => <span key={m.label} className="small muted" style={{ flex: 1, textAlign: "center" }}>{m.label}</span>)}
          </div>
        </section>
      </div>

      {usesCategory(board) && <section className="card card-pad-lg stack" aria-labelledby="ap-cat">
        <h3 id="ap-cat" className="dh-h2">Per kategori, sejak awal</h3>
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: 640 }}>
            <thead><tr><th scope="col">Kategori</th><th scope="col">Berjalan</th><th scope="col">Tertahan</th><th scope="col">{W.doneAdj.charAt(0).toUpperCase() + W.doneAdj.slice(1)}</th><th scope="col">Rata-rata {W.lead.toLowerCase()}</th></tr></thead>
            <tbody>
              {data.cats.map((c) => (
                <tr key={c.name}><td><strong>{c.name}</strong></td><td>{c.running}</td><td>{c.held}</td><td>{c.launched}</td><td>{c.lead === null ? "–" : `${c.lead} hari`}</td></tr>
              ))}
              {data.cats.length === 0 && <tr><td colSpan={5} className="muted">Belum ada {W.item}.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>}

      {/* Bagian pegawai (15 Des 2026): dipisah dari kinerja tim dengan judul bagian. */}
      <PartHead id="ap-part-people" title="Kinerja pegawai" desc={`Hasil tiap PIC ${pl === "periode sebelumnya" ? "pada periode ini" : "dibanding " + pl}. Klik nama untuk membuka profilnya.`} />
      <section className="stack" aria-labelledby="ap-pic">
        <h3 id="ap-pic" className="dh-h2">Kinerja tiap PIC</h3>
        {data.pics.length === 0 && <p className="muted">Belum ada {W.item} dengan PIC.</p>}
        <div className="db-grid">
          {/* Banyak orang (14 Des 2026): 6 kartu pertama, sisanya lewat tombol; perbandingan semua orang ada di bagian Per orang. */}
          {(allPics ? data.pics : data.pics.slice(0, 6)).map((p) => (
            <div key={p.name} className="card card-pad-lg stack">
              <span className="row" style={{ gap: 10 }}>
                <Avatar name={p.name} color={colorOf(p.name)} size={32} />
                <strong style={{ fontFamily: "var(--font-heading)", fontSize: 16 }}>{canSeePeople(member) ? <Link to={personPath(p.name, window.location.search)} className="person-link">{p.name}</Link> : p.name}</strong>
                <span className="small muted">{p.running} berjalan · {p.held} tertahan</span>
              </span>
              <div className="ap-stats">
                <div><span className="small">{W.Done}</span><strong>{p.cur.launched}</strong><Delta cur={p.cur.launched} prev={p.prev.launched} prevLabel={pl} /></div>
                <div><span className="small">Hari per kolom</span><strong>{p.cur.perStage ?? "–"}</strong><Delta cur={p.cur.perStage} prev={p.prev.perStage} lowerIsBetter prevLabel={pl} /></div>
                <div><span className="small">Tepat target</span><strong>{p.cur.onTargetPct === null ? "–" : `${p.cur.onTargetPct}%`}</strong><Delta cur={p.cur.onTargetPct} prev={p.prev.onTargetPct} unit=" poin" prevLabel={pl} /></div>
                <div><span className="small">Subtask selesai</span><strong>{p.cur.updates}</strong><Delta cur={p.cur.updates} prev={p.prev.updates} prevLabel={pl} /><span className="small muted">{p.cur.subsOnTimePct === null ? "" : `${p.cur.subsOnTimePct}% tepat deadline`}</span></div>
              </div>
            </div>
          ))}
        </div>
        {data.pics.length > 6 && <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAllPics(!allPics)}>{allPics ? "Tampilkan 6 saja" : `Tampilkan ${data.pics.length - 6} PIC lainnya`}</button>}
      </section>

    </>
  );
}
