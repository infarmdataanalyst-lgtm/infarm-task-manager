// Supabase Edge Function "terima-infarm360": menerima jumlah penilaian 360 dari website Infarm 360 (28 Des 2026).
// Tampil di Tugas saya › "Dari Infarm 360". Cara memasang: docs/PANDUAN-INFARM-360.md.
//
// Kiriman (POST, setiap ada perubahan di Infarm 360 dan tiap jam sebagai cadangan) = keadaan lengkap saat itu, bukan perubahan:
//   { "sent_at": "2026-12-28T03:00:00Z", "period": "Q4 2026", "deadline": "2027-01-10" | null,
//     "url": "https://…/penilaian", "items": [{ "email": "…", "total": 5, "sent": 1, "done": false }] }
// sent = jumlah yang sudah terkirim (boleh tidak ada: pengirim versi lama).
// items kosong = periode penilaian ditutup, semua baris dihapus (period dan url boleh kosong).
//
// Penjaga pintu: "Verify JWT" dimatikan (pengirimnya server lain, bukan akun Supabase), jadi function sendiri yang memeriksa
// Authorization: Bearer <INFARM360_TOKEN>. Tanpa secret itu, atau bila lebih pendek dari 32 karakter, SEMUA kiriman ditolak.
// Hanya kolom di atas yang diterima: kiriman yang membawa kolom lain (mis. nama yang dinilai) ditolak utuh.
// Email tidak pernah ditulis ke Logs.

const MAX_BYTES = 500_000;
const MAX_ITEMS = 2000;
const MAX_AGE_MS = 15 * 60_000;

type Item = { email: string; total: number; sent: number | null; done: boolean };
type Kiriman = { sent_at: string; period: string | null; deadline: string | null; url: string | null; items: Item[] };

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Dibandingkan lewat hash supaya lamanya pemeriksaan tidak membocorkan isi kode.
async function sameSecret(a: string, b: string): Promise<boolean> {
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([hash(a), hash(b)]);
  return x.reduce((diff, v, i) => diff | (v ^ y[i]), 0) === 0;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const onlyKeys = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).every((k) => keys.includes(k));

function isDay(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function isHttps(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 300 || /\s/.test(v)) return false;
  try {
    return new URL(v).protocol === "https:" && v.startsWith("https://");
  } catch {
    return false;
  }
}

// Kiriman yang sah, atau alasan penolakan (tanpa isi kiriman).
function check(body: unknown, now: number): Kiriman | string {
  if (!isObject(body) || !onlyKeys(body, ["sent_at", "period", "deadline", "url", "items"])) return "bentuk kiriman";
  const { sent_at, period = null, deadline = null, url = null, items } = body;
  const sent = typeof sent_at === "string" ? Date.parse(sent_at) : NaN;
  if (Number.isNaN(sent) || Math.abs(now - sent) > MAX_AGE_MS) return "sent_at";
  if (!Array.isArray(items) || items.length > MAX_ITEMS) return "items";
  if (deadline !== null && !isDay(deadline)) return "deadline";
  if (items.length || period !== null) {
    if (typeof period !== "string" || !period.trim() || period.length > 60) return "period";
  }
  if (items.length || url !== null) {
    if (!isHttps(url)) return "url";
  }
  const seen = new Set<string>();
  const clean: Item[] = [];
  for (const it of items) {
    if (!isObject(it) || !onlyKeys(it, ["email", "total", "sent", "done"])) return "bentuk item";
    if (typeof it.email !== "string" || it.email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(it.email.trim())) return "email";
    if (!Number.isInteger(it.total) || (it.total as number) < 1 || (it.total as number) > 500) return "total";
    if (typeof it.done !== "boolean") return "done";
    const sentN = it.sent ?? null;
    if (sentN !== null && (!Number.isInteger(sentN) || (sentN as number) < 0 || (sentN as number) > (it.total as number))) return "sent";
    const email = it.email.trim().toLowerCase();
    if (seen.has(email)) return "email ganda";
    seen.add(email);
    clean.push({ email, total: it.total as number, sent: sentN as number | null, done: it.done });
  }
  return { sent_at: new Date(sent).toISOString(), period: period as string | null, deadline: deadline as string | null, url: url as string | null, items: clean };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "gunakan POST" });
  const token = (Deno.env.get("INFARM360_TOKEN") || "").trim();
  const given = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (token.length < 32 || !given || !(await sameSecret(given, token))) return json(401, { error: "tidak diizinkan" });

  if (Number(req.headers.get("content-length") || 0) > MAX_BYTES) return json(413, { error: "kiriman terlalu besar" });
  const text = await req.text();
  if (text.length > MAX_BYTES) return json(413, { error: "kiriman terlalu besar" });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "bukan JSON" });
  }
  const data = check(body, Date.now());
  if (typeof data === "string") return json(400, { error: `kiriman ditolak: ${data}` });

  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  try {
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/terima_infarm360`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p: data }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const code = await res.json().then((e) => e?.code, () => null);
      console.error("terima-infarm360 gagal menyimpan", res.status, code);
      return json(502, { error: "gagal menyimpan" });
    }
    const out = await res.json();
    console.log("terima-infarm360", JSON.stringify({ diterima: data.items.length, ...out }));
    if (out.usang) return json(409, { error: "kiriman lebih lama dari data tersimpan" });
    return json(200, { ok: true, diterima: data.items.length, tersimpan: out.tersimpan });
  } catch (e) {
    console.error("terima-infarm360 gagal menyimpan", (e as Error).name);
    return json(502, { error: "gagal menyimpan" });
  }
});
