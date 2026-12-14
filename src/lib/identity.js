// Identitas orang di layar (12 Des 2026, mockup Page 16 nomor 16.2): foto akun Google bila ada, selain itu inisial dua huruf,
// dengan warna yang dipilih otomatis dari 10 warna lembut. Warna dijamin berbeda di dalam satu tim (tim sampai 10 orang),
// boleh berulang antartim karena nama dan tim selalu tertulis. Tidak ada hijau Infarm (aksi/selesai) dan merah (terlambat/hapus).
export const PEOPLE_PALETTE = ["#0f766e", "#7c3aed", "#b45309", "#be185d", "#1d4ed8", "#4d7c0f", "#6b4e3d", "#c2410c", "#0e7490", "#4338ca"];

const hash = (s) => {
  let h = 0;
  for (const ch of String(s || "")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
};

// "Prodev 1" → P1, "Siti Aminah" → SA, "Arum" → AR. Huruf/angka saja.
export function initialsOf(name) {
  const words = String(name || "").trim().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  if (!words.length) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  // Nama bernomor ("Sales 20", "Prodev 1"): huruf depan + nomornya (maks 2 angka) supaya tidak kembar.
  if (/^\d{1,2}$/.test(words[1])) return (words[0][0] + words[1]).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
// Pilihan inisial lain bila bentrok di satu tim: huruf pertama + huruf berikutnya yang belum dipakai ("Denny"/"Dewi" → DN/DW).
function altInitials(name, taken) {
  const flat = String(name || "").replace(/[^\p{L}\p{N}]/gu, "").toUpperCase();
  for (let i = 1; i < flat.length; i += 1) {
    const c = flat[0] + flat[i];
    if (!taken.has(c)) return c;
  }
  return initialsOf(name);
}

// members: semua anggota (aktif dan nonaktif); teams: [[email, ...], ...] urut seperti menu (Desain dulu).
// Hasil: Map nama → { color, initials, photo }.
export function computeIdentity(members, teams) {
  const byEmail = new Map(members.map((m) => [m.email, m]));
  const color = new Map();
  const ini = new Map();
  for (const emails of teams) {
    const list = emails.map((e) => byEmail.get(e)).filter(Boolean);
    const usedColor = new Set(list.filter((m) => color.has(m.email)).map((m) => color.get(m.email)));
    const usedIni = new Set(list.filter((m) => ini.has(m.email)).map((m) => ini.get(m.email)));
    for (const m of list) {
      if (!color.has(m.email)) {
        const start = hash(m.email) % PEOPLE_PALETTE.length;
        let pick = PEOPLE_PALETTE[start];
        for (let i = 0; i < PEOPLE_PALETTE.length; i += 1) {
          const c = PEOPLE_PALETTE[(start + i) % PEOPLE_PALETTE.length];
          if (!usedColor.has(c)) { pick = c; break; }
        }
        color.set(m.email, pick);
        usedColor.add(pick);
      }
      if (!ini.has(m.email)) {
        let v = initialsOf(m.name);
        if (usedIni.has(v)) v = altInitials(m.name, usedIni);
        ini.set(m.email, v);
        usedIni.add(v);
      }
    }
  }
  // Kunci per nama (PIC disimpan sebagai nama) dan per email (`email:<alamat>`). Nama tidak unik di team_members: bila satu nama
  // dipakai beberapa akun (mis. tiga akun bernama "Admin"), kunci nama tidak membawa foto, karena tidak jelas foto siapa
  // (14 Des 2026: sebelumnya akun terakhir menimpa, sehingga semua akun bernama sama tampil dengan foto yang sama).
  const count = new Map();
  for (const m of members) count.set(m.name, (count.get(m.name) || 0) + 1);
  const out = new Map();
  for (const m of members) {
    const id = {
      color: color.get(m.email) || PEOPLE_PALETTE[hash(m.email) % PEOPLE_PALETTE.length],
      initials: ini.get(m.email) || initialsOf(m.name),
      photo: m.avatarUrl || m.avatar_url || null,
    };
    out.set(`email:${m.email}`, id);
    if (count.get(m.name) > 1) out.set(m.name, { ...id, photo: null, shared: true });
    else out.set(m.name, id);
  }
  return out;
}

// Registri modul: TeamLayout mengisinya setiap render (seperti nama nonaktif) supaya Avatar dan grafik di mana pun memakai warna yang sama.
let REG = new Map();
export function setIdentity(map) { REG = map; }
// Dengan email: identitas akun itu persis (foto miliknya); tanpa email: menurut nama.
export const identityOf = (name, email) => (email && REG.get(`email:${email}`)) || REG.get(name) || null;
export const personColor = (name) => REG.get(name)?.color || PEOPLE_PALETTE[hash(name) % PEOPLE_PALETTE.length];

// Foto Google: hanya alamat (teks) yang disimpan di team_members.avatar_url; gambarnya dimuat dari server Google.
export const isGooglePhoto = (url) => /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(String(url || ""));
