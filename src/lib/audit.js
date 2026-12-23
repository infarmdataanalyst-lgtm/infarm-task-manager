// Halaman Audit (14 Des 2026, mockup Page 19): teks baris riwayat pekerjaan (task Desain + kartu board) dan pengaturan,
// serta penanda "perlu dicek" untuk mode uji coba (di Supabase dihitung audit_pekerjaan() di database; aturannya harus sama).

import { describeEntry } from "./changes";
import { describeHistory } from "../data/boardModel";
import { roleLabel } from "./roles";

// Pilihan "Semua aksi" di tab Pekerjaan (task Desain dan kartu memakai nama aksi yang sebagian sama).
export const WORK_ACTIONS = [
  ["dibuat", "Dibuat"], ["diubah", "Diubah"], ["dipindah", "Dipindahkan"], ["diambil", "Mulai dikerjakan"], ["ditunda", "Ditunda"],
  ["selesai", "Task selesai"], ["revisi", "Task direvisi"], ["ditutup", "Kartu ditutup"], ["dibuka_lagi", "Kartu dibuka lagi"],
  ["dihapus", "Dihapus"], ["dipulihkan", "Dipulihkan"], ["checklist", "Checklist"], ["subtask_diubah", "Subtask diubah"],
  ["subtask_selesai", "Subtask selesai"], ["pic_ditentukan", "PIC ditentukan"], ["lampiran_dihapus", "Lampiran"],
];
// Aksi yang tidak ada di pilihan saringan tetap diberi label baku (dulu jatuh ke "subtask ditambah").
const ACTION_SHORT = {
  ...Object.fromEntries(WORK_ACTIONS),
  subtask_ditambah: "Subtask ditambahkan", subtask_dibuka: "Subtask dibuka lagi", subtask_dihapus: "Subtask dihapus",
  pindah_tempat: "Tempat dipindahkan", bantuan_diminta: "Bantuan diminta", dilanjutkan: "Dilanjutkan", dilepas: "Dikembalikan ke Request",
  pic_dilepas: "PIC dilepas",
};
const TONE = { dihapus: "r", selesai: "g", subtask_selesai: "g", dipindah: "a", ditunda: "a", dibuka_lagi: "a", revisi: "a", ditutup: "a", dipulihkan: "b" };

// { label, tone, text } untuk satu baris tab Pekerjaan.
export function describeWork(r) {
  const label = ACTION_SHORT[r.action] || r.action.replace(/_/g, " ");
  if (r.kind === "task") {
    const d = describeEntry({ action: r.action, changes: r.detail?.changes || [], actorName: r.actorName });
    return { label, tone: TONE[r.action] || "n", text: [d.what, d.details].filter(Boolean).join(" · ") };
  }
  return { label, tone: TONE[r.action] || "n", text: describeHistory({ action: r.action, detail: r.detail || {} }) };
}

export const SETTING_ACTIONS = {
  akun_ditambah: "Akun ditambahkan", akun_dihapus: "Akun dihapus", peran_diubah: "Peran diubah", diaktifkan: "Diaktifkan", dinonaktifkan: "Dinonaktifkan",
  nama_diganti: "Nama diganti", divisi_ditambah: "Divisi ditambahkan", divisi_dihapus: "Divisi dihapus", divisi_diganti: "Nama divisi", spv_divisi: "SPV divisi",
  board_dibuat: "Tim baru", board_dihapus: "Board dihapus", board_diubah: "Board diubah", kolom_ditambah: "Kolom ditambahkan", kolom_dihapus: "Kolom dihapus",
  kolom_diubah: "Kolom diubah", anggota_board_ditambah: "Anggota board", anggota_board_dikeluarkan: "Dikeluarkan dari board", anggota_board_diubah: "Akses board",
  kategori_ditambah: "Kategori ditambahkan", kategori_dihapus: "Kategori dihapus", kategori_diganti: "Nama kategori", kategori_subtask: "Subtask kategori",
};
const S_TONE = { akun_ditambah: "g", diaktifkan: "g", board_dibuat: "g", divisi_ditambah: "g", akun_dihapus: "r", dinonaktifkan: "r", board_dihapus: "r",
  divisi_dihapus: "r", kolom_dihapus: "r", anggota_board_dikeluarkan: "r", kategori_dihapus: "r", peran_diubah: "a", spv_divisi: "a" };
const FIELD = { role: "Peran", active: "Status", name: "Nama", spv: "SPV", access: "Akses", description: "Deskripsi", card_label: "Sebutan kartu",
  first_label: "Tombol tambah", features: "Fitur", division_id: "Divisi", status_group: "Kelompok status", reason_required: "Alasan wajib" };
const GROUP = { belum: "Belum mulai", berjalan: "Berjalan", tertahan: "Tertahan", selesai: "Selesai" };
function val(field, v) {
  if (v === null || v === undefined || v === "") return "(kosong)";
  if (field === "role") return roleLabel(v);
  if (field === "active") return v ? "Aktif" : "Nonaktif";
  if (field === "access") return v === "tamu" ? "Tamu" : "Anggota";
  if (field === "status_group") return GROUP[v] || v;
  if (field === "reason_required") return v ? "ya" : "tidak";
  if (field === "features") return "diubah";
  return String(v);
}
// { label, tone, changes: [{label, before, after}], text }
export function describeSetting(r) {
  const label = SETTING_ACTIONS[r.action] || r.action.replace(/_/g, " ");
  const changes = (r.changes || []).map((c) => ({ label: FIELD[c.field] || c.field, before: val(c.field, c.before), after: val(c.field, c.after),
    only: c.field === "features" || (r.action === "akun_ditambah" || r.action.startsWith("anggota_board")) }));
  let text = "";
  if (r.action.startsWith("kolom_")) text = `Kolom "${r.note}"`;
  else if (r.action.startsWith("kategori_")) text = `Kategori "${r.note}"`;
  else if (r.action.startsWith("anggota_board")) text = r.note;
  return { label, tone: S_TONE[r.action] || "n", changes, text };
}

// ─── Mode uji coba: penanda "perlu dicek" (padanan audit_pekerjaan() di SQL) ───
const wibParts = (iso) => {
  const d = new Date(new Date(iso).getTime() + 7 * 3600e3);
  return { ymd: d.toISOString().slice(0, 10), dow: d.getUTCDay(), hour: d.getUTCHours() };
};
export function localFlag(r, siblings) {
  const { ymd, dow, hour } = wibParts(r.createdAt);
  const changes = r.detail?.changes || [];
  if (r.action === "diubah" && changes.some((c) => ["due_date", "target_date"].includes(c.field) && c.before && c.after && c.after > c.before && c.before < ymd))
    return "deadline dimundurkan setelah lewat";
  const b = r.detail?.before;
  if (r.action === "subtask_diubah" && b?.due && r.detail?.due && r.detail.due > b.due && b.due < ymd) return "deadline subtask dimundurkan setelah lewat";
  if (r.action === "dihapus" && r.actorEmail && (r.itemPic || "") !== r.actorName) return "dihapus oleh bukan PIC";
  const reopen = (x) => x.action === "revisi" || x.action === "dibuka_lagi" || x.fromDone;
  if (reopen(r)) {
    const t = new Date(r.createdAt).getTime();
    const n = siblings.filter((x) => reopen(x) && new Date(x.createdAt).getTime() <= t && new Date(x.createdAt).getTime() > t - 30 * 864e5).length;
    if (n >= 3) return r.kind === "task" ? `selesai lalu dibuka lagi ${n} kali` : "selesai lalu dibuka lagi berkali-kali";
  }
  if (r.actorEmail && (dow === 0 || dow === 6 || hour < 8 || hour >= 17)) return "di luar jam kerja";
  return null;
}
