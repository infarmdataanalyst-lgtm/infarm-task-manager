// Timeline dan Kalender (8 Des 2026) untuk semua tim. Item: { id, title, sub, start, end, color, late, done, plan, summary, href }.
// start kosong = hanya deadline (titik). Acuan: mockup Page 2 nomor 15–20 dan 24–26.
// Timeline (diubah 8 Des 2026 sore): periode kalender penuh (Minggu = Sen–Min, Bulan = satu bulan, Kuartal = tiga bulan), kontrol periode
// di kanan sebaris dengan pilihan kelompok (prop toolbar), 10 baris per halaman, baris kosong pada periode itu bisa disembunyikan,
// dan baris yang bisa dibuka (row.onToggle) diklik di mana saja pada labelnya untuk menampilkan subtask.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, ExternalLink, SlidersHorizontal } from "lucide-react";
import { DialogHead, Modal, Pager } from "./ui";
import { Select } from "./Controls";
import { ActiveFilters, FilterCheck } from "./FilterSheet";
import { addDays, dayDiff, inRange, itemSpan, parseYmd, startOfWeek, todayYmd, ymd } from "../lib/schedule";

// Tanda selesai (12 Des 2026, mockup Page 15 nomor 1): yang selesai = hijau muda + centang + teks hijau tua (.done di styles.css).
// Warna itu khusus untuk yang selesai, jadi warna tim/PIC/kelompok yang kehijauan diganti warna lain di Timeline dan Kalender
// supaya pekerjaan yang belum selesai tidak pernah tampak hijau.
// HP (≤ 720px, 14 Des 2026, mockup Page 23 nomor 2–3): Timeline dan Kalender bawaannya Minggu, kolom nama Timeline lebih sempit,
// dan Kalender Minggu tampil sebagai daftar per hari. Mengikuti perubahan lebar layar.
const NARROW_Q = "(max-width: 720px)";
export function useNarrow() {
  const get = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(NARROW_Q).matches;
  const [narrow, setNarrow] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(NARROW_Q);
    const on = () => setNarrow(mq.matches);
    if (mq.addEventListener) mq.addEventListener("change", on); else mq.addListener(on);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", on); else mq.removeListener(on); };
  }, []);
  return narrow;
}

const NOT_GREEN = ["#0e7490", "#7c3aed", "#be185d", "#b45309", "#4338ca", "#a16207"];
function hueOf(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return null;
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.12) return null; // abu-abu: aman
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
export function scheduleColor(c) {
  const h = hueOf(c);
  if (h === null || h < 75 || h > 170) return c;
  const key = parseInt(String(c).replace("#", ""), 16) || 0;
  return NOT_GREEN[key % NOT_GREEN.length];
}
const fill = (it) => (it.late || it.done || it.held ? undefined : scheduleColor(it.color));
const Done = ({ it }) => (it.done ? <Check size={12} strokeWidth={3} aria-hidden="true" className="sch-check" /> : null);
// Tertahan / Delay (7.2–7.3, 16 Des 2026): oranye bergaris miring plus kata di depan judul, supaya tidak bergantung warna saja.
const heldWord = (it) => it.heldWord || "Tertahan";
const titleOf = (it) => (it.held && !it.done ? `${heldWord(it)} · ${it.title}` : it.title);
const stCls = (it) => `${it.late ? "late" : ""} ${it.done ? "done" : ""} ${it.held && !it.done && !it.late ? "held" : ""}`;
const fmtDay = (s) => { const d = parseYmd(s); return d ? `${DAYS_SHORT[(d.getDay() + 6) % 7]}, ${d.getDate()} ${MONTHS[d.getMonth()]}` : ""; };
// Keterangan baris di daftar Kalender: rentang, atau tanggal deadline (7.5, 16 Des 2026: dulu hanya "deadline" tanpa tanggal).
const whenText = (it) => (it.start && it.end && it.start !== it.end ? ` · ${fmtShort(parseYmd(it.start))} – ${fmtShort(parseYmd(it.end))}` : (it.end || it.start) && !it.done ? ` · ${it.target ? "target" : "deadline"} ${fmtDay(it.end || it.start)}` : "");
const heldLegend = (items) => (items.some((it) => it.heldWord === "Delay") ? "Delay (tertahan)" : "Tertahan");
// Pilihan "Sembunyikan yang sudah selesai" di Timeline diingat di perangkat ini (7.1).
const HIDE_DONE_KEY = "infarm_timeline_hide_done";
const readHideDone = () => { try { return localStorage.getItem(HIDE_DONE_KEY) !== "0"; } catch { return true; } };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MONTHS_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAYS_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const fmtShort = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

const SCALES = { minggu: { label: "Minggu", dw: 90 }, bulan: { label: "Bulan", dw: 26 }, kuartal: { label: "Kuartal", dw: 10 } };
const LABEL_W = 260;
const LABEL_W_NARROW = 124;
const MIN_DW_NARROW = { minggu: 30, bulan: 26, kuartal: 10 };
const LANE = 28;
const PAGE_SIZE = 10;
const textW = (t) => Math.round((t || "").length * 6.4) + 10;

// Periode kalender penuh untuk skala + geser (0 = periode yang memuat hari ini).
function periodOf(scale, shift) {
  const now = new Date();
  if (scale === "minggu") {
    const from = addDays(startOfWeek(now), shift * 7);
    const to = addDays(from, 6);
    return { from, to, label: `${fmtShort(from)} – ${fmtShort(to)} ${to.getFullYear()}` };
  }
  if (scale === "bulan") {
    const from = new Date(now.getFullYear(), now.getMonth() + shift, 1);
    const to = new Date(from.getFullYear(), from.getMonth() + 1, 0);
    return { from, to, label: `${MONTHS_LONG[from.getMonth()]} ${from.getFullYear()}` };
  }
  const from = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + shift * 3, 1);
  const to = new Date(from.getFullYear(), from.getMonth() + 3, 0);
  return { from, to, label: `Kuartal ${Math.floor(from.getMonth() / 3) + 1} ${from.getFullYear()} (${MONTHS[from.getMonth()]}–${MONTHS[to.getMonth()]})` };
}

// Label periode yang ringkas untuk HP: "21 – 27 Des", "28 Des – 3 Jan", "Des 2026", "Okt – Des".
function shortPeriod(scale, from, to) {
  if (scale === "minggu") return from.getMonth() === to.getMonth() ? `${from.getDate()} – ${fmtShort(to)}` : `${fmtShort(from)} – ${fmtShort(to)}`;
  if (scale === "bulan") return `${MONTHS[from.getMonth()]} ${from.getFullYear()}`;
  return `${MONTHS[from.getMonth()]} – ${MONTHS[to.getMonth()]}`; // tahunnya tertulis di kepala bulan
}

// Susun item satu baris ke lajur supaya bar dan labelnya tidak bertumpuk.
function pack(items, x0, dw, width) {
  const lanes = [];
  return items
    .map((it) => {
      const [a, b] = itemSpan(it);
      const L = Math.max(0, dayDiff(x0, parseYmd(a)) * dw);
      const R = Math.min(width, (dayDiff(x0, parseYmd(b)) + 1) * dw);
      // Titik (deadline/target) di tengah kolom tanggalnya (10 Des 2026; dulu di tepi kiri sehingga tampak sehari lebih awal).
      return { it, L, R, point: !(it.start && it.end), cx: (L + R) / 2 };
    })
    .filter((p) => p.R > 0 && p.L < width)
    .sort((p, q) => p.L - q.L)
    .map((p) => {
      const barW = Math.max(p.point ? 12 : 8, p.R - p.L);
      const inside = !p.point && barW >= textW(p.it.title);
      // Label di luar bar: ke kiri bila tidak muat di kanan periode.
      const outW = inside ? 0 : textW(p.it.title) + 6;
      const L0 = p.point ? p.cx - 7 : p.L; // titik dihitung dari tengah kolom tanggalnya
      const left = !inside && L0 + (p.point ? 16 : barW) + outW > width && L0 - outW > 0;
      const end = left ? L0 + (p.point ? 14 : barW) : L0 + (p.point ? 14 : barW) + outW;
      const start = left ? L0 - outW : L0;
      let lane = lanes.findIndex((e) => e + 6 <= start);
      if (lane < 0) {
        lanes.push(end);
        lane = lanes.length - 1;
      } else lanes[lane] = end;
      return { ...p, barW, inside, left, lane };
    })
    .map((p, _i, all) => ({ ...p, lanes: Math.max(1, ...all.map((x) => x.lane + 1)) }));
}

// Tooltip jadwal (gaya sama dengan tooltip Analitik): kotak gelap, judul, warna, rentang, PIC, status.
// Posisi fixed supaya tidak terpotong area timeline yang bisa digulir; muncul di atas item (di bawah bila mepet atas).
const fmtDate = (s) => {
  const d = parseYmd(s);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "";
};
const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
function tipRows(it) {
  const [a, b] = itemSpan(it);
  const range = it.start && it.end && it.start !== it.end;
  const rows = [];
  if (range) rows.push(["Jadwal", `${fmtDate(a)} – ${fmtDate(b)}`], ["Lama", `${dayDiff(parseYmd(a), parseYmd(b)) + 1} hari`]);
  else if (b) rows.push([it.plan ? "Rencana" : it.target ? "Target" : "Deadline", `${DAY_NAMES[parseYmd(b).getDay()]}, ${fmtDate(b)}`]);
  if (it.plan && range) rows[0][0] = "Rencana";
  if (it.pic) rows.push(["PIC", it.pic]);
  return rows;
}
function tipStatus(it) {
  if (it.plan) return { text: "Rencana tahap (tidak mengikat)", cls: "" };
  if (it.done) return { text: it.summary ? "Semua subtask selesai" : "Selesai", cls: "" };
  if (it.late) return { text: it.summary ? "Ada subtask lewat deadline" : "Lewat deadline", cls: "late" };
  if (it.held) return { text: heldLegend([it]), cls: "warn" };
  const end = itemSpan(it)[1];
  if (end) {
    const left = dayDiff(new Date(), parseYmd(end));
    if (left === 0) return { text: "Deadline hari ini", cls: "warn" };
    if (left > 0) return { text: `${left} hari lagi`, cls: "" };
  }
  return null;
}
function useTip() {
  const [tip, setTip] = useState(null);
  // Patokan: bagian yang ditunjuk (bar/titik/chip), mengikuti kursor ke samping; dengan keyboard memakai elemen pertama di link.
  const show = (it) => (e) => {
    const el = e.type === "focus" ? e.currentTarget.firstElementChild || e.currentTarget : e.target;
    const r = el.getBoundingClientRect();
    const x = e.clientX ? e.clientX : r.left + Math.min(r.width, 40) / 2;
    setTip({ it, x, top: r.top, bottom: r.bottom });
  };
  const hide = () => setTip(null);
  // Tooltip memakai posisi layar: tutup saat halaman atau timeline digulir.
  useEffect(() => {
    if (!tip) return undefined;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [tip]);
  const handlers = (it) => ({ onMouseEnter: show(it), onMouseMove: show(it), onMouseLeave: hide, onFocus: show(it), onBlur: hide });
  let node = null;
  if (tip) {
    const { it } = tip;
    const W = 270;
    const left = Math.max(8, Math.min(tip.x - 20, (typeof window !== "undefined" ? window.innerWidth : 1200) - W - 8));
    const above = tip.top > 170;
    const st = tipStatus(it);
    node = (
      <span role="tooltip" className="chart-tip tl-tip" style={{ left, width: W, ...(above ? { top: tip.top - 8, transform: "translateY(-100%)" } : { top: tip.bottom + 8 }) }}>
        <strong>{it.summary ? it.sub : it.title}</strong>
        {(it.summary || it.sub) && <span className="muted-light">{it.summary ? it.title : it.sub}</span>}
        <span className="tip-grid tl-tip-grid">
          {tipRows(it).map(([k, v], i) => (
            <React.Fragment key={k}>
              <i style={{ background: i === 0 ? (it.late && !it.plan ? "#e11d48" : it.done ? "#00843b" : scheduleColor(it.color)) : "transparent" }} />
              <span className="muted-light">{k}</span>
              <b>{v}</b>
            </React.Fragment>
          ))}
        </span>
        {st && <span className={`tip-diff ${st.cls}`}>{st.text}</span>}
        <span className="tip-hint">Klik untuk membuka detail</span>
      </span>
    );
  }
  return [node, handlers];
}

function Bar({ p, top, tip }) {
  const { it } = p;
  // 21.08 (16 Des 2026): ringkasan kartu diwarnai menurut keadaannya (berjalan, tertahan, ada yang terlambat, selesai).
  const cls = it.sumState ? `tl-bar summary sum-${it.sumState}` : `tl-bar ${stCls(it)} ${it.summary ? "summary" : ""}`;
  const title = `${titleOf(it)}${it.sub ? ` · ${it.sub}` : ""}${it.start && it.end ? ` · ${it.start} s.d. ${it.end}` : it.end ? ` · ${it.end}` : ""}`;
  const h = tip(it);
  const outStyle = p.point
    ? (p.left ? { right: `calc(100% - ${p.cx - 12}px)`, top: top + 4 } : { left: p.cx + 12, top: top + 4 })
    : (p.left ? { right: `calc(100% - ${p.L - 6}px)`, top: top + 4 } : { left: p.L + p.barW + 6, top: top + 4 });
  const label = <span className={`tl-out ${stCls(it)}`} style={outStyle}><Done it={it} />{titleOf(it)}</span>;
  if (p.point) {
    return (
      <Link to={it.href || "#"} className="tl-link" {...h}>
        <span className={`tl-point ${stCls(it)}`} style={{ left: p.cx - 5, top: top + 7, background: fill(it) }} aria-hidden="true" />
        {label}
        <span className="sr-only">{title}</span>
      </Link>
    );
  }
  return (
    <Link to={it.href || "#"} className="tl-link" {...h}>
      <span className={cls} style={{ left: p.L, width: p.barW, top, background: it.sumState ? undefined : fill(it) }}>{p.inside ? <>{it.sumState === "done" ? <Check size={12} strokeWidth={3} aria-hidden="true" className="sch-check" /> : <Done it={it} />}{titleOf(it)}</> : <Done it={it} />}</span>
      {!p.inside && label}
      <span className="sr-only">{title}</span>
    </Link>
  );
}

// rows: [{ key, label, items, head?, sub?, onToggle?, open?, href?, scan? }]
// head = judul kelompok (tanpa item); sub = baris anak dari baris sebelumnya; onToggle = baris bisa dibuka (klik label);
// href = link "buka" saat terbuka; scan = item untuk menilai "ada jadwal pada periode ini" (default: items).
// Bilah periode bersama Timeline dan Kalender (12 Des 2026, mockup Page 12 nomor 12.3): kiri = kontrol halaman (prop toolbar),
// kanan selalu Skala → Hari ini → ‹ periode › dengan lebar label tetap, supaya tombol tidak bergeser saat berganti tampilan atau periode.
// HP (22 Des 2026): satu baris saja, yaitu ‹ periode › · skala (dropdown) · tombol atur (prop action). "Kembali ke hari ini" muncul
// di bawahnya hanya saat melihat periode lain, sehingga ketiga kontrol itu tidak berpindah tempat.
export function PeriodBar({ toolbar = null, scales, scale, onScale, label, shortLabel = label, unit, onPrev, onNext, onToday, todayDisabled = false, away = false, action = null }) {
  const narrow = useNarrow();
  if (narrow) {
    return (
      <div className="tl-toolbar tl-toolbar-m">
        {toolbar && <div className="row tl-toolbar-left" style={{ gap: 8 }}>{toolbar}</div>}
        <div className="tl-period">
          <span className="tl-nav">
            <button type="button" className="tl-nav-btn" aria-label={`${unit} sebelumnya`} onClick={onPrev}><ChevronLeft size={18} aria-hidden="true" /></button>
            <strong className="tl-period-label" aria-live="polite">{shortLabel}</strong>
            <button type="button" className="tl-nav-btn" aria-label={`${unit} berikutnya`} onClick={onNext}><ChevronRight size={18} aria-hidden="true" /></button>
          </span>
          <Select className="select tl-scale" aria-label="Skala" value={scale} onChange={(e) => onScale(e.target.value)}>
            {scales.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
          {action}
        </div>
        {away && <button type="button" className="btn btn-text tl-back-today" onClick={onToday}>Kembali ke hari ini</button>}
      </div>
    );
  }
  return (
    <div className="tl-toolbar">
      <div className="row tl-toolbar-left" style={{ gap: 8 }}>{toolbar}</div>
      <div className="row tl-period" style={{ gap: 6 }}>
        <span className="segmented" role="group" aria-label="Skala">
          {scales.map(([k, l]) => <button key={k} type="button" aria-pressed={scale === k} onClick={() => onScale(k)}>{l}</button>)}
        </span>
        <button type="button" className="btn btn-secondary btn-sm" disabled={todayDisabled} onClick={onToday}>Hari ini</button>
        <span className="tl-nav">
          <button type="button" className="tl-nav-btn" aria-label={`${unit} sebelumnya`} onClick={onPrev}><ChevronLeft size={16} aria-hidden="true" /></button>
          <strong className="tl-period-label" aria-live="polite">{label}</strong>
          <button type="button" className="tl-nav-btn" aria-label={`${unit} berikutnya`} onClick={onNext}><ChevronRight size={16} aria-hidden="true" /></button>
        </span>
      </div>
    </div>
  );
}

// Lembar bawah di HP untuk pengaturan tampilan dan keterangan warna Timeline / Kalender.
function ScheduleSheet({ title, onClose, legend, note, children }) {
  return (
    <Modal labelledBy="sch-sheet-title" className="dlg" onClose={onClose}>
      <DialogHead id="sch-sheet-title" title={title} onClose={onClose} />
      <div className="dlg-body tl-sheet">
        {children}
        <div className="bm-field">
          <span className="bm-field-label">Keterangan warna</span>
          <div className="tl-legend tl-legend-m">{legend}</div>
        </div>
        {note && <p className="small muted" style={{ margin: 0 }}>{note}</p>}
      </div>
      <div className="modal-actions dlg-foot bm-foot"><button type="button" className="btn btn-primary" onClick={onClose}>Selesai</button></div>
    </Modal>
  );
}

// toolbar = kontrol di kiri baris atas (mis. Kelompokkan); kontrol periode selalu di kanan (PeriodBar).
// HP: toolbar, kedua centang, dan keterangan warna ada di lembar "Atur tampilan"; activeFilters = saringan di dalam toolbar yang sedang
// aktif ([{ key, label, clear }]) supaya tetap terlihat walau lembarnya tertutup.
export function Timeline({ activeFilters = [], rows, labelTitle = "", unscheduled = [], defaultScale = "bulan", emptyText = "Belum ada pekerjaan berjadwal.", toolbar = null, unit = "baris" }) {
  const narrow = useNarrow();
  const [scale, setScale] = useState(() => (narrow ? "minggu" : defaultScale));
  const labelW = narrow ? LABEL_W_NARROW : LABEL_W;
  const [shift, setShift] = useState(0);
  const [hideEmpty, setHideEmpty] = useState(true);
  const [hideDone, setHideDoneState] = useState(readHideDone);
  const setHideDone = (v) => { setHideDoneState(v); try { localStorage.setItem(HIDE_DONE_KEY, v ? "1" : "0"); } catch { /* abaikan */ } };
  const [sheet, setSheet] = useState(false);
  const [page, setPage] = useState(0);
  const [tipNode, tip] = useTip();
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

  const period = periodOf(scale, shift);
  const x0 = period.from;
  const nDays = dayDiff(period.from, period.to) + 1;
  const minDw = narrow ? MIN_DW_NARROW[scale] : SCALES[scale].dw;
  const dw = Math.max(minDw, (boxW - labelW - 2) / nDays || minDw);
  const width = nDays * dw;
  const days = Array.from({ length: nDays }, (_, i) => addDays(x0, i));
  const today = todayYmd();
  const todayX = dayDiff(x0, parseYmd(today)) * dw;
  // HP: Bulan dan Kuartal lebih lebar dari layar, jadi mulai dari sekitar hari ini (dulu selalu dari tanggal 1, sering tampak kosong).
  const scrollRef = useRef(null);
  const todayLeft = narrow && scale !== "minggu" && todayX >= 0 && todayX < width ? Math.max(0, Math.round(todayX - dw * (scale === "kuartal" ? 14 : 2))) : 0;
  useEffect(() => { if (narrow && scrollRef.current) scrollRef.current.scrollLeft = todayLeft; }, [narrow, scale, shift]); // eslint-disable-line react-hooks/exhaustive-deps
  const fromY = ymd(period.from);
  const toY = ymd(period.to);

  // 7.1 (16 Des 2026): yang sudah selesai disembunyikan bawaannya supaya pekerjaan aktif tidak tenggelam; jumlahnya disebut di centang.
  const doneIds = useMemo(() => new Set(rows.flatMap((r) => [...(r.items || []), ...(r.scan || [])]).filter((it) => it.done && !it.plan).map((it) => it.id)), [rows]);
  const shownRows = useMemo(() => (hideDone && doneIds.size
    ? rows.map((r) => (r.head ? r : { ...r, items: r.items.filter((it) => !it.done || it.plan), ...(r.scan ? { scan: r.scan.filter((it) => !it.done || it.plan) } : {}) }))
    : rows), [rows, hideDone, doneIds]);
  // Satuan halaman: satu baris utama beserta baris anaknya; judul kelompok ikut tampil di atas satuan pertamanya di halaman itu.
  const units = useMemo(() => {
    const out = [];
    let head = null;
    shownRows.forEach((r) => {
      if (r.head) head = r;
      else if (r.sub && out.length) out[out.length - 1].rows.push(r);
      else out.push({ head, rows: [r] });
    });
    return out;
  }, [shownRows]);
  const hasDates = (u) => u.rows.some((r) => (r.scan || r.items).some((it) => inRange(it, fromY, toY)));
  const visible = hideEmpty ? units.filter(hasDates) : units;
  const hidden = units.length - visible.length;
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageNow = Math.min(page, pages - 1);
  useEffect(() => setPage(0), [scale, shift, hideEmpty, hideDone, units.length]);
  const pageRows = [];
  let lastHead = null;
  visible.slice(pageNow * PAGE_SIZE, (pageNow + 1) * PAGE_SIZE).forEach((u) => {
    if (u.head && u.head !== lastHead) pageRows.push(u.head);
    lastHead = u.head;
    pageRows.push(...u.rows);
  });

  const months = scale === "kuartal" ? days.map((d, i) => (d.getDate() === 1 ? { i, label: `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}` } : null)).filter(Boolean) : [];
  const twoLine = narrow && scale === "minggu";
  // 7.4 (16 Des 2026): label "Hari ini" di baris tanggal; di badan timeline hanya garisnya, jadi tidak menutupi batang.
  const todayIn = todayX >= 0 && todayX < width;
  // 21.08 (16 Des 2026): hari ini cukup tanggal merah tebal + satu garis merah tipis (tanpa label bulat).
  const lab = 0;
  const headH = (scale === "kuartal" ? 46 : twoLine ? 40 : 32) + lab;

  const rendered = pageRows.map((r) => {
    if (r.head) return { r, h: 34 };
    const plan = r.items.filter((it) => it.plan);
    const work = r.items.filter((it) => !it.plan);
    const pPlan = pack(plan, x0, dw, width);
    const pWork = pack(work, x0, dw, width);
    const planH = pPlan.length ? 12 : 0;
    const lanes = pWork.length ? pWork[0].lanes : 0;
    return { r, pPlan, pWork, planH, h: Math.max(44, 10 + planH + lanes * LANE) };
  });

  const legend = (
    <>
      {rows.some((r) => (r.items || []).some((it) => it.sumState)) ? (
        <>
          <span><i className="lg-sum run" /> Berjalan</span>
          <span><i className="lg-sum held" /> Tertahan</span>
          <span><i className="lg-sum late" /> Ada yang terlambat</span>
          <span><i className="lg-sum done" /> Selesai (sampai tanggal selesai)</span>
        </>
      ) : (
        <>
          <span><i className="lg-bar" /> Dikerjakan (warna PIC)</span>
          <span><i className="lg-held" /> {heldLegend(rows.flatMap((r) => r.items || []))}</span>
          <span><i className="lg-done"><Check size={9} strokeWidth={3} aria-hidden="true" /></i> Selesai (sampai tanggal selesai)</span>
          <span><i className="lg-late" /> Lewat deadline</span>
        </>
      )}
      <span><i className="lg-point" /> Hanya deadline</span>
      {rows.some((r) => (r.items || []).some((it) => it.plan)) && <span><i className="lg-plan" /> Rencana tahap</span>}
    </>
  );
  const hiddenText = [hideEmpty && hidden ? `${hidden} ${unit} tanpa jadwal` : "", hideDone && doneIds.size ? `${doneIds.size} pekerjaan selesai` : ""].filter(Boolean).join(" dan ");

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className={unscheduled.length ? "tl-layout" : ""}>
        <div className="stack" style={{ gap: 10, minWidth: 0 }}>
          <div className="card tl-card" ref={boxRef}>
            {/* 21.08 (16 Des 2026): baris alat di dalam kartu Timeline; centang sembunyikan sebaris dengan Kelompokkan. */}
            <PeriodBar scales={Object.entries(SCALES).map(([k, x]) => [k, x.label])} scale={scale} onScale={(k) => { setScale(k); setShift(0); }}
              label={period.label} unit={SCALES[scale].label} onPrev={() => setShift(shift - 1)} onNext={() => setShift(shift + 1)} onToday={() => setShift(0)} todayDisabled={shift === 0}
              shortLabel={shortPeriod(scale, period.from, period.to)} away={shift !== 0}
              action={<button type="button" className="btn btn-secondary tl-set" data-tour="atur-jadwal" aria-haspopup="dialog" aria-label="Atur tampilan" onClick={() => setSheet(true)}><SlidersHorizontal size={18} aria-hidden="true" /></button>}
              toolbar={narrow ? null : <>
                {toolbar}
                <label className="row small tl-hide" style={{ gap: 6, cursor: "pointer" }}>
                  <input type="checkbox" className="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} />
                  Sembunyikan {unit} tanpa jadwal pada periode ini{hideEmpty && hidden ? ` (${hidden})` : ""}
                </label>
              </>} />
            {narrow && activeFilters.length > 0 && (
              <div className="tl-active"><ActiveFilters filters={activeFilters} onClear={() => activeFilters.forEach((f) => f.clear())} text="Saringan aktif" /></div>
            )}
            <div className="tl-scroll" ref={scrollRef}>
              <div className="tl-grid" style={{ width: labelW + width, "--tl-label-w": `${labelW}px` }}>
                <div className="tl-row tl-header">
                  <div className="tl-label tl-label-head">{labelTitle}</div>
                  <div className="tl-area" style={{ width, height: headH }}>
                    {months.map((m) => <span key={m.i} className="tl-month" style={{ left: m.i * dw, top: 4 + lab }}>{m.label}</span>)}
                    {days.map((d, i) => {
                      const mon = d.getDay() === 1;
                      if (scale === "kuartal" && !mon) return null;
                      const wk = d.getDay() === 0 || d.getDay() === 6;
                      const text = twoLine ? <>{DAYS_SHORT[(d.getDay() + 6) % 7]}<br />{d.getDate()}</> : scale === "minggu" ? `${DAYS_SHORT[(d.getDay() + 6) % 7]} ${d.getDate()}` : d.getDate();
                      return (
                        <span key={i} className={`tl-tick ${scale !== "kuartal" ? "full" : ""} ${wk ? "wk" : ""} ${ymd(d) === today ? "today" : ""}`}
                          style={{ left: i * dw, width: scale === "kuartal" ? undefined : dw, top: (scale === "kuartal" ? 26 : twoLine ? 4 : 8) + lab, lineHeight: twoLine ? 1.25 : undefined }}>{text}</span>
                      );
                    })}
                  </div>
                </div>
                <div className="tl-body">
                  <div className="tl-overlay" style={{ left: labelW, width }} aria-hidden="true">
                    {/* 21.08 (16 Des 2026): garis bantu putus-putus per minggu (tiap Senin); skala Minggu tiap hari. */}
                    {days.map((d, i) => (i > 0 && (scale === "minggu" || d.getDay() === 1) ? <span key={`s${i}`} className="tl-daysep" style={{ left: i * dw }} /> : null))}
                    {months.slice(1).map((m) => <span key={m.i} className="tl-monthline" style={{ left: m.i * dw }} />)}
                    {todayIn && <span className="tl-today" style={{ left: todayX + dw / 2 }} />}
                  </div>
                  {rendered.map(({ r, pPlan, pWork, planH, h }) => (r.head ? (
                    <div key={r.key} className="tl-row tl-group"><div className="tl-label">{r.label}</div><div className="tl-area" style={{ width, height: h }} /></div>
                  ) : (
                    <div key={r.key} className={`tl-row ${r.sub ? "tl-subrow" : ""} ${r.open ? "open" : ""}`}>
                      {r.onToggle ? (
                        <div className="tl-label tl-label-click" style={{ minHeight: h }}>
                          <button type="button" className="tl-label-btn" aria-expanded={!!r.open} onClick={r.onToggle} title={r.open ? "Klik untuk menutup" : "Klik untuk melihat subtask dan rencana tahap"}>{r.label}</button>
                          {r.open && r.href && <Link to={r.href} className="tl-open-link" aria-label="Buka detail" title="Buka detail"><ExternalLink size={14} aria-hidden="true" /></Link>}
                        </div>
                      ) : (
                        <div className="tl-label" style={{ minHeight: h }}>{r.label}</div>
                      )}
                      <div className="tl-area" style={{ width, height: h }}>
                        {pPlan.map((p) => <Link key={p.it.id} to={p.it.href || "#"} className="tl-link" {...tip(p.it)}><span className="tl-plan" style={{ left: p.L, width: p.barW, top: 6, background: scheduleColor(p.it.color) }} /></Link>)}
                        {pWork.map((p) => <Bar key={p.it.id} p={p} tip={tip} top={6 + planH + p.lane * LANE} />)}
                      </div>
                    </div>
                  )))}
                  {!visible.length && (
                    <p className="muted small" style={{ padding: 16, margin: 0 }}>
                      {units.length ? `Tidak ada pekerjaan berjadwal di ${period.label}.` : emptyText}
                    </p>
                  )}
                </div>
              </div>
            </div>
            {narrow && (hiddenText || visible.length > PAGE_SIZE) && (
              <div className="tl-footer">
                {hiddenText && <span className="small muted">Disembunyikan: {hiddenText}. <button type="button" className="link-btn tl-change" onClick={() => setSheet(true)}>Ubah</button></span>}
                {visible.length > PAGE_SIZE && <Pager label="timeline" unit={unit} pageSize={PAGE_SIZE} page={pageNow} pages={pages} total={visible.length} onPage={setPage} />}
              </div>
            )}
            {!narrow && <div className="tl-footer">
              <div className="tl-legend small muted">
                {doneIds.size > 0 && (
                  <label className="row small tl-hide" style={{ gap: 6, cursor: "pointer", color: "var(--zinc-700)" }}>
                    <input type="checkbox" className="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
                    Sembunyikan yang sudah selesai ({doneIds.size})
                  </label>
                )}
                {legend}
                {rows.some((r) => r.onToggle) && <span>Klik nama di kiri untuk melihat subtask dan rencana tahap</span>}
              </div>
              {visible.length > PAGE_SIZE && <Pager label="timeline" unit={unit} pageSize={PAGE_SIZE} page={pageNow} pages={pages} total={visible.length} onPage={setPage} />}
            </div>}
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
      {tipNode}
      {narrow && sheet && (
        <ScheduleSheet title="Atur tampilan" onClose={() => setSheet(false)} legend={legend}
          note={rows.some((r) => r.onToggle) ? "Ketuk nama di kiri untuk melihat subtask dan rencana tahap." : ""}>
          {toolbar && <div className="tl-sheet-tools">{toolbar}</div>}
          <div>
            <FilterCheck checked={hideEmpty} onChange={setHideEmpty}>Sembunyikan {unit} tanpa jadwal pada periode ini{hideEmpty && hidden ? ` (${hidden})` : ""}</FilterCheck>
            {doneIds.size > 0 && <FilterCheck checked={hideDone} onChange={setHideDone}>Sembunyikan yang sudah selesai ({doneIds.size})</FilterCheck>}
          </div>
        </ScheduleSheet>
      )}
    </div>
  );
}

// Kalender bulan / minggu. Item rentang tampil sebagai bar melintasi hari; item satu tanggal sebagai chip di harinya.
export function CalendarView({ items, sidebar = null, toolbar = null }) {
  const narrow = useNarrow();
  const [view, setView] = useState(() => (narrow ? "minggu" : "bulan"));
  const agenda = narrow && view === "minggu";
  const [shift, setShift] = useState(0);
  const now = new Date();
  const [selected, setSelected] = useState(todayYmd());
  const [tipNode, tip] = useTip();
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
  const [sheet, setSheet] = useState(false);
  const legend = (
    <>
      <span><i className="lg-bar" /> Dikerjakan (warna PIC)</span>
      <span><i className="lg-held" /> {heldLegend(items)}</span>
      <span><i className="lg-done"><Check size={9} strokeWidth={3} aria-hidden="true" /></i> Selesai</span>
      <span><i className="lg-late" /> Lewat deadline</span>
      {items.some((it) => it.plan) && <span><i className="lg-plan" /> Rencana tahap</span>}
    </>
  );

  return (
    <div className="stack" style={{ gap: 10 }}>
    <PeriodBar toolbar={toolbar} scales={[["minggu", "Minggu"], ["bulan", "Bulan"]]} scale={view} onScale={(k) => { setView(k); setShift(0); }}
      label={title} unit={view === "bulan" ? "Bulan" : "Minggu"} onPrev={() => setShift(shift - 1)} onNext={() => setShift(shift + 1)}
      onToday={() => { setShift(0); setSelected(today); }} away={shift !== 0}
      shortLabel={month ? shortPeriod("bulan", month, month) : shortPeriod("minggu", weeks[0], addDays(weeks[0], 6))} />
    {/* 7.6 (16 Des 2026): keterangan warna juga di Kalender. */}
    {!narrow && <div className="tl-legend small muted cal-legend">{legend}</div>}
    <div className={sidebar !== false ? "cal-layout" : ""}>
      <div className="stack" style={{ gap: 10, minWidth: 0 }}>
        {agenda ? (
          <div className="card cal-card cal-agenda-list">
            {Array.from({ length: 7 }, (_, i) => ymd(addDays(weeks[0], i))).map((d) => {
              const date = parseYmd(d);
              // Pekerjaan berentang tampil sekali, di hari pertamanya dalam minggu ini (rentangnya tertulis di keterangan).
              const wk0 = ymd(weeks[0]);
              const list = items.filter((it) => (isRange(it) ? (it.start < wk0 ? wk0 : it.start) === d && it.end >= wk0 : (it.end || it.start) === d));
              return (
                <div key={d} className={`cal-aday ${d === today ? "today" : ""}`}>
                  <div className="cal-aday-date"><span>{DAYS_SHORT[(date.getDay() + 6) % 7]}</span><strong>{date.getDate()}</strong></div>
                  <div className="cal-aday-items">
                    {!list.length && <span className="small muted cal-aday-empty">Tidak ada jadwal</span>}
                    {list.map((it) => (
                      <Link key={it.id} to={it.href || "#"} className="cal-agenda" style={{ borderLeftColor: it.late ? "var(--rose-600, #e11d48)" : it.done ? "#00843b" : it.held ? "#ea580c" : scheduleColor(it.color) }}>
                        <strong className={it.done ? "done" : ""}><Done it={it} />{titleOf(it)}</strong>
                        <span className="small muted">{narrow && it.shortSub ? it.shortSub : it.sub}{whenText(it)}{it.late ? " · lewat deadline" : ""}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
        <div className="card cal-card">
          <div className="cal-head">{DAYS_SHORT.map((d) => <span key={d}>{d}</span>)}</div>
          {weeks.map((w) => {
            const wDays = Array.from({ length: 7 }, (_, i) => ymd(addDays(w, i)));
            const spans = items.filter(isRange).filter((it) => it.start <= wDays[6] && it.end >= wDays[0])
              .map((it) => ({ it, a: Math.max(0, wDays.indexOf(it.start < wDays[0] ? wDays[0] : it.start)), b: wDays.indexOf(it.end > wDays[6] ? wDays[6] : it.end) }))
              // Rencana tahap (tidak mengikat) mengambil jalur setelah pekerjaan nyata, supaya subtask dan task tidak terdesak ke "+N lainnya".
              .sort((p, q) => (p.it.plan ? 1 : 0) - (q.it.plan ? 1 : 0) || p.a - q.a || q.b - p.b);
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
                  <Link key={sp.it.id} to={sp.it.href || "#"} {...tip(sp.it)} className={`cal-span ${stCls(sp.it)} ${sp.it.plan ? "plan" : ""}`}
                    style={{ gridColumn: `${sp.a + 1} / ${sp.b + 2}`, gridRow: sp.lane + 2, ...(sp.it.plan ? { borderLeftColor: scheduleColor(sp.it.color) } : { background: fill(sp.it) }) }}><Done it={sp.it} />{titleOf(sp.it)}</Link>
                ))}
                {wDays.map((d, i) => {
                  const list = dayItems(d);
                  const hidden = spans.filter((sp) => sp.lane >= shownLanes && sp.a <= i && sp.b >= i).length;
                  return (
                    <div key={d} className="cal-cell" style={{ gridColumn: i + 1, gridRow: shownLanes + 2 }}>
                      {list.slice(0, chipCap).map((it) => (
                        <Link key={it.id} to={it.href || "#"} {...tip(it)} className={`cal-chip ${stCls(it)} ${it.plan ? "plan" : ""}`} style={{ borderLeftColor: fill(it) }}><Done it={it} />{titleOf(it)}</Link>
                      ))}
                      {list.length + hidden > chipCap && <button type="button" className="cal-more" onClick={() => setSelected(d)}>+{list.length - Math.min(list.length, chipCap) + hidden} lainnya</button>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        )}
        {narrow ? (
          <button type="button" className="btn btn-text cal-legend-btn" data-tour="keterangan-warna" aria-haspopup="dialog" onClick={() => setSheet(true)}>Keterangan warna</button>
        ) : <span className="small muted">Bar = pekerjaan dengan tanggal mulai. Kotak kecil = hanya deadline.{items.some((it) => it.plan) ? " Bar abu bergaris kiri = rencana tahap (tidak mengikat)." : ""} Hijau muda dengan centang = sudah selesai, berakhir di tanggal selesainya (deadline ada di keterangan). Klik untuk membuka detailnya.</span>}
      </div>
      {agenda && sidebar && <aside className="card card-pad-lg stack" style={{ alignSelf: "start" }}>{sidebar}</aside>}
      {sidebar !== false && !agenda && (
        <aside className="card card-pad-lg stack" style={{ alignSelf: "start" }}>
          <strong>{parseYmd(selected).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}</strong>
          {onDay(selected).length === 0 && <span className="small muted">Tidak ada pekerjaan di tanggal ini.</span>}
          {onDay(selected).map((it) => (
            <Link key={it.id} to={it.href || "#"} className="cal-agenda" style={{ borderLeftColor: it.late ? "var(--rose-600, #e11d48)" : it.done ? "#00843b" : it.held ? "#ea580c" : scheduleColor(it.color) }}>
              <strong className={it.done ? "done" : ""}><Done it={it} />{titleOf(it)}</strong>
              <span className="small muted">{narrow && it.shortSub ? it.shortSub : it.sub}{whenText(it)}{it.late ? " · lewat deadline" : ""}</span>
            </Link>
          ))}
          {sidebar}
        </aside>
      )}
      {tipNode}
    </div>
    {narrow && sheet && (
      <ScheduleSheet title="Keterangan kalender" onClose={() => setSheet(false)} legend={legend}
        note={agenda ? "Pekerjaan yang berlangsung beberapa hari ditulis sekali, di hari pertamanya pada minggu itu. Pilih Bulan untuk kalender penuh."
          : "Batang berarti pekerjaan dengan tanggal mulai, kotak kecil berarti hanya deadline. Ketuk angka tanggal untuk melihat daftar pekerjaannya."} />
    )}
    </div>
  );
}
