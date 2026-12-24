// Tools tahap 3 (24 Des 2026) untuk kartu board tim dan tugas pribadi: buat_kartu, ubah_kartu, tambah_subtask, ubah_subtask,
// buat_tugas_pribadi, minta_bantuan_desain. Pengamannya sama dengan tulis.ts: token pegawai (RLS + trigger yang memutuskan) dan dua langkah
// (ringkasan dulu, baru diubah setelah disetujui = true). Padanan aplikasi: src/data/boardStore.js dan src/pages/board/CardDialogs.js.

import { z } from "npm:zod@4.4.3";
import type { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.3/server/mcp.js";
import type { Tim } from "./data.ts";
import { adalahHasil, gagal, jawab, klarifikasi, ringkasTeks, tautanKartu, tentukanBoard } from "./alat.ts";
import type { Hasil, Konteks } from "./alat.ts";
import { cariPilihan, KATEGORI_DESAIN, KOSONG, rapikan, rapikanLink, tahapAktif, tulisTanggal, validTanggal } from "./logika.ts";
import type { Kartu, Kolom } from "./logika.ts";
import { aksesKartu, milikOrangLain, namaBoard, paramKartu, paramSetuju, paramSubtask, pesanError, pilihKartu, pilihSubtask, setujui, tanpaAkses, TULIS } from "./tulis.ts";
import type { ArgKartu, ArgSubtask, Terpilih } from "./tulis.ts";

const LANGKAH = "Panggil dulu tanpa disetujui untuk mendapat ringkasan, minta persetujuan pengguna, lalu panggil lagi dengan disetujui = true.";
const TGL = "YYYY-MM-DD";

// Panggilan yang terulang (jaringan putus) dalam 2 menit tidak membuat data ganda.
const baruSaja = () => new Date(Date.now() - 120000).toISOString();

function periksaTanggal(...isi: [string, string | undefined][]): Hasil | null {
  for (const [nama, v] of isi) if (v && !KOSONG.test(v) && !validTanggal(v)) return gagal(`Format ${nama} harus ${TGL}, mis. 2026-12-31.`);
  return null;
}

// Orang yang bisa menjadi PIC: anggota aktif board itu (bukan tamu), sama dengan pilihan PIC di aplikasi.
export async function calonPic(ctx: Konteks, boardId: string): Promise<string[]> {
  const [anggota, ab] = await Promise.all([ctx.data.anggota(), ctx.data.anggotaBoard()]);
  const email = new Set(ab.filter((x) => x.board_id === boardId && x.access === "anggota").map((x) => x.email));
  return anggota.filter((m) => m.active && email.has(m.email)).map((m) => m.name).sort((a, b) => a.localeCompare(b));
}

// Nama yang disebut pegawai → nama lengkap anggota board. "saya" = akun yang login.
export async function pilihPic(ctx: Konteks, boardId: string, nama: string, tim: string): Promise<string | Hasil> {
  const calon = await calonPic(ctx, boardId);
  if (!calon.length) return gagal(`${tim} belum punya anggota, jadi PIC belum bisa dipilih. SPV divisi atau Admin perlu menambahkan anggota dulu di Divisi & tim: ${ctx.urlAplikasi}/tim/divisi`);
  const cari = /^(saya|aku|diri sendiri)$/i.test(nama.trim()) ? calon.filter((n) => n === ctx.data.saya.name) : cariPilihan(nama, calon, (n) => [n]);
  if (cari.length === 1) return cari[0];
  return klarifikasi(ctx.data, cari.length ? `Ada beberapa orang yang cocok dengan "${nama}". Siapa yang dimaksud?` : `"${nama}" bukan anggota ${tim}, jadi tidak bisa menjadi PIC. Pilih siapa?`,
    cari.length ? cari : calon, "Tanyakan ke pengguna, lalu panggil lagi dengan nama pilihannya.");
}

async function pilihKategori(ctx: Konteks, tim: Tim, nama: string) {
  const daftar = await ctx.data.kategori(tim.board.id);
  const cari = cariPilihan(nama, daftar, (x) => [x.name]);
  if (cari.length === 1) return cari[0];
  if (!daftar.length) return gagal(`Board ${namaBoard(tim)} tidak memakai kategori. Ulangi tanpa kategori.`);
  return klarifikasi(ctx.data, cari.length ? `Ada beberapa kategori yang cocok dengan "${nama}". Kategori yang mana?` : `Kategori "${nama}" tidak ada di board ${namaBoard(tim)}. Kategori yang mana?`,
    (cari.length ? cari : daftar).map((x) => x.name), "Tanyakan ke pengguna, lalu panggil lagi dengan kategori pilihannya.");
}

// Kolom yang bisa menjadi tahap subtask: semua kecuali kelompok Tertahan.
const kolomTahap = (t: Terpilih): Kolom[] => [...t.ix.kolomById.values()].filter((c) => c.board_id === t.k.board_id && c.status_group !== "tertahan").sort((a, b) => a.position - b.position);

function pilihTahap(ctx: Konteks, t: Terpilih, nama: string): Kolom | Hasil {
  const semua = kolomTahap(t);
  const cari = cariPilihan(nama, semua, (c) => [c.name]);
  if (cari.length === 1) return cari[0];
  return klarifikasi(ctx.data, cari.length ? `Ada beberapa tahap yang cocok dengan "${nama}". Tahap yang mana?` : `Tahap "${nama}" tidak bisa dipakai untuk subtask. Pilih tahap yang mana?`,
    (cari.length ? cari : semua).map((c) => c.name), `Tanyakan ke pengguna, lalu panggil lagi dengan kartu_id = ${t.k.id} dan tahap pilihannya.`);
}

const lewat = (ctx: Konteks, d: string | null | undefined, apa: string) => d && d < ctx.data.hariIni ? `${apa} ${tulisTanggal(d)} sudah lewat.` : undefined;
const saring = (xs: (string | undefined)[]) => { const v = xs.filter((x): x is string => !!x); return v.length ? v : undefined; };

type Ubah = { isian: string; sebelum: string; sesudah: string };

export function daftarkanAlatKartu(server: McpServer, ctx: Konteks) {
  const { data } = ctx;

  // 15. buat_kartu ────────────────────────────────────────────────
  server.registerTool("buat_kartu", {
    title: "Buat kartu",
    description: `MENGUBAH DATA. Membuat kartu baru di kolom pertama satu board tim (bukan board Desain dan bukan tugas pribadi). ${LANGKAH} Judul dan board harus dari pengguna. Bila kategori wajib di board itu atau board tidak disebut, server meminta klarifikasi.`,
    inputSchema: {
      board: z.string().optional().describe("Slug atau nama board/tim. Kosongkan bila pengguna tidak menyebutnya."),
      judul: z.string().describe("Nama kartu, sesuai yang diminta pengguna."),
      kategori: z.string().optional().describe("Kategori kartu dari daftar board itu (lihat info_board)."),
      pic: z.string().optional().describe("Nama PIC, harus anggota board itu. \"saya\" = pengguna sendiri. Bila kosong: pengguna sendiri bila ia anggota board, selain itu tanpa PIC."),
      target: z.string().optional().describe(`Tanggal target ${TGL}.`),
      deskripsi: z.string().optional(),
      pakai_subtask_bawaan: z.boolean().optional().describe("Bawaan true: subtask bawaan kategori ikut dibuat dengan PIC kartu. false bila pengguna tidak mau."),
      disetujui: paramSetuju,
    },
    annotations: TULIS,
  }, async (a: { board?: string; judul: string; kategori?: string; pic?: string; target?: string; deskripsi?: string; pakai_subtask_bawaan?: boolean; disetujui?: boolean }) => {
    const judul = (a.judul || "").trim();
    if (!judul) return gagal("Judul kartu masih kosong. Tanyakan ke pengguna.");
    const salah = periksaTanggal(["target", a.target]);
    if (salah) return salah;
    let tim: Tim;
    if (a.board) {
      const r = await tentukanBoard(data, a.board, false, "Kartu baru");
      if (adalahHasil(r)) return r;
      tim = r[0];
    } else {
      const bisa = (await data.tim()).filter((t) => t.jenis === "umum" && t.akses === "edit");
      if (!bisa.length) return gagal("Akun ini tidak bisa membuat kartu di board mana pun. Yang bisa: anggota tim, SPV divisinya, dan Admin.");
      if (bisa.length > 1) return klarifikasi(data, "Kartu ini dibuat di board yang mana?", bisa.map((t) => ({ board: t.slug, nama: namaBoard(t) })), "Tanyakan ke pengguna, lalu panggil lagi dengan board = slug pilihannya.");
      tim = bisa[0];
    }
    if (tim.jenis === "desain") return gagal(`Board Tim Desain menerima pekerjaan dari form request (${ctx.urlAplikasi}/) atau lewat minta_bantuan_desain dari sebuah kartu, bukan kartu baru.`);
    if (tim.akses !== "edit") return gagal(`Akun ini tidak bisa membuat kartu di board ${namaBoard(tim)}. Yang bisa: anggota tim itu, SPV divisinya, dan Admin.`);
    const pertama = tim.kolom[0];
    if (!pertama) return gagal("Board ini belum punya kolom. Atur dulu di aplikasi.");
    const daftarKategori = await data.kategori(tim.board.id);
    let kategori: { name: string; items: { column?: string; title: string }[] | null } | null = null;
    if (a.kategori && !KOSONG.test(a.kategori)) {
      const r = await pilihKategori(ctx, tim, a.kategori);
      if (adalahHasil(r)) return r;
      kategori = r;
    } else if (daftarKategori.length && String(tim.board.features?.kategori_wajib) === "true") {
      return klarifikasi(data, `Board ${namaBoard(tim)} mewajibkan kategori. Kategori yang mana?`, daftarKategori.map((x) => x.name), "Tanyakan ke pengguna, lalu panggil lagi dengan isian yang sama dan kategori pilihannya.");
    }
    let pic: string | null = null;
    if (a.pic && !KOSONG.test(a.pic)) {
      const r = await pilihPic(ctx, tim.board.id, a.pic, `tim ${tim.nama}`);
      if (adalahHasil(r)) return r;
      pic = r;
    } else if (!a.pic && (await calonPic(ctx, tim.board.id)).includes(data.saya.name)) pic = data.saya.name;
    const bawaan = kategori?.items || [];
    const pakai = a.pakai_subtask_bawaan !== false && !!bawaan.length && !!pic;
    const target = a.target && !KOSONG.test(a.target) ? a.target : null;
    const rincian = {
      judul, board: namaBoard(tim), kolom: pertama.name, kategori: kategori?.name, pic: pic || "belum ada PIC", target: tulisTanggal(target) || "belum ada",
      deskripsi: ringkasTeks(a.deskripsi, 1000), subtask_bawaan: pakai ? bawaan.map((x) => x.column ? `${x.column}: ${x.title}` : x.title) : undefined,
    };
    if (!a.disetujui) {
      const kembar = (await data.kartu()).some((k) => k.board_id === tim.board.id && !k.closed && rapikan(k.title) === rapikan(judul));
      return setujui(ctx, "Membuat kartu baru", { ...rincian, perhatian: saring([
        kembar ? "Sudah ada kartu dengan judul yang sama di board ini." : undefined,
        lewat(ctx, target, "Target"),
        bawaan.length && a.pakai_subtask_bawaan !== false && !pic ? `${bawaan.length} subtask bawaan kategori ini tidak ikut dibuat karena belum ada PIC.` : undefined,
      ]) });
    }
    const ada = await data.db.from("cards").select("id").eq("board_id", tim.board.id).eq("title", judul).eq("created_by", data.saya.email).gte("created_at", baruSaja()).limit(1);
    const lama = ada.data?.[0];
    if (lama) return jawab(data, { berhasil: true, sudah_ada: true, catatan: "Kartu ini baru saja dibuat, jadi tidak dibuat dua kali.", kartu_id: lama.id, ...rincian, buka: tautanKartu(ctx.urlAplikasi, { id: lama.id } as Kartu, tim) });
    const r = await data.db.from("cards").insert({
      board_id: tim.board.id, column_id: pertama.id, position: Date.now() / 1000, title: judul, description: (a.deskripsi || "").trim(),
      category: kategori?.name || "", pic, target_date: target,
    }).select("id").single();
    if (r.error) return gagal(pesanError(r.error));
    const id = r.data.id as string;
    let masalah: string | undefined;
    if (pakai) {
      const s = await data.db.from("subtasks").insert(bawaan.map((x, i) => ({
        card_id: id, column_id: tim.kolom.find((c) => c.name === x.column)?.id || null, title: x.title, pic, position: i + 1 })));
      if (s.error) masalah = `Kartu sudah dibuat, tetapi subtask bawaan gagal ditambahkan: ${pesanError(s.error)}`;
    }
    return jawab(data, { berhasil: true, tindakan: "Kartu dibuat", kartu_id: id, ...rincian, ...(masalah ? { subtask_bawaan: undefined, masalah } : {}), buka: tautanKartu(ctx.urlAplikasi, { id } as Kartu, tim) });
  });

  // 16. ubah_kartu ────────────────────────────────────────────────
  server.registerTool("ubah_kartu", {
    title: "Ubah kartu",
    description: `MENGUBAH DATA. Mengubah judul, deskripsi, kategori, PIC, atau target satu kartu board tim atau tugas pribadi. Isi hanya yang diminta diubah. ${LANGKAH} Untuk memindahkan kolom pakai pindah_kartu. Bukan untuk task Desain.`,
    inputSchema: {
      ...paramKartu,
      judul_baru: z.string().optional(),
      deskripsi: z.string().optional().describe("Menggantikan seluruh deskripsi lama. \"kosong\" untuk mengosongkan."),
      kategori: z.string().optional().describe("Dari daftar kategori board. \"kosong\" untuk mengosongkan bila tidak wajib."),
      pic: z.string().optional().describe("Nama PIC baru, harus anggota board itu. \"saya\" = pengguna sendiri. \"kosong\" untuk melepas PIC."),
      target: z.string().optional().describe(`Tanggal target baru ${TGL}. "kosong" untuk menghapus target.`),
      disetujui: paramSetuju,
    },
    annotations: TULIS,
  }, async ({ judul_baru, deskripsi, kategori, pic, target, disetujui, ...a }: ArgKartu & { judul_baru?: string; deskripsi?: string; kategori?: string; pic?: string; target?: string; disetujui?: boolean }) => {
    if ([judul_baru, deskripsi, kategori, pic, target].every((x) => x === undefined)) return gagal("Belum ada yang diubah. Tanyakan ke pengguna apa yang mau diubah: judul, deskripsi, kategori, PIC, atau target.");
    const salah = periksaTanggal(["target", target]);
    if (salah) return salah;
    const t = await pilihKartu(ctx, a);
    if (adalahHasil(t)) return t;
    const { k, tim } = t;
    const akses = await aksesKartu(ctx, k.id);
    if (akses !== "edit") return tanpaAkses(ctx, t, akses, "Mengubah kartu");
    const baru: Record<string, string | null> = {};
    const ubah: Ubah[] = [];
    const catat = (kolom: string, isian: string, lama: string | null, v: string | null, tulis: (x: string | null) => string = (x) => ringkasTeks(x, 400) || "(kosong)") => {
      if ((lama || "") === (v || "")) return;
      baru[kolom] = v;
      ubah.push({ isian, sebelum: tulis(lama), sesudah: tulis(v) });
    };
    if (judul_baru !== undefined) {
      if (!judul_baru.trim()) return gagal("Judul kartu tidak bisa dikosongkan.");
      catat("title", "Judul", k.title, judul_baru.trim());
    }
    if (deskripsi !== undefined) catat("description", "Deskripsi", k.description, KOSONG.test(deskripsi.trim()) ? "" : deskripsi.trim());
    if (kategori !== undefined) {
      if (KOSONG.test(kategori.trim())) {
        if (!k.private_owner && !k.help_for_card && String(tim?.board.features?.kategori_wajib) === "true") return gagal("Kategori wajib diisi di board ini, jadi tidak bisa dikosongkan.");
        catat("category", "Kategori", k.category, "");
      } else {
        if (!tim) return gagal("Kategori tugas pribadi tanpa board diatur di aplikasi.");
        const r = await pilihKategori(ctx, tim, kategori);
        if (adalahHasil(r)) return r;
        catat("category", "Kategori", k.category, r.name);
      }
    }
    if (pic !== undefined) {
      if (k.private_owner) return gagal("PIC tugas pribadi selalu pemiliknya, jadi tidak bisa diganti.");
      if (KOSONG.test(pic.trim())) catat("pic", "PIC", k.pic, null);
      else {
        const r = await pilihPic(ctx, k.board_id, pic, `tim ${tim?.nama}`);
        if (adalahHasil(r)) return r;
        catat("pic", "PIC", k.pic, r);
      }
    }
    if (target !== undefined) catat("target_date", "Target", k.target_date, KOSONG.test(target.trim()) ? null : target, (x) => tulisTanggal(x) || "(kosong)");
    const buka = tautanKartu(ctx.urlAplikasi, k, tim);
    const rincian = { kartu_id: k.id, kartu: k.title, board: namaBoard(tim), kolom: t.kol?.name };
    if (!ubah.length) return jawab(data, { berhasil: true, tidak_ada_perubahan: true, catatan: "Isinya memang sudah seperti itu.", ...rincian, buka });
    if (!disetujui) {
      return setujui(ctx, "Mengubah kartu", { ...rincian, perubahan: ubah, perhatian: saring([milikOrangLain(ctx, k), lewat(ctx, baru.target_date, "Target"),
        "description" in baru && k.description ? "Deskripsi lama diganti seluruhnya." : undefined]) });
    }
    const r = await data.db.from("cards").update(baru).eq("id", k.id).select("id");
    if (r.error) return gagal(pesanError(r.error));
    if (!r.data?.length) return gagal("Akun ini tidak punya akses untuk tindakan ini.");
    return jawab(data, { berhasil: true, tindakan: "Kartu diubah", ...rincian, perubahan: ubah, buka });
  });

  // 17. tambah_subtask ────────────────────────────────────────────
  server.registerTool("tambah_subtask", {
    title: "Tambah subtask",
    description: `MENGUBAH DATA. Menambahkan satu subtask ke kartu board tim atau tugas pribadi. PIC wajib; bila tidak disebut, server menanyakannya. ${LANGKAH} Untuk task Desain pakai checklist_desain.`,
    inputSchema: {
      ...paramKartu,
      judul: z.string().describe("Nama subtask."),
      pic: z.string().optional().describe("Nama PIC, harus anggota board itu. \"saya\" = pengguna sendiri. Tugas pribadi: tidak perlu diisi."),
      tahap: z.string().optional().describe("Nama kolom/tahap subtask. Bawaan: tahap kartu sekarang."),
      mulai: z.string().optional().describe(`Tanggal mulai ${TGL} (opsional).`),
      deadline: z.string().optional().describe(`Deadline ${TGL} (opsional).`),
      disetujui: paramSetuju,
    },
    annotations: TULIS,
  }, async ({ judul, pic, tahap, mulai, deadline, disetujui, ...a }: ArgKartu & { judul: string; pic?: string; tahap?: string; mulai?: string; deadline?: string; disetujui?: boolean }) => {
    const nama = (judul || "").trim();
    if (!nama) return gagal("Nama subtask masih kosong. Tanyakan ke pengguna.");
    const salah = periksaTanggal(["mulai", mulai], ["deadline", deadline]);
    if (salah) return salah;
    const [dari, sampai] = [mulai, deadline].map((x) => x && !KOSONG.test(x) ? x : null);
    if (dari && sampai && dari > sampai) return gagal("Tanggal mulai harus sebelum atau sama dengan deadline.");
    const t = await pilihKartu(ctx, a);
    if (adalahHasil(t)) return t;
    const { k, tim, kol, subs, ix } = t;
    const akses = await aksesKartu(ctx, k.id);
    if (akses !== "edit") return tanpaAkses(ctx, t, akses, "Menambahkan subtask");
    let orang: string;
    if (k.private_owner) orang = k.pic!;
    else if (!pic || KOSONG.test(pic)) {
      const calon = await calonPic(ctx, k.board_id);
      if (!calon.length) return await pilihPic(ctx, k.board_id, "", `Tim ${tim?.nama}`) as Hasil;
      return klarifikasi(data, `Siapa PIC subtask "${nama}"?${k.pic ? ` PIC kartunya ${k.pic}.` : ""}`, calon, `Tanyakan ke pengguna, lalu panggil lagi dengan kartu_id = ${k.id} dan PIC pilihannya.`);
    } else {
      const r = await pilihPic(ctx, k.board_id, pic, `tim ${tim?.nama}`);
      if (adalahHasil(r)) return r;
      orang = r;
    }
    let kolom: Kolom;
    if (tahap) {
      const r = pilihTahap(ctx, t, tahap);
      if (adalahHasil(r)) return r;
      kolom = r;
    } else {
      const aktif = tahapAktif(k, kol, kol?.status_group === "tertahan" ? await data.riwayatKartu([k.id]) : []);
      const c = aktif ? ix.kolomById.get(aktif) : undefined;
      if (!c || c.status_group === "tertahan") return klarifikasi(data, "Subtask ini untuk tahap yang mana?", kolomTahap(t).map((x) => x.name), `Tanyakan ke pengguna, lalu panggil lagi dengan kartu_id = ${k.id} dan tahap pilihannya.`);
      kolom = c;
    }
    const rincian = { kartu_id: k.id, kartu: k.title, board: namaBoard(tim), subtask: nama, pic: orang, tahap: kolom.name, mulai: tulisTanggal(dari) || undefined, deadline: tulisTanggal(sampai) || "belum ada" };
    const buka = tautanKartu(ctx.urlAplikasi, k, tim);
    if (!disetujui) {
      return setujui(ctx, "Menambahkan subtask", { ...rincian, perhatian: saring([
        subs.some((s) => rapikan(s.title) === rapikan(nama)) ? "Kartu ini sudah punya subtask dengan nama yang sama." : undefined, lewat(ctx, sampai, "Deadline")]) });
    }
    const ada = await data.db.from("subtasks").select("id").eq("card_id", k.id).eq("title", nama).gte("created_at", baruSaja()).limit(1);
    if (ada.data?.length) return jawab(data, { berhasil: true, sudah_ada: true, catatan: "Subtask ini baru saja ditambahkan, jadi tidak ditulis dua kali.", subtask_id: ada.data[0].id, ...rincian, buka });
    const r = await data.db.from("subtasks").insert({ card_id: k.id, column_id: kolom.id, title: nama, pic: orang, start_date: dari, due_date: sampai,
      position: Math.max(0, ...subs.map((s) => s.position)) + 1 }).select("id").single();
    if (r.error) return gagal(pesanError(r.error));
    return jawab(data, { berhasil: true, tindakan: "Subtask ditambahkan", subtask_id: r.data.id, ...rincian, buka });
  });

  // 18. ubah_subtask ──────────────────────────────────────────────
  server.registerTool("ubah_subtask", {
    title: "Ubah subtask",
    description: `MENGUBAH DATA. Mengubah nama, PIC, tahap, tanggal mulai, atau deadline satu subtask. Isi hanya yang diminta diubah. ${LANGKAH} Untuk menandai selesai pakai tandai_subtask.`,
    inputSchema: {
      ...paramSubtask,
      ...paramKartu,
      judul_baru: z.string().optional(),
      pic: z.string().optional().describe("Nama PIC baru, harus anggota board itu. \"saya\" = pengguna sendiri."),
      tahap: z.string().optional().describe("Nama kolom/tahap baru."),
      mulai: z.string().optional().describe(`Tanggal mulai ${TGL}. "kosong" untuk menghapus.`),
      deadline: z.string().optional().describe(`Deadline ${TGL}. "kosong" untuk menghapus.`),
      disetujui: paramSetuju,
    },
    annotations: TULIS,
  }, async ({ judul_baru, pic, tahap, mulai, deadline, disetujui, ...a }: ArgSubtask & { judul_baru?: string; pic?: string; tahap?: string; mulai?: string; deadline?: string; disetujui?: boolean }) => {
    if ([judul_baru, pic, tahap, mulai, deadline].every((x) => x === undefined)) return gagal("Belum ada yang diubah. Tanyakan ke pengguna apa yang mau diubah: nama, PIC, tahap, tanggal mulai, atau deadline.");
    const salah = periksaTanggal(["mulai", mulai], ["deadline", deadline]);
    if (salah) return salah;
    const p = await pilihSubtask(ctx, a, (x) => !x.done);
    if (adalahHasil(p)) return p;
    const { s, t } = p;
    const { k, tim, ix } = t;
    const akses = await aksesKartu(ctx, k.id);
    if (akses !== "edit") return tanpaAkses(ctx, t, akses, "Mengubah subtask");
    const baru: Record<string, string | null> = {};
    const ubah: Ubah[] = [];
    const catat = (kolom: string, isian: string, lama: string | null, v: string | null, tulis: (x: string | null) => string = (x) => x || "(kosong)") => {
      if ((lama || "") === (v || "")) return;
      baru[kolom] = v;
      ubah.push({ isian, sebelum: tulis(lama), sesudah: tulis(v) });
    };
    if (judul_baru !== undefined) {
      if (!judul_baru.trim()) return gagal("Nama subtask tidak bisa dikosongkan.");
      catat("title", "Nama", s.title, judul_baru.trim());
    }
    if (pic !== undefined) {
      if (k.private_owner) return gagal("PIC subtask tugas pribadi selalu pemiliknya.");
      if (!pic.trim() || KOSONG.test(pic.trim())) return gagal("PIC subtask wajib diisi, jadi tidak bisa dikosongkan.");
      const r = await pilihPic(ctx, k.board_id, pic, `tim ${tim?.nama}`);
      if (adalahHasil(r)) return r;
      catat("pic", "PIC", s.pic, r);
    }
    if (tahap !== undefined) {
      const r = pilihTahap(ctx, t, tahap);
      if (adalahHasil(r)) return r;
      catat("column_id", "Tahap", s.column_id, r.id, (x) => (x && ix.kolomById.get(x)?.name) || "tanpa tahap");
    }
    const tgl = (x: string) => KOSONG.test(x.trim()) || !x.trim() ? null : x;
    if (mulai !== undefined) catat("start_date", "Mulai", s.start_date, tgl(mulai), (x) => tulisTanggal(x) || "(kosong)");
    if (deadline !== undefined) catat("due_date", "Deadline", s.due_date, tgl(deadline), (x) => tulisTanggal(x) || "(kosong)");
    const awal = "start_date" in baru ? baru.start_date : s.start_date;
    const akhir = "due_date" in baru ? baru.due_date : s.due_date;
    if (awal && akhir && awal > akhir) return gagal(`Tanggal mulai (${tulisTanggal(awal)}) harus sebelum atau sama dengan deadline (${tulisTanggal(akhir)}).`);
    const rincian = { subtask_id: s.id, subtask: s.title, kartu: k.title, board: namaBoard(tim), selesai: s.done || undefined };
    const buka = tautanKartu(ctx.urlAplikasi, k, tim);
    if (!ubah.length) return jawab(data, { berhasil: true, tidak_ada_perubahan: true, catatan: "Isinya memang sudah seperti itu.", ...rincian, buka });
    if (!disetujui) {
      return setujui(ctx, "Mengubah subtask", { ...rincian, perubahan: ubah, perhatian: saring([
        s.pic && s.pic !== data.saya.name ? `Subtask ini milik PIC lain (${s.pic}).` : undefined, lewat(ctx, baru.due_date, "Deadline")]) });
    }
    const r = await data.db.from("subtasks").update(baru).eq("id", s.id).select("id");
    if (r.error) return gagal(pesanError(r.error));
    if (!r.data?.length) return gagal("Akun ini tidak punya akses untuk tindakan ini.");
    return jawab(data, { berhasil: true, tindakan: "Subtask diubah", ...rincian, perubahan: ubah, buka });
  });

  // 19. buat_tugas_pribadi ────────────────────────────────────────
  server.registerTool("buat_tugas_pribadi", {
    title: "Buat tugas pribadi",
    description: `MENGUBAH DATA. Mencatat tugas pribadi untuk pengguna sendiri (PIC selalu pengguna). Bawaannya tanpa board, hanya tampil di Tugas saya; bisa ditempatkan di board tim tempat pengguna menjadi anggota. ${LANGKAH} Untuk pekerjaan tim pakai buat_kartu.`,
    inputSchema: {
      judul: z.string().describe("Judul tugas."),
      deadline: z.string().optional().describe(`Deadline ${TGL} (opsional).`),
      deskripsi: z.string().optional(),
      board: z.string().optional().describe("Opsional: board tim tempat tugas ini ditaruh, hanya bila pengguna memintanya."),
      disetujui: paramSetuju,
    },
    annotations: TULIS,
  }, async (a: { judul: string; deadline?: string; deskripsi?: string; board?: string; disetujui?: boolean }) => {
    const judul = (a.judul || "").trim();
    if (!judul) return gagal("Judul tugas masih kosong. Tanyakan ke pengguna.");
    const salah = periksaTanggal(["deadline", a.deadline]);
    if (salah) return salah;
    let tim: Tim | undefined;
    if (a.board && !KOSONG.test(a.board)) {
      const ab = await data.anggotaBoard();
      const milik = new Set(ab.filter((x) => x.email === data.saya.email && x.access === "anggota").map((x) => x.board_id));
      const bisa = (await data.tim()).filter((t) => t.jenis === "umum" && milik.has(t.board.id));
      const cari = cariPilihan(a.board, bisa, (t) => [t.slug, t.nama]);
      if (cari.length !== 1) {
        return klarifikasi(data, "Tugas pribadi hanya bisa ditaruh di board tim tempat akun ini menjadi anggota, atau tanpa board. Pilih yang mana?",
          [...(cari.length ? cari : bisa).map((t) => ({ board: t.slug, nama: namaBoard(t) })), { board: "kosong", nama: "Tanpa board (hanya di Tugas saya)" }], "Tanyakan ke pengguna, lalu panggil lagi dengan board pilihannya.");
      }
      tim = cari[0];
    }
    const due = a.deadline && !KOSONG.test(a.deadline) ? a.deadline : null;
    const rincian = { judul, tempat: tim ? namaBoard(tim) : "Tanpa board (hanya di Tugas saya)", tahap: tim ? tim.kolom[0]?.name : "Belum mulai", pic: data.saya.name,
      deadline: tulisTanggal(due) || "belum ada", deskripsi: ringkasTeks(a.deskripsi, 1000) };
    if (!a.disetujui) {
      return setujui(ctx, "Membuat tugas pribadi", { ...rincian, siapa_yang_melihat: "Pemiliknya dan Admin; untuk tugas Anggota dan SPV juga Direksi, dan untuk tugas Anggota juga SPV divisinya.", perhatian: saring([lewat(ctx, due, "Deadline")]) });
    }
    let boardId = tim?.board.id;
    let kolomId = tim?.kolom[0]?.id;
    if (!tim) {
      const b = await data.db.rpc("papan_pribadi");
      if (b.error) return gagal(pesanError(b.error));
      boardId = b.data as string;
      const c = await data.db.from("board_columns").select("id").eq("board_id", boardId).order("position").limit(1);
      if (c.error) return gagal(pesanError(c.error));
      kolomId = c.data?.[0]?.id;
    }
    if (!boardId || !kolomId) return gagal("Tempat tugas pribadi tidak ditemukan. Buat lewat halaman Tugas saya di aplikasi.");
    const buka = (id: string) => tautanKartu(ctx.urlAplikasi, { id } as Kartu, tim);
    const ada = await data.db.from("cards").select("id").eq("board_id", boardId).eq("title", judul).eq("private_owner", data.saya.email).gte("created_at", baruSaja()).limit(1);
    const lama = ada.data?.[0];
    if (lama) return jawab(data, { berhasil: true, sudah_ada: true, catatan: "Tugas ini baru saja dibuat, jadi tidak dibuat dua kali.", kartu_id: lama.id, ...rincian, buka: buka(lama.id) });
    const r = await data.db.from("cards").insert({ board_id: boardId, column_id: kolomId, position: Date.now() / 1000, title: judul, description: (a.deskripsi || "").trim(), category: "",
      pic: data.saya.name, target_date: due, private_owner: data.saya.email }).select("id").single();
    if (r.error) return gagal(pesanError(r.error));
    return jawab(data, { berhasil: true, tindakan: "Tugas pribadi dibuat", kartu_id: r.data.id, ...rincian, buka: buka(r.data.id) });
  });

  // 20. minta_bantuan_desain ──────────────────────────────────────
  server.registerTool("minta_bantuan_desain", {
    title: "Minta bantuan desain",
    description: `MENGUBAH DATA. Mengirim request ke Tim Desain dari sebuah kartu board tim; statusnya lalu tampil di kartu itu. Butuh judul, kategori, deadline, dan brief dari pengguna. Lampiran file tidak bisa dikirim lewat Claude (pakai link). ${LANGKAH}`,
    inputSchema: {
      ...paramKartu,
      judul: z.string().describe("Judul request desain."),
      kategori: z.string().optional().describe(`Salah satu: ${KATEGORI_DESAIN.join(", ")}.`),
      deadline: z.string().optional().describe(`Deadline ${TGL}, wajib.`),
      brief: z.string().optional().describe("Penjelasan kebutuhan desain, wajib dan dari pengguna."),
      link_referensi: z.array(z.string()).optional().describe("Opsional: link referensi."),
      disetujui: paramSetuju,
    },
    annotations: TULIS,
  }, async ({ judul, kategori, deadline, brief, link_referensi, disetujui, ...a }: ArgKartu & { judul: string; kategori?: string; deadline?: string; brief?: string; link_referensi?: string[]; disetujui?: boolean }) => {
    const t = await pilihKartu(ctx, a);
    if (adalahHasil(t)) return t;
    const { k, tim } = t;
    if (k.private_owner) return gagal("Tugas pribadi tidak bisa meminta bantuan tim lain. Buat kartu di board tim dulu.");
    const akses = await aksesKartu(ctx, k.id);
    if (akses !== "edit") return tanpaAkses(ctx, t, akses, "Meminta bantuan");
    if (!tim?.board.features?.bantuan) return gagal(`Fitur minta bantuan tidak aktif di board ${namaBoard(tim)}. SPV divisi atau Admin bisa mengaktifkannya di Atur board.`);
    const nama = (judul || "").trim();
    if (!nama) return gagal("Judul request masih kosong. Tanyakan ke pengguna.");
    const kurang = [!kategori && "kategori", !deadline && "deadline", !(brief || "").trim() && "brief"].filter(Boolean);
    if (kurang.length) {
      return klarifikasi(data, `Request ke Tim Desain masih kurang: ${kurang.join(", ")}. Bisa dilengkapi?`, kurang.includes("kategori") ? [...KATEGORI_DESAIN] : [],
        `Tanyakan ke pengguna, jangan dikarang. Pilihan di atas adalah kategori. Lalu panggil lagi dengan kartu_id = ${k.id}.`);
    }
    const kat = cariPilihan(kategori!, KATEGORI_DESAIN, (x) => [x]);
    if (kat.length !== 1) return klarifikasi(data, `Kategori desain "${kategori}" ${kat.length ? "cocok dengan beberapa pilihan" : "tidak ada"}. Kategori yang mana?`, kat.length ? kat : [...KATEGORI_DESAIN], "Tanyakan ke pengguna, lalu panggil lagi dengan kategori pilihannya.");
    if (!validTanggal(deadline)) return gagal(`Format deadline harus ${TGL}.`);
    if (deadline < data.hariIni) return gagal(`Deadline ${tulisTanggal(deadline)} sudah lewat. Tanyakan deadline lain.`);
    const link = (link_referensi || []).filter((x) => x.trim()).map((x) => ({ asli: x, url: rapikanLink(x) }));
    const rusak = link.find((x) => !x.url);
    if (rusak) return gagal(`Link "${rusak.asli}" tidak valid. Contoh: https://drive.google.com/…`);
    const rincian = { kartu_id: k.id, untuk_kartu: k.title, board: namaBoard(tim), judul: nama, kategori: kat[0], deadline: tulisTanggal(deadline), brief: brief!.trim(),
      link_referensi: link.length ? link.map((x) => x.url) : undefined, peminta: data.saya.name };
    const buka = tautanKartu(ctx.urlAplikasi, k, tim);
    if (!disetujui) {
      return setujui(ctx, "Mengirim request ke Tim Desain", { ...rincian, perhatian: ["Setelah terkirim, isi request hanya bisa diubah Tim Desain.",
        `Bila perlu melampirkan file, kirim lewat form di aplikasi: ${ctx.urlAplikasi}/tim/board/${tim.slug}/kartu/${k.id}/minta-desain`] });
    }
    const ada = await data.db.from("card_help").select("id").eq("card_id", k.id).eq("target", "desain").eq("title", nama).gte("created_at", baruSaja()).limit(1);
    if (ada.data?.length) return jawab(data, { berhasil: true, sudah_ada: true, catatan: "Request ini baru saja terkirim, jadi tidak dikirim dua kali.", ...rincian, buka });
    const r = await data.db.rpc("minta_bantuan_desain", { p_card: k.id, p_task: { title: nama, category: kat[0], due_date: deadline, description: brief!.trim(),
      requester_name: data.saya.name, reference_links: link.map((x) => ({ id: crypto.randomUUID(), url: x.url })) } });
    if (r.error) return gagal(pesanError(r.error));
    return jawab(data, { berhasil: true, tindakan: "Request terkirim ke Tim Desain", ...rincian, catatan: "Statusnya tampil di bagian Bantuan pada kartu.", buka });
  });
}
