// Tugas saya › "Dari Infarm 360" (28 Des 2026, mockup disetujui 24 Des 2026): kemajuan dan deadline, tanpa nama yang dinilai. Tidak ada tombol selesai/ubah/hapus: statusnya hanya berubah dari Infarm 360.
import React from "react";
import { Check, ExternalLink, Lock, TriangleAlert } from "lucide-react";
import { dueOf, isStale, progressOf } from "../data/infarm360";
import { fmtDayShort, toYMD } from "../lib/dates";

function whenText(iso) {
  const d = new Date(iso);
  return `${fmtDayShort(toYMD(d))}, ${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function Infarm360({ row }) {
  if (!row) return null;
  const due = dueOf(row);
  const progress = progressOf(row);
  return (
    <section className="card i360" aria-labelledby="i360-h">
      <div className="i360-head">
        <h2 id="i360-h">Dari Infarm 360</h2>
        <span className="i360-lock"><Lock size={13} aria-hidden="true" /> Hanya terlihat oleh Anda</span>
      </div>
      <div className="i360-body">
        <span className="i360-mark" aria-hidden="true">
          {row.done ? <Check size={18} /> : <img src="/logo-infarm.png" alt="" />}
        </span>
        <div className="i360-text">
          <strong>Isi penilaian 360° {row.period}</strong>
          <span className="small muted">{progress.text}</span>
          {progress.pct !== null && <span className="i360-bar" aria-hidden="true"><i style={{ width: `${progress.pct}%` }} /></span>}
        </div>
        {due.text && <strong className={`i360-due ${due.tone}`}>{due.text}</strong>}
        <a className={`btn ${row.done ? "btn-outline" : "btn-primary"} i360-open`} href={row.url} target="_blank" rel="noopener noreferrer">
          Buka Infarm 360 <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
      {isStale(row.sent_at) && (
        <p className="i360-stale"><TriangleAlert size={15} aria-hidden="true" /> <span>Terakhir diperbarui {whenText(row.sent_at)}. Status terbaru ada di Infarm 360.</span></p>
      )}
    </section>
  );
}
