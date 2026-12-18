// Panel uji coba (17 Des 2026): tur lintas halaman dari menambah orang ke tim sampai data uji dibersihkan.
// - Saat langkah dimulai, halamannya dibuka sendiri (tanpa klik Buka halaman).
// - Tombol atau bagian yang harus diklik diberi bingkai oranye (seperti tur halaman), tetapi halaman tetap bisa diklik.
// - Mengklik bagian yang disorot, atau menyelesaikan isian (mis. dialog ditutup), otomatis melanjutkan ke langkah berikutnya.
// Panel mengambang kanan bawah (HP: di atas menu bawah), bisa diperkecil menjadi tombol "Uji coba 4/13" atau ditutup.
// Langkahnya di lib/trial.js; posisi terakhir diingat per akun.

import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, ChevronDown, FlaskConical, SkipForward, Undo2, X } from "lucide-react";
import { TRIAL_PARTS, TRIAL_STEPS, TRIAL_WHO, nextPartStep, stepPath, useTrial, writeTrial } from "../lib/trial";

const samePage = (here, path) => !!path && (here === path || (path !== "/tim" && here.startsWith(`${path}/`)));

// Bingkai oranye di sekitar elemen yang harus diklik (tidak menahan klik).
function Spot({ el, about, skipStep, skipPart }) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    if (!el) { setBox(null); return undefined; }
    let raf = 0;
    const tick = () => {
      if (!el.isConnected) { setBox(null); return; }
      const r = el.getBoundingClientRect();
      setBox((b) => (b && b.top === r.top && b.left === r.left && b.width === r.width && b.height === r.height ? b
        : { top: r.top, left: r.left, width: r.width, height: r.height }));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [el]);
  if (!box || !box.width) return null;
  // Dibatasi ke layar supaya bagian yang sangat tinggi (mis. daftar Audit) tetap terlihat bingkainya.
  const pad = 6;
  const top = Math.max(box.top - pad, 4);
  const bottom = Math.min(box.top + box.height + pad, window.innerHeight - 4);
  if (bottom - top < 8) return null;
  const left = box.left - pad;
  const width = box.width + pad * 2;
  // Keterangan fitur: di bawah bingkai, di atasnya bila tidak muat, atau di dalam pojok atas bila bagian itu hampir setinggi layar.
  const vh = window.innerHeight;
  const tipW = Math.min(300, window.innerWidth - 16);
  const tipLeft = Math.min(Math.max(left, 8), window.innerWidth - tipW - 8);
  const room = 140;
  const tipStyle = bottom + room < vh ? { top: bottom + 8 } : top - room > 0 ? { bottom: vh - top + 8 } : { top: top + 10 };
  return (
    <>
      <div className="trial-spot" aria-hidden="true" style={{ top, left, width, height: bottom - top }} />
      {about && (
        <div className="trial-tip" role="note" style={{ ...tipStyle, left: tipLeft, maxWidth: tipW }}>
          <strong>{about[0]}</strong>
          <span>{about[1]}</span>
          {/* Tombol lewati langsung di bawah petunjuk, supaya terlihat tanpa mencari di panel. */}
          {(skipStep || skipPart) && (
            <span className="trial-tip-skip">
              {skipStep && <button type="button" onClick={skipStep.onClick}>{skipStep.label}</button>}
              {skipPart && <button type="button" onClick={skipPart.onClick}>{skipPart.label}</button>}
            </span>
          )}
        </div>
      )}
    </>
  );
}

export default function TrialPanel({ email }) {
  const t = useTrial(email);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [target, setTarget] = useState(null);
  const [atTop, setAtTop] = useState(false);
  const panelRef = useRef(null);
  const tRef = useRef(t);
  tRef.current = t;
  const total = TRIAL_STEPS.length;
  const step = TRIAL_STEPS[t.step];
  const ctx = t.ctx || {};

  const go = (i, extraCtx) => {
    const cur = tRef.current;
    if (i >= total) { writeTrial(email, { open: false, min: false, step: 0, ctx: {} }); return; }
    writeTrial(email, { ...cur, step: Math.max(0, i), ctx: { ...(cur.ctx || {}), ...(extraCtx || {}) } });
  };

  // 1. Langkah baru dengan halamannya sendiri: buka halaman itu langsung.
  const opened = useRef(null);
  useEffect(() => {
    if (!t.open) { opened.current = null; return; }
    const keyNow = `${t.step}`;
    if (opened.current === keyNow) return;
    opened.current = keyNow;
    const own = TRIAL_STEPS[t.step].path?.(t.ctx || {});
    if (own && !samePage(window.location.pathname, own)) navigate(own);
  }, [t.open, t.step, t.ctx, navigate]);

  // Apakah bagian langkah ini pernah muncul (bertahan saat halaman berganti, mis. setelah form terkirim).
  const seenRef = useRef({ step: -1, seen: false, base: null });

  // 2. Cari elemen sorotan, lanjut sendiri bila kondisi langkah terpenuhi, lewati langkah opsional yang tidak muncul.
  useEffect(() => {
    if (!t.open) { setTarget(null); return undefined; }
    const s = TRIAL_STEPS[t.step];
    let scrolled = false;
    let missing = 0;
    let done = false;
    if (seenRef.current.step !== t.step) seenRef.current = { step: t.step, seen: false, base: s.start ? s.start() : null };
    const mem = seenRef.current;
    const poll = () => {
      if (done) return;
      const c = tRef.current.ctx || {};
      const el = s.target ? s.target(c) : null;
      if (el) mem.seen = true;
      // Kondisi selesai baru diperiksa setelah bagiannya pernah muncul (mis. dialog sudah terbuka lalu ditutup).
      // Kondisi harus terpenuhi dua kali berturut-turut (±0,7 detik), supaya jeda singkat antar-dialog (mis. konfirmasi lalu dialog Pindah)
      // tidak dianggap selesai.
      const met = s.until && (mem.seen || !s.target) && s.until(c, mem.base);
      mem.hits = met ? (mem.hits || 0) + 1 : 0;
      if (mem.hits >= 2) { done = true; go(t.step + 1, s.save ? s.save(c) : null); return; }
      setTarget((prev) => (prev === el ? prev : el || null));
      if (el && !scrolled) {
        scrolled = true;
        const r = el.getBoundingClientRect();
        if (r.top < 70 || r.bottom > window.innerHeight - 40) el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      // Bagian yang harus diklik tertutup panel: panel pindah ke atas (kembali ke bawah bila tidak lagi tertutup).
      const pr = panelRef.current?.getBoundingClientRect();
      if (el && pr) {
        const r = el.getBoundingClientRect();
        const small = r.height < window.innerHeight * 0.45;
        const hit = r.right > pr.left && r.left < pr.right && r.bottom > pr.top && r.top < pr.bottom;
        setAtTop((v) => (small && hit ? r.top > window.innerHeight / 2 : v));
      }
      if (!el && s.optional) { missing += 1; if (missing >= 4) { done = true; go(t.step + 1); } } else missing = 0;
    };
    poll();
    const id = setInterval(poll, 350);
    return () => { done = true; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.open, t.step, pathname]);

  // 3. Mengklik bagian yang disorot melanjutkan ke langkah berikutnya.
  useEffect(() => {
    if (!t.open || !step.click || !target) return undefined;
    const onClick = (e) => { if (target.contains(e.target)) setTimeout(() => go(tRef.current.step + 1), 60); };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.open, t.step, target]);

  if (!t.open) return null;
  const part = TRIAL_PARTS[step.part];
  const inPart = TRIAL_STEPS.filter((s) => s.part === step.part);
  const nthInPart = TRIAL_STEPS.slice(0, t.step + 1).filter((s) => s.part === step.part).length;
  const last = t.step === total - 1;
  const lastPart = step.part === TRIAL_PARTS.length - 1;
  // Langkah yang selesai dengan mengklik/mengisi bagian yang disorot: tombolnya "Lewati langkah"; langkah lihat saja: "Lanjut".
  const acts = !!(step.click || step.until);
  const tipSkipStep = acts && !last ? { label: "Lewati langkah", onClick: () => go(t.step + 1) } : null;
  const tipSkipPart = { label: lastPart ? "Lewati bagian ini dan selesai" : `Lewati bagian ${step.part + 1}`, onClick: () => go(nextPartStep(t.step)) };

  if (t.min) {
    return (
      <>
        <Spot el={target} about={step.about} skipStep={tipSkipStep} skipPart={tipSkipPart} />
        <button type="button" className="trial-pill" onClick={() => writeTrial(email, { ...t, min: false })} aria-label={`Buka panel uji coba, bagian ${step.part + 1} dari ${TRIAL_PARTS.length}`}>
          <FlaskConical size={16} aria-hidden="true" /> Uji coba {step.part + 1}/{TRIAL_PARTS.length}
        </button>
      </>
    );
  }

  const where = stepPath(t.step, ctx);
  return (
    <>
      <Spot el={target} about={step.about} skipStep={tipSkipStep} skipPart={tipSkipPart} />
      <section ref={panelRef} className={`trial-panel ${atTop ? "top" : ""}`} aria-label="Panel uji coba" aria-live="polite">
        <div className="trial-head">
          <span className="trial-count"><FlaskConical size={15} aria-hidden="true" /> Uji coba · Bagian {step.part + 1} dari {TRIAL_PARTS.length}</span>
          <span className="row" style={{ gap: 2 }}>
            <button type="button" className="icon-btn icon-btn-plain" onClick={() => writeTrial(email, { ...t, min: true })} aria-label="Perkecil panel uji coba" title="Perkecil"><ChevronDown size={18} /></button>
            <button type="button" className="icon-btn icon-btn-plain" onClick={() => writeTrial(email, { ...t, open: false })} aria-label="Tutup panel uji coba" title="Tutup (posisi terakhir diingat)"><X size={18} /></button>
          </span>
        </div>
        <span className="trial-progress" aria-hidden="true"><i style={{ width: `${((t.step + 1) / total) * 100}%` }} /></span>
        <span className="trial-who">Dilakukan: {TRIAL_WHO[part.who]}</span>
        <h2 className="trial-title">{part.title}{inPart.length > 1 && <span className="trial-sub"> · langkah {nthInPart} dari {inPart.length}</span>}</h2>
        <p className="trial-text">{step.text}</p>
        {/* HP (atau bila bagian yang disorot tidak ada): keterangan fitur dan tombol Lewati bagian ada di sini, karena petunjuk mengambang tidak tampil. */}
        <div className={`trial-about ${target ? "" : "always"}`}>
          {step.about && target && <p><strong>{step.about[0]}:</strong> {step.about[1]}</p>}
          <button type="button" className="link-btn" onClick={tipSkipPart.onClick}>{tipSkipPart.label}</button>
        </div>
        {!target && !step.optional && (
          <p className="trial-hint">{step.card && !ctx.cardId
            ? "Bagian Buat kartu dilewati, jadi belum ada kartu uji. Buka kartu mana pun di board Prodev, atau lewati bagian ini."
            : where && !samePage(pathname, where)
              ? "Halaman ini bukan halaman langkah ini."
              : "Bagian yang dimaksud belum terlihat. Ikuti langkah sebelumnya, atau lewati langkah ini."}</p>
        )}
        {where && !samePage(pathname, where) && (
          <button type="button" className="btn btn-secondary btn-sm trial-open" onClick={() => navigate(where)}>
            <Undo2 size={14} aria-hidden="true" /> Kembali ke halaman langkah ini
          </button>
        )}
        <div className="trial-foot">
          <button type="button" className="btn btn-secondary btn-sm" disabled={t.step === 0} onClick={() => go(t.step - 1)}>
            <ArrowLeft size={14} aria-hidden="true" /> Kembali
          </button>
          {acts && !last ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => go(t.step + 1)}>
              Lewati langkah <SkipForward size={14} aria-hidden="true" />
            </button>
          ) : last ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => go(total)}>
              <Check size={14} aria-hidden="true" /> Selesai
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => go(t.step + 1)}>
              Lanjut <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    </>
  );
}
