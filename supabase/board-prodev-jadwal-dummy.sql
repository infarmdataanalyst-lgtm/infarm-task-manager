-- Data contoh jadwal (8 Des 2026) untuk kartu dummy Prodev (board-prodev-dummy.sql): tanggal mulai sebagian subtask
-- dan rencana tahap tiap kartu, supaya Timeline dan Kalender langsung berisi. Hanya kartu created_by = 'dummy@infarm.test'.
-- Jalankan setelah schema.sql terbaru. Aman dijalankan ulang (hanya mengisi yang masih kosong). Riwayat tidak dicatat.

alter table public.cards disable trigger cards_after;
alter table public.subtasks disable trigger subtasks_after;

-- 2 dari 3 subtask berdeadline diberi tanggal mulai 3–10 hari sebelum deadline.
update public.subtasks s set start_date = s.due_date - (3 + abs(hashtext(s.id::text)) % 8)
from public.cards c
where c.id = s.card_id and c.created_by = 'dummy@infarm.test' and s.due_date is not null and s.start_date is null
  and abs(hashtext(s.id::text)) % 3 <> 0;

-- Rencana tahap: kolom sekarang mulai dari tanggal masuk kolom, tiap tahap berikutnya 3 minggu.
update public.cards c set stage_plan = coalesce((
  select jsonb_object_agg(bc.id::text, jsonb_build_object(
    'start', to_char(c.column_since::date + (bc.position - cur.position) * 21, 'YYYY-MM-DD'),
    'end', to_char(c.column_since::date + (bc.position - cur.position) * 21 + 20, 'YYYY-MM-DD')))
  from public.board_columns bc join public.board_columns cur on cur.id = c.column_id
  where bc.board_id = c.board_id and bc.position >= cur.position and bc.status_group in ('belum', 'berjalan')
), '{}'::jsonb)
where c.created_by = 'dummy@infarm.test' and c.stage_plan = '{}'::jsonb and c.closed is null;

alter table public.cards enable trigger cards_after;
alter table public.subtasks enable trigger subtasks_after;

-- Menghapus contoh jadwal:
-- update public.subtasks set start_date = null where card_id in (select id from public.cards where created_by = 'dummy@infarm.test');
-- update public.cards set stage_plan = '{}' where created_by = 'dummy@infarm.test';
