// Konfigurasi aplikasi: daftar pilihan, status, dan koneksi Supabase.
// Anggota tim (lima peran, lihat src/lib/roles.js) diatur di database (tabel team_members), bukan di sini.

export const CATEGORIES = [
  "Social Media Post",
  "Banner Marketplace",
  "Promo Material",
  "Kemasan Baru",
  "Revisi Kemasan",
  "Key Visual Marketplace",
  "Email Template",
  "Product Photo",
  "Infografis",
  "Struktur Organisasi",
  "Poster",
  "Lainnya",
];

export const DIVISIONS = ["Sales Team", "Bidev Team", "HRD", "Marketing", "Management", "FAT", "Lainnya"];

// Urutan status = urutan kolom Kanban.
export const STATUSES = ["request", "on_progress", "delay", "finish"];

export const STATUS = {
  request: { label: "Request", note: "tentukan PIC di sini" },
  on_progress: { label: "On Progress", note: "waktu berjalan" },
  delay: { label: "Delay", note: "waktu berhenti" },
  finish: { label: "Finish", note: "bulan ini" },
};

// Lampiran request.
export const MAX_ATTACHMENTS = 5;
export const MAX_PDF_BYTES = 5 * 1024 * 1024;
// Lampiran (foto, thumbnail, PDF) dihapus otomatis sekian hari setelah task Finish (atau diarsipkan).
// Harus sama dengan RETENTION_DAYS di supabase/functions/hapus-lampiran/index.ts.
export const ATTACHMENT_RETENTION_DAYS = 30;

// Koneksi Supabase (database bersama). Atur di Vercel → Settings → Environment Variables:
// REACT_APP_SUPABASE_URL dan REACT_APP_SUPABASE_PUBLISHABLE_KEY (atau key lama: REACT_APP_SUPABASE_ANON_KEY).
// Keduanya aman berada di browser; keamanan data diatur oleh aturan di supabase/schema.sql.
export const SUPABASE_URL = (process.env.REACT_APP_SUPABASE_URL || "").trim();
export const SUPABASE_KEY = (process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY || "").trim();

// "supabase" kalau koneksi di atas diatur; selain itu "local" = localStorage browser (mode uji coba).
export const STORAGE_MODE = SUPABASE_URL && SUPABASE_KEY ? "supabase" : "local";

// Konektor Claude (server MCP, Edge Function `mcp`). Menu akun › "Hubungkan ke Claude" hanya tampil bila konektor sudah
// terpasang di proyek Supabase yang dipakai. Sekarang baru proyek dev; setelah dipasang di production (docs/PANDUAN-MCP.md),
// tambahkan ref proyek production di daftar ini. Mode uji coba menampilkan alamat contoh.
const MCP_PROJECTS = ["isiqebotrvgwofyfjwgo"];
const mcpReady = MCP_PROJECTS.some((ref) => SUPABASE_URL.startsWith(`https://${ref}.supabase.co`));
export const MCP_URL = STORAGE_MODE === "local"
  ? "https://contoh.supabase.co/functions/v1/mcp"
  : mcpReady ? `${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/mcp` : "";

// Mode uji coba: akun tiruan pengganti login Google.
export const LOCAL_MEMBERS = [
  // Peran v9: tim diatur lewat keanggotaan board (mode uji coba: boardStore seedLocal / LOCAL_TEAMS).
  { email: "arum@contoh.id", name: "Arum", role: "anggota", color: "#6b4e3d", active: true },
  { email: "denny@contoh.id", name: "Denny", role: "anggota", color: "#00843b", active: true },
  { email: "spv@contoh.id", name: "SPV Marketing", role: "spv", color: "#3f3f46", active: true },
  { email: "spvpd@contoh.id", name: "SPV Product Development", role: "spv", color: "#52525b", active: true },
  { email: "prodev1@contoh.id", name: "Prodev 1", role: "anggota", color: "#0e7490", active: true },
  { email: "prodev2@contoh.id", name: "Prodev 2", role: "anggota", color: "#be185d", active: true },
  { email: "konten1@contoh.id", name: "Konten 1", role: "anggota", color: "#4d7c0f", active: true },
  { email: "bod@contoh.id", name: "Direksi", role: "bod", color: "#b45309", active: true },
  { email: "admin@contoh.id", name: "Admin", role: "admin", color: "#7c3aed", active: true },
];
// Mode uji coba: tim tiap akun tiruan (slug board) dan SPV per divisi. Arum anggota dua tim (contoh filter tim).
export const LOCAL_TEAMS = {
  desain: ["denny@contoh.id", "arum@contoh.id"],
  prodev: ["prodev1@contoh.id", "prodev2@contoh.id"],
  "content-creator": ["arum@contoh.id", "konten1@contoh.id"],
};
export const LOCAL_SPV = { marketing: "spv@contoh.id", "product-development": "spvpd@contoh.id" };
