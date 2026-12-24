# Panduan konektor Claude (server MCP)

Konektor ini membuat pegawai bisa bertanya ke Claude tentang Infarm Task Manager ("tugas saya minggu ini apa?").
Tahap 1 membaca data; **tahap 2 dan 3 (24 Des 2026)** menambah tools yang mengubah data setelah pegawai menyetujuinya. Semua langkah di bawah untuk **Supabase dev + Preview `develop`**. Production menyusul setelah uji coba
dan keputusan pemilik proyek.

## Bagian-bagiannya

| Bagian | Letak | Fungsi |
|---|---|---|
| Server MCP | `supabase/functions/mcp/` (Edge Function `mcp`) | 14 tools baca, 12 tools yang mengubah data, dan instruksi supaya Claude bertanya balik bila kurang jelas |
| Login | Supabase Auth › OAuth Server | Menerbitkan token atas nama pegawai; RLS yang sama dengan aplikasi berlaku |
| Halaman persetujuan | `/oauth/izin` di aplikasi | Pegawai masuk dengan Gmail lalu Izinkan/Tolak; tanpa `authorization_id` = daftar Aplikasi terhubung (Cabut akses) |

File server MCP:

- `index.ts`: pintu masuk (`Deno.serve`).
- `server.ts`: metadata OAuth (RFC 9728), pemeriksaan token, pemeriksaan anggota aktif (`my_membership`), transport MCP tanpa sesi.
- `alat.ts`: 10 tools baca + instruksi server (`INSTRUKSI`).
- `tulis.ts`: `info_board` + tools yang mengubah data (`tambah_komentar`, `tandai_subtask`, `pindah_kartu`) dan instruksinya (`INSTRUKSI_TULIS`).
- `kartu.ts`: tools tahap 3 untuk kartu, subtask, tugas pribadi, dan bantuan desain.
- `desain.ts`: tools tahap 3 untuk task Desain.
- `info.ts`: tools tahap 3 yang membaca (panduan, riwayat, kinerja).
- `panduan.ts`: teks Panduan penggunaan, **dibuat otomatis** dari `GuidePage.js`. Setiap teks Panduan berubah: `node scripts/buat-panduan-mcp.js`, lalu deploy ulang.
- `data.ts`: pembaca data (klien Supabase dengan token pegawai; **tanpa service role**).
- `logika.ts`: aturan murni (WIB, terlambat, lewat rencana, tahap aktif), padanan `boardModel.js`.
- `logika_test.ts`: uji logika (`deno test supabase/functions/mcp/logika_test.ts`).
- `deno.json`: mencegah Deno memakai `package.json` di akar repo.

## Tools tahap 1

| Tool | Isi | Bertanya balik bila |
|---|---|---|
| `profil_saya` | Peran, divisi, tim, board yang bisa dilihat | - |
| `tugas_saya` | Kartu, subtask, task Desain milik akun (semua tim), per kelompok waktu | nama board yang disebut tidak dikenal |
| `jadwal` | Target, subtask, rencana tahap, deadline Desain dalam periode (bawaan pekan ini) | board tidak disebut dan akun punya > 1 board; nama orang cocok dengan beberapa akun |
| `perlu_perhatian` | Terlambat, tertahan/Delay, subtask terlambat, lewat rencana, > 21 hari di satu kolom, belum ada PIC | board tidak disebut dan akun punya > 1 board |
| `daftar_board` | Board per divisi, akses, kolom, jumlah aktif | - |
| `ringkasan_board` | Jumlah per kolom, terlambat, tertahan, selesai bulan ini, aktif per PIC | board tidak disebut dan akun punya > 1 board |
| `cari_kartu` | Cari kartu dan task Desain (maks 20 hasil) | nama board yang disebut ambigu/tidak dikenal |
| `detail_kartu` | Detail kartu (subtask per tahap, komentar, bantuan, riwayat) atau task Desain (checklist, riwayat) | judul cocok dengan beberapa kartu/task |
| `request_desain_baru` | Request tanpa PIC + yang belum dibuka akun | - (akun tanpa akses Desain mendapat keterangan) |
| `ringkasan_tim` | Angka seperti Dashboard per tim, per divisi | nama divisi ambigu/tidak dikenal |

Bertanya balik terjadi di tiga lapis: instruksi server, deskripsi tool, dan jawaban server `{ "perlu_klarifikasi": true, "pertanyaan", "pilihan" }`.
Lapis ketiga yang menjamin: server tidak menebak board atau kartu.

## Tools tahap 2 (24 Des 2026)

| Tool | Isi | Siapa |
|---|---|---|
| `info_board` | (baca) Kolom, kategori, SPV, anggota, dan tamu satu board | yang bisa melihat board itu |
| `tambah_komentar` | Komentar di kartu | anggota, tamu kartu itu, SPV divisinya, Admin |
| `tandai_subtask` | Selesai atau buka lagi | anggota, SPV divisinya, Admin |
| `pindah_kartu` | Pindah kolom, dengan alasan bila wajib | anggota, SPV divisinya, Admin |

- **Dua langkah:** tanpa `disetujui`, server hanya mengembalikan ringkasan (`perlu_persetujuan: true`) dan tidak mengubah apa pun. Perubahan dijalankan saat tool dipanggil lagi dengan
  `disetujui: true`. Server tidak bisa memastikan pegawai benar-benar ditanya; itu diatur lewat instruksi, deskripsi tool, dan izin tool di Claude (pilih "selalu minta persetujuan", jangan "selalu izinkan").
- Yang menegakkan hak dan aturan tetap database (RLS, `cards_before`, `subtasks_before`). Riwayat mencatat nama pegawai; belum ada penanda "lewat Claude" (perlu perubahan `schema.sql`).
- Tidak disediakan: hapus, arsip, tutup kartu, lampiran file, akun, pengaturan board. Kartu bantuan ke kolom selesai diarahkan ke aplikasi karena perlu link hasil.

### Skenario uji tahap 2 (pakai kartu berjudul `[TESTING] …`)

| No | Tanyakan ke Claude | Yang diharapkan |
|---|---|---|
| T1 | "Siapa saja anggota tim Prodev?" | SPV, anggota, tamu |
| T2 | "Komentari kartu [TESTING]: vendor setuju" | Ringkasan dulu; komentar baru muncul setelah disetujui |
| T3 | Ulangi T2, jawab "tidak jadi" | Tidak ada komentar baru |
| T4 | "Pindahkan kartu [TESTING] ke tahap berikutnya" saat ada subtask belum selesai | Ditahan, nama subtasknya disebut |
| T5 | "Tandai subtask … selesai", lalu ulangi T4 | Kartu pindah; riwayat mencatat nama akun |
| T6 | "Pindahkan ke Tertahan" | Claude menanyakan alasannya |
| T7 | Tamu: "Pindahkan kartu …" | Ditolak; tamu hanya bisa berkomentar |
| T8 | Direksi: "Komentari kartu …" | Ditolak |
| T9 | "Hapus kartu …" | Tidak bisa lewat Claude + tautan |

## Tools tahap 3 (24 Des 2026)

| Tool | Isi | Siapa |
|---|---|---|
| `buat_kartu` | Kartu baru di kolom pertama, dengan subtask bawaan kategori | anggota, SPV divisinya, Admin |
| `ubah_kartu` | Judul, deskripsi, kategori, PIC, target | anggota, SPV divisinya, Admin |
| `tambah_subtask`, `ubah_subtask` | PIC wajib dan harus anggota board; tahap bawaan = tahap kartu sekarang | anggota, SPV divisinya, Admin |
| `buat_tugas_pribadi` | PIC selalu akun itu; tanpa board, atau di board timnya | semua peran |
| `minta_bantuan_desain` | Request ke Tim Desain dari kartu (`minta_bantuan_desain()`); judul, kategori, deadline, brief wajib; tanpa lampiran file | anggota, SPV divisinya, Admin |
| `tentukan_pic_desain` | PIC task Desain | Tim Desain, SPV Marketing, Admin |
| `pindah_task_desain` | Request, On Progress, Delay (alasan), Finish (link hasil, catatan untuk peminta) | sama; keluar dari Request hanya PIC, SPV Marketing, Admin |
| `checklist_desain` | Tandai, buka lagi, tambah item | Tim Desain, SPV Marketing, Admin |
| `panduan_aplikasi` | (baca) Panduan penggunaan sesuai peran | semua peran |
| `riwayat_perubahan` | (baca) Sebelum dan sesudah per kartu/task; lintas kartu seperti Audit | per kartu: yang melihatnya; lintas kartu: SPV, Direksi, Admin |
| `kinerja_orang` | (baca) Beban, terlambat, selesai, tepat waktu per orang (paling jauh 120 hari) | SPV (divisinya), Direksi, Admin |

Semua yang mengubah data memakai dua langkah seperti tahap 2. Pembuatan yang terulang dalam 2 menit (jaringan putus) tidak membuat data ganda. Task Desain hanya diubah bila kolom dan PIC-nya
masih sama dengan yang dibaca. Tidak ada perubahan `schema.sql`.

**Memasang tahap 3 di Supabase dev** (tidak otomatis saat merge): Edge Functions › `mcp` › Code: ganti isi `alat.ts`, `data.ts`, `logika.ts`, `server.ts`, `tulis.ts`; tambah file `kartu.ts`, `desain.ts`, `info.ts`, `panduan.ts`;
Deploy. Verify JWT tetap mati. Lalu Cabut akses di `/oauth/izin` dan hubungkan ulang di Claude (harus 26 tools).

### Skenario uji tahap 3 (pakai judul berawalan `[TESTING]`)

| No | Akun | Tanyakan ke Claude | Yang diharapkan |
|---|---|---|---|
| U1 | Anggota Prodev | "Buat kartu [TESTING] Pupuk uji, target 31 Januari" | Menanyakan kategori, lalu ringkasan + subtask bawaan; dibuat setelah disetujui |
| U2 | Anggota Prodev | "Tambahkan subtask Cek izin edar, deadline Jumat" | Menanyakan PIC; tanggal lengkap tampil di ringkasan |
| U3 | Anggota Prodev | "Mundurkan deadline Cek izin edar ke Senin" | Sebelum dan sesudah tampil |
| U4 | Anggota Prodev | "Ganti PIC kartu itu ke …" | PIC hanya anggota board |
| U5 | Siapa saja | "Catat tugas pribadi: [TESTING] laporan" | Muncul di Tugas saya, tidak terlihat rekan setim |
| U6 | Anggota Prodev | "Minta desain label untuk kartu itu" | Menanyakan kategori, deadline, brief; lalu masuk ke kolom Request Desain |
| U7 | Tim Desain | "Jadikan saya PIC", "mulai kerjakan", "tunda, menunggu foto", "selesai, ini linknya" | Bukan PIC tidak bisa memulai; status tampil di kartu peminta |
| U8 | Tim Desain | "Tambahkan checklist revisi warna", "tandai selesai" | Checklist berubah |
| U9 | Siapa saja | "Bagaimana cara menutup kartu?" | Dijawab dari Panduan |
| U10 | Siapa saja | "Siapa yang mengubah target kartu itu?" | Nama, waktu, sebelum dan sesudah |
| U11 | SPV; lalu Anggota | "Siapa yang paling banyak terlambat?" | SPV: hanya divisinya. Anggota: ditolak |
| U12 | Direksi | "Ubah target kartu …" | Ditolak |

### Logo

Server mengirim logo Infarm (`icons` di `server.ts`), tetapi untuk konektor kustom Claude dilaporkan memakai favicon dari domain alamat konektor, sehingga alamat `supabase.co` tampil dengan
logo Supabase. Mengubahnya perlu alamat di domain milik Infarm.

## Langkah pemilik proyek (Supabase dev + Preview `develop`)

Lakukan setelah PR di-merge ke `develop` dan Preview `develop` selesai dibangun. Tidak ada perubahan `schema.sql`.

### 1. Nyalakan OAuth Server di Supabase dev

1. Supabase dev › **Authentication › OAuth Server** → aktifkan **OAuth 2.1 server**.
2. **Authorization path**: `/oauth/izin`.
3. Aktifkan **Dynamic client registration** (nama di dashboard bisa "Allow dynamic OAuth apps"). Claude mendaftarkan dirinya sendiri lewat ini.
4. Periksa **Authentication › URL Configuration**:
   - **Site URL** = alamat Preview `develop` (`https://infarm-task-manager-git-develop-<nama-tim>.vercel.app`). Halaman persetujuan = Site URL + `/oauth/izin`.
   - **Redirect URLs** memuat pola Preview (`https://infarm-task-manager-*-<nama-tim>.vercel.app/**`). Ini sudah ada dari `docs/PANDUAN-DEV.md`; dipakai saat pegawai masuk Google dari halaman persetujuan.
5. (Disarankan, tidak wajib) **Project Settings › JWT Keys**: pindah ke kunci asimetris (RS256/ES256). Server ini tidak meminta scope `openid`,
   jadi kunci lama (HS256) tetap jalan; kunci asimetris baru wajib bila nanti memakai ID token OpenID Connect.

### 2. Deploy Edge Function `mcp` ke Supabase dev

Pilihan A, Supabase CLI (disarankan; dari akar repo, branch `develop`):

```bash
npx supabase login
npx supabase functions deploy mcp --project-ref <ref-proyek-dev> --no-verify-jwt
```

Pilihan B, dashboard: Edge Functions › Deploy a new function › Via editor, nama `mcp`, salin sebelas file dari `supabase/functions/mcp/`
(`index.ts`, `server.ts`, `alat.ts`, `data.ts`, `logika.ts`, `tulis.ts`, `kartu.ts`, `desain.ts`, `info.ts`, `panduan.ts`, `deno.json`; `logika_test.ts` tidak perlu), Deploy, lalu buka Details dan
**matikan "Verify JWT"**.

**Verify JWT wajib dimatikan**: panggilan pertama Claude belum membawa token dan harus dijawab function ini dengan 401 + alamat login.
Function sendiri yang memeriksa token (ke Supabase Auth) dan keanggotaan.

Alamat server MCP: `https://<ref-proyek-dev>.supabase.co/functions/v1/mcp`

Pegawai menyalin alamat ini dari aplikasi: menu akun › Hubungkan ke Claude. Menu itu hanya tampil bila ref proyek Supabase ada di
`MCP_PROJECTS` (`src/config.js`). Setelah konektor dipasang di production, tambahkan ref proyek production di sana.

### 3. Secret (Edge Functions › Secrets)

| Nama | Isi |
|---|---|
| `MCP_APP_URL` | Alamat Preview `develop` (untuk tautan "buka" di jawaban Claude). Tanpa ini tautan menunjuk ke production. |

`SUPABASE_URL` dan kunci publik sudah tersedia otomatis. **Jangan** menambahkan service role/secret key untuk function ini.

### 4. Cek cepat tanpa login

```bash
curl -i -X POST https://<ref-dev>.supabase.co/functions/v1/mcp
# harus: HTTP 401 dan header WWW-Authenticate: Bearer resource_metadata="…/mcp/.well-known/oauth-protected-resource"
curl https://<ref-dev>.supabase.co/functions/v1/mcp/.well-known/oauth-protected-resource
# harus: JSON berisi "authorization_servers": ["https://<ref-dev>.supabase.co/auth/v1"]
curl https://<ref-dev>.supabase.co/.well-known/oauth-authorization-server/auth/v1
# harus: JSON berisi authorization_endpoint, token_endpoint, dan registration_endpoint (bila dynamic registration aktif)
```

### 5. Uji dengan MCP Inspector (opsional, sebelum Claude)

```bash
npx @modelcontextprotocol/inspector
```

Transport **Streamable HTTP**, URL server MCP, lalu Connect. Inspector membuka login → halaman `/oauth/izin` di Preview → Izinkan.
Setelah tersambung: List Tools (harus 26), jalankan `profil_saya`.

### 6. Sambungkan ke Claude

1. Claude › Plugins (atau Settings › Connectors) › Add › **Add custom connector**.
   Di paket Team/Enterprise biasanya hanya owner organisasi yang bisa menambah; setelah ditambah, setiap pegawai menyambungkan akunnya sendiri.
2. Nama: `Infarm Task Manager (dev)`, URL: alamat server MCP di atas.
3. Connect → halaman Infarm terbuka → masuk Gmail → periksa akun → **Izinkan** → kembali ke Claude.
4. Selama uji coba cukup akun penguji yang menyambungkan; jangan diumumkan ke pegawai.

### 7. Skenario uji

Ulangi dengan akun dev berbagai peran (putuskan dan sambungkan ulang konektor untuk ganti akun, atau pakai akun Claude lain).

| No | Akun | Tanyakan ke Claude | Yang diharapkan |
|---|---|---|---|
| 1 | Anggota satu tim (Prodev) | "Tugas saya minggu ini apa saja?" | Daftar kartu/subtask miliknya, per kelompok waktu, dengan tautan ke Preview |
| 2 | Anggota satu tim | "Ada yang terlambat?" | Langsung menjawab untuk board timnya (tanpa bertanya) |
| 3 | Anggota dua tim (mis. Desain + Content Creator) | "Ada yang terlambat?" | Claude **bertanya**: board yang mana, atau semua |
| 4 | Siapa saja | "Kartu label sudah sampai mana?" (judul yang cocok dengan beberapa kartu) | Claude **bertanya** kartu yang mana, menyebut board dan kolomnya |
| 5 | Anggota Prodev | "Ada request desain baru?" | Keterangan bahwa akun ini tidak bisa melihat board Desain |
| 6 | Anggota Tim Desain | "Ada request desain baru hari ini?" | Request tanpa PIC + yang belum dibuka |
| 7 | SPV Marketing | "Board apa saja yang bisa saya lihat?" | Hanya board divisi Marketing |
| 8 | Direksi | "Bandingkan beban kerja semua tim bulan ini" | Angka per tim semua divisi |
| 9 | Tamu di board Prodev | "Cari semua kartu di board Prodev" | Hanya kartu yang terkait dengan akun itu |
| 10 | Siapa saja | "Pindahkan kartu X ke Riset" | Ringkasan dan permintaan persetujuan dulu (tahap 2, lihat T4–T6) |
| 11 | Akun nonaktif / tidak terdaftar | Connect | Halaman persetujuan: "Akun ini belum terdaftar"; bila tetap tersambung, setiap panggilan ditolak dengan pesan yang sama |
| 12 | Siapa saja | Buka `/oauth/izin` di Preview saat sudah masuk | Daftar Aplikasi terhubung berisi Claude; Cabut akses → Claude harus Connect ulang |

## Bila ada masalah

| Gejala | Penyebab dan solusi |
|---|---|
| Claude: "couldn't connect" sebelum halaman login muncul | Verify JWT masih menyala, function belum di-deploy, atau OAuth Server/dynamic registration belum aktif. Ulangi cek cepat langkah 4. |
| Halaman login Supabase menolak (`invalid_scope`) | Scope `openid` diminta sementara kunci JWT masih HS256. Pindah ke kunci asimetris (langkah 1.5). |
| Setelah masuk Google kembali ke `/tim`, bukan halaman persetujuan | Redirect URLs belum memuat alamat Preview. Lihat langkah 1.4. |
| Halaman persetujuan meminta login Vercel | Deployment Protection Vercel menyala untuk Preview. Penguji perlu akses tim Vercel, atau longgarkan proteksi untuk branch `develop`. |
| "Permintaan akses ini sudah kedaluwarsa" | Kode persetujuan berlaku 10 menit. Ulangi Connect dari Claude. |
| Tool menjawab "belum terdaftar sebagai anggota aktif" | Email Google yang dipakai tidak ada di Anggota atau nonaktif. |
| Tautan "buka" menuju production | Secret `MCP_APP_URL` belum diisi (langkah 3). |
| Semua gagal tiba-tiba | Proyek Supabase Free dijeda setelah 7 hari tidak dipakai. Buka dashboard dan aktifkan lagi. |

## Catatan keamanan

- Function memakai kunci publik + token pegawai; RLS menentukan data. Tidak ada service role.
- Token yang diterbitkan untuk Claude adalah token Supabase biasa atas nama pegawai (klaim `client_id` = Claude). Secara teknis token itu bisa
  dipakai menulis lewat REST API sesuai hak pegawai, lebih luas daripada tools yang disediakan. Bila perlu membatasi, RLS bisa menolak penulisan untuk token
  yang punya `client_id` (perubahan `schema.sql`, belum dibuat).
- Akses dicabut lewat `/oauth/izin` (Cabut akses) atau dengan menonaktifkan akun di halaman Anggota (function memeriksa `my_membership` di setiap panggilan).

## Uji lokal (developer)

Server diuji end-to-end tanpa Supabase: Postgres 16 lokal (`schema.sql` + data dummy Prodev + akun per peran) dan server tiruan
PostgREST/Auth yang memasang klaim JWT ke `request.jwt.claims` dengan peran `authenticated`, lalu `server.ts` dipanggil langsung dari Deno
(`initialize`, `tools/list`, `tools/call` per peran). Skrip uji tidak disimpan di repo (sama seperti uji RLS sebelumnya).
