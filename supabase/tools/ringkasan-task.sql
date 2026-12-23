-- Ringkasan data task Desain (14 Des 2026): jalankan di PRODUCTION dan di DEV, lalu bandingkan angkanya.
-- Hanya membaca. Angka yang sama = salinan lengkap. "menit_kerja" = total jam kerja (menit) dari sesi yang sudah selesai,
-- dihitung dengan work_minutes() masing-masing database (harus sama karena fungsinya sama di kedua skema).

select
  (select count(*) from public.team_members) as anggota,
  (select count(*) from public.tasks) as task,
  (select count(*) from public.tasks where deleted_at is not null) as task_terarsip,
  (select count(*) from public.tasks where status = 'request' and deleted_at is null) as request,
  (select count(*) from public.tasks where status = 'on_progress' and deleted_at is null) as on_progress,
  (select count(*) from public.tasks where status = 'delay' and deleted_at is null) as delay,
  (select count(*) from public.tasks where status = 'finish' and deleted_at is null) as finish,
  (select count(*) from public.task_checklist) as checklist,
  (select count(*) from public.work_sessions) as sesi_kerja,
  (select count(*) from public.task_history) as riwayat,
  (select count(*) from public.task_reads) as dilihat,
  (select coalesce(sum(public.work_minutes(started_at, ended_at)), 0) from public.work_sessions where ended_at is not null) as menit_kerja,
  (select count(*) from public.tasks where attachments_deleted_at is not null) as lampiran_di_drive;
