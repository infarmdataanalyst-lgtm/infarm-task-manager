# CLAUDE.md

Panduan untuk Claude (dan developer) saat bekerja di repo ini.

## Ringkasan proyek

**Infarm Design Task Manager**: aplikasi web internal untuk mengelola request desain grafis di INFARM.ID.
Divisi lain (Sales, Bidev, HRD, Marketing, Management, FAT, dll.) mengirim request lewat form publik.
Tim Desain (Denny & Arum) memproses task di papan Kanban internal sampai selesai; SPV memantau sebagai admin.

- Live: https://infarm-task-manager.vercel.app/
- Hosting: Vercel (auto-deploy dari GitHub)
- Bahasa UI dan komentar kode: Bahasa Indonesia
- Mockup UI/UX (acuan tampilan): https://claude.ai/artifact/X2yJtpb2ETevn9AR56V5nu

> **Status:** spesifikasi di bawah adalah **v8** (disepakati dengan pemilik proyek, 30 Oktober 2026).
> Dikerjakan bertahap, lihat "Tahapan v8". **Tahap 1, tahap 2, dan notifikasi request baru sudah di kode**; sisanya (tahap 3) belum.
>
> **Multi-divisi (branch `develop`, sejak 27 Nov 2026):** BOD meminta modul Tim Prodev (Pengembangan + Katalog produk) dan dashboard BOD
> digabung ke aplikasi ini. Dikerjakan di `develop` dengan database Supabase dev terpisah (`docs/PANDUAN-DEV.md`); PR ke `develop`, bukan `main`.
> Mockup: https://claude.ai/artifact/Mu6ctnNHMvfRC7zGxKNo8G. **Tahap MD-1 (lima peran + menu per peran), MD-2 (Pengembangan), dan MD-3 (Katalog + SKU + "Terbitkan ke katalog") sudah di kode**;
> MD-4 dashboard BOD lengkap dan impor 800 SKU lama belum. Catatan dari tim lain ditunda.
>
> **8 Des 2026 (keputusan atasan, mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3):** Katalog produk **tidak diperlukan**: menu dan halaman
> dihapus (tabel `catalog_*` dibiarkan di database; `/tim/katalog` dialihkan ke `/tim/pengembangan`). Pengembangan menjadi **Kanban Prodev**
> (menu "Prodev"): "Semua produk" = satu baris per produk, kotak = tahapan produk itu (`1 | Riset ide` + tanggal), tab per kondisi, cari, filter PIC,
> urutkan, 8 per halaman; "Per produk" = kolom kanban = tahapan produk, kartu = update di tahap itu. **Lima kondisi**: `berjalan` Berjalan,
> `tertahan` Tertahan, `selesai` **Sudah launching**, `batal` **Dihentikan**, `gagal` **Gagal launching** (baru); selain Berjalan dan Sudah launching
> alasan (catatan update) wajib. Tanggal tahap diturunkan dari `prodev_updates` (`stageTimeline`), alasan kondisi dari update yang mengubahnya
> (`conditionInfo`). Dashboard Direksi diperbarui (angka utama, produk per tahap, Perlu perhatian > 21 hari/tertahan, launching terbaru, Tim Desain, kinerja per orang).
> **Menu gabungan (8 Des 2026):** menu utama = Dashboard · **Kanban** · **Analitik** · Admin (`GROUPS` di `TeamLayout.js`). Kelompok berisi > 1 halaman
> menampilkan baris pilihan tim di bawahnya: Kanban → **Semua tim** (`/tim/kanban-semua`, BOD/admin) · Desain (`/tim`) · Prodev; Analitik → Desain · **Prodev**
> (`/tim/analitik-prodev`). Peran satu tim (desainer, Prodev) tetap melihat tab "Kanban · Analitik" tanpa baris pilihan. Tanggal + jam berjalan (detik) di header kanan
> ("Sel, 8 Des 2026 · 10.06.16 WIB", `HeaderClock`; disembunyikan < 1100px).
> **Board umum (8 Des 2026 siang, mockup Page 2 di canvas yang sama):** semua tim memakai satu mesin board seperti board Desain (patokan ClickUp).
> Divisi › Board tim › Kolom › Kartu › **Subtask** (PIC + deadline). Tabel `divisions`, `boards`, `board_columns` (`status_group`: belum/berjalan/tertahan/selesai,
> `reason_required`), `board_members` (anggota/tamu), `board_templates` (daftar kategori board + subtask per tahap), `cards`, `subtasks`, `card_comments`, `card_history` (trigger),
> `card_help`. Akses `board_access()` = padanan `boardAccess()` di `boardModel.js` (admin/anggota/peran default board = edit, tamu = komentar, BOD = lihat).
> Kartu ditutup (`closed` dihentikan/gagal + alasan) keluar dari board → Arsip. Kolom Tertahan mewajibkan `hold_reason` (`alasan_wajib`). "Minta bantuan"
> (`minta_bantuan()`): ke Tim Desain = request baru di `tasks` (brief diawali "[Bantuan untuk …]"), status lewat `status_bantuan()`. Board pertama: **Tim Prodev**
> (`/tim/board/prodev`, 7 kolom Usulan → Riset → Vendor & sampling → Uji & izin → Persiapan launching → Tertahan → Launching). Halaman **Tugas saya** (`/tim/tugas`,
> halaman pertama Prodev). Data dummy: `supabase/board-prodev-dummy.sql` (dibuat `supabase/tools/gen-dummy-prodev.py`; mode uji coba memakai `boardDummy.js`).
> Tampilan lama Kanban Prodev per produk (`/tim/pengembangan`) **dihapus** (8 Des 2026 malam); link lama dialihkan ke `/tim/board/prodev`, tabel `prodev_*` dibiarkan di database.
> **Admin divisi & board (8 Des 2026 sore):** `/tim/divisi` (Divisi & tim: tambah/ganti nama divisi, **SPV divisi** = `divisions.spv_email`, tim per divisi,
> "Tim baru" lewat `buat_board()` dengan kolom bawaan Antrean → Dikerjakan → Tertahan → Selesai atau salinan board lain, daftar orang + timnya) dan
> `/tim/atur-board/:slug` (info board, kolom lewat `atur_kolom()` (urutan, kelompok status, alasan wajib; kolom berisi kartu tidak bisa dihapus; ganti nama ikut
> mengubah template), template subtask, fitur `bantuan`, anggota/tamu, hapus board kosong). Peran baru `anggota` (Anggota tim) dan `spv` (SPV divisi);
> SPV divisi = edit di semua board divisinya (`board_access()` / `boardAccess()`). Menu Admin: Divisi & tim · Atur board · Anggota · Audit.
> **Jadwal (8 Des 2026 sore, mockup Page 2 nomor 15–20):** subtask bisa diubah langsung di detail kartu (nama, PIC, tahap, **mulai opsional**
> `subtasks.start_date`, deadline; riwayat mencatat sebelum → sesudah). **Rencana tahap** opsional per kartu `cards.stage_plan` (`{columnId: {start, end}}`,
> dialog "Rencana tahap"; tidak mengikat: lewat rencana = badge "Lewat rencana", bukan terlambat; `isPastPlan`). Tampilan **Timeline** dan **Kalender**
> (`src/components/Schedule.js`, item dari `src/lib/schedule.js`): board umum `?tampilan=timeline|kalender` (kelompok per kartu dengan subtask bisa dibuka,
> atau per PIC; panel Belum dijadwalkan), board Desain (Board · Timeline · Kalender, task = mulai dikerjakan s.d. deadline, Request = titik deadline),
> Tugas saya (Daftar · Kalender, warna tim), Kanban Semua tim (Ringkas · Timeline · Kalender; Tim › PIC atau Tim). Contoh data: `supabase/board-prodev-jadwal-dummy.sql`.
> **8 Des 2026 malam ("Belum dibangun"):** (1) **Tamu** board hanya melihat kartu terkait: diundang di kartu (`cards.guests`, panel "Tamu kartu ini"), PIC kartu/subtask,
> pembuat, atau pernah berkomentar (`card_access()` di SQL = `cardVisibleTo()` di JS). (2) **Dashboard** untuk Direksi/Admin (semua divisi) dan **SPV** (divisinya):
> tabel "Semua tim" (aktif, tertahan/delay, terlambat, selesai bulan ini, link board + analitik) untuk setiap tim; bagian Prodev/Desain hanya bila tim itu terlihat.
> (3) **Analitik tim** generik `/tim/analitik-tim/:slug` (dulu khusus Prodev; `/tim/analitik-prodev` dialihkan), kata-kata mengikuti board. (4) **Uji coba board Desain**
> di mesin board umum tanpa mengubah board Desain: `salin_desain_ke_uji()` (admin/SPV divisi Desain, tombol di Atur board › Desain) membuat/menyegarkan board
> `desain-uji` "Desain (uji coba)" (task → kartu, status → kolom, checklist → subtask sekali, deadline → target; `cards.source_task`; tidak mengalir balik).
> (5) **Panduan penggunaan** `/tim/panduan` (menu akun › Panduan penggunaan; `GuidePage.js`): lengkap, disaring per peran, bisa dicetak A4 tegak. **Wajib selesai sebelum live ke `main`**;
> perbarui teksnya setiap alur berubah.
> **Timeline (8 Des 2026 sore, masukan pemilik proyek):** periode kalender penuh (Minggu Sen–Min, Bulan satu bulan, Kuartal tiga bulan; ‹ › per periode),
> kontrol periode di kanan sebaris dengan "Kelompokkan" (prop `toolbar`), 10 baris per halaman + centang "Sembunyikan … tanpa jadwal di periode ini" (aktif bawaan),
> baris kartu tertutup = rencana tahap + ringkasan "3/7 subtask" + target, klik nama (bukan panah) membuka subtask (`row.onToggle`), ikon membuka detail kartu.
> **Cari (8 Des 2026 sore, diputuskan ulang):** kotak cari header **hanya di halaman kanban**: board Desain (`matchesQuery` + `searchTasks` ke database) dan board tim
> (`/tim/board/:slug`, `matchesCard`: judul, kategori, PIC, peminta, deskripsi, kolom, alasan, subtask, komentar; arsip ikut disaring; kotak cari lokal board dihapus).
> Placeholder per board (`searchHint`), dikosongkan saat pindah halaman. Cari di semua halaman + penanda teks (PR #31) dibatalkan; Divisi & tim dan Audit kembali memakai kotak cari lokalnya.
> **Judul board (9 Des 2026, mockup Page 3 nomor 11, menggantikan opsi B):** judul "Divisi › Tim" di header hijau (`AppHeader` prop `heading`, dihitung di `TeamLayout`
> untuk board Desain dan board tim): "Infarm Task Manager" kecil di atas, deskripsi board lewat ikon (i) (dihapus 9 Des 2026 sore, lihat 7.C); HP hanya nama tim. Kartu angka kembali penuh; peran ada di menu akun.
> Lebar kolom board tim: ≤5 kolom membagi rata lebar halaman (`.bd-board.fit`); >5 kolom = 5 kolom terlihat selebar itu, sisanya digeser (`.bd-board.wide`, penunjuk ‹ ›); HP 272px.
> **Kontrol sendiri (9 Des 2026):** semua `<select>` dan `<input type="date">` diganti `Select` dan `DateInput` (`src/components/Controls.js`; dipakai seperti
> elemen aslinya, `onChange` menerima `{ target: { value } }`; daftar/kalender di portal posisi tetap, tertutup saat digulir; kalender Sen–Min + Hari ini/Kosongkan; nilai wajib
> divalidasi lewat input tersembunyi `.ctl-shadow`). Filter PIC di board tim = dropdown "Semua PIC" (board Desain: tombol nama per PIC, lihat 9 Des 2026 sore). Tombol tambah kartu warna kuning-oranye dengan teks gelap (`.btn-add`).
> `Select` hanya membaca `<option>`/`<optgroup>` langsung di children (atau hasil map/fungsi), **bukan komponen seperti `<RoleOptions />`**; aturan CSS untuk dropdown memakai `.ctl-btn`, bukan `select`. Daftar hanya tertutup saat digulir bila tombolnya ikut bergeser.
> **9 Des 2026 siang:** halaman Anggota menampilkan di bawah email peran + timnya ("Anggota tim Marketing › Desain", "SPV divisi Product Development", tamu di …;
> peringatan bila Anggota belum masuk tim / SPV belum punya divisi; `MemberScope` memakai `withAccess`). Tata letak stabil: `html { scrollbar-gutter: stable }`
> (logo/menu tidak bergeser saat scrollbar Windows muncul/hilang), `useBoards()` mulai dari cache (`peekBoards()`) supaya halaman tidak tampil kosong satu kali,
> penunjuk kolom board diukur di `useLayoutEffect` (tidak mendorong board turun setelah tampil).
> **Pop-up kartu board tim (9 Des 2026, mockup Page 4):** mengikuti pop-up task Desain (`Modal className="detail"`, kepala/isi/kaki diam; board Desain sendiri tidak diubah).
> Kepala: kolom, kelompok status, target, subtask terlambat, lewat rencana; ikon Ubah · Hapus (`archiveCard`, konfirmasi) · Tutup; "kategori · dibuat <nama> · tanggal".
> Kotak info: PIC (ganti langsung, `updateCard`), PIC subtask lain, Target, **Pada tahap ini** (hari + rencana). **Waktu di tiap kolom** (`columnTimes`, `fmtSpan`, hari kalender,
> berhenti di kolom kelompok selesai): board ≤ 4 kolom = kotak per kolom (`.time-grid`), > 4 kolom = langkah bernomor model B (`.cd-steps`; Tertahan bukan langkah,
> harinya jadi tanda oranye di tahap tempat berhenti). Isi satu kolom: deskripsi, subtask, tamu kartu, bantuan, komentar, riwayat (12 + "Tampilkan semua").
> Kaki: Pindah ke… + tombol utama (Pindah ke <kolom berikutnya> / Lanjutkan di <kolom sebelum tertahan> / Buka lagi kartu); Direksi dan tamu: teks saja.
> Dialog **Pindah ke…** (`MoveDialog`) = daftar kolom (sekarang/berikutnya/alasan wajib) + Tutup kartu (Dihentikan / Gagal launching, alasan wajib); tombol "Tandai tertahan" dan "Tutup kartu…" dihapus.
> **9 Des 2026 sore (mockup Page 6; Page 5 diabaikan atas permintaan pemilik proyek):**
> (1) Board tim: **4 kolom terlihat** selebar kolom Desain (`MAX_FIT = 4`, `.bd-board.wide` = (100% − 36px)/4 per kolom), sisanya digeser. Penunjuk kolom memakai
> elemen board dari state (`scrollEl`, ref callback) + `ResizeObserver` (sebelumnya tidak pernah muncul karena efeknya jalan sebelum elemen board terpasang).
> (2) **Subtask wajib punya tahap**: pilihan = semua kolom kecuali kelompok Tertahan (`stageCols`), bawaan tahap kartu sekarang, Tambah/Simpan nonaktif sampai dipilih;
> subtask lama tanpa tahap tampil di "Tanpa tahap". Form tambah subtask = kotak di bawah judul Subtask (`.bd-addsub-card`).
> (3) Subjudul header tanpa "infarm.id ·" ("Admin", "Direksi", "SPV Marketing", nama tim).
> (4) **Bantuan antartim**: baris "Bantuan <tim> · status" di kartu peminta (`helpSummary`, data `useHelpStatus` di `TeamLayout` → outlet `helpByCard`); label
> "Bantuan untuk <tim> › <kartu>" di task Desain dan kartu penolong (`helpOrigin()` membaca awalan brief); hasil = `tasks.result_links` + **`tasks.result_note`** (Desain, isian
> "Catatan untuk peminta" di dialog Finish task bantuan) atau **`cards.result_links` + `cards.result_note`** (kartu bantuan yang masuk kolom selesai; `MoveDialog` meminta link + catatan,
> geser/tombol utama ke kolom selesai membuka dialog). `status_bantuan()` di-drop lalu dibuat ulang dengan kolom tambahan `target_name, target_task, target_card, result_links,
> result_note, finished_at`. `HELP_STATUS` = Belum diambil / Dikerjakan / Ditunda / Selesai.
> (5) **Notifikasi**: lonceng di header (`NotificationBell`) + panel (Belum dibaca · Semua · Komentar · Bantuan, Tandai semua dibaca); disusun di browser dari kartu yang dimuat
> (`buildNotifications` di `src/lib/notifications.js`: komentar, pindah/tutup/buka lagi, jadi PIC kartu/subtask, bantuan selesai) untuk kartu yang diikuti (`followsCard`).
> Dibaca per akun = tabel **`card_reads`** (RLS baris sendiri; `useCardReads`, mode uji coba `infarm_card_reads_<email>`); awal pemakaian = 3 hari ke belakang
> (`infarm_notif_since_<email>`). Kartu ditandai dibaca saat pop-up dibuka/ditutup; kartu dengan komentar belum dibaca bergaris biru + "N komentar baru"; komentar baru disorot di pop-up
> (dari notifikasi: langsung digulir ke komentar baru). Banner request baru Desain tetap. Notifikasi task Desain (selain bantuan) dan email belum ada.
> **9 Des 2026 malam:** panel notifikasi dan menu akun tidak lagi tertutup baris penunjuk kolom board (`.bd-colnav`, sticky z-index 5): `.app-header` kini z-index 20
> (di bawah bottom-nav 40, modal 60, toast 80). Halaman Audit hanya berisi riwayat task Desain (`task_history`); riwayat kartu board tim (`card_history`) tampil di pop-up kartu saja.
> **9 Des 2026 sore, tata letak ringkas (mockup Page 7 nomor 7.C, gabungan 5.1 + 5.4; kartu angka dan baris filter tetap):**
> (1) **Menu utama pindah ke header hijau** (`AppHeader` prop `nav`, `.header-nav`/`.hnav-tab`; HP tetap menu bawah). Baris menu di bawah header dihapus; baris
> pilihan tim (`.subnav`) hanya untuk Analitik dan Admin, baris kosong disembunyikan (`.navrow:not(:has(.subnav))…`). (2) **Ganti tim lewat judul header**:
> "Divisi › Tim" di halaman kanban (board Desain, board tim, Semua tim = "Semua divisi › Semua tim") jadi tombol dengan daftar tim per divisi (`HeadingSwitcher` di `ui.js`,
> `heading.switcher` dihitung di `TeamLayout` dari kelompok Kanban); hanya satu tim = tanpa tombol. Baris "Kanban: Semua tim · Desain · …" dihapus. **Ikon (i) deskripsi board
> dihapus** (deskripsi tetap di Atur board). Nama akun, label Salin & buka form / Export CSV, tahun dan "WIB" di jam disembunyikan **di semua lebar** (perbaikan 9 Des 2026 sore:
> isi header dibatasi 1400px berapa pun lebar layarnya, jadi aturan "≤ 1480px" membuat header meluap di layar lebih lebar; logo `.brand` kini `flex: none` supaya tidak tertimpa judul); ≤ 1100px menu turun ke baris kedua header.
> (3) **Penunjuk kolom board tim** (`.bd-colnav`) diganti `ColumnPager`: board > 4 kolom = 4 kolom + kolom kelima mengintip ±60px (`.bd-board.wide` = (100% − 108px)/4 per kolom,
> tepi kanan memudar), tombol panah hijau di tepi kanan + "+N kolom" (‹ putih di kiri setelah digeser; sticky di tengah layar; desktop saja), penanda sticky di bawah
> "Kolom 1–4 dari 7" + ‹ › + titik per kolom (HP: di atas menu bawah). (4) **Kartu board tim ringkas** (`.bd-card`): progres satu baris (bar + "2/5" dengan persen di bawahnya),
> "Sekarang: <subtask>" satu baris tanpa kotak (PIC/tanggal subtask di tooltip), alasan Tertahan satu baris, Pindah ke… = ikon di kanan baris PIC (desktop; HP tetap tombol penuh).
> Info komentar baru, baris bantuan, dan label "Bantuan untuk …" tetap. Board Desain sendiri tidak berubah selain header.
> **9 Des 2026 sore, subtask per tahap + komentar ringkas:** (1) **Subtask hanya bisa ditandai selesai saat kartu berada di tahap subtask itu** (kartu di Tertahan =
> tahap tempat berhenti, asal pindahan terakhir ke Tertahan). Membuka lagi selalu boleh; subtask tanpa tahap tidak dibatasi. Ditegakkan di `subtasks_before` (pesan `tahap_belum`,
> hanya UPDATE belum → selesai supaya `salin_desain_ke_uji()` tetap bisa menyalin checklist selesai) + `card_active_stage(card)`; padanan JS `activeStageId()` / `canCheckSubtask()`
> di `boardModel.js` (pop-up kartu: centang pudar + tooltip, kepala kelompok "bisa dicentang setelah kartu pindah ke tahap ini"; Tugas saya; mode uji coba meniru trigger di `updateSubtask`).
> (2) **Komentar dan feedback** di pop-up kartu: 3 terbaru (ditambah semua yang belum dibaca), "Tampilkan N komentar sebelumnya" / "Tampilkan 3 terbaru saja".
> **9 Des 2026 sore, board Desain tetap seperti production (keputusan pemilik proyek):** tata letak 7.C hanya untuk board tim baru (Produk Baru, Content Creator, …).
> Di board Desain (`section === "kanban"`: `/tim`, `/tim/task/:id`) `AppHeader` memakai `classic` (`.app-header.classic`): judul "Infarm Task Manager" + peran, tanpa menu di header,
> tombol Salin & buka form / Export CSV berlabel, nama akun dan jam lengkap (label + tahun disembunyikan ≤ 1360px); menu utama (`.tabs`) dan "Kanban: Semua tim · Desain · …"
> (`.subnav`) di baris bawah header seperti sebelum 7.C. Lonceng notifikasi tetap. Isi board Desain tidak berubah.
> **9 Des 2026 sore, filter board Desain seperti production:** toggle "Tugas saya | Semua" dihapus (state `mine` dibuang); filter PIC kembali berupa tombol nama + jumlah task aktif
> (`.pill.pill-avatar`, klik lagi = semua PIC), lalu "Semua deadline". Board tim tetap memakai dropdown "Semua PIC".
> **9 Des 2026 sore, bantuan ke Tim Desain lewat form request desain:** "Minta bantuan" dengan tujuan Tim Desain membuka `/tim/board/:slug/kartu/:cardId/minta-desain`
> (`HelpRequestPage`, tab yang sama; tanpa tim tujuan lain tombolnya langsung ke form, dengan tim lain dialog memberi tombol "Isi form request desain"). Isinya `RequestForm`
> (dipisah dari `RequestPage.js`, sama dengan form publik) + keterangan "Bantuan untuk <tim> › <kartu>"; nama dan divisi board terisi. Kirim = lampiran diunggah ke `<id task>/`,
> lalu `minta_bantuan_desain(card, task jsonb)` (security definer, akses edit board; judul + deadline wajib; path lampiran harus di folder task itu) membuat task Request
> (brief diawali "[Bantuan untuk …]") + `card_help` + riwayat `bantuan_diminta`; kembali ke kartu. Status/hasil tetap lewat `status_bantuan()`. Mode uji coba: task lokal + status dari task itu.
> **10 Des 2026 (masukan pemilik proyek):** (1) **Pindah maju ditahan subtask**: kartu tidak bisa pindah ke tahap sesudahnya selama subtask di tahap aktif (dan tahap yang dilewati)
> belum selesai; ke Tertahan, mundur, dan tutup kartu tetap boleh. SQL `cards_before` (`subtask_belum_selesai`, memakai `card_active_stage`) = JS `moveBlockers()`; `MoveDialog` menampilkan
> subtask itu dengan tombol Selesai (hanya tahap aktif) dan Hapus; geser kartu/tombol utama membuka dialog itu bila ada yang menahan. (2) **Header tetap** (selain board Desain yang `classic`):
> judul halaman di slot lebar tetap `.brand-slot` (board: "Divisi › Tim" + ganti tim; halaman lain: "Analitik › Desain", "Admin › Divisi & tim", "Tugas saya"), tinggi 64px, lalu menu, cari,
> jam, lonceng, akun di posisi sama. Kotak cari di semua halaman (`HeaderSearch`): board = menyaring; halaman lain = daftar hasil kartu + task Desain yang terlihat (maks 8, Enter = pertama).
> (3) **PIC subtask wajib**: SQL `subtasks_before` (`pic_wajib`: INSERT tanpa PIC, atau mengosongkan PIC yang ada); template butuh PIC kartu. Salinan `salin_desain_ke_uji()` memasang
> `set_config('infarm.sistem','1',true)` sehingga kedua aturan tidak berlaku untuk salinan sistem. (4) **Kartu angka board tim = saringan** (`stat`: belum/berjalan/tertahan/terlambat/selesai;
> semua kolom tetap tampil, kartu hasil tetap di tahapnya, kolom lain kosong; Reset filter).
> **10 Des 2026, gaya Desain di board uji coba** (poin 3, hanya `desain-uji`; board Desain asli tidak berubah): `isDesainLook(board)` (slug `desain-uji` atau `features.tampilan = 'desain'`)
> di `boardModel.js`. Kartu angka memakai nama kolom (Request/On Progress/Delay) + Terlambat (kartu lewat target) + Selesai 30 hari (`recentlyDone`); filter = tombol PIC "Arum (3)" (PIC kartu
> atau pengerja subtask) + Semua deadline; warna titik kolom dan catatan kepala kolom seperti board Desain (`DESAIN_DOT`, `DESAIN_NOTE`); kolom Finish 30 hari terakhir (kecuali saat mencari);
> kartu: "Terlambat N hari", peminta di bawah judul, "Ditunda:", tombol Tentukan PIC (nama desainer, kartu tetap di Request) / Mulai kerjakan (aktif untuk PIC atau SPV/Admin, hanya di UI) /
> Ganti PIC ke …. Selain itu tetap UI board baru (kartu ringkas, subtask per tahap, komentar, Timeline, Kalender).
> **10 Des 2026 pagi:** (1) Timeline: titik deadline/target di **tengah** kolom tanggalnya (`pack()` → `cx`; dulu di tepi kiri sehingga tampak sehari lebih awal), berlaku juga di Timeline board Desain.
> (2) Kartu board tim: tanggal target tanpa kata "target" (seperti board Desain). (3) Desain uji coba: tombol tambah kartu diganti **Salin & buka form** (link form request, `copyRequestLink` dari outlet)
> + **Export CSV** kartu sesuai filter (`cardsToCsv`/`downloadText` di `csv.js`), karena tugas Desain datang dari request divisi lain.
> **10 Des 2026, Desain (uji coba) = data asli** (keputusan pemilik proyek, pilihan 1; menggantikan board salinan `desain-uji` dan gaya `isDesainLook`): halaman **`/tim/desain-uji`**
> (+ `/task/:id`; menu Kanban › "Desain (uji coba)", `PAGES.desainUji`) = `team/BoardPage.js` dengan `variant="uji"`: data, aturan, `MoveDialog`, dan `TaskDetail` sama dengan board Desain
> (lampiran + pratinjau, link referensi, waktu kerja, arsip Drive, riwayat, banner request baru, cari ke arsip lama). Bedanya hanya tampilan: header seperti halaman lain (tanpa tombol di header),
> kartu angka = saringan (`stat`), `TaskCard compact` (`.bd-card`, progres satu baris, "Ditunda:" satu baris, ikon Pindah ke…), Salin & buka form + Export CSV di baris filter (`copyRequestLink`,
> `exportCsv` dari outlet). Pekerjaan di kedua tampilan saling terlihat (di dev). Board salinan `desain-uji` disembunyikan di `useBoards()` dan `/tim/board/desain-uji` dialihkan;
> `salin_desain_ke_uji()` dan bagian salin di Atur board tidak dipakai lagi (fungsi SQL dibiarkan).
> **10 Des 2026, hasil audit production vs develop (keputusan pemilik proyek):** (1) filter **"Tugas saya | Semua"** di board Desain dikembalikan untuk anggota Tim Desain (`inTeam(member, "desain")`, seperti
> production; juga di Desain (uji coba)). (2) **Halaman pertama**: Anggota langsung ke board timnya, SPV/Direksi/Admin ke Dashboard (`homePath`). (3) SPV hanya melihat data divisinya (sudah
> ditegakkan RLS); saat pindah ke production, akun SPV yang sekarang `admin` diubah ke `spv` + SPV divisinya. (4) Form request publik: mockup dulu (dropdown/kalender baru vs bawaan browser).
> (5) Tampilan baru Desain dilihat lewat Desain (uji coba).
> **10 Des 2026 siang (mockup Page 8):** form request publik memakai **kontrol baru** (`Select`/`DateInput`, pilihan A; tidak ada perubahan kode). Desain (uji coba): filter PIC
> berupa dropdown "Semua PIC" dengan jumlah task aktif per desainer (board Desain asli tetap tombol nama); filter bawaan saat membuka board = Semua.
> **10 Des 2026 siang, tampilan sama untuk semua peran (keputusan pemilik proyek):** yang dibedakan per peran hanya **data** yang terlihat (RLS) dan tombol yang mengubah data,
> bukan tata letak. Board Desain dan Desain (uji coba): toggle "Tugas saya | Semua" (bawaan Semua), Export CSV, dan banner request baru tampil untuk semua peran yang bisa melihat Desain
> (termasuk Admin dan Direksi; dulu hanya anggota Tim Desain / bukan Direksi). Aksi pindah/mulai/edit tetap mengikuti hak (`readOnly` untuk Direksi).
> **10 Des 2026 siang, Analitik dilebur ke Dashboard (mockup Page 7 nomor 7.A, keputusan pemilik proyek; menggantikan menu Analitik):** menu utama = Tugas saya · Dashboard · Kanban · Admin.
> **Dashboard untuk semua peran** (`canSeeDashboard` = semua; isinya hanya tim yang terlihat: Direksi/Admin semua, SPV divisinya, Anggota timnya; halaman pertama tetap `homePath`).
> `/tim/dashboard` = tabel "Semua tim" (Divisi › Tim, aktif, tertahan/delay, terlambat, selesai bulan ini; link Board + Ringkasan tim) + "Perlu perhatian" dari semua tim
> (tertahan/delay, terlambat, board tim > 21 hari di satu kolom); kartu angka dan bagian khusus Prodev/Desain dihapus. Klik tim = **ringkasan tim** `/tim/dashboard/:slug` (`TeamSummaryPage`,
> slug `desain` atau slug board) dengan tab **Sekarang** (angka saat ini, Perlu perhatian tim itu, belum selesai per kolom, selesai/launching terbaru, pekerjaan per orang) dan
> **Kinerja** `/tim/dashboard/:slug/kinerja` (isi Analitik lama: `AnalyticsPage` untuk Desain, `TeamAnalyticsPage` untuk board tim; periode di query, tab di path; "Tertahan sekarang" pindah ke tab Sekarang).
> Perhitungan bersama di `src/lib/teamOverview.js` (`visibleTeams`, `teamNumbers`, `teamAttention`, `teamNow`). Link lama `/tim/analitik`, `/tim/analitik-tim/:slug`, `/tim/analitik-prodev`
> dialihkan ke tab Kinerja (query periode ikut). Header: "Dashboard › <tim>".
> **10 Des 2026 siang, Export CSV semua tim (keputusan pemilik proyek):** (1) **Kinerja Desain** (`/tim/dashboard/desain/kinerja`) kembali punya Export CSV (setelah PR #55 tombol header tidak tampil
> di tab Kinerja karena `DESIGN_PAGES` tidak memuat `dashboard`): tombol di samping Cetak / simpan PDF, isi = task yang masuk atau selesai di periode, **17 kolom seperti production** (`tasksToCsv`, tidak diubah).
> (2) **Satu format gabungan untuk semua tim** (`UNIFIED_HEADER`, 19 kolom: Divisi tim, Tim, Judul, Kategori, Kolom, Kelompok status, PIC, Peminta, Divisi peminta, Deadline/target, Dibuat, Selesai/ditutup,
> menit belum mulai/berjalan/tertahan, Total menit, Subtask/checklist, Alasan tertahan/ditutup, Link hasil; `taskRow`, `cardRow`, `unifiedCsv` di `csv.js`). Menit per kelompok status, jam kerja
> (`cardGroupMinutes` = `columnSegments` + `workMinutesBetween`; kolom kelompok selesai tidak dihitung, kartu ditutup berhenti di `closedAt`); task Desain: Request = belum mulai, On Progress = berjalan, Delay = tertahan.
> Dipakai di: board tim (tombol Export CSV untuk semua yang bisa melihat board, kartu sesuai filter + kartu ditutup saat mencari/arsip), Kinerja tim lain (kartu dibuat/selesai/ditutup di periode),
> dan Dashboard ("Export CSV semua tim": task Desain yang dimuat + semua kartu board yang terlihat). `cardsToCsv(board, cards, team)` kini format gabungan (dulu 12 kolom). Ekspor per subtask: nanti dulu.
> **10 Des 2026 sore, Dashboard satu layar + kinerja pegawai (mockup Page 9 nomor 9.5 dan 9.3, keputusan pemilik proyek; menggantikan tabel Semua tim 7.A):**
> `/tim/dashboard` = periode Minggu ini/Bulan ini (`?periode=minggu`) + Export CSV semua tim → angka utama (aktif, selesai + `Spark` 8 minggu, tepat waktu hanya yang ber-deadline/target,
> terlambat, tertahan/delay) → **Kondisi tim** (kartu per tim, `StackBar` status + selesai di periode, `teamFlow()` di `teamOverview.js`) → **Kinerja pegawai** (hanya `canSeePeople`: SPV divisinya,
> Direksi, Admin; `src/lib/people.js`: `visiblePeople`, `personStats`, `withTeamContext`; tampilan `PeopleViews.js`): **Kartu** (9.5A) bila ≤ `PETA_FROM` (6) orang, **Peta** (9.5B, tabel per divisi,
> kotak selesai per minggu) bila lebih; tombol Kartu | Peta diingat per akun (`infarm_dash_view_<email>`); HP (≤ 720px) selalu Kartu → Perlu perhatian 5 teratas. Pekerjaan orang = task Desain (PIC) +
> kartu (PIC) + subtask (PIC); pegangan sekarang = yang belum selesai; dikerjakan bersamaan = task On Progress/Delay + kartu berjalan/tertahan; rata-rata bersamaan per hari kerja dari sesi kerja /
> riwayat kolom. Label: Kelebihan beban (bersamaan ≥ `OVERLOAD` 5 **dan** ≥ 1,5 × median rekan setim), Perlu perhatian (terlambat ≥ `LATE_ALERT` 3), Normal, Belum ada data.
> **Profil orang** `/tim/dashboard/orang/:nama` (`PersonPage`, 10.A: dibuka dari kartu/baris Dashboard dan nama di tab Kinerja dan Sekarang, `.person-link`; hanya `canSeePeople`, SPV hanya orang
> di divisinya): angka periode, kinerja per tim (median On Progress untuk Desain, median hari kerja per kartu untuk board), selesai per minggu bertumpuk per tim, perlu perhatian. Header "Dashboard › <nama>".
> Subtask kini membawa `createdAt` (`normalizeCard`). Ukuran kinerja Tahap 1 di tab Kinerja (9.1) belum diubah.
> **11 Des 2026, tugas pribadi + board kepemimpinan (pilihan C, mockup Page 10):** jenis board baru **`pribadi`** (`boards.kind`, kolom `owner_email`, `division_id` boleh kosong hanya
> untuk pribadi, satu per akun `boards_pribadi_satu`). Dibuat otomatis lewat **`papan_pribadi()`** (security definer; kolom Belum mulai → Dikerjakan → Tertahan (alasan wajib) → Selesai; pemilik
> jadi anggota) dari tombol **+ Tugas pribadi** di Tugas saya (`ensurePrivateBoard()` di `boardStore.js`, dialog `CardFormDialog` dengan PIC = akun itu) + tombol **Papan pribadi**
> (`/tim/board/pribadi-…`, header "Tugas saya › Tugas pribadi"). Akses **`private_access()`** (dipanggil `board_access()` paling awal; padanan JS `boardAccess()` + `privateVisible()` di
> `boardModel.js`): pemilik dan Admin = edit; Direksi = lihat milik Anggota/SPV; SPV = lihat milik Anggota yang menjadi anggota tim di divisinya; milik Direksi/Admin hanya pemilik + Admin.
> Policy `"Anggota melihat boards"` kini menyembunyikan board pribadi yang tidak boleh dilihat. Board pribadi **bukan tim**: `useBoards()` memisahkannya (`boards`/`cards` tanpa pribadi;
> `privateBoards`, `privateCards`, `allBoards`, `allCards`), `withAccess()` tidak menghitungnya sebagai tim; tidak muncul di menu Kanban, Kondisi tim, Atur board, notifikasi. **Tugas saya untuk
> semua peran** (`canSeeMyTasks`, termasuk Direksi). Kinerja pegawai: `visiblePeople(…, { privateBoards, divisions })` menambahkan board pribadi sebagai "tim" Tugas pribadi pemiliknya
> (Anggota dan SPV; Direksi/Admin tidak diukur), jadi SPV terukur walau tidak menjadi anggota tim. **Board kepemimpinan** tanpa kode baru: Admin membuat divisi Manajemen + tim SPV,
> anggotanya semua SPV dan Direksi (Direksi anggota board = edit, sudah diuji di Postgres lokal).
> **11 Des 2026 sore, kategori per board (mockup Page 11, keputusan pemilik proyek; menggantikan toggle `features.kategori` di versi awal PR #59):** kategori kartu = **daftar per board**,
> disimpan di `board_templates` (nama + subtask per tahap, `items` boleh kosong; kolom baru **`position`** = urutan; index unik `board_templates_nama_unik` (board, lower(nama))). Tahap = kolom board,
> sama untuk semua kategori; kategori hanya menentukan subtask bawaan di tiap tahap. Diatur **Admin dan SPV divisinya** di Atur board › Kategori kartu (`CategoriesEditor.js`: tambah, ganti nama,
> naik/turun, hapus, subtask per tahap selain Tertahan, switch **Kategori wajib diisi** = `features.kategori_wajib`). Kategori **board pribadi** diatur pemiliknya (tombol Kategori di papan pribadi,
> atau "+ Kategori baru…" di dialog tugas pribadi; policy "Pemilik mengatur kategori pribadi"; kategori pribadi hanya terbaca oleh yang boleh melihat papan itu). Dialog kartu: Kategori = dropdown
> dari daftar (tidak tampil bila board belum punya kategori; label "(opsional)" hilang bila wajib) + centang "Pakai subtask bawaan" bila kategori punya subtask. SQL (`cards_before`, hanya saat
> kategori diisi/diubah, kecuali `infarm.sistem`): `kategori_tidak_ada` (huruf besar/kecil disamakan ke nama di daftar) dan `kategori_wajib` (kecuali kartu bantuan `help_for_card`);
> `board_templates_after_update` = ganti nama ikut mengubah kartu (termasuk arsip; `kartu_terhapus` kini mengecualikan `infarm.sistem`); `board_templates_before_delete` = `kategori_dipakai`.
> Padanan JS: `usesCategory()` (= board punya kategori), `categoryRequired()`, `resolveCategory()` di `boardModel.js`; `saveCategory`, `deleteCategory`, `moveCategory` di `boardStore.js` (dulu
> `saveTemplate`/`deleteTemplate`). Migrasi `schema.sql`: kategori yang sudah diketik di kartu masuk ke daftar board-nya, tulisan kartu disamakan, urutan abjad, Prodev `kategori_wajib = true`
> (mode uji coba: `migrateLocalCategories`, `raw.kat1`). Filter Kategori board = daftar board (aria-label "Filter kategori"); Tugas saya: "Tugas pribadi · <kategori>". `buat_board()` menyalin urutan kategori.
> **11 Des 2026 sore, kosongkan database dev:** `supabase/reset-dev.sql` (konfirmasi teks `KOSONGKAN DEV`; menolak bila tidak ada Admin aktif) mengosongkan semua tabel aplikasi lewat
> `TRUNCATE … CASCADE` (riwayat tidak mencatat apa pun) dan menghapus akun selain Admin; lalu `schema.sql` dijalankan ulang untuk data bawaan, dan bucket `references` dikosongkan lewat Storage.
> Hanya untuk Supabase dev; langkahnya di `docs/PANDUAN-DEV.md`.
> **12 Des 2026, tata letak tetap (mockup Page 12, keputusan pemilik proyek):** tombol tidak boleh berpindah saat fitur di halaman diklik. (1) **Tugas saya**: kanan atas selalu
> **Papan pribadi** (selalu tampil; belum ada papan = dibuat dulu lewat `ensurePrivateBoard()` lalu dibuka) + **+ Tugas pribadi**; baris alat tetap (`.tl-toolbar`, tinggi minimum 40px) dengan
> kiri Daftar | Kalender + dropdown tim "Semua timku (n)" (menggantikan baris "Tim:"), kanan kontrol tampilan (Daftar: saring + Kelompokkan; Kalender: bilah periode); angka Terlambat lebar tetap (`.mt-count`).
> (2) **Bilah periode bersama** `PeriodBar` di `Schedule.js` untuk Timeline dan Kalender: selalu di kanan, urutan Skala → Hari ini → ‹ periode › (label lebar tetap 200px); `CalendarView` kini
> punya prop `toolbar` (kiri) seperti `Timeline`. (3) **Semua tim**: "Hanya yang perlu perhatian" pindah ke baris kedua kiri (hanya di Ringkas), baris judul sama di Ringkas/Timeline/Kalender.
> **12 Des 2026, tugas pribadi digabung ke kanban tim (mockup Page 13, keputusan pemilik proyek; menggantikan papan pribadi 11 Des 2026):** kartu pribadi = **`cards.private_owner`**
> (email pemilik). Tempat: board tim tempat pemilik menjadi **anggota** (`privatePlaces()`), atau **Tanpa board** (tetap disimpan di board `pribadi` miliknya, tidak lagi tampil sebagai kanban:
> `/tim/board/pribadi-…` dialihkan ke `/tim/tugas`, pop-up di **`/tim/tugas/kartu/:id`**). Tombol Papan pribadi dan Kategori papan pribadi dihapus; dialog `CardFormDialog` dengan prop `places`
> menampilkan **Tempat** + **Tahap awal** (Ubah › Tempat = `movePrivateCard()` / RPC **`pindah_tempat_pribadi()`**: kolom pertama kelompok yang sama, subtask ke kolom bernama sama, kategori yang tidak ada
> dikosongkan, rencana tahap dikosongkan, riwayat `pindah_tempat`). Akses **`private_card_access()`** (padanan `privateCardAccess()`/`cardAccess()` di `boardModel.js`): pemilik dan Admin = edit,
> Direksi = view (milik Anggota/SPV), selain itu tidak ada, di board mana pun; policy kartu memakai `case when private_owner …`, `card_access()` ikut sehingga subtask/komentar/riwayat tersembunyi.
> **SPV tidak lagi melihat tugas pribadi Anggota** (`private_access()` tanpa cabang SPV). Aturan `cards_before`: `pribadi_pemilik` (hanya untuk diri sendiri), `pribadi_tetap` (status pribadi tidak bisa
> diubah), `pribadi_tamu`, PIC dipaksa pemilik, kategori tidak wajib, `board_tetap` dikecualikan untuk `infarm.sistem`; `subtasks_before`: `pribadi_pic`; `minta_bantuan(_desain)`: `pribadi_bantuan`.
> Migrasi: kartu di board `pribadi` diberi `private_owner` = pemilik board. `useBoards().cards` tanpa kartu pribadi (Kondisi tim, Kinerja tim, notifikasi, cari header); `allCards` dan `privateCards` memuatnya.
> Kartu di board: label Pribadi + garis putus-putus soil (`.bd-card.is-private`).
> **12 Des 2026 siang, tugas pribadi di profil orang (mockup Page 14, pilihan nomor 1):** Direksi dan Admin melihat tugas pribadi orang lain di **Dashboard › profil orang**
> (`PersonPage`, komponen `PrivateTasks`): tabel Judul · Tempat · Kategori · Tahap · Subtask · Deadline, saringan Belum selesai / Selesai 30 hari, 10 baris + "Tampilkan semua". Klik judul: di board tim =
> buka di board-nya; Tanpa board = pop-up `CardDetail` di halaman profil (Direksi lihat saja lewat `cardAccess()`, Admin bisa mengubah tanpa pilihan Tempat). SPV tidak melihat bagian ini (dan RLS tidak
> mengirim datanya). Tugas saya: label tim tidak ditampilkan lagi untuk tugas Tanpa board (cukup label Pribadi).
> **12 Des 2026 sore (masukan pemilik proyek + hasil uji end-to-end):** (1) **Timeline**: garis bayang putus-putus antar tanggal (`.tl-daysep`; Kuartal tiap Senin) dan batang
> berbentuk blok persegi dari tanggal mulai sampai akhir (radius 2px, termasuk ringkasan dan rencana tahap). (2) **Tugas saya › Daftar**: judul kolom Tugas · Tim · Tahap sekarang · Deadline di tiap
> kelompok (`.bd-mt-colhead`, baris = grid), label tim selalu tampil. (3) **Pop-up kartu dari Tugas saya tetap di Tugas saya** (`/tim/tugas/kartu/:id` untuk semua kartu, catatan uji F3; tautan
> "Buka di board …" = prop `boardHref` di `CardDetail`; Ubah kartu tim memakai `CardFormDialog` biasa). (4) **Kartu Kinerja pegawai**: empat kotak berjudul (Sedang dipegang, Terlambat, Dikerjakan
> bersamaan, Selesai di periode) dengan angka besar + keterangan satu baris (`.pg-fact`). (5) `tambah_anggota_tim()` menolak email yang sudah anggota semua tim yang dipilih (`sudah_anggota`, catatan uji B2).
> **12 Des 2026 sore (lanjutan, keputusan pemilik proyek):** (1) Menu utama **"Kanban" → "Board"** (label `GROUPS` di `TeamLayout.js`; kunci tetap `kanban`). (2) **SPV melihat tugas pribadi
> Anggota di divisinya** (lihat saja; membatalkan aturan siang): `spv_sees_owner()` dipakai `private_access()` dan `private_card_access()`, padanan JS `spvSeesOwner()`; profil orang menampilkan bagian
> Tugas pribadi juga untuk SPV. (3) **Akun nonaktif ditandai** (catatan uji G5): `setInactiveNames()` di `TeamLayout`, `InactiveTag` + `nameLabel()` di `ui.js` (label "nonaktif" di kartu board, List,
> detail kartu/task, subtask, pilihan PIC). (4) **Tanda selesai di Kalender/Timeline (mockup Page 15 nomor 1):** hijau muda #dcfce7 + teks #166534 + ikon centang (`Done` di `Schedule.js`, kelas `.done`), tanpa coret/pudar; label baris subtask selesai di Timeline ikut hijau + centang. Warna itu **khusus yang selesai**: warna tim/PIC/kelompok yang kehijauan diganti `scheduleColor()` (palet `NOT_GREEN`) di Timeline dan Kalender; keterangan "Selesai" ditambah di legenda.
> **12 Des 2026 sore, skala 60+ pegawai (mockup Page 16 nomor 16.1–16.9, keputusan pemilik proyek):** (1) **Banner request baru dihapus**; request desain masuk ke **lonceng**
> (`buildNotifications({ requests, isNewTask })`, kind `request`, tab "Request desain"; hanya `canEditDesign`: anggota Tim Desain, SPV Marketing, Admin; belum dibaca = `isNew` (task_reads), klik = `/tim/task/:id`;
> badge "Baru" di kartu tetap). Lonceng: komentar/penugasan PIC di kartu yang sama digabung (`groupByCard`), 30 hari, 20 baris + "Muat lebih banyak". (2) **Identitas orang** (`src/lib/identity.js`):
> foto akun Google (`team_members.avatar_url`, hanya alamat teks, diisi `perbarui_foto(url)` security definer saat masuk, hanya `*.googleusercontent.com`; tidak memakai Storage), selain itu
> inisial dua huruf (`initialsOf`: "Prodev 1" = P1, "Arum" = AR, bentrok di satu tim = huruf lain), warna otomatis dari `PEOPLE_PALETTE` (10 warna tanpa hijau Infarm/merah) yang **dijamin berbeda di dalam
> satu tim** (`computeIdentity`, registri `setIdentity`/`identityOf`/`personColor` diisi `TeamLayout`; `members`/`allMembers` di outlet membawa warna ini). `team_members.color` dan pemilih warna di Anggota
> tidak dipakai lagi. Grafik kecil per orang di Kinerja pegawai memakai satu warna. (3) **`Select` punya kotak cari** bila pilihan > 10 (`searchable` untuk memaksa). (4) **Board tim**: 10 kartu per kolom
> (`COL_PAGE`, `Pager` per kolom), kolom selesai hanya 30 hari terakhir (tautan "Tampilkan N kartu yang selesai lebih dari 30 hari"; mencari/kartu angka Selesai tetap semua), filter PIC urut kartu aktif terbanyak.
> Board Desain: tombol nama PIC jadi dropdown bila desainer > 6. (5) **Tugas saya**: 10 baris per kelompok + "Tampilkan N lainnya", "Cari di tugasku", kelompok selain Terlambat/Hari ini dilipat bila
> tugas > 30 (diingat per akun `infarm_mt_fold_<email>`). (6) **Dashboard**: Kondisi tim per divisi (divisi dengan tim terlambat/tertahan terbuka, lainnya dilipat; ≤ 2 divisi semua terbuka); Kinerja pegawai
> disaring Cari nama, Divisi, Tim, tombol status (diingat `infarm_dash_people_<email>`), 15 orang per halaman (Kartu dan Peta), HP: tombol Saring; Perlu perhatian "Tampilkan semua" 15 per halaman.
> (7) **Semua tim**: "Hanya yang perlu perhatian" aktif bawaan bila tim > 6 (sisanya "N tim lain tanpa masalah · Tampilkan semua tim"), saring divisi, Cari tim; Timeline: saring tim + Cari orang.
> (8) **Admin**: Anggota (cari, saring peran/divisi/status, chip per peran + Belum masuk tim, 20 per halaman), Divisi & tim (20 orang per halaman), Atur board › Anggota (10 + Tampilkan N lainnya, tambah lewat
> daftar dengan cari nama/email). Belum: grafik pembanding banyak pegawai (usulan 16.10, menunggu mockup).
> **14 Des 2026, Dashboard bertingkat + grafik baru (mockup Page 17 dan Page 18, keputusan pemilik proyek; menggantikan Dashboard satu layar 9.5 dan grafik 16.10):** **semua divisi › divisi › tim › orang**.
> `/tim/dashboard` (`DashboardPage`) = angka utama (`DashKpis`: Selesai + `FlowChart` masuk vs selesai 8 minggu, Tepat waktu + `Meter`, Terlambat, Aktif/tertahan), kartu per divisi (`AreaCard`: angka, aliran,
> `flowVerdict` "Antrean bertambah/stabil/berkurang", meter), **Posisi divisi** (`Bubble`: tepat waktu × rata-rata hari kerja per pekerjaan, besar = aktif, merah = ada terlambat), Perlu perhatian (`AttentionList bars`).
> Akun yang hanya melihat satu divisi dialihkan ke divisinya; Anggota dengan satu tim ke ringkasan timnya. **`/tim/dashboard/divisi/:div`** (`DivisionPage`) = angka divisi, kartu per tim, **Aliran kerja 8 minggu**
> (`CumulativeFlow`, `cumulativeFlow()`: jumlah per kelompok status di akhir tiap minggu dari sesi kerja/`columnSegments`), **Tim periode ini vs sebelumnya** (`Dumbbell` selesai + tepat waktu), **Ritme harian**
> (`Heatmap`, `dailyDone()` 4 minggu), **Pegawai divisi ini** (`PeopleSection`, isi Kinerja pegawai lama, hanya `canSeePeople`), Perlu perhatian divisi. Ringkasan tim (`TeamSummaryPage`): jejak `DashTop`
> (Dashboard › Divisi › Tim; tingkat yang dilewati tidak ditulis); tab Kinerja tim board: "Kinerja tiap PIC" 6 kartu + tombol, lalu **Perbandingan antar orang** (`PeopleCompare`, hanya `canSeePeople`, periode = pilihan tab
> Kinerja termasuk Pilih tanggal): `Lollipop` selesai, `Dumbbell` tepat waktu, `Beeswarm` median hari kerja per kartu (merah > 1,5 × median), `Heatmap` per orang; 8 orang + tombol. Kinerja Desain tidak berubah.
> Data di `src/lib/dashData.js` (`teamItems`, `teamPerf`, `cumulativeFlow`, `dailyDone`, `peopleInTeam`); grafik SVG sendiri di `src/pages/team/DashCharts.js` (tooltip hover/fokus); `rollup`, `useDashPeriod`,
> `exportTeams`, `DashTop` di `DashboardPage.js`. Header "Dashboard › <divisi>" untuk halaman divisi.
> **14 Des 2026, Dashboard Pilih tanggal (masukan pemilik proyek):** semua tingkat Dashboard (semua divisi, divisi, profil orang) punya **Minggu ini · Bulan ini · Pilih tanggal**
> (`PeriodControl` + `useDashPeriod(loadedTasks)` di `DashboardPage.js`, panel `RangePanel` yang sama dengan Analitik; URL `?dari=&sampai=`, ikut terbawa ke divisi, tim, dan profil orang lewat
> `personPath(nama, search)`). Pembanding = rentang sama panjang tepat sebelumnya; aliran 8 minggu berakhir di akhir rentang (`lastWeeks(anchor)`, `personStats` menerima `weeks`); untuk rentang pilihan
> task Desain di rentang itu diambil juga dari database (`listTasksBetween`, seperti Analitik). Angka "sekarang" (terlambat, aktif, tertahan, Perlu perhatian) tetap keadaan hari ini.
> HP: baris Perlu perhatian menaruh hari + tim di baris sendiri (sebelumnya judul terjepit).
> **14 Des 2026, salin data production ke dev + cek backend:** `supabase/tools/ekspor-production.sql` (production, hanya membaca: satu baris `ringkasan` + `data` JSON berisi team_members, tasks,
> task_checklist, work_sessions, task_history, task_reads), `supabase/tools/impor-production.sql` (dev saja: menolak bila tabel `boards` tidak ada; trigger task/checklist dimatikan selama impor;
> designer → anggota + board Desain, admin tetap admin, anggota dev yang sudah ada tidak diubah; task ID sama diganti; sesi/riwayat diberi ID baru; lampiran tetap menunjuk Storage production),
> `supabase/tools/ringkasan-task.sql` (pembanding di kedua database). Langkah + hasil pemeriksaan backend `main` vs `develop` (Edge Function, Apps Script, `work_minutes`, trigger task, form anon: identik;
> Cron/secrets hanya di dashboard): `docs/PANDUAN-SALIN-PRODUCTION.md`.
> **14 Des 2026, foto per akun (masukan pemilik proyek):** identitas orang kini juga disimpan per email (`email:<alamat>` di `computeIdentity`, `identityOf(name, email)`,
> `Avatar` prop `email`). Sebelumnya hanya per nama, padahal nama tidak unik: beberapa akun bernama sama (mis. "Admin") tampil dengan foto akun yang terakhir dimuat. Daftar orang (Anggota, Divisi & tim,
> Atur board, menu akun, Kinerja pegawai, profil) memakai email; tempat yang hanya punya nama (PIC) memakai inisial bila nama itu dipakai beberapa akun. Halaman Anggota memberi peringatan nama ganda
> dan menolak menambah akun dengan nama yang sudah dipakai.
> **14 Des 2026, jadwal yang sudah selesai (masukan pemilik proyek):** di Kalender dan Timeline (semua tim, bukan hanya Desain) item yang sudah selesai berakhir di **tanggal selesainya**,
> bukan di deadline (`doneSpan()` di `src/lib/schedule.js`): task Desain = `finishedAt`, subtask = `doneAt`, target kartu yang selesai = `columnSince` (titik di tanggal selesai). Selesai lebih awal = bar lebih pendek,
> selesai terlambat = bar sampai tanggal selesai; keterangan "selesai 20 Des (deadline 31 Des)". Task Desain selesai tanpa deadline kini tampil di tanggal selesainya.
> **14 Des 2026, Audit semua tim + riwayat pengaturan (mockup Page 19, keputusan pemilik proyek; menggantikan Audit khusus task Desain):** `/tim/audit` untuk **Admin, Direksi (lihat saja),
> dan SPV (divisinya)** (`canAudit`; menu "Audit" untuk Direksi, di "Admin divisi" untuk SPV). Tab **Pekerjaan** = RPC **`audit_pekerjaan()`** (security invoker: RLS `task_history`/`card_history` berlaku;
> task Desain + kartu semua board termasuk tugas pribadi yang boleh dilihat; saringan divisi, tim, aksi, cari, periode `useDashPeriod`/`PeriodControl`; per halaman 30 dari server, tidak lagi 500 terbaru;
> penanda **Perlu dicek** dihitung di SQL: deadline/target dimundurkan setelah lewat, dihapus oleh bukan PIC, dibuka lagi ≥ 3 kali dalam 30 hari, di luar jam kerja WIB; padanan JS `localFlag()` di `lib/audit.js`).
> Tab **Pengaturan** = tabel baru **`settings_history`** (ditulis trigger `team_members_audit`, `divisions_audit`, `boards_audit`, `board_columns_audit`, `board_members_audit`, `board_templates_audit`
> lewat `settings_log()`; board pribadi tidak dicatat; kolom/kategori bawaan saat board dibuat tidak dicatat satu per satu; urutan kolom/kategori tidak dicatat; RLS: Admin/Direksi semua, SPV bila
> `division_ids` berisi divisinya; tidak ada izin tulis) dibaca lewat **`audit_pengaturan()`**; **perubahan penting** (`important`: peran ke Admin/SPV/Direksi, akun Admin baru/dinonaktifkan/dihapus, SPV divisi)
> masuk **lonceng semua Admin** (kind `pengaturan`, tab "Pengaturan", dibaca = `infarm_settings_seen_<email>`; klik = `/tim/audit?tab=pengaturan&penting=1`). Tab **Task dan kartu terhapus**: task Desain
> (`restoreTask`, `is_design_lead`) + kartu (`listDeletedCards`, `restoreCard`; akses edit board). Data: `src/data/auditStore.js`; teks: `src/lib/audit.js`; mode uji coba: `settingsLog.js` (akun, divisi, anggota board).
> **14 Des 2026, ganti nama akun (permintaan pemilik proyek):** ikon pensil di samping nama di halaman Anggota membuka dialog Ganti nama (`renameMember` di `members.js`, RPC
> **`ubah_nama_anggota(email, nama)`**: Admin semua akun, SPV hanya Anggota di timnya; nama wajib, ≤ 80 huruf, unik tanpa membedakan huruf besar/kecil (`nama_dipakai`)). PIC task Desain, pengerja checklist,
> PIC kartu, PIC subtask, dan PIC produk Prodev yang memakai nama lama ikut diganti (lewat `infarm.sistem`, tercatat di riwayat task/kartu); riwayat, komentar, dan penulis update tidak diubah. Bila nama lama
> dipakai beberapa akun, hanya nama akunnya yang diganti. `task_terhapus` kini mengecualikan `infarm.sistem` (task terarsip ikut diganti). `tambah_anggota_tim()` menolak nama yang sudah dipakai.
> Mode uji coba: `renameLocalPic` (localStore) + `renameLocalBoardPic` (boardStore).
> **14 Des 2026, Atur board › Anggota board:** baris tambah orang tidak lagi keluar dari kartu (tombol Tambah meluap di kolom samping): pilihan orang selebar kartu, Akses + Tambah di baris kedua (`.ab-add-who`, `.ab-add-row`).
> **14 Des 2026, teks UI dirapikan (audit bahasa, keputusan pemilik proyek):** (1) nama peran lama di teks diganti: "SPV Tim Desain" → **SPV Marketing**, "BOD" → **Direksi**, "anggota berperan desainer" → "anggota di Tim Desain". (2) Istilah seragam: **Saring/saringan** (dulu campur Filter/Saring; aria-label kini "Saring PIC", "Saring deadline", "Saring kategori"; "Reset filter" → **Hapus saringan**), ikon **Ubah** di task Desain (dulu Edit), "feedback" → **masukan**, "Upload" → **Unggah**. Export CSV tetap. (3) Kata baku: memindah/dipindah → **memindahkan/dipindahkan**, ditambah → **ditambahkan** (label Audit, riwayat, notifikasi). (4) Pesan database belum sesuai kode tidak lagi menyebut schema.sql ke pengguna: `dbOutdated()` di `src/lib/errors.js` menampilkan "Fitur ini belum siap. Hubungi Admin." dan mencatat detailnya di konsol. (5) Frasa kaku: Pegangan sekarang/Sedang dipegang → **Sedang dikerjakan**, Aliran kerja 8 minggu → **Masuk dan selesai, 8 minggu terakhir**, Angka utama → **Ringkasan**, Posisi divisi → **Kondisi divisi**, label Audit "Selesai (task)" dst. → "Task selesai", "Kartu ditutup", "lebih dari 1,5 kali median" → "jauh lebih lama dari biasanya di tim ini". (6) Keterangan panjang di Atur board (alasan wajib, fitur khusus Desain, Uji coba tampilan baru) dan waktu di tiap kolom dipersingkat; penjelasan lengkapnya di Panduan penggunaan.
> **14 Des 2026, tur halaman (mockup Page 22; dibangun dengan tampilan aplikasi sekarang, bukan gaya Page 21; pilihan 1A, 2A, 3B):** ikon tanda tanya di header (`HelpMenu` di `src/components/Tour.js`, di samping lonceng) membuka menu kecil **Tur halaman ini** (jumlah langkah) + **Panduan penggunaan**. `PageTour`: bagian yang dibahas disorot (`.tour-hole`, bingkai oranye, sisanya diredupkan; lapisan `.tour-block` menahan klik), kotak langkah putih di bawah/atas bagian itu (pojok kanan bawah bila bagian lebih tinggi dari layar), HP ≤ 720px = lembar bawah; Lanjut/Kembali/Lewati tur, panah kanan/kiri, Esc; halaman digulir otomatis. Isi tur 9 halaman di `src/lib/tours.js` (`TOURS`, `tourKeyFor(section, pathname)`): Tugas saya, board Desain + Desain (uji coba), board tim, Semua tim, Dashboard (semua divisi + divisi), ringkasan tim (Sekarang + Kinerja), Divisi & tim, Atur board, Audit; selektor CSS + `data-tour` (`bantuan`, `tentukan-pic`/`mulai`/`pindah` di `TaskCard`, `form-csv`, `perhatian`, `export` di `DashTop`, `tim-baru`). Langkah yang elemennya tidak ada/tersembunyi atau `when(ctx)` salah dilewati (Direksi: tanpa Tentukan PIC/Mulai/Pindah; tanpa tombol tambah kartu = tanpa langkah itu). **Sambutan sekali per akun** (`TourWelcome`, 0,9 detik setelah halaman pertama siap; Mulai tur / Nanti saja): kolom baru **`team_members.tour_seen_at`** (dibaca lewat `my_membership()`), diisi **`tandai_tur_dilihat()`** (security definer, hanya akun sendiri yang aktif; tidak dicatat di Audit); `src/data/tourSeen.js` + cadangan localStorage `infarm_tour_seen_<email>` (mode uji coba / database lama). Panduan penggunaan: bagian baru "Tur halaman". Perbarui `tours.js` bila tata letak halaman berubah.
> **14 Des 2026 sore, tur Timeline, Kalender, dan Anggota (masukan pemilik proyek):** `TOURS.timeline`, `TOURS.kalender`, `TOURS.anggota` di `src/lib/tours.js`. `pickTour(section, pathname)` memilih tur dari layar saat tombol ditekan: `.tl-card` terlihat = tur Timeline, `.cal-card` = tur Kalender (board tim, board Desain, Desain uji coba, Semua tim, Tugas saya; tampilan disimpan di state halaman, jadi dibaca dari DOM), selain itu tur halaman. `HelpMenu` kini menerima `getSteps`. Halaman Anggota (`/tim/anggota`) masuk `tourKeyFor`.
> **14 Des 2026 sore, board Desain = tampilan uji coba (keputusan pemilik proyek, pilihan 1; menggantikan board Desain classic + halaman Desain (uji coba) terpisah):** `/tim` dan `/tim/task/:id`
> kini merender `team/BoardPage.js` dengan `variant="uji"` (kartu angka = saringan, `TaskCard compact`, dropdown Semua PIC, Salin & buka form + Export CSV di baris saringan). Menu "Desain (uji coba)"
> (`PAGES.desainUji`) dihapus; `/tim/desain-uji` → `/tim`, `/tim/desain-uji/task/:id` → `/tim/task/:id` (`ToDesainTask` di `App.js`), `/tim/board/desain-uji` → `/tim`. Header board Desain sama dengan halaman lain
> (`classic = false`; tombol Salin & buka form / Export CSV di header dihapus, menu akun HP tetap berisi keduanya). Atur board › Desain: bagian "Uji coba tampilan baru" dihapus. Data, aturan, database tidak berubah.
> Kode tampilan classic di `BoardPage.js`/`AppHeader` (`classic`) dibiarkan sementara untuk jaga-jaga; boleh dihapus setelah production memakai tampilan ini.
> **14 Des 2026 sore, tampilan HP (audit 390/360px, mockup Page 23, keputusan pemilik proyek: semua nomor):** hanya ≤ 720px, desktop tidak berubah.
> (1) Panel notifikasi: baris judul = Notifikasi + tombol tutup 44px; **Tandai semua dibaca** di baris sendiri di bawah tab (`.notif-markall`, semua lebar); tab 36px, satu baris digeser.
> Tombol teks di dalam panel tidak ikut aturan `.header-actions .btn` (bulat 44px). (2) **Timeline** di HP: skala bawaan **Minggu** (`useNarrow()` di `Schedule.js`, `matchMedia`), kolom nama 124px
> (`LABEL_W_NARROW`, CSS var `--tl-label-w`), lebar hari minimal 30px, label hari dua baris. (3) **Kalender** di HP: bawaan **Minggu** sebagai **daftar per hari** (`.cal-agenda-list`; pekerjaan berentang
> sekali di hari pertamanya minggu itu); Bulan tetap kalender penuh. (4) **Board tim** di HP: tab nama kolom (`.bd-col-tabs`, state `mCol`) + satu kolom selebar layar; penunjuk kolom (`ColumnPager`)
> disembunyikan. (5) **List** board tim di HP = dua baris ringkas per kartu (`td[data-label]`); **tabel Panduan** ditumpuk (`.guide-table`, kolom > 2 diberi label; cetak tetap tabel);
> **anggota Divisi & tim** jadi baris kartu (`.ad-table`). (6) Form request publik satu kolom di HP (kelas `keep` dihapus). (7) Ukuran sentuh HP: `.chip-filter` 36px, `.info-btn` 36px,
> centang 22px dalam baris 44px (`.tl-hide`, `.au-check`, `.checkbox`), `.back-link` dan jejak Dashboard 40px; huruf avatar minimal 10px (`Avatar`). (8) Dialog: tombol utama di atas Batal
> juga untuk tombol yang dikelompokkan (`.modal-actions > .row`); header HP menyembunyikan `.brand-app` sehingga judul tim muat; ringkasan Kinerja Desain (`.stats`) 2 kolom.
> **15 Des 2026, mockup 21.01–21.03 diterapkan (mockup Page 24, keputusan pemilik proyek):** (1) **Form request publik**: tanpa tanda bintang, satu kalimat
> "Semua isian wajib, kecuali lampiran dan link" (`.form-note`; Brief kini `required`), Lampiran/Link referensi "(opsional)" (`.label-opt`), satu kartu dua kolom (`.request-card`), header
> "Formulir publik" kecil di atas "Request desain" (`AppHeader` prop `eyebrow`) + judul halaman dan satu kalimat; kotak unggah netral (garis putus abu, "Pilih file atau tarik ke sini"); tanpa
> petunjuk deadline. Halaman **Request sudah masuk** = daftar label-nilai (`.sent-sum`: Peminta, Kategori, Deadline, Dikirim, Brief, Lampiran dengan pratinjau, Link) + "Kirim request lain".
> (2) **Masuk dan keadaan halaman**: "Masuk ke Infarm Task Manager" + siapa yang boleh masuk; akun ditolak = tampilan "Akun ini belum terdaftar" (email + siapa yang menambahkan + Masuk dengan
> akun Google lain); `PageState`, `LoadError`, `LoadingState` di `ui.js` dipakai untuk "tidak tersedia untuk peranmu" (alasan per halaman `audienceOf()` + tombol ke `homePath`, `homeLabel()` di
> `TeamLayout`), gagal dimuat (penyebab, Rincian, Coba lagi; menggantikan `.load-error`), dan memuat (kerangka kolom). (3) **Board**: latar semua kolom sama (`--col-bg`, `columnTint()` kini
> selalu itu; board Desain, board tim, Semua tim); warna titik per kelompok status sama di semua board (`GROUPS` = `DESAIN_DOT`: abu #71717a, soil #6b4e3d, amber #d97706, hijau #00843b; dulu
> Berjalan dan Selesai sama-sama hijau). **`.segmented`** di semua halaman: latar abu, pilihan aktif putih dengan teks hijau (dulu hijau penuh); urutan **Semua | Tugas saya**. Export CSV dan
> **Salin link form** = tombol putih (`btn-secondary`); Salin link form **hanya menyalin** (dulu juga membuka form di tab baru), juga di menu akun HP.
> **15 Des 2026, judul dan teks Dashboard (masukan pemilik proyek):** (1) Hierarki: judul bagian Dashboard (`.dh-h2`, Montserrat 18px tebal) di atas nama tim/divisi di kartu (15px) dan
> subjudul di dalam kartu (`.dh-h3`, 14px tebal); dipakai di semua divisi, divisi, ringkasan tim, profil orang, dan Kinerja pegawai. Judul tetap **huruf kapital hanya di awal** (aturan design system).
> (2) Kata yang diganti: "vs" → "dan"/"dibanding", "antar orang/desainer" → **antarorang/antardesainer** (EYD: *antar* ditulis serangkai), "Masuk dan selesai, 8 minggu terakhir" → "Jumlah pekerjaan
> per status, 8 minggu terakhir" (label sumbu = tanggal Senin, dulu "M-7 … kini"), "Tim: bulan ini vs bulan lalu" → "Perbandingan tim: bulan ini dan bulan lalu", "Pegawai divisi ini" → "Kinerja pegawai
> <divisi>", "Ritme harian" → "Pekerjaan selesai per hari, 4 minggu terakhir", "median" → "nilai tengah", "+3 dari" → "naik 3 dari", antrean "bertambah N pekerjaan dalam 4 minggu terakhir".
> (3) `Dumbbell`: angka pembanding ditulis "(bulan lalu: 73)" (dulu "lalu 73"; `prevLabel` = label periode sebelumnya). (4) `Heatmap` (pekerjaan selesai per hari): tanggal Senin di atas tiap minggu,
> kolom Total, hari yang belum lewat bergaris putus-putus (dulu tampil 0), legenda jumlah, keterangan kotak yang disorot/diketuk di bawah grafik ("Kamis, 3 Desember · Prodev: 2 pekerjaan selesai").
> **15 Des 2026, Dashboard dibagi per bagian (masukan pemilik proyek):** komponen `DashPart`/`PartHead` (`src/pages/team/DashPart.js`, judul `.dh-part-title` 21px hijau tebal + satu kalimat + garis atas `.dh-part-head`; bagian pertama `first` tanpa garis).
> Semua divisi: Ringkasan · Kinerja divisi (kartu + Kondisi divisi) · Perlu perhatian. Divisi: Ringkasan · Kinerja tim (kartu, status 8 minggu, perbandingan, per hari) · Kinerja pegawai (hanya `canSeePeople`) · Perlu perhatian.
> Ringkasan tim › Sekarang: Kondisi tim saat ini · Pekerjaan per orang; › Kinerja: Kinerja tim · Kinerja pegawai (Desain: `AnalyticsPage`, per kategori/divisi pindah ke bagian tim di layar, urutan cetak tetap lewat salinan `screen-hide`; tim lain: `TeamAnalyticsPage`, Per kategori sebelum Kinerja tiap PIC, lalu `PeopleCompare`).
> Judul di dalam bagian kini h3 (kelas `.dh-h2` tetap). Angka kartu tim/divisi (`AreaCard`) = kotak kecil `.dh-mini` (merah bila terlambat, oranye bila tertahan). **Pekerjaan selesai per hari** (`Heatmap`) = tabel kalender selebar kartu
> (`.dc-heatt`: rentang minggu di atas, hari + tanggal di bawahnya, hari ini hijau, angka di sel, Total; HP digeser, mulai dari minggu terakhir, nama tetap terlihat). Selisih di Kinerja ditulis "naik/turun N dari …" (dulu "+N/−N"); hari per kolom "lebih cepat/lebih lama N hari".
> **15 Des 2026, tooltip seragam (masukan pemilik proyek):** semua atribut `title` tidak lagi memakai tooltip bawaan browser. `HoverTip` (`src/components/HoverTip.js`, dipasang sekali di `App.js`)
> memindah teks `title` ke `data-tip` saat kursor/fokus keyboard masuk, lalu menampilkannya dengan gaya `.chart-tip` (`.chart-tip.hover-tip`: posisi tetap di atas elemen, pindah ke bawah bila tidak muat, tidak keluar layar,
> z-index 95 di atas modal/toast, jeda 0,3 detik; hilang saat digulir, diklik, Esc, atau elemennya hilang; layar sentuh tidak menampilkan). Ikon tanpa teks/aria-label diberi `aria-label` dari teks itu.
> Tulis tooltip baru cukup dengan `title="…"` seperti biasa.
> **15 Des 2026, rencana tahap di Kalender + Timeline per PIC (laporan pemilik proyek):** kartu yang hanya punya rencana tahap + target tampak kosong di Kalender (hanya titik target) dan di Timeline
> "Kelompokkan: PIC" (hanya subtask yang dihitung). `BoardCalendar` kini memuat `planItems` ("Rencana <tahap>: <kartu>", `.cal-span.plan`/`.cal-chip.plan` abu + garis kiri warna tahap; jalur kalender
> mendahulukan pekerjaan nyata, rencana terakhir). Timeline per PIC memuat subtask + target + rencana tahap kartu yang PIC-nya orang itu; PIC kartu yang bukan anggota board ikut jadi baris.
> **15 Des 2026, orang yang dikeluarkan dari tim (laporan pemilik proyek):** PIC kartu/subtask menyimpan nama, jadi orang yang dikeluarkan dari tim tetap muncul di Pekerjaan per orang selama masih PIC
> pekerjaan yang belum selesai (bukan bug data). Kini: pesan setelah dikeluarkan (Divisi & tim, Atur board › Anggota) menyebut jumlah kartu/subtask yang masih memakai namanya (`openWorkOf`, `removedMessage` di `boardModel.js`),
> dan Dashboard › tim › Pekerjaan per orang memberi label "bukan anggota tim" (`.badge-muted`) untuk PIC yang bukan anggota board itu.
> **16 Des 2026, perbaikan kemudahan dari mockup (keputusan pemilik proyek: semua saran, kecuali 6.1 memakai pilihan B):**
> (1) **Masuk**: "Masuk dengan akun Gmail", subjudul untuk semua tim, judul tab per halaman (`useDocumentTitle` di `components/ui.js`, "Halaman · Infarm Task Manager"); form request publik punya
> tautan "Tim internal? Masuk" ke /tim. (2) **Aturan centang subtask (4.2 A, menggantikan aturan 9 Des)**: yang dikunci hanya subtask di tahap yang **belum dicapai** kartu;
> tahap sekarang dan tahap yang sudah dilewati tetap bisa dicentang. `subtasks_before` membandingkan `board_columns.position` subtask dengan tahap aktif (`card_active_stage`);
> padanan JS `subtaskStage()` ("lalu"/"sekarang"/"nanti") dan `canCheckSubtask()` di `boardModel.js`, mode uji coba di `updateSubtask`. **Perlu dijalankan ulang schema.sql di Supabase dev.**
> (3) **Tugas saya**: keterangan tahap per baris, tombol "Deadline" di kelompok Tanpa deadline, label "Semua tugasku" bila akun belum anggota tim mana pun (mis. SPV), keadaan kosong
> tiga langkah (`EmptyTasks`). (4) **Board tim** (`pages/board/BoardPage.js`, bukan board Desain): kotak angka diganti tab saringan `.bd-stat-tabs`; baris "Menampilkan X dari Y kartu"
> dengan chip + "Hapus semua saringan"; wajah kartu: baris PIC (PIC subtask bila PIC kartu kosong, tag "PIC subtask"), "N komentar · N hari di tahap ini" + tombol "Pindah";
> satu penggeser kolom `.bd-pager` di kanan pilihan tampilan (titik dan tombol bulat dihapus); tempatnya (`.bd-pager-slot`, lebar tetap) disediakan juga di List/Timeline/Kalender supaya baris saringan tidak bergeser saat pindah tampilan. (5) **Detail kartu**: tombol "Jadikan X PIC kartu" (4.1 B), tanda "bukan anggota tim" + Ganti PIC
> (4.4 A, hanya tampilan; PIC tidak pernah dikosongkan otomatis), deadline subtask baru dari akhir rencana tahap (4.5), `NoPeopleHint` bila tim belum punya anggota (6.2, di `CardDialogs.js`).
> Form kartu baru: PIC "(kamu)" + keterangan terisi otomatis (4.1 A; logika bawaan tidak berubah). Dialog Pindah: kalimat jumlah + tahap, tombol "Tandai selesai dan pindah" bila semua
> subtask penahan boleh dicentang (4.3; tetap menahan). (6) **Dashboard**: kotak Aktif dan Tertahan terpisah (`DashKpis`, prop `heldBy`), legenda Masuk/Selesai di judul grafik ringkasan
> (`FlowLegend short`), `flowVerdict` memakai angka ("4 minggu terakhir: 7 masuk, 5 selesai. Antrean bertambah 2."; "stabil" hanya bila sama). (7) **Divisi & tim (6.1 B + 6.3)**: SPV tidak otomatis
> anggota; baris tim "N anggota · SPV X" / "(bukan anggota)", tim kosong "Belum ada anggota" + tombol Tambah anggota (mengisi form Anggota baru dengan tim itu); SPV di daftar orang bisa
> dicentang ke tim; Atur board menampilkan SPV yang belum anggota dengan tombol "Jadikan anggota". (8) **Timeline dan Kalender** (`components/Schedule.js`, untuk semua tim): centang
> "Sembunyikan yang sudah selesai (n)" aktif bawaan, diingat di `localStorage` `infarm_timeline_hide_done`; item `held` (task Desain `delay` dengan `heldWord: "Delay"`, subtask kartu di
> kelompok tertahan) oranye bergaris miring + "Delay · judul"; label "Hari ini" di baris tanggal (`.tl-today-label`); daftar Kalender menyebut tanggal deadline ("deadline Kam, 18 Des");
> legenda di Kalender. Alur board Desain tidak diubah. (9) **Panduan**: bagian pertama "Mulai di sini untuk Anggota" (5 langkah, `.guide-start`); tur board punya langkah aturan centang.
> **16 Des 2026, baris saringan board tim (masukan pemilik proyek):** tombol tambah kartu (mis. "Usulan produk") kembali sebaris di paling kanan setelah Export CSV (dulu turun ke baris kedua karena baris penuh).
> Penggeser kolom (`ColumnPager`) pindah dari baris tampilan ke baris sendiri tepat di atas kolom board, rata kanan (`.bd-pager-row`; hanya tampilan Board dan bila kolom > `MAX_FIT`; kosong = disembunyikan).
> **16 Des 2026, kartu angka timbul + tombol tepi kolom (mockup Page 25 pilihan D, keputusan pemilik proyek):** (1) Kartu angka yang bisa diklik (`.chip-btn`, board Desain dan board tim) tampak timbul:
> bayangan + tepi bawah lebih gelap, terangkat saat disentuh kursor, tampak tertekan (bayangan ke dalam, latar hijau muda) saat aktif; klik lagi = lepas. Board tim kembali memakai kartu angka (`section.chips`,
> menggantikan tab saringan `.bd-stat-tabs` 3.1; tanpa kartu "Semua"). (2) Penggeser kolom board tim tidak lagi memakan baris: baris `.bd-pager-row` dihapus, diganti tombol tepi di dalam `.bd-board-wrap`
> (`.bd-edge`: › hijau bulat + "+N" di tepi kanan di atas kolom yang mengintip, ‹ putih di tepi kiri setelah digeser; `position: sticky` 45vh sehingga ikut turun saat digulir; desktop saja).
> **16 Des 2026, mockup 21 diterapkan (21.06 subtask, 21.07 List, 21.08 Timeline, 21.10, 21.11, 21.18–21.23; keputusan pemilik proyek):**
> (1) **Pop-up kartu**: judul bagian huruf biasa (`.cd-h3`, dulu `eyebrow` HURUF BESAR); Subtask = "Subtask N dari M selesai", aturan centang ditulis sekali (ikon gembok), tahap = baris datar bersekat
> (`.cd-stage`: chevron, nama, rentang rencana, "x dari y" + gembok bila tahap belum dicapai; tahap sekarang selalu tampil, kosong = "Tahap ini belum punya subtask. Tambah subtask" yang membuka form dengan tahap itu).
> (2) **List board tim**: satu kartu, kelompok per kolom bisa dilipat, kolom Kartu · Keadaan · PIC · Target · Subtask · Di tahap ini (lebar tetap; `cardState()`: subtask terlambat/lewat target merah, alasan tertahan oranye),
> judul tebal hitam, seluruh baris membuka kartu; baris subtask di List dihapus (subtask di pop-up).
> (3) **Timeline** (`Schedule.js`, semua Timeline): baris alat di dalam kartu (Kelompokkan + "Sembunyikan … tanpa jadwal" kiri, periode kanan; ‹ label › dalam satu kotak `.tl-nav-btn`), legenda + halaman di kaki kartu,
> "Sembunyikan yang sudah selesai" pindah ke kaki; hari ini = tanggal merah + garis merah 1px (label "Hari ini" dihapus), garis bantu putus-putus tiap Senin (skala Minggu tiap hari), arsiran akhir pekan dihapus.
> Board tim per kartu: baris tertutup = satu batang ringkasan berwarna keadaan (`sumState`: run/wait/held/late/done, `.sum-*`), rencana tahap hanya saat baris dibuka (atau bila belum ada jadwal subtask).
> (4) **Pola dialog** (`DialogHead` di `ui.js`, `Modal className="dlg"`, `.dlg-head/.dlg-body/.dlg-foot`): kartu baru (Nama; Kategori + Target sebaris; PIC; "Pakai N subtask bawaan …"; tombol Buat kartu),
> Pindah (judul "Pindah <kartu>", "Sekarang di …", radio besar kolom selain kolom sekarang dengan keterangan mundur/berikutnya/lompat/alasan wajib, subtask penahan dengan gembok merah, tutup kartu = tautan
> "Atau tutup kartu: Dihentikan · Gagal launching"; "Tandai selesai dan pindah" tetap), Minta bantuan ("Untuk kartu …"), Arsip = tabel (Kartu · Ditutup · Alasan · Buka lagi), Anggota baru (Divisi & tim).
> (5) **Tugas saya**: satu kartu bersekat, kelompok kosong tetap tertulis ("Hari ini · tidak ada"), tim = kotak warna + teks, tahap teks biasa, deadline teks tebal ("lewat 2 hari" merah, "hari ini" oranye),
> baris kedua "Subtask · <kartu>"; bila tugas > 30 yang dilipat hanya Nanti dan Tanpa deadline; panel kanan bersekat, status bantuan berupa teks, waktu komentar "hari ini 11.37"/"kemarin"/tanggal.
> Saringan Semua/Hari ini/Minggu ini/Terlambat dipertahankan (usulan 21.11 nomor 1 mengubah perilaku, belum diputuskan).
> (6) **Anggota**: judul + Tambah anggota (dialog) di kanan atas, saringan sebaris dengan jumlah per peran (tautan saring), tabel Orang · Peran · Tim · Status + tautan Nonaktifkan/Aktifkan ("akunmu" untuk akun sendiri).
> (7) **Admin**: subnav Admin = tab bergaris bawah selebar halaman (`.subnav`; tab isi halaman `.ul-tabs`). **Divisi & tim**: divisi terpilih bergaris kiri hijau, kartu divisi (Ganti nama, SPV divisi), tabel Tim (nama → board, urutan kolom,
> anggota, Atur board), matriks Anggota (satu kolom centang per tim, SPV tetap bisa dicentang sesuai 6.1 B), kartu Peran dihapus (ada di Panduan). **Atur board**: tab Info · Kolom · Kategori kartu · Anggota · Fitur · Hapus board
> (`?bagian=`, bawaan Kolom; board Desain hanya Anggota) + panel "Yang diatur di tab lain"; kolom sebagai tabel (Isi = jumlah kartu, + Kolom di kanan atas). **Audit**: periode + Export CSV di kanan judul, tab bergaris bawah,
> aksi teks tebal (bukan pil), Perlu dicek/Perubahan penting oranye tua + ikon tanpa latar baris, pelaku tanpa email (email di tooltip), seluruh baris membuka task/kartu.
> (8) **Panduan**: isi selebar 760px (teks 14px, jarak baris 1,7), daftar isi tanpa kotak, menempel, bagian yang sedang dibaca ditandai (IntersectionObserver), dropdown "Untuk peranku: <peran> / Semua peran".
> (9) **Lonceng**: ikon jenis dalam lingkaran netral, belum dibaca = titik hijau + latar sangat muda, tab bergaris bawah, Tandai semua dibaca di kanan judul (HP tetap baris sendiri). **Menu akun**: nama, lalu email · peran;
> aksi teks bersekat (Panduan penggunaan, Salin link form request bila bisa melihat Desain, Keluar). **Menu bawah HP**: halaman aktif diberi garis kecil di bawah label.
> **16 Des 2026, tur dilengkapi (permintaan pemilik proyek):** audit otomatis semua langkah tur per halaman dan peran (langkah hilang karena tata letak 21.x). Ditambahkan: tur **pop-up kartu** (`TOURS.kartu`) dan
> **pop-up task Desain** (`TOURS.task`), dimulai dari tombol tanda tanya di kepala pop-up (`TourButton`/`requestTour()` di `Tour.js`, event `infarm-tour` didengar `TeamLayout`; langkah penutup `DONE_POPUP`); tur **List** board tim
> (`TOURS.list`, dipilih `pickTour` bila `.bd-list` terlihat), **profil orang** (`TOURS.orang`), **form bantuan desain** (`TOURS.mintaDesain`); langkah **header** bersama (`HEADER`: menu utama, cari, lonceng, menu akun) di tur
> Tugas saya, board, board Desain, dan Dashboard; board tim: tugas pribadi, tombol tepi kolom, Export CSV, arsip; Tugas saya: Kelompokkan, subtask terkunci, isi deadline, panel bantuan/komentar terpisah; Atur board: pilih board + isi
> setiap tab (hanya tab yang terbuka); Audit: Perlu dicek, tab Pengaturan (jenis, perubahan penting, daftar); Timeline: centang tanpa jadwal di baris alat, batang ringkasan per keadaan, centang selesai di kaki.
> `PageTour`: bagian di dalam pop-up digulir di dalam pop-up itu; di HP lembar langkah pindah ke atas (`.sheet-top`) bila bagian yang disorot ada di bawah. `TaskDetail` diberi `data-tour` td-lampiran/td-checklist/td-hasil/td-riwayat;
> riwayat kartu `aria-label="Riwayat kartu"`; baris arsip board `.bd-closed-row`.
> **16 Des 2026, tur tidak terpotong (laporan pemilik proyek):** kotak langkah memakai garis kemajuan di baris sendiri (`.tour-progress`; dulu titik per langkah sebaris dengan tombol sehingga tur 13 langkah
> mendorong Lanjut keluar kotak); sorotan dipotong ke area yang benar-benar terlihat di dalam kotak gulir (`visibleRect`) dan dibatasi tepi layar; `body.tour-on` menambah ruang 60vh di bawah halaman selama tur
> supaya bagian paling bawah bisa digulir ke tengah; tur Kalender punya langkah khusus daftar per hari di HP (`.cal-agenda-list`). Diuji otomatis semua langkah semua tur di 360, 390, 1280, 1440, 1920px:
> kotak di dalam layar, tombol di dalam kotak, sorotan tidak tertutup kotak/terpotong layar.
> **16 Des 2026, bahasa lebih profesional (keputusan pemilik proyek):** kata ganti "kamu/-mu/-ku" dihapus dari teks UI, Panduan, tur, notifikasi, dan pesan error. Aturannya: kalimat tanpa kata ganti
> ("Buka board tim", "Komentar yang belum dibaca disorot", "tidak tersedia untuk akun ini"); label milik pengguna memakai **saya** seperti menu Tugas saya ("Semua tim saya", "Cari di tugas saya",
> "Untuk peran saya", "Tampilkan kartu saya saja"); **Anda** hanya bila kalimat perlu menyapa ("tidak tersedia untuk peran Anda", "menjadikan Anda PIC", pilihan PIC "(Anda)"). Juga: "di periode/rentang/akhir"
> → **pada**, "Dipindah ke" → **Dipindahkan ke**, "jadi PIC" → **menjadi PIC**, "tapi" → tetapi, "kalau perlu" → bila perlu, "filter" → saringan, "Muat lebih banyak" → Tampilkan lebih banyak, "Aksi ini tidak diizinkan untuk akunmu" →
> "Akun ini tidak punya akses untuk tindakan ini", "Siapa mengubah apa dan kapan" → "Daftar perubahan beserta pelaku dan waktunya", tur "Kamu sedang di …" → "Tampilan yang sedang dibuka: …", "Satu kartu satu pekerjaan" →
> "Setiap kartu berisi satu pekerjaan", "tone" di petunjuk brief → nuansa. Teks baru mengikuti aturan ini. Istilah board/task/subtask/deadline/Request/On Progress/Delay/Finish/Export CSV tetap.
> **16 Des 2026, sorotan tur sesuai penjelasan (laporan pemilik proyek):** langkah yang menyorot seluruh bagian Dashboard padahal hanya menjelaskan kartu kini menyorot kartunya saja
> (`data-tour="kartu-divisi"`/`"kartu-tim"` pada `.dh-grid`, target `> *`; dulu "Kinerja divisi" ikut menyorot Kondisi divisi, "Kinerja tim" ikut menyorot tiga grafik). Langkah baru: Perbandingan tim, Pekerjaan selesai per hari
> (divisi), Kinerja tim/Hari di tiap kolom/Selesai per bulan/Per kategori (tab Kinerja; `data-tour="an-kategori"` di Kinerja Desain). Selektor tab Sekarang/Kinerja kini `.segmented[aria-label="Ringkasan tim"]`
> (dulu ikut mengenai ringkasan Kinerja Desain yang ber-aria-label sama sehingga sorotannya melebar). Diperiksa otomatis: tiap langkah semua tur, judul bagian yang ikut tersorot dibandingkan teks langkah.
> **16 Des 2026, kejanggalan di website develop (penelusuran pemilik proyek; daftar divisi/kategori form publik sengaja tidak diubah):** (1) Kinerja Desain › Request per divisi/kategori
> ikut menghitung nilai di luar daftar form (mis. divisi "Product Development" dari request bantuan; dulu dibuang sehingga kosong). (2) Wajah kartu "Sekarang:" tidak lagi memilih subtask di tahap yang
> belum dicapai kartu (`currentSubtask(card, board)`). (3) Waktu di tiap kolom: "sejak" = masuk terakhir ke kolom itu (`range[col].last`), keterangan "Waktu kalender (termasuk malam dan akhir pekan)".
> (4) Ringkasan tim › Pekerjaan per orang: baris "Belum ada PIC" untuk pekerjaan tanpa PIC (`withNoPic` di `teamOverview.js`). (5) Judul header "Divisi › Tim" panjang diperkecil (`.brand-heading.long/.xlong`)
> + tooltip nama lengkap; placeholder cari board tim dipersingkat; tab lonceng satu baris (panel 460px, tab "Request desain" → "Request", sisa digeser); label Terlambat di Tugas saya tidak merah bila kosong.
> (6) Teks: aksi Audit di luar pilihan saringan diberi label baku ("Subtask ditambahkan", dll.), "Masuk tahap ini hari ini", "sedang dikerjakan", judul "Task selesai per hari" dan "Hasil" tidak lagi
> huruf besar semua, judul tab form publik "· Infarm Task Manager", notifikasi pengaturan tanpa email.
> **17 Des 2026, pemeriksaan sebelum diserahkan ke Direksi:** Panduan tanpa catatan perubahan bertanggal dan tanpa kalimat yang sudah tidak berlaku (menu Analitik, "baris bawah header seperti
> sebelumnya" di board Desain); judul bagian pop-up task Desain huruf biasa (`.cd-h3`, sama dengan pop-up kartu); tab lonceng `gap` 10px (enam tab muat); profil orang "Nilai tengah pengerjaan"; Kinerja tim
> board "Rata-rata hari di tiap kolom" menulis "kurang dari 1 hari" (dulu "0 hari" dengan batang terisi).
> **17 Des 2026, pembanding periode berjalan (keputusan pemilik proyek, pilihan A):** selama Minggu ini/Bulan ini (dan rentang Pilih tanggal yang mencakup hari ini) masih berjalan, pembandingnya periode
> sebelumnya **sampai hari yang sama** (`comparePeriods`/`customPeriods` di `lib/periods.js`: `previous.to` dipotong, `previous.partial`; label "bulan lalu s.d. tgl 17", "minggu lalu s.d. Kamis",
> "N hari pertama periode sebelumnya"). Dulu dibanding periode penuh sehingga awal bulan selalu tampak "turun" merah. Berlaku untuk Dashboard (semua tingkat), Kinerja Desain dan tim, perbandingan antarorang.
> `rangeLabel` menulis satu tanggal bila rentangnya satu hari ("7 Des 2026").
> **17 Des 2026, pemeriksaan setelah merge #97/#98:** pop-up kartu tanpa subtask menulis "Subtask belum ada" (dulu "0 dari 0 selesai"). Pemeriksaan menyeluruh: mode uji coba 7 peran × 28 halaman × 1440/390px (392 halaman) + pop-up kartu/task, dialog Pindah/kartu baru/tugas pribadi, lonceng, menu akun; develop (data asli, Admin) 33 halaman di desktop dan HP 390px: tanpa NaN/undefined, kata ganti, isi meluap, halaman gagal, atau error konsol. Tur Dashboard › Periode menyebut pembanding sampai hari yang sama.
> **17 Des 2026, skenario uji coba menyeluruh (permintaan Direksi):** Panduan punya bagian kedua **Uji coba dari awal sampai akhir** (`id: "uji-coba"`): 13 langkah bernomor dengan tautan ke halamannya (Anggota baru di Divisi & tim → kartu Prodev → subtask → pindah tahap → minta bantuan Desain → PIC, mulai, Finish → status bantuan di kartu → Launching → Dashboard, Tugas saya → Audit → bersihkan data). Semua langkah dijalankan di mode uji coba dan labelnya disamakan dengan layar. `/tim/panduan#bagian` kini menggulir ke bagian itu saat dibuka. **Panel uji coba** (permintaan pemilik proyek: Panduan sulit dipraktikkan karena harus buka-tutup): langkahnya di `src/lib/trial.js` (`TRIAL_STEPS`, label pelaku `TRIAL_WHO`: Admin atau SPV, Anggota tim Prodev, Anggota Tim Desain, Admin/SPV/Direksi, Semua peran), dipakai Panduan dan `components/TrialPanel.js` (dipasang sekali di `TeamLayout`). Panel mengambang kanan bawah (HP: di atas menu bawah), tetap ada saat pindah halaman/muat ulang (`infarm_trial_<email>`: open, step, min), Buka halaman (sembunyi bila sudah di halamannya), Kembali, Sudah, lanjut, perkecil jadi tombol "Uji coba 4/13", tutup (langkah diingat). Dibuka dari Panduan (Mulai uji coba / Lanjutkan) atau menu tanda tanya › Uji coba menyeluruh. z-index 65 (di atas pop-up 60, di bawah tur 70); saat pop-up terbuka panel menyempit ke samping pop-up (desktop) atau naik ke atas kaki pop-up (HP) supaya tombolnya tidak tertutup. Bagian Uji coba kini untuk semua peran. Bila alur atau label berubah, perbarui `trial.js`.
> **17 Des 2026, uji coba jadi tur lintas halaman (masukan pemilik proyek: panel masih harus buka halaman sendiri):** `src/lib/trial.js` kini berisi `TRIAL_PARTS` (13 bagian, teks Panduan)
> dan `TRIAL_STEPS` (24 langkah klik: `part`, `path(ctx)`, `target(ctx)`, `click`, `until(ctx, awal)` + `start()`, `optional`, `save`). `TrialPanel` membuka halaman langkah dengan sendirinya, memberi bingkai oranye
> berdenyut (`.trial-spot`, z-index 66, tidak menahan klik, dibatasi ke layar) di sekitar bagian yang harus diklik, lalu lanjut sendiri saat bagian itu diklik atau kondisi langkah terpenuhi (dialog ditutup,
> subtask bertambah, form bantuan terkirim); langkah lihat saja memakai tombol Lanjut. Kartu yang dibuat di uji coba diingat (`ctx.cardId`, `ctx.cardTitle`) untuk langkah berikutnya (pop-up kartu, task bantuan di board Desain).
> Panel pindah ke atas (`.trial-panel.top`) bila menutupi bagian yang harus diklik; selama panel terbuka halaman diberi ruang bawah supaya tombol paling bawah bisa digulir ke atas panel. Bila pengguna
> pindah halaman sendiri: "Kembali ke halaman langkah ini". Panduan: daftar bagian + "Mulai dari bagian ini". Bila tata letak atau label berubah, perbarui pencari elemen di `trial.js`.
> **17 Des 2026 sore, uji coba bisa dilewati + keterangan fitur (masukan pemilik proyek):** (1) Urutan tab Admin: **Anggota · Divisi & tim · Atur board · Audit** (`GROUPS` di `TeamLayout.js`;
> klik menu Admin membuka Anggota). (2) Setiap langkah uji coba punya `about: [nama fitur, penjelasan singkat]` yang tampil sebagai keterangan gelap di samping bingkai oranye (`.trial-tip`; HP: kotak kuning di dalam panel,
> `.trial-about`). (3) **Lewati langkah** (langkah klik/isi; langkah lihat saja tetap Lanjut) dan **Lewati bagian ini, ke bagian N: …** (`nextPartStep()`); bila Buat kartu dilewati, langkah yang memakai kartu uji (`card: true`)
> memberi petunjuk membuka kartu lain atau melewati bagian. (4) HP: saat dialog lembar terbuka, panel diringkas dan pindah ke atas (area latar redup); bingkai (z-index 64) di bawah panel (65).
> **17 Des 2026 sore, tombol lewati di bawah petunjuk (masukan pemilik proyek):** keterangan gelap di samping bingkai (`.trial-tip`) kini bisa diklik dan berisi tombol **Lewati langkah** (langkah klik/isi)
> dan **Lewati bagian N** (kuning), supaya pengguna langsung melihat cara melewati tanpa mencari di panel. Tautan lewati bagian di panel dihapus (masukan pemilik proyek); tombol Lewati bagian di panel hanya muncul di kotak kuning `.trial-about` di HP, atau bila bagian yang disorot tidak ada (petunjuk mengambang tidak tampil).
> **18 Des 2026, perbaikan hasil audit Direksi (mockup Page 26, keputusan pemilik proyek: semua usulan, board memakai 5B, 8A dibatalkan):**
> (1A) `useConfirm()` di `ui.js`: Admin/SPV yang memulai/memindahkan/menggeser task Desain atau kartu board tim milik PIC lain diminta konfirmasi ("Mulai task milik Arum?"); ganti peran dan
> Nonaktifkan/Aktifkan di Anggota juga dikonfirmasi dengan akibatnya (`ROLE_EFFECT`). (2A) "Selesai" board = **bulan ini** seperti Dashboard: kartu angka "Selesai bulan ini", kolom Finish/kolom selesai
> hanya yang selesai bulan ini (`inThisMonth`, `recentlyDone` di `boardModel.js`; tautan "yang selesai sebelum bulan ini"; dulu 30 hari / board tim tahun ini). (3) Waktu di kartu Desain berlabel
> "Menunggu dimulai · …" (Request), "Sejak masuk · …", "Total · …" (Finish) + tooltip jam kerja. (4) Naik/turun "Selesai" di Ringkasan Dashboard abu netral. (5B) Pilihan board kembali sebagai
> tab di bawah header (`.subnav`, `showSubnav` untuk kelompok Board) untuk akun yang melihat > 1 board; judul header tetap bisa diklik. (7A) Kartu angka Desain menulis kelompok status di bawah namanya
> (`.chip-sub`); Panduan berisi tabel padanan istilah. (9) "Tugas saya" nonaktif + tooltip bila akun bukan anggota/pemegang task di board itu. (10) "Lampiran akan dipindahkan ke Google Drive pada …".
> (11) `pastPlanBadge()`: "Lewat rencana tahap <kolom>" abu + tooltip rencana vs target. (12) `helpStatusText()`: "Menunggu dimulai Denny", "Belum ada PIC", "Dikerjakan Denny". (13A) Kondisi divisi di
> Dashboard = tabel (`.dh-cond-table`), grafik gelembung tidak dipakai. Tanpa kode: (6) nama board Prodev di Atur board, (14) akun uji diberi nama orang, (16) SPV Marketing. Uji coba: kondisi `until`
> harus terpenuhi dua kali berturut-turut (konfirmasi lalu dialog Pindah tidak dianggap selesai).
> **18 Des 2026, isian "Tombol tambah kartu" dihapus (keputusan pemilik proyek, pilihan b):** Admin › Divisi & tim › Tim baru dan Atur board › Info tidak lagi punya isian itu (semua peran).
> Nama tombol tambah kartu di board = **Sebutan kartu** (`normalizeBoard`: `firstLabel` = `cardLabel`), judul dialog kartu baru = "<sebutan> baru" (`newCardTitle()` di `boardModel.js`; tanpa tambahan "baru" bila sebutannya sudah memuatnya,
> mis. "Produk Baru"). `createBoard`/`updateBoard` menyamakan `boards.first_label` dengan `card_label` supaya Audit tetap rapi; kolom database tidak diubah, schema.sql tidak perlu dijalankan. Board lama yang labelnya berbeda ikut menyesuaikan
> (mis. Prodev uji coba: tombol "Produk", dulu "Usulan produk"). Panduan, tur Atur board, dan langkah uji coba diperbarui.
> **18 Des 2026, keterangan di bawah Sebutan kartu dihapus (keputusan pemilik proyek):** isian Sebutan kartu (Atur board › Info dan dialog Tim baru) tidak lagi diberi keterangan di bawahnya
> supaya tidak membingungkan. Hubungan sebutan kartu dengan nama tombol tambah kartu tetap dijelaskan di Panduan dan tur Atur board.
> **21 Des 2026, konektor Claude (server MCP) tahap 1, hanya membaca (permintaan pemilik proyek):** Edge Function **`supabase/functions/mcp`** (`index.ts` → `server.ts`, tools di `alat.ts`,
> data di `data.ts`, aturan murni di `logika.ts` = padanan `boardModel.js`/`dates.js`, uji `logika_test.ts`, `deno.json` supaya Deno tidak memakai `package.json` akar). Login OAuth 2.1 oleh **Supabase Auth › OAuth Server**
> (authorization path **`/oauth/izin`**, dynamic client registration aktif); function membalas 401 + `WWW-Authenticate` ke metadata RFC 9728 (`…/mcp/.well-known/oauth-protected-resource`), memeriksa token lewat
> `auth.getUser`, lalu `my_membership` (bukan anggota aktif = ditolak), dan membaca data dengan **token pegawai + kunci publik** (RLS berlaku, tanpa service role). Deploy dengan **Verify JWT dimatikan**; secret `MCP_APP_URL` = alamat aplikasi untuk tautan "buka".
> 10 tools baca: `profil_saya`, `tugas_saya`, `jadwal`, `perlu_perhatian`, `daftar_board`, `ringkasan_board`, `cari_kartu`, `detail_kartu`, `request_desain_baru`, `ringkasan_tim`. **Bertanya balik**: instruksi server + deskripsi tool +
> jawaban `{ perlu_klarifikasi, pertanyaan, pilihan }` bila board tidak disebut padahal akun punya > 1 board (`tentukanBoard`, kecuali `tugas_saya` yang memang lintas tim), judul cocok dengan beberapa kartu/task, nama board/orang/divisi ambigu.
> Halaman **`/oauth/izin`** (`src/pages/OAuthConsentPage.js`, data `src/data/oauth.js`): masuk Gmail (kembali ke halaman itu, `signInWithGoogle(redirectTo)`), akun + peran, apa yang bisa dilakukan, Izinkan/Tolak; akun belum terdaftar bisa membatalkan;
> tanpa `authorization_id` = **Aplikasi terhubung** (`listGrants`, Cabut akses `revokeGrant`). Mode uji coba menampilkan contoh. `GoogleIcon` pindah ke `ui.js`. Panduan: bagian "Bertanya lewat Claude (uji coba)".
> Langkah pasang + skenario uji: `docs/PANDUAN-MCP.md`. Bila aturan terlambat/tahap/akses di aplikasi berubah, sesuaikan juga `logika.ts`/`alat.ts`. Tahap 2 (tools mengubah data) belum.
> **21 Des 2026, mode uji coba: bantuan ke tim lain membuat kartu di board tujuan:** di Supabase `minta_bantuan()` sudah membuat kartu di kolom pertama board tujuan (`help_for_card`),
> tetapi mode uji coba hanya mencatat permintaannya sehingga board tujuan tetap kosong. `requestHelp()` lokal kini membuat kartu itu, dan `helpStatus()` lokal membaca status, PIC, hasil, dan catatan dari kartu tujuan (padanan `status_bantuan()`).
> **21 Des 2026, Video panduan per peran (permintaan pemilik proyek):** menu tanda tanya di header › **Video panduan** (menggantikan "Uji coba menyeluruh" di menu itu; panel uji coba tetap dibuka dari Panduan › Uji coba dari awal sampai akhir)
> membuka pop-up `VideoGuide` (`src/components/VideoGuide.js`) berisi video peran akun itu, diputar lewat pemutar Google Drive (`/file/d/<id>/preview`) + tautan "Buka di Google Drive". Daftar video per peran (Admin, SPV, Direksi, Anggota) + id file Drive di `src/lib/videos.js`
> (`VIDEO_GUIDES`, `videoFor`); file harus dibagikan "Siapa saja yang memiliki link: Pelihat". Ganti `id` di sana bila video diunggah ulang.
> **22 Des 2026, bagian atas board di HP (laporan pemilik proyek: dua baris yang sama membingungkan; mockup Page 27 nomor 27.F + 27.D):** hanya ≤ 720px (`useNarrow()`), board Desain dan semua board tim; desktop tidak berubah.
> Kartu angka (saringan kelompok status) + baris saringan + tab kolom diganti satu komponen **`src/components/BoardMobile.js`**: baris 1 = **Saring** (lembar berisi Tugas saya, PIC, deadline/kategori, "Hanya yang terlambat"; jumlah saringan
> aktif di tombol) · dropdown tampilan · tombol utama (tambah kartu / Salin link form / label Lihat saja) · titik tiga (Export CSV, Salin link form atau Lihat arsip); baris 2 = "Menampilkan X dari Y" + chip + Hapus saringan, sama di Desain
> dan board tim; baris 3 = **tahap dalam satu baris tanpa digeser** (`fitStages()`: sebanyak yang muat, tahap terpilih selalu ikut, sisanya di tombol "+N" yang membuka daftar Pilih tahap), lalu nama tahap + jumlahnya. Penyebab laporan
> "On Progress ada 1 tetapi tidak muncul": kartu angka hanya menyaring, kolom yang dibuka tetap Request. Kini bila saringan/pencarian berubah dan kolom yang dibuka kosong, kolom pertama yang berisi hasil dibuka (`seek`). Tautan
> "Reset filter" di board Desain (desktop) menjadi "Hapus saringan". `.col-tabs` dihapus. Tur (`data-tour` saring/tahap/lainnya) dan Panduan diperbarui. Tanpa perubahan database.
> **22 Des 2026 siang, pola Saring di halaman lain (permintaan pemilik proyek):** hanya ≤ 720px (`useNarrow()`), desktop tidak berubah. Bagian bersama dipindah ke **`src/components/FilterSheet.js`** (`FilterButton`, `ActiveFilters`,
> `FilterField`, `FilterCheck`; juga dipakai `BoardMobile`). (1) Judul halaman tidak diulang di bawah header (`.hp-title`). (2) **Tugas saya**: Saring (tim, cari, Kelompokkan) · Daftar/Kalender · Tugas pribadi, lalu waktu (`.bm-seg`) satu baris;
> baris tugas = judul + deadline, tim · tahap sebaris. (3) **Anggota**: Saring (peran + jumlah, divisi, status, belum masuk tim) · Tambah anggota, lalu cari; baris orang dipadatkan. (4) **Divisi & tim**: divisi = dropdown "Pilih divisi" (bukan
> deretan digeser), centang tim = tombol bernama (`.ad-mchk`). (5) **Atur board**: bagian = dropdown "Bagian: …", panel ringkasan tidak tampil, baris Kolom disusun ulang (panah tidak menimpa nama). (6) **Audit**: Saring · periode (`PeriodSelect` di
> `DashboardPage.js`) · Export CSV, lalu cari; baris perubahan dipadatkan. `--zinc-400` kini didefinisikan (dulu tidak ada, sehingga kotak abu "Pribadi"/"Nonaktif" dan lingkaran pilihan tidak terlihat). Tur, `trial.js`, dan Panduan diperbarui. Tanpa perubahan database.
> **22 Des 2026 siang, Timeline, Kalender, dan Divisi & tim di HP (masukan pemilik proyek: saringannya bertumpuk):** hanya ≤ 720px, desktop tidak berubah. (1) `PeriodBar` di HP = satu baris: ‹ periode › (label ringkas `shortPeriod()`,
> "21 – 27 Des") · dropdown Skala · tombol **Atur tampilan**; "Kembali ke hari ini" hanya saat melihat periode lain (`away`). (2) Kelompokkan/`toolbar`, centang Sembunyikan (tanpa jadwal, sudah selesai), dan keterangan warna pindah ke lembar
> `ScheduleSheet`; di bawah Timeline cukup "Disembunyikan: 2 … tanpa jadwal dan 1 pekerjaan selesai. Ubah". Saringan Semua tim (tim, cari orang) yang aktif tetap tampil (`activeFilters`). Kalender: legenda dan petunjuk lewat "Keterangan warna";
> hari kosong dipadatkan; rencana tahap memakai `shortSub`. (3) Divisi & tim: dropdown divisi + titik tiga (Ganti nama, Tambah divisi) + SPV dalam satu kartu; Tambah/Atur board sebaris dengan nama tim.
> (4) **Kelas CSS `ad-*` diganti `dv-*` (semua lebar):** pemblokir iklan (EasyList, bawaan Brave) menyembunyikan `.ad-link`, `.ad-card`, `.ad-table`, `#ad-new`, sehingga tautan Atur board hilang di Brave. **Jangan memakai awalan `ad-`/`ads-` untuk kelas atau id.** Tanpa perubahan database.
> **22 Des 2026 siang, Semua tim di HP (masukan pemilik proyek):** hanya ≤ 720px. Judul, keterangan, tiga tombol tampilan, "Hanya yang perlu perhatian", dan dropdown divisi menjadi satu baris: **Saring** · dropdown tampilan · "N tim" (`AllTeamsPage.js`).
> Isi Saring mengikuti tampilan (Ringkas: perlu perhatian, divisi, nama tim; Timeline: tim, orang; Kalender: tim); saringan Timeline dipindah dari lembar Atur tampilan (prop `activeFilters` di `Timeline` dihapus, state di halaman). Buka board sebaris dengan nama tim.
> Panah ganti tim di judul header disembunyikan di HP (tab board sudah ada di bawahnya) dan judul boleh dua baris supaya tidak terpotong. Saat perlu perhatian aktif, kolom tanpa hasil tidak tampil di HP. Desktop: tampilan tetap; saringan tim dari Timeline tidak lagi ikut diam-diam ke Kalender. Tanpa perubahan database.
> **23 Des 2026, menu akun › Hubungkan ke Claude (permintaan pemilik proyek):** pop-up `ConnectClaude` (`src/components/ConnectClaude.js`; semua peran, desktop dan HP): alamat konektor + **Salin link**, tiga langkah
> singkat, **Lihat video tutorial** (`CLAUDE_VIDEO` di `src/lib/videos.js`, file di repo `public/video/hubungkan-claude.mp4`, diputar `VideoGuide` lewat `<video>`), tautan Aplikasi terhubung (`/oauth/izin`). `MCP_URL` di `config.js` hanya terisi bila
> ref proyek Supabase ada di `MCP_PROJECTS` (sekarang proyek dev saja), jadi menunya **tidak tampil di production** sampai konektor dipasang di sana dan ref production ditambahkan. Mode uji coba: alamat contoh.
> **24 Des 2026, konektor Claude tahap 2 (pilihan pemilik proyek: tool 1, 2, 3, 14):** `supabase/functions/mcp/tulis.ts` = `info_board` (baca) + **`tambah_komentar`, `tandai_subtask`, `pindah_kartu`** (kartu board tim dan tugas pribadi, bukan task Desain).
> Dua langkah: tanpa `disetujui` hanya ringkasan (`perlu_persetujuan`), baru ditulis saat `disetujui: true`. Tetap token pegawai + RLS + trigger; `subtaskPenahan()` di `logika.ts` = `moveBlockers()`. Kartu bantuan ke kolom selesai diarahkan ke aplikasi (link hasil). Tidak ada tool hapus,
> tutup, akun, atau pengaturan board. Teks `/oauth/izin`, Hubungkan ke Claude, dan Panduan tidak lagi menulis "hanya membaca" (video tutorial menyusul setelah lolos uji). `server.ts` mengirim logo Infarm (`icons`), tetapi Claude memakai favicon domain untuk konektor kustom.
> Edge Function di-deploy manual; tanpa perubahan `schema.sql`.
> **24 Des 2026 siang, konektor Claude tahap 3 (pilihan pemilik proyek: tool A–L, total 26 tools):** `kartu.ts` = `buat_kartu`, `ubah_kartu`, `tambah_subtask`, `ubah_subtask`, `buat_tugas_pribadi`, `minta_bantuan_desain`;
> `desain.ts` = `tentukan_pic_desain`, `pindah_task_desain`, `checklist_desain`; `info.ts` (baca) = `panduan_aplikasi`, `riwayat_perubahan` (lintas kartu lewat `audit_pekerjaan()`, hanya SPV/Direksi/Admin), `kinerja_orang` (`hitungKinerja()` di `logika.ts` = `people.js`).
> Tetap dua langkah, token pegawai + RLS; pembuatan yang terulang dalam 2 menit tidak ganda. Yang tidak disediakan: hapus/arsip/tutup kartu, lampiran, akun, pengaturan board. **`panduan.ts` dibuat otomatis dari `SECTIONS` di `GuidePage.js`: setiap teks Panduan berubah,
> jalankan `node scripts/buat-panduan-mcp.js`** lalu deploy ulang function. Peringatan "Melewati tahap"/"mundur" di `pindah_kartu` kini dihitung dari tahap aktif dan tidak muncul saat ke Tertahan. Tanpa perubahan `schema.sql`.
> **Belum:** keputusan memindah board Desain ke mesin board umum (tabel `cards`; sekarang tetap tabel `tasks`); pindah ke production ("nanti dulu").
> **28 Des 2026, Dari Infarm 360 (keputusan pemilik proyek 24 Des 2026):** Tugas saya menampilkan pengingat penilaian 360 (`src/components/Infarm360.js`, `src/data/infarm360.js`)
> dari tabel `infarm360_tasks`, yang diisi website Infarm 360 lewat Edge Function `supabase/functions/terima-infarm360/` → `terima_infarm360()` (kiriman = keadaan lengkap, bukan perubahan).
> **Hanya jumlah penilaian + jumlah terkirim (kemajuan "1 dari 7 selesai", pemilik 28 Des 2026) + deadline + selesai**: jangan tambah nama yang dinilai atau skor.
> Layar mendengar `infarm360_ping` (bel tanpa data pribadi) lalu membaca baris sendiri; `infarm360_tasks` jangan masuk Realtime (kabar hapus memuat email). Tampil juga di Kalender Tugas saya
> (`calendarItemOf`), **tidak** di Timeline/Kalender board karena dilihat satu tim. **Hanya pemiliknya** yang bisa membaca (juga bukan Admin/Direksi/SPV): jangan masukkan ke
> Dashboard, Semua tim, Audit, notifikasi, atau konektor Claude, dan jangan dijadikan `cards` (kartu pribadi terlihat SPV/Direksi/Admin). Tanpa tombol selesai/hapus. Pasang: `docs/PANDUAN-INFARM-360.md`.

## Peran dan akses

**Peran v9 (8 Des 2026, menggantikan lima/tujuh peran sebelumnya).** Peran = tingkat akses; tim = keanggotaan board (`board_members`, access `anggota`/`tamu`).
Tim Desain = board slug `desain` (`boards.kind = 'desain'`, tanpa kolom/kartu; task tetap di tabel `tasks`). Mockup: Page 2 nomor 21–26.

| Peran (`team_members.role`) | Siapa | Bisa |
|---|---|---|
| Requester | divisi lain, tanpa login | Mengisi form request desain saja. |
| `anggota` (Anggota) | Denny, Arum, Prodev 1/2, Content Creator, … | Melihat dan mengerjakan tim tempat dia anggota (boleh > 1 tim) + Tugas saya. Tamu di board lain: lihat + komentar. |
| `spv` (SPV) | satu per divisi (`divisions.spv_email`) | Semua yang bisa dilakukan Admin, terbatas di divisinya: board, task desain (memulai task PIC lain, pulihkan, Audit), buat tim, atur board/kolom/template, anggota tim, tambah akun **Anggota** baru (`tambah_anggota_tim()`), aktif/nonaktif Anggota (`atur_aktif_anggota()`). Tidak melihat divisi lain (hanya status bantuan yang dimintanya). |
| `bod` (Direksi) | 1 akun | Melihat semua divisi, **tanpa mengubah apa pun** (RLS), kecuali tugas pribadinya dan board tempat ia anggota (11 Des 2026). Punya Tugas saya. |
| `admin` (Admin) | developer | Semua, termasuk divisi baru, akun SPV/Direksi/Admin (halaman Anggota), SPV tiap divisi. |

- Peran lama dipindah otomatis oleh `schema.sql`: `designer` → `anggota` + anggota board `desain`; `prodev` → `anggota` + anggota board `prodev`;
  `spv_desain` → `spv` + SPV divisi Marketing; `boards.role_default` dikosongkan. Constraint peran: `anggota, spv, bod, admin`.
- Fungsi SQL: `is_spv_of(divisi)`, `in_team(slug)`, `leads_team(slug)` (admin/SPV divisinya), `can_see_design()` (Direksi/leads/anggota desain), `can_edit_design()`,
  `is_design_lead()` (= leads_team('desain')), `can_see_prodev()`/`can_edit_prodev()` (sama, untuk `prodev`), `board_access()` (admin/SPV divisi/anggota = edit, tamu = comment, Direksi = view).
  Padanan JS `src/lib/roles.js`; akun dilengkapi `withAccess(member, boards, divisions)` di `TeamLayout` (tim + divisi SPV) dan `localAccess()` di mode uji coba.
- Halaman pertama (`homePath`, diubah 10 Des 2026): SPV/Direksi/Admin `/tim/dashboard`; Anggota langsung ke board timnya (Desain `/tim`, tim lain `/tim/board/:slug`; beberapa tim = board terakhir di menu Kanban; tanpa tim `/tim/tugas`). Menu Admin untuk SPV bernama "Admin divisi" (Divisi & tim · Atur board · Audit bila timnya Desain).
- Anggota beberapa tim: Tugas saya punya label warna tim + filter "Semua timku · …"; Kanban satu tim, tim terakhir diingat (`infarm_last_<menu>_<email>`).
- Pilihan PIC board desain = anggota board `desain`; PIC board umum = anggota board itu (bukan tamu/SPV/admin).
- Header: "Infarm Task Manager · <peran/divisi/tim>" untuk semua peran.

- Aturan peran ada di dua tempat yang harus selalu sama: SQL (`my_role()`, `can_see_design()`, `can_edit_design()`, `is_design_lead()`, `can_see_prodev()`, `is_admin()`) dan `src/lib/roles.js` (menu, halaman, tombol). Database yang menegakkan.
- Halaman yang tidak diizinkan menampilkan "tidak tersedia untuk peranmu".
- Salin & buka form dan banner request baru hanya di halaman desain. Export CSV: board Desain (17 kolom), Kinerja tiap tim, board tim, dan Dashboard (format gabungan, 10 Des 2026).
- Hanya email di daftar anggota (tabel `team_members`, dikelola admin) yang bisa masuk. Akun Google lain ditolak dengan pesan jelas.
- Board, checklist, riwayat, dan waktu kerja **dikunci di database** (RLS), bukan hanya disembunyikan di UI. Requester (`anon`) hanya boleh `INSERT` request dan meng-upload lampiran; tidak boleh membaca apa pun.
- "Admin" di aturan board desain di bawah (mulai task milik PIC lain, pulihkan task terhapus) berarti SPV divisi Marketing atau admin (`is_design_lead`).

## Alur kerja (v8)

1. **Form request** (`/`): nama, divisi, judul, kategori, deadline, brief (task secara keseluruhan), link referensi, dan **lampiran maks 5 file**:
   - Gambar JPG/PNG/WEBP: dikompres otomatis (maks 1600px) + dibuatkan **thumbnail kecil** (±320px) untuk kartu, supaya board tidak memboroskan kuota transfer.
   - PDF: maks **5 MB** per file, tampil sebagai ikon + nama file.
   - Setelah terkirim: halaman "Request sudah masuk" (ringkasan isian dari form + pratinjau foto yang bisa diperbesar dan digeser, PDF bisa dibuka; diambil dari file di perangkat requester, bukan diunduh ulang). Tidak ada link ke progres.
2. **Notifikasi request baru** (di dalam web, **tanpa lonceng**):
   - **Banner hijau tetap** di atas board: "2 request baru masuk · Lihat". Tidak hilang sendiri sampai diklik.
   - **Kartu baru disorot**: badge "Baru" + garis tepi berkedip halus sampai detailnya dibuka.
   - Status "sudah dilihat" dicatat **per akun** (Denny melihat tidak menghilangkan tanda untuk Arum).
   - "Baru" = task di kolom Request yang belum pernah dibuka akun itu (`task_reads`). Banner menampilkan yang masuk setelah "Lihat" terakhir diklik (waktu klik disimpan per akun di localStorage `infarm_banner_seen_<email>`).
   - Board mengambil ulang data tiap 60 detik selama tab terlihat, sebagai cadangan bila Realtime terputus.
3. **Kolom Kanban: Request → On Progress → Delay → Finish** (tidak ada Todo).
   - **Request:** PIC ditentukan di sini (diubah 2 Nov 2026). Kartu tanpa PIC punya tombol nama desainer (**Arum** / **Denny**): klik = jadi PIC, kartu **tetap di Request**. PIC bisa diganti selama masih di Request (tombol "Ganti PIC ke …" di kartu, pilihan PIC di detail).
   - **Mulai kerjakan** (Request → On Progress, juga geser kartu / "Pindah ke…"): **hanya akun PIC itu sendiri atau admin**. Akun lain melihat tombol nonaktif + "Hanya <PIC> (PIC) atau admin yang bisa memulai task ini." Desainer yang memindah task tanpa PIC otomatis menjadi PIC; admin memilih PIC di dialog. Dikunci di database (`bukan_pic` di `tasks_before_update`; perubahan dari SQL Editor tidak dibatasi).
   - **On Progress:** sedang dikerjakan; waktu kerja berjalan.
   - **Delay:** ditunda **manual** karena menunggu sesuatu (mis. bahan dari requester). Waktu kerja berhenti selama di Delay.
   - **Finish:** **link hasil opsional** (sejak 2 Nov 2026). Waktu kerja berhenti.
   - **Terlambat** (lewat deadline) bukan kolom: badge merah di kolom mana pun kecuali Finish.
   - **Urutan kartu:** deadline terdekat paling atas (Request, On Progress, Delay). Finish: yang terakhir selesai paling atas.
   - **10 kartu per halaman di setiap kolom** (4 Nov 2026, `PAGE_SIZE` di `BoardPage.js`). Kolom berisi > 10 kartu: tombol ‹ › di bawah kartu ke-10 + "1–10 dari 23 · Halaman 1 dari 3". Angka di kepala kolom tetap total. Halaman tiap kolom berdiri sendiri; kembali ke halaman 1 saat cari/filter berubah; banner "Lihat" membuka Request halaman 1. Setelah memindah kartu (geser, "Pindah ke…", "Mulai kerjakan"), kolom tujuan otomatis membuka halaman tempat kartu itu berada. Desktop: tiap kolom setinggi layar dan bisa di-scroll sendiri.
4. **Pindah kolom maju dan mundur** lewat **geser kartu** (desktop) dan tombol **"Pindah ke…"** (desktop dan HP):
   - Dari Request ke kolom lain: hanya PIC atau admin (lihat di atas).
   - Ke Finish: dialog link hasil (opsional).
   - Finish → On Progress/Delay = **revisi**; waktu kerja melanjutkan total sebelumnya.
   - Ke Request: **PIC tetap**; waktu yang sudah tercatat tetap disimpan.
5. **Kerja bersama:** satu task bisa dikerjakan Denny dan Arum. PIC tetap satu (penanggung jawab: pindah kolom, isi link hasil). Tim membagi **checklist** di detail task; tiap item punya pengerja (`assignee`). Tidak ada link per item checklist; link referensi per task.
6. **Waktu (time tracking), diubah 2 Nov 2026:**
   - Dimulai saat **request masuk** dan berhenti saat **Finish**. Dicatat **per kolom**: berapa lama di Request (menunggu diambil), di On Progress (dikerjakan), dan di Delay, plus **total**.
   - Hanya **jam kerja Senin–Jumat 08.00–17.00 WIB** yang dihitung.
   - Revisi (Finish → kolom lain) membuka waktu lagi dan menambah ke total. Kembali ke Request menambah waktu Request.
   - Format tampilan (`fmtDuration`): 1 hari = 9 jam kerja. "5 menit", "4 jam 25 menit", "1 hari" (tepat 9 jam), "1 hari 3 jam 25 menit" (lengkap, bagian 0 tidak ditulis). CSV tetap menit.
   - Kartu: total (berjalan, hijau bila belum Finish). Detail: rincian Di Request · Di On Progress · Di Delay · Total. Export CSV: keempat angka dalam menit.
   - Analitik "rata-rata pengerjaan" memakai waktu di On Progress. Task bersama: durasi dihitung untuk PIC **dan** setiap pengerja checklist.
   - Hari libur nasional belum diperhitungkan (bisa ditambah daftar libur nanti).
7. **Lampiran dipindah ke Google Drive 30 hari setelah Finish** (18 Nov 2026; sebelumnya dihapus begitu saja; `ATTACHMENT_RETENTION_DAYS` di `config.js` = `RETENTION_DAYS` di Edge Function). Juga 30 hari setelah task diarsipkan. Task tidak pernah dihapus.
   - Urutan per task (aman bila gagal di tengah): (a) Apps Script `supabase/apps-script/arsip-drive.gs` (Web app milik akun pemilik folder, tanpa trigger) menyalin foto ukuran penuh + PDF ke `<folder induk>/<YYYY-MM>/<tanggal selesai> · <judul> (<requester>, <divisi>)` (subfolder dikenali dari ID task di deskripsi folder; file yang sudah ada dilewati); (b) satu update task: `reference_links` + `{label: "Lampiran (Google Drive)", arsip: true, files: N}`, `attachments = []`, `attachments_deleted_at` (hanya bila `updated_at` belum berubah); (c) baru hapus foto, thumbnail, PDF dari Storage. Gagal di (a)/(b) = tidak ada yang dihapus, dicoba lagi besok. Sisa file setelah (c) gagal + file yatim (folder Storage tanpa task, > 1 hari) dibersihkan di jalan berikutnya.
   - Pengaman: Apps Script memeriksa `ARSIP_TOKEN` (Script Properties = Supabase Secret); tanpa `ARSIP_URL`/`ARSIP_TOKEN` petugas tidak menghapus lampiran apa pun. Maks 15 task per malam; pekerjaan berjalan di latar (`EdgeRuntime.waitUntil`), hasil di Logs `hapus-lampiran {...}`.
   - Task direvisi sebelum 30 hari: hitungan mulai lagi dari Finish berikutnya. Lampiran baru setelah dipindah mengosongkan lagi `attachments_deleted_at` (trigger) dan nanti masuk ke subfolder Drive yang sama.
   - Mode uji: body `{"uji": true}` (Cron sementara `uji-arsip-drive`) → hanya task berjudul `[TESTING]…`, tanpa bersih-bersih.
   - Tampilan: sebelum dipindah, kartu "Lampiran dipindah ke Google Drive 10 Desember 2026" (`attachmentsDeleteDate`); sesudah, kartu "Lampiran ada di Google Drive (N file)", detail "N lampiran dipindah ke Google Drive pada …" + link folder, Link referensi berlabel (`driveLink` di `taskModel.js`, `LinkList`). Riwayat `lampiran_dihapus` + perubahan `reference_links` tampil "memindah lampiran ke Google Drive" (`changes.js`).
   - Mekanisme: Supabase Edge Function `supabase/functions/hapus-lampiran/index.ts` (Verify JWT dimatikan; function sendiri hanya melayani pemanggil yang membawa secret key, Cron memakai "Add secret key") dijalankan Supabase Cron `hapus-lampiran-harian` setiap hari 18.00 UTC (01.00 WIB). Dipasang manual: `docs/PANDUAN-ARSIP-DRIVE.md` (Apps Script, secrets, uji) dan `docs/PANDUAN-SUPABASE.md` bagian 7.
8. **Detail task = pop-up mengambang** di tengah layar (HP: layar penuh), dibuka dengan klik kartu.
   - Kanan atas: ikon **hijau Edit**, **merah Hapus** (dengan konfirmasi), **abu-abu Tutup**.
   - Isi: info request, lampiran, link referensi, checklist per orang, link hasil, waktu kerja, riwayat task, aksi pindah kolom.
   - Pratinjau foto (lightbox) bisa digeser antar foto: tombol kiri/kanan, panah keyboard, geser jari di HP, thumbnail di bawah, penghitung "2 / 4". Escape menutup pratinjau saja, pop-up detail tetap terbuka.
   - Hanya tim desain/admin yang bisa mengedit isi request.
9. **Hapus = arsip** (soft delete). Task hilang dari board, tetap ada di database beserta riwayatnya; admin bisa memulihkan.
10. **Audit / riwayat perubahan:** semua perubahan dicatat otomatis oleh database beserta **akun Google pelakunya**: dibuat, edit field, pindah kolom, ganti PIC, checklist, lampiran, link hasil, hapus/pulihkan, dan penghapusan lampiran otomatis (pelaku "sistem"). Riwayat tidak bisa diubah atau dihapus siapa pun. Tampil di detail task; halaman audit lengkap untuk admin.
11. **Pencarian** di bagian paling atas board (search bar di header hijau): judul, brief, nama requester, dan divisi; tidak peka huruf besar/kecil, cocok sebagian. Saat mencari (≥2 huruf) board juga mencari ke database (`searchTasks`) sehingga task Finish lama yang tidak dimuat tetap ketemu (label "Dari arsip lama"); hasil Finish saat mencari tidak dibatasi 30 hari.
12. **Analitik per orang:** task selesai, persen tepat waktu, rata-rata waktu kerja per task (On Progress), rata-rata menunggu dikerjakan (Request sampai On Progress), jumlah masuk Delay. Bisa dibandingkan dengan **minggu lalu** atau **bulan lalu** (naik/turun ditampilkan, hijau = membaik, merah = memburuk).
    - **Pilih tanggal** (16 Nov 2026, untuk laporan mingguan): tombol ketiga membuka panel pilihan cepat (Minggu lalu = Senin–Minggu lalu, 7 hari terakhir, 2 minggu terakhir, Bulan lalu, 30 hari terakhir) + Dari/Sampai tanggal. Dibandingkan dengan rentang sama panjang tepat sebelumnya ("periode sebelumnya"). Grafik per hari bila ≤ 31 hari, per 7 hari bila lebih; maks 1 tahun. Rentang disimpan di URL (`/tim/analitik?dari=2026-11-09&sampai=2026-11-15`; `?periode=bulan` untuk Bulan ini) supaya link laporan bisa dibagikan. Untuk rentang pilihan, task di rentang itu juga diambil dari database (`listTasksBetween`) karena board hanya memuat 500 Finish terbaru.
    - **Cetak / simpan PDF** (diubah 17 Nov 2026, mockup artboard 15): tombol di Analitik (atau Ctrl+P). CSS `@media print` + elemen `print-only` (hanya di kertas) / `no-print` / `screen-hide` (disembunyikan di layar, tampil saat cetak). Header, tab, banner, tombol, tooltip disembunyikan; warna grafik ikut tercetak (`print-color-adjust: exact`); A4 lanskap, `zoom` 0.64 (grafik dipendekkan khusus cetak supaya ada ruang cadangan ±25% di halaman 1 untuk perbedaan huruf antar-browser; tabel selalu mulai di halaman baru). Halaman 1: **kop** (logo Infarm kiri atas, judul + rentang + pembanding, kanan "INFARM.ID · Tim Desain" + tanggal cetak; hanya di halaman pertama) → ringkasan → kinerja tiap desainer (5 angka sebaris, angka di atas setiap batang selalu tampil) → **Perbandingan antar desainer** sebagai satu blok (`compare-block`, pindah halaman utuh bila tidak muat): kiri grafik garis (titik + angka tiap hari), kanan Ketepatan waktu lalu Rata-rata waktu per task. Berikutnya kategori/divisi dan **tabel "Daftar task selesai"** (`FinishedTable`, print-only, urut tanggal selesai, kolom No · Selesai · Judul · Kategori · Requester (divisi) · PIC · Bersama · Deadline · Ketepatan · Pengerjaan · Total waktu · Link hasil, baris total; judul kolom diulang tiap halaman). Nomor halaman = header/footer bawaan browser. Nama file PDF = "Laporan analitik tim desain <rentang>".
    - Periode: **Minggu ini** · **Bulan ini** · **Pilih tanggal** (`lib/periods.js`, diubah 2 Nov 2026). Selalu periode penuh vs periode penuh tepat sebelumnya: Minggu ini 2–8 Nov vs 26 Okt – 1 Nov; Bulan ini 1–30 Nov vs 1–31 Okt. Minggu = Senin–Minggu, bulan = kalender. Karena periode ini masih berjalan, tampil keterangan "periode masih berjalan, hari ke-n dari 7/30".
    - Urutan halaman (5 Nov 2026): periode → ringkasan tim → **"Kinerja tiap desainer"** (kartu per orang) → **"Perbandingan antar desainer"** → per kategori/divisi.
    - Kartu per orang: grafik batang task selesai per hari (minggu) atau per minggu (bulan), periode ini vs pembanding, dengan sumbu angka, angka di atas batang, dan ikon (i) penjelasan di tiap angka.
    - Perbandingan antar desainer: (1) grafik garis task selesai per hari, satu garis per desainer (garis ke-2 putus-putus), 7 titik / 28–31 titik, hari yang belum lewat tidak digambar; (2) ketepatan waktu, batang horizontal 0–100%; (3) rata-rata waktu per task, batang horizontal bertumpuk Menunggu dikerjakan + Pengerjaan + Ditunda (jam kerja).
    - **Semua rata-rata waktu (pengerjaan, menunggu dikerjakan, ditunda) dihitung dari task yang selesai di periode itu**, jadi bagian batang bertumpuk bisa dijumlah.
    - **Tooltip** di semua grafik dan ikon (i): hover/fokus keyboard (desktop), ketuk (HP). Isi tooltip batang: tanggal, periode ini vs pembanding, selisih, judul task (maks 5 + "N lainnya").
13. **Halaman Anggota (admin):** tambah Gmail + nama + peran + warna; ubah peran/warna; nonaktifkan (langsung tidak bisa masuk); hapus hanya untuk anggota nonaktif. Akun sendiri tidak bisa diturunkan/dinonaktifkan dari UI, dan database menolak bila tidak tersisa admin aktif (`team_members_admin_guard`, pesan `admin_terakhir`). Nama tidak bisa diubah (dipakai sebagai PIC).
14. **Edit lampiran oleh tim:** di pop-up detail ("Tambah lampiran", ikon hapus per file dengan konfirmasi). Batas tetap 5 file; file dihapus juga dari Storage; tercatat di riwayat.

## Struktur link (v8)

| Path | Untuk | Isi |
|---|---|---|
| `/` | requester | Form request, lalu "Request sudah masuk" |
| `/request` | requester | Link lama: dialihkan ke `/` (juga `/#/request`) |
| `/tim` | tim + admin | Login Google, lalu board Kanban |
| `/tim/task/:id` | tim + admin | Board dengan pop-up detail task terbuka (deep link) |
| `/tim/analitik` | tim + admin | Analitik per orang + perbandingan periode |
| `/tim/audit` | Admin, Direksi (lihat saja), SPV (divisinya) | Audit semua tim (14 Des 2026): Pekerjaan (task Desain + kartu, perlu dicek), Pengaturan (akun, divisi, board), Task dan kartu terhapus (pulihkan) |
| `/tim/anggota` | admin | Kelola email yang boleh login dan perannya |
| `/tim/dashboard/divisi/:div` | yang melihat tim di divisi itu | Dashboard divisi (14 Des 2026): kartu per tim, aliran kerja, dumbbell, ritme harian, pegawai divisi, perlu perhatian |
| `/tim/dashboard` | BOD, admin (semua divisi), SPV (divisinya) | Semua tim (per divisi | tim) + angka Prodev/Desain bila terlihat, Perlu perhatian, Launching terbaru, Kinerja per orang |
| `/tim/panduan` | semua anggota | Panduan penggunaan lengkap, disaring per peran ("Semua peran" untuk semuanya), cetak / simpan PDF |
| `/tim/analitik-tim/:slug` | anggota board, SPV divisinya, BOD, admin | Analitik tim board umum (Prodev: launching; tim lain: selesai) |
| `/tim/pengembangan(/*)` | - | Dihapus 8 Des 2026 malam, dialihkan ke `/tim/board/prodev` |
| `/tim/kanban-semua` | BOD, admin | Kanban semua tim dalam satu halaman: ringkas Desain (4 kolom, 2 kartu teratas) + Prodev (jumlah per kondisi, 4 produk paling lama di tahapnya), "Hanya yang perlu perhatian" |
| `/tim/analitik-prodev` | - | Dialihkan ke `/tim/analitik-tim/prodev`. Isi analitik Prodev: Minggu ini/Bulan ini/Pilih tanggal vs sebelumnya (sama dengan Desain, `RangePanel`; URL `?periode=minggu` atau `?dari=&sampai=`, bawaan Bulan ini; Tahun ini dihapus 9 Des 2026); launching, lama pengembangan, tepat target, tertahan, produk baru; hari per tahap; launching per bulan; kinerja tiap PIC; per kategori |
| `/tim/tugas` | semua anggota | Tugas saya: kartu, subtask, task desain milik akun ini dari semua board (Terlambat/Hari ini/7 hari/Nanti), bantuan yang diminta, komentar baru |
| `/tim/board/:slug` (+ `/kartu/:id`) | sesuai `board_access` | Board umum: chip per kelompok status, filter, Board/List (`?tampilan=list`), detail kartu, arsip |
| `/tim/desain-uji` (+ `/task/:id`) | yang boleh melihat Desain | Desain (uji coba): tampilan baru atas data task Desain yang sama |
| `/tim/board/:slug/kartu/:id/minta-desain` | edit di board itu (fitur bantuan aktif) | Form request desain untuk bantuan dari kartu; kembali ke kartu setelah kirim |
| `/tim/divisi` | admin, SPV (divisinya) | Divisi, SPV divisi (admin), tim per divisi, tim baru, anggota + centang tim, Anggota baru, aktif/nonaktif |
| `/tim/atur-board(/:slug)` | admin, SPV (divisinya) | Pengaturan board: info, kolom, kategori kartu (+ subtask per tahap, wajib/tidak), fitur, anggota/tamu, hapus board kosong |
| `/oauth/izin` | pegawai (login Gmail) | Persetujuan akses Claude (konektor MCP, `?authorization_id=`); tanpa parameter = Aplikasi terhubung (cabut akses) |
| `/tim/katalog(/*)` | - | Dihapus 8 Des 2026, dialihkan ke `/tim/board/prodev` |

Pakai React Router (path asli) + rewrite di `vercel.json`.

## Tech stack

- React 18 (function component + Hooks), JavaScript/JSX, tanpa TypeScript
- Create React App (`react-scripts` 5.0.1)
- React Router 6 (path asli; rewrite SPA di `vercel.json`)
- Ikon: `lucide-react` (sesuai design system Infarm)
- Styling: `src/styles.css` dengan CSS variables dari design system Infarm (brand-primary `#00843b`, brand-surface `#f5ffef`, soil `#6b4e3d`, cream `#ede3d0`, Montserrat untuk heading, Geist untuk teks). Breakpoint HP: 720px.
- Penyimpanan: **Supabase** (`@supabase/supabase-js`) bila `REACT_APP_SUPABASE_URL` + key diatur; kalau tidak, **mode uji coba** `localStorage`. Pemilihan otomatis di `src/data/taskStore.js`.
- Login: **Supabase Auth (Google)**. Mode uji coba: akun tiruan (`LOCAL_MEMBERS` di `config.js`).
- Geser kartu: **HTML5 drag and drop bawaan** (tanpa pustaka), hanya desktop dengan mouse. HP, layar sentuh, dan keyboard memakai tombol "Pindah ke…".
- Pindah lampiran ke Google Drive: Supabase Edge Function `hapus-lampiran` (Deno) + Supabase Cron harian + Google Apps Script (Web app). File Storage dihapus lewat Storage API, bukan `delete from storage.objects`. Kode function ada di repo tetapi di-deploy manual lewat dashboard (tidak ada CI Supabase).
- `api/request.js`: Vercel Serverless Function lama untuk Google Apps Script. Tidak dipakai frontend dan tidak menyimpan data.

## Perintah

```bash
npm install
npm start        # dev server CRA (http://localhost:3000)
npm run build    # build produksi ke /build (CI=true: warning ESLint dianggap error)
```

Environment variable (atur di Vercel → Settings → Environment Variables):

- `REACT_APP_SUPABASE_URL`, `REACT_APP_SUPABASE_PUBLISHABLE_KEY` (atau `REACT_APP_SUPABASE_ANON_KEY`): koneksi Supabase. Keduanya aman di browser. Jangan pernah memakai secret/service_role key di frontend.
- Login Google: Client ID/Secret diatur di Supabase → Authentication → Sign In / Providers → Google (bukan di Vercel). Bila Google Cloud dalam mode **Testing**, setiap Gmail anggota juga harus ada di **Test users** (kecuali pemilik proyek Google Cloud); bila **In production**, tidak perlu. Tombol Publish butuh homepage + privacy policy URL.
- Anggota tim: `supabase/anggota-awal.sql` (sekali), lalu tabel `team_members`.

Langkah menyiapkan Supabase untuk pemilik proyek: `docs/PANDUAN-SUPABASE.md`.

Belum ada test otomatis di repo. Uji manual minimal v8: kirim request dengan 2 foto + 1 PDF + link; banner dan badge "Baru" muncul di board; Ambil lewat tombol Arum/Denny; checklist dibagi dua orang; geser ke Delay (waktu berhenti) lalu kembali; Finish (wajib link); revisi dari Finish; cek riwayat dan audit; cek tampilan HP (lebar 390px). Tahap 2: tambah/nonaktifkan/hapus anggota; hapus task lalu pulihkan di Audit; tambah/hapus lampiran dari detail; analitik Minggu ini vs minggu lalu. 2 Nov 2026: tentukan PIC (tetap di Request), akun lain tidak bisa memulai, PIC memulai; Finish tanpa link; cari brief/requester/divisi.

## Model data (v8)

```js
// tasks: 1 baris = 1 request desain
{
  id, title, category, division, requesterName, description, dueDate: "YYYY-MM-DD",
  status: "request" | "on_progress" | "delay" | "finish",
  pic: string | null,                    // wajib selain status request
  delayReason: string | null,            // opsional, diisi saat pindah ke Delay
  attachments: [{ id, name, size, type: "image" | "pdf", path, url, thumbPath?, thumbUrl? }],  // maks 5
  referenceLinks: [{ id, url }],
  resultLinks: [{ id, url }],            // opsional (dulu wajib saat finish)
  checklist: [{ id, text, done, assignee, doneAt, position }],   // tabel task_checklist
  workSessions: [{ status: "request" | "on_progress" | "delay", startedAt, endedAt }],  // sesi waktu per kolom (lib/worktime.js: stageMinutes)
  createdAt, startedAt, finishedAt, attachmentsDeletedAt, deletedAt, updatedAt,
}
```

Tabel Supabase v8:

- `tasks`: kolom di atas (snake_case). Constraint: `tasks_pic_wajib` (`tasks_link_hasil_wajib` dihapus 2 Nov 2026). `deleted_at`/`deleted_by` untuk arsip.
- `task_checklist`: 1 baris per item (sudah ada di v7).
- `work_sessions`: `task_id`, `status` (kolom: request/on_progress/delay), `started_at`, `ended_at` (null = sedang berjalan). Request baru membuka sesi `request`; setiap pindah kolom menutup sesi lama dan membuka sesi kolom baru; Finish hanya menutup. Menit dihitung hanya jam kerja Senin–Jumat 08.00–17.00 WIB (`work_minutes()` di SQL = `workMinutesBetween()` di JS). `schema.sql` melengkapi data lama sekali (waktu Request = `created_at` sampai `started_at`).
- `task_history`: audit, ditulis trigger database. `actor_email`, `actor_name` (requester: nama dari form; otomatis: "sistem"), `action`, `changes [{field, before, after}]`. Tidak ada izin UPDATE/DELETE untuk siapa pun.
- `task_reads`: `task_id`, `member_email`, `read_at` (badge "Baru" per akun).
- `team_members`: `email` (Gmail), `name`, `avatar_url` (alamat foto Google, 12 Des 2026), `tour_seen_at` (sambutan tur sudah dilihat, 14 Des 2026), `role: "designer" | "spv_desain" | "prodev" | "bod" | "admin"` (constraint `team_members_role_check`), `active`, `color`. Tim diturunkan dari peran (`roleTeam`), bukan kolom. Constraint trigger `team_members_admin_guard` (deferred): minimal satu admin aktif harus tersisa.
- `prodev_projects` (MD-2): 1 baris = 1 produk yang dikembangkan. `name`, `category`, `requested_by`, `target_date`, `pic` (nama anggota Prodev), `stages` (jsonb daftar teks, 1–30, bebas per produk), `current_stage` (harus ada di `stages`), `condition` (berjalan/tertahan/selesai/batal), `stage_since` (sejak kapan di tahap ini), `created_by`, `deleted_at`/`deleted_by` (hapus = arsip).
- `prodev_updates` (MD-2): perjalanan produk, tidak bisa diubah/dihapus. `kind`: `update` (ditulis Prodev: tahap, kondisi, catatan, link, `internal`) atau `dibuat`/`diubah` (+ `changes`)/`dihapus`/`dipulihkan` (ditulis trigger). Penulis (`author_email`, `author_name`) selalu diisi trigger. Update menggeser `current_stage`/`condition` proyek (trigger `prodev_updates_after_insert`, penanda `infarm.prodev_sync` supaya tidak tercatat dua kali). Ditolak: tahap di luar `stages` (`tahap_tidak_ada`), update tanpa isi dan tanpa perubahan (`update_kosong`), produk terarsip (`proyek_terhapus`).
- `catalog_products` (MD-3): produk induk. `name` (nama produk panjang; hasil impor sementara = SKU induk, dirapikan Tim Prodev), `parent_code` (**SKU induk** = Kategori-SKU dari kode Kategori-SKU-Varian, mis. `NT-GUANO`; opsional, unik, huruf besar; benih BCA memakai kode lengkap karena tiap varietas satu produk), `category`, `status` (aktif/akan_launching/tidak_diproduksi), `origin` (lama/pengembangan), `project_id` (unik, produk Pengembangan asalnya), `knowledge` (jsonb: 13 bagian, kunci `ringkasan, deskripsi, manfaat, keunggulan, cara_pakai, komposisi, sasaran, peringatan, penyimpanan, izin, faq, pelengkap, materi`; bagian kosong dibuang trigger), `deleted_at` (hapus = arsip). Satu bagian diubah lewat `katalog_isi_bagian()` supaya tidak menimpa bagian lain; produk + SKU sekaligus lewat `katalog_tambah_produk(name, parent_code, category, status, skus)` (SKU induk diusulkan otomatis dari SKU pertama di dialog).
- `catalog_skus` (MD-3): `code` (huruf besar, unik di seluruh katalog dan Pengembangan), `product_id` (katalog) atau hanya `project_id` (masih disiapkan di Pengembangan), `name` (judul toko), `size` (**varian/isi** = bagian terakhir kode), `packaging`, `barcode`, `status` (aktif/tidak_aktif). Tabel SKU di Katalog hanya menampilkan kode (nama di tooltip). Hapus SKU = hapus baris (tercatat).
- `catalog_history` (MD-3): riwayat katalog ditulis trigger (dibuat, diterbitkan, diubah per field/bagian, dihapus, sku_ditambah/diubah/dihapus); SKU yang masih di Pengembangan tercatat di `prodev_updates` (`diubah`, field `sku`). `terbitkan_ke_katalog(project)`: hanya produk berkondisi Selesai dengan ≥1 SKU, sekali saja; membuat produk induk (status Akan launching), memindah SKU, mencatat `diterbitkan` di perjalanan.
- RLS Prodev: baca `can_see_prodev()` (Prodev, BOD, admin; update `internal` hanya `can_see_prodev_internal()`, sekarang sama, dipisah untuk akses tim lain nanti); tulis `can_edit_prodev()` (Prodev, admin). Tim Desain tidak membaca apa pun.
- Storage bucket `references`: `<id task>/<file>` untuk foto, thumbnail, dan PDF (maks 5 MB, JPG/PNG/WEBP/PDF).

Tidak ada migrasi v7 → v8: skema v7 tidak pernah dijalankan di database produksi (proyek Supabase dibuat baru untuk v8). `schema.sql` v8 ditulis untuk database baru dan aman dijalankan ulang.

Trigger database (sumber kebenaran; mode uji coba menirunya di `applyTransition` + `localStore.js`):
- `tasks_before_update`: task terarsip hanya bisa diubah admin atau sistem (tanpa email: Edge Function/SQL Editor); lampiran baru → `attachments_deleted_at` dikosongkan; keluar dari Request hanya oleh PIC/admin (`bukan_pic`); masuk On Progress pertama kali → `started_at`; masuk Finish → `finished_at`, keluar dari Finish → dikosongkan; selain Delay → `delay_reason` dikosongkan; arsip → `deleted_by`; task terarsip hanya bisa diubah admin.
- `tasks_after_write`: buka/tutup `work_sessions` per kolom, tulis `task_history` (`dibuat` oleh requester, `pic_ditentukan`/`pic_dilepas` (ganti PIC di Request), `diambil` (= mulai dikerjakan), `ditunda`, `dilanjutkan`, `selesai`, `revisi`, `dilepas`, `dipindah`, `diubah`, `dihapus`, `dipulihkan`, `lampiran_dihapus`).
- `checklist_after_write`: riwayat `checklist` (lewati bila task-nya dihapus permanen).

## Aturan tata letak UI (v8, acuan: mockup)

1. **Header hijau** (gradasi hijau Infarm): logo + judul kiri.
   - Tim: **search bar judul** di tengah; kanan: Salin & buka form (menyalin link form sekaligus membukanya di tab baru) · Export CSV (mengikuti halaman: Kanban = task sesuai filter/pencarian, Analitik = task yang masuk atau selesai di periode terpilih, halaman lain = semua; lewat `exportRef` di outlet context) · avatar akun (menu: nama, email, Keluar). HP: ikon cari + avatar; Salin link form dan Export CSV pindah ke menu akun.
   - Form request: hanya logo + judul, tanpa tombol.
2. **Banner request baru** tepat di bawah header (hanya bila ada yang belum dilihat akun ini).
3. **Urutan halaman tim:**
   - Kanban: tab Kanban · Analitik (admin: + Audit · Anggota) → 5 chip angka (Request, On Progress, Delay, Terlambat, Selesai 30 hari) → filter (tombol PIC "Arum (2)" · "Denny (1)", deadline; Board · Timeline · Kalender di kanan) → 4 kolom Kanban (HP: satu kolom, dipilih lewat tombol kolom).
   - HP: tab diganti **menu bawah** (Kanban · Analitik · Akun; admin: Kanban · Analitik · Admin).
   - Analitik: tab → periode → ringkasan tim → Kinerja tiap desainer → Perbandingan antar desainer → per kategori/divisi.
   - Di HP, chip angka jadi satu baris yang bisa digeser.
4. **Anatomi kartu:** badge (Baru / Terlambat) + deadline di kanan → judul → kategori · requester (divisi) → lampiran mini (maks 3 thumbnail + "+2", PDF sebagai ikon) → PIC + "bersama …" → waktu kerja → progres checklist → aksi (Request tanpa PIC: "Tentukan PIC" + tombol Arum/Denny; Request ber-PIC: "Mulai kerjakan" (PIC/admin) + "Ganti PIC ke …"; lainnya: "Pindah ke…").
5. **Detail pop-up:** maks 760px di tengah dengan latar redup (HP: layar penuh). Kanan atas: Edit (hijau), Hapus (merah), Tutup (abu-abu). Aksi pindah kolom di bawah.
6. **Desktop dan HP memakai komponen yang sama**; HP hanya beda ukuran sentuh (44px) dan susunan menumpuk. Dialog di HP muncul dari bawah dengan tombol utama di atas.
7. **Lebar konten:** halaman tim 1400px, form request 1040px (halaman terkirim 760px).
8. **Skala:** teks 13px, judul 15–18px, angka 20px; tombol 36px (HP 44px), CTA 42px (HP 48px), input 38px (HP 44px).
9. **Halaman kolom:** tombol ‹ › 36px (HP 44px), › hijau, nonaktif abu-abu; keterangan di tengah.
10. **Warna:** hijau Infarm untuk aksi utama dan status aktif; soil/cream untuk Arum dan label kategori; merah hanya untuk Terlambat/Hapus. Kolom: Request abu-abu · On Progress soil · Delay amber · Finish hijau. Lampiran di kartu: foto cream, PDF merah muda. Status selalu ada label teks, bukan hanya warna.

## Pola dan konvensi kode

- Komponen tidak pernah memanggil Supabase/localStorage langsung: baca lewat `useTasks()`, ubah lewat fungsi di `taskActions.js`.
- Kolom baru di task: tambah di `schema.sql` (tabel + `alter table ... add column if not exists`), `taskModel.js` (`normalizeTask`, `COLUMNS`), lalu UI. Audit ditulis oleh trigger, jadi kolom baru otomatis tercatat bila didaftarkan di fungsi pembanding riwayat.
- `Modal` bertumpuk (mis. konfirmasi di atas detail): Escape hanya menutup modal paling atas.
- Aksi dijalankan lewat `useAction(showToast)` → `run(() => aksi(...), "pesan sukses")`. Error otomatis jadi toast, dan data di layar tidak berubah.
- `taskStore` memperbarui cache hanya SETELAH penulisan berhasil.
- Desainer baru (v8): ditambah admin di halaman Anggota (tabel `team_members`), bukan di kode.
- Teks UI Bahasa Indonesia, sentence case, tanpa emoji (aturan design system Infarm). Status selalu ada label teks, bukan hanya warna.
- Link diketik tanpa `https://` tetap diterima: pakai `normalizeUrl`, dan input link memakai `type="text" inputMode="url"`.
- Waktu kerja: satu fungsi perhitungan jam kerja di SQL dan padanannya di JS (untuk angka berjalan di layar) harus selalu sama.

## Tahapan v8

- **Tahap 1 (sudah):** skema v8 + RLS + trigger, login Google + `team_members`, form `/` foto + PDF maks 5 + thumbnail, board 4 kolom (urut deadline), geser kartu + "Pindah ke…", tombol Arum/Denny di kartu Request, pop-up detail (Edit/Hapus/Tutup), checklist per orang, waktu kerja jam kerja, riwayat di detail, hapus = arsip, pencarian judul, filter Tugas saya/PIC/deadline, menu bawah HP.
- **Tahap 2 (sudah):** analitik per orang + pembanding minggu/bulan lalu, halaman Audit (admin, termasuk pulihkan task terhapus), halaman Anggota (admin), edit lampiran oleh tim.
- **Sudah ditarik dari tahap 3:** banner + kartu "Baru" per akun (`task_reads`).
- **Tahap 3:** lampiran dipindah ke Google Drive 30 hari setelah Finish (Edge Function + Cron terpasang 17 Nov 2026; Apps Script + secrets: `docs/PANDUAN-ARSIP-DRIVE.md`), (opsional, belum) halaman `/privasi` untuk Publish di Google.

## Dari v7 ke v8 (ringkasan perubahan)

| Bagian | v7 (sebelumnya) | v8 |
|---|---|---|
| Akses tim | PIN bersama (`team_*` RPC + `app_settings`) | Login Google + `team_members`, RLS `authenticated` |
| Requester | Halaman status publik `/` + edit `/request/:id/edit` | Hanya form `/`; tidak bisa melihat/mengedit |
| Kolom | Request, Todo, On Progress, Finish | Request, On Progress, Delay, Finish |
| Pindah kolom | Tombol per tahap | Geser kartu + "Pindah ke…" (maju/mundur) |
| Lampiran | Gambar saja, maks 6, hapus manual saat Finish | Gambar + PDF, maks 5, thumbnail, dipindah ke Google Drive 30 hari setelah Finish |
| Detail | Panel kanan 480px | Pop-up tengah + ikon Edit/Hapus/Tutup |
| Riwayat | actor "requester"/"tim" | Akun Google pelaku, semua perubahan, tidak bisa diubah; halaman audit admin |
| Hapus task | Permanen | Arsip, bisa dipulihkan admin |
| Notifikasi | Tidak ada | Banner + kartu "Baru" per akun |
| Waktu kerja | Tidak ada | Jam kerja Senin–Jumat 08–17, berhenti di Delay |
| Analitik | Per desainer, periode | + per orang dibanding minggu/bulan lalu, rata-rata waktu kerja |

File v7 yang sudah dihapus: `src/pages/StatusPage.js`, `src/pages/EditRequestPage.js`, `src/lib/pin.js`, `supabase/set-pin.sql`, `team/FinishDialog.js` (digabung ke `MoveDialog.js`).

## Struktur file

```
public/index.html          title, viewport, font Google (Geist, Montserrat)
public/logo-infarm.png     logo + favicon
vercel.json                rewrite semua path (kecuali /api) ke index.html
src/index.js               entry: BrowserRouter + styles.css
src/App.js                 routing: "/" form, "/request" → "/", "/tim/*" (+ redirect link lama "/#/request")
src/config.js              CATEGORIES, DIVISIONS, STATUS(ES), batas lampiran, koneksi Supabase, LOCAL_MEMBERS (mode uji coba: satu akun per peran)
src/styles.css             semua style (token Infarm, komponen, responsive)
supabase/schema.sql        skema v8: tabel, RLS, trigger (riwayat, sesi kerja, aturan kolom), work_minutes(), Storage, Realtime
supabase/anggota-awal.sql  anggota awal (Gmail Denny, Arum, SPV) — diisi pemilik proyek, dijalankan sekali
supabase/functions/hapus-lampiran/index.ts  Edge Function harian: pindah lampiran ke Google Drive 30 hari setelah Finish/arsip + bersihkan file yatim
supabase/functions/terima-infarm360/  Edge Function penerima jumlah penilaian dari Infarm 360 (docs/PANDUAN-INFARM-360.md)
supabase/functions/mcp/    Edge Function server MCP (konektor Claude): index.ts, server.ts, alat.ts + info.ts (baca), tulis.ts + kartu.ts + desain.ts (ubah), data.ts, logika.ts, panduan.ts (otomatis) (docs/PANDUAN-MCP.md)
scripts/buat-panduan-mcp.js  membuat panduan.ts untuk konektor Claude dari teks GuidePage.js
supabase/apps-script/arsip-drive.gs  Google Apps Script (Web app): simpan lampiran satu task ke folder Drive, dipanggil hapus-lampiran
docs/PANDUAN-ARSIP-DRIVE.md  panduan pasang Apps Script + secrets + uji mode [TESTING]
supabase/reset-dev.sql     kosongkan database DEV (semua isi + akun selain Admin), lalu jalankan ulang schema.sql
supabase/tools/ekspor-production.sql / impor-production.sql / ringkasan-task.sql  salin task Desain production → dev (docs/PANDUAN-SALIN-PRODUCTION.md)
supabase/reset-anggota.sql ganti SEMUA anggota (mis. akun uji coba → akun asli); opsional kosongkan task uji coba
docs/PANDUAN-SUPABASE.md   panduan non-teknis menyiapkan Supabase + Google + Vercel
src/data/
  supabaseClient.js        satu klien Supabase (sesi login disimpan & diperbarui otomatis)
  auth.js                  login Google / akun tiruan, cek anggota (my_membership), useAuth(), refreshAuth()
  members.js               kelola team_members (list/add/update/remove; mode uji coba: localStorage infarm_members_v8)
  taskStore.js             pintu masuk data: memilih supabaseStore atau localStore sesuai STORAGE_MODE
  supabaseStore.js         Supabase: insert request (anon), baca/ubah (anggota), lampiran Storage, checklist, riwayat, Realtime
  localStore.js            localStorage (mode uji coba): meniru aturan trigger, sesi kerja, riwayat
  taskModel.js             normalizeTask, fromRow/toRow, applyTransition, taskChanges/historyAction (padanan SQL), helpers, involves
  taskActions.js           aksi alur kerja (submitRequest, takeTask, moveTask, changePic, editTask, deleteTask, checklist, ...)
  useTasks.js              hook React: daftar task yang ikut berubah otomatis
  useReads.js              hook React: penanda "sudah dilihat" per akun → isNew(task), markRead(id)
  boardModel.js            board umum: kelompok status, normalize, boardAccess, subtask terlambat, columnSegments, teks riwayat
  boardStore.js            board umum: Supabase (tabel board + RPC minta_bantuan/status_bantuan, Realtime) atau localStorage infarm_boards_v1 (dummy)
  useBoards.js             hook React: divisi, board, kartu
  boardDummy.js            data dummy Prodev untuk mode uji coba (dibuat otomatis)
src/lib/
  worktime.js              jam kerja Sen–Jum 08–17 WIB (padanan work_minutes() di SQL), stageMinutes (per kolom + total), fmtDuration
  dates.js                 tanggal, overdue, tepat waktu
  periods.js               periode analitik + pembanding (minggu/bulan lalu), kelompok grafik
  images.js                lampiran: kompres foto + thumbnail, cek PDF ≤5 MB, fmtBytes, newId
  links.js                 normalizeUrl, displayUrl
  csv.js                   export CSV (RFC 4180 + BOM untuk Excel)
  changes.js               teks riwayat (aksi + perubahan field)
  roles.js                 lima peran: label, tim, hak (canSeeDesign, canEditDesign, isDesignLead, canSeeProdev, canEditProdev, ...), homePath
src/components/
  ui.js                    AppHeader, LocalModeBanner, StatusBadge, Avatar, Modal, Pager (tombol halaman ‹ ›), Lightbox (galeri, bisa digeser), AttachmentStrip/List, LinkList, useToast, useAction, useNow
  ReferenceEditor.js       input lampiran (foto + PDF, maks 5) + link referensi di form
src/pages/
  RequestPage.js           "/" form request + "Request sudah masuk"
  team/TeamLayout.js       "/tim/*" login Google, halaman pertama per peran, header (desain: cari, salin & buka form, export; akun), banner request baru, tab per peran / menu bawah HP (BOD/admin: Dashboard · Desain · Prodev · Admin), penjaga halaman
  team/DashboardPage.js    "/tim/dashboard" (BOD, admin): ringkasan semua divisi
  team/AllTeamsPage.js     "/tim/kanban-semua" (BOD, admin): semua kanban dalam satu halaman
  board/TeamAnalyticsPage.js "/tim/analitik-tim/:slug": analitik tim board umum (Prodev = launching)
  team/GuidePage.js        "/tim/panduan": panduan penggunaan lengkap per peran (teks di file ini; cetak A4 tegak)
  board/BoardPage.js       "/tim/board/:slug(/kartu/:id)": board umum (Board/List, geser kartu, arsip)
  board/CardDetail.js      pop-up kartu: subtask per kelompok kolom, bantuan, komentar, riwayat, aksi
  board/CardDialogs.js     kartu baru/ubah (template subtask), pindah (alasan Tertahan), tutup kartu, minta bantuan
  board/MyTasksPage.js     "/tim/tugas"
  team/BoardPage.js        Kanban 4 kolom, chip angka, filter, geser kartu
  team/TaskCard.js         kartu Kanban
  team/MoveDialog.js       "Pindah ke…": PIC (dari Request), alasan Delay, link hasil Finish
  team/TaskDetail.js       pop-up detail: edit, hapus (arsip), checklist per orang, link hasil, riwayat
  team/AnalyticsPage.js    "/tim/analitik": ringkasan tim + kartu per orang dengan selisih periode sebelumnya + grafik
  team/AuditPage.js        "/tim/audit" (SPV Tim Desain, admin): semua perubahan (filter judul/pelaku/aksi/rentang, tanda perubahan mencurigakan) + task terhapus (Pulihkan)
  team/MembersPage.js      "/tim/anggota" (admin): kelola anggota
```

## Masalah yang diketahui

- **Mode uji coba** (tanpa env Supabase): data hanya di browser; banner "Mode uji coba" tampil; login memakai akun tiruan (tanpa keamanan). PDF > 1 MB tidak disimpan isinya.
- **Board memuat semua task yang belum Finish + 500 task Finish yang paling baru selesai** (`FINISHED_LIMIT` di `supabaseStore.js`). Task Finish yang lebih lama tidak dihapus: tetap di database, bisa ditemukan lewat pencarian dan dibuka lewat link `/tim/task/:id`. Analitik dan Export CSV hanya memakai task yang dimuat.
- **Realtime mengambil ulang seluruh daftar** setiap ada perubahan (jeda 300 ms). Cukup untuk volume tim.
- **File yatim** bisa tersisa jika upload berhasil tapi simpan task gagal; dibersihkan oleh `hapus-lampiran` setelah > 1 hari (maks 1000 folder per jalan).
- **Supabase Free dijeda** setelah 7 hari tanpa aktivitas; Cron `hapus-lampiran-harian` ikut berhenti selama dijeda, lalu mengejar di jadwal berikutnya.
- **Mode uji coba** (localStorage) tidak menjalankan penghapusan otomatis; hanya keterangan tanggalnya yang tampil.
- **Bucket `references` publik**: file bisa dibuka siapa pun yang tahu URL-nya (nama file UUID, tidak bisa ditebak; tidak bisa di-list oleh requester).
- **Upload lampiran oleh requester** belum diuji di Supabase sungguhan (hanya di tiruan); cek pertama kali di preview.
- **Libur nasional** belum dikecualikan dari waktu kerja.
- **Kode lebih baru dari database:** bila `schema.sql` terbaru belum dijalankan (mis. kolom `work_sessions.status` dari 2 Nov 2026), daftar task gagal dimuat. Board menampilkan banner merah "Daftar task gagal dimuat… jalankan ulang supabase/schema.sql" + Coba lagi (bukan board kosong). Setiap PR yang mengubah `schema.sql`: jalankan ulang di Supabase sebelum merge.
- **Halaman Audit memuat 500 perubahan terbaru** (filter berjalan di browser) dan menampilkannya **30 baris per halaman** dengan tombol ‹ › (6 Nov 2026; tab Task terhapus juga 30 per halaman; kembali ke halaman 1 saat filter berubah). Tambahkan pengambilan per halaman dari server bila riwayat sudah sangat banyak.
- **Menghapus anggota tidak mengubah task-nya:** `tasks.pic` dan `assignee` checklist menyimpan nama, jadi task milik anggota yang dihapus tetap ada dengan nama lama (avatar abu-abu). Ganti PIC lewat detail task. Lebih aman menonaktifkan daripada menghapus.
- **Data uji coba sebelum 2 Nov 2026**: waktu di Delay dari sebelum perubahan ini tidak tercatat (dulu hanya On Progress yang dicatat).
- **Pop-up di HP** memakai tinggi layar yang terlihat (100% dari `.modal-wrap` / `dvh`), bukan `100vh`: di browser HP `100vh` lebih tinggi dari layar sehingga tombol Tutup terdorong ke balik bilah alamat.

## Integrasi Supabase

- Requester (`anon`): hanya `INSERT` request bersih (tanpa membaca balik; konfirmasi memakai isian form) dan upload ke Storage `references`.
- Anggota aktif (`authenticated`, email ∈ `team_members`): baca `team_members`.
- Board desain: `can_see_design()` (desainer, SPV, BOD, admin) membaca task, checklist, `work_sessions`, `task_history`, lampiran, dan `task_reads` miliknya; `can_edit_design()` (desainer, SPV, admin) mengubah task dan checklist, menghapus lampiran. BOD hanya membaca; Prodev tidak membaca apa pun dari board desain. Tidak ada `DELETE` task (hapus = `deleted_at`).
- SPV Tim Desain/admin (`is_design_lead()`): + ubah/pulihkan task terarsip, memindah task keluar dari Request walau bukan PIC.
- Admin: + kelola `team_members`.
- `task_history` dan `work_sessions` hanya ditulis trigger (`security definer`); tidak ada izin tulis untuk siapa pun.
- Setelah update, aplikasi membaca ulang task (sesi kerja dibuat trigger setelah update, tidak ikut terbaca di permintaan yang sama).
- Uji lokal: Postgres 16 + stub role `anon`/`authenticated`, `auth.jwt()` dari `request.jwt.claims`, schema `storage`, publication `supabase_realtime`. Uji end-to-end memakai server tiruan PostgREST yang meneruskan permintaan ke Postgres tersebut dengan peran dari token (lihat riwayat sesi; skripnya tidak disimpan di repo).
