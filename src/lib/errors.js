// Pesan untuk kesalahan karena database belum sesuai kode (kolom/tabel/fungsi belum ada).
// Pengguna cukup diminta menghubungi Admin; detail teknis (jalankan ulang supabase/schema.sql) dicatat di konsol untuk developer.
export function dbOutdated(detail) {
  console.error("[Infarm] Database belum sesuai kode. Jalankan ulang supabase/schema.sql di Supabase (SQL Editor → Run).", detail);
  return new Error("Fitur ini belum siap. Hubungi Admin.");
}
