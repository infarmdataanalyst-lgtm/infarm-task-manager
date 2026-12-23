-- Ekspor data task Desain dari PRODUCTION (14 Des 2026) untuk disalin ke database DEV/staging.
--
-- HANYA MEMBACA: skrip ini tidak mengubah, menghapus, atau menambah apa pun di production.
-- Cara pakai (lengkapnya di docs/PANDUAN-SALIN-PRODUCTION.md):
--   1. Buka proyek Supabase PRODUCTION → SQL Editor → New query.
--   2. Tempel seluruh isi file ini → Run.
--   3. Hasilnya satu baris dengan kolom `ringkasan` dan `data`. Salin isi sel `data` (klik sel → Copy cell),
--      atau Export → CSV lalu ambil kolom data. Simpan sebagai file teks, mis. data-production.json.
--   4. Catat isi `ringkasan` untuk dibandingkan setelah impor di dev (supabase/tools/ringkasan-task.sql).
--
-- Isi `data`: anggota (team_members), task, checklist, sesi waktu kerja, riwayat, dan penanda "sudah dilihat".
-- Lampiran (foto/PDF) tidak disalin: task membawa alamat file production (bucket publik), jadi pratinjau tetap tampil di dev.

select
  (select jsonb_build_object(
     'anggota', (select count(*) from public.team_members),
     'desainer_aktif', (select count(*) from public.team_members where role = 'designer' and active),
     'task', (select count(*) from public.tasks),
     'task_terarsip', (select count(*) from public.tasks where deleted_at is not null),
     'per_status', (select jsonb_object_agg(status, n) from (select status, count(*) n from public.tasks where deleted_at is null group by status) s),
     'checklist', (select count(*) from public.task_checklist),
     'sesi_kerja', (select count(*) from public.work_sessions),
     'riwayat', (select count(*) from public.task_history),
     'dilihat', (select count(*) from public.task_reads),
     'menit_kerja', (select coalesce(sum(public.work_minutes(started_at, coalesce(ended_at, now()))), 0) from public.work_sessions where ended_at is not null),
     'lampiran_di_drive', (select count(*) from public.tasks where attachments_deleted_at is not null)
   ))::text as ringkasan,
  jsonb_build_object(
    'versi', 1,
    'sumber', 'production',
    'diambil', now(),
    'team_members', (select coalesce(jsonb_agg(to_jsonb(m) order by m.email), '[]'::jsonb) from public.team_members m),
    'tasks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.tasks t),
    'task_checklist', (select coalesce(jsonb_agg(to_jsonb(c) order by c.task_id, c.position), '[]'::jsonb) from public.task_checklist c),
    'work_sessions', (select coalesce(jsonb_agg(to_jsonb(w) order by w.id), '[]'::jsonb) from public.work_sessions w),
    'task_history', (select coalesce(jsonb_agg(to_jsonb(h) order by h.id), '[]'::jsonb) from public.task_history h),
    'task_reads', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from public.task_reads r)
  )::text as data;
