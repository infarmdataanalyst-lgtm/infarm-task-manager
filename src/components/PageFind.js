// Cari di halaman (8 Des 2026): kotak cari di header berlaku untuk SEMUA halaman tim.
// Halaman berdata (board Desain, board tim, Tugas saya, Kanban semua tim, Divisi, Audit) juga menyaring datanya dengan `query`
// dari outlet context; hook ini menandai setiap teks yang cocok di halaman (seperti Ctrl+F) dan bisa melompat antar hasil.
// Penanda memakai CSS Custom Highlight API (tanpa mengubah DOM React). Browser lama: tanpa warna, tetap bisa melompat.

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_HITS = 500;
const SKIP = "script, style, input, textarea, select, .sr-only, .no-find, [aria-hidden='true'], .chart-tip";
const supported = () => typeof CSS !== "undefined" && !!CSS.highlights && typeof window.Highlight !== "undefined";

function collect(root, q) {
  const out = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || !n.nodeValue.trim() || p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
      if (p.checkVisibility && !p.checkVisibility()) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  while (walker.nextNode() && out.length < MAX_HITS) {
    const n = walker.currentNode;
    const text = n.nodeValue.toLowerCase();
    let i = text.indexOf(q);
    while (i >= 0 && out.length < MAX_HITS) {
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + q.length);
      out.push(r);
      i = text.indexOf(q, i + q.length);
    }
  }
  return out;
}

function reveal(range) {
  const el = range.startContainer.parentElement;
  if (!el) return;
  const r = range.getBoundingClientRect();
  if (r.top < 90 || r.bottom > window.innerHeight - 20 || !r.width) el.scrollIntoView({ block: "center", behavior: "smooth" });
}

export function useFindInPage(rootRef, query, key) {
  const [hits, setHits] = useState([]);
  const [index, setIndex] = useState(0);
  const jump = useRef(false);
  const q = query.trim().toLowerCase();

  useEffect(() => {
    const root = rootRef.current;
    if (!root || q.length < 2) {
      setHits([]);
      return undefined;
    }
    let timer;
    const run = () => setHits(collect(root, q));
    jump.current = true;
    setIndex(0);
    // Tunggu halaman selesai menyaring datanya, lalu kumpulkan; ulangi bila isi halaman berubah.
    timer = setTimeout(run, 60);
    const mo = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(run, 200);
    });
    mo.observe(root, { subtree: true, childList: true, characterData: true });
    return () => {
      mo.disconnect();
      clearTimeout(timer);
    };
  }, [rootRef, q, key]);

  const active = Math.min(index, Math.max(0, hits.length - 1));
  useEffect(() => {
    if (supported()) {
      if (hits.length) {
        CSS.highlights.set("cari", new window.Highlight(...hits));
        CSS.highlights.set("cari-aktif", new window.Highlight(hits[active]));
      } else {
        CSS.highlights.delete("cari");
        CSS.highlights.delete("cari-aktif");
      }
    }
    if (hits.length && jump.current) {
      jump.current = false;
      reveal(hits[active]);
    }
  }, [hits, active]);
  useEffect(() => () => {
    if (supported()) {
      CSS.highlights.delete("cari");
      CSS.highlights.delete("cari-aktif");
    }
  }, []);

  const go = useCallback((step) => {
    if (!hits.length) return;
    jump.current = true;
    setIndex((i) => (Math.min(i, hits.length - 1) + step + hits.length) % hits.length);
  }, [hits.length]);

  return { count: hits.length, active: hits.length ? active + 1 : 0, next: () => go(1), prev: () => go(-1), searching: q.length >= 2, capped: hits.length >= MAX_HITS };
}

// Teks pencarian ada di salah satu nilai (tidak peka huruf besar/kecil, cocok sebagian).
export const textHas = (q, ...values) => {
  const s = (q || "").trim().toLowerCase();
  if (!s) return true;
  return values.flat().some((v) => v != null && String(v).toLowerCase().includes(s));
};
