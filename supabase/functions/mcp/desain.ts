// Tools tahap 3 (24 Des 2026) untuk task Desain (tabel tasks): tentukan_pic_desain, pindah_task_desain, checklist_desain.
// Aturan sama dengan aplikasi (src/pages/team/MoveDialog.js) dan ditegakkan database: hanya Tim Desain, SPV Marketing, dan Admin yang mengubah;
// keluar dari Request hanya oleh PIC-nya, SPV Marketing, atau Admin (tasks_before_update: bukan_pic). Dua langkah seperti tulis.ts.

import { z } from "npm:zod@4.4.3";
import type { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.3/server/mcp.js";
import { adalahHasil, gagal, jawab, klarifikasi, tautanTask } from "./alat.ts";
import type { Hasil, Konteks } from "./alat.ts";
import { cariPilihan, cocok, rapikan, rapikanLink, STATUS_DESAIN, taskBantuan, taskTerlambat, tulisTanggal } from "./logika.ts";
import type { TaskDesain } from "./logika.ts";
import { calonPic, pilihPic } from "./kartu.ts";
import { paramSetuju, pesanError, setujui, TULIS } from "./tulis.ts";

const LANGKAH = "Panggil dulu tanpa disetujui untuk mendapat ringkasan, minta persetujuan pengguna, lalu panggil lagi dengan disetujui = true.";
const paramTask = {
  task_id: z.string().optional().describe("Id task Desain dari hasil tool lain. Paling tepat bila sudah diketahui."),
  task: z.string().optional().describe("Judul atau sebagian judul task, bila id belum diketahui."),
};
type ArgTask = { task_id?: string; task?: string };
const label = (s: string) => STATUS_DESAIN[s]?.label || s;

// Memeriksa hak mengubah board Desain lalu menentukan satu task. Task yang belum Finish didahulukan bila judulnya sama-sama cocok.
async function pilihTask(ctx: Konteks, a: ArgTask): Promise<{ t: TaskDesain; boardId: string } | Hasil> {
  const { data } = ctx;
  const desain = (await data.tim()).find((x) => x.jenis === "desain");
  if (!desain) return gagal("Akun ini tidak bisa melihat board Tim Desain.");
  if (desain.akses !== "edit") return gagal("Akun ini hanya bisa melihat board Tim Desain. Yang bisa mengubah: anggota Tim Desain, SPV Marketing, dan Admin.");
  if (!a.task_id && !a.task) return gagal("Isi task_id atau judul task.");
  const tasks = await data.taskDesain();
  if (a.task_id) {
    const t = tasks.find((x) => x.id === a.task_id);
    return t ? { t, boardId: desain.board.id } : gagal("Task Desain dengan id itu tidak ditemukan. Task yang selesai lebih dari 120 hari lalu hanya bisa diubah di aplikasi.");
  }
  let hasil = tasks.filter((x) => cocok(a.task!, x.title));
  if (hasil.some((x) => x.status !== "finish")) hasil = hasil.filter((x) => x.status !== "finish");
  const persis = hasil.filter((x) => rapikan(x.title) === rapikan(a.task));
  if (persis.length) hasil = persis;
  if (!hasil.length) return gagal(`Tidak ada task Desain yang judulnya cocok dengan "${a.task}". Coba cari_kartu dengan kata lain.`);
  if (hasil.length > 1) {
    return klarifikasi(data, `Ada ${hasil.length} task Desain yang cocok dengan "${a.task}". Task yang mana?`,
      hasil.slice(0, 10).map((x) => ({ task_id: x.id, judul: x.title, kolom: label(x.status), pic: x.pic || "belum ada PIC", peminta: x.requester_name, deadline: tulisTanggal(x.due_date) || undefined })),
      "Tanyakan ke pengguna, lalu panggil lagi dengan task_id pilihannya.");
  }
  return { t: hasil[0], boardId: desain.board.id };
}

const inti = (t: TaskDesain) => ({ task_id: t.id, task: t.title, peminta: `${t.requester_name}${t.division ? ` (${t.division})` : ""}`, deadline: tulisTanggal(t.due_date) || undefined });
const saring = (xs: (string | undefined | false)[]) => { const v = xs.filter((x): x is string => !!x); return v.length ? v : undefined; };
const BENTROK = "Task tidak diubah karena baru saja diubah orang lain, atau akun ini tidak punya akses. Periksa lagi dengan detail_kartu.";

export function daftarkanAlatDesain(server: McpServer, ctx: Konteks) {
  const { data } = ctx;
  const orangLain = (t: TaskDesain) => t.pic && t.pic !== data.saya.name ? `Task ini milik PIC lain (${t.pic}).` : undefined;

  // 21. tentukan_pic_desain ───────────────────────────────────────
  server.registerTool("tentukan_pic_desain", {
    title: "Tentukan PIC task Desain",
    description: `MENGUBAH DATA. Menentukan atau mengganti PIC satu task Desain. Task tetap di kolomnya. PIC harus anggota Tim Desain. ${LANGKAH}`,
    inputSchema: { ...paramTask, pic: z.string().describe("Nama anggota Tim Desain. \"saya\" = pengguna sendiri."), disetujui: paramSetuju },
    annotations: TULIS,
  }, async ({ pic, disetujui, ...a }: ArgTask & { pic: string; disetujui?: boolean }) => {
    const p = await pilihTask(ctx, a);
    if (adalahHasil(p)) return p;
    const { t, boardId } = p;
    const nama = await pilihPic(ctx, boardId, pic || "", "Tim Desain");
    if (adalahHasil(nama)) return nama;
    const rincian = { ...inti(t), kolom: label(t.status), pic_sebelum: t.pic || "belum ada PIC", pic_sesudah: nama };
    const buka = tautanTask(ctx.urlAplikasi, t);
    if (t.pic === nama) return jawab(data, { berhasil: true, tidak_ada_perubahan: true, catatan: `PIC task ini memang sudah ${nama}.`, ...inti(t), buka });
    if (!disetujui) {
      return setujui(ctx, "Menentukan PIC task Desain", { ...rincian, perhatian: saring([orangLain(t), t.status === "finish" && "Task ini sudah Finish; menggantinya ikut mengubah angka kinerja PIC."]) });
    }
    const q = data.db.from("tasks").update({ pic: nama }).eq("id", t.id).eq("status", t.status);
    const r = await (t.pic ? q.eq("pic", t.pic) : q.is("pic", null)).select("id");
    if (r.error) return gagal(pesanError(r.error));
    if (!r.data?.length) return gagal(BENTROK);
    return jawab(data, { berhasil: true, tindakan: "PIC task Desain ditentukan", ...rincian, buka });
  });

  // 22. pindah_task_desain ────────────────────────────────────────
  server.registerTool("pindah_task_desain", {
    title: "Pindah task Desain",
    description: `MENGUBAH DATA. Memindahkan satu task Desain ke Request, On Progress, Delay, atau Finish. "Mulai kerjakan" = On Progress, "selesai" = Finish, revisi = dari Finish ke On Progress. Keluar dari Request hanya oleh PIC-nya, SPV Marketing, atau Admin. ${LANGKAH}`,
    inputSchema: {
      ...paramTask,
      kolom: z.enum(["Request", "On Progress", "Delay", "Finish"]).describe("Kolom tujuan."),
      pic: z.string().optional().describe("Hanya saat memulai task yang belum punya PIC: nama anggota Tim Desain."),
      alasan: z.string().optional().describe("Alasan Delay (opsional), dari pengguna."),
      link_hasil: z.array(z.string()).optional().describe("Link hasil desain saat Finish (opsional), ditambahkan ke link hasil yang sudah ada."),
      catatan_hasil: z.string().optional().describe("Catatan untuk peminta saat Finish, hanya untuk task bantuan dari board tim lain."),
      disetujui: paramSetuju,
    },
    annotations: TULIS,
  }, async ({ kolom, pic, alasan, link_hasil, catatan_hasil, disetujui, ...a }: ArgTask & { kolom: string; pic?: string; alasan?: string; link_hasil?: string[]; catatan_hasil?: string; disetujui?: boolean }) => {
    const p = await pilihTask(ctx, a);
    if (adalahHasil(p)) return p;
    const { t, boardId } = p;
    const buka = tautanTask(ctx.urlAplikasi, t);
    const tujuan = Object.keys(STATUS_DESAIN).find((s) => rapikan(STATUS_DESAIN[s].label) === rapikan(kolom));
    if (!tujuan) return klarifikasi(data, "Dipindahkan ke kolom yang mana?", Object.values(STATUS_DESAIN).map((x) => x.label), "Tanyakan ke pengguna, lalu panggil lagi.");
    if (tujuan === t.status) return jawab(data, { berhasil: true, tidak_ada_perubahan: true, catatan: `Task ini memang sudah di ${label(t.status)}.`, ...inti(t), buka });
    const ubah: Record<string, unknown> = { status: tujuan };
    let orang = t.pic;
    if (t.status === "request") {
      const pemimpin = await data.pemimpinDesain();
      const saya = data.saya.name;
      if (!pemimpin && t.pic && t.pic !== saya) return gagal(`Hanya ${t.pic} (PIC), SPV Marketing, atau Admin yang bisa memulai task ini.`);
      if (!t.pic) {
        const calon = await calonPic(ctx, boardId);
        if (pic) {
          const r = await pilihPic(ctx, boardId, pic, "Tim Desain");
          if (adalahHasil(r)) return r;
          if (!pemimpin && r !== saya) return gagal(`Akun ini hanya bisa memulai task untuk dirinya sendiri. Tentukan ${r} sebagai PIC dengan tentukan_pic_desain, lalu ${r} yang memulainya.`);
          orang = r;
        } else if (!pemimpin && calon.includes(saya)) orang = saya;
        else return klarifikasi(data, "Task ini belum punya PIC. Siapa PIC-nya?", calon, `Tanyakan ke pengguna, lalu panggil lagi dengan task_id = ${t.id} dan PIC pilihannya.`);
        ubah.pic = orang;
      }
    }
    const ket = (alasan || "").trim();
    if (tujuan === "delay") ubah.delay_reason = ket || null;
    const link = (link_hasil || []).filter((x) => x.trim()).map((x) => ({ asli: x, url: rapikanLink(x) }));
    const rusak = link.find((x) => !x.url);
    if (rusak) return gagal(`Link "${rusak.asli}" tidak valid. Contoh: https://drive.google.com/…`);
    if ((link.length || catatan_hasil) && tujuan !== "finish") return gagal("Link hasil dan catatan untuk peminta hanya diisi saat task dipindahkan ke Finish.");
    const bantuan = taskBantuan(t);
    if (tujuan === "finish") {
      const lama = t.result_links || [];
      const baru = [...new Set(link.map((x) => x.url!))].filter((u) => !lama.some((l) => l.url === u));
      if (baru.length) ubah.result_links = [...lama, ...baru.map((url) => ({ id: crypto.randomUUID(), url }))];
      if (catatan_hasil?.trim()) {
        if (!bantuan) return gagal("Catatan untuk peminta hanya ada di task bantuan dari board tim lain. Ulangi tanpa catatan.");
        ubah.result_note = catatan_hasil.trim();
      }
    }
    const hasil = ((ubah.result_links || t.result_links || []) as { url: string }[]).map((l) => l.url);
    const rincian = { ...inti(t), dari: label(t.status), ke: label(tujuan), pic: orang || "belum ada PIC", pic_baru: ubah.pic ? true : undefined, alasan: tujuan === "delay" ? ket || "belum diisi (opsional)" : undefined,
      link_hasil: tujuan === "finish" ? (hasil.length ? hasil : "belum diisi (opsional)") : undefined, catatan_untuk_peminta: ubah.result_note as string | undefined };
    if (!disetujui) {
      const cek = tujuan === "finish" ? (await data.checklist(t.id)).filter((x) => !x.done) : [];
      return setujui(ctx, "Memindahkan task Desain", { ...rincian, perhatian: saring([orangLain(t),
        cek.length > 0 && `${cek.length} item checklist belum selesai: ${cek.slice(0, 5).map((x) => x.text).join(", ")}.`,
        tujuan === "finish" && taskTerlambat(t, data.hariIni) && "Task ini selesai setelah deadline.",
        t.status === "finish" && "Task ini sudah Finish; memindahkannya dicatat sebagai revisi.",
        tujuan === "finish" && bantuan && "Task bantuan: link hasil dan catatan dikirim ke kartu peminta."]) });
    }
    // Hanya bila kolom dan PIC masih sama dengan yang dibaca.
    const q = data.db.from("tasks").update(ubah).eq("id", t.id).eq("status", t.status);
    const r = await (t.pic ? q.eq("pic", t.pic) : q.is("pic", null)).select("id");
    if (r.error) return gagal(pesanError(r.error));
    if (!r.data?.length) return gagal(BENTROK);
    return jawab(data, { berhasil: true, tindakan: "Task Desain dipindahkan", ...rincian, buka });
  });

  // 23. checklist_desain ──────────────────────────────────────────
  server.registerTool("checklist_desain", {
    title: "Checklist task Desain",
    description: `MENGUBAH DATA. Checklist satu task Desain: tandai item selesai, buka lagi, atau tambah item. ${LANGKAH} Untuk subtask kartu board tim pakai tandai_subtask atau tambah_subtask.`,
    inputSchema: {
      ...paramTask,
      aksi: z.enum(["selesai", "buka_lagi", "tambah"]),
      item_id: z.string().optional().describe("Id item dari detail_kartu atau jawaban klarifikasi."),
      item: z.string().optional().describe("Untuk selesai/buka_lagi: teks atau sebagian teks item. Untuk tambah: teks item baru dari pengguna."),
      pengerja: z.string().optional().describe("Hanya untuk tambah: nama anggota Tim Desain. Bawaan: pengguna sendiri bila anggota Tim Desain, selain itu PIC task."),
      disetujui: paramSetuju,
    },
    annotations: TULIS,
  }, async ({ aksi, item_id, item, pengerja, disetujui, ...a }: ArgTask & { aksi: "selesai" | "buka_lagi" | "tambah"; item_id?: string; item?: string; pengerja?: string; disetujui?: boolean }) => {
    const p = await pilihTask(ctx, a);
    if (adalahHasil(p)) return p;
    const { t, boardId } = p;
    const buka = tautanTask(ctx.urlAplikasi, t);
    const daftar = await data.checklist(t.id);
    if (aksi === "tambah") {
      const teks = (item || "").trim();
      if (!teks) return gagal("Teks item checklist masih kosong. Tanyakan ke pengguna.");
      const calon = await calonPic(ctx, boardId);
      let orang: string;
      if (pengerja) {
        const r = await pilihPic(ctx, boardId, pengerja, "Tim Desain");
        if (adalahHasil(r)) return r;
        orang = r;
      } else if (calon.includes(data.saya.name)) orang = data.saya.name;
      else if (t.pic && calon.includes(t.pic)) orang = t.pic;
      else return klarifikasi(data, `Siapa yang mengerjakan "${teks}"?`, calon, `Tanyakan ke pengguna, lalu panggil lagi dengan task_id = ${t.id} dan pengerja pilihannya.`);
      const rincian = { ...inti(t), item: teks, pengerja: orang };
      const kembar = daftar.some((x) => rapikan(x.text) === rapikan(teks));
      if (!disetujui) return setujui(ctx, "Menambahkan item checklist", { ...rincian, perhatian: saring([kembar && "Item yang sama sudah ada di checklist ini."]) });
      const ada = await data.db.from("task_checklist").select("id").eq("task_id", t.id).eq("text", teks).gte("created_at", new Date(Date.now() - 120000).toISOString()).limit(1);
      if (ada.data?.length) return jawab(data, { berhasil: true, sudah_ada: true, catatan: "Item ini baru saja ditambahkan, jadi tidak ditulis dua kali.", ...rincian, buka });
      const r = await data.db.from("task_checklist").insert({ task_id: t.id, text: teks, assignee: orang, position: Math.max(-1, ...daftar.map((x) => x.position)) + 1 }).select("id").single();
      if (r.error) return gagal(pesanError(r.error));
      return jawab(data, { berhasil: true, tindakan: "Item checklist ditambahkan", item_id: r.data.id, ...rincian, buka });
    }
    const selesai = aksi === "selesai";
    if (!daftar.length) return gagal(`Task "${t.title}" belum punya checklist.`);
    if (!item_id && !item) return klarifikasi(data, "Item checklist yang mana?", daftar.map((x) => ({ item_id: x.id, item: x.text, selesai: x.done })), "Tanyakan ke pengguna, lalu panggil lagi dengan item_id pilihannya.");
    let hasil = item_id ? daftar.filter((x) => x.id === item_id) : cariPilihan(item!, daftar, (x) => [x.text]);
    if (hasil.length > 1 && hasil.some((x) => x.done !== selesai)) hasil = hasil.filter((x) => x.done !== selesai);
    if (hasil.length !== 1) {
      return klarifikasi(data, hasil.length ? `Ada ${hasil.length} item yang cocok dengan "${item}". Yang mana?` : `Item "${item || item_id}" tidak ada di checklist task ini. Yang mana?`,
        (hasil.length ? hasil : daftar).map((x) => ({ item_id: x.id, item: x.text, pengerja: x.assignee, selesai: x.done })), "Tanyakan ke pengguna, lalu panggil lagi dengan item_id pilihannya.");
    }
    const x = hasil[0];
    const rincian = { ...inti(t), item_id: x.id, item: x.text, pengerja: x.assignee || undefined };
    if (x.done === selesai) return jawab(data, { berhasil: true, tidak_ada_perubahan: true, catatan: `Item ini memang sudah ${selesai ? "ditandai selesai" : "terbuka"}.`, ...rincian, buka });
    if (!disetujui) {
      return setujui(ctx, selesai ? "Menandai item checklist selesai" : "Membuka lagi item checklist", { ...rincian,
        perhatian: saring([!!x.assignee && x.assignee !== data.saya.name && `Item ini dikerjakan ${x.assignee}.`]) });
    }
    const r = await data.db.from("task_checklist").update({ done: selesai }).eq("id", x.id).select("id");
    if (r.error) return gagal(pesanError(r.error));
    if (!r.data?.length) return gagal("Akun ini tidak punya akses untuk tindakan ini.");
    const jumlah = daftar.filter((y) => (y.id === x.id ? selesai : y.done)).length;
    return jawab(data, { berhasil: true, tindakan: selesai ? "Item checklist ditandai selesai" : "Item checklist dibuka lagi", ...rincian, checklist: `${jumlah} dari ${daftar.length} selesai`, buka });
  });
}
