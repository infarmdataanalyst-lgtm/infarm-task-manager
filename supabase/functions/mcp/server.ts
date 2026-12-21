// Isi Edge Function "mcp" (pintu masuknya index.ts): server MCP (Model Context Protocol) Infarm Task Manager, tahap 1 (hanya membaca).
// Pegawai menyambungkannya sebagai konektor kustom di Claude, lalu bisa bertanya "tugas saya minggu ini apa?" dan sejenisnya.
//
// Alur login (OAuth 2.1, oleh Supabase Auth sebagai server otorisasi; panduan: docs/PANDUAN-MCP.md):
// 1. Claude memanggil function ini tanpa token → 401 + header WWW-Authenticate yang menunjuk ke metadata di
//    <url function>/.well-known/oauth-protected-resource (RFC 9728).
// 2. Metadata itu menyebut server otorisasi https://<proyek>.supabase.co/auth/v1. Claude mendaftar sendiri (dynamic client
//    registration) lalu membuka halaman persetujuan aplikasi (/oauth/izin), tempat pegawai masuk dengan Google dan menyetujui.
// 3. Claude menerima access token Supabase milik pegawai dan mengirimnya di setiap panggilan (Authorization: Bearer).
// 4. Function ini memeriksa token ke Supabase Auth, memastikan email-nya anggota aktif (my_membership), lalu membaca data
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

const VERSI = "1.0.0";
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

  const server = new McpServer({ name: "infarm-task-manager", title: "Infarm Task Manager", version: VERSI }, { instructions: INSTRUKSI });
  daftarkanAlat(server, { data: new Data(db, saya), urlAplikasi: urlAplikasi() });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  const res = await transport.handleRequest(req);
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}
