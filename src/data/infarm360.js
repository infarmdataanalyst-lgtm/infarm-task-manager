// Pengingat penilaian 360 dari website Infarm 360 (28 Des 2026): kemajuan, deadline, dan tanda selesai milik akun ini.
// Tabel infarm360_tasks (RLS: hanya baris sendiri, juga untuk Admin/Direksi/SPV), diisi Edge Function "terima-infarm360".
import { useEffect, useState } from "react";
import { STORAGE_MODE } from "../config";
import { daysBetween, fmtDayShort, parseDay, today } from "../lib/dates";
import { db } from "./supabaseClient";

const STALE_MS = 3 * 3600000; // kiriman cadangan datang tiap jam (bisa telat); lebih dari 3 jam = kabar terhenti

// Mode uji coba: contoh untuk satu akun tiruan (Arum), deadline 13 hari lagi.
function localSample(email) {
  if (email !== "arum@contoh.id") return null;
  const d = new Date(today().getTime() + 13 * 86400000);
  const pad = (n) => String(n).padStart(2, "0");
  return {
    period: "Q4 2026", total: 5, sent: 1, done: false, url: "https://contoh.id/penilaian", sent_at: new Date().toISOString(),
    deadline: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  };
}

async function fetchMine(email) {
  if (STORAGE_MODE === "local") return localSample(email);
  const { data, error } = await db().from("infarm360_tasks")
    .select("*").eq("email", email).maybeSingle();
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

// Kemajuan: "1 dari 7 selesai". sent kosong (pengirim versi lama) = hanya jumlahnya, tanpa bilah.
export function progressOf({ total, sent, done }) {
  const n = done ? total : sent;
  if (n === null || n === undefined) return { text: `${total} penilaian`, pct: null };
  return { text: `${n} dari ${total} selesai`, pct: Math.round((n / total) * 100) };
}

// Butir untuk Kalender di Tugas saya; null = tanpa deadline. Jangan dipakai di Timeline/Kalender board: itu dilihat satu tim.
export function calendarItemOf(row) {
  if (!row?.deadline) return null;
  return {
    id: "infarm360", title: `Isi penilaian 360° ${row.period}`, sub: `Infarm 360 · ${progressOf(row).text}`, start: null, end: row.deadline,
    color: "#00843b", done: row.done, late: dueOf(row).tone === "late", href: row.url, external: true,
  };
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
    // Bel kiriman baru (tanpa data pribadi): baca ulang baris sendiri. SUBSCRIBED juga datang saat tersambung lagi setelah putus.
    const channel = STORAGE_MODE === "local" ? null : db().channel("infarm360-ping")
      .on("postgres_changes", { event: "*", schema: "public", table: "infarm360_ping" }, load)
      .subscribe((status) => status === "SUBSCRIBED" && load());
    return () => {
      alive = false;
      if (channel) db().removeChannel(channel);
      window.removeEventListener("focus", load);
    };
  }, [email]);
  return row;
}
