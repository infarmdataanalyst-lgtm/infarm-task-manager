// Sambutan tur hanya sekali per akun (14 Des 2026, mockup Page 22 nomor 22.1).
// Supabase: team_members.tour_seen_at (dibaca lewat my_membership, diisi tandai_tur_dilihat()), jadi tidak muncul lagi di perangkat lain.
// Mode uji coba, atau database yang belum diperbarui: localStorage infarm_tour_seen_<email> sebagai cadangan.
import { STORAGE_MODE } from "../config";
import { db } from "./supabaseClient";

const key = (email) => `infarm_tour_seen_${email}`;

export function hasSeenTour(member) {
  if (!member) return true;
  if (member.tour_seen_at) return true;
  try {
    return !!localStorage.getItem(key(member.email));
  } catch {
    return false;
  }
}

export async function markTourSeen(member) {
  if (!member) return;
  const now = new Date().toISOString();
  member.tour_seen_at = member.tour_seen_at || now;
  try {
    localStorage.setItem(key(member.email), now);
  } catch {}
  if (STORAGE_MODE === "local") return;
  const { error } = await db().rpc("tandai_tur_dilihat");
  if (error) console.error("[Infarm] tandai_tur_dilihat gagal (jalankan ulang supabase/schema.sql bila fungsi belum ada).", error);
}
