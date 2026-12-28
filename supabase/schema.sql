-- ════════════════════════════════════════════════════════════════
-- Infarm Task Manager — skema database Supabase (v8 + multi-divisi)
-- Jalankan di Supabase: Dashboard → SQL Editor → New query → tempel seluruh file → Run.
-- Aman dijalankan ulang (idempotent). Setelah ini, isi supabase/anggota-awal.sql.
--
-- Akses (peran di team_members.role):
--   - Requester (tanpa login, peran anon): hanya boleh MENGIRIM request desain + upload lampiran.
--   - designer   (Tim Desain): baca dan ubah task desain.
--   - spv_desain (SPV Tim Desain): + mulai task milik PIC lain, pulihkan task terhapus, Audit desain.
--   - prodev     (Tim Prodev): halaman Pengembangan + Katalog produk; tidak membaca task desain.
--   - bod        (BOD/Direksi): membaca semua divisi, tidak mengubah apa pun, tanpa Audit dan Anggota.
--   - admin      (developer): semua, termasuk kelola anggota dan Audit.
-- Riwayat (task_history) dan sesi waktu kerja (work_sessions) hanya ditulis trigger.
-- ════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

-- ─── Anggota tim (yang boleh masuk board) ───────────────────────
create table if not exists public.team_members (
  email text primary key check (email = lower(trim(email)) and email like '%@%'),
  name text not null check (length(trim(name)) > 0),
  role text not null default 'designer',
  active boolean not null default true,
  color text not null default '#00843b',
  created_at timestamptz not null default now()
);

-- Peran (multi-divisi, 27 Nov 2026; + 'anggota' dan 'spv' 8 Des 2026: anggota tim baru dan SPV divisi,
-- aksesnya ke board diatur di Admin › Divisi & tim, bukan dari peran). Peran lama 'admin' tetap 'admin' (pengelola sistem);
-- SPV diubah ke 'spv_desain' secara manual (lihat docs/PANDUAN-DEV.md, bagian pindah ke production).
alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members add constraint team_members_role_check
  check (role in ('designer', 'spv_desain', 'prodev', 'anggota', 'spv', 'bod', 'admin'));

-- Email akun yang sedang login (kosong untuk requester tanpa login).
create or replace function public.current_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.team_members where email = public.current_email() and active);
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.team_members where email = public.current_email() and active and role = 'admin');
$$;

-- Peran akun yang sedang login (null bila bukan anggota aktif). Padanan JS: src/lib/roles.js.
create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.team_members where email = public.current_email() and active;
$$;

-- ─── Peran v9 (8 Des 2026): Direksi (bod), Admin, SPV, Anggota ─────
-- Peran = tingkat akses. Tim = keanggotaan board (board_members). Tim Desain = board slug 'desain' (kind 'desain').
-- SPV = divisions.spv_email: semua yang bisa dilakukan admin, terbatas di divisinya. Padanan JS: src/lib/roles.js.
-- plpgsql supaya fungsi boleh dibuat sebelum tabel divisions/boards ada (dibuat di bagian board umum).

-- Akun ini SPV divisi tsb?
create or replace function public.is_spv_of(p_division text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.is_member() and exists (select 1 from public.divisions where id = p_division and spv_email = public.current_email());
end;
$$;

-- Akun ini anggota (bukan tamu) tim dengan slug board tsb?
create or replace function public.in_team(p_slug text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.is_member() and exists (
    select 1 from public.board_members m join public.boards b on b.id = m.board_id
    where b.slug = p_slug and m.email = public.current_email() and m.access = 'anggota');
end;
$$;

-- Admin, atau SPV divisi tempat tim itu berada.
create or replace function public.leads_team(p_slug text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.is_admin() or exists (select 1 from public.boards b where b.slug = p_slug and public.is_spv_of(b.division_id));
end;
$$;

-- Melihat board desain (task, checklist, waktu kerja, riwayat, lampiran): Direksi, admin, SPV Marketing, anggota Tim Desain.
create or replace function public.can_see_design()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return coalesce(public.my_role() = 'bod', false) or public.leads_team('desain') or public.in_team('desain');
end;
$$;

-- Mengubah task desain (Direksi hanya melihat).
create or replace function public.can_edit_design()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.leads_team('desain') or public.in_team('desain');
end;
$$;

-- Pemimpin tim desain (SPV divisinya / admin): mulai task milik PIC lain, ubah/pulihkan task terhapus, Audit desain.
create or replace function public.is_design_lead()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.leads_team('desain');
end;
$$;

-- Melihat data Prodev lama (prodev_projects/prodev_updates, "tampilan lama").
create or replace function public.can_see_prodev()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return coalesce(public.my_role() = 'bod', false) or public.leads_team('prodev') or public.in_team('prodev');
end;
$$;

-- Dipakai aplikasi setelah login Google: apakah email ini anggota aktif?
create or replace function public.my_membership()
returns public.team_members
language sql
stable
security definer
set search_path = public
as $$
  select * from public.team_members where email = public.current_email() and active;
$$;

-- Nama pelaku untuk riwayat: nama anggota, email lain yang login, atau "sistem" (tugas terjadwal).
create or replace function public.actor_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select name from public.team_members where email = public.current_email()),
    nullif(public.current_email(), ''),
    case when coalesce(auth.jwt() ->> 'role', '') = 'anon' then 'requester' end,
    'sistem'
  );
$$;

-- ─── Task: 1 baris = 1 request desain ───────────────────────────
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  category text not null default 'Lainnya',
  division text not null default 'Lainnya',
  requester_name text not null default '',
  description text not null default '',
  due_date date,
  status text not null default 'request' check (status in ('request', 'on_progress', 'delay', 'finish')),
  pic text,                                               -- penanggung jawab (nama anggota)
  delay_reason text,                                      -- alasan ditunda, hanya saat status delay
  attachments jsonb not null default '[]'::jsonb,         -- [{id, name, size, type: image|pdf, path, url, thumbPath, thumbUrl}]
  reference_links jsonb not null default '[]'::jsonb,     -- [{id, url}]
  result_links jsonb not null default '[]'::jsonb,        -- [{id, url}]
  created_at timestamptz not null default now(),
  started_at timestamptz,                                 -- pertama kali diambil
  finished_at timestamptz,                                -- terakhir masuk Finish
  attachments_deleted_at timestamptz,                     -- lampiran dihapus otomatis
  deleted_at timestamptz,                                 -- arsip (hapus = sembunyikan)
  deleted_by text,
  updated_at timestamptz not null default now(),
  constraint tasks_pic_wajib check (status = 'request' or pic is not null),
  constraint tasks_lampiran_maks check (jsonb_array_length(attachments) <= 5)
);

-- Link hasil desain opsional sejak 2 Nov 2026 (dulu wajib saat Finish).
alter table public.tasks drop constraint if exists tasks_link_hasil_wajib;

create index if not exists tasks_created_at_idx on public.tasks (created_at desc);
create index if not exists tasks_finished_at_idx on public.tasks (finished_at desc) where status = 'finish';
create index if not exists tasks_status_idx on public.tasks (status) where deleted_at is null;

-- ─── Checklist: 1 baris = 1 item, bisa dibagi ke beberapa desainer ──
create table if not exists public.task_checklist (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  text text not null check (length(trim(text)) > 0),
  assignee text,
  done boolean not null default false,
  done_at timestamptz,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists task_checklist_task_idx on public.task_checklist (task_id, position);

-- ─── Sesi waktu per kolom: dari request masuk sampai Finish ─────
-- Setiap pindah kolom menutup sesi lama dan membuka sesi baru (status = kolomnya).
-- Masuk Finish menutup sesi tanpa membuka yang baru; revisi membuka sesi lagi.
create table if not exists public.work_sessions (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  started_by text
);
alter table public.work_sessions add column if not exists status text not null default 'on_progress';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'work_sessions_status_check') then
    alter table public.work_sessions add constraint work_sessions_status_check check (status in ('request', 'on_progress', 'delay'));
  end if;
end;
$$;
create index if not exists work_sessions_task_idx on public.work_sessions (task_id);
create unique index if not exists work_sessions_satu_berjalan on public.work_sessions (task_id) where ended_at is null;

-- Lengkapi data lama (sebelum waktu per kolom ada), sekali saja:
-- 1) waktu di Request = dari request masuk sampai pertama diambil;
-- 2) task yang sedang di Request/Delay tanpa sesi berjalan dibuka sesinya.
insert into public.work_sessions (task_id, status, started_at, ended_at)
select t.id, 'request', t.created_at, t.started_at
from public.tasks t
where t.started_at is not null
  and not exists (select 1 from public.work_sessions w where w.task_id = t.id and w.status = 'request');
insert into public.work_sessions (task_id, status, started_at)
select t.id, t.status, case when t.status = 'request' and t.started_at is null then t.created_at else t.updated_at end
from public.tasks t
where t.status in ('request', 'delay')
  and not exists (select 1 from public.work_sessions w where w.task_id = t.id and w.ended_at is null);

-- ─── Riwayat / audit: hanya ditulis trigger, tidak bisa diubah ──
create table if not exists public.task_history (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks (id) on delete cascade,
  created_at timestamptz not null default now(),
  actor_email text,
  actor_name text not null,
  action text not null,
  changes jsonb not null default '[]'::jsonb             -- [{field, before, after}]
);
create index if not exists task_history_task_idx on public.task_history (task_id, created_at desc);
create index if not exists task_history_created_idx on public.task_history (created_at desc);

-- ─── Penanda "sudah dilihat" per akun (badge Baru) ──────────────
create table if not exists public.task_reads (
  task_id uuid not null references public.tasks (id) on delete cascade,
  member_email text not null,
  read_at timestamptz not null default now(),
  primary key (task_id, member_email)
);

-- ─── Jam kerja: Senin–Jumat 08.00–17.00 WIB ─────────────────────
-- Padanannya di JS: workMinutesBetween() di src/lib/worktime.js. Keduanya harus sama.
create or replace function public.work_minutes(p_start timestamptz, p_end timestamptz)
returns integer
language sql
immutable
as $$
  with b as (
    select (p_start at time zone 'Asia/Jakarta') as s, (p_end at time zone 'Asia/Jakarta') as e
  )
  select coalesce(floor(sum(
    greatest(0, extract(epoch from least(b.e, d + time '17:00') - greatest(b.s, d + time '08:00')))
  ) / 60)::int, 0)
  from b, generate_series(b.s::date, b.e::date, interval '1 day') as d
  where p_end > p_start and extract(isodow from d) < 6;
$$;

-- ─── Perbandingan isi task untuk riwayat ────────────────────────
-- Lampiran dan link dicatat sebagai daftar nama/URL. Padanan JS: taskChanges() di src/data/taskModel.js.
-- Catatan hasil (9 Des 2026): diisi saat Finish, terutama untuk task bantuan; tampil di kartu peminta.
alter table public.tasks add column if not exists result_note text;

create or replace function public.task_changes(o public.tasks, n public.tasks)
returns jsonb
language sql
stable
as $$
  select coalesce(jsonb_agg(jsonb_build_object('field', v.field, 'before', v.before, 'after', v.after) order by v.ord), '[]'::jsonb)
  from (values
    (1, 'title', to_jsonb(o.title), to_jsonb(n.title)),
    (2, 'category', to_jsonb(o.category), to_jsonb(n.category)),
    (3, 'division', to_jsonb(o.division), to_jsonb(n.division)),
    (4, 'requester_name', to_jsonb(o.requester_name), to_jsonb(n.requester_name)),
    (5, 'description', to_jsonb(o.description), to_jsonb(n.description)),
    (6, 'due_date', to_jsonb(o.due_date), to_jsonb(n.due_date)),
    (7, 'status', to_jsonb(o.status), to_jsonb(n.status)),
    (8, 'pic', to_jsonb(o.pic), to_jsonb(n.pic)),
    (9, 'delay_reason', to_jsonb(o.delay_reason), to_jsonb(n.delay_reason)),
    (10, 'attachments',
      (select coalesce(jsonb_agg(e->'name'), '[]'::jsonb) from jsonb_array_elements(o.attachments) e),
      (select coalesce(jsonb_agg(e->'name'), '[]'::jsonb) from jsonb_array_elements(n.attachments) e)),
    (11, 'reference_links',
      (select coalesce(jsonb_agg(e->'url'), '[]'::jsonb) from jsonb_array_elements(o.reference_links) e),
      (select coalesce(jsonb_agg(e->'url'), '[]'::jsonb) from jsonb_array_elements(n.reference_links) e)),
    (12, 'result_links',
      (select coalesce(jsonb_agg(e->'url'), '[]'::jsonb) from jsonb_array_elements(o.result_links) e),
      (select coalesce(jsonb_agg(e->'url'), '[]'::jsonb) from jsonb_array_elements(n.result_links) e)),
    (13, 'result_note', to_jsonb(o.result_note), to_jsonb(n.result_note))
  ) as v(ord, field, before, after)
  where v.before is distinct from v.after;
$$;

-- Nama aksi dari perpindahan kolom. Padanan JS: historyAction() di src/data/taskModel.js.
create or replace function public.task_action(old_status text, new_status text)
returns text
language sql
immutable
as $$
  select case
    when old_status = new_status then 'diubah'
    when old_status = 'request' and new_status = 'on_progress' then 'diambil'
    when old_status = 'finish' then 'revisi'
    when new_status = 'delay' then 'ditunda'
    when old_status = 'delay' and new_status = 'on_progress' then 'dilanjutkan'
    when new_status = 'finish' then 'selesai'
    when new_status = 'request' then 'dilepas'
    else 'dipindah'
  end;
$$;

-- ─── Trigger task ───────────────────────────────────────────────

-- Sebelum ubah: aturan arsip + pembukuan otomatis saat pindah kolom.
create or replace function public.tasks_before_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Task terarsip hanya bisa diubah SPV Tim Desain/admin, atau oleh sistem (tanpa akun: Edge Function hapus-lampiran / SQL Editor).
  if old.deleted_at is not null and not public.is_design_lead() and public.current_email() <> ''
     and coalesce(current_setting('infarm.sistem', true), '') <> '1' then
    raise exception 'task_terhapus' using errcode = '42501';
  end if;
  -- Lampiran baru ditambahkan setelah lampiran lama dihapus otomatis: hitungan hapus otomatis berlaku lagi.
  if new.attachments is distinct from old.attachments and jsonb_array_length(new.attachments) > 0
     and new.attachments_deleted_at is not distinct from old.attachments_deleted_at then
    new.attachments_deleted_at := null;
  end if;
  if old.deleted_at is not null and new.deleted_at is null then
    new.deleted_by := null;
  elsif old.deleted_at is null and new.deleted_at is not null then
    new.deleted_by := public.current_email();
  end if;

  if new.status is distinct from old.status then
    -- PIC ditentukan di kolom Request; yang boleh memindahkan keluar dari Request hanya PIC itu sendiri
    -- atau SPV Tim Desain/admin. Perubahan dari SQL Editor/dashboard (tanpa akun) tidak dibatasi.
    if old.status = 'request' and public.current_email() <> '' and not public.is_design_lead()
       and new.pic is distinct from (select name from public.team_members where email = public.current_email()) then
      raise exception 'bukan_pic' using errcode = '42501';
    end if;
    if new.status = 'on_progress' and new.started_at is null then
      new.started_at := now();
    end if;
    if new.status = 'finish' then
      new.finished_at := now();
    elsif old.status = 'finish' then
      new.finished_at := null;                            -- revisi
    end if;
  end if;
  if new.status <> 'delay' then
    new.delay_reason := null;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists tasks_before_update on public.tasks;
create trigger tasks_before_update before update on public.tasks
  for each row execute function public.tasks_before_update();

-- Request baru: selalu bersih, apa pun yang dikirim browser.
create or replace function public.tasks_before_insert()
returns trigger
language plpgsql
as $$
begin
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists tasks_before_insert on public.tasks;
create trigger tasks_before_insert before insert on public.tasks
  for each row execute function public.tasks_before_insert();

-- Setelah tambah/ubah: sesi waktu kerja + riwayat.
create or replace function public.tasks_after_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changes jsonb;
  v_action text;
begin
  -- Sesi waktu per kolom: tutup sesi lama, buka sesi kolom baru (kecuali Finish).
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    update public.work_sessions set ended_at = now() where task_id = new.id and ended_at is null;
  end if;
  if new.status <> 'finish' and (tg_op = 'INSERT' or new.status is distinct from old.status) then
    insert into public.work_sessions (task_id, status, started_by) values (new.id, new.status, nullif(public.current_email(), ''))
    on conflict do nothing;
  end if;

  if tg_op = 'INSERT' then
    insert into public.task_history (task_id, actor_email, actor_name, action)
    values (new.id, nullif(public.current_email(), ''),
            coalesce(nullif(trim(new.requester_name), '') || ' (requester)', public.actor_name()), 'dibuat');
    return new;
  end if;

  v_changes := public.task_changes(old, new);
  v_action := case
    when old.deleted_at is null and new.deleted_at is not null then 'dihapus'
    when old.deleted_at is not null and new.deleted_at is null then 'dipulihkan'
    when old.attachments_deleted_at is null and new.attachments_deleted_at is not null then 'lampiran_dihapus'
    when old.status = 'request' and new.status = 'request' and new.pic is distinct from old.pic then
      case when new.pic is null then 'pic_dilepas' else 'pic_ditentukan' end
    else public.task_action(old.status, new.status)
  end;
  if v_changes <> '[]'::jsonb or v_action in ('dihapus', 'dipulihkan', 'lampiran_dihapus') then
    insert into public.task_history (task_id, actor_email, actor_name, action, changes)
    values (new.id, nullif(public.current_email(), ''), public.actor_name(), v_action, v_changes);
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_after_write on public.tasks;
create trigger tasks_after_write after insert or update on public.tasks
  for each row execute function public.tasks_after_write();

-- Checklist ikut tercatat di riwayat task.
create or replace function public.checklist_after_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task uuid := coalesce(new.task_id, old.task_id);
  v_before text;
  v_after text;
begin
  -- Task dihapus permanen (mis. dari dashboard): checklist ikut terhapus, tidak perlu dicatat.
  if not exists (select 1 from public.tasks where id = v_task) then
    return null;
  end if;
  if tg_op <> 'INSERT' then
    v_before := old.text || ' · ' || coalesce(old.assignee, '-') || case when old.done then ' · selesai' else '' end;
  end if;
  if tg_op <> 'DELETE' then
    v_after := new.text || ' · ' || coalesce(new.assignee, '-') || case when new.done then ' · selesai' else '' end;
  end if;
  if v_before is distinct from v_after then
    insert into public.task_history (task_id, actor_email, actor_name, action, changes)
    values (v_task, nullif(public.current_email(), ''), public.actor_name(), 'checklist',
            jsonb_build_array(jsonb_build_object('field', 'checklist', 'before', v_before, 'after', v_after)));
  end if;
  return null;
end;
$$;

drop trigger if exists checklist_after_write on public.task_checklist;
create trigger checklist_after_write after insert or update or delete on public.task_checklist
  for each row execute function public.checklist_after_write();

create or replace function public.checklist_before_write()
returns trigger
language plpgsql
as $$
begin
  if new.done and not coalesce(old.done, false) then
    new.done_at := now();
  elsif not new.done then
    new.done_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists checklist_before_write on public.task_checklist;
create trigger checklist_before_write before insert or update on public.task_checklist
  for each row execute function public.checklist_before_write();

-- ─── Hak akses (RLS) ────────────────────────────────────────────
alter table public.team_members enable row level security;
alter table public.tasks enable row level security;
alter table public.task_checklist enable row level security;
alter table public.work_sessions enable row level security;
alter table public.task_history enable row level security;
alter table public.task_reads enable row level security;

revoke all on public.team_members, public.tasks, public.task_checklist, public.work_sessions,
  public.task_history, public.task_reads from anon, authenticated;

grant insert on public.tasks to anon, authenticated;
grant select, update on public.tasks to authenticated;
grant select, insert, update, delete on public.task_checklist to authenticated;
grant select on public.work_sessions, public.task_history to authenticated;
grant select, insert on public.task_reads to authenticated;
grant select, insert, update, delete on public.team_members to authenticated;
-- Edge Function hapus-lampiran (service role): membaca task dan mengosongkan lampiran.
-- Proyek Supabase baru tidak lagi memberi izin tabel ke service_role secara otomatis.
grant select, update on public.tasks to service_role;

-- Requester: hanya request baru yang bersih (tanpa PIC, hasil, status lain).
drop policy if exists "Kirim request baru" on public.tasks;
create policy "Kirim request baru" on public.tasks
  for insert to anon, authenticated
  with check (
    status = 'request' and pic is null and delay_reason is null
    and started_at is null and finished_at is null
    and attachments_deleted_at is null and deleted_at is null and deleted_by is null
    and result_links = '[]'::jsonb
  );

-- Board desain: dilihat Tim Desain, BOD, admin; diubah Tim Desain dan admin (BOD hanya melihat; Prodev tidak).
drop policy if exists "Anggota melihat task" on public.tasks;
create policy "Anggota melihat task" on public.tasks
  for select to authenticated using (public.can_see_design());

drop policy if exists "Anggota mengubah task" on public.tasks;
create policy "Anggota mengubah task" on public.tasks
  for update to authenticated using (public.can_edit_design()) with check (public.can_edit_design());

drop policy if exists "Anggota mengelola checklist" on public.task_checklist;
drop policy if exists "Melihat checklist" on public.task_checklist;
create policy "Melihat checklist" on public.task_checklist
  for select to authenticated using (public.can_see_design());
drop policy if exists "Menambah checklist" on public.task_checklist;
create policy "Menambah checklist" on public.task_checklist
  for insert to authenticated with check (public.can_edit_design());
drop policy if exists "Mengubah checklist" on public.task_checklist;
create policy "Mengubah checklist" on public.task_checklist
  for update to authenticated using (public.can_edit_design()) with check (public.can_edit_design());
drop policy if exists "Menghapus checklist" on public.task_checklist;
create policy "Menghapus checklist" on public.task_checklist
  for delete to authenticated using (public.can_edit_design());

drop policy if exists "Anggota melihat sesi kerja" on public.work_sessions;
create policy "Anggota melihat sesi kerja" on public.work_sessions
  for select to authenticated using (public.can_see_design());

drop policy if exists "Anggota melihat riwayat" on public.task_history;
create policy "Anggota melihat riwayat" on public.task_history
  for select to authenticated using (public.can_see_design());

drop policy if exists "Penanda baca milik sendiri" on public.task_reads;
create policy "Penanda baca milik sendiri" on public.task_reads
  for all to authenticated
  using (public.can_see_design() and member_email = public.current_email())
  with check (public.can_see_design() and member_email = public.current_email());

drop policy if exists "Anggota melihat daftar anggota" on public.team_members;
create policy "Anggota melihat daftar anggota" on public.team_members
  for select to authenticated using (public.is_member());

-- Selalu sisakan minimal satu admin aktif (dicek di akhir transaksi, jadi reset-anggota.sql tetap bisa
-- menghapus semua lalu mengisi ulang dalam satu transaksi).
create or replace function public.team_members_admin_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.team_members where role = 'admin' and active) then
    raise exception 'admin_terakhir' using errcode = '23514';
  end if;
  return null;
end;
$$;

drop trigger if exists team_members_admin_guard on public.team_members;
create constraint trigger team_members_admin_guard after update or delete on public.team_members
  deferrable initially deferred
  for each row execute function public.team_members_admin_guard();

drop policy if exists "Admin mengelola anggota" on public.team_members;
create policy "Admin mengelola anggota" on public.team_members
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on function public.is_member(), public.is_admin(), public.my_membership(), public.actor_name(),
  public.my_role(), public.can_see_design(), public.can_edit_design(), public.is_design_lead(), public.can_see_prodev(),
  public.is_spv_of(text), public.in_team(text), public.leads_team(text) from public;
grant execute on function public.is_member(), public.is_admin(), public.my_membership(), public.current_email(),
  public.my_role(), public.can_see_design(), public.can_edit_design(), public.is_design_lead(), public.can_see_prodev(),
  public.is_spv_of(text), public.in_team(text), public.leads_team(text) to anon, authenticated;
grant execute on function public.work_minutes(timestamptz, timestamptz) to authenticated;

-- ─── Penyimpanan lampiran (foto + PDF) ──────────────────────────
-- Bucket publik "references": <id task>/<id file>.<ext>. Nama file acak (UUID), tidak bisa ditebak.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('references', 'references', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Upload lampiran request" on storage.objects;
create policy "Upload lampiran request" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'references');

drop policy if exists "Anggota melihat lampiran" on storage.objects;
create policy "Anggota melihat lampiran" on storage.objects
  for select to authenticated
  using (bucket_id = 'references' and public.can_see_design());

drop policy if exists "Anggota menghapus lampiran" on storage.objects;
create policy "Anggota menghapus lampiran" on storage.objects
  for delete to authenticated
  using (bucket_id = 'references' and public.can_edit_design());

-- ════════════════════════════════════════════════════════════════
-- Modul Prodev: Pengembangan (tahap MD-2, 30 Nov 2026)
-- Satu proyek = satu produk yang sedang dikembangkan. Tahap bebas per produk (daftar teks),
-- kondisi tetap (berjalan/tertahan/selesai/batal/gagal). Perjalanan produk = prodev_updates (tidak bisa diubah/dihapus).
-- Prodev dan admin mengubah; BOD hanya melihat; Tim Desain tidak melihat.
-- ════════════════════════════════════════════════════════════════

create or replace function public.can_edit_prodev()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.leads_team('prodev') or public.in_team('prodev');
end;
$$;

-- Update "internal" (harga, vendor, MOQ). Sekarang sama dengan can_see_prodev().
create or replace function public.can_see_prodev_internal()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.can_see_prodev();
end;
$$;

create table if not exists public.prodev_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  category text not null default 'Lainnya',
  requested_by text not null default '',                 -- peminta (divisi / orang)
  target_date date,
  pic text,                                              -- nama anggota Prodev
  stages jsonb not null default '[]'::jsonb,             -- ["Riset ide", "Cari vendor", ...] urut
  current_stage text not null,
  condition text not null default 'berjalan',
  stage_since timestamptz not null default now(),        -- sejak kapan di tahap ini (dashboard: terlalu lama)
  created_at timestamptz not null default now(),
  created_by text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,                                -- arsip (hapus = sembunyikan)
  deleted_by text,
  constraint prodev_tahapan check (jsonb_typeof(stages) = 'array' and jsonb_array_length(stages) between 1 and 30),
  constraint prodev_tahap_ada check (stages ? current_stage),
  constraint prodev_kondisi check (condition in ('berjalan', 'tertahan', 'selesai', 'batal', 'gagal'))
);
create index if not exists prodev_projects_updated_idx on public.prodev_projects (updated_at desc);

create table if not exists public.prodev_updates (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.prodev_projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  author_email text,
  author_name text not null default '',
  kind text not null default 'update',                  -- update (ditulis Prodev) | dibuat/diubah/dihapus/dipulihkan (trigger)
  stage text,
  condition text,
  note text not null default '',
  link text,
  internal boolean not null default false,
  changes jsonb not null default '[]'::jsonb,           -- [{field, before, after}] untuk kind diubah
  constraint prodev_updates_kind check (kind in ('update', 'dibuat', 'diubah', 'dihapus', 'dipulihkan')),
  constraint prodev_updates_kondisi check (condition is null or condition in ('berjalan', 'tertahan', 'selesai', 'batal', 'gagal'))
);
create index if not exists prodev_updates_project_idx on public.prodev_updates (project_id, created_at desc);

-- 8 Des 2026: kondisi kelima "gagal" (Gagal launching). Label di aplikasi: selesai = Sudah launching, batal = Dihentikan.
alter table public.prodev_projects drop constraint if exists prodev_kondisi;
alter table public.prodev_projects add constraint prodev_kondisi
  check (condition in ('berjalan', 'tertahan', 'selesai', 'batal', 'gagal'));
alter table public.prodev_updates drop constraint if exists prodev_updates_kondisi;
alter table public.prodev_updates add constraint prodev_updates_kondisi
  check (condition is null or condition in ('berjalan', 'tertahan', 'selesai', 'batal', 'gagal'));

-- Sebelum tambah/ubah proyek: waktu, pembuat, arsip, tahap aktif harus ada di daftar tahapan.
create or replace function public.prodev_projects_before()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.stage_since := now();
    new.created_by := nullif(public.current_email(), '');
    new.deleted_at := null;
    new.deleted_by := null;
  else
    if new.current_stage is distinct from old.current_stage then
      new.stage_since := now();
    end if;
    if old.deleted_at is null and new.deleted_at is not null then
      new.deleted_by := public.current_email();
    elsif new.deleted_at is null then
      new.deleted_by := null;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists prodev_projects_before on public.prodev_projects;
create trigger prodev_projects_before before insert or update on public.prodev_projects
  for each row execute function public.prodev_projects_before();

-- Setelah tambah/ubah proyek: catat di perjalanan produk (dibuat, diubah dengan rincian, dihapus, dipulihkan).
-- Perubahan tahap/kondisi dari "Tambah update" sudah tercatat sebagai update itu sendiri (penanda infarm.prodev_sync).
create or replace function public.prodev_projects_after()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changes jsonb;
  v_kind text;
begin
  if tg_op = 'INSERT' then
    insert into public.prodev_updates (project_id, author_email, author_name, kind, stage, condition)
    values (new.id, nullif(public.current_email(), ''), public.actor_name(), 'dibuat', new.current_stage, new.condition);
    return null;
  end if;
  if coalesce(current_setting('infarm.prodev_sync', true), '') = '1' then
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('field', v.field, 'before', v.before, 'after', v.after) order by v.ord), '[]'::jsonb)
  into v_changes
  from (values
    (1, 'name', to_jsonb(old.name), to_jsonb(new.name)),
    (2, 'category', to_jsonb(old.category), to_jsonb(new.category)),
    (3, 'requested_by', to_jsonb(old.requested_by), to_jsonb(new.requested_by)),
    (4, 'target_date', to_jsonb(old.target_date), to_jsonb(new.target_date)),
    (5, 'pic', to_jsonb(old.pic), to_jsonb(new.pic)),
    (6, 'stages', old.stages, new.stages),
    (7, 'current_stage', to_jsonb(old.current_stage), to_jsonb(new.current_stage)),
    (8, 'condition', to_jsonb(old.condition), to_jsonb(new.condition))
  ) as v(ord, field, before, after)
  where v.before is distinct from v.after;
  v_kind := case
    when old.deleted_at is null and new.deleted_at is not null then 'dihapus'
    when old.deleted_at is not null and new.deleted_at is null then 'dipulihkan'
    else 'diubah'
  end;
  if v_changes <> '[]'::jsonb or v_kind <> 'diubah' then
    insert into public.prodev_updates (project_id, author_email, author_name, kind, stage, condition, changes)
    values (new.id, nullif(public.current_email(), ''), public.actor_name(), v_kind, new.current_stage, new.condition, v_changes);
  end if;
  return null;
end;
$$;

drop trigger if exists prodev_projects_after on public.prodev_projects;
create trigger prodev_projects_after after insert or update on public.prodev_projects
  for each row execute function public.prodev_projects_after();

-- Update dari Prodev: penulis diisi database (tidak bisa dipalsukan), tahap harus ada di proyek,
-- tahap/kondisi kosong = tetap seperti sekarang.
create or replace function public.prodev_updates_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.prodev_projects;
begin
  new.created_at := now();
  new.author_email := nullif(public.current_email(), '');
  new.author_name := public.actor_name();
  if new.kind <> 'update' then
    return new;                                          -- baris dari trigger proyek
  end if;
  select * into p from public.prodev_projects where id = new.project_id;
  if p.id is null then
    raise exception 'proyek_tidak_ada' using errcode = '23503';
  end if;
  if p.deleted_at is not null then
    raise exception 'proyek_terhapus' using errcode = '42501';
  end if;
  new.stage := coalesce(nullif(trim(new.stage), ''), p.current_stage);
  new.condition := coalesce(new.condition, p.condition);
  if not (p.stages ? new.stage) then
    raise exception 'tahap_tidak_ada' using errcode = '23514';
  end if;
  new.note := trim(coalesce(new.note, ''));
  new.link := nullif(trim(coalesce(new.link, '')), '');
  new.changes := '[]'::jsonb;
  if new.note = '' and new.link is null and new.stage = p.current_stage and new.condition = p.condition then
    raise exception 'update_kosong' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists prodev_updates_before_insert on public.prodev_updates;
create trigger prodev_updates_before_insert before insert on public.prodev_updates
  for each row execute function public.prodev_updates_before_insert();

-- Setelah update dari Prodev: tahap aktif dan kondisi proyek ikut berubah.
create or replace function public.prodev_updates_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind = 'update' then
    perform set_config('infarm.prodev_sync', '1', true);
    update public.prodev_projects
      set current_stage = new.stage, condition = new.condition
      where id = new.project_id and (current_stage is distinct from new.stage or condition is distinct from new.condition);
    update public.prodev_projects set updated_at = now() where id = new.project_id;
    perform set_config('infarm.prodev_sync', '', true);
  end if;
  return null;
end;
$$;

drop trigger if exists prodev_updates_after_insert on public.prodev_updates;
create trigger prodev_updates_after_insert after insert on public.prodev_updates
  for each row execute function public.prodev_updates_after_insert();

alter table public.prodev_projects enable row level security;
alter table public.prodev_updates enable row level security;
revoke all on public.prodev_projects, public.prodev_updates from anon, authenticated;
grant select, insert, update on public.prodev_projects to authenticated;
grant select, insert on public.prodev_updates to authenticated;

drop policy if exists "Prodev melihat proyek" on public.prodev_projects;
create policy "Prodev melihat proyek" on public.prodev_projects
  for select to authenticated using (public.can_see_prodev());
drop policy if exists "Prodev menambah proyek" on public.prodev_projects;
create policy "Prodev menambah proyek" on public.prodev_projects
  for insert to authenticated with check (public.can_edit_prodev());
drop policy if exists "Prodev mengubah proyek" on public.prodev_projects;
create policy "Prodev mengubah proyek" on public.prodev_projects
  for update to authenticated using (public.can_edit_prodev()) with check (public.can_edit_prodev());

drop policy if exists "Prodev melihat perjalanan" on public.prodev_updates;
create policy "Prodev melihat perjalanan" on public.prodev_updates
  for select to authenticated using (public.can_see_prodev() and (not internal or public.can_see_prodev_internal()));
drop policy if exists "Prodev menulis update" on public.prodev_updates;
create policy "Prodev menulis update" on public.prodev_updates
  for insert to authenticated with check (public.can_edit_prodev() and kind = 'update');

revoke all on function public.can_edit_prodev(), public.can_see_prodev_internal() from public;
grant execute on function public.can_edit_prodev(), public.can_see_prodev_internal() to anon, authenticated;

-- ════════════════════════════════════════════════════════════════
-- Modul Prodev: Katalog produk (tahap MD-3, 30 Nov 2026)
-- Produk induk (catalog_products) + SKU (catalog_skus). Product knowledge 13 bagian disimpan di kolom knowledge
-- (jsonb, kunci per bagian, isi teks). SKU yang masih disiapkan di Pengembangan punya project_id dan product_id
-- kosong; "Terbitkan ke katalog" membuat produk induk dan memindahkan SKU itu ke sana.
-- Kode SKU unik di seluruh katalog dan Pengembangan (tidak peka huruf besar/kecil).
-- Riwayat: catalog_history (katalog) dan prodev_updates (SKU di Pengembangan), ditulis trigger, tidak bisa diubah.
-- Prodev dan admin mengubah; BOD hanya melihat; Tim Desain tidak melihat.
-- ════════════════════════════════════════════════════════════════

create table if not exists public.catalog_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  category text not null default 'Lainnya',
  status text not null default 'aktif',
  origin text not null default 'lama',                   -- lama | pengembangan
  project_id uuid unique references public.prodev_projects (id) on delete set null,
  knowledge jsonb not null default '{}'::jsonb,          -- {"ringkasan": "...", "manfaat": "baris1\nbaris2", ...}
  created_at timestamptz not null default now(),
  created_by text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text,
  constraint catalog_status check (status in ('aktif', 'akan_launching', 'tidak_diproduksi')),
  constraint catalog_origin check (origin in ('lama', 'pengembangan')),
  constraint catalog_knowledge check (jsonb_typeof(knowledge) = 'object')
);
create index if not exists catalog_products_name_idx on public.catalog_products (lower(name));
-- SKU induk (Kategori-SKU dari kode Kategori-SKU-Varian, mis. NT-GUANO untuk NT-GUANO-500). Opsional, unik, huruf besar.
alter table public.catalog_products add column if not exists parent_code text;
alter table public.catalog_products drop constraint if exists catalog_parent_code;
alter table public.catalog_products add constraint catalog_parent_code
  check (parent_code is null or (parent_code = upper(parent_code) and parent_code !~ '\s' and length(parent_code) > 0));
create unique index if not exists catalog_products_parent_code_key on public.catalog_products (parent_code);
-- SKU induk = bagian "Kategori-SKU" dari kode SKU Kategori-SKU-Varian (mis. GT-POLYBAG). Unik bila diisi.
alter table public.catalog_products add column if not exists parent_code text;
alter table public.catalog_products drop constraint if exists catalog_parent_code_format;
alter table public.catalog_products add constraint catalog_parent_code_format
  check (parent_code is null or (parent_code = upper(trim(parent_code)) and length(parent_code) > 0 and parent_code !~ '\s'));
create unique index if not exists catalog_products_parent_code_key on public.catalog_products (parent_code) where parent_code is not null;

create table if not exists public.catalog_skus (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code = upper(trim(code)) and length(code) > 0),
  product_id uuid references public.catalog_products (id) on delete cascade,
  project_id uuid references public.prodev_projects (id) on delete set null,
  name text not null default '',
  size text not null default '',                         -- isi / ukuran
  packaging text not null default '',
  barcode text not null default '',
  status text not null default 'aktif',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalog_sku_status check (status in ('aktif', 'tidak_aktif')),
  constraint catalog_sku_induk check (product_id is not null or project_id is not null)
);
create unique index if not exists catalog_skus_code_key on public.catalog_skus (code);
create index if not exists catalog_skus_product_idx on public.catalog_skus (product_id);
create index if not exists catalog_skus_project_idx on public.catalog_skus (project_id);

create table if not exists public.catalog_history (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.catalog_products (id) on delete cascade,
  created_at timestamptz not null default now(),
  actor_email text,
  actor_name text not null default '',
  action text not null,          -- dibuat, diterbitkan, diubah, dihapus, dipulihkan, sku_ditambah, sku_diubah, sku_dihapus
  changes jsonb not null default '[]'::jsonb
);
create index if not exists catalog_history_product_idx on public.catalog_history (product_id, created_at desc);

-- Perjalanan produk di Pengembangan mencatat SKU dan penerbitan.
alter table public.prodev_updates drop constraint if exists prodev_updates_kind;
alter table public.prodev_updates add constraint prodev_updates_kind
  check (kind in ('update', 'dibuat', 'diubah', 'dihapus', 'dipulihkan', 'diterbitkan'));

-- Teks SKU singkat untuk riwayat: "KODE · nama · isi".
create or replace function public.sku_label(s public.catalog_skus)
returns text
language sql
immutable
as $$
  select concat_ws(' · ', s.code, nullif(s.name, ''), nullif(s.size, ''));
$$;

create or replace function public.catalog_products_before()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.name := trim(new.name);
  new.parent_code := nullif(upper(trim(coalesce(new.parent_code, ''))), '');
  new.category := coalesce(nullif(trim(new.category), ''), 'Lainnya');
  -- Bagian kosong dibuang supaya hitungan kelengkapan jujur.
  new.knowledge := coalesce((select jsonb_object_agg(k, v) from jsonb_each(new.knowledge) as e(k, v)
                             where jsonb_typeof(v) = 'string' and trim(v #>> '{}') <> ''), '{}'::jsonb);
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := nullif(public.current_email(), '');
    new.deleted_at := null;
    new.deleted_by := null;
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.origin := old.origin;
    new.project_id := old.project_id;
    if old.deleted_at is null and new.deleted_at is not null then
      new.deleted_by := public.current_email();
    elsif new.deleted_at is null then
      new.deleted_by := null;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists catalog_products_before on public.catalog_products;
create trigger catalog_products_before before insert or update on public.catalog_products
  for each row execute function public.catalog_products_before();

create or replace function public.catalog_products_after()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changes jsonb;
  v_action text;
begin
  if tg_op = 'INSERT' then
    insert into public.catalog_history (product_id, actor_email, actor_name, action)
    values (new.id, nullif(public.current_email(), ''), public.actor_name(),
            case when new.origin = 'pengembangan' then 'diterbitkan' else 'dibuat' end);
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('field', v.field, 'before', v.before, 'after', v.after) order by v.ord, v.field), '[]'::jsonb)
  into v_changes
  from (
    select 1 as ord, 'name' as field, to_jsonb(old.name) as before, to_jsonb(new.name) as after
    union all select 2, 'parent_code', to_jsonb(old.parent_code), to_jsonb(new.parent_code)
    union all select 2, 'parent_code', to_jsonb(old.parent_code), to_jsonb(new.parent_code)
    union all select 2, 'category', to_jsonb(old.category), to_jsonb(new.category)
    union all select 3, 'status', to_jsonb(old.status), to_jsonb(new.status)
    union all
    select 4, 'knowledge.' || k, old.knowledge -> k, new.knowledge -> k
    from (select jsonb_object_keys(old.knowledge) as k union select jsonb_object_keys(new.knowledge)) keys
  ) v
  where v.before is distinct from v.after;
  v_action := case
    when old.deleted_at is null and new.deleted_at is not null then 'dihapus'
    when old.deleted_at is not null and new.deleted_at is null then 'dipulihkan'
    else 'diubah'
  end;
  if v_changes <> '[]'::jsonb or v_action <> 'diubah' then
    insert into public.catalog_history (product_id, actor_email, actor_name, action, changes)
    values (new.id, nullif(public.current_email(), ''), public.actor_name(), v_action, v_changes);
  end if;
  return null;
end;
$$;

drop trigger if exists catalog_products_after on public.catalog_products;
create trigger catalog_products_after after insert or update on public.catalog_products
  for each row execute function public.catalog_products_after();

create or replace function public.catalog_skus_before()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.code := upper(trim(new.code));
  new.name := trim(coalesce(new.name, ''));
  new.size := trim(coalesce(new.size, ''));
  new.packaging := trim(coalesce(new.packaging, ''));
  new.barcode := trim(coalesce(new.barcode, ''));
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
  end if;
  if new.product_id is not null and exists (select 1 from public.catalog_products p where p.id = new.product_id and p.deleted_at is not null) then
    raise exception 'produk_terhapus' using errcode = '42501';
  end if;
  if new.product_id is null and new.project_id is not null
     and exists (select 1 from public.prodev_projects p where p.id = new.project_id and p.deleted_at is not null) then
    raise exception 'proyek_terhapus' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists catalog_skus_before on public.catalog_skus;
create trigger catalog_skus_before before insert or update on public.catalog_skus
  for each row execute function public.catalog_skus_before();

-- Riwayat SKU: di katalog → catalog_history; masih di Pengembangan → perjalanan produk.
create or replace function public.catalog_skus_after()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.catalog_skus := case when tg_op = 'DELETE' then old else new end;
  v_action text;
  v_changes jsonb;
begin
  if coalesce(current_setting('infarm.catalog_sync', true), '') = '1' then
    return null;                                          -- penerbitan: dicatat oleh terbitkan_ke_katalog()
  end if;
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_agg(jsonb_build_object('field', v.field, 'before', v.before, 'after', v.after) order by v.ord), '[]'::jsonb)
    into v_changes
    from (values
      (1, 'code', to_jsonb(old.code), to_jsonb(new.code)),
      (2, 'name', to_jsonb(old.name), to_jsonb(new.name)),
      (3, 'size', to_jsonb(old.size), to_jsonb(new.size)),
      (4, 'packaging', to_jsonb(old.packaging), to_jsonb(new.packaging)),
      (5, 'barcode', to_jsonb(old.barcode), to_jsonb(new.barcode)),
      (6, 'status', to_jsonb(old.status), to_jsonb(new.status))
    ) as v(ord, field, before, after)
    where v.before is distinct from v.after;
    if v_changes = '[]'::jsonb then
      return null;
    end if;
  end if;
  v_action := case tg_op when 'INSERT' then 'sku_ditambah' when 'DELETE' then 'sku_dihapus' else 'sku_diubah' end;
  if r.product_id is not null then
    if tg_op = 'DELETE' and not exists (select 1 from public.catalog_products where id = r.product_id) then
      return null;                                        -- produk induk ikut dihapus permanen
    end if;
    insert into public.catalog_history (product_id, actor_email, actor_name, action, changes)
    values (r.product_id, nullif(public.current_email(), ''), public.actor_name(), v_action,
            case when tg_op = 'UPDATE' then jsonb_build_array(jsonb_build_object('field', 'sku', 'before', to_jsonb(public.sku_label(old)), 'after', to_jsonb(public.sku_label(new))))
                 else jsonb_build_array(jsonb_build_object('field', 'sku', 'before', case when tg_op = 'DELETE' then to_jsonb(public.sku_label(r)) end,
                                                                         'after', case when tg_op = 'INSERT' then to_jsonb(public.sku_label(r)) end)) end);
  elsif r.project_id is not null and exists (select 1 from public.prodev_projects where id = r.project_id) then
    insert into public.prodev_updates (project_id, kind, stage, condition, changes)
    select p.id, 'diubah', p.current_stage, p.condition,
           jsonb_build_array(jsonb_build_object('field', 'sku',
             'before', case when tg_op <> 'INSERT' then to_jsonb(public.sku_label(old)) end,
             'after', case when tg_op <> 'DELETE' then to_jsonb(public.sku_label(new)) end))
    from public.prodev_projects p where p.id = r.project_id;
  end if;
  return null;
end;
$$;

drop trigger if exists catalog_skus_after on public.catalog_skus;
create trigger catalog_skus_after after insert or update or delete on public.catalog_skus
  for each row execute function public.catalog_skus_after();

-- Tambah produk induk + SKU sekaligus (semua atau tidak sama sekali). Hak akses tetap lewat RLS (security invoker).
-- p_skus: [{"code": "...", "name": "...", "size": "...", "packaging": "...", "barcode": "..."}]
drop function if exists public.katalog_tambah_produk(text, text, text, jsonb);
create or replace function public.katalog_tambah_produk(p_name text, p_parent_code text, p_category text, p_status text, p_skus jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.catalog_products (name, parent_code, category, status)
  values (p_name, p_parent_code, p_category, coalesce(nullif(p_status, ''), 'aktif'))
  returning id into v_id;
  insert into public.catalog_skus (product_id, code, name, size, packaging, barcode)
  select v_id, s.code, coalesce(s.name, ''), coalesce(s.size, ''), coalesce(s.packaging, ''), coalesce(s.barcode, '')
  from jsonb_to_recordset(coalesce(p_skus, '[]'::jsonb)) as s(code text, name text, size text, packaging text, barcode text);
  return v_id;
end;
$$;

-- Isi atau ubah satu bagian product knowledge tanpa menimpa bagian lain (dua orang bisa mengisi bersamaan).
-- Teks kosong = bagian dikosongkan. Hak akses lewat RLS (security invoker).
create or replace function public.katalog_isi_bagian(p_product uuid, p_key text, p_text text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_key not in ('ringkasan', 'deskripsi', 'manfaat', 'keunggulan', 'cara_pakai', 'komposisi', 'sasaran',
                   'peringatan', 'penyimpanan', 'izin', 'faq', 'pelengkap', 'materi') then
    raise exception 'bagian_tidak_ada' using errcode = '22023';
  end if;
  update public.catalog_products
    set knowledge = case when trim(coalesce(p_text, '')) = '' then knowledge - p_key
                         else jsonb_set(knowledge, array[p_key], to_jsonb(trim(p_text))) end
    where id = p_product and deleted_at is null;
  if not found then
    raise exception 'produk_terhapus' using errcode = '42501';
  end if;
end;
$$;

-- Terbitkan produk Pengembangan yang sudah Selesai ke katalog: produk induk dibuat, SKU-nya pindah ke sana.
create or replace function public.terbitkan_ke_katalog(p_project uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.prodev_projects;
  v_id uuid;
  v_n int;
begin
  if not public.can_edit_prodev() then
    raise exception 'tidak_diizinkan' using errcode = '42501';
  end if;
  select * into p from public.prodev_projects where id = p_project for update;
  if p.id is null or p.deleted_at is not null then
    raise exception 'proyek_tidak_ada' using errcode = '23503';
  end if;
  if p.condition <> 'selesai' then
    raise exception 'belum_selesai' using errcode = '23514';
  end if;
  if exists (select 1 from public.catalog_products where project_id = p.id) then
    raise exception 'sudah_terbit' using errcode = '23505';
  end if;
  select count(*) into v_n from public.catalog_skus where project_id = p.id and product_id is null;
  if v_n = 0 then
    raise exception 'sku_kosong' using errcode = '23514';
  end if;
  insert into public.catalog_products (name, category, status, origin, project_id)
  values (p.name, p.category, 'akan_launching', 'pengembangan', p.id)
  returning id into v_id;
  perform set_config('infarm.catalog_sync', '1', true);
  update public.catalog_skus set product_id = v_id where project_id = p.id and product_id is null;
  perform set_config('infarm.catalog_sync', '', true);
  insert into public.prodev_updates (project_id, kind, stage, condition, note)
  values (p.id, 'diterbitkan', p.current_stage, p.condition, v_n || ' SKU terbit di katalog');
  return v_id;
end;
$$;

alter table public.catalog_products enable row level security;
alter table public.catalog_skus enable row level security;
alter table public.catalog_history enable row level security;
revoke all on public.catalog_products, public.catalog_skus, public.catalog_history from anon, authenticated;
grant select, insert, update on public.catalog_products to authenticated;
grant select, insert, update, delete on public.catalog_skus to authenticated;
grant select on public.catalog_history to authenticated;

drop policy if exists "Prodev melihat katalog" on public.catalog_products;
create policy "Prodev melihat katalog" on public.catalog_products
  for select to authenticated using (public.can_see_prodev());
drop policy if exists "Prodev menambah katalog" on public.catalog_products;
create policy "Prodev menambah katalog" on public.catalog_products
  for insert to authenticated with check (public.can_edit_prodev() and origin = 'lama' and project_id is null);
drop policy if exists "Prodev mengubah katalog" on public.catalog_products;
create policy "Prodev mengubah katalog" on public.catalog_products
  for update to authenticated using (public.can_edit_prodev()) with check (public.can_edit_prodev());

drop policy if exists "Prodev melihat SKU" on public.catalog_skus;
create policy "Prodev melihat SKU" on public.catalog_skus
  for select to authenticated using (public.can_see_prodev());
drop policy if exists "Prodev menambah SKU" on public.catalog_skus;
create policy "Prodev menambah SKU" on public.catalog_skus
  for insert to authenticated with check (public.can_edit_prodev());
drop policy if exists "Prodev mengubah SKU" on public.catalog_skus;
create policy "Prodev mengubah SKU" on public.catalog_skus
  for update to authenticated using (public.can_edit_prodev()) with check (public.can_edit_prodev());
drop policy if exists "Prodev menghapus SKU" on public.catalog_skus;
create policy "Prodev menghapus SKU" on public.catalog_skus
  for delete to authenticated using (public.can_edit_prodev());

drop policy if exists "Prodev melihat riwayat katalog" on public.catalog_history;
create policy "Prodev melihat riwayat katalog" on public.catalog_history
  for select to authenticated using (public.can_see_prodev());

revoke all on function public.katalog_tambah_produk(text, text, text, text, jsonb), public.katalog_isi_bagian(uuid, text, text), public.terbitkan_ke_katalog(uuid) from public;
grant execute on function public.katalog_tambah_produk(text, text, text, text, jsonb), public.katalog_isi_bagian(uuid, text, text), public.terbitkan_ke_katalog(uuid) to authenticated;

-- ═══════════════════════════════════════════════════════════════
-- Board umum untuk semua tim (8 Des 2026). Mockup: https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (Page 2).
-- Divisi › Board tim › Kolom (status) › Kartu › Subtask. Setiap kolom dipetakan ke satu kelompok status
-- (belum/berjalan/tertahan/selesai) supaya dashboard, analitik, dan "Semua tim" berlaku untuk tim mana pun.
-- Kartu ditutup (dihentikan/gagal) = keluar dari board, tetap tersimpan. Riwayat ditulis trigger.
-- Board Desain lama (tabel tasks) belum dipindah; "Minta bantuan" ke Tim Desain membuat request di tabel tasks.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.divisions (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null,
  position int not null default 0
);
-- SPV divisi (satu per divisi): bisa mengerjakan semua board di divisinya. Diatur Admin.
alter table public.divisions add column if not exists spv_email text;

create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  division_id text not null references public.divisions (id),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  role_default text,                                   -- anggota dengan peran ini otomatis menjadi anggota board
  card_label text not null default 'Kartu',            -- sebutan kartu, mis. "Produk"
  first_label text not null default 'Kartu baru',      -- tombol tambah, mis. "Usulan produk"
  features jsonb not null default '{}'::jsonb,         -- {subtask, tamu, bantuan, ...}
  position int not null default 0,
  created_at timestamptz not null default now()
);
-- Jenis board (8 Des 2026): 'umum' = mesin board ini; 'desain' = Tim Desain (task di tabel tasks, board lama).
-- Board 'desain' hanya dipakai untuk divisi dan keanggotaan tim, tanpa kolom/kartu.
alter table public.boards add column if not exists kind text not null default 'umum';
alter table public.boards drop constraint if exists boards_kind_check;
alter table public.boards add constraint boards_kind_check check (kind in ('umum', 'desain', 'pribadi'));
-- Tugas pribadi (11 Des 2026, pilihan C): satu board 'pribadi' per akun, dibuat otomatis lewat papan_pribadi() dari Tugas saya.
-- Tanpa divisi (bukan tim). Akses lewat private_access(): pemilik dan Admin mengubah; Direksi melihat milik SPV/Anggota;
-- SPV melihat milik Anggota di divisinya. Milik Direksi/Admin hanya untuk pemiliknya (dan Admin).
alter table public.boards add column if not exists owner_email text;
alter table public.boards alter column division_id drop not null;
alter table public.boards drop constraint if exists boards_divisi_wajib;
alter table public.boards add constraint boards_divisi_wajib check (kind = 'pribadi' or division_id is not null);
alter table public.boards drop constraint if exists boards_pribadi_pemilik;
alter table public.boards add constraint boards_pribadi_pemilik check (kind <> 'pribadi' or owner_email is not null);
create unique index if not exists boards_pribadi_satu on public.boards (owner_email) where kind = 'pribadi';
-- 12 Des 2026 (mockup Page 13): papan pribadi tidak lagi tampil sebagai kanban. Tugas pribadi = kartu dengan cards.private_owner (email pemilik),
-- di board tim tempat pemiliknya menjadi anggota, atau "Tanpa board" (tetap disimpan di board 'pribadi' miliknya, hanya tampil di Tugas saya).
-- Hanya pemilik, Direksi, dan Admin yang melihatnya (private_card_access()). SPV tidak lagi melihat tugas pribadi Anggota.

create table if not exists public.board_columns (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  position int not null default 0,
  status_group text not null check (status_group in ('belum', 'berjalan', 'tertahan', 'selesai')),
  reason_required boolean not null default false,
  unique (board_id, name)
);

create table if not exists public.board_members (
  board_id uuid not null references public.boards (id) on delete cascade,
  email text not null,
  access text not null default 'anggota' check (access in ('anggota', 'tamu')),
  primary key (board_id, email)
);

-- Template subtask per kategori: items = [{"column": "Riset", "title": "..."}].
create table if not exists public.board_templates (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  name text not null,
  items jsonb not null default '[]'::jsonb,
  unique (board_id, name)
);
-- 11 Des 2026: board_templates = daftar kategori kartu per board (urutan = position); items boleh kosong (kategori tanpa subtask).
alter table public.board_templates add column if not exists position int not null default 0;

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id),
  column_id uuid not null references public.board_columns (id),
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  category text not null default '',
  requested_by text not null default '',
  pic text,
  target_date date,
  position double precision not null default 0,
  column_since timestamptz not null default now(),
  hold_reason text,                                    -- alasan di kolom yang mewajibkan alasan (Tertahan)
  closed text check (closed in ('dihentikan', 'gagal')),
  closed_reason text,
  closed_at timestamptz,
  help_for_card uuid references public.cards (id),     -- kartu ini dibuat sebagai bantuan untuk kartu lain
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint cards_tutup_beralasan check (closed is null or length(trim(coalesce(closed_reason, ''))) > 0)
);
alter table public.cards add column if not exists private_owner text;
create index if not exists cards_private_owner_idx on public.cards (private_owner) where private_owner is not null;
create index if not exists cards_board_idx on public.cards (board_id, column_id);

create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  column_id uuid references public.board_columns (id) on delete set null,   -- kelompok (tahap) subtask
  title text not null check (length(trim(title)) > 0),
  pic text,
  due_date date,
  done boolean not null default false,
  done_at timestamptz,
  position double precision not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists subtasks_card_idx on public.subtasks (card_id);
-- Jadwal (8 Des 2026): tanggal mulai opsional (rentang di Timeline/Kalender); tanpa mulai = hanya deadline.
alter table public.subtasks add column if not exists start_date date;
alter table public.subtasks drop constraint if exists subtasks_mulai_check;
alter table public.subtasks add constraint subtasks_mulai_check check (start_date is null or due_date is null or start_date <= due_date);
-- Rencana tahap per kartu (opsional, tidak mengikat): {"<column_id>": {"start": "YYYY-MM-DD", "end": "YYYY-MM-DD"}}.
alter table public.cards add column if not exists stage_plan jsonb not null default '{}'::jsonb;
-- Tamu kartu (8 Des 2026): tamu board hanya melihat kartu yang terkait dengannya (diundang di kartu, PIC kartu/subtask, pernah berkomentar).
alter table public.cards add column if not exists guests text[] not null default '{}';
-- Hasil bantuan (9 Des 2026): link + catatan dari penolong saat kartu bantuan selesai; dikirim ke kartu peminta lewat status_bantuan().
alter table public.cards add column if not exists result_links jsonb not null default '[]'::jsonb;
alter table public.cards add column if not exists result_note text;

create table if not exists public.card_comments (
  id bigint generated always as identity primary key,
  card_id uuid not null references public.cards (id) on delete cascade,
  author_email text,
  author_name text not null default '',
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);
create index if not exists card_comments_card_idx on public.card_comments (card_id, created_at);

create table if not exists public.card_history (
  id bigint generated always as identity primary key,
  card_id uuid not null references public.cards (id) on delete cascade,
  actor_email text,
  actor_name text not null default '',
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists card_history_card_idx on public.card_history (card_id, created_at);

-- Permintaan bantuan dari kartu ke tim lain (Desain = request di tabel tasks; board umum = kartu baru).
create table if not exists public.card_help (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  target text not null,                                -- 'desain' atau slug board
  target_task uuid,
  target_card uuid references public.cards (id),
  title text not null,
  due_date date,
  created_by text,
  created_by_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists card_help_card_idx on public.card_help (card_id);

-- ─── Hak akses board ────────────────────────────────────────────
-- 'edit' (anggota board / peran default board / admin), 'comment' (tamu), 'view' (BOD), null (tidak ada akses).
-- Akses board 'pribadi' (11 Des 2026; 12 Des 2026: SPV tidak lagi melihat). Padanan JS: privateVisible() + boardAccess() di boardModel.js.
-- 12 Des 2026 sore (keputusan pemilik proyek, membatalkan aturan siang): SPV melihat tugas pribadi Anggota yang menjadi anggota tim di divisinya.
-- Padanan JS: spvSeesOwner() di boardModel.js.
create or replace function public.spv_sees_owner(p_owner text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.my_role() = 'spv' and exists (
    select 1 from public.team_members o
    join public.board_members m on m.email = o.email and m.access = 'anggota'
    join public.boards tb on tb.id = m.board_id and tb.kind <> 'pribadi'
    join public.divisions d on d.id = tb.division_id
    where o.email = p_owner and o.role = 'anggota' and d.spv_email = public.current_email());
$$;
revoke all on function public.spv_sees_owner(text) from public, anon;
grant execute on function public.spv_sees_owner(text) to authenticated;

-- Akses kartu pribadi (12 Des 2026): pemilik dan Admin = edit, Direksi = view (milik Anggota/SPV), SPV = view (milik Anggota di divisinya),
-- selain itu tidak ada. Padanan JS: privateCardAccess() di boardModel.js.
create or replace function public.private_card_access(p_owner text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.my_role() is null or p_owner is null then null
    when p_owner = public.current_email() then 'edit'
    when public.my_role() = 'admin' then 'edit'
    when public.my_role() = 'bod' and exists (select 1 from public.team_members o where o.email = p_owner and o.role in ('anggota', 'spv')) then 'view'
    when public.spv_sees_owner(p_owner) then 'view'
    else null
  end;
$$;

create or replace function public.private_access(p_board uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.my_role() is null then null
    when b.owner_email = public.current_email() then 'edit'
    when public.my_role() = 'admin' then 'edit'
    when public.my_role() = 'bod' and o.role in ('anggota', 'spv') then 'view'
    when o.role = 'anggota' and public.spv_sees_owner(o.email) then 'view'
    else null
  end
  from public.boards b left join public.team_members o on o.email = b.owner_email
  where b.id = p_board;
$$;

create or replace function public.board_access(p_board uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.my_role() is null then null
    when exists (select 1 from public.boards b where b.id = p_board and b.kind = 'pribadi') then public.private_access(p_board)
    when public.my_role() = 'admin' then 'edit'
    when exists (select 1 from public.boards b join public.divisions d on d.id = b.division_id
                 where b.id = p_board and d.spv_email = public.current_email()) then 'edit'
    when exists (select 1 from public.board_members m where m.board_id = p_board and m.email = public.current_email() and m.access = 'anggota') then 'edit'
    when exists (select 1 from public.board_members m where m.board_id = p_board and m.email = public.current_email() and m.access = 'tamu') then 'comment'
    when public.my_role() = 'bod' then 'view'
    else null
  end;
$$;

-- Akses satu kartu: sama dengan board-nya, kecuali tamu (comment) hanya untuk kartu yang terkait dengannya.
create or replace function public.card_access(p_card uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  k public.cards;
  a text;
  me text := public.current_email();
  nm text;
begin
  select * into k from public.cards where id = p_card;
  if k.id is null then return null; end if;
  if k.private_owner is not null then return public.private_card_access(k.private_owner); end if;
  a := public.board_access(k.board_id);
  if a is distinct from 'comment' then return a; end if;
  select name into nm from public.team_members where email = me;
  if me = any (k.guests) or k.created_by = me or (nm is not null and k.pic = nm)
     or exists (select 1 from public.subtasks s where s.card_id = k.id and nm is not null and s.pic = nm)
     or exists (select 1 from public.card_comments m where m.card_id = k.id and m.author_email = me) then
    return 'comment';
  end if;
  return null;
end;
$$;

-- ─── Trigger kartu ──────────────────────────────────────────────
create or replace function public.cards_before()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  col public.board_columns;
  v_stage uuid;
  v_from_pos int;
  v_open int;
  v_cat text;
  v_owner text;
  v_owner_name text;
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := nullif(public.current_email(), '');
    new.column_since := now();
    new.closed := null; new.closed_reason := null; new.closed_at := null; new.deleted_at := null;
    -- Kartu di board 'pribadi' selalu milik pemilik board itu.
    select owner_email into v_owner from public.boards where id = new.board_id and kind = 'pribadi';
    if v_owner is not null then new.private_owner := v_owner; end if;
    -- 12 Des 2026: kartu pribadi hanya dibuat untuk diri sendiri.
    if new.private_owner is not null and new.private_owner is distinct from public.current_email()
       and coalesce(current_setting('infarm.sistem', true), '') <> '1' then
      raise exception 'pribadi_pemilik' using hint = 'Tugas pribadi hanya bisa dibuat untuk dirimu sendiri.';
    end if;
  elsif new.private_owner is distinct from old.private_owner and coalesce(current_setting('infarm.sistem', true), '') <> '1' then
    raise exception 'pribadi_tetap' using hint = 'Status pribadi kartu tidak bisa diubah.';
  end if;
  -- Kartu pribadi: PIC selalu pemiliknya, tanpa tamu (padanan JS di boardStore createCard/updateCard).
  if new.private_owner is not null then
    select name into v_owner_name from public.team_members where email = new.private_owner;
    if v_owner_name is not null then new.pic := v_owner_name; end if;
    if coalesce(array_length(new.guests, 1), 0) > 0 then
      raise exception 'pribadi_tamu' using hint = 'Tugas pribadi tidak bisa diberi tamu.';
    end if;
  end if;
  select * into col from public.board_columns where id = new.column_id;
  if col.id is null or col.board_id <> new.board_id then
    raise exception 'kolom_salah' using hint = 'Kolom tidak ada di board ini.';
  end if;
  if tg_op = 'UPDATE' then
    if new.board_id <> old.board_id and coalesce(current_setting('infarm.sistem', true), '') <> '1' then
      raise exception 'board_tetap' using hint = 'Kartu tidak bisa dipindah ke board lain.';
    end if;
    if old.deleted_at is not null and new.deleted_at is not null and not public.is_admin()
       and coalesce(current_setting('infarm.sistem', true), '') <> '1' then
      raise exception 'kartu_terhapus' using hint = 'Kartu ini sudah dihapus.';
    end if;
    if new.column_id is distinct from old.column_id then
      new.column_since := now();
      -- 10 Des 2026: pindah maju ditolak selama subtask di tahap sekarang (dan tahap yang dilewati) belum selesai.
      -- Ke Tertahan dan mundur tetap boleh. Salinan sistem (infarm.sistem = 1) tidak dibatasi. Padanan JS: moveBlockers().
      if coalesce(current_setting('infarm.sistem', true), '') <> '1' and col.status_group <> 'tertahan' then
        v_stage := public.card_active_stage(old.id);
        select position into v_from_pos from public.board_columns where id = v_stage;
        if v_from_pos is not null and col.position > v_from_pos then
          select count(*) into v_open from public.subtasks s join public.board_columns sc on sc.id = s.column_id
            where s.card_id = old.id and not s.done and sc.status_group <> 'tertahan'
              and sc.position >= v_from_pos and sc.position < col.position;
          if v_open > 0 then
            raise exception 'subtask_belum_selesai' using hint = format('%s subtask di tahap ini belum selesai. Selesaikan atau hapus dulu sebelum pindah.', v_open);
          end if;
        end if;
      end if;
    end if;
    if new.closed is not null and old.closed is null then
      new.closed_at := now();
    elsif new.closed is null then
      new.closed_reason := null; new.closed_at := null;
    end if;
  end if;
  if col.reason_required then
    if length(trim(coalesce(new.hold_reason, ''))) = 0 then
      raise exception 'alasan_wajib' using hint = 'Tulis alasan untuk kolom ini.';
    end if;
  else
    new.hold_reason := null;
  end if;
  -- Kategori per board (11 Des 2026, mockup Page 11): kategori harus ada di daftar board (board_templates; huruf besar/kecil disamakan),
  -- dan wajib diisi bila board mengatur features.kategori_wajib (kecuali kartu bantuan dari tim lain). Hanya dicek saat kategori diisi/diubah,
  -- jadi kartu lama tidak terkunci. Salinan sistem (infarm.sistem = 1) tidak dibatasi. Padanan JS: categoryError() di boardModel.js.
  if coalesce(current_setting('infarm.sistem', true), '') <> '1'
     and (tg_op = 'INSERT' or new.category is distinct from old.category) then
    new.category := trim(coalesce(new.category, ''));
    if new.category <> '' then
      select name into v_cat from public.board_templates where board_id = new.board_id and lower(name) = lower(new.category) limit 1;
      if v_cat is null then
        raise exception 'kategori_tidak_ada' using hint = 'Kategori itu tidak ada di daftar board ini.';
      end if;
      new.category := v_cat;
    elsif new.help_for_card is null and new.private_owner is null
      and exists (select 1 from public.boards where id = new.board_id and kind <> 'pribadi' and coalesce(features ->> 'kategori_wajib', '') = 'true')
      and exists (select 1 from public.board_templates where board_id = new.board_id) then
      raise exception 'kategori_wajib' using hint = 'Pilih kategori.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists cards_before on public.cards;
create trigger cards_before before insert or update on public.cards
  for each row execute function public.cards_before();

create or replace function public.card_log(p_card uuid, p_action text, p_detail jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.card_history (card_id, actor_email, actor_name, action, detail)
  values (p_card, nullif(public.current_email(), ''), public.actor_name(), p_action, coalesce(p_detail, '{}'::jsonb));
$$;

create or replace function public.cards_after()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changes jsonb;
begin
  if tg_op = 'INSERT' then
    perform public.card_log(new.id, 'dibuat', jsonb_build_object('column', (select name from public.board_columns where id = new.column_id)));
    return new;
  end if;
  if new.column_id is distinct from old.column_id then
    perform public.card_log(new.id, 'dipindah', jsonb_build_object(
      'from', (select name from public.board_columns where id = old.column_id),
      'to', (select name from public.board_columns where id = new.column_id),
      'from_id', old.column_id, 'to_id', new.column_id, 'reason', new.hold_reason));
  end if;
  if new.closed is not null and old.closed is null then
    perform public.card_log(new.id, 'ditutup', jsonb_build_object('kind', new.closed, 'reason', new.closed_reason));
  elsif new.closed is null and old.closed is not null then
    perform public.card_log(new.id, 'dibuka_lagi', '{}'::jsonb);
  end if;
  if new.deleted_at is not null and old.deleted_at is null then
    perform public.card_log(new.id, 'dihapus', '{}'::jsonb);
  elsif new.deleted_at is null and old.deleted_at is not null then
    perform public.card_log(new.id, 'dipulihkan', '{}'::jsonb);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('field', f, 'before', b, 'after', a)), '[]'::jsonb) into v_changes
  from (values
    ('title', to_jsonb(old.title), to_jsonb(new.title)),
    ('description', to_jsonb(old.description), to_jsonb(new.description)),
    ('category', to_jsonb(old.category), to_jsonb(new.category)),
    ('requested_by', to_jsonb(old.requested_by), to_jsonb(new.requested_by)),
    ('pic', to_jsonb(old.pic), to_jsonb(new.pic)),
    ('target_date', to_jsonb(old.target_date), to_jsonb(new.target_date)),
    ('stage_plan', old.stage_plan, new.stage_plan),
    ('guests', to_jsonb(old.guests), to_jsonb(new.guests)),
    ('result_links', (select coalesce(jsonb_agg(e->'url'), '[]'::jsonb) from jsonb_array_elements(old.result_links) e),
                     (select coalesce(jsonb_agg(e->'url'), '[]'::jsonb) from jsonb_array_elements(new.result_links) e)),
    ('result_note', to_jsonb(old.result_note), to_jsonb(new.result_note))
  ) as x(f, b, a)
  where b is distinct from a;
  if jsonb_array_length(v_changes) > 0 then
    perform public.card_log(new.id, 'diubah', jsonb_build_object('changes', v_changes));
  end if;
  return new;
end;
$$;
drop trigger if exists cards_after on public.cards;
create trigger cards_after after insert or update on public.cards
  for each row execute function public.cards_after();

-- ─── Trigger subtask ────────────────────────────────────────────
-- Tahap aktif kartu (9 Des 2026 sore): kolom kartu sekarang; bila kartu di kolom kelompok Tertahan = kolom tempat kartu berhenti
-- (asal pindahan terakhir ke kolom itu). null = tidak diketahui (tidak membatasi). Padanan JS: activeStageId() di boardModel.js.
create or replace function public.card_active_stage(p_card uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select case when c.status_group = 'tertahan' then (
      select nullif(h.detail ->> 'from_id', '')::uuid from public.card_history h
      where h.card_id = k.id and h.action = 'dipindah' and h.detail ->> 'to_id' = k.column_id::text
      order by h.created_at desc, h.id desc limit 1)
    else k.column_id end
  from public.cards k left join public.board_columns c on c.id = k.column_id
  where k.id = p_card;
$$;

create or replace function public.subtasks_before()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stage uuid;
begin
  if new.column_id is not null and not exists (
    select 1 from public.board_columns c join public.cards k on k.board_id = c.board_id where c.id = new.column_id and k.id = new.card_id
  ) then
    raise exception 'kolom_salah' using hint = 'Kelompok subtask tidak ada di board ini.';
  end if;
  -- 10 Des 2026: subtask baru wajib punya PIC, dan PIC tidak bisa dikosongkan. Salinan sistem (infarm.sistem = 1) tidak dibatasi.
  if coalesce(current_setting('infarm.sistem', true), '') <> '1' and length(trim(coalesce(new.pic, ''))) = 0
     and (tg_op = 'INSERT' or length(trim(coalesce(old.pic, ''))) > 0) then
    raise exception 'pic_wajib' using hint = 'Pilih PIC subtask.';
  end if;
  -- 12 Des 2026: subtask kartu pribadi hanya untuk pemiliknya (orang lain tidak bisa melihat kartunya).
  if coalesce(current_setting('infarm.sistem', true), '') <> '1' and exists (
    select 1 from public.cards k join public.team_members o on o.email = k.private_owner
    where k.id = new.card_id and o.name is distinct from new.pic) then
    raise exception 'pribadi_pic' using hint = 'PIC subtask tugas pribadi hanya pemiliknya.';
  end if;
  -- 9 Des 2026 sore: subtask hanya bisa ditandai selesai saat kartu berada di tahap subtask itu (padanan JS: canCheckSubtask()).
  -- 16 Des 2026 (mockup kemudahan 4.2 A): yang dikunci hanya tahap yang belum dicapai kartu. Subtask di tahap sekarang dan tahap
  -- yang sudah dilewati (mis. ditambahkan setelah kartu pindah) tetap bisa ditandai selesai.
  -- Hanya UPDATE belum → selesai: salinan sistem (salin_desain_ke_uji) boleh memasukkan subtask yang sudah selesai; membuka lagi selalu boleh.
  if tg_op = 'UPDATE' and new.done and not old.done and new.column_id is not null then
    v_stage := public.card_active_stage(new.card_id);
    if v_stage is not null and v_stage <> new.column_id
       and (select s.position from public.board_columns s where s.id = new.column_id)
         > (select a.position from public.board_columns a where a.id = v_stage) then
      raise exception 'tahap_belum' using hint = 'Subtask ini ada di tahap yang belum dicapai kartu. Pindahkan kartu ke tahap itu dulu.';
    end if;
  end if;
  if new.done and (tg_op = 'INSERT' or not old.done) then
    new.done_at := now();
  elsif not new.done then
    new.done_at := null;
  end if;
  return new;
end;
$$;
drop trigger if exists subtasks_before on public.subtasks;
create trigger subtasks_before before insert or update on public.subtasks
  for each row execute function public.subtasks_before();

create or replace function public.subtasks_after()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.card_log(new.card_id, 'subtask_ditambah', jsonb_build_object('title', new.title, 'pic', new.pic, 'due', new.due_date));
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.cards where id = old.card_id) then
      perform public.card_log(old.card_id, 'subtask_dihapus', jsonb_build_object('title', old.title));
    end if;
    return old;
  elsif new.done and not old.done then
    perform public.card_log(new.card_id, 'subtask_selesai', jsonb_build_object('title', new.title, 'pic', new.pic, 'due', new.due_date));
  elsif not new.done and old.done then
    perform public.card_log(new.card_id, 'subtask_dibuka', jsonb_build_object('title', new.title));
  elsif (new.title, new.pic, new.due_date, new.column_id, new.start_date) is distinct from (old.title, old.pic, old.due_date, old.column_id, old.start_date) then
    perform public.card_log(new.card_id, 'subtask_diubah', jsonb_build_object('title', new.title, 'pic', new.pic, 'due', new.due_date, 'start', new.start_date,
      'before', jsonb_build_object('title', old.title, 'pic', old.pic, 'due', old.due_date, 'start', old.start_date)));
  end if;
  return new;
end;
$$;
drop trigger if exists subtasks_after on public.subtasks;
create trigger subtasks_after after insert or update or delete on public.subtasks
  for each row execute function public.subtasks_after();

create or replace function public.card_comments_before()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.author_email := nullif(public.current_email(), '');
  new.author_name := public.actor_name();
  new.created_at := now();
  return new;
end;
$$;
drop trigger if exists card_comments_before on public.card_comments;
create trigger card_comments_before before insert on public.card_comments
  for each row execute function public.card_comments_before();

-- ─── Minta bantuan tim lain ─────────────────────────────────────
-- Tim Desain: request baru di board desain (tabel tasks) dengan penanda di brief. Board umum: kartu di kolom pertama.
create or replace function public.minta_bantuan(p_card uuid, p_target text, p_title text, p_detail text, p_due date)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  k public.cards;
  b public.boards;
  tb public.boards;
  v_task uuid;
  v_card uuid;
  v_id uuid;
begin
  select * into k from public.cards where id = p_card and deleted_at is null;
  if k.id is null or public.board_access(k.board_id) is distinct from 'edit' then
    raise exception 'tidak_boleh' using hint = 'Aksi ini tidak diizinkan untuk akunmu.';
  end if;
  if k.private_owner is not null then
    raise exception 'pribadi_bantuan' using hint = 'Tugas pribadi tidak bisa meminta bantuan tim lain.';
  end if;
  if length(trim(coalesce(p_title, ''))) = 0 then
    raise exception 'judul_wajib' using hint = 'Isi butuh bantuan apa.';
  end if;
  select * into b from public.boards where id = k.board_id;
  if p_target = 'desain' then
    insert into public.tasks (title, category, division, requester_name, description, due_date)
    values (trim(p_title), 'Lainnya', (select name from public.divisions where id = b.division_id), public.actor_name(),
            format('[Bantuan untuk %s · %s] %s', b.name, k.title, coalesce(p_detail, '')), p_due)
    returning id into v_task;
  else
    select * into tb from public.boards where slug = p_target;
    if tb.id is null then
      raise exception 'tim_tidak_ada' using hint = 'Tim tujuan tidak ditemukan.';
    end if;
    insert into public.cards (board_id, column_id, title, description, requested_by, target_date, help_for_card)
    values (tb.id, (select id from public.board_columns where board_id = tb.id order by position limit 1), trim(p_title),
            format('[Bantuan untuk %s · %s] %s', b.name, k.title, coalesce(p_detail, '')), b.name, p_due, k.id)
    returning id into v_card;
  end if;
  insert into public.card_help (card_id, target, target_task, target_card, title, due_date, created_by, created_by_name)
  values (k.id, p_target, v_task, v_card, trim(p_title), p_due, nullif(public.current_email(), ''), public.actor_name())
  returning id into v_id;
  perform public.card_log(k.id, 'bantuan_diminta', jsonb_build_object('target', p_target, 'title', trim(p_title)));
  return v_id;
end;
$$;

-- 9 Des 2026: bantuan ke Tim Desain lewat form request desain lengkap (kategori, deadline, brief, lampiran, link).
-- Satu langkah: task desain (kolom Request) + catatan bantuan di kartu peminta + riwayat kartu. Lampiran sudah diunggah
-- aplikasi ke folder <id task>/ di Storage; path di luar folder itu ditolak supaya task tidak menunjuk file task lain.
create or replace function public.minta_bantuan_desain(p_card uuid, p_task jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  k public.cards;
  b public.boards;
  v_id uuid := coalesce(nullif(p_task->>'id', '')::uuid, gen_random_uuid());
  v_title text := trim(coalesce(p_task->>'title', ''));
  v_due date := nullif(p_task->>'due_date', '')::date;
  v_att jsonb := coalesce(p_task->'attachments', '[]'::jsonb);
  v_links jsonb := coalesce(p_task->'reference_links', '[]'::jsonb);
  v_help uuid;
begin
  select * into k from public.cards where id = p_card and deleted_at is null;
  if k.id is null or public.board_access(k.board_id) is distinct from 'edit' then
    raise exception 'tidak_boleh' using hint = 'Aksi ini tidak diizinkan untuk akunmu.';
  end if;
  if k.private_owner is not null then
    raise exception 'pribadi_bantuan' using hint = 'Tugas pribadi tidak bisa meminta bantuan tim lain.';
  end if;
  if length(v_title) = 0 then
    raise exception 'judul_wajib' using hint = 'Isi judul request.';
  end if;
  if v_due is null then
    raise exception 'deadline_wajib' using hint = 'Isi deadline request.';
  end if;
  if jsonb_typeof(v_att) <> 'array' or jsonb_typeof(v_links) <> 'array' then
    raise exception 'data_tidak_valid' using hint = 'Lampiran atau link tidak valid.';
  end if;
  if exists (select 1 from jsonb_array_elements(v_att) a
             where coalesce(a->>'path', '') not like v_id::text || '/%'
                or (a->>'thumbPath' is not null and a->>'thumbPath' not like v_id::text || '/%')) then
    raise exception 'data_tidak_valid' using hint = 'Lampiran tidak valid.';
  end if;
  select * into b from public.boards where id = k.board_id;
  insert into public.tasks (id, title, category, division, requester_name, description, due_date, attachments, reference_links)
  values (v_id, v_title,
          coalesce(nullif(trim(p_task->>'category'), ''), 'Lainnya'),
          coalesce(nullif(trim(p_task->>'division'), ''), (select name from public.divisions where id = b.division_id), 'Lainnya'),
          coalesce(nullif(trim(p_task->>'requester_name'), ''), public.actor_name()),
          format('[Bantuan untuk %s · %s] %s', b.name, k.title, trim(coalesce(p_task->>'description', ''))),
          v_due, v_att, v_links);
  insert into public.card_help (card_id, target, target_task, title, due_date, created_by, created_by_name)
  values (k.id, 'desain', v_id, v_title, v_due, nullif(public.current_email(), ''), public.actor_name())
  returning id into v_help;
  perform public.card_log(k.id, 'bantuan_diminta', jsonb_build_object('target', 'desain', 'title', v_title));
  return v_id;
end;
$$;

-- Status bantuan untuk kartu yang boleh dilihat (task desain tidak bisa dibaca langsung oleh Prodev).
-- 9 Des 2026: + tujuan (nama tim), id task/kartu tujuan, link + catatan hasil, waktu selesai. Kolom keluaran berubah,
-- jadi fungsi lama dihapus dulu (create or replace tidak bisa mengubah kolom keluaran).
drop function if exists public.status_bantuan(uuid[]);
create or replace function public.status_bantuan(p_cards uuid[])
returns table (id uuid, card_id uuid, target text, title text, due_date date, created_by_name text, created_at timestamptz,
               status text, status_group text, pic text,
               target_name text, target_task uuid, target_card uuid, result_links jsonb, result_note text, finished_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select h.id, h.card_id, h.target, h.title, h.due_date, h.created_by_name, h.created_at,
    case when h.target = 'desain' then t.status else c.name end,
    case when h.target = 'desain' then case t.status when 'request' then 'belum' when 'delay' then 'tertahan' when 'finish' then 'selesai' else 'berjalan' end
         else case when k2.closed is not null then 'ditutup' else c.status_group end end,
    coalesce(t.pic, k2.pic),
    case when h.target = 'desain' then 'Tim Desain' else coalesce(tb.name, h.target) end,
    h.target_task, h.target_card,
    coalesce(t.result_links, k2.result_links, '[]'::jsonb),
    coalesce(t.result_note, k2.result_note),
    case when h.target = 'desain' then t.finished_at when c.status_group = 'selesai' then k2.column_since end
  from public.card_help h
  join public.cards k on k.id = h.card_id
  left join public.tasks t on t.id = h.target_task
  left join public.cards k2 on k2.id = h.target_card
  left join public.board_columns c on c.id = k2.column_id
  left join public.boards tb on tb.id = k2.board_id
  where h.card_id = any (p_cards) and public.board_access(k.board_id) is not null;
$$;


-- ─── Admin: buat board dan atur kolom (8 Des 2026) ──────────────
-- Board baru: kolom bawaan (Antrean → Dikerjakan → Tertahan → Selesai) atau salinan kolom + template board lain.
create or replace function public.buat_board(p_division text, p_name text, p_slug text, p_card_label text, p_first_label text, p_copy_from uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  nb public.boards;
  v_slug text := lower(regexp_replace(regexp_replace(trim(coalesce(nullif(p_slug, ''), p_name)), '[^a-zA-Z0-9]+', '-', 'g'), '(^-+|-+$)', '', 'g'));
begin
  if not (public.is_admin() or public.is_spv_of(p_division)) then raise exception 'tidak_boleh'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'nama_wajib'; end if;
  if v_slug = '' then raise exception 'nama_wajib'; end if;
  if exists (select 1 from public.boards b where b.slug = v_slug) then raise exception 'slug_dipakai'; end if;
  insert into public.boards (slug, division_id, name, card_label, first_label, features, position)
  values (v_slug, p_division, trim(p_name), coalesce(nullif(trim(p_card_label), ''), 'Kartu'), coalesce(nullif(trim(p_first_label), ''), 'Kartu baru'),
          '{"subtask": true, "tamu": true, "bantuan": true}'::jsonb,
          (select coalesce(max(position), 0) + 1 from public.boards))
  returning * into nb;
  if p_copy_from is not null then
    insert into public.board_columns (board_id, name, position, status_group, reason_required)
      select nb.id, name, position, status_group, reason_required from public.board_columns where board_id = p_copy_from;
    insert into public.board_templates (board_id, name, items, position)
      select nb.id, name, items, position from public.board_templates where board_id = p_copy_from;
  end if;
  if not exists (select 1 from public.board_columns where board_id = nb.id) then
    insert into public.board_columns (board_id, name, position, status_group, reason_required) values
      (nb.id, 'Antrean', 1, 'belum', false), (nb.id, 'Dikerjakan', 2, 'berjalan', false),
      (nb.id, 'Tertahan', 3, 'tertahan', true), (nb.id, 'Selesai', 4, 'selesai', false);
  end if;
  return v_slug;
end;
$$;

-- Simpan semua kolom board sekaligus (urutan = urutan array): [{id?, name, group, reason}].
-- Kolom yang tidak ada di daftar dihapus (ditolak bila masih berisi kartu). Ganti nama ikut mengubah template subtask.
create or replace function public.atur_kolom(p_board uuid, p_cols jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c jsonb;
  i int := 0;
  keep uuid[] := '{}';
  cid uuid;
  ren jsonb := '{}'::jsonb;   -- nama lama → nama baru (kolom yang dipertahankan)
begin
  if not exists (select 1 from public.boards b where b.id = p_board and b.kind = 'umum'
                 and (public.is_admin() or public.is_spv_of(b.division_id))) then raise exception 'tidak_boleh'; end if;
  if jsonb_typeof(p_cols) <> 'array' or jsonb_array_length(p_cols) < 2 then raise exception 'kolom_minimal'; end if;
  if exists (select 1 from jsonb_array_elements(p_cols) x where length(trim(coalesce(x ->> 'name', ''))) = 0) then raise exception 'nama_wajib'; end if;
  if (select count(distinct lower(trim(x ->> 'name'))) from jsonb_array_elements(p_cols) x) <> jsonb_array_length(p_cols) then raise exception 'kolom_kembar'; end if;
  if exists (select 1 from public.cards k join public.board_columns bc on bc.id = k.column_id
             where bc.board_id = p_board and bc.id::text not in (select coalesce(x ->> 'id', '') from jsonb_array_elements(p_cols) x)) then
    raise exception 'kolom_berisi';
  end if;
  select coalesce(jsonb_object_agg(bc.name, trim(x ->> 'name')), '{}'::jsonb) into ren
    from public.board_columns bc join jsonb_array_elements(p_cols) x on x ->> 'id' = bc.id::text
    where bc.board_id = p_board;
  -- Nama sementara supaya menukar nama antar kolom tidak bentrok dengan unique (board_id, name).
  update public.board_columns set name = '~' || id::text where board_id = p_board;
  for c in select * from jsonb_array_elements(p_cols) loop
    i := i + 1;
    cid := nullif(c ->> 'id', '')::uuid;
    if cid is not null and exists (select 1 from public.board_columns where id = cid and board_id = p_board) then
      update public.board_columns set name = trim(c ->> 'name'), position = i, status_group = c ->> 'group',
        reason_required = coalesce((c ->> 'reason')::boolean, false) where id = cid;
    else
      insert into public.board_columns (board_id, name, position, status_group, reason_required)
        values (p_board, trim(c ->> 'name'), i, c ->> 'group', coalesce((c ->> 'reason')::boolean, false)) returning id into cid;
    end if;
    keep := keep || cid;
  end loop;
  delete from public.board_columns where board_id = p_board and not (id = any (keep));
  update public.board_templates t set items = coalesce((
    select jsonb_agg(jsonb_set(it, '{column}', to_jsonb(ren ->> (it ->> 'column'))) order by ord)
    from jsonb_array_elements(t.items) with ordinality as e(it, ord) where ren ? (it ->> 'column')
  ), '[]'::jsonb)
  where t.board_id = p_board;
end;
$$;

-- ─── RLS ────────────────────────────────────────────────────────
alter table public.divisions enable row level security;
alter table public.boards enable row level security;
alter table public.board_columns enable row level security;
alter table public.board_members enable row level security;
alter table public.board_templates enable row level security;
alter table public.cards enable row level security;
alter table public.subtasks enable row level security;
alter table public.card_comments enable row level security;
alter table public.card_history enable row level security;
alter table public.card_help enable row level security;

revoke all on public.divisions, public.boards, public.board_columns, public.board_members, public.board_templates,
  public.cards, public.subtasks, public.card_comments, public.card_history, public.card_help from anon, authenticated;
grant select on public.divisions, public.boards, public.board_columns, public.board_members, public.board_templates to authenticated;
grant insert, update, delete on public.divisions, public.boards, public.board_columns, public.board_members, public.board_templates to authenticated;
grant select, insert, update on public.cards to authenticated;
grant select, insert, update, delete on public.subtasks to authenticated;
grant select, insert on public.card_comments to authenticated;
grant select on public.card_history, public.card_help to authenticated;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['divisions', 'boards', 'board_columns', 'board_members', 'board_templates'] loop
    execute format('drop policy if exists "Anggota melihat %1$s" on public.%1$I', tbl);
    execute format('create policy "Anggota melihat %1$s" on public.%1$I for select to authenticated using (public.is_member())', tbl);
    execute format('drop policy if exists "Admin mengatur %1$s" on public.%1$I', tbl);
    execute format('create policy "Admin mengatur %1$s" on public.%1$I for all to authenticated using (public.is_admin()) with check (public.is_admin())', tbl);
  end loop;
end;
$$;

-- Board pribadi orang lain tidak terlihat sama sekali (11 Des 2026); board lain tetap terbaca semua anggota.
drop policy if exists "Anggota melihat boards" on public.boards;
create policy "Anggota melihat boards" on public.boards for select to authenticated
  using (public.is_member() and (kind <> 'pribadi' or public.private_access(id) is not null));

-- Board tugas pribadi akun ini: dibuat sekali bila belum ada (kolom Belum mulai → Dikerjakan → Tertahan → Selesai), lalu id-nya dikembalikan.
create or replace function public.papan_pribadi()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := public.current_email();
  v uuid;
begin
  if public.my_role() is null or me is null then raise exception 'tidak_boleh'; end if;
  select id into v from public.boards where kind = 'pribadi' and owner_email = me;
  if v is not null then return v; end if;
  insert into public.boards (slug, division_id, name, description, card_label, first_label, features, position, kind, owner_email)
  values ('pribadi-' || substr(md5(me), 1, 12), null, 'Tugas pribadi', 'Tugas pribadi pemiliknya.', 'Tugas', 'Tugas baru',
          '{"subtask": true}'::jsonb, 9999, 'pribadi', me)
  returning id into v;
  insert into public.board_columns (board_id, name, position, status_group, reason_required) values
    (v, 'Belum mulai', 1, 'belum', false), (v, 'Dikerjakan', 2, 'berjalan', false),
    (v, 'Tertahan', 3, 'tertahan', true), (v, 'Selesai', 4, 'selesai', false);
  insert into public.board_members (board_id, email, access) values (v, me, 'anggota') on conflict do nothing;
  return v;
end;
$$;
-- Pindah tempat tugas pribadi (12 Des 2026, mockup Page 13 nomor 13.2): ke board tim tempat pemiliknya menjadi anggota (akses edit),
-- atau ke board 'pribadi' miliknya ("Tanpa board"). Kolom tujuan = kolom pertama kelompok yang sama (bila tidak ada, kolom pertama);
-- subtask dipetakan ke kolom bernama sama (selain itu tanpa tahap); kategori dikosongkan bila tidak ada di daftar board tujuan.
create or replace function public.pindah_tempat_pribadi(p_card uuid, p_board uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  k public.cards;
  tb public.boards;
  g text;
  v_col uuid;
begin
  select * into k from public.cards where id = p_card and deleted_at is null;
  if k.id is null or k.private_owner is null or public.private_card_access(k.private_owner) is distinct from 'edit' then
    raise exception 'tidak_boleh' using hint = 'Aksi ini tidak diizinkan untuk akunmu.';
  end if;
  select * into tb from public.boards where id = p_board;
  if tb.id is null or tb.kind = 'desain'
     or (tb.kind = 'pribadi' and tb.owner_email is distinct from k.private_owner)
     or (tb.kind <> 'pribadi' and not exists (select 1 from public.board_members m where m.board_id = tb.id and m.email = k.private_owner and m.access = 'anggota')) then
    raise exception 'tempat_salah' using hint = 'Pilih board tim tempat pemilik tugas menjadi anggota.';
  end if;
  if tb.id = k.board_id then return; end if;
  select status_group into g from public.board_columns where id = k.column_id;
  select id into v_col from public.board_columns where board_id = tb.id and status_group = g order by position limit 1;
  if v_col is null then select id into v_col from public.board_columns where board_id = tb.id and status_group <> 'tertahan' order by position limit 1; end if;
  perform set_config('infarm.sistem', '1', true);
  update public.cards set board_id = tb.id, column_id = v_col, hold_reason = case when (select reason_required from public.board_columns where id = v_col) then hold_reason end,
    stage_plan = '{}'::jsonb, column_since = now(),
    category = case when exists (select 1 from public.board_templates t where t.board_id = tb.id and lower(t.name) = lower(k.category)) then k.category else '' end
    where id = k.id;
  -- Subtask sesudah kartu pindah (subtasks_before memeriksa kolom terhadap board kartu sekarang).
  update public.subtasks s set column_id = (select c2.id from public.board_columns c1 join public.board_columns c2 on lower(c2.name) = lower(c1.name)
                                             where c1.id = s.column_id and c2.board_id = tb.id and c2.status_group <> 'tertahan' limit 1)
    where s.card_id = k.id;
  perform public.card_log(k.id, 'pindah_tempat', jsonb_build_object('ke', case when tb.kind = 'pribadi' then 'Tanpa board' else tb.name end));
  perform set_config('infarm.sistem', '', true);
end;
$$;
revoke all on function public.pindah_tempat_pribadi(uuid, uuid) from public, anon;
grant execute on function public.pindah_tempat_pribadi(uuid, uuid) to authenticated;
revoke all on function public.private_card_access(text) from public, anon;
grant execute on function public.private_card_access(text) to authenticated;

-- Migrasi 12 Des 2026: kartu yang sudah ada di board 'pribadi' ditandai milik pemilik board itu (aman dijalankan ulang).
do $$
begin
  perform set_config('infarm.sistem', '1', true);
  update public.cards k set private_owner = b.owner_email from public.boards b
    where b.id = k.board_id and b.kind = 'pribadi' and k.private_owner is distinct from b.owner_email;
  perform set_config('infarm.sistem', '', true);
end $$;

revoke all on function public.papan_pribadi() from public, anon;
grant execute on function public.papan_pribadi() to authenticated;

drop policy if exists "Melihat kartu" on public.cards;
-- Baca kartu: edit/lihat ditentukan dari kolom baris itu sendiri (board_access), baru card_access() untuk tamu.
-- Jangan hanya card_access(id): fungsi itu mencari kartu lewat id, dan kartu yang baru ditambah belum terlihat olehnya,
-- sehingga INSERT ... RETURNING (tambah kartu) ditolak RLS untuk semua orang (9 Des 2026).
-- 12 Des 2026: kartu pribadi (private_owner) hanya terbaca/terubah lewat private_card_access(), di board mana pun ia berada.
create policy "Melihat kartu" on public.cards for select to authenticated
  using (case when private_owner is not null then public.private_card_access(private_owner) is not null
              else public.board_access(board_id) in ('edit', 'view') or public.card_access(id) is not null end);
drop policy if exists "Menambah kartu" on public.cards;
create policy "Menambah kartu" on public.cards for insert to authenticated
  with check (public.board_access(board_id) = 'edit' and (private_owner is null or private_owner = public.current_email()));
drop policy if exists "Mengubah kartu" on public.cards;
create policy "Mengubah kartu" on public.cards for update to authenticated
  using (case when private_owner is not null then public.private_card_access(private_owner) = 'edit' else public.board_access(board_id) = 'edit' end)
  with check (case when private_owner is not null then public.private_card_access(private_owner) = 'edit' else public.board_access(board_id) = 'edit' end);

drop policy if exists "Melihat subtask" on public.subtasks;
create policy "Melihat subtask" on public.subtasks for select to authenticated using (public.card_access(card_id) is not null);
drop policy if exists "Mengubah subtask" on public.subtasks;
create policy "Mengubah subtask" on public.subtasks for all to authenticated
  using (public.card_access(card_id) = 'edit') with check (public.card_access(card_id) = 'edit');

drop policy if exists "Melihat komentar" on public.card_comments;
create policy "Melihat komentar" on public.card_comments for select to authenticated using (public.card_access(card_id) is not null);
drop policy if exists "Menulis komentar" on public.card_comments;
create policy "Menulis komentar" on public.card_comments for insert to authenticated with check (public.card_access(card_id) in ('edit', 'comment'));

drop policy if exists "Melihat riwayat kartu" on public.card_history;
create policy "Melihat riwayat kartu" on public.card_history for select to authenticated using (public.card_access(card_id) is not null);
drop policy if exists "Melihat bantuan" on public.card_help;
create policy "Melihat bantuan" on public.card_help for select to authenticated using (public.card_access(card_id) is not null);

revoke all on function public.board_access(uuid), public.card_access(uuid), public.minta_bantuan(uuid, text, text, text, date),
  public.minta_bantuan_desain(uuid, jsonb), public.status_bantuan(uuid[]), public.card_log(uuid, text, jsonb), public.buat_board(text, text, text, text, text, uuid),
  public.atur_kolom(uuid, jsonb) from public;
grant execute on function public.board_access(uuid), public.card_access(uuid), public.minta_bantuan(uuid, text, text, text, date),
  public.minta_bantuan_desain(uuid, jsonb), public.status_bantuan(uuid[]), public.buat_board(text, text, text, text, text, uuid), public.atur_kolom(uuid, jsonb) to authenticated;

-- ─── Notifikasi: kartu yang sudah dibaca per akun (9 Des 2026) ────
-- Padanan task_reads di board Desain. Notifikasi (komentar, pindah kolom, jadi PIC, bantuan selesai) disusun aplikasi
-- dari riwayat kartu yang sudah dimuat; baris di sini hanya mencatat kapan akun terakhir membuka kartu, supaya
-- "belum dibaca" berlaku per akun. Setiap akun hanya membaca dan menulis barisnya sendiri.
create table if not exists public.card_reads (
  card_id uuid not null references public.cards (id) on delete cascade,
  member_email text not null,
  read_at timestamptz not null default now(),
  primary key (card_id, member_email)
);
alter table public.card_reads enable row level security;
revoke all on public.card_reads from anon, authenticated;
grant select, insert, update, delete on public.card_reads to authenticated;
drop policy if exists "Penanda baca sendiri" on public.card_reads;
create policy "Penanda baca sendiri" on public.card_reads for all to authenticated
  using (member_email = public.current_email())
  with check (member_email = public.current_email() and public.card_access(card_id) is not null);

-- ─── Data awal: 6 divisi + board Tim Prodev ─────────────────────
insert into public.divisions (id, name, position) values
  ('marketing', 'Marketing', 1), ('product-development', 'Product Development', 2), ('sales', 'Sales', 3),
  ('supply-chain', 'Supply Chain', 4), ('finance', 'Finance, Tax & Accounting', 5), ('hrd-ga', 'HRD-GA', 6)
on conflict (id) do nothing;   -- nama/urutan bisa diubah Admin, jangan ditimpa saat schema dijalankan ulang

insert into public.boards (slug, division_id, name, description, role_default, card_label, first_label, features, position)
values ('prodev', 'product-development', 'Tim Prodev', 'Satu kartu = satu produk. Tahapan khusus produk ada di subtask.', null,
        'Produk', 'Usulan produk', '{"subtask": true, "tamu": true, "bantuan": true}'::jsonb, 1)
on conflict (slug) do nothing;

insert into public.board_columns (board_id, name, position, status_group, reason_required)
select b.id, c.name, c.pos, c.grp, c.reason
from public.boards b
cross join (values
  ('Usulan', 1, 'belum', false), ('Riset', 2, 'berjalan', false), ('Vendor & sampling', 3, 'berjalan', false),
  ('Uji & izin', 4, 'berjalan', false), ('Persiapan launching', 5, 'berjalan', false), ('Tertahan', 6, 'tertahan', true),
  ('Launching', 7, 'selesai', false)
) as c(name, pos, grp, reason)
where b.slug = 'prodev'
on conflict (board_id, name) do nothing;

insert into public.board_templates (board_id, name, items)
select b.id, t.name, t.items::jsonb from public.boards b
cross join (values
  ('Fertilizer', '[{"column":"Riset","title":"Kumpulkan kebutuhan dari Sales"},{"column":"Riset","title":"Bandingkan 5 produk kompetitor"},{"column":"Vendor & sampling","title":"Hubungi 3 maklon"},{"column":"Vendor & sampling","title":"Bandingkan MOQ dan harga"},{"column":"Vendor & sampling","title":"Terima dan cek sample"},{"column":"Uji & izin","title":"Uji aplikasi di tanaman"},{"column":"Uji & izin","title":"Cek endapan setelah 2 minggu"},{"column":"Uji & izin","title":"Daftar izin edar Kementan"},{"column":"Persiapan launching","title":"Brief label ke Tim Desain"},{"column":"Persiapan launching","title":"Produksi batch pertama"},{"column":"Persiapan launching","title":"Isi SKU dan umumkan ke Sales"}]'),
  ('Benih BCA', '[{"column":"Riset","title":"Pilih varietas"},{"column":"Vendor & sampling","title":"Kontrak dengan penangkar"},{"column":"Uji & izin","title":"Uji tanam di 2 lokasi"},{"column":"Uji & izin","title":"Catat daya kecambah"},{"column":"Uji & izin","title":"Lengkapi dokumen pelepasan varietas"},{"column":"Persiapan launching","title":"Desain sachet ke Tim Desain"},{"column":"Persiapan launching","title":"Isi SKU dan umumkan ke Sales"}]'),
  ('Pot & Polybag', '[{"column":"Riset","title":"Kumpulkan keluhan produk lama"},{"column":"Vendor & sampling","title":"Survei 2 pabrik"},{"column":"Vendor & sampling","title":"Uji ketebalan sample"},{"column":"Uji & izin","title":"Uji jemur 14 hari"},{"column":"Persiapan launching","title":"Tentukan isi per pak"},{"column":"Persiapan launching","title":"Isi SKU dan umumkan ke Sales"}]'),
  ('Media Tanam', '[{"column":"Riset","title":"Cek permintaan di marketplace"},{"column":"Vendor & sampling","title":"Minta penawaran 2 supplier"},{"column":"Vendor & sampling","title":"Cek kadar EC"},{"column":"Uji & izin","title":"Uji kembang blok"},{"column":"Persiapan launching","title":"Isi SKU dan umumkan ke Sales"}]'),
  ('Garden Tools', '[{"column":"Riset","title":"Bandingkan produk kompetitor"},{"column":"Vendor & sampling","title":"Minta sample 2 pemasok"},{"column":"Uji & izin","title":"Uji ketahanan"},{"column":"Persiapan launching","title":"Foto produk ke Tim Desain"},{"column":"Persiapan launching","title":"Isi SKU dan umumkan ke Sales"}]')
) as t(name, items)
where b.slug = 'prodev'
on conflict (board_id, name) do nothing;

-- ─── Peran v9: Tim Desain sebagai tim, peran lama → keanggotaan (8 Des 2026) ──
-- Aman dijalankan ulang. Urutan: board 'desain' → keanggotaan dari peran lama → SPV Marketing → peran baru → constraint.
insert into public.boards (slug, division_id, name, description, kind, card_label, first_label, features, position)
values ('desain', 'marketing', 'Tim Desain', 'Request → On Progress → Delay → Finish, dengan form request publik.', 'desain',
        'Task', 'Request', '{"bantuan": true}'::jsonb, 0)
on conflict (slug) do nothing;

insert into public.board_members (board_id, email, access)
  select b.id, t.email, 'anggota' from public.team_members t join public.boards b on b.slug = 'desain' where t.role = 'designer'
  on conflict do nothing;
insert into public.board_members (board_id, email, access)
  select b.id, t.email, 'anggota' from public.team_members t join public.boards b on b.slug = 'prodev' where t.role = 'prodev'
  on conflict do nothing;
update public.divisions d set spv_email = (select email from public.team_members where role = 'spv_desain' order by created_at limit 1)
  where d.id = 'marketing' and d.spv_email is null and exists (select 1 from public.team_members where role = 'spv_desain');
update public.team_members set role = 'anggota' where role in ('designer', 'prodev');
update public.team_members set role = 'spv' where role = 'spv_desain';
update public.boards set role_default = null where role_default is not null;   -- digantikan board_members
-- Supabase SQL Editor menjalankan semua dalam satu transaksi: jalankan dulu pemeriksaan admin terakhir yang tertunda
-- (constraint trigger deferred dari update di atas), supaya ALTER TABLE team_members di bawah tidak ditolak (55006).
set constraints all immediate;

alter table public.team_members alter column role set default 'anggota';
alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members add constraint team_members_role_check check (role in ('anggota', 'spv', 'bod', 'admin'));

-- Board 'desain' tidak boleh dihapus (akses Tim Desain bergantung padanya).
create or replace function public.boards_before_delete()
returns trigger
language plpgsql
as $$
begin
  if old.kind = 'desain' then raise exception 'board_desain' using hint = 'Board Tim Desain tidak bisa dihapus.'; end if;
  return old;
end;
$$;
drop trigger if exists boards_before_delete on public.boards;
create trigger boards_before_delete before delete on public.boards for each row execute function public.boards_before_delete();

-- SPV mengatur divisinya sendiri: board (ubah/hapus), anggota board, template. Membuat board dan kolom lewat buat_board()/atur_kolom().
drop policy if exists "SPV mengubah board divisinya" on public.boards;
create policy "SPV mengubah board divisinya" on public.boards for update to authenticated
  using (public.is_spv_of(division_id)) with check (public.is_spv_of(division_id));
drop policy if exists "SPV menghapus board divisinya" on public.boards;
create policy "SPV menghapus board divisinya" on public.boards for delete to authenticated using (public.is_spv_of(division_id));
do $$
declare
  tbl text;
begin
  foreach tbl in array array['board_members', 'board_templates'] loop
    execute format('drop policy if exists "SPV mengatur %1$s" on public.%1$I', tbl);
    execute format('create policy "SPV mengatur %1$s" on public.%1$I for all to authenticated
      using (exists (select 1 from public.boards b where b.id = board_id and public.is_spv_of(b.division_id)))
      with check (exists (select 1 from public.boards b where b.id = board_id and public.is_spv_of(b.division_id)))', tbl);
  end loop;
end;
$$;

-- SPV menambah akun baru sebagai Anggota, langsung ke tim di divisinya (admin juga boleh memakainya).
-- Email yang sudah terdaftar sebagai Anggota cukup ditambahkan ke timnya.
create or replace function public.tambah_anggota_tim(p_email text, p_name text, p_color text, p_boards uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e text := lower(trim(coalesce(p_email, '')));
  existing public.team_members;
begin
  if coalesce(cardinality(p_boards), 0) = 0 then raise exception 'tim_wajib' using hint = 'Pilih minimal satu tim.'; end if;
  if exists (select 1 from unnest(p_boards) x left join public.boards b on b.id = x
             where b.id is null or not (public.is_admin() or public.is_spv_of(b.division_id))) then
    raise exception 'tidak_boleh' using hint = 'Aksi ini tidak diizinkan untuk akunmu.';
  end if;
  select * into existing from public.team_members where email = e;
  if existing.email is null then
    if e not like '%_@_%' then raise exception 'email_tidak_valid' using hint = 'Isi Gmail yang benar.'; end if;
    if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'nama_wajib' using hint = 'Isi nama.'; end if;
    if exists (select 1 from public.team_members where lower(trim(name)) = lower(trim(p_name))) then
      raise exception 'nama_dipakai' using hint = 'Nama ini sudah dipakai akun lain. Pakai nama yang berbeda.';
    end if;
    insert into public.team_members (email, name, role, color, active) values (e, trim(p_name), 'anggota', coalesce(nullif(p_color, ''), '#00843b'), true);
  elsif existing.role <> 'anggota' then
    raise exception 'sudah_terdaftar' using hint = 'Email ini sudah terdaftar dengan peran lain. Hubungi Admin.';
  -- 12 Des 2026 (catatan uji B2): email yang sudah terdaftar dan sudah anggota semua tim yang dipilih tidak diam-diam "berhasil".
  elsif not exists (select 1 from unnest(p_boards) x where not exists (
      select 1 from public.board_members m where m.board_id = x and m.email = e and m.access = 'anggota')) then
    raise exception 'sudah_anggota' using hint = 'Email ini sudah terdaftar dan sudah menjadi anggota tim yang dipilih.';
  end if;
  insert into public.board_members (board_id, email, access) select x, e, 'anggota' from unnest(p_boards) x
    on conflict (board_id, email) do update set access = 'anggota';
end;
$$;

-- SPV menonaktifkan / mengaktifkan lagi Anggota di divisinya (admin juga boleh).
create or replace function public.atur_aktif_anggota(p_email text, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.team_members;
begin
  select * into t from public.team_members where email = lower(trim(p_email));
  if t.email is null then raise exception 'tidak_ada' using hint = 'Anggota tidak ditemukan.'; end if;
  if not public.is_admin() and not (t.role = 'anggota' and exists (
      select 1 from public.board_members m join public.boards b on b.id = m.board_id
      where m.email = t.email and public.is_spv_of(b.division_id))) then
    raise exception 'tidak_boleh' using hint = 'Aksi ini tidak diizinkan untuk akunmu.';
  end if;
  update public.team_members set active = p_active where email = t.email;
end;
$$;

-- Ganti nama akun (14 Des 2026). Nama dipakai sebagai PIC (task, checklist, kartu, subtask, produk Prodev), jadi ikut diganti di sana,
-- kecuali bila nama lama dipakai beberapa akun (tidak jelas PIC itu milik siapa): saat itu hanya nama akunnya yang berubah.
-- Riwayat, komentar, dan penulis update tidak diubah (catatan masa lalu). Admin: semua akun; SPV: Anggota di timnya (seperti atur_aktif_anggota).
-- Nama baru harus unik (huruf besar/kecil disamakan). Perubahan PIC dicatat di riwayat task/kartu atas nama pelaku.
create or replace function public.ubah_nama_anggota(p_email text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.team_members;
  v_new text := trim(coalesce(p_name, ''));
  v_shared boolean;
  n_task int := 0; n_check int := 0; n_card int := 0; n_sub int := 0; n_prod int := 0;
begin
  select * into t from public.team_members where email = lower(trim(p_email));
  if t.email is null then raise exception 'tidak_ada' using hint = 'Anggota tidak ditemukan.'; end if;
  if not public.is_admin() and not (t.role = 'anggota' and exists (
      select 1 from public.board_members m join public.boards b on b.id = m.board_id
      where m.email = t.email and public.is_spv_of(b.division_id))) then
    raise exception 'tidak_boleh' using hint = 'Aksi ini tidak diizinkan untuk akunmu.';
  end if;
  if length(v_new) = 0 then raise exception 'nama_wajib' using hint = 'Isi nama.'; end if;
  if length(v_new) > 80 then raise exception 'nama_panjang' using hint = 'Nama maksimal 80 huruf.'; end if;
  if v_new = t.name then return jsonb_build_object('diganti', false); end if;
  if exists (select 1 from public.team_members where email <> t.email and lower(trim(name)) = lower(v_new)) then
    raise exception 'nama_dipakai' using hint = 'Nama ini sudah dipakai akun lain. Pakai nama yang berbeda.';
  end if;
  v_shared := exists (select 1 from public.team_members where email <> t.email and name = t.name);

  update public.team_members set name = v_new where email = t.email;
  if not v_shared then
    perform set_config('infarm.sistem', '1', true);
    update public.tasks set pic = v_new where pic = t.name;
    get diagnostics n_task = row_count;
    update public.task_checklist set assignee = v_new where assignee = t.name;
    get diagnostics n_check = row_count;
    update public.cards set pic = v_new where pic = t.name;
    get diagnostics n_card = row_count;
    update public.subtasks set pic = v_new where pic = t.name;
    get diagnostics n_sub = row_count;
    update public.prodev_projects set pic = v_new where pic = t.name;
    get diagnostics n_prod = row_count;
    perform set_config('infarm.sistem', '', true);
  end if;
  return jsonb_build_object('diganti', true, 'nama_sama', v_shared, 'task', n_task, 'checklist', n_check, 'kartu', n_card, 'subtask', n_sub, 'prodev', n_prod);
end;
$$;
revoke all on function public.ubah_nama_anggota(text, text) from public;
grant execute on function public.ubah_nama_anggota(text, text) to authenticated;

revoke all on function public.tambah_anggota_tim(text, text, text, uuid[]), public.atur_aktif_anggota(text, boolean) from public;
grant execute on function public.tambah_anggota_tim(text, text, text, uuid[]), public.atur_aktif_anggota(text, boolean) to authenticated;

-- ─── Realtime: board ikut berubah otomatis ──────────────────────
do $$
declare
  tbl text;
begin
  foreach tbl in array array['tasks', 'task_checklist', 'prodev_projects', 'prodev_updates', 'catalog_products', 'catalog_skus', 'cards', 'subtasks', 'card_comments', 'card_help'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end;
$$;

-- ─── Uji coba board Desain di mesin board umum (8 Des 2026) ─────
-- Board Desain yang sekarang (tabel tasks) TIDAK diubah. salin_desain_ke_uji() membuat/menyegarkan board
-- "Desain (uji coba)" (slug desain-uji, divisi yang sama) berisi salinan task: status → kolom, checklist → subtask,
-- deadline → target. Jalankan lagi untuk menyegarkan: task baru disalin, salinan lama mengikuti judul/PIC/kolom/deadline
-- terbaru (subtask hanya disalin sekali). Perubahan di board uji coba tidak pernah mengalir balik ke tasks.
alter table public.cards add column if not exists source_task uuid;
create unique index if not exists cards_source_task_idx on public.cards (board_id, source_task) where source_task is not null;

create or replace function public.salin_desain_ke_uji()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  dz public.boards;
  b public.boards;
  t public.tasks;
  k public.cards;
  cols jsonb;
  v_col uuid;
  v_since timestamptz;
  n_new int := 0;
  n_upd int := 0;
begin
  if not public.is_design_lead() then raise exception 'tidak_boleh'; end if;
  -- Salinan sistem: aturan pindah kartu dan PIC subtask tidak berlaku (status mengikuti task Desain apa adanya).
  perform set_config('infarm.sistem', '1', true);
  select * into dz from public.boards where slug = 'desain';
  if dz.id is null then raise exception 'board_desain_tidak_ada'; end if;

  select * into b from public.boards where slug = 'desain-uji';
  if b.id is null then
    insert into public.boards (slug, division_id, name, description, card_label, first_label, features, position)
    values ('desain-uji', dz.division_id, 'Desain (uji coba)',
            'Salinan board Desain untuk uji coba di sistem board baru. Perubahan di sini tidak mengubah board Desain.',
            'Task', 'Request baru', '{"subtask": true, "tamu": true, "bantuan": false}'::jsonb,
            (select coalesce(max(position), 0) + 1 from public.boards))
    returning * into b;
    insert into public.board_columns (board_id, name, position, status_group, reason_required) values
      (b.id, 'Request', 1, 'belum', false), (b.id, 'On Progress', 2, 'berjalan', false),
      (b.id, 'Delay', 3, 'tertahan', false), (b.id, 'Finish', 4, 'selesai', false);
  end if;
  insert into public.board_members (board_id, email, access)
    select b.id, m.email, m.access from public.board_members m where m.board_id = dz.id
    on conflict (board_id, email) do nothing;

  -- Kolom tujuan per status (nama kolom bawaan; bila diganti nama, pakai kelompok status).
  select jsonb_build_object(
    'request', coalesce((select id from public.board_columns where board_id = b.id and name = 'Request'), (select id from public.board_columns where board_id = b.id and status_group = 'belum' order by position limit 1)),
    'on_progress', coalesce((select id from public.board_columns where board_id = b.id and name = 'On Progress'), (select id from public.board_columns where board_id = b.id and status_group = 'berjalan' order by position limit 1)),
    'delay', coalesce((select id from public.board_columns where board_id = b.id and name = 'Delay'), (select id from public.board_columns where board_id = b.id and status_group = 'tertahan' order by position limit 1)),
    'finish', coalesce((select id from public.board_columns where board_id = b.id and name = 'Finish'), (select id from public.board_columns where board_id = b.id and status_group = 'selesai' order by position limit 1))
  ) into cols;

  for t in select * from public.tasks where deleted_at is null order by created_at loop
    v_col := (cols ->> t.status)::uuid;
    if v_col is null then continue; end if;
    v_since := case t.status when 'finish' then t.finished_at when 'request' then t.created_at else coalesce(t.started_at, t.created_at) end;
    select * into k from public.cards where board_id = b.id and source_task = t.id;
    if k.id is null then
      insert into public.cards (board_id, column_id, title, description, category, requested_by, pic, target_date, position, hold_reason, source_task)
      values (b.id, v_col, t.title, t.description, t.category, trim(t.requester_name || ' (' || t.division || ')'), t.pic, t.due_date,
              extract(epoch from t.created_at), t.delay_reason, t.id)
      returning * into k;
      update public.cards set column_since = coalesce(v_since, now()), created_at = t.created_at where id = k.id;
      insert into public.subtasks (card_id, column_id, title, pic, done, position)
        select k.id, (cols ->> 'on_progress')::uuid, c.text, c.assignee, c.done, c.position
        from public.task_checklist c where c.task_id = t.id and length(trim(c.text)) > 0;
      n_new := n_new + 1;
    elsif (k.column_id, k.title, k.description, k.pic, k.target_date) is distinct from (v_col, t.title, t.description, t.pic, t.due_date) then
      update public.cards set column_id = v_col, title = t.title, description = t.description, pic = t.pic, target_date = t.due_date,
             hold_reason = t.delay_reason where id = k.id;
      update public.cards set column_since = coalesce(v_since, column_since) where id = k.id;
      n_upd := n_upd + 1;
    end if;
  end loop;
  return jsonb_build_object('slug', b.slug, 'baru', n_new, 'diperbarui', n_upd);
end;
$$;
revoke all on function public.salin_desain_ke_uji() from public, anon;
grant execute on function public.salin_desain_ke_uji() to authenticated;

-- ─── Kategori per board (11 Des 2026, mockup Page 11) ───────────
-- Daftar kategori = board_templates (nama + subtask per tahap, boleh kosong). Tahap = kolom board, sama untuk semua kategori.
-- Diatur Admin dan SPV divisinya (Atur board); kategori board pribadi diatur pemiliknya. Aman dijalankan ulang.

-- Ganti nama kategori ikut mengubah kartu yang memakainya (termasuk kartu di arsip).
create or replace function public.board_templates_after_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  prev text := current_setting('infarm.sistem', true);
begin
  if new.name is distinct from old.name then
    perform set_config('infarm.sistem', '1', true);
    update public.cards set category = new.name where board_id = new.board_id and category = old.name;
    perform set_config('infarm.sistem', coalesce(prev, ''), true);
  end if;
  return new;
end;
$$;
drop trigger if exists board_templates_after_update on public.board_templates;
create trigger board_templates_after_update after update on public.board_templates
  for each row execute function public.board_templates_after_update();

-- Kategori yang dipakai kartu tidak bisa dihapus (ganti nama saja). Board yang sedang dihapus (cascade) tidak diperiksa.
create or replace function public.board_templates_before_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if exists (select 1 from public.boards where id = old.board_id) then
    select count(*) into n from public.cards where board_id = old.board_id and category = old.name;
    if n > 0 then
      raise exception 'kategori_dipakai' using hint = format('Kategori ini dipakai %s kartu. Ganti namanya saja.', n);
    end if;
  end if;
  return old;
end;
$$;
drop trigger if exists board_templates_before_delete on public.board_templates;
create trigger board_templates_before_delete before delete on public.board_templates
  for each row execute function public.board_templates_before_delete();

-- Kategori board pribadi: hanya terlihat oleh yang boleh melihat papan itu; diatur pemiliknya (dan Admin).
drop policy if exists "Anggota melihat board_templates" on public.board_templates;
create policy "Anggota melihat board_templates" on public.board_templates for select to authenticated
  using (public.is_member() and exists (select 1 from public.boards b where b.id = board_id and (b.kind <> 'pribadi' or public.private_access(b.id) is not null)));
drop policy if exists "Pemilik mengatur kategori pribadi" on public.board_templates;
create policy "Pemilik mengatur kategori pribadi" on public.board_templates for all to authenticated
  using (exists (select 1 from public.boards b where b.id = board_id and b.kind = 'pribadi' and public.private_access(b.id) = 'edit'))
  with check (exists (select 1 from public.boards b where b.id = board_id and b.kind = 'pribadi' and public.private_access(b.id) = 'edit'));

-- Kategori yang sudah diketik di kartu lama masuk ke daftar board-nya; tulisan kartu disamakan dengan nama di daftar.
do $$
begin
  perform set_config('infarm.sistem', '1', true);
  insert into public.board_templates (board_id, name, items, position)
    select distinct on (c.board_id, lower(trim(c.category))) c.board_id, trim(c.category), '[]'::jsonb, 1000
    from public.cards c
    where trim(c.category) <> ''
      and not exists (select 1 from public.board_templates t where t.board_id = c.board_id and lower(t.name) = lower(trim(c.category)))
    order by c.board_id, lower(trim(c.category)), trim(c.category)
  on conflict do nothing;
  update public.cards c set category = t.name from public.board_templates t
    where t.board_id = c.board_id and lower(t.name) = lower(trim(c.category)) and c.category <> t.name;
  perform set_config('infarm.sistem', '', true);
end;
$$;

-- Urutan awal: kategori yang belum berurutan (0) atau hasil pindahan di atas (1000) diurutkan menurut abjad.
update public.board_templates t set position = r.rn
from (
  select id, row_number() over (partition by board_id order by position, lower(name)) as rn
  from public.board_templates
  where board_id in (select board_id from public.board_templates where position in (0, 1000))
) r
where t.id = r.id and t.position <> r.rn;

do $$
begin
  create unique index if not exists board_templates_nama_unik on public.board_templates (board_id, lower(name));
exception when unique_violation then
  raise notice 'Ada nama kategori kembar (beda huruf besar/kecil) di satu board; index board_templates_nama_unik dilewati.';
end;
$$;

-- Prodev: tiap produk punya jenis, jadi kategori wajib diisi (hanya bila belum pernah diatur).
update public.boards set features = features || '{"kategori_wajib": true}'::jsonb
  where slug = 'prodev' and not (features ? 'kategori_wajib');

-- ─── Foto akun Google (12 Des 2026, mockup Page 16 nomor 16.2) ──────────
-- Hanya ALAMAT foto (teks) yang disimpan; gambarnya dimuat dari server Google, tidak memakai Storage.
-- Diperbarui oleh akun itu sendiri setiap kali masuk (perbarui_foto); hanya alamat googleusercontent.com yang diterima.
alter table public.team_members add column if not exists avatar_url text;

create or replace function public.perbarui_foto(url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if url is not null and url !~* '^https://[a-z0-9-]+\.googleusercontent\.com/' then
    raise exception 'foto_tidak_valid' using errcode = '22023';
  end if;
  if length(coalesce(url, '')) > 1000 then
    raise exception 'foto_tidak_valid' using errcode = '22023';
  end if;
  update public.team_members set avatar_url = url
    where email = public.current_email() and active and avatar_url is distinct from url;
end;
$$;
revoke all on function public.perbarui_foto(text) from public;
grant execute on function public.perbarui_foto(text) to authenticated;

-- ═══ Audit semua tim + riwayat pengaturan (14 Des 2026, mockup Page 19) ═══════════════════════════
-- settings_history: perubahan akun (team_members), divisi, board, kolom, anggota board, dan kategori. Ditulis trigger
-- (security definer) sehingga perubahan lewat aplikasi maupun SQL Editor tercatat; tidak ada izin tulis/ubah/hapus untuk siapa pun.
-- Baca: Admin dan Direksi semua; SPV hanya baris yang menyangkut divisinya (division_ids). Anggota tidak.
create table if not exists public.settings_history (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_email text,
  actor_name text not null default '',
  area text not null check (area in ('akun', 'divisi', 'board')),
  target text not null default '',          -- teks yang ditampilkan, mis. "Rina (rina@gmail.com)" atau "Sales › Key Account"
  target_key text,                          -- email / id divisi / slug board
  division_ids text[] not null default '{}',
  action text not null,
  changes jsonb not null default '[]'::jsonb, -- [{field, before, after}]
  note text not null default '',
  important boolean not null default false
);
create index if not exists settings_history_created_idx on public.settings_history (created_at desc);
alter table public.settings_history enable row level security;
grant select on public.settings_history to authenticated;
drop policy if exists "Melihat riwayat pengaturan" on public.settings_history;
create policy "Melihat riwayat pengaturan" on public.settings_history for select to authenticated
  using (public.my_role() in ('admin', 'bod')
         or (public.my_role() = 'spv' and division_ids && array(select id from public.divisions where spv_email = public.current_email())));

create or replace function public.settings_log(p_area text, p_target text, p_key text, p_divs text[], p_action text,
  p_changes jsonb default '[]'::jsonb, p_note text default '', p_important boolean default false)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.settings_history (actor_email, actor_name, area, target, target_key, division_ids, action, changes, note, important)
  values (nullif(public.current_email(), ''), public.actor_name(), p_area, coalesce(p_target, ''), p_key,
          coalesce(p_divs, '{}'), p_action, coalesce(p_changes, '[]'::jsonb), coalesce(p_note, ''), coalesce(p_important, false));
$$;
revoke all on function public.settings_log(text, text, text, text[], text, jsonb, text, boolean) from public;

-- Divisi tempat seseorang berada (anggota/tamu board tim + SPV divisi), untuk menentukan SPV mana yang boleh melihat barisnya.
create or replace function public.member_divisions(p_email text)
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(distinct d), '{}') from (
    select b.division_id d from public.board_members m join public.boards b on b.id = m.board_id
      where m.email = p_email and b.kind <> 'pribadi' and b.division_id is not null
    union select id from public.divisions where spv_email = p_email
  ) x;
$$;

create or replace function public.team_members_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.team_members := coalesce(new, old);
  v_target text := r.name || ' (' || r.email || ')';
  v_divs text[] := public.member_divisions(r.email);
  v_high text[] := array['admin', 'spv', 'bod'];
begin
  if tg_op = 'INSERT' then
    perform public.settings_log('akun', v_target, new.email, v_divs, 'akun_ditambah',
      jsonb_build_array(jsonb_build_object('field', 'role', 'before', null, 'after', new.role)), '', new.role = any(v_high));
  elsif tg_op = 'DELETE' then
    perform public.settings_log('akun', v_target, old.email, v_divs, 'akun_dihapus',
      jsonb_build_array(jsonb_build_object('field', 'role', 'before', old.role, 'after', null)), '', old.role = 'admin');
  else
    if new.role is distinct from old.role then
      perform public.settings_log('akun', v_target, new.email, v_divs, 'peran_diubah',
        jsonb_build_array(jsonb_build_object('field', 'role', 'before', old.role, 'after', new.role)), '', new.role = any(v_high));
    end if;
    if new.active is distinct from old.active then
      perform public.settings_log('akun', v_target, new.email, v_divs, case when new.active then 'diaktifkan' else 'dinonaktifkan' end,
        jsonb_build_array(jsonb_build_object('field', 'active', 'before', old.active, 'after', new.active)), '', not new.active and new.role = 'admin');
    end if;
    if new.name is distinct from old.name then
      perform public.settings_log('akun', new.name || ' (' || new.email || ')', new.email, v_divs, 'nama_diganti',
        jsonb_build_array(jsonb_build_object('field', 'name', 'before', old.name, 'after', new.name)));
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists team_members_audit on public.team_members;
create trigger team_members_audit after insert or update or delete on public.team_members
  for each row execute function public.team_members_audit();

create or replace function public.divisions_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.divisions := coalesce(new, old);
begin
  if tg_op = 'INSERT' then
    perform public.settings_log('divisi', new.name, new.id, array[new.id], 'divisi_ditambah');
  elsif tg_op = 'DELETE' then
    perform public.settings_log('divisi', old.name, old.id, array[old.id], 'divisi_dihapus');
  else
    if new.name is distinct from old.name then
      perform public.settings_log('divisi', new.name, new.id, array[new.id], 'divisi_diganti',
        jsonb_build_array(jsonb_build_object('field', 'name', 'before', old.name, 'after', new.name)));
    end if;
    if new.spv_email is distinct from old.spv_email then
      perform public.settings_log('divisi', new.name, new.id, array[new.id], 'spv_divisi',
        jsonb_build_array(jsonb_build_object('field', 'spv',
          'before', (select name from public.team_members where email = old.spv_email),
          'after', (select name from public.team_members where email = new.spv_email))), '', new.spv_email is not null);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists divisions_audit on public.divisions;
create trigger divisions_audit after insert or update or delete on public.divisions
  for each row execute function public.divisions_audit();

-- Nama board untuk riwayat: "Divisi › Tim". null = board pribadi atau sudah terhapus (baris anak ikut terhapus: tidak dicatat).
create or replace function public.board_label(p_board uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(d.name || ' › ', '') || b.name from public.boards b left join public.divisions d on d.id = b.division_id
  where b.id = p_board and b.kind <> 'pribadi';
$$;

create or replace function public.boards_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.boards := coalesce(new, old);
  v_label text := coalesce((select name || ' › ' from public.divisions where id = r.division_id), '') || r.name;
  v_ch jsonb;
begin
  if r.kind = 'pribadi' then return null; end if;
  if tg_op = 'INSERT' then
    perform public.settings_log('board', v_label, new.slug, array[new.division_id], 'board_dibuat');
  elsif tg_op = 'DELETE' then
    perform public.settings_log('board', v_label, old.slug, array[old.division_id], 'board_dihapus');
  else
    select coalesce(jsonb_agg(jsonb_build_object('field', f, 'before', b, 'after', a)), '[]'::jsonb) into v_ch
    from (values ('name', to_jsonb(old.name), to_jsonb(new.name)), ('description', to_jsonb(old.description), to_jsonb(new.description)),
                 ('card_label', to_jsonb(old.card_label), to_jsonb(new.card_label)), ('first_label', to_jsonb(old.first_label), to_jsonb(new.first_label)),
                 ('features', old.features, new.features), ('division_id', to_jsonb(old.division_id), to_jsonb(new.division_id))) x(f, b, a)
    where b is distinct from a;
    if jsonb_array_length(v_ch) > 0 then
      perform public.settings_log('board', v_label, new.slug, array_remove(array[new.division_id, old.division_id], null), 'board_diubah', v_ch);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists boards_audit on public.boards;
create trigger boards_audit after insert or update or delete on public.boards
  for each row execute function public.boards_audit();

create or replace function public.board_columns_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.board_columns := coalesce(new, old);
  v_label text := public.board_label(r.board_id);
  v_div text := (select division_id from public.boards where id = r.board_id);
  v_slug text := (select slug from public.boards where id = r.board_id);
  v_ch jsonb;
begin
  if v_label is null then return null; end if;      -- board pribadi, atau ikut terhapus bersama board-nya
  if tg_op = 'INSERT' then
    -- Kolom bawaan saat board baru dibuat tidak dicatat satu per satu (sudah tercatat "board dibuat").
    if exists (select 1 from public.settings_history where target_key = v_slug and action = 'board_dibuat'
               and created_at > now() - interval '5 seconds') then return null; end if;
    perform public.settings_log('board', v_label, v_slug, array[v_div], 'kolom_ditambah', '[]'::jsonb, new.name);
  elsif tg_op = 'DELETE' then
    perform public.settings_log('board', v_label, v_slug, array[v_div], 'kolom_dihapus', '[]'::jsonb, old.name);
  else
    select coalesce(jsonb_agg(jsonb_build_object('field', f, 'before', b, 'after', a)), '[]'::jsonb) into v_ch
    from (values ('name', to_jsonb(old.name), to_jsonb(new.name)), ('status_group', to_jsonb(old.status_group), to_jsonb(new.status_group)),
                 ('reason_required', to_jsonb(old.reason_required), to_jsonb(new.reason_required))) x(f, b, a)
    where b is distinct from a;
    if jsonb_array_length(v_ch) > 0 then
      perform public.settings_log('board', v_label, v_slug, array[v_div], 'kolom_diubah', v_ch, new.name);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists board_columns_audit on public.board_columns;
create trigger board_columns_audit after insert or update or delete on public.board_columns
  for each row execute function public.board_columns_audit();

create or replace function public.board_members_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.board_members := coalesce(new, old);
  v_label text := public.board_label(r.board_id);
  v_div text := (select division_id from public.boards where id = r.board_id);
  v_slug text := (select slug from public.boards where id = r.board_id);
  v_who text := coalesce((select name from public.team_members where email = r.email), r.email);
begin
  if v_label is null then return null; end if;
  if tg_op = 'INSERT' then
    perform public.settings_log('board', v_label, v_slug, array[v_div], 'anggota_board_ditambah',
      jsonb_build_array(jsonb_build_object('field', 'access', 'before', null, 'after', new.access)), v_who);
  elsif tg_op = 'DELETE' then
    perform public.settings_log('board', v_label, v_slug, array[v_div], 'anggota_board_dikeluarkan',
      jsonb_build_array(jsonb_build_object('field', 'access', 'before', old.access, 'after', null)), v_who);
  elsif new.access is distinct from old.access then
    perform public.settings_log('board', v_label, v_slug, array[v_div], 'anggota_board_diubah',
      jsonb_build_array(jsonb_build_object('field', 'access', 'before', old.access, 'after', new.access)), v_who);
  end if;
  return null;
end;
$$;
drop trigger if exists board_members_audit on public.board_members;
create trigger board_members_audit after insert or update or delete on public.board_members
  for each row execute function public.board_members_audit();

create or replace function public.board_templates_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.board_templates := coalesce(new, old);
  v_label text := public.board_label(r.board_id);
  v_div text := (select division_id from public.boards where id = r.board_id);
  v_slug text := (select slug from public.boards where id = r.board_id);
begin
  if v_label is null then return null; end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.settings_history where target_key = v_slug and action = 'board_dibuat'
               and created_at > now() - interval '5 seconds') then return null; end if;
    perform public.settings_log('board', v_label, v_slug, array[v_div], 'kategori_ditambah', '[]'::jsonb, new.name);
  elsif tg_op = 'DELETE' then
    perform public.settings_log('board', v_label, v_slug, array[v_div], 'kategori_dihapus', '[]'::jsonb, old.name);
  else
    if new.name is distinct from old.name then
      perform public.settings_log('board', v_label, v_slug, array[v_div], 'kategori_diganti',
        jsonb_build_array(jsonb_build_object('field', 'name', 'before', old.name, 'after', new.name)), new.name);
    end if;
    if new.items is distinct from old.items then
      perform public.settings_log('board', v_label, v_slug, array[v_div], 'kategori_subtask', '[]'::jsonb, new.name);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists board_templates_audit on public.board_templates;
create trigger board_templates_audit after insert or update or delete on public.board_templates
  for each row execute function public.board_templates_audit();

revoke all on function public.member_divisions(text), public.board_label(uuid) from public;

-- Riwayat pengaturan per halaman (saringan di server).
create or replace function public.audit_pengaturan(p_from timestamptz, p_to timestamptz, p_area text default null, p_q text default null,
  p_actor text default null, p_important boolean default false, p_limit int default 30, p_offset int default 0)
returns table (id bigint, created_at timestamptz, actor_email text, actor_name text, area text, target text, target_key text,
  action text, changes jsonb, note text, important boolean, total bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select h.id, h.created_at, h.actor_email, h.actor_name, h.area, h.target, h.target_key, h.action, h.changes, h.note, h.important,
         count(*) over () as total
  from public.settings_history h
  where (p_from is null or h.created_at >= p_from) and (p_to is null or h.created_at < p_to)
    and (p_area is null or h.area = p_area)
    and (p_actor is null or h.actor_name = p_actor)
    and (not coalesce(p_important, false) or h.important)
    and (p_q is null or h.target ilike '%' || p_q || '%' or h.actor_name ilike '%' || p_q || '%' or h.note ilike '%' || p_q || '%')
  order by h.created_at desc, h.id desc
  limit greatest(1, least(coalesce(p_limit, 30), 200)) offset greatest(0, coalesce(p_offset, 0));
$$;

-- Riwayat pekerjaan semua tim per halaman: task Desain (task_history) + kartu board (card_history). security invoker = RLS
-- tabel riwayat tetap berlaku (Desain: can_see_design; kartu: card_access, termasuk tugas pribadi). Penanda "perlu dicek":
-- deadline/target dimundurkan setelah lewat; dihapus oleh orang yang bukan PIC; selesai lalu dibuka lagi ≥ 3 kali dalam 30 hari;
-- perubahan oleh akun di luar jam kerja (Senin–Jumat 08.00–17.00 WIB).
create or replace function public.audit_pekerjaan(p_from timestamptz, p_to timestamptz, p_division text default null, p_board uuid default null,
  p_action text default null, p_q text default null, p_flag boolean default false, p_limit int default 30, p_offset int default 0)
returns table (kind text, id bigint, created_at timestamptz, actor_email text, actor_name text, action text, detail jsonb,
  item_id uuid, item_title text, item_deleted boolean, board_id uuid, board_slug text, board_name text, division_id text,
  division_name text, flag text, total bigint)
language sql
stable
security invoker
set search_path = public
as $$
  with dz as (select b.id, b.slug, b.name, b.division_id, d.name dname from public.boards b left join public.divisions d on d.id = b.division_id where b.kind = 'desain' limit 1),
  rows as (
    select 'task'::text kind, h.id, h.created_at, h.actor_email, h.actor_name, h.action, jsonb_build_object('changes', h.changes) detail,
           t.id item_id, t.title item_title, t.deleted_at is not null item_deleted, dz.id board_id, dz.slug board_slug, dz.name board_name,
           dz.division_id, dz.dname division_name, t.pic item_pic
    from public.task_history h join public.tasks t on t.id = h.task_id left join dz on true
    where (p_from is null or h.created_at >= p_from) and (p_to is null or h.created_at < p_to)
    union all
    select 'kartu', h.id, h.created_at, h.actor_email, h.actor_name, h.action, h.detail,
           k.id, k.title, k.deleted_at is not null, b.id, b.slug, case when b.kind = 'pribadi' then 'Tugas pribadi' else b.name end,
           b.division_id, d.name, k.pic
    from public.card_history h join public.cards k on k.id = h.card_id join public.boards b on b.id = k.board_id
    left join public.divisions d on d.id = b.division_id
    where (p_from is null or h.created_at >= p_from) and (p_to is null or h.created_at < p_to)
  ),
  flagged as (
    select r.*, (
      case
        -- deadline (task: due_date; kartu: target_date) dimundurkan padahal tanggal lama sudah lewat saat diubah
        when r.action = 'diubah' and exists (
          select 1 from jsonb_array_elements(coalesce(r.detail -> 'changes', '[]'::jsonb)) c
          where c ->> 'field' in ('due_date', 'target_date') and nullif(c ->> 'before', '') is not null and nullif(c ->> 'after', '') is not null
            and (c ->> 'after')::date > (c ->> 'before')::date
            and (c ->> 'before')::date < (r.created_at at time zone 'Asia/Jakarta')::date)
          then 'deadline dimundurkan setelah lewat'
        when r.action = 'subtask_diubah' and nullif(r.detail #>> '{before,due}', '') is not null and nullif(r.detail ->> 'due', '') is not null
          and (r.detail ->> 'due')::date > (r.detail #>> '{before,due}')::date
          and (r.detail #>> '{before,due}')::date < (r.created_at at time zone 'Asia/Jakarta')::date
          then 'deadline subtask dimundurkan setelah lewat'
        when r.action = 'dihapus' and r.actor_email is not null and coalesce(r.item_pic, '') <> r.actor_name
          then 'dihapus oleh bukan PIC'
        when r.kind = 'task' and r.action = 'revisi' and (
          select count(*) from public.task_history x where x.task_id = r.item_id and x.action = 'revisi'
            and x.created_at > r.created_at - interval '30 days' and x.created_at <= r.created_at) >= 3
          then 'selesai lalu dibuka lagi ' || (select count(*) from public.task_history x where x.task_id = r.item_id and x.action = 'revisi'
            and x.created_at > r.created_at - interval '30 days' and x.created_at <= r.created_at) || ' kali'
        when r.kind = 'kartu' and (r.action = 'dibuka_lagi' or (r.action = 'dipindah' and exists (
            select 1 from public.board_columns c where c.id = nullif(r.detail ->> 'from_id', '')::uuid and c.status_group = 'selesai'))) and (
          select count(*) from public.card_history x where x.card_id = r.item_id and x.created_at > r.created_at - interval '30 days' and x.created_at <= r.created_at
            and (x.action = 'dibuka_lagi' or (x.action = 'dipindah' and exists (
              select 1 from public.board_columns c where c.id = nullif(x.detail ->> 'from_id', '')::uuid and c.status_group = 'selesai')))) >= 3
          then 'selesai lalu dibuka lagi berkali-kali'
        when r.actor_email is not null and (extract(isodow from r.created_at at time zone 'Asia/Jakarta') > 5
          or extract(hour from r.created_at at time zone 'Asia/Jakarta') < 8 or extract(hour from r.created_at at time zone 'Asia/Jakarta') >= 17)
          then 'di luar jam kerja'
      end) flag
    from rows r
    where (p_division is null or r.division_id = p_division)
      and (p_board is null or r.board_id = p_board)
      and (p_action is null or r.action = p_action)
      and (p_q is null or r.item_title ilike '%' || p_q || '%' or r.actor_name ilike '%' || p_q || '%')
  )
  select f.kind, f.id, f.created_at, f.actor_email, f.actor_name, f.action, f.detail, f.item_id, f.item_title, f.item_deleted,
         f.board_id, f.board_slug, f.board_name, f.division_id, f.division_name, f.flag, count(*) over () as total
  from flagged f
  where not coalesce(p_flag, false) or f.flag is not null
  order by f.created_at desc, f.id desc
  limit greatest(1, least(coalesce(p_limit, 30), 200)) offset greatest(0, coalesce(p_offset, 0));
$$;
revoke all on function public.audit_pekerjaan(timestamptz, timestamptz, text, uuid, text, text, boolean, int, int),
  public.audit_pengaturan(timestamptz, timestamptz, text, text, text, boolean, int, int) from public;
grant execute on function public.audit_pekerjaan(timestamptz, timestamptz, text, uuid, text, text, boolean, int, int),
  public.audit_pengaturan(timestamptz, timestamptz, text, text, text, boolean, int, int) to authenticated;

-- ═══ Tur halaman (14 Des 2026, mockup Page 22) ═══════════════════════════════════════════════════
-- Sambutan tur muncul sekali per akun. tour_seen_at dibaca lewat my_membership() (select *) dan diisi akun itu sendiri
-- lewat tandai_tur_dilihat(); team_members_audit tidak mencatat kolom ini (hanya peran, aktif, dan nama).
alter table public.team_members add column if not exists tour_seen_at timestamptz;

create or replace function public.tandai_tur_dilihat()
returns void
language sql
security definer
set search_path = public
as $$
  update public.team_members set tour_seen_at = now()
    where email = public.current_email() and active and tour_seen_at is null;
$$;
revoke all on function public.tandai_tur_dilihat() from public;
grant execute on function public.tandai_tur_dilihat() to authenticated;

-- ═══ Dari Infarm 360 (28 Des 2026) ═══════════════════════════════════════════════════════════════
-- Pengingat penilaian 360 di halaman Tugas saya: HANYA jumlah penilaian, jumlah yang sudah terkirim, deadline, dan tanda selesai. Tidak ada
-- nama yang dinilai atau skor. Satu baris per akun, dan hanya pemiliknya yang bisa membaca (Admin, Direksi, dan SPV juga tidak).
-- Tidak ada izin tulis dari aplikasi. Isinya diganti utuh oleh terima_infarm360(), dipanggil Edge Function "terima-infarm360".
create table if not exists public.infarm360_tasks (
  email       text primary key references public.team_members(email) on update cascade on delete cascade,
  period      text not null check (char_length(period) between 1 and 60),
  total       int  not null check (total between 1 and 500),
  deadline    date,
  done        boolean not null default false,
  url         text not null check (url ~ '^https://[^[:space:]]+$' and char_length(url) <= 300),
  sent_at     timestamptz not null
);
-- Jumlah yang sudah terkirim (kemajuan). Kosong = kiriman Infarm 360 versi lama, layar hanya menampilkan jumlahnya.
alter table public.infarm360_tasks add column if not exists sent int;
alter table public.infarm360_tasks drop constraint if exists infarm360_tasks_sent_check;
alter table public.infarm360_tasks add constraint infarm360_tasks_sent_check check (sent between 0 and total);
alter table public.infarm360_tasks enable row level security;
revoke all on public.infarm360_tasks from anon, authenticated;
grant select on public.infarm360_tasks to authenticated;
drop policy if exists "Penilaian 360 milik sendiri" on public.infarm360_tasks;
create policy "Penilaian 360 milik sendiri" on public.infarm360_tasks
  for select to authenticated using (public.is_member() and email = public.current_email());

-- Bel untuk layar yang sedang terbuka: satu baris berisi waktu kiriman terakhir (juga dasar menolak kiriman yang lebih lama, termasuk
-- setelah daftarnya kosong). Yang didengarkan browser HANYA bel ini, lalu tiap akun
-- membaca barisnya sendiri. infarm360_tasks sengaja TIDAK masuk Realtime: kabar hapus barisnya memuat email orang lain.
create table if not exists public.infarm360_ping (
  id  int primary key default 1 check (id = 1),
  at  timestamptz not null default 'epoch'
);
insert into public.infarm360_ping (id) values (1) on conflict (id) do nothing;
alter table public.infarm360_ping enable row level security;
revoke all on public.infarm360_ping from anon, authenticated;
grant select on public.infarm360_ping to authenticated;
drop policy if exists "Bel penilaian 360" on public.infarm360_ping;
create policy "Bel penilaian 360" on public.infarm360_ping for select to authenticated using (public.is_member());
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'infarm360_ping'
  ) then
    alter publication supabase_realtime add table public.infarm360_ping;
  end if;
end;
$$;

-- Kiriman = keadaan lengkap saat itu. Akun yang tidak ada di kiriman dihapus barisnya (mis. periode ditutup = items kosong).
-- Email yang bukan anggota aktif diabaikan dan tidak disimpan. Kiriman yang lebih lama dari data tersimpan ditolak.
create or replace function public.terima_infarm360(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sent timestamptz := (p ->> 'sent_at')::timestamptz;
  v_saved int;
begin
  if v_sent is null or jsonb_typeof(p -> 'items') is distinct from 'array' then
    raise exception 'isi_tidak_sah' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('terima_infarm360'));
  if v_sent < greatest((select at from infarm360_ping), (select max(sent_at) from infarm360_tasks)) then
    return jsonb_build_object('usang', true, 'tersimpan', 0);
  end if;

  delete from infarm360_tasks t
    where not exists (select 1 from jsonb_array_elements(p -> 'items') i where lower(trim(i ->> 'email')) = t.email);

  insert into infarm360_tasks (email, period, total, sent, deadline, done, url, sent_at)
    select distinct on (m.email) m.email, p ->> 'period', (i ->> 'total')::int, (i ->> 'sent')::int, (p ->> 'deadline')::date, (i ->> 'done')::boolean, p ->> 'url', v_sent
    from jsonb_array_elements(p -> 'items') i
    join team_members m on m.email = lower(trim(i ->> 'email')) and m.active
  on conflict (email) do update set period = excluded.period, total = excluded.total, sent = excluded.sent,
    deadline = excluded.deadline, done = excluded.done, url = excluded.url, sent_at = excluded.sent_at;
  get diagnostics v_saved = row_count;
  insert into infarm360_ping (id, at) values (1, v_sent) on conflict (id) do update set at = excluded.at;
  return jsonb_build_object('usang', false, 'tersimpan', v_saved);
end;
$$;
revoke all on function public.terima_infarm360(jsonb) from public, anon, authenticated;
grant execute on function public.terima_infarm360(jsonb) to service_role;
