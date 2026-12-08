// Timeline dan Kalender (8 Des 2026) untuk semua tim. Item: { id, title, sub, start, end, color, late, done, plan, href }.
// start kosong = hanya deadline (titik). Acuan: mockup Page 2 nomor 15–20 dan 24–26.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, dayDiff, itemSpan, parseYmd, startOfWeek, todayYmd, ymd } from "../lib/schedule";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAYS_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const fmtShort = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

const SCALES = {
  minggu: { label: "Minggu", days: 14, dw: 52, back: 0 },
  bulan: { label: "Bulan", days: 42, dw: 22, back: 7 },
  kuartal: { label: "Kuartal", days: 91, dw: 10, back: 14 },
};
const LANE = 28;
const textW = (t) => Math.round((t || "").length * 6.4) + 10;

// Susun item satu baris ke lajur supaya bar dan labelnya tidak bertumpuk.
function pack(items, x0, dw, width) {
  const lanes = [];
  return items
    .map((it) => {
      const [a, b] = itemSpan(it);
      const L = Math.max(0, dayDiff(x0, parseYmd(a)) * dw);
      const R = Math.min(width, (dayDiff(x0, parseYmd(b)) + 1) * dw);
      return { it, L, R, point: !(it.start && it.end) };
    })
    .filter((p) => p.R > 0 && p.L < width)
    .sort((p, q) => p.L - q.L)
    .map((p) => {
      const barW = Math.max(p.point ? 12 : 8, p.R - p.L);
      const inside = !p.point && barW >= textW(p.it.title);
      const end = p.L + (p.point ? 14 : barW) + (inside ? 0 : textW(p.it.title) + 6);
      let lane = lanes.findIndex((e) => e + 6 <= p.L);
      if (lane < 0) {
        lanes.push(end);
        lane = lanes.length - 1;
      } else lanes[lane] = end;
      return { ...p, barW, inside, lane };
    })
    .map((p, _i, all) => ({ ...p, lanes: Math.max(1, ...all.map((x) => x.lane + 1)) }));
}

function Bar({ p, top }) {
  const { it } = p;
  const cls = `tl-bar ${it.late ? "late" : ""} ${it.done ? "done" : ""}`;
  const title = `${it.title}${it.sub ? ` · ${it.sub}` : ""}${it.start && it.end ? ` · ${it.start} s.d. ${it.end}` : it.end ? ` · ${it.end}` : ""}`;
  const label = <span className={`tl-out ${it.late ? "late" : ""} ${it.done ? "done" : ""}`} style={{ left: p.L + (p.point ? 16 : p.barW) + 6, top: top + 4 }}>{it.title}</span>;
  if (p.point) {
    return (
      <Link to={it.href || "#"} title={title} className="tl-link">
        <span className={`tl-point ${it.late ? "late" : ""} ${it.done ? "done" : ""}`} style={{ left: p.L + 1, top: top + 7, background: it.late ? undefined : it.color }} aria-hidden="true" />
        {label}
        <span className="sr-only">{title}</span>
      </Link>
    );
  }
  return (
    <Link to={it.href || "#"} title={title} className="tl-link">
      <span className={cls} style={{ left: p.L, width: p.barW, top, background: it.late ? undefined : it.color }}>{p.inside ? it.title : ""}</span>
      {!p.inside && label}
      <span className="sr-only">{title}</span>
    </Link>
  );
}

// rows: [{ key, label, items, head }] — head = baris judul kelompok (tanpa item).
export function Timeline({ rows, labelTitle = "", unscheduled = [], defaultScale = "bulan", emptyText = "Belum ada pekerjaan berjadwal." }) {
  const [scale, setScale] = useState(defaultScale);
  const [shift, setShift] = useState(0);
  // Lebar hari menyesuaikan lebar kartu (minimal sesuai skala) supaya timeline mengisi ruang.
  const boxRef = useRef(null);
  const [boxW, setBoxW] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const base = SCALES[scale];
  const cfg = { ...base, dw: Math.max(base.dw, Math.floor((boxW - 242) / base.days) || base.dw) };
  const x0 = addDays(startOfWeek(new Date()), -cfg.back + shift);
  const width = cfg.days * cfg.dw;
  const days = Array.from({ length: cfg.days }, (_, i) => addDays(x0, i));
  const today = todayYmd();
  const todayX = dayDiff(x0, parseYmd(today)) * cfg.dw;
  const step = scale === "minggu" ? 7 : scale === "bulan" ? 14 : 28;
  const last = days[days.length - 1];
  const rangeLabel = `${fmtShort(x0)} – ${fmtShort(last)} ${last.getFullYear()}`;

  const months = [];
  days.forEach((d, i) => {
    // Label bulan pertama hanya bila cukup ruang sebelum awal bulan berikutnya.
    const roomy = i > 0 || (new Date(d.getFullYear(), d.getMonth() + 1, 1) - d) / 86400000 * cfg.dw > 130;
    if ((i === 0 && roomy) || d.getDate() === 1) months.push({ i, label: `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}` });
  });

  const rendered = rows.map((r) => {
    if (r.head) return { r, h: 34 };
    const plan = r.items.filter((it) => it.plan);
    const work = r.items.filter((it) => !it.plan);
    const pPlan = pack(plan, x0, cfg.dw, width);
    const pWork = pack(work, x0, cfg.dw, width);
    const planH = pPlan.length ? 12 : 0;
    const lanes = pWork.length ? pWork[0].lanes : 0;
    return { r, pPlan, pWork, planH, h: Math.max(38, 10 + planH + lanes * LANE) };
  });
  const anyItems = rows.some((r) => !r.head && r.items.length);

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <span className="segmented" role="group" aria-label="Skala">
          {Object.entries(SCALES).map(([k, s]) => <button key={k} type="button" aria-pressed={scale === k} onClick={() => { setScale(k); setShift(0); }}>{s.label}</button>)}
        </span>
        <span className="row" style={{ gap: 4 }}>
          <button type="button" className="btn btn-neutral btn-sm" aria-label="Sebelumnya" onClick={() => setShift(shift - step)}><ChevronLeft size={16} aria-hidden="true" /></button>
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setShift(0)}>Hari ini</button>
          <button type="button" className="btn btn-neutral btn-sm" aria-label="Berikutnya" onClick={() => setShift(shift + step)}><ChevronRight size={16} aria-hidden="true" /></button>
        </span>
        <span className="small muted">{rangeLabel}</span>
      </div>
      <div className={unscheduled.length ? "tl-layout" : ""}>
        <div className="card tl-card" ref={boxRef}>
          <div className="tl-scroll">
            <div className="tl-grid" style={{ width: 240 + width }}>
              <div className="tl-row tl-header">
                <div className="tl-label tl-label-head">{labelTitle}</div>
                <div className="tl-area" style={{ width, height: 46 }}>
                  {months.map((m) => <span key={m.i} className="tl-month" style={{ left: m.i * cfg.dw }}>{m.label}</span>)}
                  {days.map((d, i) => ((scale === "minggu" || d.getDay() === 1) ? (
                    <span key={i} className="tl-tick" style={{ left: i * cfg.dw, width: scale === "minggu" ? cfg.dw : undefined }}>{scale === "minggu" ? `${DAYS_SHORT[(d.getDay() + 6) % 7]} ${d.getDate()}` : d.getDate()}</span>
                  ) : null))}
                </div>
              </div>
              <div className="tl-body">
                <div className="tl-overlay" style={{ left: 240, width }} aria-hidden="true">
                  {days.map((d, i) => (d.getDay() === 0 || d.getDay() === 6 ? <span key={i} className="tl-weekend" style={{ left: i * cfg.dw, width: cfg.dw }} /> : null))}
                  {todayX >= 0 && todayX < width && <span className="tl-today" style={{ left: todayX + cfg.dw / 2 }}><span>Hari ini</span></span>}
                </div>
                {rendered.map(({ r, pPlan, pWork, planH, h }) => (r.head ? (
                  <div key={r.key} className="tl-row tl-group"><div className="tl-label">{r.label}</div><div className="tl-area" style={{ width, height: h }} /></div>
                ) : (
                  <div key={r.key} className={`tl-row ${r.sub ? "tl-subrow" : ""}`}>
                    <div className="tl-label" style={{ minHeight: h }}>{r.label}</div>
                    <div className="tl-area" style={{ width, height: h }}>
                      {pPlan.map((p) => <Link key={p.it.id} to={p.it.href || "#"} title={`Rencana ${p.it.title}`} className="tl-link"><span className="tl-plan" style={{ left: p.L, width: p.barW, top: 6, background: p.it.color }}>{p.barW > textW(p.it.title) ? p.it.title : ""}</span></Link>)}
                      {pWork.map((p) => <Bar key={p.it.id} p={p} top={6 + planH + p.lane * LANE} />)}
                    </div>
                  </div>
                )))}
                {!anyItems && <p className="muted small" style={{ padding: 16, margin: 0 }}>{emptyText}</p>}
              </div>
            </div>
          </div>
        </div>
        {unscheduled.length > 0 && (
          <aside className="card card-pad-lg stack tl-side" aria-labelledby="tl-uns">
            <strong id="tl-uns" className="small">Belum dijadwalkan ({unscheduled.length})</strong>
            <span className="small muted">Tanpa tanggal. Buka untuk memberi deadline atau rencana.</span>
            {unscheduled.slice(0, 12).map((u) => (
              <Link key={u.id} to={u.href} className="tl-uns">
                <strong>{u.title}</strong><span className="muted">{u.sub}</span>
              </Link>
            ))}
            {unscheduled.length > 12 && <span className="small muted">dan {unscheduled.length - 12} lainnya</span>}
          </aside>
        )}
      </div>
      <div className="tl-legend small muted">
        <span><i className="lg-bar" /> Rentang (mulai sampai deadline)</span>
        <span><i className="lg-point" /> Hanya deadline</span>
        <span><i className="lg-plan" /> Rencana tahap</span>
        <span><i className="lg-late" /> Lewat deadline</span>
      </div>
    </div>
  );
}

// Kalender bulan / minggu. Item rentang tampil sebagai bar melintasi hari; item satu tanggal sebagai chip di harinya.
export function CalendarView({ items, sidebar = null }) {
  const [view, setView] = useState("bulan");
  const [shift, setShift] = useState(0);
  const now = new Date();
  const [selected, setSelected] = useState(todayYmd());
  const weeks = useMemo(() => {
    if (view === "minggu") return [addDays(startOfWeek(now), shift * 7)];
    const first = new Date(now.getFullYear(), now.getMonth() + shift, 1);
    const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const out = [];
    for (let w = startOfWeek(first); w <= lastDay; w = addDays(w, 7)) out.push(w);
    return out;
  }, [view, shift]); // eslint-disable-line react-hooks/exhaustive-deps
  const month = view === "bulan" ? new Date(now.getFullYear(), now.getMonth() + shift, 1) : null;
  const title = month ? `${MONTHS_LONG[month.getMonth()]} ${month.getFullYear()}` : `${fmtShort(weeks[0])} – ${fmtShort(addDays(weeks[0], 6))} ${addDays(weeks[0], 6).getFullYear()}`;
  const today = todayYmd();
  const isRange = (it) => it.start && it.end && it.start !== it.end;
  const dayItems = (d) => items.filter((it) => !isRange(it) && (it.end || it.start) === d);
  const onDay = (d) => items.filter((it) => {
    const [a, b] = itemSpan(it);
    return a && a <= d && b >= d;
  });
  const chipCap = view === "minggu" ? 12 : 3;

  return (
    <div className={sidebar !== false ? "cal-layout" : ""}>
      <div className="stack" style={{ gap: 10, minWidth: 0 }}>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <span className="row" style={{ gap: 4 }}>
            <button type="button" className="btn btn-neutral btn-sm" aria-label="Sebelumnya" onClick={() => setShift(shift - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
            <strong style={{ minWidth: 150, textAlign: "center" }}>{title}</strong>
            <button type="button" className="btn btn-neutral btn-sm" aria-label="Berikutnya" onClick={() => setShift(shift + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
            <button type="button" className="btn btn-neutral btn-sm" onClick={() => { setShift(0); setSelected(today); }}>Hari ini</button>
          </span>
          <span className="segmented" role="group" aria-label="Tampilan kalender">
            {[["bulan", "Bulan"], ["minggu", "Minggu"]].map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { setView(k); setShift(0); }}>{l}</button>)}
          </span>
        </div>
        <div className="card cal-card">
          <div className="cal-head">{DAYS_SHORT.map((d) => <span key={d}>{d}</span>)}</div>
          {weeks.map((w) => {
            const wDays = Array.from({ length: 7 }, (_, i) => ymd(addDays(w, i)));
            const spans = items.filter(isRange).filter((it) => it.start <= wDays[6] && it.end >= wDays[0])
              .map((it) => ({ it, a: Math.max(0, wDays.indexOf(it.start < wDays[0] ? wDays[0] : it.start)), b: wDays.indexOf(it.end > wDays[6] ? wDays[6] : it.end) }))
              .sort((p, q) => p.a - q.a || q.b - p.b);
            const lanes = [];
            spans.forEach((sp) => {
              let lane = lanes.findIndex((end) => end < sp.a);
              if (lane < 0) { lanes.push(sp.b); lane = lanes.length - 1; } else lanes[lane] = sp.b;
              sp.lane = lane;
            });
            const shownLanes = view === "minggu" ? lanes.length : Math.min(lanes.length, 3);
            return (
              <div key={wDays[0]} className={`cal-week ${view === "minggu" ? "tall" : ""}`}>
                <span className="cal-weekend" style={{ gridColumn: "6 / 8", gridRow: `1 / ${shownLanes + 3}` }} aria-hidden="true" />
                {wDays.map((d, i) => {
                  const date = parseYmd(d);
                  const other = month && date.getMonth() !== month.getMonth();
                  return (
                    <button key={d} type="button" className={`cal-num ${other ? "other" : ""} ${d === selected ? "sel" : ""}`} style={{ gridColumn: i + 1, gridRow: 1 }} onClick={() => setSelected(d)} aria-label={`Lihat ${date.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}`}>
                      {d === today ? <span className="cal-today">{date.getDate()}</span> : date.getDate()}
                    </button>
                  );
                })}
                {spans.filter((sp) => sp.lane < shownLanes).map((sp) => (
                  <Link key={sp.it.id} to={sp.it.href || "#"} title={`${sp.it.title} · ${sp.it.sub || ""}`} className={`cal-span ${sp.it.late ? "late" : ""} ${sp.it.done ? "done" : ""}`}
                    style={{ gridColumn: `${sp.a + 1} / ${sp.b + 2}`, gridRow: sp.lane + 2, background: sp.it.late ? undefined : sp.it.color }}>{sp.it.title}</Link>
                ))}
                {wDays.map((d, i) => {
                  const list = dayItems(d);
                  const hidden = spans.filter((sp) => sp.lane >= shownLanes && sp.a <= i && sp.b >= i).length;
                  return (
                    <div key={d} className="cal-cell" style={{ gridColumn: i + 1, gridRow: shownLanes + 2 }}>
                      {list.slice(0, chipCap).map((it) => (
                        <Link key={it.id} to={it.href || "#"} title={`${it.title} · ${it.sub || ""}`} className={`cal-chip ${it.late ? "late" : ""} ${it.done ? "done" : ""}`} style={{ borderLeftColor: it.late ? undefined : it.color }}>{it.title}</Link>
                      ))}
                      {list.length + hidden > chipCap && <button type="button" className="cal-more" onClick={() => setSelected(d)}>+{list.length - Math.min(list.length, chipCap) + hidden} lainnya</button>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <span className="small muted">Bar = pekerjaan dengan tanggal mulai. Kotak kecil = hanya deadline. Klik untuk membuka kartunya.</span>
      </div>
      {sidebar !== false && (
        <aside className="card card-pad-lg stack" style={{ alignSelf: "start" }}>
          <strong>{parseYmd(selected).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}</strong>
          {onDay(selected).length === 0 && <span className="small muted">Tidak ada pekerjaan di tanggal ini.</span>}
          {onDay(selected).map((it) => (
            <Link key={it.id} to={it.href || "#"} className="cal-agenda" style={{ borderLeftColor: it.late ? "var(--rose-600, #e11d48)" : it.color }}>
              <strong className={it.done ? "done" : ""}>{it.title}</strong>
              <span className="small muted">{it.sub}{it.start && it.end && it.start !== it.end ? ` · ${fmtShort(parseYmd(it.start))} – ${fmtShort(parseYmd(it.end))}` : " · deadline"}{it.late ? " · lewat deadline" : ""}</span>
            </Link>
          ))}
          {sidebar}
        </aside>
      )}
    </div>
  );
}
