// /tim/dashboard — BOD dan admin: ringkasan semua divisi.
// MD-1/MD-2: angka dasar Tim Desain dan Prodev (per kondisi). Dashboard lengkap menyusul di tahap MD-4.

import React from "react";
import { Link, useOutletContext } from "react-router-dom";
import { daysBetween, isOverdue } from "../../lib/dates";
import { useProdev } from "../../data/useProdev";
import { CONDITION_ORDER, CONDITIONS } from "../../data/prodevModel";

// Produk dianggap "terlalu lama di satu tahap" setelah sekian hari (berjalan/tertahan).
const STUCK_DAYS = 14;

const FINISH_WINDOW_DAYS = 30;

function Stat({ label, value, tone }) {
  return (
    <div className={`dash-stat ${tone || ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default function DashboardPage() {
  const { tasks } = useOutletContext();
  const { projects } = useProdev();
  const stuck = projects.filter((p) => (p.condition === "berjalan" || p.condition === "tertahan") && p.stageSince && daysBetween(p.stageSince, new Date()) > STUCK_DAYS).length;
  const recent = (t) => t.finishedAt && daysBetween(t.finishedAt, new Date()) < FINISH_WINDOW_DAYS;
  const count = (fn) => tasks.filter(fn).length;

  return (
    <>
      <h1 className="h-page">Kinerja semua divisi</h1>
      <div className="dash-grid">
        <section className="card card-pad-lg stack" aria-labelledby="dash-desain">
          <div className="row-between">
            <span className="row" style={{ gap: 8 }}>
              <span className="tag tag-category">Tim Desain</span>
              <h2 id="dash-desain" className="h-section">Desain</h2>
            </span>
            <Link to="/tim/analitik" className="small" style={{ fontWeight: 600 }}>Buka analitik lengkap</Link>
          </div>
          <div className="dash-stats">
            <Stat label="Request" value={count((t) => t.status === "request")} />
            <Stat label="On Progress" value={count((t) => t.status === "on_progress")} />
            <Stat label="Delay" value={count((t) => t.status === "delay")} />
            <Stat label="Terlambat" value={count(isOverdue)} tone="late" />
            <Stat label={`Selesai ${FINISH_WINDOW_DAYS} hari`} value={count((t) => t.status === "finish" && recent(t))} />
          </div>
        </section>

        <section className="card card-pad-lg stack" aria-labelledby="dash-prodev">
          <div className="row-between">
            <span className="row" style={{ gap: 8 }}>
              <span className="tag tag-prodev">Product Development</span>
              <h2 id="dash-prodev" className="h-section">Prodev</h2>
            </span>
            <Link to="/tim/pengembangan" className="small" style={{ fontWeight: 600 }}>Buka Pengembangan</Link>
          </div>
          <div className="dash-stats">
            {CONDITION_ORDER.map((c) => <Stat key={c} label={CONDITIONS[c].label} value={projects.filter((p) => p.condition === c).length} />)}
            <Stat label={`Lebih dari ${STUCK_DAYS} hari di satu tahap`} value={stuck} tone={stuck ? "late" : ""} />
          </div>
        </section>
      </div>
      <p className="hint">Dashboard ini baru berisi angka dasar. Perbandingan periode, kinerja per orang, kelengkapan katalog, dan daftar yang perlu perhatian menyusul di tahap berikutnya.</p>
    </>
  );
}
