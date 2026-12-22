// Bagian atas board di HP (22 Des 2026, mockup Page 27 nomor 27.F + 27.D), dipakai board Desain dan board tim:
//   baris 1: Saring · tampilan · tombol utama (tambah kartu / Salin link form) · titik tiga (Export CSV, dll.);
//   baris 2: keterangan saringan yang sedang aktif (hanya bila ada);
//   baris 3: tahap (kolom) dalam SATU baris tanpa digeser; yang tidak muat masuk ke tombol "+N".
// Menggantikan kartu angka + baris saringan + tab kolom di HP (dua baris yang isinya sama membuat bingung).
// Desktop tidak memakai komponen ini.

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, ListFilter, MoreHorizontal, X } from "lucide-react";
import { DialogHead, Modal } from "./ui";
import { Select } from "./Controls";

const GAP = 6;

// Tahap mana yang tampil: sebanyak mungkin dari kiri, dan tahap yang sedang dibuka selalu ikut.
export function fitStages(widths, activeIndex, avail, moreWidth) {
  const all = widths.map((_, i) => i);
  const total = (list) => list.reduce((n, i) => n + widths[i], 0) + Math.max(0, list.length - 1) * GAP;
  if (total(all) <= avail) return all;
  for (let k = widths.length - 1; k >= 0; k -= 1) {
    const list = all.slice(0, k);
    if (activeIndex >= k) list.push(activeIndex);
    if (list.length && list.length < widths.length && total(list) + GAP + moreWidth <= avail) return list;
  }
  return [Math.max(0, activeIndex)];
}

function StageRow({ stages, active, onPick }) {
  const rowRef = useRef(null);
  const measureRef = useRef(null);
  const [visible, setVisible] = useState(() => stages.map((_, i) => i));
  const [open, setOpen] = useState(false);
  const activeIndex = Math.max(0, stages.findIndex((s) => s.id === active));
  const key = stages.map((s) => `${s.id}:${s.name}:${s.count}`).join("|");
  useLayoutEffect(() => {
    const measure = () => {
      if (!rowRef.current || !measureRef.current) return;
      const w = [...measureRef.current.children].map((el) => Math.ceil(el.getBoundingClientRect().width));
      const more = w.pop();
      const next = fitStages(w, activeIndex, rowRef.current.clientWidth, more);
      setVisible((v) => (v.join() === next.join() ? v : next));
    };
    measure();
    // Lebar layar berubah atau font selesai dimuat: hitung ulang.
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(rowRef.current);
    ro.observe(measureRef.current);
    return () => ro.disconnect();
  }, [key, activeIndex]);

  const shown = visible.filter((i) => stages[i]);
  const rest = stages.length - shown.length;
  const label = (s) => <><span className="bm-stage-name">{s.name}</span> <span className="bm-n">{s.count}</span></>;
  const current = stages[activeIndex];
  return (
    <>
      <nav className="bm-stages" aria-label="Pilih tahap" data-tour="tahap" ref={rowRef}>
        {shown.map((i) => (
          <button key={stages[i].id} type="button" className={`bm-stage ${stages[i].count ? "" : "zero"}`} aria-pressed={i === activeIndex} onClick={() => onPick(stages[i].id)}>{label(stages[i])}</button>
        ))}
        {rest > 0 && (
          <button type="button" className="bm-stage bm-more" aria-haspopup="dialog" aria-label={`${rest} tahap lainnya, buka daftar tahap`} onClick={() => setOpen(true)}>+{rest} <ChevronDown size={14} aria-hidden="true" /></button>
        )}
        {/* Salinan tak terlihat untuk mengukur lebar tiap tahap. */}
        <span className="bm-measure" aria-hidden="true"><span ref={measureRef}>
          {stages.map((s) => <span key={s.id} className="bm-stage">{label(s)}</span>)}
          <span className="bm-stage bm-more">+{stages.length} <ChevronDown size={14} /></span>
        </span></span>
      </nav>
      {current && (
        <p className="bm-current"><span className="dot" style={{ background: current.dot }} /><strong>{current.name}</strong><span className="muted">{current.count} {current.unit}</span></p>
      )}
      {open && (
        <Modal labelledBy="bm-stage-title" className="dlg" onClose={() => setOpen(false)}>
          <DialogHead id="bm-stage-title" title="Pilih tahap" onClose={() => setOpen(false)} />
          <div className="dlg-body bm-list">
            {stages.map((s, i) => (
              <button key={s.id} type="button" className="bm-item" aria-pressed={i === activeIndex} onClick={() => { onPick(s.id); setOpen(false); }}>
                <span className="dot" style={{ background: s.dot }} /><span className="bm-item-name">{s.name}</span><span>{s.count}</span>
                <span className="bm-item-check">{i === activeIndex && <Check size={16} aria-hidden="true" />}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

// Satu isian saringan (judul + kontrol) di lembar Saring.
export const FilterField = ({ label, children }) => <div className="bm-field"><span className="bm-field-label">{label}</span>{children}</div>;

// stages: null bila tampilan bukan Board. filters: [{ key, label, clear }]. filterKey berubah = saringan/pencarian berubah.
export default function BoardMobile({ views, view, onView, primary, more, filters, onClear, shown, total, unit, stages, active, onPick, filterKey, children }) {
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState(false);

  // Setelah saringan atau pencarian berubah: bila kolom yang dibuka kosong, buka kolom pertama yang berisi hasil
  // (dulu layar tampak kosong padahal hasilnya ada di kolom lain). Pilihan pengguna sendiri tidak diubah.
  const seek = useRef(false);
  const lastKey = useRef(filterKey);
  useEffect(() => {
    if (lastKey.current !== filterKey) { lastKey.current = filterKey; seek.current = true; }
    if (!seek.current || !stages) return;
    const hit = stages.find((s) => s.id === active)?.count ? active : stages.find((s) => s.count)?.id;
    if (!hit) return; // belum ada hasil (mis. pencarian ke database masih berjalan)
    seek.current = false;
    if (hit !== active) onPick(hit);
  });
  const pick = (id) => { seek.current = false; onPick(id); };

  return (
    <div className="bm">
      <div className="bm-bar">
        <button type="button" className={`btn btn-secondary bm-filter ${filters.length ? "on" : ""}`} data-tour="saring" aria-haspopup="dialog" onClick={() => setSheet(true)}>
          <ListFilter size={16} aria-hidden="true" /> Saring{filters.length > 0 && <span className="bm-badge" aria-label={`${filters.length} saringan aktif`}>{filters.length}</span>}
        </button>
        <Select className="select bm-view" aria-label="Tampilan" value={view} onChange={(e) => onView(e.target.value)}>
          {views.map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}
        </Select>
        <span className="bm-primary">{primary}</span>
        <button type="button" className="btn btn-secondary bm-dots" data-tour="lainnya" aria-label="Lainnya" aria-haspopup="dialog" onClick={() => setMenu(true)}><MoreHorizontal size={18} aria-hidden="true" /></button>
      </div>

      {filters.length > 0 && (
        <div className="bm-active" role="status">
          <span className="muted">Menampilkan {shown} dari {total} {unit}</span>
          <button type="button" className="btn btn-text bm-clear" onClick={onClear}>Hapus saringan</button>
          <span className="bm-active-chips">
            {filters.map((f) => (
              <button key={f.key} type="button" className="tag bd-filter-chip" aria-label={`Lepas saringan ${f.label}`} onClick={f.clear}>{f.label} <X size={13} aria-hidden="true" /></button>
            ))}
          </span>
        </div>
      )}

      {stages && <StageRow stages={stages.map((s) => ({ ...s, unit }))} active={active} onPick={pick} />}

      {sheet && (
        <Modal labelledBy="bm-filter-title" className="dlg" onClose={() => setSheet(false)}>
          <DialogHead id="bm-filter-title" title={`Saring ${unit}`} onClose={() => setSheet(false)} />
          <div className="dlg-body">{children}</div>
          <div className="modal-actions dlg-foot bm-foot">
            <button type="button" className="btn btn-secondary" disabled={!filters.length} onClick={onClear}>Hapus saringan</button>
            <button type="button" className="btn btn-primary" onClick={() => setSheet(false)}>Tampilkan {shown} {unit}</button>
          </div>
        </Modal>
      )}
      {menu && (
        <Modal labelledBy="bm-menu-title" className="dlg" onClose={() => setMenu(false)}>
          <DialogHead id="bm-menu-title" title="Lainnya" onClose={() => setMenu(false)} />
          <div className="dlg-body bm-list">
            {more.map(({ label, Icon, onClick }) => (
              <button key={label} type="button" className="bm-item" onClick={() => { setMenu(false); onClick(); }}><Icon size={18} aria-hidden="true" /><span className="bm-item-name">{label}</span></button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
