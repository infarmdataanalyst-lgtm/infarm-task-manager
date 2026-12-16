// Lonceng notifikasi di header (9 Des 2026, mockup Page 6 nomor 4): angka merah = belum dibaca, panel berisi kumpulan
// notifikasi (Belum dibaca · Semua · Komentar · Bantuan). Klik satu notifikasi membuka kartunya (dan menandai dibaca).
import React, { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, CircleAlert, Hand, Inbox, MessageSquare, ArrowLeftRight, ShieldAlert, UserRound, X } from "lucide-react";

// 21.23 (16 Des 2026): ikon jenis dalam lingkaran netral; warna ikon mengikuti jenis (bukan latar berwarna).
const KIND = {
  komentar: { icon: MessageSquare, bg: "#00843b" },
  bantuan: { icon: Hand, bg: "#b45309" },
  pic: { icon: UserRound, bg: "#166534" },
  pindah: { icon: ArrowLeftRight, bg: "#6b4e3d" },
  tutup: { icon: CircleAlert, bg: "#be123c" },
  request: { icon: Inbox, bg: "#00843b" },
  pengaturan: { icon: ShieldAlert, bg: "#b45309" },
};
const TABS = [["unread", "Belum dibaca"], ["all", "Semua"], ["request", "Request desain"], ["komentar", "Komentar"], ["bantuan", "Bantuan"], ["pengaturan", "Pengaturan"]];
const STEP = 20;

const dayLabel = (iso) => {
  const d = new Date(iso);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  if (d >= start) return "Hari ini";
  if (d >= new Date(start.getTime() - 864e5)) return "Kemarin";
  return "Lebih lama";
};
const timeLabel = (iso) => {
  const d = new Date(iso);
  const t = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const lbl = dayLabel(iso);
  return lbl === "Hari ini" ? t : lbl === "Kemarin" ? `Kemarin ${t}` : `${d.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} ${t}`;
};

export default function NotificationBell({ items, onOpen, onMarkAll }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("unread");
  const [limit, setLimit] = useState(STEP);
  const ref = useRef(null);
  const unread = items.filter((n) => n.unread).length;
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  // 30 hari terakhir (disaring di buildNotifications), 20 baris pertama lalu "Tampilkan lebih banyak" (16.9).
  const filtered = items.filter((n) => (tab === "unread" ? n.unread : tab === "all" ? true : n.kind === tab));
  const shown = filtered.slice(0, limit);
  const tabs = TABS.filter(([k]) => (k !== "request" && k !== "pengaturan") || items.some((n) => n.kind === k));
  let lastGroup = null;
  return (
    <div ref={ref} className="notif-wrap">
      <button type="button" className="notif-btn" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={19} aria-hidden="true" />
        {unread > 0 && <span className="notif-count" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifikasi">
          <div className="notif-head">
            <strong>Notifikasi</strong>
            {unread > 0 && <button type="button" className="link-btn notif-markall-top hide-mobile" onClick={() => onMarkAll(items.filter((n) => n.unread))}>Tandai semua dibaca</button>}
            <button type="button" className="icon-btn icon-btn-plain show-mobile" aria-label="Tutup notifikasi" onClick={() => setOpen(false)}><X size={16} /></button>
          </div>
          <div className="notif-tabs" role="tablist">
            {tabs.map(([k, label]) => {
              const n = k === "unread" ? unread : k === "request" ? items.filter((x) => x.kind === "request" && x.unread).length : 0;
              return (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); setLimit(STEP); }}>
                {label}{n ? ` ${n}` : ""}
              </button>
              );
            })}
          </div>
          {/* 14 Des 2026: dipisah dari baris judul supaya tidak menimpa tombol tutup di HP. */}
          {unread > 0 && (
            <div className="notif-markall show-mobile">
              <button type="button" className="btn btn-text btn-sm" onClick={() => onMarkAll(items.filter((n) => n.unread))}><CheckCheck size={15} aria-hidden="true" /> Tandai semua dibaca</button>
            </div>
          )}
          <div className="notif-list">
            {!shown.length && <p className="small muted" style={{ padding: 16, margin: 0 }}>{tab === "unread" ? "Tidak ada notifikasi baru." : "Belum ada notifikasi."}</p>}
            {shown.map((n) => {
              const k = KIND[n.kind] || KIND.pindah;
              const Icon = k.icon;
              const g = dayLabel(n.createdAt);
              const header = g !== lastGroup ? <div className="notif-group">{g}</div> : null;
              lastGroup = g;
              return (
                <React.Fragment key={n.id}>
                  {header}
                  <button type="button" className={`notif-item ${n.unread ? "unread" : ""}`} onClick={() => { setOpen(false); onOpen(n); }}>
                    <span className="notif-icon" style={{ color: k.bg }} aria-hidden="true"><Icon size={15} /></span>
                    <span className="notif-body">
                      <span><strong>{n.actor || "Seseorang"}</strong> {n.text}</span>
                      <span className="small"><strong>{n.card.title}</strong>{n.board?.name ? ` · ${n.board.name}` : ""}</span>
                      {n.quote && <span className="notif-quote">"{n.quote.length > 140 ? `${n.quote.slice(0, 140)}…` : n.quote}"</span>}
                      <span className="notif-time">{timeLabel(n.createdAt)}</span>
                    </span>
                    {n.unread && <span className="notif-dot" role="img" aria-label="Belum dibaca" />}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
          <div className="notif-foot small muted">
            <span>30 hari terakhir</span>
            {filtered.length > shown.length && <button type="button" className="btn btn-text btn-sm" onClick={() => setLimit(limit + STEP)}>Tampilkan lebih banyak ({filtered.length - shown.length})</button>}
          </div>
        </div>
      )}
    </div>
  );
}
