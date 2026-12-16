// Isi tur 9 halaman (14 Des 2026, mockup Page 22 nomor 22.4). Satu langkah = judul + satu-dua kalimat.
// target: selektor CSS; semua elemen yang cocok dan terlihat disorot sebagai satu kotak (first: hanya yang pertama).
// Langkah yang elemennya tidak ada/tersembunyi (mis. tombol tambah kartu untuk Direksi, langkah khusus desktop di HP)
// atau when(ctx) = false dilewati otomatis. ctx = { member, readOnly }.
// Penjelasan lengkap tetap di Panduan penggunaan (GuidePage.js); perbarui keduanya bila alur berubah.

const DONE = {
  target: '[data-tour="bantuan"]',
  title: "Tur selesai",
  text: "Ulangi tur kapan saja lewat tombol ini. Penjelasan lengkap ada di",
  guide: true,
};

export const TOURS = {
  tugas: [
    { target: '.tl-toolbar [aria-label="Tampilan"]', title: "Daftar dan Kalender", text: "Lihat tugasmu sebagai daftar atau di kalender." },
    { target: '[aria-label="Saring tim"], [aria-label="Cari di tugasku"]', title: "Pilih tim dan cari", text: "Tampilkan tugas dari semua timmu atau satu tim saja, atau cari judulnya." },
    { target: '.tl-toolbar [aria-label="Saring"]', title: "Saring waktu", text: "Tampilkan semua, yang terlambat, hari ini, atau minggu ini saja." },
    { target: ".bd-mt-group", first: true, title: "Daftar tugas", text: "Terlambat dan Hari ini selalu paling atas. Centang untuk menandai subtask selesai; klik judul untuk membukanya." },
    { target: ".mt-actions .btn-add", title: "Tugas pribadi", text: "Catat pekerjaan pribadi yang tidak masuk board tim." },
    { target: ".bd-mytasks > aside", title: "Bantuan dan komentar", text: "Status bantuan yang kamu minta ke tim lain, dan komentar baru di kartumu." },
    DONE,
  ],
  desain: [
    { target: "section.chips", title: "Kartu angka", text: "Jumlah task di tiap kolom, yang terlambat, dan yang selesai 30 hari terakhir. Kartu bisa ditekan untuk menyaring; klik lagi untuk melepas." },
    { target: '.filter-bar [aria-label="Tampilkan"], .filter-bar [aria-label="Saring PIC"], .filter-bar [aria-label="Saring deadline"]', title: "Saringan", text: "Tampilkan tugasmu saja atau semua, lalu saring per PIC dan deadline." },
    { target: '[data-tour="tentukan-pic"]', first: true, when: (c) => !c.readOnly, title: "Tentukan PIC", text: "Request baru belum punya PIC. Klik nama desainer; kartu tetap di Request sampai mulai dikerjakan." },
    { target: '[data-tour="mulai"]', first: true, when: (c) => !c.readOnly, title: "Mulai kerjakan", text: "Hanya PIC, SPV, atau Admin yang bisa memulai. Task lalu pindah ke On Progress." },
    { target: '[data-tour="pindah"], .bd-move-icon', first: true, when: (c) => !c.readOnly, title: "Pindah kolom", text: "Geser kartu ke kolom lain, atau pakai tombol Pindah ke… di kartu. Selama di Delay, waktu kerja berhenti." },
    { target: '[data-tour="form-csv"]', title: "Form dan CSV", text: "Salin link form request untuk divisi lain, atau unduh daftar task sebagai CSV." },
    { target: ".task-card", first: true, title: "Detail task", text: "Klik kartu untuk melihat brief, lampiran, checklist, waktu kerja, dan riwayat." },
    DONE,
  ],
  board: [
    { target: ".brand-slot:has(.brand-switch)", title: "Ganti tim", text: "Klik nama tim untuk pindah ke board tim lain." },
    { target: "section.chips", title: "Kartu angka", text: "Kartu yang timbul bisa ditekan: klik untuk menampilkan kartu di tahap itu saja (kartu tampak tertekan), klik lagi untuk melepas." },
    { target: '.filter-bar [aria-label="Tampilkan"], .filter-bar [aria-label="Saring PIC"], .filter-bar [aria-label="Saring kategori"]', title: "Saringan", text: "Tampilkan kartumu saja, atau saring per PIC dan kategori." },
    { target: '.filter-bar [aria-label="Tampilan"]', title: "Tampilan", text: "Lihat kartu sebagai Board, List, Timeline, atau Kalender." },
    { target: ".filter-bar .btn-add", title: "Tambah kartu", text: "Kartu baru masuk ke kolom pertama." },
    { target: ".bd-board", title: "Kolom = tahap", text: "Kartu bergerak dari kiri ke kanan. Geser kartu ke kolom lain, atau pakai tombol Pindah ke… di kartu." },
    { target: ".bd-card", first: true, title: "Kartu", text: "Klik kartu untuk melihat subtask, komentar, dan riwayatnya." },
    // 16 Des 2026 (mockup kemudahan 8.3): aturan centang subtask per tahap (keputusan 4.2 A).
    { target: ".bd-card .bd-prog", first: true, title: "Subtask per tahap", text: "Subtask dikelompokkan per tahap. Subtask tahap depan baru bisa dicentang setelah kartu sampai di tahap itu." },
    DONE,
  ],
  semua: [
    { target: '[aria-label="Tampilan"]', first: true, title: "Ringkas, Timeline, Kalender", text: "Lihat semua tim sekaligus secara ringkas, di Timeline, atau di Kalender." },
    { target: '[data-tour="perhatian"]', title: "Perlu perhatian", text: "Tampilkan hanya tim yang punya pekerjaan terlambat atau tertahan." },
    { target: '[aria-label="Saring divisi"], [aria-label="Cari tim"]', title: "Saring dan cari", text: "Saring per divisi, atau cari nama tim." },
    { target: ".ks-section", first: true, title: "Ringkasan tim", text: "Kolom dan kartu teratas satu tim. Klik Buka board untuk melihat board lengkapnya." },
    DONE,
  ],
  dashboard: [
    { target: '[aria-label="Periode"]', first: true, title: "Periode", text: "Pilih Minggu ini, Bulan ini, atau rentang tanggal sendiri. Angka dibandingkan dengan periode sebelumnya." },
    { target: "section.dh-kpis", title: "Ringkasan", text: "Selesai, tepat waktu, terlambat, dan pekerjaan aktif di tim yang bisa kamu lihat." },
    { target: 'section[aria-labelledby="db-divs"]', title: "Kinerja divisi", text: "Klik kartu divisi untuk melihat tim-timnya." },
    { target: 'section[aria-labelledby="dv-teams"]', title: "Kinerja tim", text: "Klik kartu tim untuk melihat ringkasan dan kinerjanya." },
    { target: 'section[aria-labelledby="db-pos"]', title: "Kondisi divisi", text: "Tiap lingkaran satu divisi: makin tinggi makin tepat waktu, makin ke kiri makin cepat. Merah berarti ada yang terlambat." },
    { target: 'section[aria-labelledby="dv-flow"]', title: "Masuk dan selesai", text: "Jumlah pekerjaan per status di akhir tiap minggu, 8 minggu terakhir." },
    { target: 'section[aria-labelledby="db-alert"], section[aria-labelledby="dv-alert"]', title: "Perlu perhatian", text: "Pekerjaan yang tertahan, delay, atau terlambat. Klik untuk membukanya." },
    { target: 'section[aria-labelledby="db-people"]', title: "Pegawai", text: "Kinerja tiap orang di divisi ini. Klik nama untuk membuka profilnya." },
    { target: '[data-tour="export"]', title: "Export CSV", text: "Unduh pekerjaan semua tim di halaman ini dalam satu file." },
    DONE,
  ],
  tim: [
    { target: '[aria-label="Ringkasan tim"]', title: "Sekarang dan Kinerja", text: "Sekarang menunjukkan keadaan hari ini. Kinerja menunjukkan angka per periode." },
    { target: 'section[aria-labelledby="ts-alert"]', title: "Perlu perhatian", text: "Kartu atau task yang tertahan dan terlambat di tim ini." },
    { target: 'section[aria-labelledby="ts-cols"]', title: "Belum selesai per kolom", text: "Berapa pekerjaan yang masih ada di tiap kolom." },
    { target: 'section[aria-label="Pekerjaan per orang saat ini"]', title: "Pekerjaan per orang", text: "Siapa memegang apa saat ini." },
    { target: '[aria-label="Periode"]', first: true, title: "Periode", text: "Pilih Minggu ini, Bulan ini, atau rentang tanggal sendiri." },
    { target: 'section[aria-labelledby="ap-pic"], section[aria-label="Kinerja tiap desainer"]', title: "Kinerja tiap orang", text: "Selesai, tepat waktu, dan lama pengerjaan tiap orang di periode ini." },
    { target: 'section[aria-labelledby="ts-people-cmp"], section[aria-label="Perbandingan antardesainer"]', title: "Perbandingan antarorang", text: "Bandingkan orang-orang di tim ini dalam periode yang sama." },
    DONE,
  ],
  divisi: [
    { target: "nav.ad-divs", title: "Divisi", text: "Pilih divisi yang ingin diatur." },
    { target: 'section[aria-labelledby="ad-div-title"]', title: "Divisi dan tim", text: "Nama divisi, SPV, dan tim di dalamnya. Buka board atau pengaturannya dari sini." },
    { target: '[data-tour="tim-baru"]', title: "Tim baru", text: "Buat board tim baru dengan kolom bawaan, atau salin dari board lain." },
    { target: 'section[aria-labelledby="ad-mem-title"]', title: "Orang di divisi ini", text: "Centang tim tiap orang; satu orang bisa masuk beberapa tim. Akun juga bisa dinonaktifkan dari sini." },
    { target: 'form[aria-labelledby="ad-new"]', title: "Anggota baru", text: "Tambahkan Gmail sebagai Anggota, langsung ke tim yang dicentang." },
    DONE,
  ],
  aturBoard: [
    { target: 'section[aria-labelledby="ab-info"]', title: "Info board", text: "Nama tim, sebutan kartu, dan nama tombol tambah kartu." },
    { target: 'section[aria-labelledby="ab-cols"]', title: "Kolom", text: "Urutan kolom, kelompok status, dan alasan wajib. Kolom yang masih berisi kartu tidak bisa dihapus." },
    { target: 'section[aria-labelledby^="cat-h-"]', first: true, title: "Kategori kartu", text: "Daftar kategori board ini dan subtask bawaan di tiap tahap." },
    { target: 'section[aria-labelledby="ab-feat"]', title: "Fitur", text: "Nyalakan atau matikan minta dan menerima bantuan dari tim lain." },
    { target: 'section[aria-labelledby="ab-mem"]', title: "Anggota dan tamu", text: "Anggota mengerjakan kartu dan bisa jadi PIC. Tamu hanya melihat kartu terkait dan berkomentar." },
    { target: 'section[aria-labelledby="ab-del"]', title: "Hapus board", text: "Hanya board yang belum pernah berisi kartu yang bisa dihapus." },
    DONE,
  ],
  // Tampilan Timeline (board tim, board Desain, Semua tim; 14 Des 2026 sore). Dipakai saat Timeline sedang terbuka.
  timeline: [
    { target: '[aria-label="Tampilan"]', first: true, title: "Tampilan", text: "Kamu sedang di Timeline. Kembali ke tampilan lain kapan saja dari sini." },
    { target: '[aria-label="Kelompokkan timeline"], [aria-label="Kelompokkan"]', first: true, title: "Kelompokkan", text: "Susun baris per kartu untuk melihat tahapnya, atau per orang untuk melihat beban kerja masing-masing." },
    { target: ".tl-period", first: true, title: "Periode", text: "Pilih Minggu, Bulan, atau Kuartal, lalu geser dengan tombol panah. Hari ini kembali ke periode sekarang." },
    { target: ".tl-card", first: true, title: "Baris dan batang", text: "Tiap baris satu kartu atau orang. Klik nama kartu untuk melihat subtask-nya; klik batang untuk membuka pekerjaannya." },
    { target: ".tl-legend", first: true, title: "Keterangan", text: "Batang = tanggal mulai sampai deadline, wajik = hanya deadline, garis tipis = rencana tahap, bingkai merah = lewat deadline, hijau dengan centang = sudah selesai." },
    { target: ".tl-footer", first: true, title: "Baris tanpa jadwal", text: "Baris yang tidak punya jadwal di periode ini disembunyikan. Hapus centang untuk menampilkan semuanya." },
    { target: "aside.tl-side", first: true, title: "Belum dijadwalkan", text: "Pekerjaan tanpa tanggal. Buka untuk memberi deadline atau rencana tahap." },
    DONE,
  ],
  // Tampilan Kalender (board, Tugas saya, Semua tim).
  kalender: [
    { target: '[aria-label="Tampilan"]', first: true, title: "Tampilan", text: "Kamu sedang di Kalender. Kembali ke tampilan lain kapan saja dari sini." },
    { target: ".tl-period", first: true, title: "Periode", text: "Pilih skala, lalu geser dengan tombol panah. Hari ini kembali ke tanggal sekarang." },
    { target: ".cal-card", first: true, title: "Kalender", text: "Bar berarti pekerjaan dengan tanggal mulai, kotak kecil berarti hanya deadline, hijau dengan centang berarti sudah selesai. Klik angka tanggal untuk melihat daftarnya." },
    { target: ".cal-layout > aside", first: true, title: "Pekerjaan di tanggal ini", text: "Daftar pekerjaan di tanggal yang dipilih. Klik untuk membukanya." },
    DONE,
  ],
  anggota: [
    { target: '[aria-label="Cari anggota"], [aria-label="Saring peran"], [aria-label="Saring divisi"], [aria-label="Saring status"]', title: "Cari dan saring", text: "Cari nama atau email, lalu saring per peran, divisi, atau status." },
    { target: '[aria-label="Jumlah per peran"]', title: "Jumlah per peran", text: "Klik untuk menyaring. Belum masuk tim menandai Anggota yang belum punya tim." },
    { target: 'section[aria-label="Daftar anggota"]', title: "Daftar anggota", text: "Peran dan tim tiap akun. Ubah peran, ganti nama lewat ikon pensil, atau nonaktifkan akun dari sini." },
    { target: 'form[aria-labelledby="tambah-anggota"]', title: "Tambah anggota", text: "Tambahkan Gmail, nama, dan peran. Hanya email di daftar ini yang bisa masuk." },
    DONE,
  ],
  audit: [
    { target: '[aria-label="Bagian audit"]', title: "Bagian audit", text: "Perubahan pekerjaan, perubahan pengaturan, dan task atau kartu yang terhapus." },
    { target: '[aria-label="Periode"], [aria-label="Divisi"], [aria-label="Tim"], [aria-label="Jenis aksi"]', title: "Periode dan saringan", text: "Pilih periode, lalu saring per divisi, tim, atau jenis aksi." },
    { target: ".au-list", first: true, title: "Daftar perubahan", text: "Siapa mengubah apa dan kapan. Tanda Perlu dicek menandai perubahan yang patut diperiksa, bukan tuduhan." },
    { target: ".au-export", title: "Export CSV", text: "Unduh daftar perubahan sesuai saringan." },
    { target: ".audit-list", title: "Pulihkan", text: "Task dan kartu yang terhapus bisa dipulihkan dari sini." },
    DONE,
  ],
};

// Tur untuk halaman yang sedang dibuka (section dari TeamLayout). null = halaman ini belum punya tur.
export function tourKeyFor(section, pathname) {
  if (section === "tugas") return pathname === "/tim/tugas" ? "tugas" : null;
  if (section === "kanban" || section === "desainUji") return "desain";
  if (section.startsWith("board:") && section !== "board:?") return "board";
  if (section === "semua") return "semua";
  if (section === "dashboard") {
    if (pathname === "/tim/dashboard" || pathname.startsWith("/tim/dashboard/divisi/")) return "dashboard";
    if (pathname.startsWith("/tim/dashboard/orang/")) return null;
    return "tim";
  }
  if (section === "divisi" || section === "aturBoard" || section === "audit" || section === "anggota") return section;
  return null;
}

// Langkah tur untuk layar saat ini: tampilan Timeline atau Kalender yang sedang terbuka punya tur sendiri,
// selain itu tur halaman (tourKeyFor). Dibaca dari layar saat tombol ditekan karena tampilan disimpan di state halaman.
export function pickTour(section, pathname) {
  const key = tourKeyFor(section, pathname);
  if (!key) return null;
  if (document.querySelector(".tl-card")) return TOURS.timeline;
  if (document.querySelector(".cal-card")) return TOURS.kalender;
  return TOURS[key] || null;
}
