// Anggota tim (yang boleh masuk board). Dikelola admin di halaman Anggota.
// - Mode Supabase: tabel team_members. Database menegakkan: hanya admin yang bisa mengubah,
//   dan selalu tersisa minimal satu admin aktif (trigger team_members_admin_guard).
// - Mode uji coba: localStorage, awalnya LOCAL_MEMBERS (config.js).

import { LOCAL_MEMBERS, STORAGE_MODE } from "../config";
import { db } from "./supabaseClient";
import { logMemberChange } from "./settingsLog";

const remote = STORAGE_MODE === "supabase";
const LOCAL_KEY = "infarm_members_v8";

export const MEMBER_COLORS = ["#00843b", "#6b4e3d", "#3f3f46", "#0e7490", "#7c3aed", "#b45309", "#be185d"];

function friendly(error) {
  const msg = `${error?.message || ""} ${error?.details || ""} ${error?.code || ""}`;
  if (msg.includes("admin_terakhir")) return new Error("Harus ada minimal satu admin aktif. Tambahkan admin lain dulu.");
  if (msg.includes("duplicate key") || msg.includes("23505")) return new Error("Email ini sudah terdaftar.");
  if (msg.includes("team_members_email_check")) return new Error("Email tidak valid. Pakai huruf kecil, contoh nama@gmail.com.");
  if (msg.includes("row-level security") || msg.includes("permission denied") || msg.includes("42501")) return new Error("Hanya admin yang bisa mengubah anggota.");
  return new Error(error?.message || "Gagal menyimpan anggota. Coba lagi.");
}

const must = ({ data, error }) => {
  if (error) throw friendly(error);
  return data;
};

// ─── Mode uji coba ──────────────────────────────────────────────

// Peran lama (sebelum 8 Des 2026) dibaca sebagai peran baru; keanggotaan timnya dipindah boardStore (migrateLocal).
const LEGACY_ROLE = { designer: "anggota", prodev: "anggota", spv_desain: "spv" };
export const readLocalMembersRaw = () => {
  try {
    const list = JSON.parse(localStorage.getItem(LOCAL_KEY) || "null");
    return Array.isArray(list) ? list : LOCAL_MEMBERS;
  } catch {
    return LOCAL_MEMBERS;
  }
};
export const readLocalMembers = () => readLocalMembersRaw().map((m) => (LEGACY_ROLE[m.role] ? { ...m, role: LEGACY_ROLE[m.role] } : m));

// Anggota baru dari SPV (mode uji coba): peran Anggota, tanpa cek admin.
export function addLocalAnggota({ email, name, color }) {
  const list = readLocalMembers();
  const row = { email, name, role: "anggota", color: color || MEMBER_COLORS[0], active: true };
  localStorage.setItem(LOCAL_KEY, JSON.stringify([...list, row]));
  logMemberChange(null, row);
  return row;
}
export function setLocalActive(email, active) {
  const before = readLocalMembers().find((m) => m.email === email);
  localStorage.setItem(LOCAL_KEY, JSON.stringify(readLocalMembers().map((m) => (m.email === email ? { ...m, active } : m))));
  if (before) logMemberChange(before, { ...before, active });
}

function writeLocal(next) {
  if (!next.some((m) => m.role === "admin" && m.active)) throw friendly({ message: "admin_terakhir" });
  localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
}

// ─── API ────────────────────────────────────────────────────────

export async function listMembers() {
  if (!remote) return [...readLocalMembers()].sort((a, b) => a.name.localeCompare(b.name));
  const { data, error } = await db().from("team_members").select("*").order("name");
  return error ? [] : data;
}

export async function addMember({ email, name, role, color }) {
  const row = { email: email.trim().toLowerCase(), name: name.trim(), role, color, active: true };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) throw new Error("Email tidak valid. Contoh: nama@gmail.com.");
  if (!row.name) throw new Error("Isi nama tampilan.");
  if (!remote) {
    const list = readLocalMembers();
    if (list.some((m) => m.email === row.email)) throw friendly({ code: "23505" });
    writeLocal([...list, row]);
    logMemberChange(null, row);
    return row;
  }
  return must(await db().from("team_members").insert(row).select().single());
}

// fields: { active, role, color }. Nama diganti lewat renameMember (ikut mengganti PIC).
export async function updateMember(email, fields) {
  if (!remote) {
    const before = readLocalMembers().find((m) => m.email === email);
    writeLocal(readLocalMembers().map((m) => (m.email === email ? { ...m, ...fields } : m)));
    if (before) logMemberChange(before, { ...before, ...fields });
    return;
  }
  must(await db().from("team_members").update(fields).eq("email", email).select().single());
}

// Ganti nama akun (14 Des 2026): RPC ubah_nama_anggota (Admin: semua; SPV: Anggota di timnya). PIC task/checklist/kartu/subtask ikut
// diganti, kecuali bila nama lama dipakai beberapa akun. Hasil: { diganti, nama_sama, task, checklist, kartu, subtask }.
export async function renameMember(email, name) {
  const next = String(name || "").trim();
  if (!next) throw new Error("Isi nama.");
  if (next.length > 80) throw new Error("Nama maksimal 80 huruf.");
  if (!remote) {
    const list = readLocalMembers();
    const me = list.find((m) => m.email === email);
    if (!me) throw new Error("Anggota tidak ditemukan.");
    if (me.name === next) return { diganti: false };
    if (list.some((m) => m.email !== email && m.name.trim().toLowerCase() === next.toLowerCase())) throw new Error("Nama ini sudah dipakai akun lain. Pakai nama yang berbeda.");
    const shared = list.some((m) => m.email !== email && m.name === me.name);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list.map((m) => (m.email === email ? { ...m, name: next } : m))));
    logMemberChange(me, { ...me, name: next });
    if (!shared) {
      // Dimuat saat dipakai supaya tidak ada impor melingkar (boardStore mengimpor file ini).
      const [{ renameLocalPic }, { renameLocalBoardPic }] = await Promise.all([import("./localStore"), import("./boardStore")]);
      renameLocalPic(me.name, next);
      renameLocalBoardPic(me.name, next);
    }
    return { diganti: true, nama_sama: shared };
  }
  const { data, error } = await db().rpc("ubah_nama_anggota", { p_email: email, p_name: next });
  if (error) {
    const msg = `${error.message || ""} ${error.hint || ""}`;
    if (msg.includes("nama_dipakai")) throw new Error("Nama ini sudah dipakai akun lain. Pakai nama yang berbeda.");
    if (msg.includes("tidak_boleh")) throw new Error("Kamu tidak bisa mengganti nama akun ini.");
    if (msg.includes("nama_panjang")) throw new Error("Nama maksimal 80 huruf.");
    if (msg.includes("ubah_nama_anggota") || error.code === "PGRST202") throw new Error("Fungsi ganti nama belum ada di database. Jalankan ulang supabase/schema.sql.");
    throw new Error(error.hint || error.message || "Gagal mengganti nama.");
  }
  return data || { diganti: true };
}

export async function removeMember(email) {
  if (!remote) {
    const before = readLocalMembers().find((m) => m.email === email);
    writeLocal(readLocalMembers().filter((m) => m.email !== email));
    if (before) logMemberChange(before, null);
    return;
  }
  must(await db().from("team_members").delete().eq("email", email));
}
