// Pengingat penilaian 360 dari website Infarm 360 (28 Des 2026): jumlah penilaian, deadline, dan tanda selesai milik akun ini.
// Tabel infarm360_tasks (RLS: hanya baris sendiri, juga untuk Admin/Direksi/SPV), diisi Edge Function "terima-infarm360".
import { useEffect, useState } from "react";
import { STORAGE_MODE } from "../config";
import { daysBetween, fmtDayShort, parseDay, today } from "../lib/dates";
import { db } from "./supabaseClient";

const STALE_MS = 2 * 3600000; // kiriman datang sekitar tiap 10 menit; lebih dari 2 jam = kabar terhenti

// Mode uji coba: contoh untuk satu akun tiruan (Arum), deadline 13 hari lagi.
function localSample(email) {
  if (email !== "arum@contoh.id") return null;
  const d = new Date(today().getTime() + 13 * 86400000);
  const pad = (n) => String(n).padStart(2, "0");
  return {
    period: "Q4 2026", total: 5, done: false, url: "https://contoh.id/penilaian", sent_at: new Date().toISOString(),
    deadline: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  };
}

async function fetchMine(email) {
  if (STORAGE_MODE === "local") return localSample(email);
  const { data, error } = await db().from("infarm360_tasks")
    .select("period, total, deadline, done, url, sent_at").eq("email", email).maybeSingle();
  if (error) throw error;
  return data;
}

// Teks deadline: { text, tone } dengan tone "late" | "today" | "done" | "".
export function dueOf({ deadline, done }) {
  if (done) return { text: "Selesai", tone: "done" };
  if (!deadline) return { text: "", tone: "" };
  const left = daysBetween(today(), parseDay(deadline));
  if (left < 0) return { text: `Lewat ${-left} hari`, tone: "late" };
  if (left === 0) return { text: "Deadline hari ini", tone: "today" };
  return { text: `Deadline ${fmtDayShort(deadline)}`, tone: "" };
}

export const isStale = (sentAt, now = Date.now()) => now - new Date(sentAt).getTime() > STALE_MS;

// null = tidak ada penilaian (atau tabel belum dipasang / gagal dibaca): bagiannya tidak tampil, Tugas saya tetap jalan.
export function useInfarm360(email) {
  const [row, setRow] = useState(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetchMine(email).then((r) => alive && setRow(r || null)).catch(() => {});
    setRow(null);
    load();
    // Kembali dari tab Infarm 360: ambil keadaan terbaru.
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      window.removeEventListener("focus", load);
    };
  }, [email]);
  return row;
}
