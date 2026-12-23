// Saringan di HP (22 Des 2026, mockup Page 27 nomor 27.D): satu tombol "Saring" yang membuka lembar berisi semua saringan,
// dan keterangan "Menampilkan X dari Y" + saringan aktif + Hapus saringan. Sama di semua halaman: board Desain, board tim,
// Tugas saya, Anggota, dan Audit. Desktop tidak memakai komponen ini.
// filters = saringan yang sedang aktif: [{ key, label, clear }].

import React, { useState } from "react";
import { ListFilter, X } from "lucide-react";
import { DialogHead, Modal } from "./ui";

// Satu isian saringan (judul + kontrol) di lembar Saring.
export const FilterField = ({ label, children }) => <div className="bm-field"><span className="bm-field-label">{label}</span>{children}</div>;

// Centang di lembar Saring; seluruh barisnya bisa diketuk.
export const FilterCheck = ({ checked, onChange, children }) => (
  <label className="bm-check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> <span>{children}</span></label>
);

export function FilterButton({ title, filters, onClear, apply = "Tampilkan hasil", children }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`btn btn-secondary bm-filter ${filters.length ? "on" : ""}`} data-tour="saring" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <ListFilter size={16} aria-hidden="true" /> Saring{filters.length > 0 && <span className="bm-badge" aria-label={`${filters.length} saringan aktif`}>{filters.length}</span>}
      </button>
      {open && (
        <Modal labelledBy="bm-filter-title" className="dlg" onClose={() => setOpen(false)}>
          <DialogHead id="bm-filter-title" title={title} onClose={() => setOpen(false)} />
          <div className="dlg-body">{children}</div>
          <div className="modal-actions dlg-foot bm-foot">
            <button type="button" className="btn btn-secondary" disabled={!filters.length} onClick={onClear}>Hapus saringan</button>
            <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>{apply}</button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function ActiveFilters({ filters, onClear, text }) {
  if (!filters.length) return null;
  return (
    <div className="bm-active" role="status">
      <span className="muted">{text}</span>
      <button type="button" className="btn btn-text bm-clear" onClick={onClear}>Hapus saringan</button>
      <span className="bm-active-chips">
        {filters.map((f) => (
          <button key={f.key} type="button" className="tag bd-filter-chip" aria-label={`Lepas saringan ${f.label}`} onClick={f.clear}>{f.label} <X size={13} aria-hidden="true" /></button>
        ))}
      </span>
    </div>
  );
}
