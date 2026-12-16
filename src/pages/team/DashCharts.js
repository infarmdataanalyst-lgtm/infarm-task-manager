// Grafik Dashboard bertingkat (14 Des 2026, mockup Page 18): aliran masuk vs selesai, meter, posisi (gelembung), aliran kerja bertumpuk,
// dumbbell (periode lalu → sekarang), ritme harian (heatmap), lollipop, dan sebaran (beeswarm). SVG sendiri tanpa pustaka;
// semua grafik punya tooltip (hover/fokus) dan angka tertulis, warna tidak menjadi satu-satunya pembeda.

import React, { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../../components/ui";

const G = "#00843b";
const SOIL = "#6b4e3d";
const AMB = "#d97706";
const GREY = "#a1a1aa";
const RED = "#b91c1c";
const INK = "#18181b";
const MUTED = "#71717a";
const GRID = "#eef0ec";
export const FLOW_COLORS = { belum: GREY, berjalan: SOIL, tertahan: AMB, selesai: G };
const fmt1 = (x) => (x === null || x === undefined ? "–" : String(Math.round(x * 10) / 10).replace(".", ","));

// Lebar wadah (grafik menyesuaikan lebar kartu).
function useWidth(initial = 300) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const set = () => setW(Math.max(120, Math.floor(el.getBoundingClientRect().width)));
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function Tip({ x, y, children }) {
  return <div className="chart-tip dc-tip" style={{ left: x, top: y }} role="tooltip">{children}</div>;
}

// Aliran masuk (garis putus-putus soil) vs selesai (area hijau) per minggu.
export function FlowChart({ inn, out, labels, height = 86, axis = true }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState(null);
  const n = out.length;
  const mx = Math.max(1, ...inn, ...out);
  const base = height - (axis ? 16 : 4);
  const X = (i) => 5 + (i * (w - 10)) / Math.max(1, n - 1);
  const Y = (v) => base - (v * (base - 8)) / mx;
  const pts = (arr) => arr.map((v, i) => `${X(i)},${Y(v)}`).join(" ");
  const area = `M${X(0)},${base} ${out.map((v, i) => `L${X(i)},${Y(v)}`).join(" ")} L${X(n - 1)},${base} Z`;
  return (
    <div ref={ref} className="dc-wrap" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label={`Masuk per minggu: ${inn.join(", ")}. Selesai per minggu: ${out.join(", ")}.`}>
        <line x1="0" x2={w} y1={base} y2={base} stroke="#e4e4e7" />
        <path d={area} fill={G} fillOpacity="0.14" />
        <polyline points={pts(out)} fill="none" stroke={G} strokeWidth="2" />
        <polyline points={pts(inn)} fill="none" stroke={SOIL} strokeWidth="2" strokeDasharray="4 3" />
        {hover !== null && <line x1={X(hover)} x2={X(hover)} y1="2" y2={base} stroke={MUTED} strokeDasharray="2 2" />}
        <circle cx={X(n - 1)} cy={Y(out[n - 1])} r="4" fill={G} stroke="#fff" strokeWidth="2" />
        <circle cx={X(n - 1)} cy={Y(inn[n - 1])} r="4" fill={SOIL} stroke="#fff" strokeWidth="2" />
        {axis && <text x="0" y={height - 2} fontSize="10" fill={MUTED}>{labels?.[0] || "8 minggu lalu"}</text>}
        {axis && <text x={w} y={height - 2} fontSize="10" fill={MUTED} textAnchor="end">{labels?.[n - 1] || "minggu ini"}</text>}
        {out.map((_, i) => (
          <rect key={i} x={X(i) - (w / n) / 2} y="0" width={w / n} height={base} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null && (
        <Tip x={Math.min(Math.max(X(hover), 70), w - 70)} y={0}>
          <strong>{labels?.[hover] || `Minggu ke-${hover + 1}`}</strong>
          <span>Masuk {inn[hover]} · Selesai {out[hover]}</span>
        </Tip>
      )}
    </div>
  );
}
export function FlowLegend({ short = false }) {
  return (
    <span className={`dc-legend small muted ${short ? "dc-legend-short" : ""}`}>
      <span><svg width="22" height="8" aria-hidden="true"><line x1="0" x2="22" y1="4" y2="4" stroke={SOIL} strokeWidth="2" strokeDasharray="4 3" /></svg> {short ? "Masuk" : "Masuk per minggu"}</span>
      <span><svg width="22" height="10" aria-hidden="true"><rect width="22" height="10" fill={G} fillOpacity="0.14" /><line x1="0" x2="22" y1="2" y2="2" stroke={G} strokeWidth="2" /></svg> {short ? "Selesai" : "Selesai per minggu"}</span>
    </span>
  );
}
// Kalimat kesimpulan aliran 4 minggu terakhir, dengan angka (5.3, 16 Des 2026): "stabil" hanya bila masuk = selesai.
export function flowVerdict(inn, out) {
  const a = inn.slice(-4).reduce((x, y) => x + y, 0);
  const b = out.slice(-4).reduce((x, y) => x + y, 0);
  const gap = a - b;
  const head = `4 minggu terakhir: ${a} masuk, ${b} selesai.`;
  if (gap > 0) return { tone: gap > 2 ? "bad" : "muted", text: `${head} Antrean bertambah ${gap}.` };
  if (gap < 0) return { tone: gap < -2 ? "good" : "muted", text: `${head} Antrean berkurang ${-gap}.` };
  return { tone: "muted", text: `${head} Antrean stabil.` };
}

// Meter persen (hijau ≥ 80%, oranye di bawahnya).
export function Meter({ pct, width = 110 }) {
  if (pct === null || pct === undefined) return <span className="small muted">belum ada data</span>;
  return (
    <span className="dc-meter" role="img" aria-label={`${pct}%`}>
      <span className="dc-meter-track" style={{ width }}><span style={{ width: `${pct}%`, background: pct >= 80 ? G : AMB }} /></span>
      <strong className="small">{pct}%</strong>
    </span>
  );
}

// Posisi (gelembung): sumbu tegak = tepat waktu, sumbu datar = rata-rata hari kerja per pekerjaan, besar = pekerjaan aktif. Merah = ada terlambat.
export function Bubble({ items, height = 320, xLabel = "Rata-rata waktu per pekerjaan (hari kerja)" }) {
  const [ref, w] = useWidth(600);
  const [hover, setHover] = useState(null);
  const pts = items.filter((d) => d.pct !== null && d.avgDays !== null);
  const L = 50, B = 40, T = 14, R = 20;
  const x1 = Math.max(2, Math.ceil(Math.max(0, ...pts.map((d) => d.avgDays)) + 0.5));
  const y0 = Math.min(50, Math.floor(Math.min(100, ...pts.map((d) => d.pct)) / 10) * 10);
  const X = (v) => L + (v / x1) * (w - L - R);
  const Y = (v) => T + ((105 - v) / (105 - y0)) * (height - T - B);
  const maxA = Math.max(1, ...pts.map((d) => d.active));
  const rad = (a) => 7 + Math.sqrt(a / maxA) * 22;
  const ticks = [];
  for (let v = y0; v <= 100; v += 10) ticks.push(v);
  return (
    <div ref={ref} className="dc-wrap">
      {!pts.length ? <p className="muted small" style={{ margin: 0 }}>Belum ada pekerjaan selesai ber-deadline pada periode ini.</p> : (
        <svg width={w} height={height} role="img" aria-label={pts.map((d) => `${d.name}: tepat waktu ${d.pct}%, ${fmt1(d.avgDays)} hari, ${d.active} aktif`).join("; ")}>
          <rect x={X(0)} y={Y(100)} width={X(Math.min(2, x1)) - X(0)} height={Y(80) - Y(100)} fill={G} fillOpacity="0.06" />
          <text x={X(0) + 8} y={Y(80) - 8} fontSize="11" fill={G} fontWeight="600">Cepat dan tepat waktu</text>
          {ticks.map((v) => (
            <g key={v}><line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} stroke={GRID} /><text x={L - 8} y={Y(v) + 4} fontSize="10" fill={MUTED} textAnchor="end">{v}%</text></g>
          ))}
          {Array.from({ length: x1 + 1 }, (_, v) => v).filter((v) => v % Math.max(1, Math.ceil(x1 / 8)) === 0).map((v) => <text key={v} x={X(v)} y={height - B + 16} fontSize="10" fill={MUTED} textAnchor="middle">{v}</text>)}
          <text x={(L + w - R) / 2} y={height - 4} fontSize="11" fill={MUTED} textAnchor="middle">{xLabel}</text>
          <text x="12" y={(T + height - B) / 2} fontSize="11" fill={MUTED} textAnchor="middle" transform={`rotate(-90 12 ${(T + height - B) / 2})`}>Tepat waktu</text>
          {[...pts].sort((a, b) => b.active - a.active).map((d) => {
            const r = rad(d.active);
            const c = d.late ? RED : G;
            const left = X(d.avgDays) > w * 0.7;
            return (
              <g key={d.key} tabIndex={0} onMouseEnter={() => setHover(d)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(d)} onBlur={() => setHover(null)} style={{ cursor: d.to ? "pointer" : undefined }}>
                <circle cx={X(d.avgDays)} cy={Y(d.pct)} r={r} fill={c} fillOpacity="0.2" stroke={c} strokeWidth="2" />
                <text x={left ? X(d.avgDays) - r - 4 : X(d.avgDays) + r + 4} y={Y(d.pct) + 4} fontSize="11.5" fill={INK} fontWeight="600" textAnchor={left ? "end" : "start"}>{d.name}</text>
              </g>
            );
          })}
        </svg>
      )}
      {hover && (
        <Tip x={Math.min(Math.max(X(hover.avgDays), 110), w - 110)} y={Math.max(0, Y(hover.pct) - rad(hover.active) - 8)}>
          <strong>{hover.name}</strong>
          <span>Tepat waktu {hover.pct}% ({hover.onTime} dari {hover.withDeadline})</span>
          <span>Rata-rata {fmt1(hover.avgDays)} hari kerja per pekerjaan</span>
          <span>{hover.active} aktif · {hover.late} terlambat · {hover.done} selesai</span>
        </Tip>
      )}
    </div>
  );
}

// Aliran kerja bertumpuk per status (8 minggu).
export function CumulativeFlow({ data, labels, height = 210 }) {
  const [ref, w] = useWidth(600);
  const [hover, setHover] = useState(null);
  const order = [["selesai", "Selesai"], ["tertahan", "Tertahan"], ["berjalan", "Berjalan"], ["belum", "Belum mulai"]];
  const n = data.length;
  const tot = data.map((d) => order.reduce((k, [g]) => k + d[g], 0));
  const mx = Math.max(1, ...tot);
  const step = mx > 40 ? 20 : mx > 16 ? 10 : mx > 8 ? 5 : mx > 4 ? 2 : 1;
  const L = 36, base = height - 22;
  const X = (i) => L + (i * (w - L - 10)) / Math.max(1, n - 1);
  const Y = (v) => base - (v * (base - 10)) / mx;
  let lower = data.map(() => 0);
  const layers = order.map(([g, label]) => {
    const upper = data.map((d, i) => lower[i] + d[g]);
    const path = `M${upper.map((v, i) => `${X(i)},${Y(v)}`).join(" L")} L${[...lower].map((v, i) => [i, v]).reverse().map(([i, v]) => `${X(i)},${Y(v)}`).join(" L")} Z`;
    const mid = (upper[n - 1] + lower[n - 1]) / 2;
    const thick = Y(lower[n - 1]) - Y(upper[n - 1]);
    lower = upper;
    return { g, label, path, mid, thick };
  });
  const ticks = [];
  for (let v = 0; v <= mx; v += step) ticks.push(v);
  return (
    <div ref={ref} className="dc-wrap" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label={`Aliran kerja 8 minggu. Minggu ini: ${order.map(([g, l]) => `${l} ${data[n - 1][g]}`).join(", ")}.`}>
        {ticks.map((v) => <g key={v}><line x1={L} x2={w - 10} y1={Y(v)} y2={Y(v)} stroke={GRID} /><text x={L - 6} y={Y(v) + 4} fontSize="10" fill={MUTED} textAnchor="end">{v}</text></g>)}
        {layers.map((l) => <path key={l.g} d={l.path} fill={FLOW_COLORS[l.g]} fillOpacity="0.85" stroke="#fff" strokeWidth="1.5" />)}
        {layers.filter((l) => l.thick >= 14).map((l) => <text key={l.g} x={X(n - 1) - 8} y={Y(l.mid) + 4} fontSize="11" fontWeight="600" textAnchor="end" fill={l.g === "belum" ? INK : "#fff"}>{l.label}</text>)}
        {labels.map((t, i) => (i % 2 === (n - 1) % 2 ? <text key={i} x={X(i)} y={height - 6} fontSize="10" fill={MUTED} textAnchor="middle">{t}</text> : null))}
        {hover !== null && <line x1={X(hover)} x2={X(hover)} y1="4" y2={base} stroke={INK} strokeDasharray="2 2" />}
        {data.map((_, i) => <rect key={i} x={X(i) - (w - L) / n / 2} y="0" width={(w - L) / n} height={base} fill="transparent" onMouseEnter={() => setHover(i)} />)}
      </svg>
      {hover !== null && (
        <Tip x={Math.min(Math.max(X(hover), 90), w - 90)} y={0}>
          <strong>{labels[hover]}</strong>
          {order.map(([g, l]) => <span key={g}><i className="dc-dot" style={{ background: FLOW_COLORS[g] }} /> {l}: {data[hover][g]}</span>)}
        </Tip>
      )}
    </div>
  );
}
export function FlowStatusLegend() {
  return (
    <span className="dc-legend small muted">
      {[["belum", "Belum mulai"], ["berjalan", "Berjalan"], ["tertahan", "Tertahan / Delay"], ["selesai", "Selesai (8 minggu)"]].map(([g, l]) => <span key={g}><i className="dc-dot" style={{ background: FLOW_COLORS[g] }} /> {l}</span>)}
    </span>
  );
}

// Dumbbell: titik kosong = periode lalu, titik penuh = periode ini; hijau membaik, merah memburuk.
export function Dumbbell({ rows, max, unit = "", prevLabel = "periode sebelumnya", higherIsBetter = true }) {
  const [ref, w] = useWidth(240);
  const top = max ?? Math.max(1, ...rows.flatMap((r) => [r.now ?? 0, r.prev ?? 0]));
  const X = (v) => 7 + ((v ?? 0) / top) * (w - 14);
  return (
    <div className="dc-rows">
      {rows.map((r, idx) => {
        const better = r.now === null || r.prev === null ? null : higherIsBetter ? r.now >= r.prev : r.now <= r.prev;
        const c = better === null ? MUTED : better ? G : RED;
        return (
          <div key={r.key} className="dc-row">
            <span className="dc-name">{r.label}</span>
            <span ref={idx === 0 ? ref : undefined} className="dc-plot">
              <svg width={w} height="18" role="img" aria-label={`${r.name || r.key}: ${r.now ?? "–"}${unit}, ${prevLabel} ${r.prev ?? "–"}${unit}`}>
                <line x1="0" x2={w} y1="9" y2="9" stroke={GRID} strokeWidth="2" />
                {r.now !== null && r.prev !== null && <line x1={X(Math.min(r.now, r.prev))} x2={X(Math.max(r.now, r.prev))} y1="9" y2="9" stroke={c} strokeWidth="3" />}
                {r.prev !== null && <circle cx={X(r.prev)} cy="9" r="5" fill="#fff" stroke={GREY} strokeWidth="2" />}
                {r.now !== null && <circle cx={X(r.now)} cy="9" r="6" fill={c} />}
              </svg>
            </span>
            <span className="dc-val small"><strong>{r.now ?? "–"}{r.now !== null ? unit : ""}</strong> <span className="muted">({prevLabel}: {r.prev ?? "–"}{r.prev !== null ? unit : ""})</span></span>
          </div>
        );
      })}
    </div>
  );
}

// Lollipop: satu batang tipis + titik per orang/tim, urut dari terbesar.
export function Lollipop({ rows, unit = "", note }) {
  const [ref, w] = useWidth(240);
  const top = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="dc-rows">
      {rows.map((r, idx) => {
        const x = 7 + (r.value / top) * (w - 14);
        return (
          <div key={r.key} className="dc-row">
            <span className="dc-name">{r.label}</span>
            <span ref={idx === 0 ? ref : undefined} className="dc-plot">
              <svg width={w} height="18" role="img" aria-label={`${r.key}: ${r.value}${unit}`}>
                <line x1="0" x2={w} y1="9" y2="9" stroke={GRID} strokeWidth="2" />
                <line x1="0" x2={x} y1="9" y2="9" stroke={G} strokeWidth="2" />
                <circle cx={x} cy="9" r="6" fill={G} />
              </svg>
            </span>
            <span className="dc-val small"><strong>{r.value}{unit}</strong> {note && <span className="muted">{note(r)}</span>}</span>
          </div>
        );
      })}
    </div>
  );
}

// Pekerjaan selesai per hari (15 Des 2026, dulu "Ritme harian"): satu baris per tim/orang, satu kotak per hari, 4 minggu (Senin sampai Minggu).
// Tanggal Senin tertulis di atas tiap minggu; hari yang belum lewat bergaris putus-putus; keterangan kotak yang disorot tampil di bawah grafik.
const heatShade = (v, max) => (v ? `rgba(0, 132, 59, ${0.2 + (0.8 * v) / max})` : "#eef1ea");
// Pekerjaan selesai per hari (15 Des 2026, masukan pemilik proyek): tabel selebar kartu seperti kalender.
// Baris judul 1 = rentang minggu (Senin–Minggu), baris 2 = hari + tanggal; tiap sel berisi angkanya dengan warna hijau
// makin gelap makin banyak; hari yang belum lewat bergaris putus-putus tanpa angka; kolom Total di kanan.
export function Heatmap({ rows, days, what = "pekerjaan" }) {
  // HP: tabel digeser; mulai dari minggu terakhir (paling relevan).
  const scrollRef = useRef(null);
  useLayoutEffect(() => { const el = scrollRef.current; if (el) el.scrollLeft = el.scrollWidth; }, [days.length]);
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  const today = new Date();
  const todayKey = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const future = (d) => d.getTime() > todayKey;
  const isToday = (d) => d.getTime() === todayKey;
  const fmtLong = (d) => d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });
  const dayInitial = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const weekLabel = (w) => {
    const a = w[0], z = w[w.length - 1];
    const m = (d) => d.toLocaleDateString("id-ID", { month: "short" });
    return a.getMonth() === z.getMonth() ? `${a.getDate()}–${z.getDate()} ${m(z)}` : `${a.getDate()} ${m(a)} – ${z.getDate()} ${m(z)}`;
  };
  const legend = [...new Set([1, Math.ceil(max / 3), Math.ceil((2 * max) / 3), max])].filter((v) => v > 0);
  return (
    <div className="dc-heat">
      <div className="table-scroll" ref={scrollRef}>
        <table className="dc-heatt">
          <caption className="sr-only">{what} selesai per hari</caption>
          <colgroup><col className="dc-heatt-namecol" />{days.map((_, i) => <col key={i} />)}<col className="dc-heatt-totcol" /></colgroup>
          <thead>
            <tr>
              <th scope="col" rowSpan={2} className="dc-heatt-name" />
              {weeks.map((w, i) => <th key={i} scope="colgroup" colSpan={w.length} className="dc-heatt-week">{weekLabel(w)}</th>)}
              <th scope="col" rowSpan={2} className="dc-heatt-tot">Total</th>
            </tr>
            <tr>
              {days.map((d, i) => (
                <th key={i} scope="col" className={`dc-heatt-day ${i % 7 === 0 ? "wk" : ""} ${isToday(d) ? "today" : ""} ${d.getDay() === 0 || d.getDay() === 6 ? "we" : ""}`} title={fmtLong(d)}>
                  <span>{dayInitial[d.getDay()]}</span>{d.getDate()}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const name = typeof r.label === "string" ? r.label : r.key;
              return (
                <tr key={r.key}>
                  <th scope="row" className="dc-heatt-name" title={name}>{r.label}</th>
                  {r.values.map((v, i) => {
                    const fut = future(days[i]);
                    const label = `${name}, ${fmtLong(days[i])}: ${fut ? "belum lewat" : `${v} ${what} selesai`}`;
                    const shade = heatShade(v, max);
                    return (
                      <td key={i} className={`${i % 7 === 0 ? "wk" : ""} ${fut ? "future" : ""}`} title={label}>
                        <span className="dc-heatt-cell" style={fut ? undefined : { background: shade, color: v / max > 0.55 ? "#fff" : "#14532d" }} aria-label={label}>
                          {fut ? "" : v || ""}
                        </span>
                      </td>
                    );
                  })}
                  <td className="dc-heatt-tot"><strong>{r.values.reduce((x, y) => x + y, 0)}</strong></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="dc-heat-foot">
        <span className="dc-heat-legend small muted" aria-hidden="true">
          <span className="dc-cell" style={{ background: heatShade(0, max) }} /> 0
          {legend.map((v) => <React.Fragment key={v}><span className="dc-cell" style={{ background: heatShade(v, max) }} /> {v}</React.Fragment>)}
          <span className="dc-cell future" /> belum lewat
        </span>
        <span className="small muted">Kotak kosong = tidak ada yang selesai hari itu.</span>
      </div>
    </div>
  );
}

// Sebaran (beeswarm): tiap titik = satu orang; garis putus-putus = median; merah = lebih dari 1,5 kali median.
export function Beeswarm({ points, median, height = 120, unit = "hari" }) {
  const [ref, w] = useWidth(600);
  const [hover, setHover] = useState(null);
  const pts = points.filter((p) => p.value !== null);
  const top = Math.max(2, Math.ceil(Math.max(0, ...pts.map((p) => p.value)) + 0.5));
  const X = (v) => 16 + (v / top) * (w - 32);
  const base = height - 26;
  const used = {};
  const placed = [...pts].sort((a, b) => a.value - b.value).map((p) => {
    const k = Math.round(X(p.value) / 14);
    const lvl = used[k] || 0;
    used[k] = lvl + 1;
    return { ...p, cx: X(p.value), cy: base - 12 - lvl * 15, far: median && p.value > 1.5 * median };
  });
  return (
    <div ref={ref} className="dc-wrap">
      {!pts.length ? <p className="muted small" style={{ margin: 0 }}>Belum ada pekerjaan selesai pada periode ini.</p> : (
        <svg width={w} height={height} role="img" aria-label={pts.map((p) => `${p.name} ${fmt1(p.value)} ${unit}`).join(", ")}>
          <line x1="16" x2={w - 16} y1={base} y2={base} stroke="#e4e4e7" />
          {Array.from({ length: top + 1 }, (_, v) => <text key={v} x={X(v)} y={height - 8} fontSize="10" fill={MUTED} textAnchor="middle">{v} {unit}</text>)}
          {median !== null && <><line x1={X(median)} x2={X(median)} y1="8" y2={base} stroke={INK} strokeDasharray="3 3" /><text x={X(median) + 4} y="16" fontSize="10.5" fill={INK}>nilai tengah {fmt1(median)} {unit}</text></>}
          {placed.map((p) => (
            <g key={p.name} tabIndex={0} onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p)} onBlur={() => setHover(null)}>
              <circle cx={p.cx} cy={p.cy} r="6.5" fill={p.far ? RED : G} fillOpacity="0.9" stroke="#fff" strokeWidth="2" />
            </g>
          ))}
        </svg>
      )}
      {hover && (
        <Tip x={Math.min(Math.max(hover.cx, 90), w - 90)} y={Math.max(0, hover.cy - 12)}>
          <strong>{hover.name}</strong>
          <span>{fmt1(hover.value)} {unit} kerja per pekerjaan (median)</span>
          {hover.far && <span>Jauh lebih lama dari biasanya di tim ini</span>}
        </Tip>
      )}
    </div>
  );
}

// Label nama + avatar untuk baris grafik per orang.
export function PersonLabel({ name, to }) {
  return (
    <span className="row" style={{ gap: 6, flexWrap: "nowrap", minWidth: 0 }}>
      <Avatar name={name} size={20} />
      {to ? <Link to={to} className="person-link" style={{ fontWeight: 600 }}>{name}</Link> : <strong>{name}</strong>}
    </span>
  );
}
