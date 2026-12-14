-- Impor data task Desain dari production ke database DEV/staging (14 Des 2026).
--
-- HANYA UNTUK DEV. Skrip menolak berjalan di database yang belum memakai skema develop (tanpa tabel boards),
-- jadi tidak bisa tidak sengaja dijalankan di production yang masih memakai skema main.
-- Cara pakai (lengkapnya di docs/PANDUAN-SALIN-PRODUCTION.md):
--   1. Jalankan supabase/tools/ekspor-production.sql di PRODUCTION, salin isi sel `data`.
--   2. (Disarankan) Kosongkan dev dulu: supabase/reset-dev.sql lalu supabase/schema.sql.
--   3. Di DEV → SQL Editor: tempel file ini, ganti baris TEMPEL_DATA_DI_SINI dengan isi `data` (biarkan $data$ di kedua sisinya) → Run.
--   4. Bandingkan hasil (ringkasan di akhir) dengan ringkasan production.
--
-- Yang dilakukan:
--   - Anggota production yang belum ada di dev ditambahkan: designer → Anggota + anggota board Desain, spv_desain → SPV,
--     admin → Admin (ubah sendiri menjadi SPV + SPV divisi Marketing untuk SPV yang dulu admin). Anggota yang sudah ada tidak diubah,
--     kecuali desainer production yang belum menjadi anggota board Desain (ditambahkan).
--   - Task production yang sudah ada di dev (ID sama) diganti dengan versi production beserta checklist, sesi kerja, riwayat, dan
--     penanda dilihatnya. Task lain di dev tidak disentuh (kecuali hapus_task_dev = true di bawah).
--   - Trigger task dan checklist dimatikan selama impor supaya tanggal, sesi kerja, dan riwayat production tersalin apa adanya
--     (tidak ada riwayat "dibuat" baru), lalu dinyalakan lagi. Semua dalam satu transaksi: gagal = tidak ada yang berubah.
--   - Lampiran tetap menunjuk file di production (bucket publik); tidak ada file yang disalin atau dihapus.

do $$
declare
  d jsonb := $data$TEMPEL_DATA_DI_SINI$data$::jsonb;
  hapus_task_dev boolean := false;   -- true = hapus semua task dev yang tidak ada di production (beserta riwayatnya)
  desain uuid;
  n_anggota int; n_task int; n_ceklist int; n_sesi int; n_riwayat int; n_dilihat int;
begin
  if to_regclass('public.boards') is null then
    raise exception 'Bukan database develop: tabel boards tidak ada. Skrip ini hanya untuk dev.';
  end if;
  if d->>'sumber' is distinct from 'production' or jsonb_typeof(d->'tasks') <> 'array' then
    raise exception 'Data tidak dikenali: tempel isi sel "data" dari ekspor-production.sql.';
  end if;
  select id into desain from public.boards where slug = 'desain';
  if desain is null then
    raise exception 'Board Desain belum ada. Jalankan supabase/schema.sql di dev dulu.';
  end if;

  execute 'alter table public.tasks disable trigger user';
  execute 'alter table public.task_checklist disable trigger user';

  -- Anggota.
  insert into public.team_members (email, name, role, active, color, created_at)
  select lower(m->>'email'), m->>'name',
         case m->>'role' when 'designer' then 'anggota' when 'spv_desain' then 'spv' when 'prodev' then 'anggota' else m->>'role' end,
         coalesce((m->>'active')::boolean, true), coalesce(m->>'color', '#00843b'), coalesce((m->>'created_at')::timestamptz, now())
  from jsonb_array_elements(d->'team_members') m
  where m->>'role' in ('designer', 'spv_desain', 'prodev', 'anggota', 'spv', 'bod', 'admin')
  on conflict (email) do nothing;
  get diagnostics n_anggota = row_count;
  insert into public.board_members (board_id, email, access)
  select desain, lower(m->>'email'), 'anggota'
  from jsonb_array_elements(d->'team_members') m
  where m->>'role' = 'designer'
  on conflict (board_id, email) do nothing;

  -- Task: versi production menggantikan task dengan ID sama (checklist/sesi/riwayat/dilihat ikut terhapus lewat cascade).
  if hapus_task_dev then
    delete from public.tasks where id not in (select (t->>'id')::uuid from jsonb_array_elements(d->'tasks') t);
  end if;
  delete from public.tasks where id in (select (t->>'id')::uuid from jsonb_array_elements(d->'tasks') t);
  insert into public.tasks
  select * from jsonb_populate_recordset(null::public.tasks, d->'tasks');
  get diagnostics n_task = row_count;

  insert into public.task_checklist
  select * from jsonb_populate_recordset(null::public.task_checklist, d->'task_checklist');
  get diagnostics n_ceklist = row_count;

  -- Sesi kerja dan riwayat: ID baru dari dev (urutan production tetap lewat order by id).
  insert into public.work_sessions (task_id, started_at, ended_at, started_by, status)
  select x.task_id, x.started_at, x.ended_at, x.started_by, coalesce(x.status, 'on_progress')
  from jsonb_populate_recordset(null::public.work_sessions, d->'work_sessions') x
  order by x.id;
  get diagnostics n_sesi = row_count;

  insert into public.task_history (task_id, created_at, actor_email, actor_name, action, changes)
  select x.task_id, x.created_at, x.actor_email, x.actor_name, x.action, coalesce(x.changes, '[]'::jsonb)
  from jsonb_populate_recordset(null::public.task_history, d->'task_history') x
  order by x.id;
  get diagnostics n_riwayat = row_count;

  insert into public.task_reads
  select * from jsonb_populate_recordset(null::public.task_reads, d->'task_reads')
  on conflict do nothing;
  get diagnostics n_dilihat = row_count;

  execute 'alter table public.tasks enable trigger user';
  execute 'alter table public.task_checklist enable trigger user';

  raise notice 'Impor selesai: % anggota baru, % task, % checklist, % sesi kerja, % riwayat, % dilihat.',
    n_anggota, n_task, n_ceklist, n_sesi, n_riwayat, n_dilihat;
end;
$$;

-- Ringkasan dev setelah impor (bandingkan dengan kolom `ringkasan` dari production).
select
  (select count(*) from public.tasks) as task,
  (select count(*) from public.tasks where deleted_at is not null) as task_terarsip,
  (select jsonb_object_agg(status, n) from (select status, count(*) n from public.tasks where deleted_at is null group by status) s) as per_status,
  (select count(*) from public.task_checklist) as checklist,
  (select count(*) from public.work_sessions) as sesi_kerja,
  (select count(*) from public.task_history) as riwayat,
  (select count(*) from public.task_reads) as dilihat,
  (select coalesce(sum(public.work_minutes(started_at, ended_at)), 0) from public.work_sessions where ended_at is not null) as menit_kerja,
  (select count(*) from public.tasks where attachments_deleted_at is not null) as lampiran_di_drive;
