// Peran (multi-divisi, 27 Nov 2026; + Anggota tim dan SPV divisi, 8 Des 2026). Padanan fungsi SQL di supabase/schema.sql:
// my_role(), can_see_design(), can_edit_design(), is_design_lead(), can_see_prodev(), is_admin().
// Database yang menegakkan aturan ini (RLS); di aplikasi hanya untuk menampilkan menu dan tombol yang sesuai.

export const ROLES = {
  designer: { label: "Desainer", team: "Tim Desain" },
  spv_desain: { label: "SPV Tim Desain", team: "Tim Desain" },
  prodev: { label: "Tim Prodev", team: "Product Development" },
  // Anggota tim baru (Content Creator, Sales, ...): board yang dikerjakan diatur di Admin › Divisi & tim.
  anggota: { label: "Anggota tim", team: "Sesuai board" },
  // SPV divisi: semua board di divisi yang menunjuknya (Admin › Divisi & tim).
  spv: { label: "SPV divisi", team: "Sesuai divisi" },
  bod: { label: "BOD", team: "Semua tim (lihat saja)" },
  admin: { label: "Admin", team: "Sistem" },
};

export const ROLE_ORDER = ["designer", "spv_desain", "prodev", "anggota", "spv", "bod", "admin"];

export const roleLabel = (role) => ROLES[role]?.label || role;
export const roleTeam = (role) => ROLES[role]?.team || "";

const is = (member, ...roles) => !!member && roles.includes(member.role);

// Board desain: lihat / ubah. BOD hanya melihat.
export const canSeeDesign = (m) => is(m, "designer", "spv_desain", "bod", "admin");
export const canEditDesign = (m) => is(m, "designer", "spv_desain", "admin");
// SPV Tim Desain / admin: mulai task milik PIC lain, pulihkan task terhapus, Audit desain.
export const isDesignLead = (m) => is(m, "spv_desain", "admin");
// Halaman Prodev (Pengembangan + Katalog).
export const canSeeProdev = (m) => is(m, "prodev", "bod", "admin");
// Mengubah data Prodev (BOD hanya melihat). Padanan SQL: can_edit_prodev().
export const canEditProdev = (m) => is(m, "prodev", "admin");
export const canSeeDashboard = (m) => is(m, "bod", "admin");
export const canAudit = (m) => is(m, "spv_desain", "admin");
export const canManageMembers = (m) => is(m, "admin");

// Halaman pertama setelah login.
export function homePath(m) {
  if (canSeeDashboard(m)) return "/tim/dashboard";
  if (["prodev", "anggota", "spv"].includes(m?.role)) return "/tim/tugas";
  return "/tim";
}
