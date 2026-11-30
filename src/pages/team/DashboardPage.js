// /tim/dashboard — BOD dan admin: ringkasan semua divisi.
// Tahap 1 (fondasi peran): angka Tim Desain yang sudah ada + tempat untuk Prodev. Dashboard lengkap menyusul di tahap 4.

import React from "react";
import { Link, useOutletContext } from "react-router-dom";
import { daysBetween, isOverdue } from "../../lib/dates";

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
          <p className="empty-box">Ringkasan Prodev (produk per kondisi, produk yang terlalu lama di satu tahap, kelengkapan katalog) tampil setelah modul Pengembangan dan Katalog selesai.</p>
        </section>
      </div>
      <p className="hint">Tahap 1: dashboard ini baru berisi angka dasar. Perbandingan periode, kinerja per orang, dan daftar yang perlu perhatian menyusul di tahap 4.</p>
    </>
  );
}
