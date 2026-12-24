// Isi Edge Function "mcp" (pintu masuknya index.ts): server MCP (Model Context Protocol) Infarm Task Manager, membaca data dan mengubah sebagian kecil data (tulis.ts, kartu.ts, desain.ts).
// Pegawai menyambungkannya sebagai konektor kustom di Claude, lalu bisa bertanya "tugas saya minggu ini apa?" dan sejenisnya.
//
// Alur login (OAuth 2.1, oleh Supabase Auth sebagai server otorisasi; panduan: docs/PANDUAN-MCP.md):
// 1. Claude memanggil function ini tanpa token → 401 + header WWW-Authenticate yang menunjuk ke metadata di
//    <url function>/.well-known/oauth-protected-resource (RFC 9728).
// 2. Metadata itu menyebut server otorisasi https://<proyek>.supabase.co/auth/v1. Claude mendaftar sendiri (dynamic client
//    registration) lalu membuka halaman persetujuan aplikasi (/oauth/izin), tempat pegawai masuk dengan Google dan menyetujui.
// 3. Claude menerima access token Supabase milik pegawai dan mengirimnya di setiap panggilan (Authorization: Bearer).
// 4. Function ini memeriksa token ke Supabase Auth, memastikan email-nya anggota aktif (my_membership), lalu membaca/mengubah data
//    dengan token itu juga. RLS yang sama dengan aplikasi berlaku; function ini tidak memakai service role sama sekali.
//
// Deploy dengan "Verify JWT" DIMATIKAN (supabase functions deploy mcp --no-verify-jwt), karena panggilan pertama Claude
// memang belum membawa token dan harus dijawab 401 + WWW-Authenticate oleh function ini, bukan ditolak gateway.
//
// Secrets opsional (Edge Functions → Secrets):
// - MCP_APP_URL: alamat aplikasi untuk tautan "buka" (dev: URL Preview branch develop). Bawaan: production.
// - MCP_PUBLIC_URL: alamat publik function ini bila berbeda dari <SUPABASE_URL>/functions/v1/mcp.

import { createClient } from "npm:@supabase/supabase-js@2";
import { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.3/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "npm:@modelcontextprotocol/sdk@1.32.3/server/webStandardStreamableHttp.js";
import { Data } from "./data.ts";
import type { Anggota } from "./data.ts";
import { daftarkanAlat, INSTRUKSI } from "./alat.ts";
import { daftarkanAlatTulis, INSTRUKSI_TULIS } from "./tulis.ts";
import { daftarkanAlatKartu } from "./kartu.ts";
import { daftarkanAlatDesain } from "./desain.ts";
import { daftarkanAlatInfo } from "./info.ts";

const VERSI = "3.0.0";
// Logo Infarm 128 px (inline, < 10 KB) untuk aplikasi yang menampilkan ikon server. Untuk konektor kustom, Claude biasanya memakai
// favicon domain alamat konektor, jadi logo ini belum tentu tampil di sana (docs/PANDUAN-MCP.md, bagian Logo).
const IKON = "data:image/png;base64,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";
const NAMA_FUNCTION = "mcp";

const env = (k: string) => (Deno.env.get(k) || "").trim();

function supabaseUrl(): string {
  return env("SUPABASE_URL").replace(/\/+$/, "");
}

// Kunci publik (aman di browser): anon key lama, atau publishable key baru. Bukan secret/service role key.
function kunciPublik(): string {
  if (env("MCP_PUBLISHABLE_KEY")) return env("MCP_PUBLISHABLE_KEY");
  try {
    const parsed = JSON.parse(env("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    const v = Object.values(parsed).find((x) => typeof x === "string" && x);
    if (v) return v as string;
  } catch (_) {
    // format tidak dikenal: pakai anon key
  }
  return env("SUPABASE_ANON_KEY");
}

function urlPublik(): string {
  return (env("MCP_PUBLIC_URL") || `${supabaseUrl()}/functions/v1/${NAMA_FUNCTION}`).replace(/\/+$/, "");
}

function urlAplikasi(): string {
  return (env("MCP_APP_URL") || "https://infarm-task-manager.vercel.app").replace(/\/+$/, "");
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version, mcp-session-id, last-event-id, apikey, x-client-info",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });

// Metadata protected resource (RFC 9728): memberi tahu Claude ke mana harus login.
function metadata() {
  return {
    resource: urlPublik(),
    authorization_servers: [`${supabaseUrl()}/auth/v1`],
    bearer_methods_supported: ["header"],
    // Tanpa "openid": ID token OpenID Connect hanya bisa dibuat dengan kunci JWT asimetris; proyek dengan kunci lama (HS256)
    // akan gagal bila Claude meminta scope itu. Token akses Supabase tetap membawa email, cukup untuk RLS.
    scopes_supported: ["email", "profile"],
    resource_name: "Infarm Task Manager",
    resource_documentation: `${urlAplikasi()}/tim/panduan`,
  };
}

function minta401(pesan: string, invalid = false) {
  const meta = `${urlPublik()}/.well-known/oauth-protected-resource`;
  const tantangan = invalid
    ? `Bearer error="invalid_token", error_description="${pesan}", resource_metadata="${meta}"`
    : `Bearer resource_metadata="${meta}"`;
  return json({ error: invalid ? "invalid_token" : "unauthorized", error_description: pesan }, 401, { "WWW-Authenticate": tantangan });
}

// Jawaban JSON-RPC error untuk pegawai yang tokennya sah tetapi tidak boleh memakai aplikasi.
const tolak = (pesan: string) => json({ jsonrpc: "2.0", error: { code: -32001, message: pesan }, id: null }, 403);

export async function tangani(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

  if (url.pathname.endsWith("/.well-known/oauth-protected-resource")) {
    if (req.method !== "GET" && req.method !== "HEAD") return json({ error: "method_not_allowed" }, 405);
    return json(metadata(), 200, { "Cache-Control": "public, max-age=3600" });
  }

  const auth = req.headers.get("authorization") || "";
  const token = /^Bearer\s+(.+)$/i.exec(auth)?.[1]?.trim();
  if (!token) return minta401("Masuk dulu untuk memakai Infarm Task Manager.");

  // Server ini tanpa sesi (stateless): GET (aliran SSE) dan DELETE (akhiri sesi) tidak dipakai.
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, { Allow: "POST, OPTIONS" });

  const db = createClient(supabaseUrl(), kunciPublik(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  // Token diperiksa oleh Supabase Auth (tanda tangan, kedaluwarsa, sesi masih ada).
  const user = await db.auth.getUser(token);
  if (user.error || !user.data?.user?.email) return minta401("Token tidak berlaku atau sudah kedaluwarsa. Masuk lagi.", true);

  const anggota = await db.rpc("my_membership");
  const saya = (Array.isArray(anggota.data) ? anggota.data[0] : anggota.data) as Anggota | null;
  if (anggota.error) return json({ jsonrpc: "2.0", error: { code: -32603, message: `Gagal memeriksa keanggotaan: ${anggota.error.message}` }, id: null }, 500);
  if (!saya?.email) {
    return tolak(`Akun ${user.data.user.email} belum terdaftar sebagai anggota aktif Infarm Task Manager. Minta Admin menambahkannya di halaman Anggota.`);
  }

  const server = new McpServer({
    name: "infarm-task-manager", title: "Infarm Task Manager", version: VERSI, websiteUrl: urlAplikasi(),
    icons: [{ src: IKON, mimeType: "image/png", sizes: ["128x128"] }],
  }, { instructions: `${INSTRUKSI}\n\n${INSTRUKSI_TULIS}` });
  const konteks = { data: new Data(db, saya), urlAplikasi: urlAplikasi() };
  daftarkanAlat(server, konteks);
  daftarkanAlatTulis(server, konteks);
  daftarkanAlatKartu(server, konteks);
  daftarkanAlatDesain(server, konteks);
  daftarkanAlatInfo(server, konteks);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  const res = await transport.handleRequest(req);
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}
