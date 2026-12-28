-- ═══════════════════════════════════════════════════════════════════════════
-- KOSONGKAN DATABASE DEV / STAGING (11 Des 2026)
-- Membuat aplikasi seperti belum pernah dipakai: semua task, kartu, board tim, divisi,
-- data Prodev/katalog lama, dan akun selain Admin dihapus.
--
-- JANGAN PERNAH DIJALANKAN DI PROYEK SUPABASE PRODUCTION. Tidak bisa dibatalkan.
-- Pastikan nama proyek di pojok kiri atas Supabase adalah proyek dev (infarm-task-manager-dev).
--
-- Cara pakai:
--   1. Supabase dev → SQL Editor → tempel seluruh file ini.
--   2. Ganti teks konfirmasi di bawah menjadi persis: KOSONGKAN DEV
--   3. Run. Hasil akhir menampilkan jumlah baris tiap tabel (semua 0 kecuali team_members = jumlah Admin).
--   4. Jalankan ulang supabase/schema.sql (Run) untuk mengisi data bawaan: divisi awal,
--      board Tim Desain, dan board Tim Prodev beserta kolom dan kategorinya.
--   5. Kosongkan file lampiran: Storage → bucket "references" → pilih semua folder → Delete.
--      (File Storage dihapus lewat Storage, bukan lewat SQL.)
-- ═══════════════════════════════════════════════════════════════════════════

do $$
declare
  konfirmasi text := 'GANTI DENGAN: KOSONGKAN DEV';   -- ← ubah menjadi: KOSONGKAN DEV
  n_admin int;
begin
  if konfirmasi <> 'KOSONGKAN DEV' then
    raise exception 'Belum dikonfirmasi. Ubah teks konfirmasi menjadi persis: KOSONGKAN DEV';
  end if;

  select count(*) into n_admin from public.team_members where role = 'admin' and active;
  if n_admin = 0 then
    raise exception 'Tidak ada akun Admin aktif. Tambahkan dulu Gmail Admin di team_members supaya masih ada yang bisa masuk.';
  end if;

  -- Semua isi aplikasi. TRUNCATE tidak menjalankan trigger riwayat, jadi tidak ada riwayat baru yang tercatat.
  truncate table
    public.task_reads, public.task_checklist, public.work_sessions, public.task_history, public.tasks,
    public.card_reads, public.card_help, public.card_comments, public.card_history, public.subtasks, public.cards,
    public.board_templates, public.board_members, public.board_columns, public.boards, public.divisions,
    public.prodev_updates, public.prodev_projects,
    public.catalog_history, public.catalog_skus, public.catalog_products
  restart identity cascade;

  if to_regclass('public.infarm360_tasks') is not null then
    execute 'truncate table public.infarm360_tasks';
  end if;

  -- Akun: hanya Admin yang tersisa (SPV, Direksi, dan Anggota ditambahkan lagi lewat aplikasi).
  delete from public.team_members where role <> 'admin';
  -- Riwayat pengaturan (14 Des 2026) ikut dikosongkan, termasuk catatan penghapusan akun di atas.
  if to_regclass('public.settings_history') is not null then
    execute 'truncate table public.settings_history restart identity';
  end if;
end;
$$;

-- Hasil: semua 0, kecuali team_members (jumlah Admin).
select 'team_members' as tabel, count(*) as baris from public.team_members
union all select 'tasks', count(*) from public.tasks
union all select 'task_history', count(*) from public.task_history
union all select 'divisions', count(*) from public.divisions
union all select 'boards', count(*) from public.boards
union all select 'cards', count(*) from public.cards
union all select 'subtasks', count(*) from public.subtasks
union all select 'card_history', count(*) from public.card_history
union all select 'prodev_projects', count(*) from public.prodev_projects
union all select 'catalog_products', count(*) from public.catalog_products;
