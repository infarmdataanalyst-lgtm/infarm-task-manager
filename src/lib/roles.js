// Peran v9 (8 Des 2026): Direksi, Admin, SPV, Anggota. Padanan fungsi SQL di supabase/schema.sql:
// my_role(), is_spv_of(), in_team(), leads_team(), can_see_design(), can_edit_design(), is_design_lead(), can_see_prodev(), is_admin().
// Database yang menegakkan aturan ini (RLS); di aplikasi hanya untuk menampilkan menu dan tombol yang sesuai.
//
// Peran = tingkat akses. Tim = keanggotaan board (board_members); Tim Desain = board slug "desain".
// SPV = divisions.spv_email: semua yang bisa dilakukan Admin, terbatas di divisinya.
// Fungsi hak di bawah memakai akun yang sudah dilengkapi withAccess() (tim dan divisi SPV-nya).

export const ROLES = {
  anggota: { label: "Anggota", team: "Sesuai tim" },
  spv: { label: "SPV", team: "Satu divisi" },
  bod: { label: "Direksi", team: "Semua (lihat saja)" },
  admin: { label: "Admin", team: "Semua" },
};

export const ROLE_ORDER = ["anggota", "spv", "bod", "admin"];

export const roleLabel = (role) => ROLES[role]?.label || role;
export const roleTeam = (role) => ROLES[role]?.team || "";

// Lengkapi akun dengan tim dan divisi SPV-nya dari daftar board + divisi (yang boleh dibaca semua anggota).
// teams: [{ boardId, slug, kind, name, divisionId, access: "anggota" | "tamu" }]
export function withAccess(member, boards = [], divisions = []) {
  if (!member) return member;
  // Board pribadi (11 Des 2026) bukan tim.
  const teams = boards.filter((b) => b.kind !== "pribadi").flatMap((b) => {
    const m = (b.members || []).find((x) => x.email === member.email);
    return m ? [{ boardId: b.id, slug: b.slug, kind: b.kind, name: b.name, divisionId: b.divisionId, access: m.access }] : [];
  });
  const spvDivisions = divisions.filter((d) => d.spvEmail && d.spvEmail === member.email).map((d) => d.id);
  const boardDivision = Object.fromEntries(boards.map((b) => [b.slug, b.divisionId]));
  return { ...member, teams, spvDivisions, boardDivision };
}

const is = (m, ...roles) => !!m && roles.includes(m.role);
export const isAdmin = (m) => is(m, "admin");
export const isDireksi = (m) => is(m, "bod");
export const isSpvOf = (m, divisionId) => !!m && !!divisionId && (m.spvDivisions || []).includes(divisionId);
export const isSpv = (m) => !!m && (m.spvDivisions || []).length > 0;
export const inTeam = (m, slug) => !!m && (m.teams || []).some((t) => t.slug === slug && t.access === "anggota");
export const leadsTeam = (m, slug) => isAdmin(m) || isSpvOf(m, m?.boardDivision?.[slug]);
// Tim tempat akun ini anggota (bukan tamu), mis. untuk label dan filter Tugas saya.
export const myTeams = (m) => (m?.teams || []).filter((t) => t.access === "anggota");

// Board desain: lihat / ubah. Direksi hanya melihat.
export const canSeeDesign = (m) => isDireksi(m) || leadsTeam(m, "desain") || inTeam(m, "desain");
export const canEditDesign = (m) => leadsTeam(m, "desain") || inTeam(m, "desain");
// SPV divisi Tim Desain / admin: mulai task milik PIC lain, pulihkan task terhapus, Audit desain.
export const isDesignLead = (m) => leadsTeam(m, "desain");
// Data Prodev (analitik + tampilan lama).
export const canSeeProdev = (m) => isDireksi(m) || leadsTeam(m, "prodev") || inTeam(m, "prodev");
export const canEditProdev = (m) => leadsTeam(m, "prodev") || inTeam(m, "prodev");
// Dashboard: Direksi, Admin (semua divisi), SPV (divisinya; bagian per tim dibatasi aksesnya).
// Dashboard untuk semua peran (10 Des 2026: Analitik dilebur ke Dashboard); isinya hanya tim yang terlihat akun itu.
export const canSeeDashboard = () => true;
// Angka kinerja per orang (Dashboard Kinerja pegawai, profil orang): SPV (divisinya), Direksi, Admin (keputusan 10 Des 2026).
export const canSeePeople = (m) => is(m, "bod", "admin") || isSpv(m);
// Kanban semua tim: Direksi, Admin (semua divisi), SPV (divisinya).
export const canSeeAllTeams = (m) => is(m, "bod", "admin") || isSpv(m);
// Audit semua tim (14 Des 2026): Admin dan Direksi semua divisi (Direksi lihat saja), SPV divisinya (RLS audit_pekerjaan/settings_history).
export const canAudit = (m) => !!m && ["admin", "bod", "spv"].includes(m.role);
// Divisi & tim, Atur board: Admin (semua divisi) dan SPV (divisinya).
export const canManageDivision = (m) => isAdmin(m) || isSpv(m);
// Akun Gmail semua peran: hanya Admin. SPV menambah Anggota lewat Divisi & tim.
export const canManageMembers = isAdmin;
// Tugas saya untuk semua peran (11 Des 2026: Direksi juga mencatat tugas pribadi).
export const canSeeMyTasks = (m) => !!m;

// Halaman pertama setelah login.
// Halaman pertama (10 Des 2026, keputusan pemilik proyek): SPV, Direksi, Admin = Dashboard; Anggota = langsung ke board timnya
// (seperti production: Denny/Arum langsung ke board Desain). Anggota beberapa tim: board terakhir yang dibuka di menu Kanban.
export function homePath(m) {
  if (is(m, "bod", "admin") || isSpv(m)) return "/tim/dashboard";
  const teams = myTeams(m);
  let last = null;
  try {
    last = localStorage.getItem(`infarm_last_kanban_${m?.email}`);
  } catch {}
  const pathOf = (key) => (key === "kanban" ? "/tim" : key === "desainUji" ? "/tim/desain-uji" : key?.startsWith("board:") ? `/tim/board/${key.slice(6)}` : null);
  const remembered = pathOf(last);
  if (remembered && (last === "kanban" || last === "desainUji" ? teams.some((t) => t.kind === "desain") : teams.some((t) => `board:${t.slug}` === last))) return remembered;
  const first = teams.find((t) => t.kind === "desain") || teams[0];
  if (!first) return "/tim/tugas";
  return first.kind === "desain" ? "/tim" : `/tim/board/${first.slug}`;
}
