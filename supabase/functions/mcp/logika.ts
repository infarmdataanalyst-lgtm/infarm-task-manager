// Logika murni server MCP (tanpa Supabase), supaya bisa diuji sendiri (logika_test.ts).
// Aturan di sini padanan dari aplikasi: src/data/boardModel.js (kelompok status, terlambat, lewat rencana, tahap aktif)
// dan src/lib/dates.js. Bila aturan di aplikasi berubah, sesuaikan juga di sini.

export type Kelompok = "belum" | "berjalan" | "tertahan" | "selesai";

export const LABEL_KELOMPOK: Record<Kelompok, string> = {
  belum: "Belum mulai",
  berjalan: "Berjalan",
  tertahan: "Tertahan",
  selesai: "Selesai",
};

// Kolom board Desain (tabel tasks) dipetakan ke kelompok status yang sama dengan board tim.
export const STATUS_DESAIN: Record<string, { label: string; kelompok: Kelompok }> = {
  request: { label: "Request", kelompok: "belum" },
  on_progress: { label: "On Progress", kelompok: "berjalan" },
  delay: { label: "Delay", kelompok: "tertahan" },
  finish: { label: "Finish", kelompok: "selesai" },
};

export const LABEL_PERAN: Record<string, string> = {
  anggota: "Anggota",
  spv: "SPV",
  bod: "Direksi",
  admin: "Admin",
};

export const LABEL_AKSES: Record<string, string> = {
  edit: "bisa mengubah",
  comment: "tamu (melihat kartu terkait dan berkomentar)",
  view: "lihat saja",
};

// ─── Tanggal (selalu WIB, karena server Edge Function berjalan di UTC) ─────
const WIB = "Asia/Jakarta";

export function hariIniWib(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: WIB, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

// Tanggal "YYYY-MM-DD" dari timestamp, menurut WIB.
export function tanggalWib(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return hariIniWib(new Date(iso));
}

const DAY = 86400000;
const keUtc = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

// Selisih hari kalender b - a (keduanya "YYYY-MM-DD").
export function selisihHari(a: string, b: string): number {
  return Math.round((keUtc(b) - keUtc(a)) / DAY);
}

export function tambahHari(ymd: string, n: number): string {
  return new Date(keUtc(ymd) + n * DAY).toISOString().slice(0, 10);
}

// Senin–Minggu pekan yang memuat tanggal itu.
export function pekanDari(ymd: string): { dari: string; sampai: string } {
  const hari = new Date(keUtc(ymd)).getUTCDay(); // 0 = Minggu
  const keSenin = hari === 0 ? -6 : 1 - hari;
  const dari = tambahHari(ymd, keSenin);
  return { dari, sampai: tambahHari(dari, 6) };
}

export function awalBulan(ymd: string): string {
  return `${ymd.slice(0, 7)}-01`;
}

export function validTanggal(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(keUtc(v));
}

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

// "Sen, 21 Des 2026"
export function tulisTanggal(ymd: string | null | undefined): string | null {
  if (!ymd) return null;
  const d = new Date(keUtc(ymd));
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// Keterangan deadline relatif terhadap hari ini: "lewat 2 hari", "hari ini", "besok", "3 hari lagi".
export function keteranganDeadline(due: string | null | undefined, hariIni: string, selesai = false): string | null {
  if (!due) return null;
  if (selesai) return null;
  const n = selisihHari(hariIni, due);
  if (n < 0) return `lewat ${-n} hari`;
  if (n === 0) return "hari ini";
  if (n === 1) return "besok";
  return `${n} hari lagi`;
}

// Kelompok waktu seperti halaman Tugas saya.
export function kelompokWaktu(due: string | null | undefined, hariIni: string): string {
  if (!due) return "Tanpa deadline";
  const n = selisihHari(hariIni, due);
  if (n < 0) return "Terlambat";
  if (n === 0) return "Hari ini";
  if (n <= 7) return "7 hari ke depan";
  return "Nanti";
}

export const URUTAN_KELOMPOK_WAKTU = ["Terlambat", "Hari ini", "7 hari ke depan", "Nanti", "Tanpa deadline"];

// ─── Board umum ────────────────────────────────────────────────────
export type Kolom = { id: string; board_id: string; name: string; position: number; status_group: Kelompok; reason_required: boolean };
export type Kartu = {
  id: string;
  board_id: string;
  column_id: string;
  title: string;
  description: string;
  category: string;
  requested_by: string;
  pic: string | null;
  target_date: string | null;
  column_since: string;
  hold_reason: string | null;
  closed: string | null;
  closed_reason: string | null;
  closed_at: string | null;
  private_owner: string | null;
  stage_plan: Record<string, { start?: string; end?: string }> | null;
  help_for_card: string | null;
  created_by: string | null;
  created_at: string;
};
export type Subtask = {
  id: string;
  card_id: string;
  column_id: string | null;
  title: string;
  pic: string | null;
  start_date: string | null;
  due_date: string | null;
  done: boolean;
  done_at: string | null;
  position: number;
};
export type Riwayat = { card_id: string; action: string; detail: Record<string, unknown>; created_at: string; actor_name: string };

export function kelompokKartu(kolom: Kolom | undefined): Kelompok {
  return kolom?.status_group ?? "belum";
}

// Kartu terlambat: target lewat, belum di kolom Selesai, tidak ditutup (padanan isCardLate).
export function kartuTerlambat(k: Kartu, kolom: Kolom | undefined, hariIni: string): boolean {
  return !k.closed && kelompokKartu(kolom) !== "selesai" && !!k.target_date && k.target_date < hariIni;
}

export function subtaskTerlambat(s: Subtask, hariIni: string): boolean {
  return !s.done && !!s.due_date && s.due_date < hariIni;
}

// Lewat rencana tahap (tidak mengikat, bukan "terlambat"; padanan isPastPlan).
export function lewatRencana(k: Kartu, hariIni: string): string | null {
  const p = k.stage_plan?.[k.column_id];
  if (!p?.end || k.closed || p.end >= hariIni) return null;
  return p.end;
}

// Tahap aktif kartu: kolom sekarang; di kolom Tertahan = kolom asal pindahan terakhir ke Tertahan (padanan activeStageId).
export function tahapAktif(k: Kartu, kolom: Kolom | undefined, riwayat: Riwayat[]): string | null {
  if (kolom?.status_group !== "tertahan") return k.column_id;
  const masuk = riwayat
    .filter((h) => h.card_id === k.id && h.action === "dipindah" && h.detail?.to_id === k.column_id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return (masuk?.detail?.from_id as string) || null;
}

// Subtask yang menahan kartu pindah maju: belum selesai, di tahap aktif sampai sebelum kolom tujuan (padanan moveBlockers dan
// trigger cards_before). Pindah ke Tertahan dan mundur tidak ditahan.
export function subtaskPenahan(subs: Subtask[], tujuan: Kolom, aktif: string | null, kolom: Map<string, Kolom>): Subtask[] {
  const dari = aktif ? kolom.get(aktif)?.position : undefined;
  if (tujuan.status_group === "tertahan" || dari === undefined || tujuan.position <= dari) return [];
  return subs.filter((s) => {
    const c = s.column_id ? kolom.get(s.column_id) : undefined;
    return !s.done && !!c && c.status_group !== "tertahan" && c.position >= dari && c.position < tujuan.position;
  });
}

export function hariDiKolom(k: Kartu, hariIni: string): number {
  return Math.max(0, selisihHari(tanggalWib(k.column_since) || hariIni, hariIni));
}

// ─── Task Desain ───────────────────────────────────────────────────
export type TaskDesain = {
  id: string;
  title: string;
  category: string;
  division: string;
  requester_name: string;
  description: string;
  due_date: string | null;
  status: string;
  pic: string | null;
  delay_reason: string | null;
  result_links: { url: string; label?: string }[] | null;
  reference_links: { url: string; label?: string }[] | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export function taskTerlambat(t: TaskDesain, hariIni: string): boolean {
  return t.status !== "finish" && !!t.due_date && t.due_date < hariIni;
}

// ─── Pencocokan teks ───────────────────────────────────────────────
export function rapikan(s: unknown): string {
  return String(s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Semua kata kunci harus muncul di salah satu teks (tidak peka huruf besar/kecil, cocok sebagian).
export function cocok(kataKunci: string, ...teks: unknown[]): boolean {
  const kata = rapikan(kataKunci).split(" ").filter(Boolean);
  if (!kata.length) return true;
  const isi = rapikan(teks.filter(Boolean).join(" \n "));
  return kata.every((w) => isi.includes(w));
}

// Mencari satu nilai di antara pilihan: persis (slug/nama) dulu, lalu cocok sebagian.
// Hasil: daftar yang cocok (kosong = tidak ada, > 1 = ambigu).
export function cariPilihan<T>(nilai: string, daftar: T[], kunci: (x: T) => string[]): T[] {
  const v = rapikan(nilai);
  if (!v) return [];
  const persis = daftar.filter((x) => kunci(x).some((k) => rapikan(k) === v));
  if (persis.length) return persis;
  return daftar.filter((x) => kunci(x).some((k) => rapikan(k).includes(v) || (v.length >= 3 && cocok(v, k))));
}
