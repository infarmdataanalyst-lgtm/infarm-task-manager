// /tim/kanban-semua — Kanban semua tim dalam satu halaman (BOD, admin). 8 Des 2026.
// Ringkas per tim; "Buka board" membuka kanban lengkap. Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3
// (artboard "Kanban: menu pilih tim + semua tim dalam satu halaman"). Tim baru (Content Creator, Sales, ...) menyusul
// setelah struktur divisi › tim dibangun.

import React, { useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { useNow } from "../../components/ui";
import { STATUS } from "../../config";
import { daysBetween, daysLate, fmtDayShort, fmtShort, isOverdue } from "../../lib/dates";
import { useProdev } from "../../data/useProdev";
import { CONDITION_ORDER, CONDITIONS, stageIndex, stageTimeline } from "../../data/prodevModel";

const STUCK_DAYS = 21;
const FINISH_DAYS = 30;
const COLS = [
  { key: "request", bg: "#f8fafc" },
  { key: "on_progress", bg: "#faf6f1" },
  { key: "delay", bg: "var(--amber-50)" },
  { key: "finish", bg: "var(--brand-surface)" },
];
const CELL = {
  done: { background: "var(--brand-surface)", border: "1px solid var(--brand-light)", color: "#3b4a2e" },
  todo: { background: "#fff", border: "1px dashed #a1a1aa", color: "var(--zinc-700)" },
  berjalan: { background: "var(--brand-primary)", color: "#fff" },
  tertahan: { background: "#fff7ed", border: "1px solid #c2410c", color: "#9a3412" },
};

export default function AllTeamsPage() {
  const { tasks } = useOutletContext();
  const { projects } = useProdev();
  const navigate = useNavigate();
  const now = useNow(60000);
  const [attention, setAttention] = useState(false);

  const design = useMemo(() => COLS.map((c) => {
    let list = tasks.filter((t) => t.status === c.key);
    if (c.key === "finish") {
      list = list.filter((t) => t.finishedAt && daysBetween(t.finishedAt, now) < FINISH_DAYS).sort((a, b) => new Date(b.finishedAt) - new Date(a.finishedAt));
    } else {
      list = list.sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
    }
    const total = list.length;
    if (attention) list = list.filter((t) => isOverdue(t) || t.status === "delay");
    return { ...c, total, shown: list.slice(0, 2), rest: list.length - Math.min(2, list.length) };
  }), [tasks, attention, now]);
  const active = tasks.filter((t) => t.status !== "finish").length;
  const late = tasks.filter(isOverdue).length;

  const counts = Object.fromEntries(CONDITION_ORDER.map((c) => [c, projects.filter((p) => p.condition === c).length]));
  const days = (p) => (p.stageSince ? Math.max(0, daysBetween(p.stageSince, now)) : 0);
  const open = projects.filter((p) => p.condition === "berjalan" || p.condition === "tertahan");
  const pool = attention ? open.filter((p) => p.condition === "tertahan" || days(p) > STUCK_DAYS) : open;
  const topProducts = [...pool].sort((a, b) => days(b) - days(a)).slice(0, 4);

  return (
    <>
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <span className="eyebrow">Kanban · semua tim</span>
          <h1 className="h-page" style={{ margin: 0 }}>Semua kanban dalam satu halaman</h1>
          <p className="small muted" style={{ margin: 0 }}>Ringkas per tim. Klik kartu atau "Buka board" untuk kanban lengkap.</p>
        </div>
        <button type="button" className={`btn ${attention ? "btn-secondary" : "btn-neutral"}`} aria-pressed={attention} onClick={() => setAttention(!attention)}
          style={attention ? { color: "#c2410c", borderColor: "#c2410c" } : undefined}>
          Hanya yang perlu perhatian
        </button>
      </div>

      <section className="card card-pad-lg ks-section" aria-labelledby="ks-desain">
        <div className="ks-head">
          <span className="row" style={{ gap: 10, alignItems: "baseline" }}>
            <span className="eyebrow">Marketing</span>
            <h2 id="ks-desain" className="h-section" style={{ margin: 0 }}>Tim Desain</h2>
            <span className="small muted">{active} task aktif · {late} terlambat</span>
          </span>
          <Link to="/tim" className="btn btn-secondary btn-sm">Buka board Desain</Link>
        </div>
        <div className="ks-cols">
          {design.map((c) => (
            <div key={c.key} className="ks-col" style={{ background: c.bg }}>
              <div className="row-between">
                <strong>{STATUS[c.key]?.label}{c.key === "finish" ? ` (${FINISH_DAYS} hari)` : ""}</strong>
                <span className="cond-badge" style={{ background: "#fff", border: "1px solid var(--zinc-200)" }}>{c.total}</span>
              </div>
              {c.shown.map((t) => (
                <button key={t.id} type="button" className={`ks-card ${isOverdue(t) ? "late" : ""}`} onClick={() => navigate(`/tim/task/${t.id}`)}>
                  <span style={{ fontWeight: 500 }}>{t.title}</span>
                  <span className="small muted">
                    {t.pic || "Belum ada PIC"} · {c.key === "finish" ? `selesai ${fmtShort(t.finishedAt)}` : isOverdue(t) ? `terlambat ${daysLate(t)} hari` : t.dueDate ? fmtDayShort(t.dueDate) : "tanpa deadline"}
                  </span>
                </button>
              ))}
              {c.shown.length === 0 && <span className="small muted">{attention ? "Tidak ada yang perlu perhatian" : "Kosong"}</span>}
              {c.rest > 0 && <span className="small muted">+{c.rest} lainnya</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="card card-pad-lg ks-section" aria-labelledby="ks-prodev">
        <div className="ks-head">
          <span className="row" style={{ gap: 10, alignItems: "baseline" }}>
            <span className="eyebrow">Product Development</span>
            <h2 id="ks-prodev" className="h-section" style={{ margin: 0 }}>Tim Prodev</h2>
            <span className="small muted">kolom mengikuti tahapan tiap produk</span>
          </span>
          <Link to="/tim/pengembangan" className="btn btn-secondary btn-sm">Buka Kanban Prodev</Link>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {CONDITION_ORDER.map((c) => <span key={c} className={`cond-badge cond-${c}`} style={{ fontSize: 13, padding: "5px 12px" }}>{CONDITIONS[c].label} {counts[c]}</span>)}
        </div>
        {topProducts.map((p) => (
          <button key={p.id} type="button" className="ks-prow" onClick={() => navigate(`/tim/pengembangan/${p.id}`)}>
            <span className="stack" style={{ width: 250, flex: "none", gap: 3 }}>
              <strong style={{ fontFamily: "var(--font-heading)", fontSize: 14 }}>{p.name}</strong>
              <span className="small muted">{CONDITIONS[p.condition].label} · {p.stages[stageIndex(p)]} · {days(p)} hari</span>
            </span>
            <span className="ks-mini" aria-label={`Tahap ${stageIndex(p) + 1} dari ${p.stages.length}`}>
              {stageTimeline(p).map((s, i) => (
                <span key={s.name} title={s.name} style={s.state === "current" ? CELL[p.condition] : CELL[s.state]}>{i + 1}</span>
              ))}
            </span>
          </button>
        ))}
        {topProducts.length === 0 && <p className="muted" style={{ margin: 0 }}>{attention ? "Tidak ada produk yang tertahan atau terlalu lama di satu tahap." : "Belum ada produk yang sedang dikembangkan."}</p>}
        {pool.length > topProducts.length && (
          <span className="small muted">Menampilkan {topProducts.length} produk yang paling lama di tahapnya. {pool.length - topProducts.length} lainnya ada di Kanban Prodev.</span>
        )}
      </section>

      <p className="small muted" style={{ margin: 0 }}>Tim lain (mis. Content Creator, Sales) akan muncul di halaman ini setelah struktur divisi dan tim dibuat.</p>
    </>
  );
}
