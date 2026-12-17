// Uji coba menyeluruh (17 Des 2026, permintaan Direksi): langkah-langkah yang dipakai bersama oleh
// Panduan (bagian "Uji coba dari awal sampai akhir") dan panel uji coba yang tetap terbuka sambil
// berpindah halaman (components/TrialPanel.js). Bila label atau alur di aplikasi berubah, perbarui di sini.

import { useEffect, useState } from "react";

// Siapa yang melakukan langkah itu (label di Panduan dan panel).
export const TRIAL_WHO = {
  admin: "Admin atau SPV",
  prodev: "Anggota tim Prodev",
  desain: "Anggota Tim Desain",
  lead: "Admin, SPV, atau Direksi",
  semua: "Semua peran",
};

// path = halaman tempat langkah itu dikerjakan (tombol Buka halaman). null = lanjutan di halaman yang sama.
export const TRIAL_STEPS = [
  { who: "admin", path: "/tim/divisi", title: "Tambah orang ke tim",
    text: "Di Admin › Divisi & tim, pilih divisi Product Development, lalu klik Anggota baru. Isi Gmail dan Nama (mis. \"Uji coba\"), centang tim Prodev, lalu Tambah anggota. Akun ini tidak harus dipakai masuk; cukup untuk dijadikan PIC." },
  { who: "admin", path: "/tim/anggota", title: "Cek akunnya",
    text: "Di Admin › Anggota, akun baru tampil dengan peran Anggota dan timnya. Akun SPV, Direksi, dan Admin dibuat di halaman ini." },
  { who: "prodev", path: "/tim/board/prodev", title: "Buat kartu",
    text: "Di board Prodev, klik tombol tambah kartu (Usulan produk). Isi Nama produk, Kategori, dan PIC = akun uji, lalu Buat kartu. Pop-up kartu langsung terbuka; bila kategorinya punya subtask bawaan, subtask itu sudah terisi di tiap tahap." },
  { who: "prodev", path: null, title: "Tambah subtask",
    text: "Di pop-up kartu, bagian Subtask, klik tombol Subtask. Isi nama, tahap, PIC, dan deadline, lalu simpan." },
  { who: "prodev", path: null, title: "Pindah tahap",
    text: "Klik Pindah ke <tahap berikutnya> di bawah pop-up. Bila subtask di tahap itu belum selesai, dialog Pindah menampilkannya: klik Selesai satu per satu, atau Tandai selesai dan pindah." },
  { who: "prodev", path: null, title: "Minta bantuan Tim Desain",
    text: "Di pop-up kartu, klik Minta bantuan Tim Desain (bila ada beberapa tim tujuan: Minta bantuan tim lain › Tim Desain › Isi form request desain). Isi judul, kategori, deadline, dan brief, lalu kirim. Kartu kini mencatat permintaan itu dan statusnya." },
  { who: "desain", path: "/tim", title: "Tentukan PIC dan mulai kerjakan",
    text: "Di board Desain, request tadi ada di kolom Request (juga di lonceng › Request) dengan label Bantuan untuk Tim Prodev › <nama kartu>. Klik nama desainer untuk menentukan PIC, lalu Mulai kerjakan." },
  { who: "desain", path: null, title: "Selesaikan task desain",
    text: "Klik ikon Pindah ke… pada kartu task, pilih Finish, isi Link hasil desain dan Catatan untuk peminta (keduanya opsional), lalu simpan." },
  { who: "prodev", path: "/tim/board/prodev", title: "Lihat hasilnya di kartu Prodev",
    text: "Kartu menampilkan Bantuan Tim Desain · Selesai, dan pop-up kartunya memuat catatan dari desainer." },
  { who: "prodev", path: null, title: "Selesaikan kartu",
    text: "Pindahkan kartu tahap demi tahap sampai kolom terakhir (Launching). Coba juga pindah ke Tertahan: alasan wajib diisi." },
  { who: "semua", path: "/tim/dashboard", title: "Cek Dashboard dan Tugas saya",
    text: "Di Dashboard › Product Development › tim Prodev, kartu tadi terhitung di angka selesai; task bantuan terhitung di Dashboard › Desain › Kinerja. Di Tugas saya akun PIC, kartu dan subtasknya tampil sesuai deadline." },
  { who: "lead", path: "/tim/audit", title: "Cek Audit",
    text: "Tab Pekerjaan mencatat setiap langkah di atas beserta pelaku dan waktunya; tab Pengaturan mencatat akun dan keanggotaan tim yang baru." },
  { who: "admin", path: null, title: "Bersihkan data uji",
    text: "Hapus kartu dan task bantuan lewat ikon Hapus di pop-up (masuk arsip, bisa dipulihkan dari Audit › Task dan kartu terhapus). Lalu di Admin › Anggota, nonaktifkan akun uji, kemudian hapus." },
];

// Keadaan panel per akun (disimpan di browser): { open, step, min }. Langkah terakhir diingat walau panel ditutup.
const EVENT = "infarm-trial";
const key = (email) => `infarm_trial_${email || "anon"}`;

export function readTrial(email) {
  try {
    const v = JSON.parse(localStorage.getItem(key(email)) || "null");
    if (v && typeof v.step === "number") return { open: !!v.open, min: !!v.min, step: Math.min(Math.max(v.step, 0), TRIAL_STEPS.length - 1) };
  } catch (e) { /* localStorage tidak tersedia */ }
  return { open: false, min: false, step: 0 };
}

export function writeTrial(email, next) {
  try { localStorage.setItem(key(email), JSON.stringify(next)); } catch (e) { /* abaikan */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { email } }));
}

export function startTrial(email, fromStart = false) {
  const cur = readTrial(email);
  writeTrial(email, { open: true, min: false, step: fromStart ? 0 : cur.step });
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
