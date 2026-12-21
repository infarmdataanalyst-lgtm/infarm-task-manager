// Persetujuan OAuth untuk aplikasi luar (21 Des 2026): Claude meminta akses ke Infarm Task Manager lewat konektor MCP
// (supabase/functions/mcp). Supabase Auth menjadi server otorisasi (Authentication › OAuth Server) dan mengarahkan pegawai
// ke halaman persetujuan aplikasi ini (/oauth/izin?authorization_id=…). Panduan: docs/PANDUAN-MCP.md.
// Komponen tidak memanggil Supabase langsung; semua lewat fungsi di sini.

import { STORAGE_MODE } from "../config";
import { db } from "./supabaseClient";

const remote = STORAGE_MODE === "supabase";

// Contoh isi untuk mode uji coba (tanpa Supabase), supaya tampilan halaman bisa diperiksa.
const CONTOH = {
  authorization_id: "contoh",
  client: { id: "contoh", name: "Claude", uri: "https://claude.ai", logo_uri: "" },
  redirect_uri: "https://claude.ai/api/mcp/auth_callback",
  scope: "openid email profile",
  user: { email: "" },
};

const pesan = (error, umum) => {
  const m = String(error?.message || "");
  if (/not.?found|expired|invalid/i.test(m)) return "Permintaan akses ini sudah kedaluwarsa atau tidak dikenal. Ulangi dari Claude (tombol Connect).";
  return umum;
};

// Detail permintaan akses: { details } untuk ditampilkan, atau { redirect } bila pegawai sudah pernah menyetujui.
export async function getAuthorization(authorizationId) {
  if (!remote) return { details: CONTOH, demo: true };
  const { data, error } = await db().auth.oauth.getAuthorizationDetails(authorizationId);
  if (error) throw new Error(pesan(error, "Detail permintaan akses tidak bisa dimuat. Muat ulang halaman."));
  if (data && !("authorization_id" in data) && data.redirect_url) return { redirect: data.redirect_url };
  return { details: data };
}

// Izinkan / tolak. Mengembalikan alamat tujuan (kembali ke Claude); halaman yang mengarahkan browser.
export async function decideAuthorization(authorizationId, approve) {
  if (!remote) return null;
  const api = db().auth.oauth;
  const { data, error } = approve
    ? await api.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
    : await api.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
  if (error) throw new Error(pesan(error, approve ? "Persetujuan gagal dikirim. Coba lagi." : "Penolakan gagal dikirim. Coba lagi."));
  return data?.redirect_url || null;
}

// Aplikasi yang sudah diberi akses oleh akun ini (untuk dicabut).
export async function listConnectedApps() {
  if (!remote) return [];
  const { data, error } = await db().auth.oauth.listGrants();
  if (error) throw new Error("Daftar aplikasi terhubung tidak bisa dimuat.");
  return data || [];
}

export async function revokeConnectedApp(clientId) {
  if (!remote) return;
  const { error } = await db().auth.oauth.revokeGrant({ clientId });
  if (error) throw new Error("Akses gagal dicabut. Coba lagi.");
}
