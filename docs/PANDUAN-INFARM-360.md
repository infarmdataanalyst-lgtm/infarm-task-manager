# Pengingat penilaian dari Infarm 360

Website Infarm 360 mengirim kemajuan penilaian tiap orang (mis. 1 dari 7) ke Task Manager setiap ada penilaian terkirim atau perubahan dari
HRD, dan tiap jam sebagai cadangan. Hasilnya tampil di **Tugas saya › Dari Infarm 360** dan di Kalender Tugas saya, hanya untuk pemiliknya.
Layar yang sedang terbuka berubah sendiri dalam beberapa detik.

| Bagian | Tempat |
|---|---|
| Tabel `infarm360_tasks`, bel `infarm360_ping`, dan fungsi `terima_infarm360()` | bagian akhir `supabase/schema.sql` |
| Penerima kiriman | Edge Function `terima-infarm360` (`supabase/functions/terima-infarm360/index.ts`) |
| Tampilan | `src/components/Infarm360.js`, `src/data/infarm360.js` |

**Aturan yang dijaga**
- Yang disimpan hanya email, nama periode, jumlah penilaian, jumlah terkirim, deadline, tanda selesai, link, dan waktu kiriman. Tidak ada nama yang
  dinilai, skor, atau komentar. Kiriman yang membawa kolom lain ditolak.
- Admin, Direksi, dan SPV tidak bisa membaca baris orang lain.
- Email yang bukan anggota aktif Task Manager diabaikan dan tidak disimpan. Orangnya otomatis muncul di kiriman berikutnya setelah
  didaftarkan dengan email yang sama seperti di Infarm 360.
- Selesai dan hilang hanya mengikuti Infarm 360. Tidak ada tombol untuk mengubahnya di sini.

## Memasang (dev dulu; production memakai langkah sama dengan kode rahasia berbeda)

1. **Database.** Supabase › SQL Editor › tempel seluruh `supabase/schema.sql` › Run. Aman dijalankan ulang di dev. Untuk production ikuti
   urutan di `docs/PANDUAN-DEV.md`.
2. **Kode rahasia.** Buat teks acak minimal 32 karakter (mis. dari pengelola sandi). Supabase › Edge Functions › Secrets › tambah
   `INFARM360_TOKEN` = teks itu. Simpan juga untuk dipasang di Infarm 360. Jangan kirim lewat chat atau simpan di repo.
3. **Penerima.** Supabase › Edge Functions › Deploy a new function › Via editor › nama persis `terima-infarm360` › ganti isinya dengan
   `supabase/functions/terima-infarm360/index.ts` › Deploy. Lalu di Settings function itu, **matikan Verify JWT**.
4. **Pengirim.** Dipasang di Infarm 360 dengan alamat `https://<ref-proyek>.supabase.co/functions/v1/terima-infarm360` dan kode yang sama.

## Memperbarui yang sudah terpasang

Kerjakan **sebelum** Infarm 360 versi baru dirilis, karena penerima lama menolak kiriman yang membawa jumlah terkirim:
1. Jalankan ulang seluruh `supabase/schema.sql` di SQL Editor.
2. Edge Functions › `terima-infarm360` › Code › ganti seluruh isinya dengan `index.ts` terbaru › Deploy. Pastikan **Verify JWT** tetap mati.

## Mencoba tampilan tanpa menunggu pengirim (dev saja)

SQL Editor dev, ganti emailnya dengan akun uji yang terdaftar:

```sql
insert into public.infarm360_tasks (email, period, total, sent, deadline, url, sent_at)
values ('gmail-uji@gmail.com', 'Q4 2026', 5, 1, current_date + 7, 'https://infarm-360.vercel.app/penilaian', now())
on conflict (email) do update set total = excluded.total, sent = excluded.sent, deadline = excluded.deadline, done = false, sent_at = excluded.sent_at;
```

Uji: akun itu melihat bagiannya; akun Admin, Direksi, atau SPV lain tidak. Hapus lagi dengan
`delete from public.infarm360_tasks;` sebelum menguji pengirim.

## Bila bermasalah

| Gejala | Kemungkinan |
|---|---|
| Bagian tidak tampil | Tidak ada penilaian, email berbeda dengan di Infarm 360, atau langkah 1 belum dijalankan |
| Tulisan "Terakhir diperbarui …" muncul | Tidak ada kiriman lebih dari 3 jam. Periksa Edge Functions › `terima-infarm360` › Logs |
| Jawaban 401 | `INFARM360_TOKEN` berbeda, kosong, atau kurang dari 32 karakter; atau Verify JWT masih menyala |
| Jawaban 400 | Isi kiriman tidak sesuai, alasannya tertulis di jawaban |
| Jawaban 409 | Kiriman lebih lama dari data tersimpan, aman diabaikan |
| Jawaban 502 | Langkah 1 belum dijalankan, atau database sedang bermasalah |

**Menghentikan:** hapus secret `INFARM360_TOKEN` (semua kiriman langsung ditolak), lalu `delete from public.infarm360_tasks;`.
