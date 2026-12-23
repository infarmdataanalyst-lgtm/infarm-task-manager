# Menyalin data production ke dev (staging) dan memeriksa backend

Dokumen ini (14 Des 2026) menjelaskan cara mengambil semua task Desain dan akun dari **production**, memasukkannya ke database **dev**,
lalu membandingkan keduanya. Bagian kedua berisi hasil pemeriksaan backend `main` (production) dibanding `develop`.

> Production hanya **dibaca**. Tidak ada langkah di bawah ini yang mengubah database, Storage, Cron, atau Google Drive production.

## A. Salin data production ke dev

### 1. Ambil data dari production (hanya membaca)

1. Buka proyek Supabase **production** → **SQL Editor** → **New query**.
2. Tempel seluruh isi `supabase/tools/ekspor-production.sql` → **Run**.
3. Hasilnya satu baris dengan dua kolom:
   - `ringkasan`: jumlah anggota, task, task per status, checklist, sesi kerja, riwayat, menit kerja, dan lampiran yang sudah di Drive. Simpan teks ini untuk pembanding.
   - `data`: semua data dalam satu teks JSON. Klik sel `data` → **Copy cell** (atau **Export → CSV**, lalu ambil isi kolom `data`), simpan sebagai file teks `data-production.json`.
4. File ini berisi email dan nama anggota serta isi request. Simpan di tempat pribadi dan hapus setelah selesai.

Bila hasilnya terlalu besar untuk disalin dari SQL Editor, beri tahu developer; ekspor bisa dibagi per tabel.

### 2. Siapkan dev (disarankan)

Supaya dev berisi data production saja (tanpa task uji coba lama):

1. Di Supabase **dev**: jalankan `supabase/reset-dev.sql` (ketik konfirmasi `KOSONGKAN DEV` sesuai petunjuk di file itu).
2. Jalankan ulang `supabase/schema.sql` di dev.

Langkah ini boleh dilewati. Tanpa reset, task uji coba di dev tetap ada di samping task production (atau isi `hapus_task_dev := true` di skrip impor untuk menghapus task dev yang tidak ada di production).

### 3. Masukkan ke dev

1. Di Supabase **dev** → SQL Editor → New query.
2. Tempel seluruh isi `supabase/tools/impor-production.sql`.
3. Ganti tulisan `TEMPEL_DATA_DI_SINI` dengan isi `data-production.json`. Tanda `$data$` di kiri dan kanannya **jangan** dihapus.
4. **Run.** Di bagian bawah tampil ringkasan dev.

Yang dilakukan skrip impor:

| Data | Perlakuan |
|---|---|
| Anggota | Yang belum ada di dev ditambahkan. `designer` → **Anggota** + anggota board Desain; `admin` tetap **Admin**. Anggota yang sudah ada di dev tidak diubah, tetapi desainer production yang belum menjadi anggota board Desain ditambahkan. |
| Task | Disalin apa adanya (tanggal dibuat/diambil/selesai, PIC, status, link, arsip). Task dengan ID sama diganti versi production. |
| Checklist, sesi waktu kerja, riwayat, penanda "sudah dilihat" | Disalin apa adanya. Trigger dimatikan selama impor supaya tidak muncul riwayat "dibuat" baru, lalu dinyalakan lagi. |
| Lampiran | Tidak disalin. Task tetap menunjuk file di Storage production (bucket publik), jadi foto dan PDF tetap tampil di dev. Menghapus lampiran dari dev **tidak** menghapus file production. |

Pengaman: skrip menolak berjalan di database yang tidak punya tabel `boards` (production masih memakai skema `main`), menolak teks yang bukan hasil ekspor,
dan semuanya satu transaksi (gagal = tidak ada yang berubah). Skrip boleh dijalankan ulang; hasilnya sama.

Setelah impor: akun SPV yang di production berperan **Admin** tetap Admin di dev. Ubah lewat halaman Anggota menjadi **SPV** dan pilih sebagai SPV divisi Marketing
bila ingin mencoba peran SPV (sesuai keputusan 10 Des 2026).

### 4. Bandingkan

Jalankan `supabase/tools/ringkasan-task.sql` di **production** dan di **dev**. Semua angka harus sama, kecuali `anggota`
(dev bisa punya akun tambahan, mis. akun uji coba atau anggota tim lain). Lalu bandingkan tampilannya:

| Yang dicek | Production | Staging (dev) |
|---|---|---|
| Jumlah kartu per kolom (Request, On Progress, Delay, Finish 30 hari) | board Desain | board Desain dan Desain (uji coba) |
| Waktu kerja di kartu dan detail (Di Request, On Progress, Delay, Total) | sama | sama (fungsi jam kerja sama persis) |
| Riwayat di detail task | sama | sama |
| Kinerja Desain (Minggu ini, Bulan ini, Pilih tanggal) | menu Analitik | Dashboard › Marketing › Desain › Kinerja |
| Export CSV board Desain (17 kolom) | sama | sama |
| Login desainer | Denny, Arum | sama (Gmail yang sama, peran Anggota) |

Catatan: badge "Baru" dan lonceng per akun mengikuti `task_reads` yang ikut tersalin. Di staging, request baru muncul di lonceng (banner sudah diganti lonceng, 12 Des 2026).

## B. Pemeriksaan backend: `main` (production) dibanding `develop`

Diperiksa 14 Des 2026 dari repo (`origin/main` = PR #14, `origin/develop` = PR #67). Tidak ada commit di `main` yang belum ada di `develop`.

### Tidak berubah (sama persis di kedua branch)

| Bagian | File | Keterangan |
|---|---|---|
| Edge Function pemindah lampiran ke Drive | `supabase/functions/hapus-lampiran/index.ts` | identik |
| Google Apps Script arsip Drive | `supabase/apps-script/arsip-drive.gs` | identik |
| Panduan arsip Drive dan Supabase | `docs/PANDUAN-ARSIP-DRIVE.md`, `docs/PANDUAN-SUPABASE.md` | identik |
| Serverless lama, rewrite Vercel, paket | `api/request.js`, `vercel.json`, `package.json` | identik |
| Jam kerja | `work_minutes()` | identik (angka waktu kerja sama) |
| Trigger task | `tasks_before_insert`, `tasks_after_write` (sesi kerja + riwayat), `checklist_before_write`, `checklist_after_write`, `team_members_admin_guard` | identik |
| Form request publik | izin `insert` task untuk `anon`, upload lampiran `anon`, bucket `references` (publik, 5 MB, JPG/PNG/WEBP/PDF) | identik |

### Berubah di `develop` (sudah dicek tidak mengganggu Cron dan Drive)

| Bagian | Perubahan | Dampak ke Cron/Drive |
|---|---|---|
| `tasks_before_update` | pengecekan `is_admin()` diganti `is_design_lead()` (Admin **dan** SPV Marketing boleh mengubah task terarsip dan memulai task PIC lain) | Tidak ada. Edge Function memakai secret key (tanpa email = "sistem"), tetap boleh mengubah task terarsip seperti sebelumnya. |
| `task_changes` (riwayat) | tambah kolom `result_note` (catatan untuk peminta bantuan) | Tidak ada. |
| Tabel `tasks` | kolom baru `result_note` | Tidak ada; kolom yang dibaca/ditulis Edge Function (`attachments`, `attachments_deleted_at`, `reference_links`, `finished_at`, `deleted_at`, `updated_at`) tetap. |
| Izin baca/ubah task, checklist, lampiran | dulu semua anggota; kini per peran (`can_see_design()`, `can_edit_design()`) | Tidak ada; Edge Function melewati RLS (secret key). Desainer, SPV, Admin tetap bisa membaca dan mengubah. |
| `team_members.role` | `designer/admin` → `anggota/spv/bod/admin` (dipindah otomatis oleh `schema.sql`) | Tidak ada. Saat pindah ke production: desainer menjadi Anggota + board Desain otomatis; SPV yang sekarang Admin diubah manual. |
| Tabel baru | divisi, board, kartu, subtask, komentar, bantuan, `card_reads`, foto akun (`avatar_url`) | Tidak dibaca Edge Function. |

### Yang tidak ada di repo (harus dicek di dashboard Supabase)

Cron, secrets, dan deploy Edge Function dipasang **manual** di dashboard tiap proyek, jadi tidak bisa dilihat dari kode:

1. **Production** (jangan diubah): Cron `hapus-lampiran-harian` (setiap hari 18.00 UTC), Edge Function `hapus-lampiran` versi `main`,
   secrets `ARSIP_URL` dan `ARSIP_TOKEN`, Apps Script Web app di akun pemilik folder Drive. Karena kode function sama di `develop`, tidak perlu deploy ulang saat pindah ke production.
2. **Dev**: periksa **Integrations → Cron** dan **Edge Functions**.
   - Bila dev **tidak** punya Cron `hapus-lampiran-harian`: aman, tidak ada yang berjalan otomatis di dev.
   - Bila dev **punya** Cron dan secrets `ARSIP_URL`/`ARSIP_TOKEN` menunjuk Apps Script **production**: matikan Cron di dev (atau kosongkan secrets).
     Kalau tidak, task uji coba dev yang sudah Finish lebih dari 30 hari bisa disalin ke folder Drive production. Task hasil impor tidak terpengaruh:
     file lampirannya tidak ada di Storage dev, jadi function gagal mengambil file dan tidak mengubah apa pun (hanya tercatat gagal di log setiap malam).
3. **Login Google di dev**: provider Google di Supabase dev harus aktif, dan bila Google Cloud masih mode **Testing**, Gmail desainer harus ada di **Test users**
   supaya Denny dan Arum bisa masuk ke staging.
