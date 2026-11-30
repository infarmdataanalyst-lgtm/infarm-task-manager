# Panduan lingkungan develop (database terpisah)

Branch `develop` dipakai untuk pengembangan multi-divisi (Tim Desain + Tim Prodev + BOD + Admin) sebelum masuk production. `main` = production (https://infarm-task-manager.vercel.app); `develop` dan branch lain hanya membuat **Preview** di Vercel.

Preview memakai **proyek Supabase dev** (`infarm-task-manager-dev`), bukan database production. Jangan pernah menjalankan `schema.sql` dari `develop` di proyek production.

## Alur kerja

1. Pekerjaan dibuat di branch kerja (mis. `claude/tahap-1-peran`) → PR ke **`develop`** (bukan `main`).
2. Setelah PR yang mengubah `supabase/schema.sql` di-merge ke `develop`: jalankan ulang `schema.sql` **di proyek Supabase dev**.
3. Uji di alamat preview `develop`.
4. Bila semua tahap siap: PR `develop` → `main`, jalankan `schema.sql` di proyek production **sebelum** merge.

## Setup sekali

### A. Supabase dev
1. Buat proyek `infarm-task-manager-dev` (Singapore, Free).
2. SQL Editor → tempel seluruh `supabase/schema.sql` → Run → "Success. No rows returned".
3. Catat Project URL (Project Settings → Data API) dan Publishable key (Project Settings → API Keys, `sb_publishable_…`).

### B. Login Google (client OAuth khusus dev)
1. Google Cloud Console → proyek yang sama → Google Auth Platform → Clients → **+ Create client** → Web application, nama `Supabase Infarm Dev`.
2. Authorized redirect URI: `https://<kode-proyek-dev>.supabase.co/auth/v1/callback` → Create → salin Client ID dan Client secret.
3. Audience → Test users: tambahkan Gmail uji (satu akun Google = satu peran; alias `+` tidak dihitung akun terpisah).
4. Supabase dev → Authentication → Sign In / Providers → Google: aktifkan, tempel Client ID (satu baris, berakhiran `.apps.googleusercontent.com`) dan secret → Save.
5. Supabase dev → Authentication → URL Configuration:
   - Site URL: alamat preview `develop` (Vercel → Deployments → deployment branch `develop` → Domains; bentuknya `https://infarm-task-manager-git-develop-<nama-tim>.vercel.app`).
   - Redirect URLs: `https://infarm-task-manager-*-<nama-tim>.vercel.app/**` dan `http://localhost:3000/**`.

### C. Anggota uji
SQL Editor dev:

```sql
insert into public.team_members (email, name, role, color) values
  ('gmail-developer@gmail.com', 'Admin', 'admin',    '#52525b'),
  ('gmail-uji-desain@gmail.com', 'Denny', 'designer', '#00843b')
on conflict (email) do update
  set name = excluded.name, role = excluded.role, color = excluded.color, active = true;
```

### D. Vercel: pisahkan variabel
1. Settings → Environment Variables: variabel Supabase yang sudah ada (`REACT_APP_SUPABASE_URL`, `REACT_APP_SUPABASE_PUBLISHABLE_KEY`, dan `REACT_APP_SUPABASE_ANON_KEY` bila ada) → centang **Production saja**.
2. Tambah dua variabel yang sama dengan nilai proyek dev → centang **Preview saja** (semua branch).
3. Deployments → deployment branch `develop` → ⋯ → Redeploy.

### E. Uji pemisahan
1. Preview `develop`: banner oranye "Mode uji coba" tidak boleh muncul.
2. Kirim request `[DEV] uji pisah database` dari preview, login `/tim` dengan Gmail Admin uji → request muncul.
3. Production `/tim`: request `[DEV]` tidak boleh ada; task asli utuh.
