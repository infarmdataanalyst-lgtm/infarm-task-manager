// Tools tahap 3 (24 Des 2026) yang hanya membaca: panduan_aplikasi, riwayat_perubahan, kinerja_orang.
// - Isi panduan ada di panduan.ts, dibuat otomatis dari halaman Panduan (node scripts/buat-panduan-mcp.js); jangan diubah dengan tangan.
// - Riwayat lintas kartu memakai audit_pekerjaan() (halaman Audit) dan hanya untuk SPV, Direksi, Admin (canAudit di src/lib/roles.js).
// - Kinerja per orang hanya untuk SPV (divisinya), Direksi, Admin (canSeePeople); rumusnya hitungKinerja() = src/lib/people.js.

import { z } from "npm:zod@4.4.3";
import type { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.3/server/mcp.js";
import { adalahHasil, BACA, gagal, indeks, jawab, klarifikasi, tautanKartu, tautanTask, tentukanBoard } from "./alat.ts";
import type { Konteks } from "./alat.ts";
import {
  awalBulan, cariPilihan, cocok, hitungKinerja, labelAksi, LABEL_PERAN, pekanDari, rapikan, selisihHari, STATUS_DESAIN, statusKinerja, tambahHari,
  tulisTanggal, tulisWaktu, uraiRiwayat, validTanggal,
} from "./logika.ts";
import type { Kartu, Kinerja, TaskDesain } from "./logika.ts";
import { namaBoard } from "./tulis.ts";
import { PANDUAN } from "./panduan.ts";

// Kata umum yang tidak membantu mencari bagian panduan.
const KATA_UMUM = new Set("bagaimana cara apa apakah yang di ke dari dan atau untuk saya mau ingin bisa dengan pada ini itu kalau bila jika adalah aplikasi task manager infarm tolong caranya dimana mana kenapa mengapa siapa kapan agar supaya".split(" "));

// "menutup" → "utup" (cocok dengan tutup, menutup, ditutup); "memindahkan" → "indah". Cukup untuk pencocokan sebagian, bukan kata dasar baku.
const kataDasar = (w: string) => {
  const x = w.replace(/(nya|kan)$/, "").replace(/^(meng|meny|mem|men|me|ber|di)/, "");
  return x.length >= 4 ? x : w;
};

export function daftarkanAlatInfo(server: McpServer, ctx: Konteks) {
  const { data } = ctx;

  // 24. panduan_aplikasi ──────────────────────────────────────────
  server.registerTool("panduan_aplikasi", {
    title: "Panduan aplikasi",
    description:
      "Cara memakai Infarm Task Manager, dari Panduan penggunaan sesuai peran pengguna. Untuk pertanyaan seperti \"bagaimana cara menutup kartu?\" atau \"di mana mengatur kolom?\". Jawab hanya dari isi yang dikembalikan; bila tidak ada, katakan tidak ada di panduan.",
    inputSchema: {
      pertanyaan: z.string().optional().describe("Kata kunci atau pertanyaan pengguna. Kosongkan untuk melihat daftar bagian."),
      bagian: z.string().optional().describe("Opsional: id bagian dari daftar bagian, untuk membaca bagian itu."),
    },
    annotations: BACA,
  }, async ({ pertanyaan, bagian }: { pertanyaan?: string; bagian?: string }) => {
    const tim = await data.tim();
    const ab = await data.anggotaBoard();
    const desain = tim.find((t) => t.jenis === "desain");
    const diDesain = !!desain && ab.some((x) => x.board_id === desain.board.id && x.email === data.saya.email && x.access === "anggota");
    const peran = data.saya.role;
    // Padanan fits() di GuidePage.js.
    const terlihat = PANDUAN.filter((p) => !p.peran || peran === "admin" || (p.peran.includes(peran) && !(p.tim === "desain" && peran === "anggota" && !diDesain)));
    const daftar = terlihat.map((p) => ({ bagian: p.id, judul: p.judul }));
    const buka = (id?: string) => `${ctx.urlAplikasi}/tim/panduan${id ? `#${id}` : ""}`;
    const isi = (p: (typeof PANDUAN)[number]) => ({ bagian: p.id, judul: p.judul, isi: p.isi, buka: buka(p.id) });
    if (bagian) {
      const p = terlihat.find((x) => x.id === bagian);
      return p ? jawab(data, { peran: LABEL_PERAN[peran], panduan: [isi(p)] }) : jawab(data, { ditemukan: false, catatan: `Bagian "${bagian}" tidak ada untuk peran ini.`, daftar_bagian: daftar });
    }
    const kata = rapikan(pertanyaan).replace(/[^a-z0-9& ]/g, " ").split(" ").filter((w) => w.length > 2 && !KATA_UMUM.has(w)).map(kataDasar);
    if (!kata.length) return jawab(data, { peran: LABEL_PERAN[peran], daftar_bagian: daftar, buka: buka() });
    // Skor: kata yang jarang di panduan lebih menentukan daripada kata yang ada di semua bagian.
    const teks = terlihat.map((p) => ({ p, j: rapikan(p.judul), t: rapikan(p.isi) }));
    // Bagian tentang konektor ini menyebut hampir semua fitur, jadi hanya didahulukan bila memang ditanyakan.
    const soalClaude = /claude|konektor/i.test(pertanyaan || "");
    const hasil = teks.map(({ p, j, t }) => ({
      p,
      skor: (p.id === "claude" && !soalClaude ? 0.2 : 1) * kata.reduce((n, w) => {
        const di = teks.filter((x) => x.t.includes(w) || x.j.includes(w)).length;
        if (!di) return n;
        const kali = t.split(w).length - 1;
        return n + Math.log(1 + teks.length / di) * ((j.includes(w) ? 3 : 0) + (kali ? 1 + Math.min(4, kali / Math.sqrt(t.length / 1000)) : 0));
      }, 0),
    })).filter((x) => x.skor > 0).sort((a, b) => b.skor - a.skor);
    if (!hasil.length) return jawab(data, { ditemukan: false, catatan: "Tidak ada bagian panduan yang memuat kata itu. Coba kata lain, atau buka satu bagian dari daftar.", daftar_bagian: daftar, buka: buka() });
    return jawab(data, {
      peran: LABEL_PERAN[peran],
      panduan: hasil.slice(0, 2).map((x) => isi(x.p)),
      bagian_lain_yang_mungkin: hasil.slice(2, 5).map((x) => ({ bagian: x.p.id, judul: x.p.judul })),
      petunjuk_untuk_claude: "Jawab hanya hal yang ditanyakan, ringkas, dari isi di atas. Bila belum terjawab, panggil lagi dengan bagian = salah satu bagian lain.",
    });
  });

  // 25. riwayat_perubahan ─────────────────────────────────────────
  server.registerTool("riwayat_perubahan", {
    title: "Riwayat perubahan",
    description:
      "Siapa mengubah apa dan kapan, dengan nilai sebelum dan sesudah. Untuk satu kartu atau task Desain (semua akun yang bisa melihatnya), atau lintas kartu dalam satu periode seperti halaman Audit (hanya SPV, Direksi, Admin). Komentar tidak ada di riwayat; lihat detail_kartu.",
    inputSchema: {
      id: z.string().optional().describe("Id kartu atau task Desain."),
      judul: z.string().optional().describe("Judul atau sebagian judul kartu/task, bila id belum diketahui."),
      board: z.string().optional().describe("Opsional: slug atau nama board."),
      orang: z.string().optional().describe("Opsional: nama pelaku perubahan."),
      dari: z.string().optional().describe("Opsional: awal periode YYYY-MM-DD. Untuk riwayat lintas kartu bawaannya 7 hari terakhir."),
      sampai: z.string().optional().describe("Opsional: akhir periode YYYY-MM-DD."),
      hanya_perlu_dicek: z.boolean().optional().describe("Lintas kartu: hanya yang ditandai perlu dicek (mis. deadline dimundurkan setelah lewat)."),
    },
    annotations: BACA,
  }, async ({ id, judul, board, orang, dari, sampai, hanya_perlu_dicek }: { id?: string; judul?: string; board?: string; orang?: string; dari?: string; sampai?: string; hanya_perlu_dicek?: boolean }) => {
    for (const [n, v] of [["dari", dari], ["sampai", sampai]] as const) if (v && !validTanggal(v)) return gagal(`Format ${n} harus YYYY-MM-DD.`);
    if (dari && sampai && sampai < dari) return gagal("Tanggal sampai tidak boleh sebelum tanggal dari.");
    let tim = await data.tim();
    if (board) {
      const r = await tentukanBoard(data, board, false, "Riwayat");
      if (adalahHasil(r)) return r;
      tim = r;
    }
    const mulai = dari ? `${dari}T00:00:00+07:00` : null;
    const akhir = sampai ? `${tambahHari(sampai, 1)}T00:00:00+07:00` : null;

    if (id || judul) {
      const ix = await indeks(data);
      const slugs = new Set(tim.map((t) => t.slug));
      const tasks = await data.taskDesain();
      const cariK = ix.kartu.filter((k) => id ? k.id === id : (!board || slugs.has(ix.timById.get(k.board_id)?.slug || "")) && cocok(judul!, k.title));
      const cariT = tasks.filter((t) => id ? t.id === id : (!board || slugs.has("desain")) && cocok(judul!, t.title));
      type Calon = { k?: Kartu; t?: TaskDesain; judul: string };
      let calon: Calon[] = [...cariK.map((k) => ({ k, judul: k.title })), ...cariT.map((t) => ({ t, judul: t.title }))];
      const persis = judul ? calon.filter((c) => rapikan(c.judul) === rapikan(judul)) : [];
      if (persis.length) calon = persis;
      if (!calon.length) return gagal("Kartu atau task itu tidak ditemukan, atau akun ini tidak punya akses ke sana.");
      if (calon.length > 1) {
        return klarifikasi(data, `Ada ${calon.length} pekerjaan yang cocok dengan "${judul}". Yang mana?`, calon.slice(0, 10).map((c) => c.k
          ? { id: c.k.id, judul: c.judul, board: namaBoard(ix.timById.get(c.k.board_id)), kolom: ix.kolomById.get(c.k.column_id)?.name }
          : { id: c.t!.id, judul: c.judul, board: "Tim Desain", kolom: STATUS_DESAIN[c.t!.status]?.label }), "Tanyakan ke pengguna, lalu panggil lagi dengan id pilihannya.");
      }
      const { k, t } = calon[0];
      type Baris = { created_at: string; actor_name: string; action: string; detail: Record<string, unknown> };
      const baris: Baris[] = k
        ? (await data.riwayatKartu([k.id])).filter((h) => h.card_id === k.id)
        : (await data.riwayatTask(t!.id, 500)).map((h) => ({ ...h, detail: { changes: h.changes } }));
      const saring = baris.filter((h) => (!orang || cocok(orang, h.actor_name)) && (!mulai || new Date(h.created_at) >= new Date(mulai)) && (!akhir || new Date(h.created_at) < new Date(akhir)));
      return jawab(data, {
        judul: calon[0].judul, board: k ? namaBoard(ix.timById.get(k.board_id)) : "Tim Desain", jumlah: saring.length,
        riwayat: saring.slice(0, 60).map((h) => ({ waktu: tulisWaktu(h.created_at), oleh: h.actor_name, aksi: labelAksi(h.action), rincian: uraiRiwayat(h.action, h.detail) })),
        catatan: saring.length > 60 ? "Hanya 60 perubahan terbaru yang ditampilkan. Persempit dengan orang atau periode." : saring.length ? undefined : "Tidak ada perubahan yang cocok.",
        buka: k ? tautanKartu(ctx.urlAplikasi, k, ix.timById.get(k.board_id)) : tautanTask(ctx.urlAplikasi, t!),
      });
    }

    if (!["admin", "bod", "spv"].includes(data.saya.role)) {
      return gagal("Riwayat lintas kartu hanya untuk SPV, Direksi, dan Admin. Untuk satu kartu, sebutkan judul kartunya.");
    }
    const a = dari || tambahHari(sampai || data.hariIni, -6);
    const r = await data.db.rpc("audit_pekerjaan", {
      p_from: `${a}T00:00:00+07:00`, p_to: `${tambahHari(sampai || data.hariIni, 1)}T00:00:00+07:00`, p_board: board ? tim[0].board.id : null,
      p_q: orang || null, p_flag: !!hanya_perlu_dicek, p_limit: 100, p_offset: 0,
    });
    if (r.error) { console.error("mcp audit:", r.error.message); return gagal("Riwayat gagal dimuat. Coba lagi, atau buka halaman Audit di aplikasi."); }
    type Audit = { kind: string; created_at: string; actor_name: string; action: string; detail: Record<string, unknown>; item_title: string; board_name: string; flag: string | null; total: number };
    const semua = (r.data || []) as Audit[];
    const pakai = orang ? semua.filter((h) => cocok(orang, h.actor_name)) : semua;
    const total = Number(semua[0]?.total || 0);
    return jawab(data, {
      periode: `${tulisTanggal(a)} s.d. ${tulisTanggal(sampai || data.hariIni)}`,
      board: board ? namaBoard(tim[0]) : "semua board yang terlihat",
      jumlah_ditampilkan: Math.min(50, pakai.length),
      riwayat: pakai.slice(0, 50).map((h) => ({ waktu: tulisWaktu(h.created_at), oleh: h.actor_name, pekerjaan: h.item_title, board: h.board_name, aksi: labelAksi(h.action),
        rincian: uraiRiwayat(h.action, h.detail), perlu_dicek: h.flag || undefined })),
      catatan: pakai.length > 50 || total > semua.length ? "Masih ada perubahan lain di periode ini. Persempit dengan board, orang, atau periode." : pakai.length ? undefined : "Tidak ada perubahan yang cocok.",
      buka: `${ctx.urlAplikasi}/tim/audit`,
    });
  });

  // 26. kinerja_orang ─────────────────────────────────────────────
  server.registerTool("kinerja_orang", {
    title: "Kinerja per orang",
    description:
      "Beban dan hasil kerja tiap pegawai seperti Kinerja pegawai di Dashboard: sedang dikerjakan, dikerjakan bersamaan, terlambat, selesai dan tepat waktu dalam periode, serta status. Hanya untuk SPV (divisinya), Direksi, dan Admin. Sampaikan angkanya apa adanya, tanpa menilai orangnya.",
    inputSchema: {
      orang: z.string().optional().describe("Opsional: nama satu orang, untuk rinciannya."),
      board: z.string().optional().describe("Opsional: batasi ke anggota satu board/tim."),
      periode: z.enum(["minggu_ini", "bulan_ini"]).optional().describe("Bawaan: bulan_ini. Diabaikan bila dari diisi."),
      dari: z.string().optional().describe("Opsional: awal periode YYYY-MM-DD."),
      sampai: z.string().optional().describe("Opsional: akhir periode YYYY-MM-DD. Bawaan: hari ini."),
    },
    annotations: BACA,
  }, async ({ orang, board, periode = "bulan_ini", dari, sampai }: { orang?: string; board?: string; periode?: "minggu_ini" | "bulan_ini"; dari?: string; sampai?: string }) => {
    const [divisi, ab, anggota, pribadi] = await Promise.all([data.divisi(), data.anggotaBoard(), data.anggota(), data.boardPribadi()]);
    const saya = data.saya;
    const divisiSaya = new Set(divisi.filter((d) => d.spv_email === saya.email).map((d) => d.id));
    const semua = saya.role === "admin" || saya.role === "bod";
    if (!semua && !divisiSaya.size) return gagal("Angka kinerja per orang hanya untuk SPV (divisinya), Direksi, dan Admin.");
    for (const [n, v] of [["dari", dari], ["sampai", sampai]] as const) if (v && !validTanggal(v)) return gagal(`Format ${n} harus YYYY-MM-DD.`);
    const hariIni = data.hariIni;
    const b = sampai || hariIni;
    const a = dari || (periode === "minggu_ini" ? pekanDari(hariIni).dari : awalBulan(hariIni));
    if (b < a) return gagal("Tanggal sampai tidak boleh sebelum tanggal dari.");
    if (selisihHari(a, hariIni) > 119) return gagal(`Lewat Claude, periode paling jauh 120 hari ke belakang. Untuk periode lama, buka Dashboard: ${ctx.urlAplikasi}/tim/dashboard`);
    const lingkup = (await data.tim()).filter((t) => semua || divisiSaya.has(t.divisiId || ""));
    const ix = await indeks(data);
    const tasks = await data.taskDesain();
    type Orang = { email: string; nama: string; boards: Set<string>; tim: string[]; hasil?: Kinerja };
    const daftar = new Map<string, Orang>();
    const ambil = (email: string) => {
      const m = anggota.find((x) => x.email === email && x.active);
      if (!m || !["anggota", "spv"].includes(m.role)) return null;
      if (!daftar.has(email)) daftar.set(email, { email, nama: m.name, boards: new Set(), tim: [] });
      return daftar.get(email)!;
    };
    for (const t of lingkup) for (const x of ab) {
      if (x.board_id !== t.board.id || x.access !== "anggota") continue;
      const o = ambil(x.email);
      if (o) { o.boards.add(t.board.id); o.tim.push(t.nama); }
    }
    for (const p of pribadi) {
      if (!p.owner_email || p.owner_email === saya.email) continue;
      if (!semua && !daftar.has(p.owner_email)) continue;
      ambil(p.owner_email)?.boards.add(p.id);
    }
    const desainId = lingkup.find((t) => t.jenis === "desain")?.board.id;
    for (const o of daftar.values()) {
      o.hasil = hitungKinerja(o.nama, desainId && o.boards.has(desainId) ? tasks : [], ix.kartu.filter((k) => o.boards.has(k.board_id)), ix.subPerKartu, ix.kolomById, a, b, hariIni);
    }
    let pilih = [...daftar.values()];
    if (board) {
      const r = await tentukanBoard(data, board, false, "Kinerja");
      if (adalahHasil(r)) return r;
      pilih = pilih.filter((o) => o.boards.has(r[0].board.id));
    }
    if (orang) {
      const cari = cariPilihan(orang, pilih, (o) => [o.nama]);
      if (cari.length !== 1) {
        return klarifikasi(data, cari.length ? `Ada beberapa orang yang cocok dengan "${orang}". Siapa yang dimaksud?` : `"${orang}" tidak ada di antara pegawai yang kinerjanya bisa dilihat akun ini. Siapa yang dimaksud?`,
          (cari.length ? cari : pilih).map((o) => o.nama), "Tanyakan ke pengguna, lalu panggil lagi dengan nama pilihannya.");
      }
      pilih = cari;
    }
    const RANK = ["Kelebihan beban", "Perlu perhatian", "Normal", "Belum ada data"];
    const isi = pilih.map((o) => {
      const h = o.hasil!;
      const rekan = [...daftar.values()].filter((x) => [...x.boards].some((id) => o.boards.has(id))).map((x) => x.hasil!.bersamaan);
      const s = h.selesai;
      return {
        nama: o.nama, tim: o.tim.length ? o.tim : ["Tugas pribadi"], status: statusKinerja(h, rekan),
        belum_selesai: h.aktif, dikerjakan_bersamaan: h.bersamaan, terlambat_sekarang: h.terlambat,
        selesai_pada_periode: s.task + s.kartu + s.subtask, rincian_selesai: [s.task && `${s.task} task`, s.kartu && `${s.kartu} kartu`, s.subtask && `${s.subtask} subtask`].filter(Boolean).join(", ") || undefined,
        tepat_waktu: h.berDeadline ? `${h.tepat} dari ${h.berDeadline} (${Math.round((h.tepat / h.berDeadline) * 100)}%)` : "belum ada yang ber-deadline",
        daftar_terlambat: orang ? h.daftarTerlambat.map((x) => ({ ...x, deadline: tulisTanggal(x.deadline) })) : undefined,
        buka: `${ctx.urlAplikasi}/tim/dashboard/orang/${encodeURIComponent(o.nama)}`,
      };
    }).sort((x, y) => RANK.indexOf(x.status) - RANK.indexOf(y.status) || y.terlambat_sekarang - x.terlambat_sekarang || x.nama.localeCompare(y.nama));
    return jawab(data, {
      periode: `${tulisTanggal(a)} s.d. ${tulisTanggal(b)}`,
      jumlah_orang: isi.length,
      pegawai: isi.slice(0, 60),
      keterangan: "Terlambat, belum selesai, dan dikerjakan bersamaan = keadaan hari ini. Tepat waktu hanya menghitung pekerjaan yang punya deadline atau target. Kelebihan beban = 5 pekerjaan atau lebih berjalan bersamaan dan jauh di atas rekan setimnya; Perlu perhatian = 3 pekerjaan atau lebih terlambat.",
      catatan: isi.length ? undefined : "Belum ada pegawai yang terlihat di lingkup ini.",
    });
  });
}
