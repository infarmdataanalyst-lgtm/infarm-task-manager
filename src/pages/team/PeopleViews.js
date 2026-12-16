// Tampilan kinerja pegawai (10 Des 2026, mockup Page 9 nomor 9.5A Kartu dan 9.5B Peta) + grafik kecil yang dipakai Dashboard dan profil orang.
// Kartu = satu kartu per orang; Peta = satu baris per orang dengan kotak per minggu. Dashboard memilih otomatis (Peta bila lebih dari PETA_FROM orang),
// bisa diganti lewat tombol Kartu | Peta (diingat per akun); di HP selalu Kartu.

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "../../components/ui";
import { GROUPS } from "../../data/boardModel";
import { STATUS, doneText, fmtLoad, OVERLOAD, personPath } from "../../lib/people";

export const GROUP_COLOR = { belum: "#a1a1aa", berjalan: "#00843b", tertahan: "#d97706", selesai: "#14532d" };

// Grafik garis kecil. values: angka atau null (belum ada data).
export function Spark({ values, color = "#00843b", width = 110, height = 28, max, label }) {
  const pts = values.map((v, i) => (v === null || v === undefined ? null : [i, v])).filter(Boolean);
  if (!pts.length) return <span className="small muted">belum ada</span>;
  const top = max || Math.max(1, ...pts.map(([, v]) => v));
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  const xy = pts.map(([i, v]) => [i * step, height - 3 - ((height - 6) * v) / top]);
  const last = xy[xy.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label || `Tren: ${values.map((v) => (v === null ? "-" : v)).join(", ")}`} className="spark">
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" points={xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} />
      <circle cx={last[0]} cy={last[1]} r="3" fill={color} />
    </svg>
  );
}

// Batang status bertumpuk. parts: [{ label, n, group }].
export function StackBar({ parts }) {
  const total = parts.reduce((s, p) => s + p.n, 0);
  if (!total) return <div className="pg-bar pg-bar-empty" aria-label="Belum ada pekerjaan" />;
  return (
    <div className="pg-bar" role="img" aria-label={parts.filter((p) => p.n).map((p) => `${p.label} ${p.n}`).join(", ")}>
      {parts.filter((p) => p.n).map((p) => <span key={p.label} title={`${p.label}: ${p.n}`} style={{ width: `${(p.n / total) * 100}%`, background: GROUP_COLOR[p.group] }} />)}
    </div>
  );
}

export function StatusPill({ status }) {
  const s = STATUS[status];
  return <span className={`cond-badge pg-status-${status}`}>{s.label}</span>;
}

// Lebar HP (≤ 720px): Dashboard selalu memakai Kartu.
export function useIsPhone() {
  const q = "(max-width: 720px)";
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia?.(q).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(q);
    if (!mq) return undefined;
    const on = () => setPhone(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return !!phone;
}

const teamNames = (p) => p.teams.map((t) => t.name).join(" · ");

export function PeopleCards({ stats }) {
  return (
    <div className="pg-grid">
      {stats.map((s) => (
        <Link key={s.person.email} to={personPath(s.person.name, window.location.search)} className="card pg-card">
          <span className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
            <Avatar name={s.person.name} email={s.person.email} color={s.person.color} size={34} />
            <span className="grow" style={{ minWidth: 0 }}>
              <strong className="pg-name">{s.person.name}</strong>
              <span className="small muted pg-teams">{teamNames(s.person)}</span>
            </span>
            <StatusPill status={s.status} />
          </span>
          {/* 12 Des 2026 (masukan pemilik proyek): empat kotak dengan judul, angka besar, dan keterangan satu baris supaya tiap angka jelas artinya. */}
          <span className="pg-facts">
            <span className="pg-fact" title={doneText(s.activeParts, "tidak ada")}>
              <span className="pg-fact-label">Sedang dikerjakan</span>
              <strong className="pg-fact-num">{s.active}</strong>
              <span className="pg-fact-sub">{s.active ? doneText(s.activeParts, "tidak ada") : "tidak ada"}</span>
            </span>
            <span className="pg-fact">
              <span className="pg-fact-label">Terlambat</span>
              <strong className={`pg-fact-num ${s.late ? "pg-late" : ""}`}>{s.late}</strong>
              <span className="pg-fact-sub">lewat deadline/target</span>
            </span>
            <span className="pg-fact">
              <span className="pg-fact-label">Dikerjakan bersamaan</span>
              <span className="pg-gauge"><strong className="pg-fact-num">{s.concurrentNow}</strong><span><span style={{ width: `${Math.min(100, (s.concurrentNow / (OVERLOAD + 1)) * 100)}%`, background: s.status === "beban" ? "#b91c1c" : s.concurrentNow >= OVERLOAD - 1 ? "#d97706" : "#00843b" }} /></span></span>
              <span className="pg-fact-sub" title="Rata-rata pekerjaan yang dipegang bersamaan per hari kerja pada periode ini">rata-rata {fmtLoad(s.loadAvg)} per hari</span>
            </span>
            <span className="pg-fact" title={doneText(s.done)}>
              <span className="pg-fact-label">Selesai pada periode</span>
              <strong className="pg-fact-num">{s.done.task + s.done.kartu + s.done.subtask}</strong>
              <span className="pg-fact-sub" title={s.withDeadline ? `${s.onTime} dari ${s.withDeadline} yang punya deadline selesai tepat waktu` : undefined}>{s.withDeadline ? `${s.onTimePct}% tepat waktu` : "tanpa deadline"}</span>
            </span>
          </span>
          <span className="row-between pg-foot">
            <span className="small muted">Selesai per minggu, 8 minggu terakhir</span>
            <Spark values={s.weekly} width={120} height={26} />
          </span>
        </Link>
      ))}
    </div>
  );
}

export function PeopleMap({ stats, weeks }) {
  const max = Math.max(1, ...stats.flatMap((s) => s.weekly.filter((v) => v !== null)));
  const groups = [];
  stats.forEach((s) => {
    const div = s.person.teams[0]?.divisionName || "";
    let g = groups.find((x) => x.div === div);
    if (!g) groups.push((g = { div, rows: [] }));
    g.rows.push(s);
  });
  const label = (w) => w.from.toLocaleDateString("id-ID", { day: "numeric", month: "numeric" });
  return (
    <div className="table-scroll">
      {groups.map((g) => (
        <table key={g.div} className="data-table pg-map">
          <caption className="pg-map-div">{g.div}</caption>
          <thead>
            <tr>
              <th scope="col" style={{ width: "22%" }}>Pegawai</th>
              {weeks.map((w) => <th key={w.from.toISOString()} scope="col" className="pg-wk" style={{ width: "6.5%" }}>{label(w)}</th>)}
              <th scope="col" className="pg-num" style={{ width: "8%" }}>Pegangan</th>
              <th scope="col" className="pg-num" style={{ width: "8%" }}>Terlambat</th>
              <th scope="col" style={{ width: "10%" }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {g.rows.map((s) => (
              <tr key={s.person.email}>
                <th scope="row">
                  <Link to={personPath(s.person.name, window.location.search)} className="row pg-map-name" style={{ gap: 8, flexWrap: "nowrap" }}>
                    <Avatar name={s.person.name} email={s.person.email} color={s.person.color} size={26} />
                    <span style={{ minWidth: 0 }}><strong>{s.person.name}</strong><span className="small muted pg-teams">{teamNames(s.person)}</span></span>
                  </Link>
                </th>
                {s.weekly.map((v, i) => {
                  if (v === null) return <td key={i}><span className="pg-cell pg-cell-none" title="Belum ada data" aria-label="belum ada data" /></td>;
                  const a = v / max;
                  return <td key={i}><span className="pg-cell" title={`Minggu ${label(weeks[i])}: ${v} selesai`} style={{ background: `rgba(0, 132, 59, ${(0.1 + 0.85 * a).toFixed(2)})`, color: a > 0.5 ? "#fff" : "#14532d" }}>{v}</span></td>;
                })}
                <td className="pg-num"><strong>{s.active}</strong></td>
                <td className="pg-num"><strong className={s.late ? "pg-late" : ""}>{s.late}</strong></td>
                <td><StatusPill status={s.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}

export const GROUP_LEGEND = ["belum", "berjalan", "tertahan", "selesai"].map((g) => ({ group: g, label: GROUPS[g].label }));
