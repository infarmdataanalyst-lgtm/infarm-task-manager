// Uji coba menyeluruh (17 Des 2026, permintaan Direksi): tur lintas halaman dari menambah orang ke tim sampai data uji
// dibersihkan. Dipakai Panduan (bagian "Uji coba dari awal sampai akhir", daftar per bagian) dan panel uji coba
// (components/TrialPanel.js), yang membuka halaman tiap langkah dengan sendirinya dan menyorot tombol yang harus diklik.
// Bila label, tata letak, atau alur di aplikasi berubah, perbarui bagian dan langkah di sini.

import { useEffect, useState } from "react";

// Siapa yang melakukan bagian itu (label di Panduan dan panel).
export const TRIAL_WHO = {
  admin: "Admin atau SPV",
  prodev: "Anggota tim Prodev",
  desain: "Anggota Tim Desain",
  lead: "Admin, SPV, atau Direksi",
  semua: "Semua peran",
};

// 13 bagian. Teks lengkapnya tampil di Panduan; di panel, tiap bagian dipecah menjadi langkah klik (TRIAL_STEPS).
export const TRIAL_PARTS = [
  { who: "admin", path: "/tim/divisi", title: "Tambah orang ke tim",
    text: "Di Admin › Divisi & tim, pilih divisi Product Development, lalu klik Anggota baru. Isi Gmail dan Nama (mis. \"Uji coba\"), centang tim Prodev, lalu Tambah anggota. Akun ini tidak harus dipakai masuk; cukup untuk dijadikan PIC." },
  { who: "admin", path: "/tim/anggota", title: "Cek akunnya",
    text: "Di Admin › Anggota, akun baru tampil dengan peran Anggota dan timnya. Akun SPV, Direksi, dan Admin dibuat di halaman ini." },
  { who: "prodev", path: "/tim/board/prodev", title: "Buat kartu",
    text: "Di board Prodev, klik tombol tambah kartu (namanya sama dengan sebutan kartu board, mis. Produk). Isi Nama produk, Kategori, dan PIC = akun uji, lalu Buat kartu. Pop-up kartu langsung terbuka; bila kategorinya punya subtask bawaan, subtask itu sudah terisi di tiap tahap." },
  { who: "prodev", title: "Tambah subtask",
    text: "Di pop-up kartu, bagian Subtask, klik tombol Subtask. Isi nama, tahap, PIC, dan deadline, lalu simpan." },
  { who: "prodev", title: "Pindah tahap",
    text: "Klik Pindah ke <tahap berikutnya> di bawah pop-up. Bila subtask di tahap itu belum selesai, dialog Pindah menampilkannya: klik Selesai satu per satu, atau Tandai selesai dan pindah." },
  { who: "prodev", title: "Minta bantuan Tim Desain",
    text: "Di pop-up kartu, klik Minta bantuan Tim Desain (bila ada beberapa tim tujuan: Minta bantuan tim lain › Tim Desain › Isi form request desain). Isi judul, kategori, deadline, dan brief, lalu kirim. Kartu kini mencatat permintaan itu dan statusnya." },
  { who: "desain", path: "/tim", title: "Tentukan PIC dan mulai kerjakan",
    text: "Di board Desain, request tadi ada di kolom Request (juga di lonceng › Request) dengan label Bantuan untuk Tim Prodev › <nama kartu>. Klik nama desainer untuk menentukan PIC, lalu Mulai kerjakan." },
  { who: "desain", title: "Selesaikan task desain",
    text: "Klik ikon Pindah ke… pada kartu task, pilih Finish, isi Link hasil desain dan Catatan untuk peminta (keduanya opsional), lalu simpan." },
  { who: "prodev", path: "/tim/board/prodev", title: "Lihat hasilnya di kartu Prodev",
    text: "Kartu menampilkan Bantuan Tim Desain · Selesai, dan pop-up kartunya memuat catatan dari desainer." },
  { who: "prodev", title: "Selesaikan kartu",
    text: "Pindahkan kartu tahap demi tahap sampai kolom terakhir (Launching). Coba juga pindah ke Tertahan: alasan wajib diisi." },
  { who: "semua", path: "/tim/dashboard", title: "Cek Dashboard dan Tugas saya",
    text: "Di Dashboard › Product Development › tim Prodev, kartu tadi terhitung di angka selesai; task bantuan terhitung di Dashboard › Desain › Kinerja. Di Tugas saya akun PIC, kartu dan subtasknya tampil sesuai deadline." },
  { who: "lead", path: "/tim/audit", title: "Cek Audit",
    text: "Tab Pekerjaan mencatat setiap langkah di atas beserta pelaku dan waktunya; tab Pengaturan mencatat akun dan keanggotaan tim yang baru." },
  { who: "admin", title: "Bersihkan data uji",
    text: "Hapus kartu dan task bantuan lewat ikon Hapus di pop-up (masuk arsip, bisa dipulihkan dari Audit › Task dan kartu terhapus). Lalu di Admin › Anggota, nonaktifkan akun uji, kemudian hapus." },
];

// ---- pencari elemen untuk sorotan ----
const shown = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter(shown);
const byText = (sel, re, root = document) => all(sel, root).find((el) => re.test((el.innerText || el.getAttribute("aria-label") || "").trim()));
const topModal = () => { const m = all(".modal"); return m[m.length - 1] || null; };
const cardModal = () => all(".modal").find((m) => m.querySelector("#cd-title")) || null;
const modalCount = () => all(".modal").length;
const subCount = () => { const m = /dari (\d+)/.exec(document.querySelector("#cd-subs .cd-h3-meta")?.textContent || ""); return m ? Number(m[1]) : 0; };
const helpTaskCard = (ctx) => all(".bd-card, .task-card").find((el) => /Bantuan untuk/.test(el.innerText || "") && (!ctx.cardTitle || el.innerText.includes(ctx.cardTitle)));

// Langkah klik (bisa dilewati satu per satu, atau satu bagian sekaligus). card = memakai kartu uji yang dibuat di bagian 3.
// part = indeks TRIAL_PARTS. about = [nama fitur, penjelasan singkat] yang tampil di samping bingkai oranye. path(ctx) = halaman yang dibuka otomatis saat langkah dimulai.
// target(ctx) = elemen yang disorot. click = langkah lanjut sendiri saat elemen itu diklik.
// until(ctx, awal) = langkah lanjut sendiri bila kondisi ini terpenuhi (mis. dialog sudah ditutup); awal = hasil start() saat langkah dimulai. optional = dilewati bila
// elemennya tidak muncul. save(ctx) = data yang diingat untuk langkah berikutnya (kartu yang dibuat).
export const TRIAL_STEPS = [
  { about: ["Daftar divisi", "Pilih divisi untuk melihat tim, SPV, dan orang di dalamnya."], part: 0, path: () => "/tim/divisi", target: () => byText(".ad-div", /Product Development/) || all('[aria-label="Pilih divisi"]')[0], click: true,
    text: "Klik divisi Product Development (di HP: pilih dari dropdown divisi)." },
  { about: ["Anggota baru", "Membuat akun sekaligus memasukkannya ke tim divisi ini."], part: 0, target: () => byText("button", /^Anggota baru$/), click: true,
    text: "Klik Anggota baru." },
  { about: ["Form anggota baru", "Gmail dipakai untuk masuk; nama dipakai sebagai PIC."], part: 0, target: topModal, until: () => modalCount() === 0,
    text: "Isi Gmail dan Nama (mis. \"Uji coba\"), pastikan tim Prodev tercentang, lalu klik Tambah anggota." },
  { about: ["Daftar akun", "Semua akun yang boleh masuk, dengan peran, tim, dan statusnya."], part: 1, path: () => "/tim/anggota", target: () => all(".member-table")[0],
    text: "Akun baru tampil di daftar dengan peran Anggota dan timnya. Akun SPV, Direksi, dan Admin dibuat lewat Tambah anggota di halaman ini. Klik Lanjut." },
  { about: ["Tambah kartu", "Setiap kartu berisi satu pekerjaan; di board Prodev, satu produk."], part: 2, path: () => "/tim/board/prodev", target: () => all(".btn-add")[0], click: true,
    text: "Klik tombol tambah kartu (namanya sama dengan sebutan kartu board)." },
  { about: ["Form kartu baru", "Kategori menentukan subtask bawaan di tiap tahap."], part: 2, target: topModal,
    until: () => /\/kartu\/[^/]+$/.test(window.location.pathname) && !!cardModal(),
    save: () => ({ cardId: window.location.pathname.split("/kartu/")[1], cardTitle: (document.getElementById("cd-title")?.textContent || "").trim() }),
    text: "Isi Nama produk, pilih Kategori, pilih PIC = akun uji, lalu klik Buat kartu. Pop-up kartu akan terbuka." },
  { about: ["Subtask", "Pekerjaan kecil di dalam kartu, masing-masing dengan PIC dan deadline."], part: 3, card: true, path: (c) => c.cardId && `/tim/board/prodev/kartu/${c.cardId}`, target: () => cardModal() && byText("button", /^Subtask$/, cardModal()), click: true,
    text: "Di bagian Subtask, klik tombol Subtask." },
  { about: ["Form subtask", "Subtask terikat pada satu tahap (kolom) board."], part: 3, card: true, target: () => all(".bd-addsub-card")[0], start: subCount, until: (c, base) => subCount() > base,
    text: "Isi nama subtask, tahap, PIC, dan deadline, lalu klik Tambah." },
  { about: ["Pindah tahap", "Memindahkan kartu ke kolom berikutnya di board."], part: 4, card: true, target: () => cardModal() && [...cardModal().querySelectorAll(".btn-primary")].filter(shown).pop(), click: true,
    text: "Klik Pindah ke <tahap berikutnya> di bawah pop-up." },
  { about: ["Dialog Pindah", "Kartu tertahan selama subtask di tahapnya belum selesai."], part: 4, card: true, target: () => (modalCount() > 1 ? topModal() : null), optional: true, until: () => modalCount() <= 1,
    text: "Masih ada subtask di tahap ini yang belum selesai. Klik Tandai selesai dan pindah (atau Selesai satu per satu)." },
  { about: ["Minta bantuan", "Meminta tim lain mengerjakan sesuatu untuk kartu ini."], part: 5, card: true, path: (c) => c.cardId && `/tim/board/prodev/kartu/${c.cardId}`, target: () => cardModal() && byText("button", /Minta bantuan/, cardModal()), click: true,
    text: "Klik Minta bantuan Tim Desain (atau Minta bantuan tim lain)." },
  { about: ["Tujuan bantuan", "Bantuan ke Tim Desain dikirim lewat form request desain."], part: 5, card: true, target: () => byText(".modal button", /Isi form request desain/), optional: true, click: true,
    text: "Pilih Tim Desain, lalu klik Isi form request desain." },
  { about: ["Form request desain", "Sama dengan form publik; hasilnya masuk ke board Desain."], part: 5, card: true, target: () => (window.location.pathname.includes("/minta-desain") ? all("form")[0] : null), until: () => !window.location.pathname.includes("/minta-desain"),
    text: "Isi judul, kategori, deadline, dan brief (lampiran dan link boleh kosong), lalu kirim. Setelah terkirim, halaman kembali ke kartu." },
  { about: ["Tentukan PIC", "PIC adalah desainer yang bertanggung jawab atas task ini."], part: 6, path: () => "/tim", target: (c) => { const k = helpTaskCard(c); const a = k && k.querySelector('[data-tour="tentukan-pic"]'); return a && (a.querySelector(".grid-2") || a); }, click: true,
    text: "Ini request bantuan tadi, berlabel Bantuan untuk Tim Prodev. Klik nama desainer untuk menjadikannya PIC." },
  { about: ["Mulai kerjakan", "Hanya PIC atau SPV/Admin yang bisa memulai; waktu kerja mulai dihitung."], part: 6, target: (c) => { const k = helpTaskCard(c); return k && byText("button", /Mulai kerjakan/, k); }, click: true,
    text: "Klik Mulai kerjakan (Admin/SPV yang bukan PIC diminta konfirmasi dulu: klik Ya, mulai). Task pindah ke On Progress dan waktu kerja mulai berjalan." },
  { about: ["Pindah ke…", "Memindahkan task ke On Progress, Delay, atau Finish."], part: 7, target: (c) => { const k = helpTaskCard(c); return k && byText("button", /^Pindah/, k); }, click: true,
    text: "Klik ikon Pindah ke… pada kartu task itu (bila muncul konfirmasi, klik Ya, pindahkan)." },
  { about: ["Dialog Finish", "Link hasil dan catatan dikirim kembali ke kartu peminta."], part: 7, target: topModal, until: () => modalCount() === 0,
    text: "Pilih Finish, isi Link hasil desain dan Catatan untuk peminta (opsional), lalu simpan." },
  { about: ["Bantuan tim lain", "Status dan hasil bantuan tampil di kartu yang meminta."], part: 8, card: true, path: (c) => (c.cardId ? `/tim/board/prodev/kartu/${c.cardId}` : "/tim/board/prodev"),
    target: () => (cardModal() && byText(".modal section, .modal div", /^Bantuan tim lain/, cardModal())) || cardModal(),
    text: "Status bantuan di kartu kini Selesai, lengkap dengan catatan dari desainer. Klik Lanjut." },
  { about: ["Tombol pindah", "Kartu yang sampai di kolom terakhir terhitung selesai."], part: 9, card: true, target: () => cardModal() && [...cardModal().querySelectorAll(".btn-primary")].filter(shown).pop(),
    text: "Klik Pindah ke <tahap berikutnya> berulang kali sampai kolom terakhir (Launching). Coba juga Pindah ke… › Tertahan: alasan wajib diisi. Klik Lanjut bila sudah." },
  { about: ["Kartu divisi", "Ringkasan tiap divisi; klik untuk melihat tim dan pegawainya."], part: 10, path: () => "/tim/dashboard", target: () => all('[data-tour="kartu-divisi"]')[0] || all("main section")[0],
    text: "Dashboard merangkum semua divisi. Klik kartu Product Development untuk turun ke divisi dan tim; kartu tadi terhitung di angka selesai. Klik Lanjut." },
  { about: ["Tugas saya", "Semua kartu, subtask, dan task milik akun ini, urut deadline."], part: 10, path: () => "/tim/tugas", target: () => all(".mt-list, .mt-empty, .empty-box")[0],
    text: "Tugas saya mengumpulkan kartu, subtask, dan task milik akun yang masuk, urut deadline. Klik Lanjut." },
  { about: ["Daftar perubahan", "Riwayat yang tidak bisa diubah: siapa, apa, dan kapan."], part: 11, path: () => "/tim/audit", target: () => all(".au-list")[0],
    text: "Tab Pekerjaan mencatat setiap langkah tadi beserta pelaku dan waktunya; tab Pengaturan mencatat akun dan keanggotaan tim yang baru. Klik Lanjut." },
  { card: true, about: ["Hapus kartu", "Kartu masuk arsip dan bisa dipulihkan dari Audit."], part: 12, path: (c) => (c.cardId ? `/tim/board/prodev/kartu/${c.cardId}` : "/tim/board/prodev"),
    target: () => cardModal() && (cardModal().querySelector('[aria-label="Hapus kartu"]') || byText("button", /Hapus/, cardModal())),
    text: "Klik ikon Hapus (merah) untuk mengarsipkan kartu uji. Task bantuan di board Desain dihapus dengan cara yang sama. Keduanya bisa dipulihkan dari Audit. Klik Lanjut." },
  { about: ["Daftar akun", "Akun dinonaktifkan dulu, baru bisa dihapus."], part: 12, path: () => "/tim/anggota", target: () => all(".member-table")[0],
    text: "Terakhir, nonaktifkan akun uji lewat tautan Nonaktifkan di barisnya, lalu hapus. Klik Selesai untuk menutup uji coba." },
];

// Halaman langkah ini (path terakhir yang ditetapkan sampai langkah ini).
export function stepPath(i, ctx) {
  for (let k = i; k >= 0; k -= 1) { const p = TRIAL_STEPS[k].path?.(ctx || {}); if (p) return p; }
  return null;
}
// Langkah pertama bagian berikutnya (dipakai "Lewati bagian ini"); TRIAL_STEPS.length = selesai.
export const nextPartStep = (i) => { const k = TRIAL_STEPS.findIndex((s, j) => j > i && s.part !== TRIAL_STEPS[i].part); return k < 0 ? TRIAL_STEPS.length : k; };
export const firstStepOfPart = (part) => Math.max(0, TRIAL_STEPS.findIndex((s) => s.part === part));

// Keadaan panel per akun (disimpan di browser): { open, step, min, ctx }. Langkah terakhir diingat walau panel ditutup.
const EVENT = "infarm-trial";
const key = (email) => `infarm_trial_${email || "anon"}`;

export function readTrial(email) {
  try {
    const v = JSON.parse(localStorage.getItem(key(email)) || "null");
    if (v && typeof v.step === "number") return { open: !!v.open, min: !!v.min, ctx: v.ctx || {}, step: Math.min(Math.max(v.step, 0), TRIAL_STEPS.length - 1) };
  } catch (e) { /* localStorage tidak tersedia */ }
  return { open: false, min: false, step: 0, ctx: {} };
}

export function writeTrial(email, next) {
  try { localStorage.setItem(key(email), JSON.stringify(next)); } catch (e) { /* abaikan */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { email } }));
}

// Mulai (dari awal atau dari bagian tertentu) atau lanjutkan.
export function startTrial(email, { fromStart = false, part = null } = {}) {
  const cur = readTrial(email);
  const step = part != null ? firstStepOfPart(part) : fromStart ? 0 : cur.step;
  writeTrial(email, { open: true, min: false, step, ctx: fromStart ? {} : cur.ctx, go: Date.now() });
}

export function useTrial(email) {
  const [state, setState] = useState(() => readTrial(email));
  useEffect(() => {
    setState(readTrial(email));
    const on = () => setState(readTrial(email));
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener("storage", on); };
  }, [email]);
  return state;
}
