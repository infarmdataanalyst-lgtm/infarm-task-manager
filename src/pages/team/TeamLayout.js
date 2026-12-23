// /tim/* — kerangka halaman semua tim: login Google, header (desain: cari, salin link form, export; semua: akun),
// tab sesuai peran (HP: menu bawah). Data hanya bisa dibaca sesuai peran (ditegakkan database, lihat lib/roles.js).

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Lock, ListChecks, LayoutDashboard, PieChart, Search, ShieldCheck, UserRound } from "lucide-react";
import { STORAGE_MODE, MCP_URL } from "../../config";
import { readLocalMembers } from "../../data/members";
import { computeIdentity, personColor, setIdentity } from "../../lib/identity";
import { signInLocal, signInWithGoogle, signOut, useAuth } from "../../data/auth";
import { useTasks } from "../../data/useTasks";
import { useReads } from "../../data/useReads";
import { useBoards } from "../../data/useBoards";
import { useCardReads } from "../../data/useCardReads";
import { useHelpStatus } from "../../data/useHelpStatus";
import { buildNotifications } from "../../lib/notifications";
import { listImportantSettings } from "../../data/auditStore";
import { describeSetting } from "../../lib/audit";
import NotificationBell from "../../components/NotificationBell";
import { HelpMenu, PageTour, TourWelcome, resolveSteps } from "../../components/Tour";
import TrialPanel from "../../components/TrialPanel";
import { videoFor } from "../../lib/videos";
import VideoGuide from "../../components/VideoGuide";
import ConnectClaude from "../../components/ConnectClaude";
import { TOURS, pickTour, tourKeyFor } from "../../lib/tours";
import { hasSeenTour, markTourSeen } from "../../data/tourSeen";
import HeaderSearch from "../../components/HeaderSearch";
import { boardAccess, columnOf, matchesCard } from "../../data/boardModel";
import { downloadCsv } from "../../lib/csv";
import { canAudit, canEditDesign, canManageDivision, canManageMembers, canSeeAllTeams, canSeeDashboard, canSeeDesign, canSeeMyTasks, homePath, isAdmin, myTeams, roleLabel, withAccess } from "../../lib/roles";
import { AppHeader, Avatar, GoogleIcon, LoadError, LoadingState, LocalModeBanner, Modal, PageState, setInactiveNames, useDocumentTitle, useNow, useToast } from "../../components/ui";


// Untuk siapa halaman ini (dipakai di "tidak tersedia untuk peran Anda"); harus sama dengan aturan di roles.js.
function audienceOf(section) {
  const map = {
    anggota: "Halaman Anggota hanya untuk Admin.",
    divisi: "Divisi & tim hanya untuk Admin dan SPV divisi.",
    aturBoard: "Atur board hanya untuk Admin dan SPV divisi.",
    audit: "Audit hanya untuk Admin, Direksi, dan SPV divisi.",
    semua: "Board semua tim hanya untuk Direksi, Admin, dan SPV.",
  };
  return map[section] || "Halaman ini di luar tim dan hak akses akun ini.";
}

function homeLabel(path, boards) {
  if (path === "/tim") return "Buka board Desain";
  if (path.startsWith("/tim/board/")) {
    const b = boards.find((x) => path === `/tim/board/${x.slug}`);
    return b ? `Buka board ${b.name}` : "Buka board tim";
  }
  if (path.startsWith("/tim/dashboard")) return "Buka Dashboard";
  if (path.startsWith("/tim/tugas")) return "Buka Tugas saya";
  return "Kembali ke halaman utama";
}

function LoginScreen({ auth }) {
  const [error, setError] = useState("");
  useDocumentTitle(auth.status === "denied" ? "Akun belum terdaftar" : "Masuk");
  const login = async () => {
    setError("");
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <span className="brand-logo" style={{ width: 56, height: 56, borderRadius: 16, background: "var(--brand-surface)", border: "1px solid var(--brand-light)" }}>
          <img src="/logo-infarm.png" alt="Logo Infarm" />
        </span>
        {/* 15 Des 2026 (mockup Page 24 nomor 24.2): siapa yang boleh masuk; akun ditolak = tampilan sendiri dengan emailnya. */}
        {auth.status === "denied" ? (
          <div role="alert" className="stack" style={{ alignItems: "center" }}>
            <span className="login-icon"><Lock size={22} aria-hidden="true" /></span>
            <h1 id="login-title" className="h-page">Akun ini belum terdaftar</h1>
            <p className="muted"><strong style={{ color: "var(--text)" }}>{auth.email}</strong> belum ada di daftar anggota. Minta Admin atau SPV divisi menambahkannya, lalu masuk lagi.</p>
          </div>
        ) : (
          <div>
            <h1 id="login-title" className="h-page">Masuk ke Infarm Task Manager</h1>
            {/* 16 Des 2026 (mockup kemudahan 1.2): aplikasi untuk semua tim, dan akun yang dipakai = Gmail. */}
            <p className="muted" style={{ marginTop: 4 }}>Untuk semua tim: Desain, Prodev, dan tim lain.</p>
          </div>
        )}
        {auth.status === "error" && <p role="alert" className="alert-error">{auth.message}</p>}
        {error && <p role="alert" className="alert-error">{error}</p>}
        {STORAGE_MODE === "supabase" ? (
          <>
            {auth.status === "denied" || auth.status === "error" ? (
              <button type="button" className="google-btn" onClick={() => signOut().then(login)}>
                <GoogleIcon /> Masuk dengan akun Google lain
              </button>
            ) : (
              <button type="button" className="google-btn" onClick={login}>
                <GoogleIcon /> Masuk dengan akun Gmail
              </button>
            )}
            <p className="small muted">Gunakan Gmail yang sudah didaftarkan SPV divisi. Belum terdaftar? Hubungi SPV divisi. Sesi diingat di perangkat ini sampai Anda keluar.</p>
          </>
        ) : (
          <div className="stack" style={{ width: "100%" }}>
            <LocalModeBanner />
            {readLocalMembers().filter((m) => m.active).map((m) => (
              <button key={m.email} type="button" className="google-btn" onClick={() => signInLocal(m.email)}>
                <Avatar name={m.name} email={m.email} color={m.color} size={24} /> Masuk sebagai {m.name} ({roleLabel(m.role)})
              </button>
            ))}
          </div>
        )}
        <span className="login-sep" />
        <p className="small muted">Ingin mengirim request desain? <Link to="/" style={{ fontWeight: 600 }}>Buka formulir request</Link>, tanpa masuk.</p>
      </section>
    </main>
  );
}

function AccountMenu({ auth, onCopy, onExport, onClaude, mobile, onClose }) {
  // 21.23 (16 Des 2026): nama, email, dan peran dalam satu blok; aksi berupa teks bersekat garis tipis.
  const content = (
    <>
      <div className="acct-who">
        <Avatar name={auth.member.name} email={auth.member.email} color={auth.member.color} size={36} />
        <span style={{ minWidth: 0 }}>
          <strong style={{ display: "block" }}>{auth.member.name}</strong>
          <span className="small muted" style={{ overflowWrap: "anywhere" }}>{auth.email} · {roleLabel(auth.member.role)}</span>
        </span>
      </div>
      <Link to="/tim/panduan" className="menu-item" onClick={() => onClose?.()}>Panduan penggunaan</Link>
      {MCP_URL && <button type="button" className="menu-item" onClick={() => { onClose?.(); onClaude(); }}>Hubungkan ke Claude</button>}
      {auth.designTools && <button type="button" className="menu-item" onClick={() => { onCopy(); onClose?.(); }}>Salin link form request</button>}
      {mobile && auth.designTools && auth.canExport && <button type="button" className="menu-item" onClick={onExport}>Export CSV</button>}
      <button type="button" className="menu-item" onClick={signOut}>Keluar</button>
    </>
  );
  if (mobile) {
    return (
      <Modal labelledBy="akun-judul" onClose={onClose}>
        <h2 id="akun-judul" className="sr-only">Akun</h2>
        <div className="stack" style={{ gap: 2 }}>{content}</div>
      </Modal>
    );
  }
  return <div className="menu" role="menu">{content}</div>;
}

export default function TeamLayout() {
  const auth = useAuth();
  if (auth.status === "loading") return <main className="login-page" aria-busy="true" />;
  if (auth.status !== "member") return <LoginScreen auth={auth} />;
  return <TeamApp auth={auth} />;
}

// Hanya dirender setelah login sebagai anggota, jadi data task baru dimuat saat aksesnya ada.
// Semua halaman di /tim beserta siapa yang boleh membukanya.
// Board umum (/tim/board/:slug) ditambahkan saat jalan dari daftar board yang boleh dilihat (lihat boardPagesFor).
const STATUSES_LABEL = { request: "Request", on_progress: "On Progress", delay: "Delay", finish: "Finish" };
const PAGES = {
  tugas: { to: "/tim/tugas", label: "Tugas saya", allowed: canSeeMyTasks },
  dashboard: { to: "/tim/dashboard", label: "Dashboard", allowed: canSeeDashboard },
  semua: { to: "/tim/kanban-semua", label: "Semua tim", allowed: canSeeAllTeams },
  kanban: { to: "/tim", label: "Desain", allowed: canSeeDesign },
  divisi: { to: "/tim/divisi", label: "Divisi & tim", allowed: canManageDivision },
  aturBoard: { to: "/tim/atur-board", label: "Atur board", allowed: canManageDivision },
  audit: { to: "/tim/audit", label: "Audit", allowed: canAudit },
  anggota: { to: "/tim/anggota", label: "Anggota", allowed: canManageMembers },
  panduan: { to: "/tim/panduan", label: "Panduan", allowed: () => true },
};
// Halaman Tim Desain: header punya cari, salin link form, export CSV, dan banner request baru.
const DESIGN_PAGES = ["kanban"];

// Kotak cari di header hanya di halaman kanban (board Desain dan board tim): menyaring task/kartu di board itu.
// 10 Des 2026: kotak cari tampil di semua halaman (header tidak berubah); di halaman lain mencari kartu dan task di semua board.
const searchHint = (section) => (section === "kanban" ? "Cari judul, brief, requester, atau divisi"
  : section.startsWith("board:") ? "Cari kartu, subtask, PIC, atau komentar" : "Cari kartu atau task di semua board");

// Menu utama (desktop: tab; HP: menu bawah). Kelompok berisi > 1 halaman menampilkan pilihan tim di bawahnya,
// mis. Kanban → Semua tim · Desain · Prodev (8 Des 2026). Kelompok satu halaman langsung membuka halaman itu.
const GROUPS = [
  { key: "tugas", label: "Tugas saya", icon: ListChecks, pages: ["tugas"] },
  { key: "dashboard", label: "Dashboard", icon: PieChart, pages: ["dashboard"] },
  { key: "kanban", label: "Board", icon: LayoutDashboard, pages: ["semua", "kanban", "boards"] },
  { key: "admin", label: "Admin", icon: ShieldCheck, pages: ["anggota", "divisi", "aturBoard", "audit"] },
];
const groupLabel = (g, pages) => (g.key === "admin" && g.pages.length === 1 ? pages[g.pages[0]].label : g.label);
// SPV: menu Admin = "Admin divisi" (hanya divisinya).
const withAdminLabel = (g, member) => (g.key === "admin" && !isAdmin(member) ? { ...g, label: member?.role === "bod" ? "Audit" : "Admin divisi" } : g);

// Halaman board umum yang boleh dibuka akun ini (anggota, tamu, BOD, admin).
function boardPagesFor(boards, member) {
  return Object.fromEntries(boards.filter((b) => b.kind !== "desain" && boardAccess(b, member)).map((b) => [`board:${b.slug}`, { to: `/tim/board/${b.slug}`, label: b.name.replace(/^Tim /, ""), allowed: () => true }]));
}

// Halaman aktif dari path: cocok persis atau sub-path (/tim/board/prodev/kartu/:id); selain itu board desain (/tim, /tim/task/:id).
function sectionOf(pathname, pages) {
  const hit = Object.keys(pages).find((k) => pages[k].to !== "/tim" && (pathname === pages[k].to || pathname.startsWith(`${pages[k].to}/`)));
  if (hit) return hit;
  return pathname.startsWith("/tim/board/") ? "board:?" : "kanban";
}

// Tanggal dan jam di header (detik berjalan), mis. "Sel, 8 Des 2026 · 10.06.16 WIB".
function HeaderClock() {
  const now = useNow(1000);
  return (
    <span className="header-clock hide-mobile" aria-label={`Hari ini ${now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`}>
      {now.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" })}<span className="clock-year"> {now.getFullYear()}</span> · {now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}<span className="clock-year"> WIB</span>
    </span>
  );
}

// Subjudul header: peran + divisi (SPV) atau tim (Anggota), mis. "SPV Marketing", "Desain + Content Creator" (9 Des 2026: tanpa "infarm.id ·").
function headerFor(member, divisions) {
  const title = "Infarm Task Manager";
  if (member.role === "bod") return { title, subtitle: "Direksi" };
  if (member.role === "admin") return { title, subtitle: "Admin" };
  const spv = divisions.filter((d) => member.spvDivisions?.includes(d.id)).map((d) => d.name);
  if (spv.length) return { title, subtitle: `SPV ${spv.join(", ")}` };
  const teams = myTeams(member).map((t) => t.name.replace(/^Tim /, ""));
  return { title, subtitle: `${teams.length ? teams.join(" + ") : "Anggota"}` };
}

function TeamApp({ auth }) {
  const { tasks: allTasks, error: loadError, retry } = useTasks();
  const { isNew, markRead } = useReads(auth.email);
  const navigate = useNavigate();
  const [toast, showToast] = useToast();
  const { pathname } = useLocation();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [claudeOpen, setClaudeOpen] = useState(false);
  const [navSlot, setNavSlot] = useState(null);
  const menuRef = useRef(null);
  // Akun + tim + divisi SPV-nya (peran v9: menu dan tombol bergantung pada keanggotaan tim).
  const { boards, divisions, cards: boardCards, loading: boardsLoading } = useBoards();
  const member = useMemo(() => withAccess(auth.member, boards, divisions), [auth.member, boards, divisions]);
  // Notifikasi (9 Des 2026): dari kartu yang terlihat akun ini + status bantuan; dibaca per akun (card_reads).
  const cardReads = useCardReads(auth.member?.email);
  const help = useHelpStatus(boardCards);
  // Request desain baru (16.1, menggantikan banner hijau): hanya untuk yang mengerjakan Desain (anggota Tim Desain, SPV Marketing, Admin).
  const requestTasks = useMemo(() => (canEditDesign(member) ? allTasks.filter((t) => !t.deletedAt) : []), [allTasks, member]);
  // Perubahan penting pengaturan (14 Des 2026, Page 19): ke lonceng semua Admin. Dibaca = lebih lama dari waktu terakhir dilihat (per akun, di browser).
  const settingsKey = `infarm_settings_seen_${auth.member?.email}`;
  const [settingsSeen, setSettingsSeen] = useState(() => { try { return localStorage.getItem(settingsKey) || ""; } catch { return ""; } });
  const [important, setImportant] = useState([]);
  const adminBell = isAdmin(member);
  useEffect(() => {
    if (!adminBell) return undefined;
    let alive = true;
    const load = () => listImportantSettings().then((rows) => alive && setImportant(rows)).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [adminBell, pathname]);
  const markSettingsSeen = () => {
    const now = new Date().toISOString();
    try { localStorage.setItem(settingsKey, now); } catch {}
    setSettingsSeen(now);
  };
  const notifications = useMemo(() => {
    const base = cardReads.ready ? buildNotifications({ cards: boardCards, boards, me: auth.member, readAt: cardReads.readAt, help: help.list, requests: requestTasks, isNewTask: isNew }) : [];
    const settings = important.filter((r) => r.actorEmail !== auth.member?.email).map((r) => {
      const d = describeSetting(r);
      const ch = d.changes[0];
      const val = ch ? (ch.only ? `: ${ch.after}` : `: ${ch.before} → ${ch.after}`) : "";
      return { id: `p-${r.id}`, kind: "pengaturan", actor: r.actorName || "sistem", text: `${d.label.toLowerCase()}${val}`,
        quote: null, card: { id: `p-${r.id}`, title: (r.target || "").replace(/\s*\([^()]*@[^()]*\)/g, "") }, board: { name: "Riwayat pengaturan" }, createdAt: r.createdAt, unread: !settingsSeen || r.createdAt > settingsSeen };
    });
    return [...base, ...settings].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [cardReads.ready, cardReads.readAt, boardCards, boards, auth.member, help.list, requestTasks, isNew, important, settingsSeen]);
  // Bagian aktif: kanban (termasuk /tim/task/:id) atau halaman lain di PAGES.
  const ALL = useMemo(() => ({ ...PAGES, ...boardPagesFor(boards, member), "board:?": { to: "/tim", label: "Board", allowed: () => true } }), [boards, member]);
  const section = sectionOf(pathname, ALL);
  const pages = Object.keys(ALL).filter((k) => ALL[k].allowed(member) && k !== "board:?");
  const allowedHere = ALL[section].allowed(member);
  const designTools = DESIGN_PAGES.includes(section) && canSeeDesign(member);
  const readOnly = !canEditDesign(member);
  const groups = GROUPS
    .map((g) => ({ ...g, pages: g.pages.flatMap((k) => (k === "boards" ? pages.filter((p) => p.startsWith("board:")) : [k])).filter((k) => pages.includes(k)) }))
    .filter((g) => g.pages.length)
    .map((g) => withAdminLabel(g, member));
  const group = groups.find((g) => g.pages.includes(section));
  // Tim terakhir yang dibuka di tiap menu diingat (anggota beberapa tim tidak perlu memilih ulang).
  const lastKey = (g) => `infarm_last_${g.key}_${member.email}`;
  useEffect(() => {
    if (!group || group.pages.length < 2) return;
    try {
      localStorage.setItem(lastKey(group), section);
    } catch {}
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const groupHref = (g) => {
    let last = null;
    try {
      last = localStorage.getItem(lastKey(g));
    } catch {}
    return ALL[g.pages.includes(last) ? last : g.pages[0]].to;
  };
  const header = headerFor(member, divisions);
  // Judul halaman kanban di header hijau: "Divisi › Tim". 9 Des 2026 sore (mockup Page 7 nomor 7.C): ikon (i) dihapus, klik judul = ganti tim
  // (pengganti baris "Kanban: Semua tim · Desain · …" di bawah header). Daftar tim dikelompokkan per divisi.
  const boardOfPage = (k) => (k === "kanban" ? boards.find((x) => x.slug === "desain") : k.startsWith("board:") ? boards.find((x) => x.slug === k.slice(6)) : null);
  const divisionName = (b) => divisions.find((d) => d.id === b?.divisionId)?.name || "";
  const kanbanGroup = groups.find((g) => g.key === "kanban");
  const heading = (() => {
    if (!kanbanGroup?.pages.includes(section) && section !== "kanban" && !section.startsWith("board:")) return null;
    const b = boardOfPage(section);
    if (section !== "semua" && !b) return null;
    const switcher = [];
    for (const k of kanbanGroup?.pages || []) {
      const label = k === "semua" ? "Semua divisi" : divisionName(boardOfPage(k)) || "Lainnya";
      let g = switcher.find((x) => x.label === label);
      if (!g) switcher.push((g = { label, items: [] }));
      g.items.push({ to: ALL[k].to, label: ALL[k].label, active: k === section });
    }
    return section === "semua"
      ? { division: "Semua divisi", team: "Semua tim", switcher }
      : { division: divisionName(b), team: b.name.replace(/^Tim /, ""), switcher };
  })();
  // Halaman selain kanban (10 Des 2026): judul halaman di tempat yang sama dan dengan susunan yang sama ("Analitik › Desain",
  // "Admin › Divisi & tim", "Tugas saya"), supaya menu, cari, jam, lonceng, dan akun tidak bergeser antarhalaman.
  const pageHeading = heading || (() => {
    const g = group;
    // Ringkasan tim di Dashboard (10 Des 2026): "Dashboard › Desain".
    const sum = section === "dashboard" && pathname.match(/^\/tim\/dashboard\/([^/]+)/);
    // Profil orang (10 Des 2026): "Dashboard › Arum".
    const orang = section === "dashboard" && pathname.match(/^\/tim\/dashboard\/orang\/([^/]+)/);
    if (orang) return { division: "Dashboard", team: decodeURIComponent(orang[1]), switcher: [] };
    // Dashboard divisi (14 Des 2026): "Dashboard › Marketing".
    const divi = section === "dashboard" && pathname.match(/^\/tim\/dashboard\/divisi\/([^/]+)/);
    if (divi) return { division: "Dashboard", team: divisions.find((d) => d.id === decodeURIComponent(divi[1]))?.name || "Divisi", switcher: [] };
    if (sum) {
      const b = boards.find((x) => x.slug === sum[1]);
      return { division: "Dashboard", team: sum[1] === "desain" ? "Desain" : b ? b.name.replace(/^Tim /, "") : "Tim", switcher: [] };
    }
    const page = section === "panduan" ? "Panduan penggunaan" : ALL[section]?.label || "";
    if (!g || g.pages.length <= 1 || section === "panduan") return { division: "", team: section === "panduan" ? page : g ? groupLabel(g, ALL) : page, switcher: [] };
    return { division: groupLabel(g, ALL), team: page, switcher: [] };
  })();
  // Judul tab browser = judul header (16 Des 2026, mockup kemudahan 1.3), mis. "Product Development › Prodev · Infarm Task Manager".
  useDocumentTitle([pageHeading.division, pageHeading.team].filter(Boolean).join(" › ") || "Infarm Task Manager");
  // Pindah halaman: kotak cari dikosongkan (tiap halaman punya isi sendiri).
  useEffect(() => {
    setQuery("");
  }, [section]);
  const searchHere = section === "kanban" || (section.startsWith("board:") && section !== "board:?");
  // Cari di semua board (halaman selain kanban): kartu board tim yang terlihat + task Desain (bila boleh melihat Desain).
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (searchHere || q.length < 2) return [];
    const out = [];
    for (const c of boardCards) {
      const b = boards.find((x) => x.id === c.boardId);
      if (!b || !boardAccess(b, member) || !matchesCard(c, q, b)) continue;
      out.push({ key: `c${c.id}`, title: c.title, where: `${b.name} · ${c.closed ? "Arsip" : columnOf(b, c)?.name || ""}`, to: `/tim/board/${b.slug}/kartu/${c.id}` });
    }
    if (canSeeDesign(member)) {
      for (const t of allTasks) {
        if (t.deletedAt || ![t.title, t.description, t.requesterName, t.division].some((v) => (v || "").toLowerCase().includes(q))) continue;
        out.push({ key: `t${t.id}`, title: t.title, where: `Tim Desain · ${STATUSES_LABEL[t.status] || t.status}`, to: `/tim/task/${t.id}` });
      }
    }
    return out.slice(0, 8);
  }, [query, searchHere, boardCards, boards, member, allTasks]);

  // Halaman pertama setelah login (link /tim tanpa task): SPV/Direksi/Admin ke Dashboard, Anggota ke board timnya (homePath).
  const landed = useRef(false);
  useEffect(() => {
    if (landed.current || boardsLoading) return;
    landed.current = true;
    if (pathname === "/tim" && homePath(member) !== "/tim") navigate(homePath(member), { replace: true });
  }, [pathname, member, navigate, boardsLoading]);

  // Tur halaman (14 Des 2026, mockup Page 22): tombol tanda tanya di header + sambutan sekali per akun saat pertama masuk.
  const hasTour = !!tourKeyFor(section, pathname);
  const getTour = () => pickTour(section, pathname);
  const tourCtx = useMemo(() => ({ member, readOnly }), [member, readOnly]);
  const [tour, setTour] = useState(null);
  const [welcome, setWelcome] = useState(false);
  const startTour = () => {
    const steps = resolveSteps(getTour(), tourCtx);
    if (steps.length) setTour(steps);
  };
  useEffect(() => {
    if (boardsLoading || !allowedHere || hasSeenTour(auth.member)) return undefined;
    const t = setTimeout(() => setWelcome(true), 900);
    return () => clearTimeout(t);
  }, [boardsLoading, allowedHere, auth.member]);
  useEffect(() => { setTour(null); }, [pathname]);
  // Tur pop-up (detail kartu/task) dimulai dari tombol di kepala pop-up (requestTour di Tour.js).
  useEffect(() => {
    const onReq = (e) => {
      const steps = resolveSteps(TOURS[e.detail], tourCtx);
      if (steps.length) setTour(steps);
    };
    window.addEventListener("infarm-tour", onReq);
    return () => window.removeEventListener("infarm-tour", onReq);
  }, [tourCtx]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => !menuRef.current?.contains(e.target) && setMenuOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  // Identitas orang (16.2): warna otomatis berbeda di dalam satu tim + inisial dua huruf + foto Google. Warna pilihan lama di team_members tidak dipakai.
  const identity = useMemo(() => computeIdentity(auth.members || [], boards.map((b) => (b.members || []).filter((x) => x.access === "anggota").map((x) => x.email))), [auth.members, boards]);
  setIdentity(identity);
  const allMembers = useMemo(() => (auth.members || []).map((m) => ({ ...m, color: identity.get(m.name)?.color || m.color })), [auth.members, identity]);
  const members = useMemo(() => allMembers.filter((m) => m.active), [allMembers]);
  setInactiveNames((auth.members || []).filter((m) => !m.active).map((m) => m.name));
  // PIC board desain = anggota Tim Desain (board "desain").
  const designers = useMemo(() => {
    const team = boards.find((b) => b.slug === "desain");
    return members.filter((m) => team?.members.some((x) => x.email === m.email && x.access === "anggota"));
  }, [members, boards]);
  // Export CSV hanya untuk yang mengerjakan board desain (BOD tidak).
  const accountAuth = { ...auth, designTools, canExport: true };
  const tasks = useMemo(() => allTasks.filter((t) => !t.deletedAt), [allTasks]);
  const colorOf = (name) => personColor(name);

  // Salin link form sekaligus membukanya di tab baru (window.open harus sebelum await supaya tidak diblokir browser).
  const copyRequestLink = async () => {
    const url = `${window.location.origin}/`;
    setSheetOpen(false);
    // 15 Des 2026: hanya menyalin link (dulu sekaligus membuka form di tab baru).
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Link form request disalin: ${url}`);
    } catch {
      showToast(`Link belum tersalin. Salin secara manual: ${url}`, "error");
    }
  };
  // Export CSV mengikuti halaman yang terbuka: Kanban = task sesuai filter/pencarian, Analitik = periode terpilih.
  // Halaman mengisi exportRef.current = { label, filename, tasks: () => [...] }; tanpa itu semua task diekspor.
  const exportRef = useRef(null);
  const exportCsv = () => {
    setSheetOpen(false);
    setMenuOpen(false);
    const scope = exportRef.current;
    const list = scope ? scope.tasks() : tasks;
    if (!list.length) return showToast("Tidak ada task untuk diekspor dengan saringan ini.", "error");
    downloadCsv(list, scope?.filename);
    showToast(`${list.length} task diekspor${scope ? ` (${scope.label})` : ""}.`);
  };

  // Menu utama di header hijau (9 Des 2026 sore, 7.C); HP tetap memakai menu bawah.
  const headerNav = groups.length > 1 ? (
    <nav className="header-nav hide-mobile" aria-label="Menu">
      {groups.map((g) => {
        const on = g.pages.includes(section);
        return <Link key={g.key} to={groupHref(g)} className={`hnav-tab ${on ? "active" : ""}`} aria-current={on ? "page" : undefined}>{groupLabel(g, ALL)}</Link>;
      })}
    </nav>
  ) : null;
  // Board Desain (/tim, /tim/task/:id) tetap seperti production (9 Des 2026 sore, keputusan pemilik proyek): header lama
  // "Infarm Task Manager" + tombol berlabel, menu utama dan pilihan tim "Kanban: …" di bawah header. Tampilan 7.C (menu di header,
  // ganti tim lewat judul) hanya untuk board tim baru (Produk Baru, Content Creator, …) dan halaman lain.
  // 14 Des 2026: board Desain memakai tampilan uji coba (header sama dengan halaman lain); header classic tidak dipakai lagi.
  const classic = false;
  // Pilihan tim di bawah header: Analitik dan Admin; Kanban hanya di board Desain (di board tim memakai judul header).
  // 18 Des 2026 (5B, audit Direksi): pilihan tim board kembali sebagai tab di bawah header untuk akun yang melihat > 1 board.
  const showSubnav = group && group.pages.length > 1;

  const search = (
    <HeaderSearch query={query} setQuery={setQuery} placeholder={searchHint(section)} open={searchOpen}
      results={searchHere ? null : searchResults} onPick={(r) => { setSearchOpen(false); navigate(r.to); }} />
  );

  return (
    <>
      <AppHeader title={header.title} subtitle={header.subtitle} heading={classic ? null : pageHeading} to={homePath(member)} center={searchHere || !classic ? search : null}
        nav={classic ? null : headerNav} classic={classic}>
        {(searchHere || !classic) && (
          <button type="button" className="btn btn-on-green show-mobile" aria-label={searchHere ? "Cari di board ini" : "Cari di semua board"} aria-expanded={searchOpen} onClick={() => setSearchOpen(!searchOpen)}>
            <Search size={18} aria-hidden="true" />
          </button>
        )}
        {/* Board Desain (14 Des 2026): Salin link form dan Export CSV ada di baris saringan halaman, bukan di header. */}
        <HeaderClock />
        <HelpMenu getSteps={getTour} ctx={tourCtx} onStart={startTour} video={videoFor(member)} onVideo={() => setVideoOpen(true)} />
        <NotificationBell items={notifications}
          onOpen={(n) => (n.kind === "pengaturan" ? (markSettingsSeen(), navigate("/tim/audit?tab=pengaturan&penting=1"))
            : n.kind === "request"
            ? navigate(`/tim/task/${n.card.id}`)
            : n.board && navigate(`/tim/board/${n.board.slug}/kartu/${n.card.id}`, { state: { fromNotif: true } }))}
          onMarkAll={(list) => {
            if (list.some((n) => n.kind === "pengaturan")) markSettingsSeen();
            list = list.filter((n) => n.kind !== "pengaturan");
            list.filter((n) => n.kind === "request").forEach((n) => markRead(n.card.id));
            cardReads.mark(list.filter((n) => n.kind !== "request").map((n) => n.card.id));
          }} />
        <div ref={menuRef} style={{ position: "relative" }}>
          <button
            type="button"
            className="account-btn"
            aria-label={`Akun: ${auth.member.name}`}
            aria-expanded={menuOpen || sheetOpen}
            onClick={() => (window.matchMedia("(max-width: 720px)").matches ? setSheetOpen(true) : setMenuOpen(!menuOpen))}
          >
            <Avatar name={auth.member.name} email={auth.member.email} color={auth.member.color} size={32} />
            <span className="name">{auth.member.name}</span>
            <ChevronDown size={14} className="chev" aria-hidden="true" />
          </button>
          {menuOpen && <AccountMenu auth={accountAuth} onCopy={copyRequestLink} onExport={exportCsv} onClaude={() => setClaudeOpen(true)} onClose={() => setMenuOpen(false)} />}
        </div>
      </AppHeader>
      <main className="container page">
        <LocalModeBanner />
        {loadError && designTools && <LoadError title="Daftar task gagal dimuat" message={loadError} onRetry={retry} />}
        {/* Baris pilihan halaman (Admin) | alat halaman (diisi halaman lewat navSlot).
            Menu utama pindah ke header (9 Des 2026 sore); baris ini disembunyikan bila kosong. */}
        <div className="navrow">
          {classic && groups.length > 1 && (
            <nav className="tabs hide-mobile" aria-label="Menu">
              {groups.map((g) => {
                const on = g.pages.includes(section);
                return <Link key={g.key} to={groupHref(g)} className={`tab ${on ? "active" : ""}`} aria-current={on ? "page" : undefined}>{groupLabel(g, ALL)}</Link>;
              })}
            </nav>
          )}
          {classic && groups.length > 1 && showSubnav && <span className="nav-sep hide-mobile" aria-hidden="true">|</span>}
          {showSubnav && (
            <nav className="subnav" aria-label={`Pilih ${group.label.toLowerCase()}`}>
              <span className="sr-only">{group.label}:</span>
              {group.pages.map((k) => (
                <Link key={k} to={ALL[k].to} className={`tab ${section === k ? "active" : ""}`} aria-current={section === k ? "page" : undefined}>{ALL[k].label}</Link>
              ))}
            </nav>
          )}
          <span className="nav-slot" ref={setNavSlot} />
        </div>
        {boardsLoading ? (
          <LoadingState title="Memuat halaman…" />
        ) : allowedHere ? (
          <Outlet context={{ navSlot, tasks, allTasks, showToast, copyRequestLink, exportCsv, query, member, members, allMembers, designers, colorOf, isNew, markRead, exportRef, readOnly, helpByCard: help.byCard, cardReads }} />
        ) : (
          <PageState title="Halaman ini tidak tersedia untuk peran Anda"
            action={<Link className="btn btn-outline" to={homePath(member)}>{homeLabel(homePath(member), boards)}</Link>}>
            <p>{audienceOf(section)} Anda masuk sebagai {roleLabel(member.role)}.</p>
          </PageState>
        )}
      </main>
      <nav className={`bottom-nav count-${groups.length + 1}`} aria-label="Navigasi utama">
        {groups.map((g) => {
          const Icon = g.icon;
          const on = g.pages.includes(section);
          return <Link key={g.key} to={groupHref(g)} className={on ? "active" : ""} aria-current={on ? "page" : undefined}><Icon size={22} aria-hidden="true" />{groupLabel(g, ALL)}</Link>;
        })}
        <button type="button" onClick={() => setSheetOpen(true)}><UserRound size={22} aria-hidden="true" />Akun</button>
      </nav>
      {sheetOpen && <AccountMenu auth={accountAuth} mobile onCopy={copyRequestLink} onExport={exportCsv} onClaude={() => setClaudeOpen(true)} onClose={() => setSheetOpen(false)} />}
      {welcome && (
        <TourWelcome canTour={hasTour}
          onLater={() => { setWelcome(false); markTourSeen(auth.member); }}
          onStart={() => { setWelcome(false); markTourSeen(auth.member); setTimeout(startTour, 200); }} />
      )}
      {tour && <PageTour key={`${pathname}-${tour.length}-${tour[0]?.title}`} steps={tour} onClose={() => setTour(null)} />}
      <TrialPanel email={member.email} />
      {videoOpen && videoFor(member) && <VideoGuide video={videoFor(member)} onClose={() => setVideoOpen(false)} />}
      {claudeOpen && MCP_URL && <ConnectClaude showToast={showToast} onClose={() => setClaudeOpen(false)} />}
      {toast}
    </>
  );
}
