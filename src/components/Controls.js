// Kontrol buatan sendiri (9 Des 2026): pengganti <select> dan <input type="date"> bawaan browser supaya tampilannya
// sama di semua browser dan sesuai design system Infarm. Dipakai seperti elemen aslinya:
//   <Select className="select" value={v} onChange={(e) => set(e.target.value)}><option value="a">A</option>…</Select>
//   <DateInput className="input" value="2026-12-09" min max required onChange={(e) => set(e.target.value)} />
// onChange menerima objek { target: { value } } seperti event asli. Daftar pilihan dan kalender tampil di atas halaman
// (portal, posisi tetap) supaya tidak terpotong pop-up atau kolom yang bisa digulir; tertutup saat halaman digulir.

import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const DAYS_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

// ── Popover bersama: posisi tetap di bawah (atau di atas bila tidak muat) tombol pemicunya ──
function usePopover(open, setOpen, anchorRef, popRef, width) {
  const [pos, setPos] = useState(null);
  const placedAt = useRef(null);
  useLayoutEffect(() => {
    if (!open || !anchorRef.current) return;
    const r = anchorRef.current.getBoundingClientRect();
    placedAt.current = { top: r.top, left: r.left };
    const h = popRef.current ? popRef.current.offsetHeight : 300;
    const w = Math.max(width || 0, r.width);
    const below = r.bottom + 6 + h <= window.innerHeight - 8 || r.top < h + 14;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    setPos({ left, top: below ? r.bottom + 6 : r.top - 6 - h, minWidth: w });
  }, [open, anchorRef, popRef, width]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (anchorRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    // Tutup bila halaman digulir dan tombolnya ikut bergeser. Kejadian gulir yang datang terlambat
    // (dari guliran sebelum daftar dibuka) tidak menggeser tombol, jadi diabaikan.
    const onScroll = (e) => {
      // resize: sumbernya window (bukan elemen), jadi tidak bisa dicek dengan contains() (10 Des 2026).
      if (e.target instanceof Node && popRef.current?.contains(e.target)) return;
      const r = anchorRef.current?.getBoundingClientRect();
      const p = placedAt.current;
      if (e.type === "scroll" && r && p && Math.abs(r.top - p.top) < 1 && Math.abs(r.left - p.left) < 1) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open, setOpen, anchorRef, popRef]);
  return pos;
}

// Ambil <option>/<optgroup> dari children (termasuk hasil map, null, false).
function readOptions(children) {
  const out = [];
  const walk = (nodes, group) => {
    React.Children.forEach(nodes, (n) => {
      if (!React.isValidElement(n)) return;
      if (n.type === "optgroup") {
        out.push({ group: n.props.label });
        walk(n.props.children, n.props.label);
      } else if (n.type === "option") {
        const label = React.Children.toArray(n.props.children).join("");
        out.push({ value: n.props.value !== undefined ? String(n.props.value) : label, label, disabled: !!n.props.disabled, inGroup: !!group });
      } else if (n.type === React.Fragment) {
        walk(n.props.children, group);
      }
    });
  };
  walk(children);
  return out;
}

// Pembungkus .ctl memakai display: contents, jadi tombol ikut tata letak induknya persis seperti elemen aslinya.
// Nilai asli (tersembunyi) supaya validasi "wajib diisi" form tetap berjalan.
function NativeShadow({ value, required, name }) {
  if (!required && !name) return null;
  return <input className="ctl-shadow" tabIndex={-1} aria-hidden="true" name={name} required={required} value={value || ""} onChange={() => {}} />;
}

// Lebih dari SEARCH_FROM pilihan (mis. 60+ pegawai): daftar mendapat kotak cari di atasnya (12 Des 2026, 16.5).
const SEARCH_FROM = 10;
export function Select({ value, onChange, children, className = "select", style, disabled, id, required, name, title, searchable, "aria-label": ariaLabel, "aria-describedby": describedBy }) {
  const options = useMemo(() => readOptions(children), [children]);
  const all = options.filter((o) => !o.group);
  const current = all.find((o) => o.value === String(value ?? ""));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [q, setQ] = useState("");
  const canSearch = searchable ?? all.length > SEARCH_FROM;
  const needle = q.trim().toLowerCase();
  const choices = needle ? all.filter((o) => o.label.toLowerCase().includes(needle)) : all;
  const searchRef = useRef(null);
  // Judul kelompok tampil saat mencari hanya bila ada pilihan di bawahnya yang cocok.
  const groupHasMatch = (i) => {
    for (let j = i + 1; j < options.length && !options[j].group; j += 1) if (choices.includes(options[j])) return true;
    return false;
  };
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const listId = useId();
  const pos = usePopover(open, setOpen, btnRef, popRef, 180);

  const openList = () => {
    if (disabled) return;
    setQ("");
    setActive(Math.max(0, all.findIndex((o) => o.value === String(value ?? ""))));
    setOpen(true);
  };
  // Fokus ke kotak cari setelah daftar diletakkan (sebelum itu daftar masih tersembunyi dan tidak bisa difokus).
  useEffect(() => {
    if (open && canSearch && pos) searchRef.current?.focus({ preventScroll: true });
  }, [open, canSearch, pos]);
  const pick = (o) => {
    if (!o || o.disabled) return;
    setOpen(false);
    btnRef.current?.focus({ preventScroll: true });
    if (o.value !== String(value ?? "")) onChange?.({ target: { value: o.value, name }, currentTarget: { value: o.value, name } });
  };
  const move = (step) => {
    if (!choices.length) return;
    let i = active;
    for (let n = 0; n < choices.length; n += 1) {
      i = (i + step + choices.length) % choices.length;
      if (!choices[i].disabled) break;
    }
    setActive(i);
  };
  const onKey = (e) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(choices.length - 1); }
    else if (e.key === "Enter" || (e.key === " " && e.target !== searchRef.current)) { e.preventDefault(); pick(choices[active]); }
    else if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); btnRef.current?.focus({ preventScroll: true }); } setOpen(false); }
    else if (e.key.length === 1 && !canSearch) {
      const k = e.key.toLowerCase();
      const i = choices.findIndex((o, idx) => idx > active && o.label.toLowerCase().startsWith(k));
      const j = i >= 0 ? i : choices.findIndex((o) => o.label.toLowerCase().startsWith(k));
      if (j >= 0) setActive(j);
    }
  };
  useEffect(() => {
    // Gulir hanya di dalam daftar (bukan scrollIntoView): menggulir halaman akan langsung menutup daftar ini.
    const list = popRef.current;
    const el = list?.querySelector('[data-active="true"]');
    if (!open || !el) return;
    if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight;
  }, [open, active]);

  return (
    <span className="ctl">
      <button ref={btnRef} type="button" id={id} className={`${className} ctl-btn ${open ? "open" : ""}`} style={style} disabled={disabled} title={title}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} aria-label={ariaLabel} aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : openList())} onKeyDown={onKey}>
        <span className="ctl-value">{current ? current.label : <span className="ctl-placeholder">Pilih…</span>}</span>
        <ChevronDown size={16} className="ctl-chev" aria-hidden="true" />
      </button>
      <NativeShadow value={current?.value} required={required} name={name} />
      {open && createPortal(
        <div ref={popRef} id={listId} role="listbox" className="ctl-pop ctl-list" aria-label={ariaLabel}
          style={pos ? { left: pos.left, top: pos.top, minWidth: pos.minWidth } : { visibility: "hidden", left: 0, top: 0 }}>
          {canSearch && (
            <div className="ctl-search" role="presentation">
              <input ref={searchRef} className="input" type="search" placeholder="Ketik untuk mencari" aria-label={`Cari ${ariaLabel || "pilihan"}`} value={q}
                onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey} />
            </div>
          )}
          {canSearch && !choices.length && <div className="ctl-empty small muted">Tidak ada yang cocok.</div>}
          {options.map((o, i) => (o.group ? (
            (!needle || groupHasMatch(i))
              ? <div key={`g${i}`} className="ctl-group" role="presentation">{o.group}</div> : null
          ) : !choices.includes(o) ? null : (
            <div key={`${o.value}-${i}`} role="option" aria-selected={o.value === String(value ?? "")} aria-disabled={o.disabled || undefined}
              data-active={choices[active] === o} className={`ctl-opt ${o.inGroup ? "in-group" : ""} ${o.disabled ? "disabled" : ""}`}
              onMouseEnter={() => setActive(choices.indexOf(o))} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
              <span>{o.label}</span>{o.value === String(value ?? "") && <Check size={15} aria-hidden="true" />}
            </div>
          )))}
        </div>,
        document.body,
      )}
    </span>
  );
}

// ── Tanggal ─────────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
export const fmtDateLong = (s) => {
  const d = parse(s);
  return d ? `${DAYS_LONG[d.getDay()].slice(0, 3)}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}` : "";
};

export function DateInput({ value, onChange, min, max, required, id, name, className = "input", title, disabled, placeholder = "Pilih tanggal", "aria-label": ariaLabel }) {
  const [open, setOpen] = useState(false);
  const selected = parse(value);
  const [view, setView] = useState(() => selected || new Date());
  const [focus, setFocus] = useState(() => value || ymd(new Date()));
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const pos = usePopover(open, setOpen, btnRef, popRef, 296);
  const today = ymd(new Date());
  const allowed = useCallback((s) => (!min || s >= min) && (!max || s <= max), [min, max]);

  const openCal = () => {
    if (disabled) return;
    const base = selected || parse(min && today < min ? min : today) || new Date();
    setView(new Date(base.getFullYear(), base.getMonth(), 1));
    setFocus(ymd(base));
    setOpen(true);
  };
  const emit = (v) => onChange?.({ target: { value: v, name }, currentTarget: { value: v, name } });
  const pick = (s) => {
    if (!allowed(s)) return;
    setOpen(false);
    btnRef.current?.focus({ preventScroll: true });
    if (s !== value) emit(s);
  };
  useEffect(() => {
    if (open) popRef.current?.querySelector(`[data-day="${focus}"]`)?.focus({ preventScroll: true });
  }, [open, focus, view]);

  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7; // Senin = 0
  const days = Array.from({ length: 42 }, (_, i) => new Date(view.getFullYear(), view.getMonth(), 1 - lead + i));
  const shiftMonth = (n) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1));
  const onGridKey = (e) => {
    const d = parse(focus) || new Date();
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step) {
      e.preventDefault();
      const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + step);
      setFocus(ymd(n));
      if (n.getMonth() !== view.getMonth() || n.getFullYear() !== view.getFullYear()) setView(new Date(n.getFullYear(), n.getMonth(), 1));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      shiftMonth(e.key === "PageUp" ? -1 : 1);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      btnRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <span className="ctl">
      <button ref={btnRef} type="button" id={id} className={`${className} ctl-btn ctl-date ${open ? "open" : ""}`} disabled={disabled} title={title}
        aria-haspopup="dialog" aria-expanded={open} aria-label={ariaLabel ? `${ariaLabel}${value ? `: ${fmtDateLong(value)}` : ""}` : undefined}
        onClick={() => (open ? setOpen(false) : openCal())}
        onKeyDown={(e) => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); openCal(); } }}>
        <CalendarDays size={16} className="ctl-cal-icon" aria-hidden="true" />
        <span className="ctl-value">{value ? fmtDateLong(value) : <span className="ctl-placeholder">{placeholder}</span>}</span>
      </button>
      <NativeShadow value={value} required={required} name={name} />
      {open && createPortal(
        <div ref={popRef} role="dialog" aria-label="Pilih tanggal" className="ctl-pop ctl-cal" style={pos ? { left: pos.left, top: pos.top } : { visibility: "hidden", left: 0, top: 0 }} onKeyDown={onGridKey}>
          <div className="ctl-cal-head">
            <button type="button" className="ctl-cal-nav" aria-label="Bulan sebelumnya" onClick={() => shiftMonth(-1)}><ChevronLeft size={16} aria-hidden="true" /></button>
            <strong aria-live="polite">{MONTHS[view.getMonth()]} {view.getFullYear()}</strong>
            <button type="button" className="ctl-cal-nav" aria-label="Bulan berikutnya" onClick={() => shiftMonth(1)}><ChevronRight size={16} aria-hidden="true" /></button>
          </div>
          <div className="ctl-cal-grid" role="grid">
            {DAYS.map((d) => <span key={d} className="ctl-cal-dow" role="columnheader">{d}</span>)}
            {days.map((d) => {
              const s = ymd(d);
              const out = d.getMonth() !== view.getMonth();
              const ok = allowed(s);
              return (
                <button key={s} type="button" data-day={s} tabIndex={s === focus ? 0 : -1} disabled={!ok}
                  className={`ctl-day ${out ? "out" : ""} ${s === today ? "today" : ""} ${s === value ? "sel" : ""} ${d.getDay() === 0 || d.getDay() === 6 ? "wk" : ""}`}
                  aria-label={`${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`} aria-pressed={s === value}
                  onClick={() => pick(s)} onFocus={() => setFocus(s)}>
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          <div className="ctl-cal-foot">
            <button type="button" className="ctl-link" disabled={!allowed(today)} onClick={() => pick(today)}>Hari ini</button>
            {!required && value && <button type="button" className="ctl-link muted" onClick={() => { setOpen(false); emit(""); }}>Kosongkan</button>}
          </div>
        </div>,
        document.body,
      )}
    </span>
  );
}
