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

// ─── Isian dari pegawai ────────────────────────────────────────────
// Kategori form request desain (CATEGORIES di src/config.js; harus sama).
export const KATEGORI_DESAIN = [
  "Social Media Post", "Banner Marketplace", "Promo Material", "Kemasan Baru", "Revisi Kemasan", "Key Visual Marketplace",
  "Email Template", "Product Photo", "Infografis", "Struktur Organisasi", "Poster", "Lainnya",
];

// Link tanpa https:// tetap diterima (padanan normalizeUrl di src/lib/links.js). null = bukan link.
export function rapikanLink(v: string): string | null {
  const t = (v || "").trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") ? u.href : null;
  } catch (_) {
    return null;
  }
}

// "kosong" (atau "-") = mengosongkan isian; undefined = tidak diubah.
export const KOSONG = /^(kosong|kosongkan|hapus|tanpa|tidak ada|-)$/i;

// Task Desain yang berasal dari permintaan bantuan board tim (padanan helpOrigin di boardModel.js).
export const taskBantuan = (t: Pick<TaskDesain, "description">) => /^\[Bantuan untuk .+? · .+?\]/.test(t.description || "");

// ─── Riwayat ───────────────────────────────────────────────────────
// "Kam, 24 Des 2026 10.06" (WIB)
export function tulisWaktu(iso: string): string {
  const jam = new Intl.DateTimeFormat("en-GB", { timeZone: WIB, hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(":", ".");
  return `${tulisTanggal(tanggalWib(iso))} ${jam}`;
}

const AKSI: Record<string, string> = {
  dibuat: "Dibuat", diubah: "Diubah", dipindah: "Dipindahkan", diambil: "Mulai dikerjakan", ditunda: "Ditunda", dilanjutkan: "Dilanjutkan",
  selesai: "Task selesai", revisi: "Task direvisi", dilepas: "Dikembalikan ke Request", ditutup: "Kartu ditutup", dibuka_lagi: "Kartu dibuka lagi",
  dihapus: "Dihapus", dipulihkan: "Dipulihkan", checklist: "Checklist diubah", subtask_ditambah: "Subtask ditambahkan", subtask_diubah: "Subtask diubah",
  subtask_selesai: "Subtask selesai", subtask_dibuka: "Subtask dibuka lagi", subtask_dihapus: "Subtask dihapus", pic_ditentukan: "PIC ditentukan",
  pic_dilepas: "PIC dilepas", lampiran_dihapus: "Lampiran dipindahkan ke Google Drive", bantuan_diminta: "Bantuan diminta", pindah_tempat: "Tempat dipindahkan",
};
export const labelAksi = (a: string) => AKSI[a] || a.replace(/_/g, " ");

const ISIAN: Record<string, string> = {
  title: "Judul", description: "Deskripsi/brief", category: "Kategori", division: "Divisi peminta", requester_name: "Peminta", requested_by: "Peminta",
  due_date: "Deadline", target_date: "Target", status: "Kolom", pic: "PIC", delay_reason: "Alasan Delay", attachments: "Lampiran", reference_links: "Link referensi",
  result_links: "Link hasil", result_note: "Catatan hasil", stage_plan: "Rencana tahap", guests: "Tamu kartu", checklist: "Checklist",
};
function nilaiRiwayat(field: string, v: unknown): string {
  if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) return "(kosong)";
  if (field === "status") return STATUS_DESAIN[String(v)]?.label || String(v);
  if ((field === "due_date" || field === "target_date") && validTanggal(v)) return tulisTanggal(v)!;
  if (field === "stage_plan") return "diubah";
  const t = Array.isArray(v) ? v.join(", ") : String(v);
  return t.length > 160 ? `${t.slice(0, 159)}…` : t;
}
type Ubahan = { field: string; before?: unknown; after?: unknown };
// Isi satu baris riwayat (card_history.detail atau { changes } dari task_history) menjadi teks yang bisa dibaca.
export function uraiRiwayat(aksi: string, detail: Record<string, unknown> | null | undefined): string[] {
  const d = detail || {};
  const out: string[] = [];
  if (d.from || d.to) out.push(`dari ${d.from || "?"} ke ${d.to || "?"}`);
  if (aksi === "dibuat" && d.column) out.push(`di kolom ${d.column}`);
  if (d.reason) out.push(`alasan: ${d.reason}`);
  if (d.kind) out.push(d.kind === "gagal" ? "gagal launching" : "dihentikan");
  if (aksi.startsWith("subtask") || aksi === "bantuan_diminta") {
    if (d.title) out.push(`"${d.title}"`);
    const b = d.before as Record<string, unknown> | undefined;
    if (b) {
      for (const [k, label] of [["title", "Judul"], ["pic", "PIC"], ["start", "Mulai"], ["due", "Deadline"]] as const) {
        if ((b[k] ?? null) !== (d[k] ?? null)) {
          const f = k === "due" || k === "start" ? "due_date" : k;
          out.push(`${label}: ${nilaiRiwayat(f, b[k])} → ${nilaiRiwayat(f, d[k])}`);
        }
      }
    }
  }
  if (aksi === "pindah_tempat" && d.ke) out.push(`ke ${d.ke}`);
  for (const c of (Array.isArray(d.changes) ? d.changes : []) as Ubahan[]) {
    out.push(`${ISIAN[c.field] || c.field}: ${nilaiRiwayat(c.field, c.before)} → ${nilaiRiwayat(c.field, c.after)}`);
  }
  return out;
}

// ─── Kinerja per orang (padanan src/lib/people.js) ─────────────────
export const BEBAN_LEBIH = 5; // OVERLOAD
export const BATAS_TERLAMBAT = 3; // LATE_ALERT

export type Kinerja = {
  aktif: number; bersamaan: number; terlambat: number; selesai: { task: number; kartu: number; subtask: number };
  berDeadline: number; tepat: number; adaData: boolean; daftarTerlambat: { jenis: string; judul: string; deadline: string }[];
};

// tasks = hanya bila orang itu anggota Tim Desain; kartu = kartu di board tempat ia anggota + tugas pribadinya.
export function hitungKinerja(nama: string, tasks: TaskDesain[], kartu: Kartu[], subs: Map<string, Subtask[]>, kolom: Map<string, Kolom>,
  dari: string, sampai: string, hariIni: string): Kinerja {
  const r: Kinerja = { aktif: 0, bersamaan: 0, terlambat: 0, selesai: { task: 0, kartu: 0, subtask: 0 }, berDeadline: 0, tepat: 0, adaData: false, daftarTerlambat: [] };
  const telat = (jenis: string, judul: string, deadline: string) => { r.terlambat += 1; r.daftarTerlambat.push({ jenis, judul, deadline }); };
  const beres = (jenis: "task" | "kartu" | "subtask", pada: string | null, deadline: string | null) => {
    if (!pada || pada < dari || pada > sampai) return;
    r.selesai[jenis] += 1;
    if (deadline) { r.berDeadline += 1; if (pada <= deadline) r.tepat += 1; }
  };
  for (const t of tasks) {
    if (t.pic !== nama) continue;
    r.adaData = true;
    if (t.status === "finish") beres("task", tanggalWib(t.finished_at), t.due_date);
    else {
      r.aktif += 1;
      if (t.status !== "request") r.bersamaan += 1;
      if (taskTerlambat(t, hariIni)) telat("Task Desain", t.title, t.due_date!);
    }
  }
  for (const k of kartu) {
    if (k.pic === nama) {
      r.adaData = true;
      const g = kelompokKartu(kolom.get(k.column_id));
      if (!k.closed && g === "selesai") beres("kartu", tanggalWib(k.column_since), k.target_date);
      else if (!k.closed) {
        r.aktif += 1;
        if (g !== "belum") r.bersamaan += 1;
        if (kartuTerlambat(k, kolom.get(k.column_id), hariIni)) telat("Kartu", k.title, k.target_date!);
      }
    }
    for (const s of subs.get(k.id) || []) {
      if (s.pic !== nama) continue;
      r.adaData = true;
      if (s.done) beres("subtask", tanggalWib(s.done_at), s.due_date);
      else if (!k.closed) {
        r.aktif += 1;
        if (subtaskTerlambat(s, hariIni)) telat("Subtask", `${s.title} (kartu: ${k.title})`, s.due_date!);
      }
    }
  }
  return r;
}

export function nilaiTengah(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// rekan = jumlah pekerjaan bersamaan semua orang yang satu tim (termasuk dirinya), seperti withTeamContext().
export function statusKinerja(k: Kinerja, rekan: number[]): string {
  if (!k.adaData) return "Belum ada data";
  if (k.bersamaan >= BEBAN_LEBIH && k.bersamaan >= 1.5 * nilaiTengah(rekan)) return "Kelebihan beban";
  return k.terlambat >= BATAS_TERLAMBAT ? "Perlu perhatian" : "Normal";
}
