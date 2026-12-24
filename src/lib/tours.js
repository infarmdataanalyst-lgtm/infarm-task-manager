// Isi tur halaman (14 Des 2026, mockup Page 22 nomor 22.4; dilengkapi 16 Des 2026: pop-up kartu/task, List, profil orang, form bantuan desain, header). Satu langkah = judul + satu-dua kalimat.
// target: selektor CSS; semua elemen yang cocok dan terlihat disorot sebagai satu kotak (first: hanya yang pertama).
// Langkah yang elemennya tidak ada/tersembunyi (mis. tombol tambah kartu untuk Direksi, langkah khusus desktop di HP)
// atau when(ctx) = false dilewati otomatis. ctx = { member, readOnly }.
// Penjelasan lengkap tetap di Panduan penggunaan (GuidePage.js); perbarui keduanya bila alur berubah.

const DONE = {
  target: '[data-tour="bantuan"]',
  title: "Tur selesai",
  text: "Tur bisa diulang lewat tombol ini. Di sini juga ada video panduan untuk peran Anda. Penjelasan lengkap ada di",
  guide: true,
};

// Bagian header yang sama di semua halaman (16 Des 2026): dijelaskan di tur halaman pertama tiap peran
// (Tugas saya, board, board Desain, Dashboard), pada akhir sebelum langkah penutup.
const HEADER = [
  { target: "nav.header-nav", title: "Menu utama", text: "Tugas saya, Dashboard, Board, dan Admin (sesuai peran akun). Di HP, menu ini ada di bawah layar." },
  { target: ".header-search", first: true, title: "Cari", text: "Di halaman board, kotak ini menyaring kartu. Di halaman lain, kotak ini mencari kartu dan task yang bisa dilihat akun ini." },
  { target: '.app-header .notif-btn[aria-label^="Notifikasi"]', first: true, title: "Notifikasi", text: "Komentar, kartu yang dipindahkan, penugasan PIC, bantuan yang selesai, dan (untuk Tim Desain) request desain baru. Titik hijau berarti belum dibaca." },
  { target: ".app-header .account-btn", first: true, title: "Menu akun", text: "Nama, email, dan peran akun, lalu Panduan penggunaan, Hubungkan ke Claude (bila sudah aktif), dan Keluar." },
];

// Langkah penutup tur pop-up: tombol tanda tanya di kepala pop-up.
const DONE_POPUP = {
  target: '.modal [data-tour="tur-popup"]',
  first: true,
  title: "Tur selesai",
  text: "Ulangi tur pop-up ini lewat tombol ini. Penjelasan lengkap ada di",
  guide: true,
};

export const TOURS = {
  tugas: [
    // HP (22 Des 2026): tim, cari, dan Kelompokkan ada di lembar Saring.
    { target: '.bm [data-tour="saring"]', title: "Saring", text: "Pilih tim, cari judul, atau ubah pengelompokan daftar. Angka di tombol adalah jumlah saringan yang aktif." },
    { target: '.tl-toolbar [aria-label="Tampilan"], .bm [aria-label="Tampilan"]', title: "Daftar dan Kalender", text: "Lihat tugas sebagai daftar atau di kalender." },
    { target: '[aria-label="Saring tim"], [aria-label="Cari di tugas saya"]', title: "Pilih tim dan cari", text: "Tampilkan tugas dari semua tim atau satu tim saja, atau cari judulnya." },
    { target: '.tl-toolbar [aria-label="Saring"], .bm-seg', title: "Saring waktu", text: "Tampilkan semua, yang terlambat, hari ini, atau minggu ini saja." },
    { target: ".tl-toolbar .pd-filter", first: true, title: "Kelompokkan", text: "Susun daftar menurut deadline, tim, atau jenis tugas." },
    { target: ".mt-list .bd-mt-group", first: true, title: "Daftar tugas", text: "Terlambat dan Hari ini selalu paling atas; kelompok yang kosong tertulis tidak ada. Centang untuk menandai subtask selesai; klik judul untuk membukanya." },
    { target: ".mt-stage-note", first: true, title: "Subtask yang terkunci", text: "Subtask di tahap yang belum dicapai kartunya baru bisa dicentang setelah kartu pindah ke tahap itu." },
    { target: ".mt-add-due", first: true, title: "Belum ada deadline", text: "Isi deadline langsung dari sini supaya tugas muncul di kalender." },
    { target: ".mt-actions .btn-add", title: "Tugas pribadi", text: "Catat pekerjaan pribadi. Simpan di board tim tempat Anda menjadi anggota, atau Tanpa board." },
    { target: 'section[aria-labelledby="mt-help"]', title: "Bantuan yang diminta", text: "Status permintaan bantuan ke tim lain: oranye belum selesai, hijau sudah selesai." },
    { target: 'section[aria-labelledby="mt-com"]', title: "Komentar baru", text: "Komentar 7 hari terakhir di kartu yang Anda ikuti. Klik nama kartu untuk membalas." },
    ...HEADER,
    DONE,
  ],
  desain: [
    { target: 'nav.subnav[aria-label="Pilih board"]', title: "Pindah board", text: "Tab Semua tim dan setiap board yang bisa dibuka akun ini. Klik tab untuk pindah board; nama board di header juga bisa diklik." },
    { target: "section.chips", title: "Kartu angka", text: "Jumlah task di tiap kolom (dengan kelompok statusnya: belum mulai, berjalan, tertahan), yang terlambat, dan yang selesai bulan ini. Kartu bisa ditekan untuk menyaring; klik lagi untuk melepas." },
    // HP (22 Des 2026): bagian atas board memakai BoardMobile.
    { target: '.bm [data-tour="saring"]', title: "Saring", text: "Semua saringan ada di sini: tugas saya, PIC, deadline, dan yang terlambat. Angka di tombol adalah jumlah saringan yang aktif." },
    { target: '.bm [data-tour="tahap"]', title: "Pilih tahap", text: "Ketuk tahap untuk membuka task di dalamnya; angkanya adalah jumlah task. Tahap yang tidak muat ada di tombol bertanda +." },
    { target: '.bm [data-tour="lainnya"]', title: "Lainnya", text: "Export CSV dan salin link form request." },
    { target: '.filter-bar [aria-label="Tampilkan"], .filter-bar [aria-label="Saring PIC"], .filter-bar [aria-label="Saring deadline"]', title: "Saringan", text: "Tampilkan tugas saya saja atau semua, lalu saring per PIC dan deadline." },
    { target: '[data-tour="tentukan-pic"]', first: true, when: (c) => !c.readOnly, title: "Tentukan PIC", text: "Request baru belum punya PIC. Klik nama desainer; kartu tetap di Request sampai mulai dikerjakan." },
    { target: '[data-tour="mulai"]', first: true, when: (c) => !c.readOnly, title: "Mulai kerjakan", text: "Hanya PIC, SPV, atau Admin yang bisa memulai; SPV dan Admin yang bukan PIC diminta konfirmasi dulu. Task lalu pindah ke On Progress." },
    { target: '[data-tour="pindah"], .bd-move-icon', first: true, when: (c) => !c.readOnly, title: "Pindah kolom", text: "Geser kartu ke kolom lain, atau pakai tombol Pindah ke… di kartu. Selama di Delay, waktu kerja berhenti." },
    { target: '[data-tour="form-csv"]', title: "Form dan CSV", text: "Salin link form request untuk divisi lain, atau unduh daftar task sebagai CSV." },
    { target: ".task-card", first: true, title: "Detail task", text: "Klik kartu untuk melihat brief, lampiran, checklist, waktu kerja, dan riwayat. Di pop-up itu ada tur sendiri lewat tombol tanda tanya." },
    ...HEADER,
    DONE,
  ],
  board: [
    { target: ".brand-slot:has(.brand-switch)", title: "Ganti tim", text: "Klik nama tim untuk pindah ke board tim lain." },
    { target: 'nav.subnav[aria-label="Pilih board"]', title: "Pindah board", text: "Tab Semua tim dan setiap board yang bisa dibuka akun ini. Klik tab untuk pindah board; nama board di header juga bisa diklik." },

    { target: "section.chips", title: "Kartu angka", text: "Kartu yang timbul bisa ditekan: klik untuk menampilkan kartu di tahap itu saja (kartu tampak tertekan), klik lagi untuk melepas." },
    // HP (22 Des 2026): bagian atas board memakai BoardMobile.
    { target: '.bm [data-tour="saring"]', title: "Saring", text: "Semua saringan ada di sini: tugas saya, PIC, kategori, dan subtask terlambat. Angka di tombol adalah jumlah saringan yang aktif." },
    { target: '.bm [data-tour="tahap"]', title: "Pilih tahap", text: "Ketuk tahap untuk membuka kartu di dalamnya; angkanya adalah jumlah kartu. Tahap yang tidak muat ada di tombol bertanda +." },
    { target: '.bm [data-tour="lainnya"]', title: "Lainnya", text: "Export CSV dan arsip kartu yang ditutup." },
    { target: '.filter-bar [aria-label="Tampilkan"], .filter-bar [aria-label="Saring PIC"], .filter-bar [aria-label="Saring kategori"]', title: "Saringan", text: "Tampilkan kartu saya saja, atau saring per PIC dan kategori." },
    { target: '.filter-bar [aria-label="Tampilan"], .bm [aria-label="Tampilan"]', title: "Tampilan", text: "Lihat kartu sebagai Board, List, Timeline, atau Kalender." },
    { target: ".filter-bar .btn-add, .bm .btn-add", title: "Tambah kartu", text: "Kartu baru masuk ke kolom pertama." },
    { target: ".bd-board", title: "Kolom = tahap", text: "Kartu bergerak dari kiri ke kanan. Geser kartu ke kolom lain, atau pakai tombol Pindah ke… di kartu." },
    { target: ".bd-card", first: true, title: "Kartu", text: "Klik kartu untuk melihat subtask, komentar, dan riwayatnya." },
    // 16 Des 2026 (mockup kemudahan 8.3): aturan centang subtask per tahap (keputusan 4.2 A).
    { target: ".bd-card .bd-prog", first: true, title: "Subtask per tahap", text: "Subtask dikelompokkan per tahap. Subtask tahap depan baru bisa dicentang setelah kartu sampai di tahap itu." },
    { target: ".bd-card.is-private", first: true, title: "Tugas pribadi", text: "Kartu bergaris putus-putus berlabel Pribadi hanya terlihat oleh pemiliknya, SPV divisinya, Direksi, dan Admin." },
    { target: ".bd-edge.right .bd-edge-btn", title: "Kolom lain", text: "Board ini punya lebih banyak kolom dari yang muat di layar. Tombol ini menggeser ke kolom berikutnya; angkanya jumlah kolom yang belum terlihat." },
    { target: '.filter-bar .btn-secondary[title^="Export CSV"]', title: "Export CSV", text: "Unduh kartu sesuai saringan dalam satu file." },
    { target: ".bd-closed-row", title: "Arsip", text: "Kartu yang dihentikan atau gagal launching keluar dari board dan tersimpan di arsip beserta alasannya. Dari arsip, kartu bisa dibuka lagi." },
    ...HEADER,
    DONE,
  ],
  // Tampilan List board tim (16 Des 2026). Dipakai saat List sedang terbuka.
  list: [
    { target: '.filter-bar [aria-label="Tampilan"], .bm [aria-label="Tampilan"]', title: "Tampilan", text: "Tampilan yang sedang dibuka: List. Pindah ke Board, Timeline, atau Kalender lewat tombol ini." },
    { target: ".bd-list-head", first: true, title: "Kelompok per kolom", text: "Kartu dikelompokkan menurut kolom board. Klik nama kolom untuk melipat atau membuka kelompoknya." },
    { target: ".bd-list .bd-table thead", first: true, title: "Kolom tabel", text: "Keadaan mengumpulkan tanda penting: merah untuk subtask terlambat atau lewat target, oranye untuk alasan tertahan. Di tahap ini = berapa hari kartu di kolomnya." },
    { target: ".bd-list-row", first: true, title: "Buka kartu", text: "Klik baris mana pun untuk membuka kartunya." },
    DONE,
  ],
  // Pop-up detail kartu board tim (16 Des 2026), dimulai dari tombol tanda tanya di kepala pop-up.
  kartu: [
    { target: ".modal.detail .detail-topline", first: true, title: "Keadaan kartu", text: "Kolom kartu sekarang, kelompok statusnya, target, dan tanda penting seperti subtask terlambat atau lewat rencana." },
    { target: '.modal.detail [aria-label="Ubah kartu"], .modal.detail [aria-label="Hapus kartu"]', title: "Ubah dan hapus", text: "Ubah judul, kategori, PIC, target, dan deskripsi. Untuk pekerjaan yang berhenti, lebih tepat menutup kartu lewat Pindah ke… daripada menghapusnya." },
    { target: ".modal.detail .info-grid", first: true, title: "PIC dan target", text: "PIC kartu bisa diganti langsung di sini. PIC subtask lain menunjukkan siapa saja yang ikut mengerjakan." },
    { target: '.modal.detail [aria-label="Waktu di tiap kolom"]', first: true, title: "Waktu di tiap kolom", text: "Berapa hari kartu berada di tiap tahap. Hari di Tertahan ditandai oranye di tahap tempat kartu berhenti." },
    { target: '.modal.detail section[aria-labelledby="cd-subs"]', first: true, title: "Subtask per tahap", text: "Subtask dikelompokkan per tahap. Tahap bergembok belum dicapai kartu, jadi subtasknya baru bisa dicentang setelah kartu pindah ke sana." },
    { target: '.modal.detail section[aria-labelledby="cd-subs"] .btn-secondary', title: "Rencana tahap dan subtask", text: "Rencana tahap mencatat perkiraan mulai dan selesai tiap tahap (tidak mengikat). Subtask baru wajib punya tahap dan PIC." },
    { target: '.modal.detail section[aria-labelledby="cd-guests"]', first: true, title: "Tamu kartu", text: "Undang orang dari tim lain untuk melihat kartu ini dan berkomentar." },
    { target: '.modal.detail section[aria-labelledby="cd-help"]', first: true, title: "Bantuan tim lain", text: "Minta bantuan tim lain untuk kartu ini. Statusnya tampil di sini dan di Tugas saya." },
    { target: '.modal.detail section[aria-labelledby="cd-com"]', first: true, title: "Komentar dan masukan", text: "Tulis komentar untuk tim. Komentar yang belum dibaca disorot." },
    { target: '.modal.detail section[aria-label="Riwayat kartu"]', first: true, title: "Riwayat", text: "Semua perubahan kartu beserta pelakunya. Riwayat tidak bisa diubah." },
    { target: ".modal.detail .detail-foot", first: true, title: "Pindah kartu", text: "Tombol hijau memindahkan kartu ke tahap berikutnya. Pindah ke… untuk mundur, ke Tertahan, atau menutup kartu. Kartu tertahan bila subtask tahap ini belum selesai." },
    DONE_POPUP,
  ],
  // Pop-up detail task Desain (16 Des 2026).
  task: [
    { target: ".modal.detail .detail-topline", first: true, title: "Keadaan task", text: "Kolom task sekarang, deadline, dan tanda Terlambat bila deadline lewat." },
    { target: '.modal.detail [aria-label="Ubah task"], .modal.detail [aria-label="Hapus task"]', title: "Ubah dan hapus", text: "Ubah isi request. Task yang dihapus masuk arsip dan bisa dipulihkan SPV atau Admin." },
    { target: ".modal.detail .info-grid", first: true, title: "PIC", text: "PIC bisa diganti di sini. Dikerjakan bersama berisi orang lain yang punya item checklist." },
    { target: '.modal.detail [aria-label="Waktu per kolom"]', first: true, title: "Waktu kerja", text: "Lama task di Request, On Progress, dan Delay, hanya jam kerja Senin–Jumat 08.00–17.00. Waktu berhenti selama Delay." },
    { target: '.modal.detail [data-tour="td-lampiran"]', first: true, title: "Lampiran dan referensi", text: "Lampiran dari peminta (maks 5 file) dan link referensi. Lampiran dipindahkan ke Google Drive 30 hari setelah Finish." },
    { target: '.modal.detail [data-tour="td-checklist"]', first: true, title: "Checklist", text: "Bagi pekerjaan per orang. Setiap item punya pengerja sendiri; PIC tetap satu." },
    { target: '.modal.detail [data-tour="td-hasil"]', first: true, title: "Link hasil", text: "Link hasil desain, diisi saat Finish (boleh dikosongkan)." },
    { target: '.modal.detail [data-tour="td-riwayat"]', first: true, title: "Riwayat", text: "Semua perubahan task beserta pelakunya. Riwayat tidak bisa diubah." },
    { target: ".modal.detail .detail-foot", first: true, title: "Pindah kolom", text: "Mulai kerjakan, tunda, selesaikan, atau kembalikan task ke kolom lain." },
    DONE_POPUP,
  ],
  // Profil orang di Dashboard (16 Des 2026).
  orang: [
    { target: '[aria-label="Periode"]', first: true, title: "Periode", text: "Pilih Minggu ini, Bulan ini, atau rentang tanggal sendiri." },
    { target: 'section[aria-label="Ringkasan orang"]', title: "Ringkasan", text: "Selesai, tepat waktu, pekerjaan yang dikerjakan bersamaan, yang sedang dikerjakan, dan yang terlambat." },
    { target: 'section[aria-labelledby="pp-team"]', title: "Kinerja per tim", text: "Angka orang ini di tiap tim tempat dia bekerja." },
    { target: 'section[aria-labelledby="pp-week"]', title: "Selesai per minggu", text: "Pekerjaan selesai tiap minggu, ditumpuk per tim." },
    { target: 'section[aria-labelledby="pp-attn"]', title: "Perlu perhatian", text: "Pekerjaan orang ini yang terlambat atau tertahan." },
    { target: 'section[aria-labelledby="pp-priv"]', title: "Tugas pribadi", text: "Tugas pribadi orang ini (hanya terlihat oleh SPV divisinya, Direksi, dan Admin)." },
    DONE,
  ],
  // Form bantuan desain dari kartu (16 Des 2026).
  mintaDesain: [
    { target: "main form", first: true, title: "Request ke Tim Desain", text: "Formulir yang sama dengan form request publik. Nama dan divisi sudah terisi; isi judul, kategori, deadline, dan brief." },
    { target: ".form-note", first: true, title: "Yang wajib diisi", text: "Semua isian wajib, kecuali lampiran dan link referensi." },
    { target: 'a[href*="/kartu/"]', first: true, title: "Kembali ke kartu", text: "Setelah terkirim, halaman kembali ke kartu. Status dan hasilnya tercatat di bagian Bantuan tim lain." },
    DONE,
  ],
  semua: [
    { target: '[aria-label="Tampilan"]', first: true, title: "Ringkas, Timeline, Kalender", text: "Lihat semua tim sekaligus secara ringkas, di Timeline, atau di Kalender." },
    { target: '[data-tour="perhatian"]', title: "Perlu perhatian", text: "Tampilkan hanya tim yang punya pekerjaan terlambat atau tertahan." },
    { target: '[aria-label="Saring divisi"], [aria-label="Cari tim"]', title: "Saring dan cari", text: "Saring per divisi, atau cari nama tim." },
    { target: '.bm [data-tour="saring"]', first: true, title: "Saring", text: "Semua saringan ada di sini: hanya yang perlu perhatian, divisi, atau nama tim. Di Timeline dan Kalender isinya tim dan orang." },
    { target: ".ks-section", first: true, title: "Ringkasan tim", text: "Kolom dan kartu teratas satu tim. Klik Buka board untuk melihat board lengkapnya." },
    DONE,
  ],
  dashboard: [
    { target: '[aria-label="Periode"]', first: true, title: "Periode", text: "Pilih Minggu ini, Bulan ini, atau rentang tanggal sendiri. Angka dibandingkan dengan periode sebelumnya; selama periode masih berjalan, pembandingnya periode sebelumnya sampai hari yang sama." },
    { target: "section.dh-kpis", title: "Ringkasan", text: "Selesai, tepat waktu, terlambat, dan pekerjaan aktif di tim yang bisa dilihat akun ini." },
    { target: '[data-tour="kartu-divisi"] > *', title: "Kinerja divisi", text: "Satu kartu per divisi: selesai, terlambat, aktif, tertahan, masuk dan selesai per minggu, serta tepat waktu. Klik kartu untuk melihat tim-timnya." },
    { target: '[data-tour="kartu-tim"] > *', title: "Kinerja tim", text: "Satu kartu per tim dengan angka yang sama. Klik kartu untuk melihat ringkasan dan kinerja tim itu." },
    { target: 'section[aria-labelledby="db-pos"]', title: "Kondisi divisi", text: "Tabel ringkas per divisi: persentase tepat waktu, rata-rata hari kerja per pekerjaan, pekerjaan aktif, dan yang terlambat (merah). Klik nama divisi untuk membukanya." },
    { target: 'section[aria-labelledby="dv-flow"]', title: "Jumlah pekerjaan per status", text: "Jumlah pekerjaan per status pada akhir tiap minggu, 8 minggu terakhir. Lapisan hijau yang makin tebal berarti makin banyak yang selesai." },
    { target: 'section[aria-labelledby="dv-cmp"]', title: "Perbandingan tim", text: "Selesai dan tepat waktu tiap tim pada periode ini dibanding periode sebelumnya." },
    { target: 'section[aria-labelledby="dv-rhythm"]', title: "Pekerjaan selesai per hari", text: "Satu baris per tim, satu kotak per hari selama 4 minggu terakhir. Makin gelap, makin banyak yang selesai hari itu." },
    { target: 'section[aria-labelledby="db-alert"], section[aria-labelledby="dv-alert"]', title: "Perlu perhatian", text: "Pekerjaan yang tertahan, delay, atau terlambat. Klik untuk membukanya." },
    { target: 'section[aria-labelledby="db-people"]', title: "Pegawai", text: "Kinerja tiap orang di divisi ini. Klik nama untuk membuka profilnya." },
    { target: '[data-tour="export"]', title: "Export CSV", text: "Unduh pekerjaan semua tim di halaman ini dalam satu file." },
    ...HEADER,
    DONE,
  ],
  tim: [
    { target: '.segmented[aria-label="Ringkasan tim"]', title: "Sekarang dan Kinerja", text: "Sekarang menunjukkan keadaan hari ini. Kinerja menunjukkan angka per periode." },
    { target: 'section[aria-labelledby="ts-alert"]', title: "Perlu perhatian", text: "Kartu atau task yang tertahan dan terlambat di tim ini." },
    { target: 'section[aria-labelledby="ts-cols"]', title: "Belum selesai per kolom", text: "Berapa pekerjaan yang masih ada di tiap kolom." },
    { target: 'section[aria-label="Pekerjaan per orang saat ini"]', title: "Pekerjaan per orang", text: "Pekerjaan yang sedang dikerjakan tiap orang." },
    { target: '[aria-label="Periode"]', first: true, title: "Periode", text: "Pilih Minggu ini, Bulan ini, atau rentang tanggal sendiri." },
    { target: 'section.ap-kpis, section.stats[aria-label="Ringkasan tim"]', title: "Kinerja tim", text: "Angka tim pada periode ini dibanding periode sebelumnya. Hijau berarti membaik, merah berarti memburuk." },
    { target: 'section[aria-labelledby="ap-stage"]', title: "Hari di tiap kolom", text: "Rata-rata berapa hari kartu berada di tiap kolom. Kolom paling lama ditandai oranye." },
    { target: 'section[aria-labelledby="ap-month"]', title: "Selesai per bulan", text: "Jumlah kartu yang selesai tiap bulan (di board Prodev: launching per bulan)." },
    { target: 'section[aria-labelledby="ap-cat"], [data-tour="an-kategori"]', title: "Per kategori", text: "Pekerjaan dikelompokkan per kategori (dan per divisi peminta untuk Tim Desain)." },
    { target: 'section[aria-labelledby="ap-pic"], section[aria-label="Kinerja tiap desainer"]', title: "Kinerja tiap orang", text: "Selesai, tepat waktu, dan lama pengerjaan tiap orang pada periode ini." },
    { target: 'section[aria-labelledby="ts-people-cmp"], section[aria-label="Perbandingan antardesainer"]', title: "Perbandingan antarorang", text: "Grafik untuk membandingkan orang di tim ini pada periode yang sama: jumlah selesai, ketepatan waktu, dan lama pengerjaan." },
    DONE,
  ],
  divisi: [
    { target: 'nav.dv-divs, [aria-label="Pilih divisi"]', title: "Divisi", text: "Pilih divisi yang ingin diatur." },
    { target: 'section[aria-labelledby="dv-div-title"]', title: "Divisi", text: "Nama divisi dan SPV-nya. Di HP, ganti nama dan tambah divisi ada di tombol titik tiga." },
    { target: 'section[aria-labelledby="dv-teams-title"]', title: "Tim di divisi ini", text: "Urutan kolom dan anggota tiap tim. Klik nama tim untuk membuka board-nya, atau Atur board untuk pengaturannya." },
    { target: '[data-tour="tim-baru"]', title: "Tim baru", text: "Buat board tim baru dengan kolom bawaan, atau salin dari board lain." },
    { target: 'section[aria-labelledby="dv-mem-title"]', title: "Orang di divisi ini", text: "Satu kolom centang per tim; satu orang bisa masuk beberapa tim. Anggota baru menambahkan Gmail langsung ke tim, dan akun bisa dinonaktifkan dari sini." },
    DONE,
  ],
  aturBoard: [
    { target: '[aria-label="Bagian pengaturan board"]', title: "Bagian pengaturan", text: "Info, Kolom, Kategori kartu, Anggota, Fitur, dan Hapus board masing-masing punya bagian sendiri." },
    { target: "#ab-pick", title: "Pilih board", text: "Pindah ke pengaturan board lain tanpa kembali ke Divisi & tim." },
    // Isi tab: hanya tab yang sedang terbuka yang dibahas (langkah tab lain dilewati otomatis).
    { target: 'section[aria-labelledby="ab-info"]', title: "Info", text: "Nama tim, divisi, dan sebutan kartu. Sebutan kartu sekaligus menjadi nama tombol tambah kartu di board." },
    { target: 'section[aria-labelledby="ab-cols"]', title: "Kolom", text: "Urutan kolom, kelompok status, dan alasan wajib. Kolom yang masih berisi kartu tidak bisa dihapus." },
    { target: 'section[aria-labelledby^="cat-h-"]', first: true, title: "Kategori kartu", text: "Daftar kategori board ini dan subtask bawaan di tiap tahap. Nyalakan Kategori wajib diisi bila setiap kartu harus punya kategori." },
    { target: 'section[aria-labelledby="ab-mem"]', title: "Anggota dan tamu", text: "Anggota mengerjakan kartu dan bisa menjadi PIC. Tamu hanya melihat kartu terkait dan berkomentar." },
    { target: 'section[aria-labelledby="ab-feat"]', title: "Fitur", text: "Nyalakan atau matikan minta dan menerima bantuan dari tim lain." },
    { target: 'section[aria-labelledby="ab-del"]', title: "Hapus board", text: "Hanya board yang belum pernah berisi kartu yang bisa dihapus, supaya riwayat pekerjaan tidak hilang." },
    { target: ".ab-summary", title: "Ringkasan tab lain", text: "Pengaturan di tab lain terangkum di sini. Klik salah satunya untuk membukanya." },
    DONE,
  ],
  // Tampilan Timeline (board tim, board Desain, Semua tim; 14 Des 2026 sore). Dipakai saat Timeline sedang terbuka.
  timeline: [
    { target: '[aria-label="Tampilan"]', first: true, title: "Tampilan", text: "Tampilan yang sedang dibuka: Timeline. Pindah ke tampilan lain lewat tombol ini." },
    { target: '.tl-card [aria-label="Kelompokkan timeline"], .tl-card [aria-label="Kelompokkan"]', first: true, title: "Kelompokkan", text: "Susun baris per kartu untuk melihat tahapnya, atau per orang untuk melihat beban kerja masing-masing." },
    { target: ".tl-toolbar .tl-hide", first: true, title: "Baris tanpa jadwal", text: "Baris yang tidak punya jadwal pada periode ini disembunyikan. Hapus centang untuk menampilkan semuanya." },
    { target: ".tl-period", first: true, title: "Periode", text: "Pilih Minggu, Bulan, atau Kuartal, lalu geser dengan tombol panah. Hari ini kembali ke periode sekarang." },
    // HP (22 Des 2026): kelompok, centang, dan keterangan warna ada di lembar Atur tampilan.
    { target: '[data-tour="atur-jadwal"]', first: true, title: "Atur tampilan", text: "Susunan baris (per kartu atau per orang), pilihan menyembunyikan baris tanpa jadwal dan pekerjaan selesai, serta keterangan warna ada di tombol ini." },
    { target: ".tl-card", first: true, title: "Baris dan batang", text: "Tiap baris satu kartu atau orang. Hari ini ditandai tanggal merah dan garis merah tipis. Klik nama kartu untuk melihat subtask dan rencana tahapnya; klik batang untuk membuka pekerjaannya." },
    { target: ".tl-bar.summary", first: true, title: "Ringkasan kartu", text: "Satu batang per kartu, warnanya mengikuti keadaan: cokelat muda berjalan, oranye muda tertahan, merah muda ada yang terlambat, hijau muda selesai." },
    { target: ".tl-footer .tl-hide", first: true, title: "Yang sudah selesai", text: "Pekerjaan yang sudah selesai disembunyikan. Hapus centang untuk melihatnya; pilihan ini diingat di perangkat ini." },
    { target: ".tl-legend", first: true, title: "Keterangan", text: "Arti warna dan bentuk: batang dari mulai sampai deadline, wajik hanya deadline, garis tipis rencana tahap, hijau dengan centang sudah selesai." },
    { target: "aside.tl-side", first: true, title: "Belum dijadwalkan", text: "Pekerjaan tanpa tanggal. Buka untuk memberi deadline atau rencana tahap." },
    DONE,
  ],
  // Tampilan Kalender (board, Tugas saya, Semua tim).
  kalender: [
    { target: '[aria-label="Tampilan"]', first: true, title: "Tampilan", text: "Tampilan yang sedang dibuka: Kalender. Pindah ke tampilan lain lewat tombol ini." },
    { target: ".tl-period", first: true, title: "Periode", text: "Pilih skala, lalu geser dengan tombol panah. Hari ini kembali ke tanggal sekarang." },
    { target: ".cal-card:not(.cal-agenda-list)", first: true, title: "Kalender", text: "Bar berarti pekerjaan dengan tanggal mulai, kotak kecil berarti hanya deadline, hijau dengan centang berarti sudah selesai. Klik angka tanggal untuk melihat daftarnya." },
    // HP, skala Minggu: kalender tampil sebagai daftar per hari (16 Des 2026).
    { target: ".cal-agenda-list", first: true, title: "Daftar per hari", text: "Pekerjaan minggu ini per hari. Pekerjaan yang berlangsung beberapa hari ditulis sekali di hari pertamanya. Ketuk pekerjaan untuk membukanya; pilih Bulan untuk kalender penuh." },
    { target: '[data-tour="keterangan-warna"]', first: true, title: "Keterangan warna", text: "Arti warna dan bentuk di kalender." },
    { target: ".cal-layout > aside", first: true, title: "Pekerjaan di tanggal ini", text: "Daftar pekerjaan di tanggal yang dipilih. Klik untuk membukanya." },
    DONE,
  ],
  anggota: [
    { target: '.bm [data-tour="saring"]', title: "Saring", text: "Saring per peran (dengan jumlah akunnya), divisi, status, atau yang belum masuk tim." },
    { target: '[aria-label="Cari anggota"], [aria-label="Saring peran"], [aria-label="Saring divisi"], [aria-label="Saring status"]', title: "Cari dan saring", text: "Cari nama atau email, lalu saring per peran, divisi, atau status." },
    { target: '.member-counts', title: "Jumlah per peran", text: "Klik untuk menyaring. Belum masuk tim menandai Anggota yang belum punya tim." },
    { target: 'section[aria-label="Daftar anggota"]', title: "Daftar anggota", text: "Peran dan tim tiap akun. Ubah peran, ganti nama lewat ikon pensil, atau nonaktifkan akun dari sini." },
    { target: '.pd-title-row .btn-primary, [data-tour="tambah-anggota"]', title: "Tambah anggota", text: "Tambahkan Gmail, nama, dan peran. Hanya email di daftar ini yang bisa masuk." },
    DONE,
  ],
  audit: [
    { target: '[aria-label="Bagian audit"]', title: "Bagian audit", text: "Perubahan pekerjaan, perubahan pengaturan, dan task atau kartu yang terhapus." },
    { target: '.bm [data-tour="saring"]', title: "Saring", text: "Semua saringan ada di sini, termasuk yang perlu dicek atau perubahan penting. Angka di tombol adalah jumlah saringan yang aktif." },
    { target: '[aria-label="Periode"], [aria-label="Divisi"], [aria-label="Tim"], [aria-label="Jenis aksi"]', title: "Periode dan saringan", text: "Pilih periode, lalu saring per divisi, tim, atau jenis aksi." },
    { target: '.au-check-right', title: "Perlu dicek", text: "Tampilkan hanya perubahan yang patut diperiksa: deadline dimundurkan setelah lewat, dihapus oleh bukan PIC, dibuka lagi berkali-kali, atau di luar jam kerja." },
    { target: 'section[aria-label="Daftar perubahan pekerjaan"]', first: true, title: "Daftar perubahan", text: "Daftar perubahan beserta pelaku dan waktunya. Klik baris untuk membuka task atau kartunya. Tanda Perlu dicek adalah pengingat untuk diperiksa ulang." },
    { target: ".au-export", title: "Export CSV", text: "Unduh daftar perubahan sesuai saringan." },
    // Tab Pengaturan
    { target: '[aria-label="Bagian pengaturan"]', title: "Jenis pengaturan", text: "Saring perubahan akun, divisi, atau board." },
    { target: ".au-check", first: true, when: () => !!document.querySelector('[aria-label="Daftar perubahan pengaturan"]'), title: "Perubahan penting", text: "Peran yang dinaikkan ke Admin, SPV, atau Direksi, akun Admin baru atau dinonaktifkan, dan pergantian SPV divisi. Perubahan ini juga masuk lonceng semua Admin." },
    { target: 'section[aria-label="Daftar perubahan pengaturan"]', title: "Daftar perubahan pengaturan", text: "Perubahan akun, divisi, kolom, kategori, dan anggota board beserta pelaku dan waktunya." },
    // Tab Task dan kartu terhapus
    { target: ".audit-list", title: "Pulihkan", text: "Task dan kartu yang terhapus bisa dipulihkan dari sini." },
    DONE,
  ],
};

// Tur untuk halaman yang sedang dibuka (section dari TeamLayout). null = halaman ini belum punya tur.
export function tourKeyFor(section, pathname) {
  if (section === "tugas") return pathname === "/tim/tugas" ? "tugas" : null;
  if (section === "kanban" || section === "desainUji") return "desain";
  if (section.startsWith("board:") && section !== "board:?") return /\/minta-desain$/.test(pathname) ? "mintaDesain" : "board";
  if (section === "semua") return "semua";
  if (section === "dashboard") {
    if (pathname === "/tim/dashboard" || pathname.startsWith("/tim/dashboard/divisi/")) return "dashboard";
    if (pathname.startsWith("/tim/dashboard/orang/")) return "orang";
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
  // Pop-up detail yang sedang terbuka punya turnya sendiri (tombol header tertutup pop-up, jadi ini hanya cadangan).
  if (document.querySelector(".modal.detail #cd-title")) return TOURS.kartu;
  if (document.querySelector(".tl-card")) return TOURS.timeline;
  if (document.querySelector(".cal-card")) return TOURS.kalender;
  if (key === "board" && document.querySelector(".bd-list")) return TOURS.list;
  return TOURS[key] || null;
}
