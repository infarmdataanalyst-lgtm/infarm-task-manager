// Komponen kecil yang dipakai di banyak halaman.

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ChevronDown, ChevronLeft, ChevronRight, Clock, ExternalLink, FileText, FolderOpen, Link as LinkIcon, Lock, X } from "lucide-react";
import { ATTACHMENT_RETENTION_DAYS, STATUS, STORAGE_MODE } from "../config";
import { displayUrl } from "../lib/links";
import { fmtBytes } from "../lib/images";
import { fmtLongDate } from "../lib/dates";
import { driveLink } from "../data/taskModel";
import { identityOf, initialsOf } from "../lib/identity";

// heading (opsional): judul halaman board { division, team, switcher } menggantikan subjudul; "Infarm Task Manager" mengecil di atasnya.
// 9 Des 2026 sore (mockup Page 7 nomor 7.C): ikon (i) deskripsi board dihapus; klik judul = ganti tim (switcher = [{ label, items: [{ to, label, active }] }]).
// nav (opsional): menu utama di header hijau (desktop; HP memakai menu bawah).
// Judul "Divisi › Tim" yang panjang diperkecil supaya muat di slot judul header yang lebarnya tetap (16 Des 2026).
const headingSize = (h) => { const n = (h.division || "").length + (h.team || "").length; return n > 30 ? " xlong" : n > 24 ? " long" : ""; };

function HeadingSwitcher({ title, heading }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const canSwitch = heading.switcher?.some((g) => g.items.length) && heading.switcher.reduce((n, g) => n + g.items.length, 0) > 1;
  const text = (
    <span className="brand-text">
      <span className="brand-sub brand-app">{title}</span>
      <span className={`brand-title brand-heading${headingSize(heading)}`} title={heading.division ? `${heading.division} › ${heading.team}` : undefined}>
        <span className="brand-heading-text">{heading.division && <span className="brand-div">{heading.division} <span className="brand-sep" aria-hidden="true">›</span> </span>}{heading.team}</span>
        {canSwitch && <span className="brand-switch" aria-hidden="true"><ChevronDown size={15} /></span>}
      </span>
    </span>
  );
  if (!canSwitch) return text;
  return (
    <div ref={ref} className="brand-switcher">
      <button type="button" className="brand-switch-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`Ganti tim (sekarang ${heading.team})`} onClick={() => setOpen(!open)}>
        {text}
      </button>
      {open && (
        <div className="menu switch-menu" role="menu">
          {heading.switcher.filter((g) => g.items.length).map((g) => (
            <div key={g.label} className="switch-group">
              <span className="switch-group-label">{g.label}</span>
              {g.items.map((it) => (
                <Link key={it.to} to={it.to} role="menuitem" className={`menu-item ${it.active ? "active" : ""}`} aria-current={it.active ? "page" : undefined} onClick={() => setOpen(false)}>{it.label}</Link>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// classic: header board Desain seperti production (nama akun, label tombol, dan jam lengkap tampil).
export function AppHeader({ title, subtitle, eyebrow, heading, nav, to = "/", narrow = false, center, classic = false, children }) {
  return (
    <header className={`app-header ${classic ? "classic" : ""}`}>
      <div className={`container ${narrow ? "container-narrow" : ""}`}>
        <Link to={to} className="brand" aria-label={heading ? "Halaman utama" : undefined}>
          <span className="brand-logo">
            <img src="/logo-infarm.png" alt="Logo Infarm" />
          </span>
          {!heading && (
            <span style={{ minWidth: 0 }}>
              {eyebrow && <span className="brand-eyebrow">{eyebrow}</span>}
              <span className="brand-title">{title}</span>
              {subtitle && <span className="brand-sub">{subtitle}</span>}
            </span>
          )}
        </Link>
        {heading && <div className="brand-slot"><HeadingSwitcher title={title} heading={heading} /></div>}
        {nav}
        {center}
        {children && <div className="header-actions">{children}</div>}
      </div>
    </header>
  );
}

// Peringatan selama data masih di localStorage (sebelum Supabase diatur).
export function LocalModeBanner() {
  if (STORAGE_MODE !== "local") return null;
  return (
    <p className="local-banner" role="note">
      Mode uji coba: data tersimpan di browser ini saja dan login memakai akun tiruan. Atur variabel Supabase di Vercel untuk
      memakai database bersama dan login Google.
    </p>
  );
}

export const StatusBadge = ({ status }) => <span className={`badge badge-${status}`}>{STATUS[status]?.label}</span>;

// Akun nonaktif (12 Des 2026, catatan uji G5): nama PIC disimpan sebagai teks, jadi kartu milik akun nonaktif tetap ada.
// TeamLayout mengisi daftar nama nonaktif setiap render; InactiveTag dan nameLabel menandainya di kartu, detail, dan pilihan PIC.
let INACTIVE = new Set();
export function setInactiveNames(names) { INACTIVE = new Set(names); }
export const isInactiveName = (name) => !!name && INACTIVE.has(name);
export const nameLabel = (name) => (isInactiveName(name) ? `${name} (nonaktif)` : name);
export function InactiveTag({ name }) {
  if (!isInactiveName(name)) return null;
  return <span className="tag inactive-tag" title="Akun ini sudah dinonaktifkan dan tidak bisa masuk. Ganti PIC bila pekerjaan masih berjalan.">nonaktif</span>;
}

// Avatar (16.2): foto akun Google bila ada (gagal dimuat = inisial), selain itu inisial dua huruf dengan warna otomatis dari identityOf().
// Prop color hanya cadangan untuk nama yang bukan anggota (mis. "+3").
export function Avatar({ name, email, color, size = 24, label }) {
  const id = identityOf(name, email);
  const [broken, setBroken] = useState(false);
  const photo = id?.photo && !broken ? id.photo : null;
  const text = label ?? (id?.initials || initialsOf(name));
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * (text.length > 2 ? 0.32 : text.length > 1 ? 0.38 : 0.45))), background: id?.color || color || "#6b7280" };
  if (photo) {
    return <img className="avatar avatar-photo" src={photo} alt="" width={size} height={size} style={{ width: size, height: size }} referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken(true)} aria-hidden="true" />;
  }
  return <span className="avatar" style={style} aria-hidden="true">{text}</span>;
}

export function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const show = useCallback((message, type = "info") => {
    clearTimeout(timer.current);
    setToast({ message, type });
    timer.current = setTimeout(() => setToast(null), type === "error" ? 7000 : 3500);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const node = toast && (
    <div className={`toast ${toast.type === "error" ? "toast-error" : ""}`} role={toast.type === "error" ? "alert" : "status"}>
      <span className="grow">{toast.message}</span>
      <button type="button" className="icon-btn icon-btn-plain" style={{ color: "#fff" }} aria-label="Tutup pesan" onClick={() => setToast(null)}>
        <X size={16} />
      </button>
    </div>
  );
  return [node, show];
}

// Menjalankan aksi async dan menampilkan error lewat toast.
export function useAction(showToast) {
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn, successMessage) => {
      setBusy(true);
      try {
        const result = await fn();
        if (successMessage) showToast(successMessage);
        return result === undefined ? true : result;
      } catch (e) {
        showToast(e.message || "Terjadi kesalahan. Coba lagi.", "error");
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [showToast]
  );
  return [run, busy];
}

// Waktu sekarang yang diperbarui berkala (untuk angka waktu kerja yang berjalan).
// Judul tab browser per halaman (16 Des 2026, mockup kemudahan 1.3): "Tugas saya · Infarm Task Manager".
// suffix = nama aplikasi (semua halaman, termasuk formulir publik).
// Logo Google untuk tombol masuk (halaman masuk tim dan halaman persetujuan /oauth/izin).
export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1z" />
      <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.5 46 24 46z" />
      <path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.8-.7-4.3s.3-3 .7-4.3V14H4.5C3 17 2 20.4 2 24s1 7 2.5 10l7.3-5.7z" />
      <path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.5 2 8.1 6.9 4.5 14l7.3 5.7c1.7-5.2 6.5-8.9 12.2-8.9z" />
    </svg>
  );
}

export function useDocumentTitle(title, suffix = "Infarm Task Manager") {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} · ${suffix}`;
  }, [title, suffix]);
}

export function useNow(intervalMs = 60000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

// Tumpukan pop-up yang terbuka: Escape hanya menutup yang paling atas.
// Kunci scroll halaman dihitung dari tumpukan (bukan disimpan per pop-up), supaya halaman tidak tetap terkunci
// saat beberapa pop-up tertutup bersamaan (mis. konfirmasi + detail kartu ditutup sekaligus).
const modalStack = [];
const syncBodyLock = () => {
  document.body.style.overflow = modalStack.length ? "hidden" : "";
};

// Keadaan halaman (15 Des 2026, mockup Page 24 nomor 24.2): tidak tersedia, gagal dimuat, memuat.
// Setiap keadaan menyebut penyebab dan langkah berikutnya, bukan hanya satu baris teks.
export function PageState({ tone = "", icon = "lock", title, children, action = null, role }) {
  const Icon = icon === "alert" ? AlertCircle : icon === "clock" ? Clock : Lock;
  return (
    <section className={`card page-state ${tone}`} role={role} aria-live={role === "alert" ? "assertive" : undefined}>
      <Icon size={22} aria-hidden="true" className="page-state-icon" />
      <h2 className="page-state-title">{title}</h2>
      {children && <div className="page-state-text">{children}</div>}
      {action}
    </section>
  );
}

export function LoadError({ title = "Data gagal dimuat", message, onRetry }) {
  return (
    <PageState tone="error" icon="alert" title={title} role="alert"
      action={<div className="row" style={{ gap: 10 }}>{onRetry && <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>Coba lagi</button>}<span className="small muted">Bila tetap gagal, hubungi Admin.</span></div>}>
      <p>Koneksi ke database terputus atau database belum diperbarui. Data di layar tidak berubah.</p>
      {message && <p className="small muted">Rincian: {message}</p>}
    </PageState>
  );
}

export function LoadingState({ title = "Memuat…", text = "Isi halaman tampil sebentar lagi. Bila lebih dari 10 detik, periksa koneksi.", columns = 4 }) {
  return (
    <PageState icon="clock" title={title} role="status">
      <p>{text}</p>
      <div className="page-state-skeleton" style={{ "--n": columns }} aria-hidden="true">
        {Array.from({ length: columns }, (_, i) => <span key={i} />)}
      </div>
    </PageState>
  );
}

export function Modal({ labelledBy, onClose, className = "", children }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const token = {};
    modalStack.push(token);
    syncBodyLock();
    const onKey = (e) => e.key === "Escape" && modalStack[modalStack.length - 1] === token && closeRef.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const i = modalStack.indexOf(token);
      if (i >= 0) modalStack.splice(i, 1);
      syncBodyLock();
    };
  }, []);
  return (
    <div className="modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && closeRef.current()}>
      <div className={`modal ${className}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>
  );
}

// Pola dialog bersama (mockup 21.10, 16 Des 2026): judul menyebut objeknya + tombol tutup di kepala bergaris bawah,
// isi berupa isian berlabel, tombol Batal + tombol utama di kanan bawah. Dipakai dengan <Modal className="dlg">.
export function DialogHead({ id, title, sub, onClose }) {
  return (
    <div className="dlg-head">
      <div className="stack" style={{ gap: 2, minWidth: 0 }}>
        <h2 id={id} className="h-section" style={{ margin: 0 }}>{title}</h2>
        {sub && <span className="small muted">{sub}</span>}
      </div>
      <button type="button" className="icon-btn icon-btn-close" aria-label="Tutup" title="Tutup" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </div>
  );
}

// Konfirmasi sebelum bertindak atas pekerjaan orang lain atau mengubah akses (18 Des 2026, audit Direksi nomor 1A).
// const [confirmEl, confirm] = useConfirm(); … if (!(await confirm({ title, body, ok }))) return; … render {confirmEl}.
export function useConfirm() {
  const [req, setReq] = useState(null);
  const ask = useCallback((opts) => new Promise((resolve) => setReq({ ...opts, resolve })), []);
  const done = (v) => { req?.resolve(v); setReq(null); };
  const el = req ? (
    <Modal labelledBy="cfm-title" onClose={() => done(false)} className="dlg dlg-confirm">
      <DialogHead id="cfm-title" title={req.title} onClose={() => done(false)} />
      <div className="dlg-body stack" style={{ gap: 8 }}>{req.body}</div>
      <div className="modal-actions dlg-foot">
        <button type="button" className="btn btn-secondary" onClick={() => done(false)}>Batal</button>
        <button type="button" className="btn btn-primary" autoFocus onClick={() => done(true)}>{req.ok || "Lanjutkan"}</button>
      </div>
    </Modal>
  ) : null;
  return [el, ask];
}

// Pratinjau foto layar penuh. images: [{ name, url }]; bisa digeser dengan tombol, panah keyboard, atau geser jari.
export function Lightbox({ images, index: startIndex = 0, onClose }) {
  const [index, setIndex] = useState(startIndex);
  const touchX = useRef(null);
  const count = images.length;
  const go = useCallback((step) => setIndex((i) => (i + step + count) % count), [count]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      } else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose, go]);
  const image = images[index];
  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${image.name} (${index + 1} dari ${count})`}
      onClick={onClose}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - (touchX.current ?? e.changedTouches[0].clientX);
        if (count > 1 && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <div className="lightbox-stage" onClick={(e) => e.stopPropagation()}>
        {count > 1 && (
          <button type="button" className="lightbox-nav prev" aria-label="Foto sebelumnya" onClick={() => go(-1)}>
            <ChevronLeft size={28} />
          </button>
        )}
        <img src={image.url} alt={image.name} />
        {count > 1 && (
          <button type="button" className="lightbox-nav next" aria-label="Foto berikutnya" onClick={() => go(1)}>
            <ChevronRight size={28} />
          </button>
        )}
      </div>
      <p onClick={(e) => e.stopPropagation()}>
        {image.name}
        {count > 1 && <span className="lightbox-count"> · {index + 1} / {count}</span>}
      </p>
      {count > 1 && (
        <div className="lightbox-thumbs" onClick={(e) => e.stopPropagation()}>
          {images.map((im, i) => (
            <button key={im.url + i} type="button" className={i === index ? "active" : ""} aria-label={`Lihat ${im.name}`} aria-current={i === index} onClick={() => setIndex(i)}>
              <img src={im.thumbUrl || im.url} alt="" />
            </button>
          ))}
        </div>
      )}
      <button type="button" className="btn btn-on-green" onClick={onClose}>
        <X size={16} /> Tutup
      </button>
    </div>
  );
}

// Lampiran mini di kartu: maks 3 + "+n". Foto memakai thumbnail kecil supaya hemat kuota transfer.
export function AttachmentStrip({ attachments }) {
  if (!attachments.length) return null;
  const shown = attachments.slice(0, 3);
  const more = attachments.length - shown.length;
  return (
    <div className="file-strip" aria-label={`${attachments.length} lampiran`}>
      {shown.map((a) => (
        <span key={a.id} className={`file-mini ${a.type === "pdf" ? "pdf" : "image"}`} title={a.name}>
          {a.type === "pdf" ? "PDF" : a.thumbUrl || a.url ? <img src={a.thumbUrl || a.url} alt="" loading="lazy" /> : "JPG"}
        </span>
      ))}
      {more > 0 && <span className="file-mini more">+{more}</span>}
    </div>
  );
}

// Lampiran di detail: foto bisa diperbesar, PDF dibuka di tab baru.
// onRemove (opsional): tampilkan tombol hapus di setiap lampiran (tim desain di pop-up detail).
export function AttachmentList({ task, onRemove }) {
  const [zoom, setZoom] = useState(null); // indeks foto yang dibuka
  const photos = task.attachments.filter((a) => a.type !== "pdf" && a.url);
  if (!task.attachments.length) {
    const drive = task.attachmentsDeletedAt && driveLink(task);
    if (drive) {
      return (
        <p className="empty-box drive-note">
          <FolderOpen size={16} aria-hidden="true" />
          <span>
            {drive.files ? `${drive.files} lampiran` : "Lampiran"} dipindahkan ke Google Drive pada {fmtLongDate(task.attachmentsDeletedAt)}.{" "}
            <a href={drive.url} target="_blank" rel="noopener noreferrer">Buka folder Google Drive</a>
          </span>
        </p>
      );
    }
    return <p className="empty-box">{task.attachmentsDeletedAt ? `Lampiran sudah dihapus otomatis ${ATTACHMENT_RETENTION_DAYS} hari setelah task selesai.` : "Tidak ada lampiran."}</p>;
  }
  return (
    <div className="file-grid">
      {task.attachments.map((a) => (
        <div key={a.id} className="file-tile-wrap">
          {a.type === "pdf" ? (
            <a className="file-tile pdf" href={a.url || undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!a.url}>
              <span className="thumb"><FileText size={24} aria-hidden="true" /></span>
              <span className="caption" style={{ display: "block" }}>{a.name}{a.size ? ` · ${fmtBytes(a.size)}` : ""}</span>
            </a>
          ) : (
            <button type="button" className="file-tile" onClick={() => a.url && setZoom(photos.indexOf(a))} aria-label={`Perbesar ${a.name}`}>
              <span className="thumb">{a.thumbUrl || a.url ? <img src={a.thumbUrl || a.url} alt="" loading="lazy" /> : "JPG"}</span>
              <span className="caption" style={{ display: "block" }}>{a.name}{a.size ? ` · ${fmtBytes(a.size)}` : ""}</span>
            </button>
          )}
          {onRemove && (
            <button type="button" className="remove" aria-label={`Hapus lampiran ${a.name}`} onClick={() => onRemove(a)}>
              <X size={14} />
            </button>
          )}
        </div>
      ))}
      {zoom !== null && zoom >= 0 && <Lightbox images={photos} index={zoom} onClose={() => setZoom(null)} />}
    </div>
  );
}

export function LinkList({ links, emptyText }) {
  if (!links.length) return emptyText ? <p className="empty-box">{emptyText}</p> : null;
  return (
    <div className="stack">
      {links.map((l) => (
        <a key={l.id} className={`link-row link-row-added ${l.arsip ? "link-row-drive" : ""}`} href={l.url} target="_blank" rel="noopener noreferrer">
          {l.arsip ? <FolderOpen size={16} aria-hidden="true" /> : <LinkIcon size={16} aria-hidden="true" />}
          <span className="url">{displayUrl(l.url)}</span>
          {l.label && <span className="link-label">{l.label}</span>}
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

// Tombol halaman ‹ › + "1–10 dari 23 · Halaman 1 dari 3". Dipakai kolom Kanban (10) dan halaman Audit (30).
export function Pager({ label, unit, pageSize, page, pages, total, onPage }) {
  const from = page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <nav className="pager" aria-label={`Halaman ${label}`}>
      <button type="button" className="pager-btn" aria-label={`${pageSize} ${unit} sebelumnya`} disabled={page === 0} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <div className="pager-info" aria-live="polite">
        <strong>{from}–{to} dari {total}</strong>
        <span className="small muted">Halaman {page + 1} dari {pages}</span>
      </div>
      <button type="button" className="pager-btn primary" aria-label={`${pageSize} ${unit} berikutnya`} disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </nav>
  );
}
