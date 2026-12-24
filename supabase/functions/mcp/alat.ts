// Tools yang membaca data untuk server MCP Infarm Task Manager.
// Tools yang mengubah data ada di tulis.ts, kartu.ts, dan desain.ts; panduan, riwayat, dan kinerja di info.ts.
// Setiap tool mengembalikan JSON (teks) yang lalu disusun Claude menjadi jawaban untuk pegawai.
//
// Perilaku bertanya balik (proaktif), tiga lapis:
// 1. INSTRUKSI (instruksi server, di bawah): arahan umum untuk Claude.
// 2. Deskripsi tool: kapan harus bertanya.
// 3. Jawaban server: bila permintaan ambigu (board tidak disebut padahal akun punya beberapa board, judul kartu cocok dengan
//    beberapa kartu, nama board/orang tidak dikenal), server TIDAK menebak, tetapi mengembalikan
//    { perlu_klarifikasi: true, pertanyaan, pilihan } supaya Claude menanyakannya ke pegawai.

import { z } from "npm:zod@4.4.3";
import type { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.3/server/mcp.js";
import type { Data, Tim } from "./data.ts";
import {
  awalBulan,
  cariPilihan,
  cocok,
  hariDiKolom,
  kartuTerlambat,
  kelompokKartu,
  kelompokWaktu,
  keteranganDeadline,
  LABEL_AKSES,
  LABEL_KELOMPOK,
  LABEL_PERAN,
  lewatRencana,
  pekanDari,
  selisihHari,
  STATUS_DESAIN,
  subtaskTerlambat,
  tahapAktif,
  tanggalWib,
  taskTerlambat,
  tulisTanggal,
  URUTAN_KELOMPOK_WAKTU,
  validTanggal,
} from "./logika.ts";
import type { Kartu, Kelompok, Kolom, Subtask, TaskDesain } from "./logika.ts";

export const INSTRUKSI = `Server ini membaca data Infarm Task Manager (aplikasi task internal Infarm) atas nama pegawai yang login, dan bisa mengubah sebagian data setelah pegawai menyetujuinya. Data yang terlihat sudah dibatasi hak akses akun (Anggota hanya timnya, SPV divisinya, Direksi dan Admin semua).

Cara kerja yang diharapkan:
- Di awal percakapan tentang tugas atau board, panggil profil_saya untuk mengetahui peran dan tim pegawai.
- Pegawai bisa menjadi anggota beberapa tim. Bila pertanyaan tidak menyebut board atau tim dan akun bisa melihat lebih dari satu board, tanyakan dulu board yang dimaksud dengan menyebut pilihannya (atau tawarkan "semua board"). Bila hanya satu board, langsung pakai board itu.
- Bila jawaban tool berisi "perlu_klarifikasi": true, JANGAN menebak. Ajukan "pertanyaan" ke pegawai dengan menyebut "pilihan" yang diberikan, lalu panggil tool lagi dengan pilihan yang dipilih pegawai.
- "Tugas saya" mencakup semua tim pegawai sekaligus, jadi tugas_saya tidak perlu menanyakan board.
- Pertanyaan cara memakai aplikasi ("bagaimana cara…", "di mana…"): panggil panduan_aplikasi dan jawab dari isinya, jangan dari perkiraan.
- "Siapa yang mengubah…" dan "kapan diubah": riwayat_perubahan. Kinerja atau beban per orang: kinerja_orang (hanya SPV, Direksi, Admin).
- Tanggal ditulis dalam WIB. Hari ini ada di setiap jawaban (field "hari_ini").
- Tulis jawaban dalam Bahasa Indonesia yang baik, ringkas, dan sertakan tautan "buka" bila pegawai perlu membuka kartu atau task di aplikasi.

Istilah: board = papan kanban satu tim; kartu = satu pekerjaan di board tim; subtask = bagian kartu dengan PIC dan deadline sendiri; task Desain = request desain di board Tim Desain (kolom Request, On Progress, Delay, Finish); PIC = penanggung jawab. Kelompok status semua board: Belum mulai, Berjalan, Tertahan (Delay di Desain), Selesai.`;

// ─── Bantu ─────────────────────────────────────────────────────────
export type Hasil = { content: { type: "text"; text: string }[]; isError?: boolean };

export const jawab = (data: Data, isi: Record<string, unknown>): Hasil => ({
  content: [{ type: "text", text: JSON.stringify({ hari_ini: tulisTanggal(data.hariIni), ...isi }, null, 1) }],
});

export const klarifikasi = (data: Data, pertanyaan: string, pilihan: unknown[], petunjuk: string): Hasil =>
  jawab(data, { perlu_klarifikasi: true, pertanyaan, pilihan, petunjuk_untuk_claude: petunjuk });

export const gagal = (pesan: string): Hasil => ({ content: [{ type: "text", text: pesan }], isError: true });

export type Konteks = { data: Data; urlAplikasi: string };

export const tautanKartu = (url: string, k: Kartu, tim: Tim | undefined) =>
  tim ? `${url}/tim/board/${tim.slug}/kartu/${k.id}` : `${url}/tim/tugas/kartu/${k.id}`;
export const tautanTask = (url: string, t: TaskDesain) => `${url}/tim/task/${t.id}`;

export const ringkasTeks = (s: string | null | undefined, n = 280) => {
  const t = (s || "").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t || undefined;
};

// Status bantuan seperti di aplikasi (helpStatusText di boardModel.js).
function statusBantuan(kelompok: string, pic: string | null): string {
  if (kelompok === "berjalan") return pic ? `Dikerjakan ${pic}` : "Dikerjakan";
  if (kelompok === "tertahan") return "Ditunda";
  if (kelompok === "selesai") return "Selesai";
  if (kelompok === "ditutup") return "Ditutup";
  return pic ? `Menunggu dimulai ${pic}` : "Belum ada PIC";
}

// Pilihan board untuk pertanyaan balik.
const pilihanTim = (tim: Tim[]) => tim.map((t) => ({ board: t.slug, nama: `${t.divisi ? `${t.divisi} › ` : ""}${t.nama}` }));

// Menentukan board yang dibahas. Mengembalikan daftar tim, atau Hasil klarifikasi.
export async function tentukanBoard(
  data: Data,
  board: string | undefined,
  semua: boolean | undefined,
  apa: string,
): Promise<Tim[] | Hasil> {
  const tim = await data.tim();
  if (!tim.length) return gagal("Akun ini belum bisa melihat board mana pun. Minta Admin atau SPV divisi menambahkan akun ini ke tim.");
  if (board) {
    const hasil = cariPilihan(board, tim, (t) => [t.slug, t.nama, `${t.divisi} ${t.nama}`]);
    if (hasil.length === 1) return hasil;
    if (hasil.length > 1) {
      return klarifikasi(data, `Ada beberapa board yang cocok dengan "${board}". Board mana yang dimaksud?`, pilihanTim(hasil),
        "Tanyakan ke pengguna, lalu panggil lagi dengan board = slug pilihannya.");
    }
    return klarifikasi(data, `Board "${board}" tidak ditemukan di antara board yang bisa dilihat akun ini. Board mana yang dimaksud?`,
      pilihanTim(tim), "Tanyakan ke pengguna, lalu panggil lagi dengan board = slug pilihannya.");
  }
  if (semua || tim.length === 1) return tim;
  return klarifikasi(
    data,
    `Akun ini bisa melihat ${tim.length} board. ${apa} untuk board yang mana, atau semua board?`,
    [...pilihanTim(tim), { board: "(semua)", nama: "Semua board" }],
    "Tanyakan ke pengguna. Lalu panggil lagi dengan board = slug pilihannya, atau semua_board = true bila pengguna memilih semua.",
  );
}

export const adalahHasil = (x: unknown): x is Hasil => !!x && typeof x === "object" && "content" in (x as object);

// Indeks bantu untuk kartu: tim, kolom, subtask per kartu.
export async function indeks(data: Data) {
  const [tim, kolom, kartu, subtask, boards] = await Promise.all([data.tim(), data.kolom(), data.kartu(), data.subtask(), data.boards()]);
  const timById = new Map(tim.map((t) => [t.board.id, t]));
  const kolomById = new Map(kolom.map((c) => [c.id, c]));
  const subPerKartu = new Map<string, Subtask[]>();
  for (const s of subtask) {
    if (!subPerKartu.has(s.card_id)) subPerKartu.set(s.card_id, []);
    subPerKartu.get(s.card_id)!.push(s);
  }
  const pribadiIds = new Set(boards.filter((b) => b.kind === "pribadi").map((b) => b.id));
  return { tim, timById, kolomById, kartu, subPerKartu, pribadiIds };
}

export function ringkasKartu(ctx: Konteks, k: Kartu, tim: Tim | undefined, kol: Kolom | undefined, subs: Subtask[]) {
  const { data } = ctx;
  const hariIni = data.hariIni;
  const kelompok = k.closed ? null : kelompokKartu(kol);
  const selesai = subs.filter((s) => s.done).length;
  const rencana = lewatRencana(k, hariIni);
  return {
    id: k.id,
    judul: k.title,
    board: tim ? `${tim.divisi ? `${tim.divisi} › ` : ""}${tim.nama}` : "Tugas pribadi (tanpa board)",
    kolom: kol?.name,
    keadaan: k.closed ? (k.closed === "gagal" ? "Ditutup: gagal launching" : "Ditutup: dihentikan") : LABEL_KELOMPOK[kelompok!],
    pic: k.pic || "belum ada PIC",
    target: tulisTanggal(k.target_date) || undefined,
    terlambat: kartuTerlambat(k, kol, hariIni) ? keteranganDeadline(k.target_date, hariIni) : undefined,
    alasan_tertahan: kelompok === "tertahan" ? k.hold_reason || undefined : undefined,
    lewat_rencana_tahap: rencana ? `rencana tahap ${kol?.name} berakhir ${tulisTanggal(rencana)} (tidak mengikat)` : undefined,
    hari_di_kolom_ini: k.closed ? undefined : hariDiKolom(k, hariIni),
    subtask: subs.length ? `${selesai} dari ${subs.length} selesai` : undefined,
    kategori: k.category || undefined,
    pribadi: k.private_owner ? true : undefined,
    buka: tautanKartu(ctx.urlAplikasi, k, tim),
  };
}

export function ringkasTask(ctx: Konteks, t: TaskDesain) {
  const hariIni = ctx.data.hariIni;
  return {
    id: t.id,
    judul: t.title,
    board: "Tim Desain",
    kolom: STATUS_DESAIN[t.status]?.label || t.status,
    keadaan: LABEL_KELOMPOK[STATUS_DESAIN[t.status]?.kelompok || "belum"],
    pic: t.pic || "belum ada PIC",
    peminta: `${t.requester_name}${t.division ? ` (${t.division})` : ""}`,
    kategori: t.category,
    deadline: tulisTanggal(t.due_date) || undefined,
    terlambat: taskTerlambat(t, hariIni) ? keteranganDeadline(t.due_date, hariIni) : undefined,
    alasan_delay: t.status === "delay" ? t.delay_reason || undefined : undefined,
    selesai: t.finished_at && t.status === "finish" ? tulisTanggal(tanggalWib(t.finished_at)) : undefined,
    buka: tautanTask(ctx.urlAplikasi, t),
  };
}

// ─── Pendaftaran tools ─────────────────────────────────────────────
export const BACA = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const paramBoard = {
  board: z.string().optional().describe(
    "Slug atau nama board/tim (mis. \"prodev\", \"desain\", \"Content Creator\"). Kosongkan bila pengguna tidak menyebutnya; server akan meminta klarifikasi bila akun punya beberapa board.",
  ),
  semua_board: z.boolean().optional().describe("true bila pengguna memang meminta semua board yang bisa ia lihat."),
};

// Tipe argumen ditulis sendiri: di Deno, tipe registerTool dari SDK tidak menurunkan tipe dari skema zod.
type ArgBoard = { board?: string; semua_board?: boolean };

export function daftarkanAlat(server: McpServer, ctx: Konteks) {
  const { data } = ctx;

  // 1. profil_saya ────────────────────────────────────────────────
  server.registerTool("profil_saya", {
    title: "Profil saya",
    description:
      "Peran, divisi, dan tim (board) akun yang sedang login, beserta hak aksesnya. Panggil di awal percakapan supaya tahu apakah perlu menanyakan board.",
    annotations: BACA,
  }, async () => {
    const [tim, divisi] = await Promise.all([data.tim(), data.divisi()]);
    const ab = await data.anggotaBoard();
    const saya = data.saya;
    const keanggotaan = new Map(ab.filter((x) => x.email === saya.email).map((x) => [x.board_id, x.access]));
    const spvDivisi = divisi.filter((d) => d.spv_email === saya.email).map((d) => d.name);
    return jawab(data, {
      nama: saya.name,
      email: saya.email,
      peran: LABEL_PERAN[saya.role] || saya.role,
      spv_divisi: spvDivisi.length ? spvDivisi : undefined,
      anggota_tim: tim.filter((t) => keanggotaan.get(t.board.id) === "anggota").map((t) => `${t.divisi} › ${t.nama}`),
      tamu_di: tim.filter((t) => keanggotaan.get(t.board.id) === "tamu").map((t) => `${t.divisi} › ${t.nama}`),
      board_yang_bisa_dilihat: tim.map((t) => ({ board: t.slug, nama: `${t.divisi} › ${t.nama}`, akses: LABEL_AKSES[t.akses] })),
      catatan: tim.length > 1
        ? "Akun ini bisa melihat beberapa board. Untuk pertanyaan tentang board (selain tugas saya), tanyakan board yang dimaksud bila pengguna tidak menyebutnya."
        : undefined,
    });
  });

  // 2. tugas_saya ─────────────────────────────────────────────────
  server.registerTool("tugas_saya", {
    title: "Tugas saya",
    description:
      "Isi halaman Tugas saya: kartu, subtask, dan task Desain yang PIC-nya pengguna yang login dan belum selesai, dari semua timnya, dikelompokkan Terlambat / Hari ini / 7 hari ke depan / Nanti / Tanpa deadline. Untuk pertanyaan seperti \"tugas saya minggu ini\", \"apa yang terlambat dari saya\". Tidak perlu menanyakan board.",
    inputSchema: {
      dari: z.string().optional().describe("Batas awal deadline, YYYY-MM-DD (opsional)."),
      sampai: z.string().optional().describe("Batas akhir deadline, YYYY-MM-DD (opsional). Untuk \"minggu ini\" isi Senin dan Minggu pekan ini."),
      hanya_terlambat: z.boolean().optional().describe("true untuk hanya yang sudah lewat deadline."),
      board: z.string().optional().describe("Opsional: batasi ke satu board bila pengguna menyebutnya."),
    },
    annotations: BACA,
  }, async ({ dari, sampai, hanya_terlambat, board }: { dari?: string; sampai?: string; hanya_terlambat?: boolean; board?: string }) => {
    for (const [n, v] of [["dari", dari], ["sampai", sampai]] as const) {
      if (v && !validTanggal(v)) return gagal(`Format ${n} harus YYYY-MM-DD.`);
    }
    let batasBoard: Set<string> | null = null;
    if (board) {
      const r = await tentukanBoard(data, board, false, "Tugas");
      if (adalahHasil(r)) return r;
      batasBoard = new Set(r.map((t) => t.slug));
    }
    const nama = data.saya.name;
    const hariIni = data.hariIni;
    const { timById, kolomById, kartu, subPerKartu } = await indeks(data);
    const tasks = await data.taskDesain();
    type Item = { jenis: string; judul: string; board: string; tahap?: string; deadline?: string; ket?: string; buka: string; _due: string | null };
    const items: Item[] = [];
    for (const k of kartu) {
      if (k.closed) continue;
      const tim = timById.get(k.board_id);
      if (batasBoard && (!tim || !batasBoard.has(tim.slug))) continue;
      const kol = kolomById.get(k.column_id);
      const label = tim ? tim.nama : "Tugas pribadi";
      const buka = tautanKartu(ctx.urlAplikasi, k, tim);
      if (k.pic === nama && kelompokKartu(kol) !== "selesai") {
        items.push({ jenis: k.private_owner ? "Tugas pribadi" : "Kartu", judul: k.title, board: label, tahap: kol?.name,
          deadline: tulisTanggal(k.target_date) || undefined, ket: keteranganDeadline(k.target_date, hariIni) || undefined, buka, _due: k.target_date });
      }
      for (const s of subPerKartu.get(k.id) || []) {
        if (s.pic !== nama || s.done) continue;
        items.push({ jenis: "Subtask", judul: `${s.title} (kartu: ${k.title})`, board: label,
          tahap: s.column_id ? kolomById.get(s.column_id)?.name : undefined,
          deadline: tulisTanggal(s.due_date) || undefined, ket: keteranganDeadline(s.due_date, hariIni) || undefined, buka, _due: s.due_date });
      }
    }
    if (!batasBoard || batasBoard.has("desain")) {
      for (const t of tasks) {
        if (t.pic !== nama || t.status === "finish") continue;
        items.push({ jenis: "Task Desain", judul: t.title, board: "Tim Desain", tahap: STATUS_DESAIN[t.status]?.label,
          deadline: tulisTanggal(t.due_date) || undefined, ket: keteranganDeadline(t.due_date, hariIni) || undefined,
          buka: tautanTask(ctx.urlAplikasi, t), _due: t.due_date });
      }
    }
    const tersaring = items.filter((it) => {
      if (hanya_terlambat && !(it._due && it._due < hariIni)) return false;
      if ((dari || sampai) && !it._due) return false;
      if (dari && it._due! < dari) return false;
      if (sampai && it._due! > sampai) return false;
      return true;
    }).sort((a, b) => (a._due || "9999").localeCompare(b._due || "9999"));
    const kelompok: Record<string, Omit<Item, "_due">[]> = {};
    for (const it of tersaring) {
      const g = kelompokWaktu(it._due, hariIni);
      (kelompok[g] ||= []).push({ ...it, _due: undefined } as Omit<Item, "_due">);
    }
    const urut = Object.fromEntries(URUTAN_KELOMPOK_WAKTU.filter((g) => kelompok[g]).map((g) => [g, kelompok[g]]));
    return jawab(data, {
      untuk: nama,
      saringan: { dari, sampai, hanya_terlambat, board },
      jumlah: tersaring.length,
      tugas: urut,
      catatan: tersaring.length ? undefined : "Tidak ada tugas yang belum selesai dengan saringan ini.",
    });
  });

  // 3. jadwal ─────────────────────────────────────────────────────
  server.registerTool("jadwal", {
    title: "Jadwal",
    description:
      "Deadline dan rencana dalam suatu periode: target kartu, deadline/mulai subtask, rencana tahap kartu, dan deadline task Desain. Bisa per orang. Untuk pertanyaan seperti \"deadline tim Prodev bulan ini\". Bila board tidak disebut dan akun punya beberapa board, server meminta klarifikasi.",
    inputSchema: {
      dari: z.string().optional().describe("Awal periode YYYY-MM-DD. Bawaan: Senin pekan ini."),
      sampai: z.string().optional().describe("Akhir periode YYYY-MM-DD. Bawaan: Minggu pekan ini."),
      orang: z.string().optional().describe("Opsional: nama PIC untuk dibatasi."),
      ...paramBoard,
    },
    annotations: BACA,
  }, async ({ dari, sampai, orang, board, semua_board }: { dari?: string; sampai?: string; orang?: string } & ArgBoard) => {
    const pekan = pekanDari(data.hariIni);
    const a = dari || pekan.dari;
    const b = sampai || (dari ? dari : pekan.sampai);
    if (!validTanggal(a) || !validTanggal(b)) return gagal("Format tanggal harus YYYY-MM-DD.");
    if (b < a) return gagal("Tanggal sampai tidak boleh sebelum tanggal dari.");
    if (selisihHari(a, b) > 186) return gagal("Periode maksimal sekitar 6 bulan. Persempit periodenya.");
    const r = await tentukanBoard(data, board, semua_board, "Jadwal");
    if (adalahHasil(r)) return r;
    const slugs = new Set(r.map((t) => t.slug));
    let pic: string | null = null;
    if (orang) {
      const semua = await data.anggota();
      const hasil = cariPilihan(orang, semua.filter((m) => m.active), (m) => [m.name, m.email]);
      if (hasil.length > 1) {
        return klarifikasi(data, `Ada beberapa orang yang cocok dengan "${orang}". Siapa yang dimaksud?`, hasil.map((m) => m.name),
          "Tanyakan ke pengguna, lalu panggil lagi dengan orang = nama lengkapnya.");
      }
      pic = hasil[0]?.name || orang;
    }
    const { timById, kolomById, kartu, subPerKartu } = await indeks(data);
    const dalam = (d: string | null | undefined) => !!d && d >= a && d <= b;
    const beririsan = (s: string | null | undefined, e: string | null | undefined) => !!(s || e) && (s || e)! <= b && (e || s)! >= a;
    const out: Record<string, unknown>[] = [];
    for (const k of kartu) {
      const tim = timById.get(k.board_id);
      if (!tim || !slugs.has(tim.slug) || k.closed) continue;
      const kol = kolomById.get(k.column_id);
      const buka = tautanKartu(ctx.urlAplikasi, k, tim);
      const selesai = kelompokKartu(kol) === "selesai";
      if ((!pic || k.pic === pic) && dalam(k.target_date)) {
        out.push({ tanggal: k.target_date, jenis: "Target kartu", judul: k.title, board: tim.nama, pic: k.pic, kolom: kol?.name,
          keadaan: selesai ? "selesai" : kartuTerlambat(k, kol, data.hariIni) ? "terlambat" : "belum selesai", buka });
      }
      for (const s of subPerKartu.get(k.id) || []) {
        if (pic && s.pic !== pic) continue;
        if (!beririsan(s.start_date, s.due_date)) continue;
        out.push({ tanggal: s.due_date || s.start_date, mulai: s.start_date || undefined, jenis: "Subtask", judul: s.title, kartu: k.title,
          board: tim.nama, pic: s.pic, tahap: s.column_id ? kolomById.get(s.column_id)?.name : undefined,
          keadaan: s.done ? "selesai" : subtaskTerlambat(s, data.hariIni) ? "terlambat" : "belum selesai", buka });
      }
      if (!pic || k.pic === pic) {
        for (const [colId, rencana] of Object.entries(k.stage_plan || {})) {
          if (!beririsan(rencana?.start, rencana?.end)) continue;
          out.push({ tanggal: rencana.end || rencana.start, mulai: rencana.start, jenis: "Rencana tahap",
            judul: `${kolomById.get(colId)?.name || "Tahap"}: ${k.title}`, board: tim.nama, pic: k.pic, buka });
        }
      }
    }
    if (slugs.has("desain")) {
      for (const t of await data.taskDesain()) {
        if (pic && t.pic !== pic) continue;
        if (!dalam(t.due_date)) continue;
        out.push({ tanggal: t.due_date, jenis: "Deadline task Desain", judul: t.title, board: "Tim Desain", pic: t.pic || "belum ada PIC",
          kolom: STATUS_DESAIN[t.status]?.label, keadaan: t.status === "finish" ? "selesai" : taskTerlambat(t, data.hariIni) ? "terlambat" : "belum selesai",
          buka: tautanTask(ctx.urlAplikasi, t) });
      }
    }
    out.sort((x, y) => String(x.tanggal).localeCompare(String(y.tanggal)));
    const perTanggal: Record<string, unknown[]> = {};
    for (const it of out) {
      const kunci = tulisTanggal(String(it.tanggal))!;
      (perTanggal[kunci] ||= []).push({ ...it, tanggal: undefined, mulai: it.mulai ? tulisTanggal(String(it.mulai)) : undefined });
    }
    return jawab(data, {
      periode: `${tulisTanggal(a)} s.d. ${tulisTanggal(b)}`,
      board: r.map((t) => t.nama),
      orang: pic || undefined,
      jumlah: out.length,
      jadwal: perTanggal,
    });
  });

  // 4. perlu_perhatian ────────────────────────────────────────────
  server.registerTool("perlu_perhatian", {
    title: "Perlu perhatian",
    description:
      "Pekerjaan yang perlu ditindaklanjuti: kartu dan task Desain yang terlambat, tertahan/Delay (dengan alasan), kartu lewat rencana tahap, kartu yang lebih dari 21 hari di satu kolom, subtask terlambat, request Desain tanpa PIC. Bila board tidak disebut dan akun punya beberapa board, server meminta klarifikasi.",
    inputSchema: paramBoard,
    annotations: BACA,
  }, async ({ board, semua_board }: ArgBoard) => {
    const r = await tentukanBoard(data, board, semua_board, "Yang perlu perhatian");
    if (adalahHasil(r)) return r;
    const slugs = new Set(r.map((t) => t.slug));
    const hariIni = data.hariIni;
    const { timById, kolomById, kartu, subPerKartu } = await indeks(data);
    const terlambat: unknown[] = [], tertahan: unknown[] = [], lewat: unknown[] = [], lama: unknown[] = [], subLambat: unknown[] = [], tanpaPic: unknown[] = [];
    for (const k of kartu) {
      const tim = timById.get(k.board_id);
      if (!tim || !slugs.has(tim.slug) || k.closed) continue;
      const kol = kolomById.get(k.column_id);
      const g = kelompokKartu(kol);
      if (g === "selesai") continue;
      const ring = ringkasKartu(ctx, k, tim, kol, subPerKartu.get(k.id) || []);
      if (kartuTerlambat(k, kol, hariIni)) terlambat.push(ring);
      if (g === "tertahan") tertahan.push(ring);
      else if (lewatRencana(k, hariIni)) lewat.push(ring);
      if (g !== "tertahan" && hariDiKolom(k, hariIni) > 21) lama.push(ring);
      if (!k.pic) tanpaPic.push(ring);
      for (const s of subPerKartu.get(k.id) || []) {
        if (subtaskTerlambat(s, hariIni)) {
          subLambat.push({ subtask: s.title, kartu: k.title, board: tim.nama, pic: s.pic, deadline: tulisTanggal(s.due_date),
            terlambat: keteranganDeadline(s.due_date, hariIni), buka: tautanKartu(ctx.urlAplikasi, k, tim) });
        }
      }
    }
    if (slugs.has("desain")) {
      for (const t of await data.taskDesain()) {
        if (t.status === "finish") continue;
        const ring = ringkasTask(ctx, t);
        if (taskTerlambat(t, hariIni)) terlambat.push(ring);
        if (t.status === "delay") tertahan.push(ring);
        if (t.status === "request" && !t.pic) tanpaPic.push(ring);
      }
    }
    const bagian = {
      terlambat,
      tertahan_atau_delay: tertahan,
      subtask_terlambat: subLambat,
      lewat_rencana_tahap: lewat,
      lebih_dari_21_hari_di_satu_kolom: lama,
      belum_ada_pic: tanpaPic,
    };
    const total = Object.values(bagian).reduce((n, x) => n + x.length, 0);
    return jawab(data, {
      board: r.map((t) => t.nama),
      ...Object.fromEntries(Object.entries(bagian).filter(([, v]) => v.length)),
      catatan: total ? undefined : "Tidak ada yang perlu perhatian di board ini.",
    });
  });

  // 5. daftar_board ───────────────────────────────────────────────
  server.registerTool("daftar_board", {
    title: "Daftar board",
    description: "Board (tim) yang bisa dilihat akun ini, per divisi, dengan hak akses, kolom, dan jumlah pekerjaan aktif. Dipakai juga untuk menyusun pilihan saat bertanya balik.",
    annotations: BACA,
  }, async () => {
    const { tim, kartu } = await indeks(data);
    const tasks = await data.taskDesain();
    const perDivisi: Record<string, unknown[]> = {};
    for (const t of tim) {
      const aktif = t.jenis === "desain"
        ? tasks.filter((x) => x.status !== "finish").length
        : kartu.filter((k) => k.board_id === t.board.id && !k.closed && kelompokKartu(t.kolom.find((c) => c.id === k.column_id)) !== "selesai").length;
      (perDivisi[t.divisi || "Tanpa divisi"] ||= []).push({
        board: t.slug,
        nama: t.nama,
        akses: LABEL_AKSES[t.akses],
        kolom: t.jenis === "desain" ? ["Request", "On Progress", "Delay", "Finish"] : t.kolom.map((c) => c.name),
        pekerjaan_aktif: aktif,
        buka: t.jenis === "desain" ? `${ctx.urlAplikasi}/tim` : `${ctx.urlAplikasi}/tim/board/${t.slug}`,
      });
    }
    return jawab(data, { jumlah: tim.length, per_divisi: perDivisi });
  });

  // 6. ringkasan_board ────────────────────────────────────────────
  server.registerTool("ringkasan_board", {
    title: "Ringkasan board",
    description:
      "Kondisi board saat ini: jumlah per kolom, terlambat, tertahan/Delay, selesai bulan ini, dan pekerjaan aktif per PIC. Untuk pertanyaan seperti \"bagaimana kondisi board Desain?\". Bila board tidak disebut dan akun punya beberapa board, server meminta klarifikasi.",
    inputSchema: paramBoard,
    annotations: BACA,
  }, async ({ board, semua_board }: ArgBoard) => {
    const r = await tentukanBoard(data, board, semua_board, "Ringkasan");
    if (adalahHasil(r)) return r;
    const hariIni = data.hariIni;
    const bulanIni = awalBulan(hariIni);
    const { kolomById, kartu } = await indeks(data);
    const hasil = [];
    for (const t of r) {
      if (t.jenis === "desain") {
        const tasks = await data.taskDesain();
        const perKolom = Object.fromEntries(["request", "on_progress", "delay"].map((s) => [STATUS_DESAIN[s].label, tasks.filter((x) => x.status === s).length]));
        const aktif = tasks.filter((x) => x.status !== "finish");
        const perPic: Record<string, number> = {};
        for (const x of aktif) perPic[x.pic || "Belum ada PIC"] = (perPic[x.pic || "Belum ada PIC"] || 0) + 1;
        hasil.push({
          board: `${t.divisi ? `${t.divisi} › ` : ""}${t.nama}`,
          per_kolom: perKolom,
          request_tanpa_pic: tasks.filter((x) => x.status === "request" && !x.pic).length,
          terlambat: aktif.filter((x) => taskTerlambat(x, hariIni)).length,
          delay: perKolom["Delay"],
          selesai_bulan_ini: tasks.filter((x) => x.status === "finish" && (tanggalWib(x.finished_at) || "") >= bulanIni).length,
          aktif_per_pic: perPic,
          buka: `${ctx.urlAplikasi}/tim`,
        });
        continue;
      }
      const milik = kartu.filter((k) => k.board_id === t.board.id);
      const terbuka = milik.filter((k) => !k.closed);
      const aktif = terbuka.filter((k) => kelompokKartu(kolomById.get(k.column_id)) !== "selesai");
      const perPic: Record<string, number> = {};
      for (const k of aktif) perPic[k.pic || "Belum ada PIC"] = (perPic[k.pic || "Belum ada PIC"] || 0) + 1;
      hasil.push({
        board: `${t.divisi} › ${t.nama}`,
        per_kolom: Object.fromEntries(t.kolom.map((c) => [
          `${c.name} (${LABEL_KELOMPOK[c.status_group]})`,
          c.status_group === "selesai"
            ? terbuka.filter((k) => k.column_id === c.id && (tanggalWib(k.column_since) || "") >= bulanIni).length
            : terbuka.filter((k) => k.column_id === c.id).length,
        ])),
        catatan_kolom_selesai: "Kolom kelompok Selesai hanya menghitung yang selesai bulan ini, seperti di aplikasi.",
        terlambat: aktif.filter((k) => kartuTerlambat(k, kolomById.get(k.column_id), hariIni)).length,
        tertahan: aktif.filter((k) => kelompokKartu(kolomById.get(k.column_id)) === "tertahan").length,
        lewat_rencana_tahap: aktif.filter((k) => lewatRencana(k, hariIni)).length,
        selesai_bulan_ini: terbuka.filter((k) => kelompokKartu(kolomById.get(k.column_id)) === "selesai" && (tanggalWib(k.column_since) || "") >= bulanIni).length,
        ditutup_bulan_ini: milik.filter((k) => k.closed && (tanggalWib(k.closed_at) || "") >= bulanIni).length,
        aktif_per_pic: perPic,
        buka: `${ctx.urlAplikasi}/tim/board/${t.slug}`,
      });
    }
    return jawab(data, { ringkasan: hasil });
  });

  // 7. cari_kartu ─────────────────────────────────────────────────
  server.registerTool("cari_kartu", {
    title: "Cari kartu",
    description:
      "Mencari kartu board tim dan task Desain berdasarkan kata kunci (judul, deskripsi/brief, kategori, PIC, peminta, divisi peminta, alasan, judul subtask), board, PIC, dan keadaan. Mencari di semua board yang bisa dilihat bila board tidak disebut. Hasil maksimal 20; persempit bila terlalu banyak.",
    inputSchema: {
      kata_kunci: z.string().optional().describe("Kata yang dicari. Boleh kosong bila memakai saringan lain."),
      board: z.string().optional().describe("Opsional: slug atau nama board."),
      pic: z.string().optional().describe("Opsional: nama PIC."),
      keadaan: z.enum(["aktif", "selesai", "ditutup", "semua"]).optional().describe("Bawaan: aktif (belum selesai). 'selesai' termasuk task Desain Finish 120 hari terakhir; 'ditutup' = kartu dihentikan/gagal launching."),
    },
    annotations: BACA,
  }, async ({ kata_kunci, board, pic, keadaan = "aktif" }: { kata_kunci?: string; board?: string; pic?: string; keadaan?: "aktif" | "selesai" | "ditutup" | "semua" }) => {
    if (!kata_kunci && !board && !pic) return gagal("Isi minimal salah satu: kata_kunci, board, atau pic.");
    let slugs: Set<string> | null = null;
    if (board) {
      const r = await tentukanBoard(data, board, false, "Pencarian");
      if (adalahHasil(r)) return r;
      slugs = new Set(r.map((t) => t.slug));
    }
    const { timById, kolomById, kartu, subPerKartu } = await indeks(data);
    const hasil: { skor: string; isi: unknown }[] = [];
    const cocokPic = (p: string | null) => !pic || cocok(pic, p);
    for (const k of kartu) {
      const tim = timById.get(k.board_id);
      if (slugs && (!tim || !slugs.has(tim.slug))) continue;
      const kol = kolomById.get(k.column_id);
      const g = k.closed ? "ditutup" : kelompokKartu(kol) === "selesai" ? "selesai" : "aktif";
      if (keadaan !== "semua" && g !== keadaan) continue;
      const subs = subPerKartu.get(k.id) || [];
      if (!cocokPic(k.pic) && !(pic && subs.some((s) => cocok(pic, s.pic)))) continue;
      if (kata_kunci && !cocok(kata_kunci, k.title, k.description, k.category, k.pic, k.requested_by, k.hold_reason, k.closed_reason,
        kol?.name, tim?.nama, ...subs.map((s) => s.title))) continue;
      hasil.push({ skor: k.title, isi: ringkasKartu(ctx, k, tim, kol, subs) });
    }
    if (!slugs || slugs.has("desain")) {
      for (const t of await data.taskDesain()) {
        const g = t.status === "finish" ? "selesai" : "aktif";
        if (keadaan === "ditutup" || (keadaan !== "semua" && g !== keadaan)) continue;
        if (!cocokPic(t.pic)) continue;
        if (kata_kunci && !cocok(kata_kunci, t.title, t.description, t.category, t.requester_name, t.division, t.pic, t.delay_reason)) continue;
        hasil.push({ skor: t.title, isi: ringkasTask(ctx, t) });
      }
    }
    // Judul yang memuat kata kunci utuh didahulukan.
    const kk = (kata_kunci || "").toLowerCase();
    hasil.sort((a, b) => Number(!a.skor.toLowerCase().includes(kk)) - Number(!b.skor.toLowerCase().includes(kk)) || a.skor.localeCompare(b.skor));
    return jawab(data, {
      saringan: { kata_kunci, board, pic, keadaan },
      jumlah: hasil.length,
      hasil: hasil.slice(0, 20).map((h) => h.isi),
      catatan: hasil.length > 20
        ? `Ada ${hasil.length} hasil; hanya 20 pertama yang ditampilkan. Tanyakan ke pengguna untuk mempersempit (board, PIC, atau kata kunci lain).`
        : hasil.length ? undefined : "Tidak ada yang cocok. Bisa coba kata lain atau keadaan = semua.",
    });
  });

  // 8. detail_kartu ───────────────────────────────────────────────
  server.registerTool("detail_kartu", {
    title: "Detail kartu",
    description:
      "Detail lengkap satu kartu board tim atau satu task Desain: deskripsi/brief, kolom, PIC, target, subtask per tahap atau checklist, komentar terbaru, status bantuan, dan riwayat terbaru. Cari lewat id (dari hasil tool lain) atau judul. Bila judul cocok dengan beberapa kartu, server meminta klarifikasi.",
    inputSchema: {
      id: z.string().optional().describe("Id kartu atau task (dari hasil tool lain)."),
      judul: z.string().optional().describe("Judul atau sebagian judul, bila id belum diketahui."),
      board: z.string().optional().describe("Opsional: slug atau nama board untuk mempersempit pencarian judul."),
    },
    annotations: BACA,
  }, async ({ id, judul, board }: { id?: string; judul?: string; board?: string }) => {
    if (!id && !judul) return gagal("Isi id atau judul.");
    let slugs: Set<string> | null = null;
    if (board) {
      const r = await tentukanBoard(data, board, false, "Kartu");
      if (adalahHasil(r)) return r;
      slugs = new Set(r.map((t) => t.slug));
    }
    const { timById, kolomById, kartu, subPerKartu } = await indeks(data);
    const tasks = await data.taskDesain();
    type Calon = { jenis: "kartu"; k: Kartu } | { jenis: "task"; t: TaskDesain };
    let calon: Calon[] = [];
    if (id) {
      const k = kartu.find((x) => x.id === id);
      const t = tasks.find((x) => x.id === id);
      if (k) calon = [{ jenis: "kartu", k }];
      else if (t) calon = [{ jenis: "task", t }];
      else return gagal("Kartu atau task dengan id itu tidak ditemukan, atau akun ini tidak punya akses ke sana.");
    } else {
      const ks = kartu.filter((k) => {
        const tim = timById.get(k.board_id);
        return (!slugs || (tim && slugs.has(tim.slug))) && cocok(judul!, k.title);
      });
      const ts = (!slugs || slugs.has("desain")) ? tasks.filter((t) => cocok(judul!, t.title)) : [];
      const persis = [...ks.filter((k) => k.title.toLowerCase() === judul!.toLowerCase()), ...ts.filter((t) => t.title.toLowerCase() === judul!.toLowerCase())];
      const semua: Calon[] = [...ks.map((k) => ({ jenis: "kartu" as const, k })), ...ts.map((t) => ({ jenis: "task" as const, t }))];
      calon = persis.length === 1 ? semua.filter((c) => (c.jenis === "kartu" ? c.k : c.t) === persis[0]) : semua;
      if (!calon.length) return jawab(data, { ditemukan: false, catatan: `Tidak ada kartu atau task yang judulnya cocok dengan "${judul}". Coba cari_kartu dengan kata lain.` });
      if (calon.length > 1) {
        return klarifikasi(data, `Ada ${calon.length} pekerjaan yang judulnya cocok dengan "${judul}". Yang mana?`,
          calon.slice(0, 10).map((c) => c.jenis === "kartu"
            ? { id: c.k.id, judul: c.k.title, board: timById.get(c.k.board_id)?.nama || "Tugas pribadi", kolom: kolomById.get(c.k.column_id)?.name, pic: c.k.pic }
            : { id: c.t.id, judul: c.t.title, board: "Tim Desain", kolom: STATUS_DESAIN[c.t.status]?.label, pic: c.t.pic }),
          "Tanyakan ke pengguna (sebutkan board dan kolomnya), lalu panggil lagi dengan id pilihannya.");
      }
    }
    const c = calon[0];
    if (c.jenis === "task") {
      const t = c.t;
      const [cek, riwayat] = await Promise.all([data.checklist(t.id), data.riwayatTask(t.id)]);
      return jawab(data, {
        jenis: "Task Desain",
        ...ringkasTask(ctx, t),
        brief: ringkasTeks(t.description, 1500),
        dibuat: tulisTanggal(tanggalWib(t.created_at)),
        mulai_dikerjakan: tulisTanggal(tanggalWib(t.started_at)) || undefined,
        link_referensi: (t.reference_links || []).map((l) => l.label ? `${l.label}: ${l.url}` : l.url),
        link_hasil: (t.result_links || []).map((l) => l.url),
        checklist: cek.map((x) => ({ item_id: x.id, item: x.text, pengerja: x.assignee || undefined, selesai: x.done })),
        riwayat_terbaru: riwayat.map((h) => ({ waktu: tulisTanggal(tanggalWib(h.created_at)), oleh: h.actor_name, aksi: h.action })),
      });
    }
    const k = c.k;
    const tim = timById.get(k.board_id);
    const kol = kolomById.get(k.column_id);
    const subs = subPerKartu.get(k.id) || [];
    const [riwayat, komentar, bantuan] = await Promise.all([data.riwayatKartu([k.id]), data.komentar(k.id), data.statusBantuan([k.id])]);
    const aktif = tahapAktif(k, kol, riwayat);
    const kolomBoard = tim?.kolom || [];
    const posAktif = kolomBoard.find((x) => x.id === aktif)?.position;
    const perTahap: Record<string, unknown[]> = {};
    for (const s of subs) {
      const tahap = s.column_id ? kolomById.get(s.column_id) : undefined;
      const nama = tahap?.name || "Tanpa tahap";
      (perTahap[nama] ||= []).push({
        subtask_id: s.id,
        subtask: s.title,
        pic: s.pic,
        mulai: tulisTanggal(s.start_date) || undefined,
        deadline: tulisTanggal(s.due_date) || undefined,
        selesai: s.done,
        terlambat: subtaskTerlambat(s, data.hariIni) ? keteranganDeadline(s.due_date, data.hariIni) : undefined,
        terkunci: !s.done && tahap && posAktif !== undefined && tahap.position > posAktif ? "tahap ini belum dicapai kartu, jadi belum bisa dicentang" : undefined,
      });
    }
    const rencana = Object.entries(k.stage_plan || {}).map(([colId, p]) => ({
      tahap: kolomById.get(colId)?.name, mulai: tulisTanggal(p?.start), akhir: tulisTanggal(p?.end),
    })).filter((x) => x.tahap);
    return jawab(data, {
      jenis: k.private_owner ? "Tugas pribadi" : "Kartu",
      ...ringkasKartu(ctx, k, tim, kol, subs),
      deskripsi: ringkasTeks(k.description, 1500),
      peminta: k.requested_by || undefined,
      urutan_kolom: kolomBoard.map((x) => x.name),
      tahap_aktif: aktif && aktif !== k.column_id ? kolomById.get(aktif)?.name : undefined,
      alasan_ditutup: k.closed ? k.closed_reason : undefined,
      rencana_tahap: rencana.length ? rencana : undefined,
      subtask_per_tahap: perTahap,
      bantuan: bantuan.length
        ? bantuan.map((h) => ({ ke: h.target_name, judul: h.title, status: statusBantuan(h.status_group as string, h.pic as string | null), pic: h.pic || "belum ada PIC",
          deadline: tulisTanggal(h.due_date as string | null) || undefined }))
        : undefined,
      komentar_terbaru: komentar.map((m) => ({ oleh: m.author_name, waktu: tulisTanggal(tanggalWib(m.created_at)), isi: ringkasTeks(m.body, 500) })),
      riwayat_terbaru: riwayat.filter((h) => h.card_id === k.id).slice(0, 10).map((h) => ({
        waktu: tulisTanggal(tanggalWib(h.created_at)), oleh: h.actor_name, aksi: h.action,
        dari: h.detail?.from as string | undefined, ke: h.detail?.to as string | undefined,
      })),
    });
  });

  // 9. request_desain_baru ────────────────────────────────────────
  server.registerTool("request_desain_baru", {
    title: "Request desain baru",
    description:
      "Request desain di kolom Request: yang belum punya PIC dan yang belum pernah dibuka akun ini (tanda \"Baru\" di aplikasi). Hanya untuk akun yang bisa melihat board Desain (Tim Desain, SPV Marketing, Direksi, Admin).",
    inputSchema: {
      sejak: z.string().optional().describe("Opsional: hanya request yang masuk sejak tanggal ini (YYYY-MM-DD), mis. hari ini."),
    },
    annotations: BACA,
  }, async ({ sejak }: { sejak?: string }) => {
    if (sejak && !validTanggal(sejak)) return gagal("Format sejak harus YYYY-MM-DD.");
    const tim = await data.tim();
    if (!tim.some((t) => t.jenis === "desain")) {
      return jawab(data, { tersedia: false, catatan: "Akun ini tidak bisa melihat board Desain, jadi tidak ada request desain yang bisa ditampilkan." });
    }
    const [tasks, dibaca] = await Promise.all([data.taskDesain(), data.taskDibaca()]);
    const req = tasks.filter((t) => t.status === "request" && (!sejak || (tanggalWib(t.created_at) || "") >= sejak))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const isi = (t: TaskDesain) => ({ ...ringkasTask(ctx, t), masuk: tulisTanggal(tanggalWib(t.created_at)), baru: !dibaca.has(t.id) || undefined });
    return jawab(data, {
      sejak: sejak ? tulisTanggal(sejak) : undefined,
      belum_ada_pic: req.filter((t) => !t.pic).map(isi),
      sudah_ada_pic_belum_dimulai: req.filter((t) => t.pic).map(isi),
      jumlah_baru_belum_dibuka: req.filter((t) => !dibaca.has(t.id)).length,
    });
  });

  // 10. ringkasan_tim ─────────────────────────────────────────────
  server.registerTool("ringkasan_tim", {
    title: "Ringkasan tim",
    description:
      "Angka seperti Dashboard untuk semua tim yang terlihat (per divisi): pekerjaan aktif, tertahan/Delay, terlambat, dan selesai bulan ini. Untuk membandingkan tim atau melihat beban kerja. SPV melihat divisinya, Direksi dan Admin semua divisi, Anggota timnya sendiri.",
    inputSchema: {
      divisi: z.string().optional().describe("Opsional: nama divisi untuk dibatasi."),
    },
    annotations: BACA,
  }, async ({ divisi }: { divisi?: string }) => {
    const { tim, kolomById, kartu } = await indeks(data);
    let pilih = tim;
    if (divisi) {
      const div = cariPilihan(divisi, [...new Set(tim.map((t) => t.divisi))], (d) => [d]);
      if (div.length !== 1) {
        return klarifikasi(data, div.length ? `Divisi mana yang dimaksud?` : `Divisi "${divisi}" tidak ditemukan di antara tim yang terlihat. Divisi mana yang dimaksud?`,
          div.length ? div : [...new Set(tim.map((t) => t.divisi))], "Tanyakan ke pengguna, lalu panggil lagi dengan divisi pilihannya.");
      }
      pilih = tim.filter((t) => t.divisi === div[0]);
    }
    const hariIni = data.hariIni;
    const bulanIni = awalBulan(hariIni);
    const tasks = await data.taskDesain();
    const perDivisi: Record<string, unknown[]> = {};
    for (const t of pilih) {
      let angka: Record<string, number>;
      if (t.jenis === "desain") {
        const aktif = tasks.filter((x) => x.status !== "finish");
        angka = {
          aktif: aktif.length,
          tertahan_delay: aktif.filter((x) => x.status === "delay").length,
          terlambat: aktif.filter((x) => taskTerlambat(x, hariIni)).length,
          selesai_bulan_ini: tasks.filter((x) => x.status === "finish" && (tanggalWib(x.finished_at) || "") >= bulanIni).length,
        };
      } else {
        const milik = kartu.filter((k) => k.board_id === t.board.id && !k.closed && !k.private_owner);
        const g = (k: Kartu): Kelompok => kelompokKartu(kolomById.get(k.column_id));
        const aktif = milik.filter((k) => g(k) !== "selesai");
        angka = {
          aktif: aktif.length,
          tertahan_delay: aktif.filter((k) => g(k) === "tertahan").length,
          terlambat: aktif.filter((k) => kartuTerlambat(k, kolomById.get(k.column_id), hariIni)).length,
          selesai_bulan_ini: milik.filter((k) => g(k) === "selesai" && (tanggalWib(k.column_since) || "") >= bulanIni).length,
        };
      }
      (perDivisi[t.divisi || "Tanpa divisi"] ||= []).push({ tim: t.nama, board: t.slug, ...angka });
    }
    return jawab(data, {
      per_divisi: perDivisi,
      catatan: "Aktif = belum selesai. Tugas pribadi tidak dihitung. Dashboard lengkap: " + `${ctx.urlAplikasi}/tim/dashboard`,
    });
  });
}
