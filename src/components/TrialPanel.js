// Panel uji coba (17 Des 2026): menemani langkah "Uji coba dari awal sampai akhir" dari halaman ke halaman,
// supaya tidak perlu bolak-balik membuka Panduan. Mengambang di pojok kanan bawah (HP: di atas menu bawah),
// bisa diperkecil menjadi tombol "Uji coba 3/13" atau ditutup. Langkah terakhir diingat per akun (lib/trial.js).
// Tidak menahan klik apa pun di halaman; pengguna tetap bebas mengklik.

import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, ChevronDown, ExternalLink, FlaskConical, X } from "lucide-react";
import { TRIAL_STEPS, TRIAL_WHO, useTrial, writeTrial } from "../lib/trial";

export default function TrialPanel({ email }) {
  const t = useTrial(email);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!t.open) return null;
  const total = TRIAL_STEPS.length;
  const s = TRIAL_STEPS[t.step];
  const set = (patch) => writeTrial(email, { ...t, ...patch });
  const last = t.step === total - 1;

  if (t.min) {
    return (
      <button type="button" className="trial-pill" onClick={() => set({ min: false })} aria-label={`Buka panel uji coba, langkah ${t.step + 1} dari ${total}`}>
        <FlaskConical size={16} aria-hidden="true" /> Uji coba {t.step + 1}/{total}
      </button>
    );
  }

  const here = s.path && (pathname === s.path || (s.path !== "/tim" && pathname.startsWith(`${s.path}/`)));
  return (
    <section className="trial-panel" aria-label="Panel uji coba" aria-live="polite">
      <div className="trial-head">
        <span className="trial-count"><FlaskConical size={15} aria-hidden="true" /> Uji coba · Langkah {t.step + 1} dari {total}</span>
        <span className="row" style={{ gap: 2 }}>
          <button type="button" className="icon-btn icon-btn-plain" onClick={() => set({ min: true })} aria-label="Perkecil panel uji coba" title="Perkecil"><ChevronDown size={18} /></button>
          <button type="button" className="icon-btn icon-btn-plain" onClick={() => set({ open: false })} aria-label="Tutup panel uji coba" title="Tutup (langkah terakhir diingat)"><X size={18} /></button>
        </span>
      </div>
      <span className="trial-progress" aria-hidden="true"><i style={{ width: `${((t.step + 1) / total) * 100}%` }} /></span>
      <span className="trial-who">Dilakukan: {TRIAL_WHO[s.who]}</span>
      <h2 className="trial-title">{s.title}</h2>
      <p className="trial-text">{s.text}</p>
      {s.path && !here && (
        <button type="button" className="btn btn-secondary btn-sm trial-open" onClick={() => navigate(s.path)}>
          <ExternalLink size={14} aria-hidden="true" /> Buka halaman
        </button>
      )}
      <div className="trial-foot">
        <button type="button" className="btn btn-secondary btn-sm" disabled={t.step === 0} onClick={() => set({ step: t.step - 1 })}>
          <ArrowLeft size={14} aria-hidden="true" /> Kembali
        </button>
        {last ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => writeTrial(email, { open: false, min: false, step: 0 })}>
            <Check size={14} aria-hidden="true" /> Selesai
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => set({ step: t.step + 1 })}>
            Sudah, lanjut <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
