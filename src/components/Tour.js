// Tur halaman (14 Des 2026, mockup Page 22: 1A ikon tanda tanya, 2A kotak putih, 3B menu kecil).
// - HelpMenu: tombol tanda tanya di header → menu "Tur halaman ini" + "Panduan penggunaan".
// - PageTour: bagian yang dibahas disorot (sisanya diredupkan), kotak langkah di dekatnya; HP (≤ 720px) = lembar di bawah layar.
// - TourWelcome: sambutan sekali per akun saat pertama masuk (status disimpan lewat data/tourSeen.js).
// Langkah ditulis di src/lib/tours.js. Langkah yang bagiannya tidak ada/tersembunyi atau tidak berlaku (when) dilewati.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { BookOpen, CircleHelp, Play, FlaskConical } from "lucide-react";
import { Modal } from "./ui";

const PHONE = "(max-width: 720px)";
const isPhone = () => window.matchMedia(PHONE).matches;

function visible(el) {
  if (!el || !el.getClientRects().length) return false;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false;
  const st = window.getComputedStyle(el);
  return st.visibility !== "hidden" && st.display !== "none";
}

// Elemen untuk satu langkah: semua yang cocok dan terlihat (disorot sebagai satu kotak), atau yang pertama saja (first).
function targetsOf(step) {
  if (!step.target) return [];
  let els = [];
  try {
    els = [...document.querySelectorAll(step.target)].filter(visible);
  } catch {
    return [];
  }
  return step.first ? els.slice(0, 1) : els;
}

// Langkah yang berlaku di layar ini untuk akun ini.
export function resolveSteps(steps, ctx) {
  return (steps || []).filter((s) => (!s.when || s.when(ctx)) && targetsOf(s).length > 0);
}

// Bagian yang tertutup kotak gulir (kolom board yang digeser, isi pop-up, tabel lebar) tidak ikut disorot:
// kotak sorotan dipotong ke area yang benar-benar terlihat (16 Des 2026).
function visibleRect(el) {
  const r = el.getBoundingClientRect();
  let { top, left, right, bottom } = r;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const st = getComputedStyle(p);
    if (/(auto|scroll|hidden|clip)/.test(st.overflow + st.overflowX + st.overflowY)) {
      const pr = p.getBoundingClientRect();
      top = Math.max(top, pr.top); left = Math.max(left, pr.left);
      right = Math.min(right, pr.right); bottom = Math.max(top, Math.min(bottom, pr.bottom));
    }
  }
  return { top, left, right: Math.max(left, right), bottom };
}

function unionRect(els) {
  const rs = els.map(visibleRect).filter((r) => r.right > r.left && r.bottom > r.top);
  if (!rs.length) rs.push(els[0].getBoundingClientRect());
  const top = Math.min(...rs.map((r) => r.top));
  const left = Math.min(...rs.map((r) => r.left));
  const right = Math.max(...rs.map((r) => r.right));
  const bottom = Math.max(...rs.map((r) => r.bottom));
  return { top, left, right, bottom, width: right - left, height: bottom - top };
}

const PAD = 6;
const GAP = 14;
const HEADER = 76; // ruang di atas untuk header hijau

export function PageTour({ steps, onClose }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const [pos, setPos] = useState(null);
  const [phone, setPhone] = useState(isPhone);
  const popRef = useRef(null);
  const nextRef = useRef(null);
  const step = steps[i];
  const last = i === steps.length - 1;

  const measure = useCallback(() => {
    const els = targetsOf(step);
    if (!els.length) return;
    setRect(unionRect(els));
    setPhone(isPhone());
  }, [step]);

  // Selama tur, halaman diberi ruang kosong di bawah supaya bagian paling bawah tetap bisa digulir ke tengah layar
  // (tanpa ini bagian di dasar halaman terpotong, 16 Des 2026).
  useEffect(() => {
    document.body.classList.add("tour-on");
    return () => document.body.classList.remove("tour-on");
  }, []);

  // Gulir ke bagian yang dibahas bila belum terlihat penuh (memperhitungkan header di atas dan lembar langkah di HP).
  useEffect(() => {
    const els = targetsOf(step);
    if (!els.length) return undefined;
    const r = unionRect(els);
    const vh = window.innerHeight;
    const bottomRoom = isPhone() ? (popRef.current?.offsetHeight || 230) + 16 : 24;
    const room = vh - HEADER - bottomRoom;
    const fits = r.top >= HEADER && r.bottom <= vh - bottomRoom;
    // Bagian di dalam pop-up (detail kartu/task) digulir di dalam isi pop-up itu, bukan halamannya (16 Des 2026).
    const inModal = els[0].closest(".modal");
    if (inModal) {
      const mr = inModal.getBoundingClientRect();
      if (isPhone()) {
        // HP: bagian dibawa ke dekat atas pop-up supaya tidak tertutup lembar langkah di bawah.
        const scroller = els[0].closest(".detail-body") || inModal;
        if (r.top < mr.top + 60 || r.bottom > vh - bottomRoom) scroller.scrollBy({ top: r.top - mr.top - 110, behavior: "smooth" });
      } else if (r.top < mr.top || r.bottom > mr.bottom) els[0].scrollIntoView({ block: r.height > mr.height / 2 ? "start" : "center", behavior: "smooth" });
    } else if (!fits) {
      const top = r.height > room ? r.top - HEADER - 8 : r.top - HEADER - (room - r.height) / 2;
      // Jarak jauh langsung melompat supaya sorotan tidak tertinggal; jarak dekat digulir halus.
      window.scrollBy({ top, behavior: Math.abs(top) > 600 ? "auto" : "smooth" });
    }
    measure();
    const t1 = setTimeout(measure, 250);
    const t2 = setTimeout(measure, 600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [step, measure]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [measure]);

  // HP: lembar langkah pindah ke atas layar bila bagian yang disorot ada di bawah dan akan tertutup (mis. tombol di kaki pop-up).
  const [sheetTop, setSheetTop] = useState(false);
  useLayoutEffect(() => {
    if (!rect || !phone || !popRef.current) return;
    const h = popRef.current.offsetHeight;
    setSheetTop(rect.bottom + PAD > window.innerHeight - h && rect.top - PAD > h);
  }, [rect, phone, i]);

  // Posisi kotak langkah: di bawah bagian yang disorot, di atasnya bila tidak muat, atau di pojok kanan bawah layar.
  useLayoutEffect(() => {
    if (!rect || phone || !popRef.current) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = popRef.current.offsetWidth;
    const h = popRef.current.offsetHeight;
    const left = Math.min(Math.max(12, rect.left), vw - w - 12);
    let top;
    let side;
    if (rect.bottom + PAD + GAP + h <= vh - 12) { top = rect.bottom + PAD + GAP; side = "below"; }
    else if (rect.top - PAD - GAP - h >= HEADER - 60) { top = rect.top - PAD - GAP - h; side = "above"; }
    else { top = vh - h - 20; side = "inside"; }
    const arrow = Math.min(Math.max(20, rect.left + Math.min(rect.width, 200) / 2 - left), w - 28);
    setPos({ top, left: side === "inside" ? vw - w - 20 : left, side, arrow });
  }, [rect, phone, i]);

  useEffect(() => { nextRef.current?.focus({ preventScroll: true }); }, [i]);

  const go = useCallback((d) => setI((x) => Math.min(Math.max(0, x + d), steps.length - 1)), [steps.length]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); if (last) onClose(); else go(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [go, last, onClose]);

  if (!step) return null;
  // Sorotan tidak melewati tepi layar (bingkainya tetap terlihat utuh untuk bagian yang selebar/setinggi layar).
  const hole = rect && (() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = Math.max(3, rect.top - PAD);
    const left = Math.max(3, rect.left - PAD);
    const right = Math.min(vw - 3, rect.right + PAD);
    const bottom = Math.min(vh - 3, rect.bottom + PAD);
    return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  })();
  const popStyle = phone ? undefined : pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 };

  return createPortal(
    <div className="tour-layer">
      {/* Lapisan penahan: selama tur halaman tidak bisa diklik; klik di luar kotak tidak menutup tur. */}
      <div className="tour-block" aria-hidden="true" />
      {hole && <div className="tour-hole" style={hole} aria-hidden="true" />}
      <div ref={popRef} className={`tour-pop ${phone ? `sheet${sheetTop ? " sheet-top" : ""}` : ""}`} style={popStyle} role="dialog" aria-modal="true"
        aria-labelledby="tour-title" aria-describedby="tour-text">
        {!phone && pos && pos.side !== "inside" && <span className={`tour-arrow ${pos.side}`} style={{ left: pos.arrow }} aria-hidden="true" />}
        <span className="tour-count" aria-live="polite">Langkah {i + 1} dari {steps.length}</span>
        <h2 id="tour-title" className="tour-title">{step.title}</h2>
        <p id="tour-text" className="tour-text">
          {step.text}
          {step.guide && <> <Link to="/tim/panduan" onClick={onClose}>Panduan penggunaan</Link>.</>}
        </p>
        {/* Garis kemajuan di baris sendiri (16 Des 2026): dulu titik per langkah sebaris dengan tombol, sehingga tur
            yang panjang (13 langkah) mendorong tombol Lanjut keluar kotak. */}
        <span className="tour-progress" aria-hidden="true"><i style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></span>
        <div className="tour-foot">
          <button type="button" className="btn btn-text btn-sm tour-skip" onClick={onClose}>Lewati tur</button>
          {i > 0 && <button type="button" className="btn btn-outline btn-sm" onClick={() => go(-1)}>Kembali</button>}
          <button ref={nextRef} type="button" className="btn btn-primary btn-sm" onClick={() => (last ? onClose() : go(1))}>{last ? "Selesai" : "Lanjut"}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Tombol tanda tanya di header (1A) dengan menu kecil (3B). getSteps() = langkah tur layar ini (null = belum ada tur).
export function HelpMenu({ getSteps, ctx, onStart, onTrial }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const steps = getSteps();
    setCount(steps ? resolveSteps(steps, ctx).length : 0);
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open, getSteps, ctx]);
  return (
    <div ref={ref} className="help-wrap">
      <button type="button" className="notif-btn" data-tour="bantuan" aria-label="Bantuan halaman ini" title="Bantuan halaman ini"
        aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        <CircleHelp size={19} aria-hidden="true" />
      </button>
      {open && (
        <div className="menu help-menu" role="menu">
          <button type="button" role="menuitem" className="menu-item help-item" disabled={!count} onClick={() => { setOpen(false); onStart(); }}>
            <Play size={16} aria-hidden="true" />
            <span><span className="help-item-title">Tur halaman ini</span>
              <span className="small muted">{count ? `${count} langkah` : "Belum ada tur untuk halaman ini"}</span></span>
          </button>
          {onTrial && (
            <button type="button" role="menuitem" className="menu-item help-item" onClick={() => { setOpen(false); onTrial(); }}>
              <FlaskConical size={16} aria-hidden="true" />
              <span><span className="help-item-title">Uji coba menyeluruh</span>
                <span className="small muted">Panel langkah demi langkah, dari menambah anggota sampai selesai</span></span>
            </button>
          )}
          <Link to="/tim/panduan" role="menuitem" className="menu-item help-item" onClick={() => setOpen(false)}>
            <BookOpen size={16} aria-hidden="true" />
            <span><span className="help-item-title">Panduan penggunaan</span>
              <span className="small muted">Penjelasan lengkap, bisa dicetak</span></span>
          </Link>
        </div>
      )}
    </div>
  );
}

// Sambutan pertama (sekali per akun). canTour = halaman ini punya tur.
export function TourWelcome({ canTour, onStart, onLater }) {
  return (
    <Modal labelledBy="tour-welcome" onClose={onLater} className="tour-welcome">
      <div className="stack" style={{ gap: 12, alignItems: "center", textAlign: "center", padding: "8px 4px 4px" }}>
        <span className="tour-welcome-icon" aria-hidden="true"><CircleHelp size={28} /></span>
        <h2 id="tour-welcome" className="h-section" style={{ margin: 0 }}>Selamat datang di Infarm Task Manager</h2>
        <p style={{ margin: 0, color: "var(--zinc-700)" }}>
          {canTour
            ? "Tur ini memperkenalkan bagian-bagian di halaman ini. Halaman lain punya tur sendiri yang bisa dibuka lewat tombol tanda tanya di header."
            : "Setiap halaman punya tur singkat. Buka lewat tombol tanda tanya di header."}
        </p>
        <div className="row tour-welcome-actions" style={{ gap: 10, justifyContent: "center" }}>
          {canTour ? (
            <>
              <button type="button" className="btn btn-text" onClick={onLater}>Nanti saja</button>
              <button type="button" className="btn btn-primary" onClick={onStart} autoFocus>Mulai tur</button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onLater} autoFocus>Mengerti</button>
          )}
        </div>
      </div>
    </Modal>
  );
}

// Tur pop-up (16 Des 2026): tombol tanda tanya di kepala pop-up detail kartu/task. Tombol header tertutup pop-up,
// jadi tur dimulai lewat event yang didengar TeamLayout (TOURS[tourKey]).
export function requestTour(tourKey) {
  window.dispatchEvent(new CustomEvent("infarm-tour", { detail: tourKey }));
}

export function TourButton({ tourKey, label = "Tur pop-up ini" }) {
  return (
    <button type="button" className="icon-btn icon-btn-plain tour-btn" data-tour="tur-popup" aria-label={label} title={label} onClick={() => requestTour(tourKey)}>
      <CircleHelp size={18} aria-hidden="true" />
    </button>
  );
}
