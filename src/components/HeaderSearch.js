// Kotak cari header (10 Des 2026): tampil di semua halaman supaya header tidak berubah.
// Halaman kanban: menyaring board itu (seperti sebelumnya). Halaman lain: mencari kartu board tim dan task Desain yang
// terlihat akun ini, hasilnya daftar singkat yang bisa dibuka (Enter = hasil pertama).

import React, { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

export default function HeaderSearch({ query, setQuery, placeholder, results = null, onPick, open: openMobile }) {
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const showList = results !== null && focus && query.trim().length >= 2;
  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    if (!focus) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setFocus(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [focus]);
  const pick = (r) => {
    setFocus(false);
    setQuery("");
    onPick?.(r);
  };
  const onKey = (e) => {
    if (e.key === "Escape") { setQuery(""); setFocus(false); return; }
    if (!showList || !results.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(results[active]); }
  };
  return (
    <div ref={ref} className={`header-center ${openMobile ? "" : "closed"}`}>
      <label className="header-search">
        <Search size={16} aria-hidden="true" />
        <input type="search" placeholder={placeholder} aria-label={placeholder} value={query}
          role={results !== null ? "combobox" : undefined} aria-expanded={results !== null ? showList : undefined} aria-controls={results !== null ? "header-search-list" : undefined}
          onFocus={() => setFocus(true)} onChange={(e) => { setQuery(e.target.value); setFocus(true); }} onKeyDown={onKey} />
      </label>
      {showList && (
        <div id="header-search-list" className="menu search-results" role="listbox" aria-label="Hasil pencarian">
          {results.length === 0 && <p className="small muted" style={{ margin: 0, padding: "8px 10px" }}>Tidak ada kartu atau task yang cocok.</p>}
          {results.map((r, i) => (
            <button key={r.key} type="button" role="option" aria-selected={i === active} className={`menu-item search-hit ${i === active ? "active" : ""}`}
              onMouseEnter={() => setActive(i)} onClick={() => pick(r)}>
              <span className="search-hit-title">{r.title}</span>
              <span className="small muted">{r.where}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
