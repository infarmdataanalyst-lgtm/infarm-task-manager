import React from "react";

// Bagian Dashboard (15 Des 2026): tiap bagian (Ringkasan, Kinerja tim/divisi, Kinerja pegawai, Perlu perhatian) punya judul besar,
// satu kalimat penjelasan, dan garis pemisah, supaya informasi yang berbeda tidak tampak sebagai satu kesatuan.
export function PartHead({ id, title, desc, right = null, className = "" }) {
  return (
    <header className={`dh-part-head ${className}`}>
      <div style={{ minWidth: 0 }}>
        <h2 id={id} className="dh-part-title">{title}</h2>
        {desc && <p className="small muted">{desc}</p>}
      </div>
      {right}
    </header>
  );
}
export function DashPart({ id, title, desc, right, first = false, children }) {
  return (
    <section className="dh-part" aria-labelledby={id}>
      <PartHead id={id} title={title} desc={desc} right={right} className={first ? "first" : ""} />
      {children}
    </section>
  );
}
