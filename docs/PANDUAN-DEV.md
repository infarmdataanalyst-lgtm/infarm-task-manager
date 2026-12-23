# Panduan lingkungan develop (database terpisah)

Branch `develop` dipakai untuk pengembangan multi-divisi (Tim Desain + Tim Prodev + BOD + Admin) sebelum masuk production. `main` = production (https://infarm-task-manager.vercel.app); `develop` dan branch lain hanya membuat **Preview** di Vercel.

Preview memakai **proyek Supabase dev** (`infarm-task-manager-dev`), bukan database production. Jangan pernah menjalankan `schema.sql` dari `develop` di proyek production.

## Alur kerja

1. Pekerjaan dibuat di branch kerja (mis. `claude/tahap-1-peran`) → PR ke **`develop`** (bukan `main`).
2. Setelah PR yang mengubah `supabase/schema.sql` di-merge ke `develop`: jalankan ulang `schema.sql` **di proyek Supabase dev**.
3. Uji di alamat preview `develop`.
4. Bila semua tahap siap: PR `develop` → `main`, jalankan `schema.sql` di proyek production **sebelum** merge.

## Setup sekali

### A. Supabase dev
1. Buat proyek `infarm-task-manager-dev` (Singapore, Free).
2. SQL Editor → tempel seluruh `supabase/schema.sql` → Run → "Success. No rows returned".
3. Catat Project URL (Project Settings → Data API) dan Publishable key (Project Settings → API Keys, `sb_publishable_…`).

### B. Login Google (client OAuth khusus dev)
1. Google Cloud Console → proyek yang sama → Google Auth Platform → Clients → **+ Create client** → Web application, nama `Supabase Infarm Dev`.
2. Authorized redirect URI: `https://<kode-proyek-dev>.supabase.co/auth/v1/callback` → Create → salin Client ID dan Client secret.
3. Audience → Test users: tambahkan Gmail uji (satu akun Google = satu peran; alias `+` tidak dihitung akun terpisah).
4. Supabase dev → Authentication → Sign In / Providers → Google: aktifkan, tempel Client ID (satu baris, berakhiran `.apps.googleusercontent.com`) dan secret → Save.
5. Supabase dev → Authentication → URL Configuration:
   - Site URL: alamat preview `develop` (Vercel → Deployments → deployment branch `develop` → Domains; bentuknya `https://infarm-task-manager-git-develop-<nama-tim>.vercel.app`).
   - Redirect URLs: `https://infarm-task-manager-*-<nama-tim>.vercel.app/**` dan `http://localhost:3000/**`.

### C. Anggota uji
SQL Editor dev:

```sql
insert into public.team_members (email, name, role, color) values
  ('gmail-developer@gmail.com', 'Admin', 'admin',    '#52525b'),
  ('gmail-uji-desain@gmail.com', 'Denny', 'designer', '#00843b')
on conflict (email) do update
  set name = excluded.name, role = excluded.role, color = excluded.color, active = true;
```

### D. Vercel: pisahkan variabel
1. Settings → Environment Variables: variabel Supabase yang sudah ada (`REACT_APP_SUPABASE_URL`, `REACT_APP_SUPABASE_PUBLISHABLE_KEY`, dan `REACT_APP_SUPABASE_ANON_KEY` bila ada) → centang **Production saja**.
2. Tambah dua variabel yang sama dengan nilai proyek dev → centang **Preview saja** (semua branch).
3. Deployments → deployment branch `develop` → ⋯ → Redeploy.

### E. Uji pemisahan
1. Preview `develop`: banner oranye "Mode uji coba" tidak boleh muncul.
2. Kirim request `[DEV] uji pisah database` dari preview, login `/tim` dengan Gmail Admin uji → request muncul.
3. Production `/tim`: request `[DEV]` tidak boleh ada; task asli utuh.

## Tahap MD-1: lima peran (setelah PR "tahap 1 peran" di-merge ke `develop`)

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` terbaru → Run → "Success. No rows returned". Data lama tidak hilang; peran `admin` tetap `admin`.
2. Isi akun uji per peran (ganti email; satu akun Google = satu peran; tambahkan juga di Google Auth Platform → Test users):

   ```sql
   insert into public.team_members (email, name, role, color) values
     ('gmail-developer@gmail.com', 'Admin',    'admin',      '#7c3aed'),
     ('gmail-uji-desain@gmail.com', 'Denny',   'designer',   '#00843b'),
     ('gmail-uji-spv@gmail.com',    'SPV',     'spv_desain', '#3f3f46'),
     ('gmail-uji-prodev@gmail.com', 'Prodev 1','prodev',     '#0e7490'),
     ('gmail-uji-bod@gmail.com',    'Direksi', 'bod',        '#b45309')
   on conflict (email) do update
     set name = excluded.name, role = excluded.role, color = excluded.color, active = true;
   ```

   Setelah ini, peran juga bisa diubah dari halaman **Anggota** (login sebagai Admin). Tanpa banyak akun Google, uji peran satu per satu dengan mengganti peran akun kedua dari halaman Anggota.
3. Uji di preview `develop` (login ulang setiap ganti peran):

   | Login sebagai | Halaman pertama | Menu | Harus bisa / tidak bisa |
   |---|---|---|---|
   | Desainer | Kanban | Kanban · Analitik | Sama seperti production |
   | SPV Tim Desain | Kanban | Kanban · Analitik · Audit | Mulai task milik PIC lain; hapus lalu pulihkan task di Audit |
   | Tim Prodev | Pengembangan | Pengembangan · Katalog produk | Buka `/tim` → "tidak tersedia untuk peranmu" |
   | BOD | Dashboard | Dashboard · Kanban · Analitik · Pengembangan · Katalog produk | Kartu tanpa tombol, tidak bisa digeser, detail tanpa Edit/Hapus; `/tim/anggota` dan `/tim/audit` ditolak |
   | Admin | Dashboard | semua + Audit · Anggota | Tambah anggota dengan lima pilihan peran |

## 8 Des 2026: Kanban Prodev + Gagal launching (setelah PR ini di-merge ke `develop`)

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` terbaru → Run. Yang berubah hanya aturan kondisi Prodev (menambah `gagal`); data lama tidak berubah.
2. Tanpa langkah 1, halaman tetap terbuka, tetapi mengubah kondisi ke **Gagal launching** ditolak dengan pesan "jalankan ulang supabase/schema.sql".
3. Uji di preview `develop` (login sebagai Prodev): Semua produk (tab, cari, PIC, urutkan, halaman), Per produk (Sebelumnya/Berikutnya, Ubah kondisi → alasan wajib, banner), Dashboard (login BOD/admin). Menu Katalog sudah tidak ada.

## 8 Des 2026 (siang): board umum + Tim Prodev + data dummy

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` terbaru → Run. Membuat tabel board, 6 divisi, board **Tim Prodev** (7 kolom) dan template subtask. Aman dijalankan ulang.
2. Data dummy (17 produk, subtask, komentar, 1 permintaan bantuan ke Tim Desain): tempel `supabase/board-prodev-dummy.sql` → Run, **sekali saja**.
   PIC dummy bernama **Prodev 1** dan **Prodev 2**: samakan nama anggota Prodev di halaman Anggota (atau ganti teks di file sebelum dijalankan) supaya muncul di Tugas saya.
   Cara menghapus dummy ada di bagian bawah file itu.
3. Akses: akun berperan `prodev` otomatis anggota board Prodev; BOD melihat saja; admin semua. Tamu (lihat + komentar, mis. Sales) ditambah lewat SQL sementara halaman Atur board belum ada:
   `insert into public.board_members (board_id, email, access) select id, 'gmail-sales@gmail.com', 'tamu' from public.boards where slug = 'prodev';`
4. Uji (login Prodev): Tugas saya → Kanban (board Prodev) → buka kartu → tambah/centang subtask → Minta bantuan (muncul di board Desain sebagai request) → Tandai tertahan (alasan wajib) → Tutup kartu → Arsip → Buka lagi → tampilan List. Login BOD/admin: Kanban Semua tim, Dashboard, Analitik Prodev.

## 8 Des 2026 (sore): Admin › Divisi & tim, Atur board

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` terbaru → Run. Menambah peran `anggota` dan `spv`, kolom `divisions.spv_email`,
   fungsi `buat_board()` dan `atur_kolom()`. Data lama tidak berubah. Tanpa langkah ini, halaman Admin terbuka tetapi menyimpan ditolak dengan pesan "jalankan ulang supabase/schema.sql".
2. Tamu dan anggota board sekarang ditambah dari **Admin › Atur board** (tidak perlu SQL lagi).
3. Uji (login admin): Admin › Divisi & tim → pilih Marketing → tunjuk SPV → Tim baru (mis. Tim Content Creator) → Atur board: ganti nama kolom, tambah kolom,
   urutkan, template, tambah anggota/tamu. Tambah Gmail baru di Anggota dengan peran **Anggota tim**, lalu masukkan ke board. Login sebagai orang itu: Tugas saya + board-nya saja.

## 8 Des 2026 (sore): peran baru (Direksi, Admin, SPV, Anggota)

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` terbaru → Run. Yang terjadi otomatis:
   - board `desain` (Tim Desain) dibuat di Divisi Marketing;
   - akun `designer` → Anggota + anggota Tim Desain; akun `prodev` → Anggota + anggota Tim Prodev;
   - akun `spv_desain` → SPV + SPV Divisi Marketing; `bod` tetap (tampil sebagai Direksi).
2. Cek di aplikasi (login admin): Admin › Divisi & tim → Marketing: Tim Desain berisi Denny dan Arum, SPV Marketing terisi.
   Untuk SPV divisi lain: ubah peran akunnya menjadi SPV di Anggota, lalu pilih di Divisi & tim.
3. Uji: login SPV Marketing (hanya Marketing, bisa Tim baru, Anggota baru, centang tim, Audit desain); login Arum setelah dicentang di dua tim
   (Tugas saya ada filter Tim); login Direksi (semua, tanpa tombol ubah); login Prodev (tidak melihat Desain).

## 8 Des 2026 (sore): jadwal, Timeline, Kalender

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` terbaru → Run (menambah `subtasks.start_date` dan `cards.stage_plan`).
2. Opsional, contoh jadwal untuk kartu dummy Prodev: tempel `supabase/board-prodev-jadwal-dummy.sql` → Run.
3. Uji: buka kartu Prodev → ikon pensil di subtask (ubah PIC, mulai, deadline) → Rencana tahap → board Prodev tampilan Timeline (Produk / PIC) dan Kalender;
   Tugas saya → Kalender; board Desain → Timeline; Kanban Semua tim (SPV/Direksi) → Timeline/Kalender.

## 8 Des 2026 (malam): tamu, Dashboard SPV, analitik semua tim, uji coba board Desain, panduan

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` terbaru → Run (menambah `cards.guests`, `cards.source_task`, `card_access()` baru, `salin_desain_ke_uji()`).
2. Uji tamu: jadikan satu akun tamu di board Prodev (Atur board › Anggota) → masuk dengan akun itu → board Prodev hanya menampilkan kartu yang terkait.
   Undang akun itu di satu kartu (detail kartu › Tamu kartu ini) → kartu itu muncul.
3. Uji Dashboard SPV: masuk sebagai SPV → Dashboard hanya berisi tim di divisinya.
4. Uji coba board Desain: Admin › Atur board › Desain → **Buat board uji coba** → board "Desain (uji coba)" berisi salinan task. Board Desain asli tidak berubah.
   **Segarkan salinan** menyalin task baru dan menyamakan kolom/PIC/judul/deadline.
5. Panduan: menu akun (avatar) → **Panduan penggunaan**. Periksa isinya untuk setiap peran (tombol "Semua peran") dan Cetak / simpan PDF.
   Panduan ini wajib sudah benar sebelum `develop` di-merge ke `main`.

## 11 Des 2026: mengosongkan database dev (seperti belum pernah dipakai)

Pakai `supabase/reset-dev.sql`, **hanya di proyek Supabase dev**. Tidak bisa dibatalkan.

1. Pastikan proyek yang terbuka di Supabase adalah `infarm-task-manager-dev`.
2. SQL Editor → tempel `supabase/reset-dev.sql` → ubah teks konfirmasi menjadi persis `KOSONGKAN DEV` → Run.
   Semua task, kartu, board tim, divisi, data Prodev/katalog lama, dan akun selain Admin terhapus. Tabel hasil: semua 0, kecuali `team_members` = jumlah Admin.
3. Jalankan ulang `supabase/schema.sql` → Run. Divisi awal, board Tim Desain, dan board Tim Prodev (kolom + kategori) terisi lagi.
4. Storage → bucket `references` → pilih semua folder → Delete (lampiran lama).
5. Masuk sebagai Admin, lalu tambahkan SPV, Direksi, dan Anggota lewat aplikasi (Anggota, Divisi & tim).
   Bila ingin contoh data Prodev lagi: jalankan `supabase/board-prodev-dummy.sql`.

## Nanti: pindah ke production (setelah semua tahap siap)

Urutan ini penting karena di production SPV sekarang berperan `admin`:
1. Pastikan akun developer terdaftar sebagai `admin` aktif di production.
2. Jalankan `schema.sql` dari `develop` di Supabase **production** (aman; aplikasi lama tetap jalan karena `admin` tidak berubah).
3. Ubah SPV: `update public.team_members set role = 'spv' where email = '<gmail SPV>';` lalu pilih SPV Marketing di Divisi & tim; tambahkan akun Prodev (Anggota + Tim Prodev) dan Direksi.
4. Periksa Panduan penggunaan (`/tim/panduan`) sudah sesuai alur terbaru.
5. Merge `develop` → `main`.

## Tahap MD-2: Pengembangan (setelah PR "tahap 2 pengembangan" di-merge ke `develop`)

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` dari branch `develop` → Run → "Success. No rows returned" (Ctrl+F `prodev_projects` untuk memastikan versinya). Menambah tabel `prodev_projects` dan `prodev_updates`; data desain tidak berubah.
2. Uji di preview `develop`:

   | Login sebagai | Coba | Hasil yang benar |
   |---|---|---|
   | Tim Prodev | Produk baru (isi nama, kategori, peminta, target, PIC, tahapan) | Produk muncul di daftar dan detail; perjalanan: "membuat produk ini" |
   | Tim Prodev | Tambah update: pindah tahap + catatan | Stepper pindah; kartu "Tahap 2/7"; perjalanan mencatat nama penulis |
   | Tim Prodev | Update dengan centang Internal + link | Label "Internal" di perjalanan; link bisa dibuka |
   | Tim Prodev | Simpan update tanpa isi dan tanpa perubahan | Ditolak: "Isi catatan atau link, atau ubah tahap/kondisi dulu." |
   | Tim Prodev | Ubah → ganti PIC / target; Ubah → hapus tahap yang sedang aktif | PIC berubah + tercatat; hapus tahap aktif ditolak dengan penjelasan |
   | Tim Prodev | Kondisi Tertahan | Angka Tertahan di atas naik; kartu berlabel Tertahan |
   | Prodev lain (atau tab kedua) | Biarkan halaman terbuka | Perubahan muncul tanpa muat ulang (Realtime) |
   | BOD | Buka Pengembangan dan Dashboard | Bisa melihat semua (termasuk Internal), tanpa tombol Produk baru/Ubah/Tambah update; Dashboard menampilkan angka per kondisi |
   | Desainer / SPV | Buka `/tim/pengembangan` | "Tidak tersedia untuk peranmu" |
   | Prodev di HP (390px) | Buka daftar, ketuk produk, "Semua produk" | Daftar dan detail bergantian |

## Tahap MD-3: Katalog produk (setelah PR "tahap 3 katalog" di-merge ke `develop`)

1. Supabase **dev** → SQL Editor → tempel seluruh `supabase/schema.sql` dari branch `develop` → Run (Ctrl+F `catalog_products` untuk memastikan versinya). Menambah tabel `catalog_products`, `catalog_skus`, `catalog_history` dan fungsi `katalog_tambah_produk`, `katalog_isi_bagian`, `terbitkan_ke_katalog`; data lain tidak berubah.
2. Uji di preview `develop`:

   | Login sebagai | Coba | Hasil yang benar |
   |---|---|---|
   | Tim Prodev | Katalog → Tambah produk & SKU, tempel 2–3 baris `kode, nama SKU, isi` | Produk + SKU masuk; kode huruf kecil jadi huruf besar; baris salah (mis. kode berspasi) ditandai sebelum disimpan |
   | Tim Prodev | Tambah SKU dengan kode yang sudah ada | Ditolak: "Kode SKU … sudah dipakai" |
   | Tim Prodev | Isi sekarang di beberapa bagian (mis. Manfaat satu poin per baris) → Salin | Tampil bernomor; Salin menyalin "1. …, 2. …"; angka "x dari 13 bagian terisi" dan persen di daftar naik |
   | Tim Prodev | Centang "Belum lengkap saja", cari kode SKU atau sasaran | Daftar tersaring; 10 produk per halaman |
   | Tim Prodev | Buka Riwayat perubahan | Tercatat siapa mengisi/mengubah bagian dan SKU |
   | Tim Prodev | Pengembangan: produk di tahap terakhir → Tambah SKU → kondisi Selesai → Terbitkan ke katalog | Pindah ke Katalog (status Akan launching, "dari pengembangan"), SKU ikut; di Pengembangan muncul "Sudah terbit di katalog"; perjalanan mencatat SKU dan penerbitan |
   | Tim Prodev | Terbitkan saat kondisi belum Selesai | Tombol nonaktif dengan penjelasan |
   | BOD | Buka Katalog | Bisa melihat dan Salin, tanpa Tambah/Isi/Ubah |
   | Desainer / SPV | Buka `/tim/katalog` | "Tidak tersedia untuk peranmu" |
   | Prodev di HP (390px) | Daftar → produk → "Semua produk" | Daftar dan detail bergantian |

