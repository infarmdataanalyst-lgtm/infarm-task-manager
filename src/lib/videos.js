// Video panduan per peran (21 Des 2026, permintaan pemilik proyek): menu tanda tanya di header › Video panduan
// membuka video peran akun itu (menggantikan "Uji coba menyeluruh" di menu; uji coba tetap ada di Panduan).
// Video disimpan di Google Drive milik Infarm (folder "Video Panduan Task Manager") dan diputar lewat pemutar Drive.
// Agar bisa diputar semua pegawai, akses berbagi setiap file harus "Siapa saja yang memiliki link: Pelihat".
// Ganti `id` bila videonya diunggah ulang (id = bagian setelah /file/d/ di link Drive).
export const VIDEO_GUIDES = {
  admin: { id: "1daYV8dIxqbcevWt9rOCHhAhw61R4Mz3V", title: "Admin", length: "4 menit 37 detik" },
  spv: { id: "1aHLIV1pIF5Jr6VvRUWE6k95biUxyeV-r", title: "SPV divisi", length: "6 menit 21 detik" },
  bod: { id: "1xCBtcs5zUINwVm_PzEgvdZXuZytGaTP-", title: "Direksi", length: "4 menit 53 detik" },
  anggota: { id: "19NYL2U0iElSzpNI1q8X-cTVV-1MKpdnk", title: "Anggota tim", length: "8 menit 44 detik" },
};

export const videoFor = (member) => (member ? VIDEO_GUIDES[member.role] || null : null);
export const videoEmbedUrl = (v) => `https://drive.google.com/file/d/${v.id}/preview`;
export const videoDriveUrl = (v) => `https://drive.google.com/file/d/${v.id}/view`;

// Video cara menghubungkan Claude (23 Des 2026), sama untuk semua peran. File ada di repo (public/video), bukan di Drive,
// supaya langsung tampil tanpa mengatur akses berbagi. Ganti file itu dan `length` bila videonya diperbarui.
export const CLAUDE_VIDEO = {
  src: "/video/hubungkan-claude.mp4", title: "Hubungkan ke Claude", length: "1 menit 59 detik",
  note: "Link di video hanya contoh. Pakai link dari tombol Salin link. Video ini dibuat saat Claude baru bisa membaca data.",
};
