// Panel "Pilih tanggal" bersama: analitik Desain (/tim/analitik) dan analitik tim (/tim/analitik-tim/:slug).
import React, { useMemo, useState } from "react";
import { X } from "lucide-react";
import { customPeriods, rangeError, rangeLabel, rangePresets } from "../lib/periods";
import { Modal } from "./ui";
import { DateInput } from "./Controls";

// Panel "Pilih tanggal": pilihan cepat + dari/sampai. Desktop: melayang di bawah tombol; HP: lembar dari bawah.
export function RangePanel({ initial, onApply, onClose }) {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const presets = useMemo(() => rangePresets(), []);
  const error = rangeError(from, to);
  const preview = !error ? customPeriods(from, to) : null;
  return (
    <Modal labelledBy="pilih-tanggal" onClose={onClose} className="range-panel">
      <div className="modal-head">
        <h2 id="pilih-tanggal" className="h-section grow">Pilih tanggal laporan</h2>
        <button type="button" className="icon-btn icon-btn-close" aria-label="Tutup" onClick={onClose}><X size={18} /></button>
      </div>
      <div className="stack">
        <p className="eyebrow">Pilihan cepat</p>
        <div className="preset-chips">
          {presets.map((p) => (
            <button key={p.key} type="button" className="preset-chip" aria-pressed={p.from === from && p.to === to} onClick={() => { setFrom(p.from); setTo(p.to); }}>{p.label}</button>
          ))}
        </div>
      </div>
      <div className="grid-2 keep">
        <div className="field">
          <label className="label" htmlFor="r-dari">Dari tanggal</label>
          <DateInput id="r-dari" className="input" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="r-sampai">Sampai tanggal</label>
          <DateInput id="r-sampai" className="input" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {error ? (
        <p className="error-text" role="alert">{error}</p>
      ) : (
        <p className="range-summary">
          <strong>{preview.progress.days} hari</strong> ({rangeLabel(preview.current)}), grafik {preview.unit === "days" ? "per hari" : "per minggu"}.
          <br />Dibandingkan dengan {preview.previous.partial ? `${preview.progress.day} hari pertama periode sebelumnya (rentang ini masih berjalan)` : `${preview.progress.days} hari sebelumnya`}: {rangeLabel(preview.previous)}.
        </p>
      )}
      <div className="modal-actions">
        <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
        <button type="button" className="btn btn-primary" disabled={!!error} onClick={() => onApply(from, to)}>Terapkan</button>
      </div>
    </Modal>
  );
}
