// /tim/analitik-prodev — Analitik Tim Prodev (Prodev, BOD, admin). 8 Des 2026.
// Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (artboard "Analitik per tim").
// Semua angka diturunkan dari prodev_projects + perjalanan produk (prodev_updates); tidak ada tabel tambahan.
// Periode sama dengan analitik Desain: Minggu ini / Bulan ini (+ Tahun ini), dibanding periode penuh tepat sebelumnya.

import React, { useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Avatar, useNow } from "../../components/ui";
import { comparePeriods, rangeLabel } from "../../lib/periods";
import { parseDay } from "../../lib/dates";
import { useProdev } from "../../data/useProdev";
import { conditionInfo, stageSegments } from "../../data/prodevModel";

const DAY = 86400000;
const PERIOD_OPTS = [
  { key: "this_week", label: "Minggu ini" },
  { key: "this_month", label: "Bulan ini" },
  { key: "this_year", label: "Tahun ini" },
];

function periodsFor(key, now) {
  if (key !== "this_year") return comparePeriods(key, now);
  const y = now.getFullYear();
  return { current: { from: new Date(y, 0, 1), to: new Date(y + 1, 0, 1) }, previous: { from: new Date(y - 1, 0, 1), to: new Date(y, 0, 1) }, prevLabel: "tahun lalu" };
}

const inR = (iso, r) => !!iso && new Date(iso) >= r.from && new Date(iso) < r.to;
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const daysOf = (a, b) => Math.max(0, (new Date(b) - new Date(a)) / DAY);
const round = (x) => (x === null ? null : Math.round(x));

// Ukuran satu periode untuk sekumpulan produk.
function measure(projects, r, authorName) {
  const launched = projects
    .filter((p) => p.condition === "selesai")
    .map((p) => ({ p, at: conditionInfo(p).since }))
    .filter((x) => inR(x.at, r));
  const withTarget = launched.filter((x) => x.p.targetDate);
  const onTarget = withTarget.filter((x) => new Date(x.at) <= new Date(parseDay(x.p.targetDate).getTime() + DAY - 1));
  const segs = projects.flatMap((p) => stageSegments(p).filter((s) => s.end && inR(s.end, r)));
  const byStage = {};
  segs.forEach((s) => { (byStage[s.stage] = byStage[s.stage] || []).push(daysOf(s.start, s.end)); });
  return {
    launched: launched.length,
    launchedNames: launched.map((x) => x.p.name),
    leadTime: round(avg(launched.map((x) => daysOf(x.p.createdAt, x.at)))),
    onTargetPct: withTarget.length ? Math.round((onTarget.length / withTarget.length) * 100) : null,
    onTargetText: `${onTarget.length} dari ${withTarget.length} produk bertarget`,
    created: projects.filter((p) => inR(p.createdAt, r)).length,
    stageDays: Object.fromEntries(Object.entries(byStage).map(([k, v]) => [k, avg(v)])),
    perStage: round(avg(segs.map((s) => daysOf(s.start, s.end)))),
    updates: authorName ? projects.flatMap((p) => p.updates).filter((u) => u.kind === "update" && u.authorName === authorName && inR(u.createdAt, r)).length : null,
  };
}

// Selisih vs periode sebelumnya. lowerIsBetter: angka turun = membaik (hari).
function Delta({ cur, prev, unit = "", lowerIsBetter = false, prevLabel }) {
  if (cur === null || prev === null || cur === undefined || prev === undefined) return <span className="ap-delta flat">belum bisa dibandingkan</span>;
  const d = cur - prev;
  if (d === 0) return <span className="ap-delta flat">sama dengan {prevLabel}</span>;
  const better = lowerIsBetter ? d < 0 : d > 0;
  return <span className={`ap-delta ${better ? "good" : "bad"}`}>{d > 0 ? "+" : "−"}{Math.abs(d)}{unit} dari {prevLabel}</span>;
}

export default function ProdevAnalyticsPage() {
  const { colorOf } = useOutletContext();
  const { projects, loading } = useProdev();
  const now = useNow(60000);
  const [periodKey, setPeriodKey] = useState("this_month");
  const cmp = useMemo(() => periodsFor(periodKey, now), [periodKey, now]);

  const data = useMemo(() => {
    const cur = measure(projects, cmp.current);
    const prev = measure(projects, cmp.previous);
    const held = projects.filter((p) => p.condition === "tertahan");
    const heldDays = round(avg(held.map((p) => daysOf(conditionInfo(p).since, now))));
    const stages = Object.keys(cur.stageDays).map((k) => ({ name: k, days: cur.stageDays[k], prev: prev.stageDays[k] ?? null })).sort((a, b) => b.days - a.days);
    const worst = stages.length > 1 && Math.round(stages[0].days) > Math.round(stages[1].days) ? stages[0].name : null;
    const months = [5, 4, 3, 2, 1, 0].map((back) => {
      const from = new Date(now.getFullYear(), now.getMonth() - back, 1);
      const r = { from, to: new Date(from.getFullYear(), from.getMonth() + 1, 1) };
      const at = (c) => projects.filter((p) => p.condition === c && inR(conditionInfo(p).since, r)).length;
      return { label: from.toLocaleDateString("id-ID", { month: "short" }), launched: at("selesai"), stopped: at("batal") + at("gagal") };
    });
    const pics = [...new Set(projects.map((p) => p.pic).filter(Boolean))].sort().map((name) => {
      const mine = projects.filter((p) => p.pic === name);
      return {
        name,
        running: mine.filter((p) => p.condition === "berjalan").length,
        held: mine.filter((p) => p.condition === "tertahan").length,
        cur: measure(mine, cmp.current, name),
        prev: measure(mine, cmp.previous, name),
      };
    });
    const cats = [...new Set(projects.map((p) => p.category))].sort().map((c) => {
      const mine = projects.filter((p) => p.category === c);
      const launched = mine.filter((p) => p.condition === "selesai");
      return {
        name: c,
        running: mine.filter((p) => p.condition === "berjalan").length,
        held: mine.filter((p) => p.condition === "tertahan").length,
        launched: launched.length,
        lead: round(avg(launched.map((p) => daysOf(p.createdAt, conditionInfo(p).since)))),
      };
    });
    return { cur, prev, held: held.length, heldDays, stages, worst, months, pics, cats };
  }, [projects, cmp, now]);

  const { cur, prev } = data;
  const maxStage = Math.max(1, ...data.stages.map((s) => s.days));
  const maxMonth = Math.max(1, ...data.months.map((m) => m.launched));
  const pl = cmp.prevLabel;

  return (
    <>
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <span className="eyebrow">Analitik</span>
          <h1 className="h-page" style={{ margin: 0 }}>Analitik Tim Prodev</h1>
          <p className="small muted" style={{ margin: 0 }}>{rangeLabel(cmp.current)} dibanding {pl} ({rangeLabel(cmp.previous)}). Hijau = membaik, merah = memburuk.</p>
        </div>
        <div className="segmented" role="group" aria-label="Periode">
          {PERIOD_OPTS.map((o) => <button key={o.key} type="button" aria-pressed={periodKey === o.key} onClick={() => setPeriodKey(o.key)}>{o.label}</button>)}
        </div>
      </div>
      {loading && <p className="muted">Memuat…</p>}

      <section className="ap-kpis" aria-label="Ringkasan">
        <div className="card ap-kpi">
          <span className="small">Produk launching</span><strong>{cur.launched}</strong>
          <Delta cur={cur.launched} prev={prev.launched} prevLabel={pl} />
          <span className="small muted">{cur.launchedNames.slice(0, 2).join(", ") || "belum ada"}{cur.launchedNames.length > 2 ? ", …" : ""}</span>
        </div>
        <div className="card ap-kpi">
          <span className="small">Lama pengembangan</span><strong>{cur.leadTime === null ? "–" : `${cur.leadTime} hari`}</strong>
          <Delta cur={cur.leadTime} prev={prev.leadTime} unit=" hari" lowerIsBetter prevLabel={pl} />
          <span className="small muted">rata-rata dari dibuat sampai launching</span>
        </div>
        <div className="card ap-kpi">
          <span className="small">Tepat target</span><strong>{cur.onTargetPct === null ? "–" : `${cur.onTargetPct}%`}</strong>
          <Delta cur={cur.onTargetPct} prev={prev.onTargetPct} unit=" poin" prevLabel={pl} />
          <span className="small muted">{cur.onTargetText}</span>
        </div>
        <div className="card ap-kpi">
          <span className="small">Tertahan sekarang</span><strong style={{ color: data.held ? "#c2410c" : undefined }}>{data.held}</strong>
          <span className="ap-delta flat">{data.heldDays === null ? "tidak ada yang tertahan" : `rata-rata ${data.heldDays} hari tertahan`}</span>
          <Link to="/tim/pengembangan" className="small">Lihat di Kanban Prodev</Link>
        </div>
        <div className="card ap-kpi">
          <span className="small">Produk baru masuk</span><strong>{cur.created}</strong>
          <Delta cur={cur.created} prev={prev.created} prevLabel={pl} />
          <span className="small muted">dibuat di periode ini</span>
        </div>
      </section>

      <div className="db-grid">
        <section className="card card-pad-lg stack" aria-labelledby="ap-stage">
          <h2 id="ap-stage" className="h-section">Rata-rata hari di tiap tahap</h2>
          <p className="small muted" style={{ margin: 0 }}>Dari tahap yang diselesaikan di periode ini. Oranye = paling lama (hambatan utama).</p>
          {data.stages.length === 0 && <p className="muted">Belum ada tahap yang selesai di periode ini.</p>}
          {data.stages.map((s) => (
            <div key={s.name} className="ap-bar">
              <span>{s.name}</span>
              <span className="track"><span className={`fill ${s.name === data.worst ? "worst" : ""}`} style={{ width: `${(s.days / maxStage) * 100}%` }} /></span>
              <span className="val"><strong>{Math.round(s.days)} hari</strong>{" "}
                {s.prev !== null && Math.round(s.days) !== Math.round(s.prev) && (
                  <span className={`ap-delta ${s.days < s.prev ? "good" : "bad"}`}>{s.days < s.prev ? "−" : "+"}{Math.abs(Math.round(s.days - s.prev))}</span>
                )}
              </span>
            </div>
          ))}
        </section>

        <section className="card card-pad-lg stack" aria-labelledby="ap-month">
          <h2 id="ap-month" className="h-section">Launching per bulan</h2>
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

      <section className="stack" aria-labelledby="ap-pic">
        <h2 id="ap-pic" className="h-section">Kinerja tiap PIC</h2>
        {data.pics.length === 0 && <p className="muted">Belum ada produk dengan PIC.</p>}
        <div className="db-grid">
          {data.pics.map((p) => (
            <div key={p.name} className="card card-pad-lg stack">
              <span className="row" style={{ gap: 10 }}>
                <Avatar name={p.name} color={colorOf(p.name)} size={32} />
                <strong style={{ fontFamily: "var(--font-heading)", fontSize: 16 }}>{p.name}</strong>
                <span className="small muted">{p.running} berjalan · {p.held} tertahan</span>
              </span>
              <div className="ap-stats">
                <div><span className="small">Launching</span><strong>{p.cur.launched}</strong><Delta cur={p.cur.launched} prev={p.prev.launched} prevLabel={pl} /></div>
                <div><span className="small">Hari per tahap</span><strong>{p.cur.perStage ?? "–"}</strong><Delta cur={p.cur.perStage} prev={p.prev.perStage} lowerIsBetter prevLabel={pl} /></div>
                <div><span className="small">Tepat target</span><strong>{p.cur.onTargetPct === null ? "–" : `${p.cur.onTargetPct}%`}</strong><Delta cur={p.cur.onTargetPct} prev={p.prev.onTargetPct} unit=" poin" prevLabel={pl} /></div>
                <div><span className="small">Update ditulis</span><strong>{p.cur.updates}</strong><Delta cur={p.cur.updates} prev={p.prev.updates} prevLabel={pl} /></div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card card-pad-lg stack" aria-labelledby="ap-cat">
        <h2 id="ap-cat" className="h-section">Per kategori (semua waktu)</h2>
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: 640 }}>
            <thead><tr><th scope="col">Kategori</th><th scope="col">Berjalan</th><th scope="col">Tertahan</th><th scope="col">Sudah launching</th><th scope="col">Rata-rata lama pengembangan</th></tr></thead>
            <tbody>
              {data.cats.map((c) => (
                <tr key={c.name}><td><strong>{c.name}</strong></td><td>{c.running}</td><td>{c.held}</td><td>{c.launched}</td><td>{c.lead === null ? "–" : `${c.lead} hari`}</td></tr>
              ))}
              {data.cats.length === 0 && <tr><td colSpan={5} className="muted">Belum ada produk.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
