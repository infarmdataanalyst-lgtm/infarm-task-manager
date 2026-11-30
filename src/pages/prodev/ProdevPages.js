// /tim/pengembangan dan /tim/katalog — modul Tim Prodev.
// Tahap 1 (fondasi peran) hanya menyiapkan halaman dan menunya. Isinya dibangun di tahap 2 (Pengembangan)
// dan tahap 3 (Katalog), mengikuti mockup: https://claude.ai/artifact/Mu6ctnNHMvfRC7zGxKNo8G

import React from "react";
import { useOutletContext } from "react-router-dom";
import { BookOpen, FlaskConical } from "lucide-react";

function Placeholder({ icon: Icon, title, children }) {
  const { readOnly, member } = useOutletContext();
  return (
    <section className="card card-pad-lg stack" aria-labelledby="prodev-title" style={{ maxWidth: 760 }}>
      <span className="row" style={{ gap: 10 }}>
        <span className="prodev-icon"><Icon size={20} aria-hidden="true" /></span>
        <h1 id="prodev-title" className="h-page">{title}</h1>
      </span>
      <p style={{ color: "var(--zinc-700)" }}>{children}</p>
      {member.role === "bod" && readOnly && <p className="hint">Sebagai BOD, halaman ini nanti hanya bisa dilihat, tidak diubah.</p>}
    </section>
  );
}

export function DevelopmentPage() {
  return (
    <Placeholder icon={FlaskConical} title="Pengembangan">
      Daftar produk yang sedang dikembangkan, tahap dan kondisinya, PIC, serta catatan perjalanan produk akan tampil di sini (tahap 2).
    </Placeholder>
  );
}

export function CatalogPage() {
  return (
    <Placeholder icon={BookOpen} title="Katalog produk">
      Product knowledge per produk induk dan daftar SKU-nya akan tampil di sini (tahap 3).
    </Placeholder>
  );
}
