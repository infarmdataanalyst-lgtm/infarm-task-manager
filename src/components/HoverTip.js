// Tooltip seragam untuk seluruh aplikasi (15 Des 2026, masukan pemilik proyek).
// Atribut `title` biasa menampilkan tooltip bawaan browser (kotak kuning/abu kecil, muncul lambat) yang tidak sesuai
// tampilan aplikasi. Komponen ini dipasang sekali di App: saat kursor atau fokus keyboard masuk ke elemen ber-`title`,
// teksnya dipindah ke `data-tip` (supaya tooltip bawaan tidak muncul) lalu ditampilkan dengan gaya `.chart-tip`.
// Jadi semua `title` yang sudah ada (dan yang ditulis nanti) otomatis memakai gaya yang sama.
// Elemen ikon tanpa teks dan tanpa aria-label diberi aria-label dari teks itu supaya pembaca layar tetap membacanya.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const DELAY = 300;
const GAP = 8;
const EDGE = 8;

function tipTarget(node) {
  const el = node && node.closest ? node.closest("[title], [data-tip]") : null;
  if (!el || el.closest(".chart-tip, .hover-tip")) return null;
  // SVG <title> dan dokumen di dalam iframe tidak ikut.
  if (el.tagName && el.tagName.toLowerCase() === "title") return null;
  const raw = el.getAttribute("title");
  if (raw !== null) {
    el.removeAttribute("title");
    if (raw.trim()) {
      el.setAttribute("data-tip", raw);
      const named = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby");
      if (!named && !(el.textContent || "").trim()) el.setAttribute("aria-label", raw);
    } else el.removeAttribute("data-tip");
  }
  const text = el.getAttribute("data-tip");
  return text && text.trim() ? { el, text } : null;
}

export default function HoverTip() {
  const [tip, setTip] = useState(null); // { el, text }
  const [pos, setPos] = useState(null);
  const ref = useRef(null);
  const timer = useRef(null);
  const touch = useRef(false);
  const shown = useRef(null); // elemen yang sedang/akan ditampilkan tooltipnya

  useEffect(() => {
    const clear = () => { clearTimeout(timer.current); shown.current = null; setTip(null); setPos(null); };
    const open = (target) => {
      const t = tipTarget(target);
      if (t && shown.current === t.el) return; // masih di elemen yang sama
      clearTimeout(timer.current);
      setTip(null); setPos(null);
      shown.current = t ? t.el : null;
      if (t) timer.current = setTimeout(() => setTip(t), DELAY);
    };
    const onOver = (e) => { if (!touch.current) open(e.target); };
    const onOut = (e) => {
      const from = e.target.closest && e.target.closest("[data-tip], [title]");
      const to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest("[data-tip], [title]") : null;
      if (from && from === to) return;
      clear();
    };
    const onFocus = (e) => { if (e.target.matches && e.target.matches(":focus-visible")) open(e.target); };
    const onPointer = (e) => { touch.current = e.pointerType === "touch"; if (touch.current) clear(); };
    const onKey = (e) => { if (e.key === "Escape") clear(); };
    document.addEventListener("mouseover", onOver, true);
    document.addEventListener("mouseout", onOut, true);
    document.addEventListener("focusin", onFocus, true);
    document.addEventListener("focusout", clear, true);
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("mousedown", clear, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", clear, true);
    window.addEventListener("resize", clear);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("mouseover", onOver, true);
      document.removeEventListener("mouseout", onOut, true);
      document.removeEventListener("focusin", onFocus, true);
      document.removeEventListener("focusout", clear, true);
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("mousedown", clear, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", clear, true);
      window.removeEventListener("resize", clear);
    };
  }, []);

  // Elemen hilang dari halaman (mis. dialog ditutup) = tooltip ikut hilang.
  useEffect(() => {
    if (!tip) return undefined;
    const id = setInterval(() => { if (!tip.el.isConnected) { shown.current = null; setTip(null); setPos(null); } }, 250);
    return () => clearInterval(id);
  }, [tip]);

  // Posisi: di atas elemen, rata tengah; pindah ke bawah bila tidak muat; tidak keluar layar.
  useLayoutEffect(() => {
    if (!tip || !ref.current) return;
    const r = tip.el.getBoundingClientRect();
    const t = ref.current.getBoundingClientRect();
    const vw = window.innerWidth;
    let left = r.left + r.width / 2 - t.width / 2;
    left = Math.max(EDGE, Math.min(left, vw - t.width - EDGE));
    let top = r.top - t.height - GAP;
    let below = false;
    if (top < EDGE) { top = r.bottom + GAP; below = true; }
    setPos({ left, top, below });
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div ref={ref} role="tooltip" className={`chart-tip hover-tip ${pos?.below ? "below" : ""}`}
      style={{ left: pos ? pos.left : -9999, top: pos ? pos.top : -9999, visibility: pos ? "visible" : "hidden" }}>
      {tip.text}
    </div>,
    document.body,
  );
}
