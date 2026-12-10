-- Anggota awal yang boleh masuk board (login Google).
-- 1. Ganti tiga Gmail di bawah dengan Gmail asli (huruf kecil semua).
-- 2. Jalankan di Supabase → SQL Editor → Run (setelah schema.sql).
-- Setelah ini, admin bisa menambah/menonaktifkan anggota dari halaman Anggota di aplikasi.
-- Peran (8 Des 2026): anggota, spv, bod (Direksi), admin. Tim diatur lewat board_members (di bawah, atau di Divisi & tim). Minimal satu admin aktif.
-- Aman dijalankan ulang: anggota yang sudah ada diperbarui nama, peran, dan warnanya.

insert into public.team_members (email, name, role, color) values
  ('gmail.denny@gmail.com', 'Denny', 'anggota',  '#00843b'),
  ('gmail.arum@gmail.com',  'Arum',  'anggota',  '#6b4e3d'),
  ('gmail.spv@gmail.com',   'SPV',   'admin',    '#3f3f46')
on conflict (email) do update
  set name = excluded.name, role = excluded.role, color = excluded.color, active = true;

-- Denny dan Arum = anggota Tim Desain (pilihan PIC board desain).
insert into public.board_members (board_id, email, access)
  select b.id, e, 'anggota' from public.boards b, unnest(array['gmail.denny@gmail.com', 'gmail.arum@gmail.com']) e where b.slug = 'desain'
on conflict do nothing;
