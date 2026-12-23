-- Ganti SEMUA anggota (mis. akun uji coba) dengan anggota asli.
-- 1. Ganti tiga Gmail di bawah dengan Gmail asli tim desain dan SPV (huruf kecil semua).
-- 2. Jalankan di Supabase → SQL Editor → Run.
-- Anggota lama langsung tidak bisa masuk lagi. Task, checklist, dan riwayat tidak terhapus
-- (riwayat lama tetap mencatat nama pelaku saat itu).

begin;

delete from public.team_members;

insert into public.team_members (email, name, role, color) values
  ('gmail.denny@gmail.com', 'Denny', 'anggota',  '#00843b'),
  ('gmail.arum@gmail.com',  'Arum',  'anggota',  '#6b4e3d'),
  ('gmail.spv@gmail.com',   'SPV',   'admin',    '#3f3f46');

-- Denny dan Arum = anggota Tim Desain (pilihan PIC board desain).
delete from public.board_members where email not in (select email from public.team_members);
insert into public.board_members (board_id, email, access)
  select b.id, e, 'anggota' from public.boards b, unnest(array['gmail.denny@gmail.com', 'gmail.arum@gmail.com']) e where b.slug = 'desain'
on conflict do nothing;

commit;

-- Cek hasilnya:
select email, name, role, active from public.team_members order by role, name;

-- ─── Opsional: kosongkan semua task uji coba ─────────────────────
-- Hapus tanda "--" di baris berikut bila ingin board mulai dari kosong.
-- Checklist, riwayat, sesi waktu, dan penanda "sudah dilihat" ikut terhapus.
-- File lampiran di Storage TIDAK ikut terhapus: hapus manual di Storage → references.
-- delete from public.tasks;
