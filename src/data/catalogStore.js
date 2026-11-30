// Penyimpanan Katalog produk (tahap MD-3) + SKU yang masih disiapkan di Pengembangan.
// - Mode Supabase: catalog_products, catalog_skus, catalog_history. Database menegakkan hak akses (RLS),
//   kode SKU unik, dan mencatat riwayat (trigger). Aplikasi hanya membaca dan mengirim.
// - Mode uji coba: localStorage, meniru aturan tersebut (riwayat SKU di Pengembangan tidak dicatat).
// Komponen membaca lewat useCatalog(), bukan file ini langsung.

import { STORAGE_MODE } from "../config";
import { newId } from "../lib/images";
import { canEditProdev } from "../lib/roles";
import { localMember } from "./auth";
import { normalizeCode, normalizeHistory, normalizeProduct, normalizeSku } from "./catalogModel";
import { reloadProject } from "./prodevStore";
import { db } from "./supabaseClient";

const remote = STORAGE_MODE === "supabase";
const LOCAL_KEY = "infarm_catalog_v1";
const POLL_MS = 60000;

function friendly(error) {
  const msg = `${error?.message || ""} ${error?.details || ""} ${error?.code || ""}`;
  const dup = msg.match(/\(code\)=\(([^)]+)\)/);
  if (msg.includes("catalog_skus_code_key") || (msg.includes("23505") && msg.includes("(code)"))) {
    return new Error(dup ? `Kode SKU ${dup[1]} sudah dipakai di katalog atau Pengembangan.` : "Ada kode SKU yang sudah dipakai di katalog atau Pengembangan.");
  }
  if (msg.includes("catalog_products_parent_code_key")) return new Error("SKU induk itu sudah dipakai produk lain.");
  if (msg.includes("catalog_parent_code")) return new Error("SKU induk tidak boleh berisi spasi.");
  if (msg.includes("belum_selesai")) return new Error("Ubah kondisi produk ke Selesai dulu (lewat Tambah update) sebelum diterbitkan.");
  if (msg.includes("sudah_terbit")) return new Error("Produk ini sudah terbit di katalog.");
  if (msg.includes("sku_kosong")) return new Error("Tambahkan minimal satu SKU dulu.");
  if (msg.includes("produk_terhapus")) return new Error("Produk ini sudah dihapus dari katalog.");
  if (msg.includes("proyek_terhapus") || msg.includes("proyek_tidak_ada")) return new Error("Produk pengembangan ini sudah dihapus.");
  if (msg.includes("catalog_sku_status") || msg.includes("catalog_status")) return new Error("Status tidak dikenal.");
  if (msg.includes("42P01") || msg.includes("42883") || msg.includes("PGRST200") || msg.includes("PGRST202") || msg.includes("PGRST205") || /does not exist|Could not find/.test(msg)) {
    return new Error("Struktur database belum diperbarui. Admin perlu menjalankan ulang supabase/schema.sql di Supabase (SQL Editor → Run).");
  }
  if (msg.includes("PGRST116") || msg.includes("row-level security") || msg.includes("permission denied") || msg.includes("42501") || msg.includes("tidak_diizinkan")) {
    return new Error("Aksi ini tidak diizinkan untuk akunmu.");
  }
  if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) return new Error("Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.");
  return new Error(error?.message || "Terjadi kesalahan di server. Coba lagi.");
}

const must = ({ data, error }) => {
  if (error) throw friendly(error);
  return data;
};

// ─── Cache & langganan ──────────────────────────────────────────
// cache = { products: [produk katalog aktif, dengan skus], drafts: [SKU yang masih di Pengembangan] }

let cache = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(cache));

// ─── Mode uji coba (localStorage) ───────────────────────────────

const readLocal = () => {
  try {
    const d = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
    return { products: Array.isArray(d.products) ? d.products : [], drafts: Array.isArray(d.drafts) ? d.drafts : [], history: Array.isArray(d.history) ? d.history : [] };
  } catch {
    return { products: [], drafts: [], history: [] };
  }
};
const toCache = (d) => ({
  products: d.products.filter((p) => !p.deletedAt).map(normalizeProduct),
  drafts: d.drafts.map(normalizeSku),
});
const writeLocal = (d) => {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(d));
  cache = toCache(d);
  notify();
};
const localActor = () => {
  const m = localMember();
  if (!canEditProdev(m)) throw new Error("Aksi ini tidak diizinkan untuk akunmu.");
  return m;
};
const logLocal = (d, m, productId, action, changes = []) => {
  d.history.unshift({ id: Date.now() + Math.random(), productId, createdAt: new Date().toISOString(), actorEmail: m.email, actorName: m.name, action, changes });
};
const assertFreeLocal = (d, codes, exceptId) => {
  const taken = new Set([...d.drafts, ...d.products.flatMap((p) => p.skus || [])].filter((s) => s.id !== exceptId).map((s) => s.code));
  const dup = codes.find((c) => taken.has(c));
  if (dup) throw new Error(`Kode SKU ${dup} sudah dipakai di katalog atau Pengembangan.`);
};
const skuLabel = (s) => [s.code, s.name, s.size].filter(Boolean).join(" · ");

// ─── Baca ───────────────────────────────────────────────────────

async function fetchAll() {
  if (!remote) {
    cache = toCache(readLocal());
    return cache;
  }
  const [products, drafts] = await Promise.all([
    db().from("catalog_products").select("*, skus:catalog_skus(*)").is("deleted_at", null).order("name").limit(5000).then(must),
    db().from("catalog_skus").select("*").is("product_id", null).limit(2000).then(must),
  ]);
  cache = { products: products.map(normalizeProduct), drafts: drafts.map(normalizeSku) };
  return cache;
}

export async function loadCatalog() {
  return cache || fetchAll();
}

let channel = null;
let timer = null;
const refetch = () => {
  clearTimeout(timer);
  timer = setTimeout(() => fetchAll().then(notify).catch(() => {}), 300);
};
function ensureRealtime() {
  if (!remote || channel) return;
  channel = db()
    .channel("catalog-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "catalog_products" }, refetch)
    .on("postgres_changes", { event: "*", schema: "public", table: "catalog_skus" }, refetch)
    .subscribe();
  setInterval(() => {
    if (listeners.size && document.visibilityState === "visible") fetchAll().then(notify).catch(() => {});
  }, POLL_MS);
}
if (remote) {
  db().auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
      cache = null;
      if (listeners.size) fetchAll().then(notify).catch(() => {});
    }
  });
}

export function subscribe(fn) {
  listeners.add(fn);
  ensureRealtime();
  return () => listeners.delete(fn);
}

const refresh = async () => notify(await fetchAll());

// Riwayat satu produk (terbaru dulu). Dibaca saat dibuka, tidak disimpan di cache.
export async function productHistory(productId) {
  if (!remote) return readLocal().history.filter((h) => h.productId === productId).map(normalizeHistory);
  const rows = must(await db().from("catalog_history").select("*").eq("product_id", productId).order("created_at", { ascending: false }).limit(200));
  return rows.map(normalizeHistory);
}

// ─── Produk ─────────────────────────────────────────────────────

const STATUSES = ["aktif", "akan_launching", "tidak_diproduksi"];

function cleanProduct(f) {
  const name = (f.name || "").trim();
  if (!name) throw new Error("Isi nama produk.");
  const parentCode = normalizeCode(f.parentCode) || null;
  if (parentCode && /\s/.test(parentCode)) throw new Error("SKU induk tidak boleh berisi spasi.");
  return { name, parent_code: parentCode, category: (f.category || "").trim() || "Lainnya", status: STATUSES.includes(f.status) ? f.status : "aktif" };
}
const localProduct = (p) => ({ name: p.name, parentCode: p.parent_code, category: p.category, status: p.status });
const assertParentFreeLocal = (d, code, exceptId) => {
  if (code && d.products.some((x) => x.id !== exceptId && x.parentCode === code)) throw new Error(`SKU induk ${code} sudah dipakai produk lain.`);
};

// fields: { name, category, status, skus: [{code, name, size}] }. Produk dan SKU masuk bersamaan atau tidak sama sekali.
export async function createProduct(fields) {
  const p = cleanProduct(fields);
  const skus = (fields.skus || []).map((s) => ({ code: normalizeCode(s.code), name: (s.name || "").trim(), size: (s.size || "").trim(), packaging: "", barcode: "" }));
  if (!remote) {
    const m = localActor();
    const d = readLocal();
    assertFreeLocal(d, skus.map((s) => s.code));
    assertParentFreeLocal(d, p.parent_code);
    const now = new Date().toISOString();
    const id = newId();
    d.products.unshift({ id, ...localProduct(p), origin: "lama", projectId: null, knowledge: {}, createdAt: now, updatedAt: now, skus: skus.map((s) => ({ ...s, id: newId(), productId: id, status: "aktif", createdAt: now })) });
    logLocal(d, m, id, "dibuat");
    skus.forEach((s) => logLocal(d, m, id, "sku_ditambah", [{ field: "sku", before: null, after: skuLabel(s) }]));
    writeLocal(d);
    return normalizeProduct(d.products[0]);
  }
  const id = must(await db().rpc("katalog_tambah_produk", { p_name: p.name, p_parent_code: p.parent_code, p_category: p.category, p_status: p.status, p_skus: skus }));
  await refresh();
  return cache.products.find((x) => x.id === id) || { id };
}

export async function updateProduct(product, fields) {
  const p = cleanProduct(fields);
  if (!remote) {
    const m = localActor();
    const d = readLocal();
    const old = d.products.find((x) => x.id === product.id);
    assertParentFreeLocal(d, p.parent_code, old.id);
    const next = localProduct(p);
    const changes = [["name", "name"], ["parentCode", "parent_code"], ["category", "category"], ["status", "status"]]
      .filter(([k]) => (old[k] ?? null) !== (next[k] ?? null)).map(([k, field]) => ({ field, before: old[k] ?? null, after: next[k] ?? null }));
    Object.assign(old, next, { updatedAt: new Date().toISOString() });
    if (changes.length) logLocal(d, m, old.id, "diubah", changes);
    writeLocal(d);
    return;
  }
  must(await db().from("catalog_products").update(p).eq("id", product.id).select("id").single());
  await refresh();
}

// Satu bagian product knowledge. Teks kosong = dikosongkan.
export async function saveSection(product, key, text) {
  const value = String(text || "").trim();
  if (!remote) {
    const m = localActor();
    const d = readLocal();
    const old = d.products.find((x) => x.id === product.id);
    const before = old.knowledge?.[key] || null;
    old.knowledge = { ...(old.knowledge || {}) };
    if (value) old.knowledge[key] = value;
    else delete old.knowledge[key];
    if (before !== (value || null)) logLocal(d, m, old.id, "diubah", [{ field: `knowledge.${key}`, before, after: value || null }]);
    writeLocal(d);
    return;
  }
  must(await db().rpc("katalog_isi_bagian", { p_product: product.id, p_key: key, p_text: value }));
  await refresh();
}

// Hapus = arsip (tetap di database beserta riwayat dan SKU-nya; kodenya tetap terpakai).
export async function archiveProduct(product) {
  if (!remote) {
    const m = localActor();
    const d = readLocal();
    d.products.find((x) => x.id === product.id).deletedAt = new Date().toISOString();
    logLocal(d, m, product.id, "dihapus");
    writeLocal(d);
    return;
  }
  must(await db().from("catalog_products").update({ deleted_at: new Date().toISOString() }).eq("id", product.id).select("id").single());
  await refresh();
}

// ─── SKU ────────────────────────────────────────────────────────

function cleanSku(f) {
  const code = normalizeCode(f.code);
  if (!code) throw new Error("Isi kode SKU.");
  if (/\s/.test(code)) throw new Error("Kode SKU tidak boleh berisi spasi.");
  return {
    code,
    name: (f.name || "").trim(),
    size: (f.size || "").trim(),
    packaging: (f.packaging || "").trim(),
    barcode: (f.barcode || "").trim(),
    status: f.status === "tidak_aktif" ? "tidak_aktif" : "aktif",
  };
}

// owner: { productId } (katalog) atau { projectId } (masih di Pengembangan).
export async function addSku(owner, fields) {
  const s = cleanSku(fields);
  if (!remote) {
    const m = localActor();
    const d = readLocal();
    assertFreeLocal(d, [s.code]);
    const row = { ...s, id: newId(), productId: owner.productId || null, projectId: owner.projectId || null, createdAt: new Date().toISOString() };
    if (owner.productId) {
      d.products.find((x) => x.id === owner.productId).skus.push(row);
      logLocal(d, m, owner.productId, "sku_ditambah", [{ field: "sku", before: null, after: skuLabel(s) }]);
    } else d.drafts.push(row);
    writeLocal(d);
    return;
  }
  must(await db().from("catalog_skus").insert({ ...s, product_id: owner.productId || null, project_id: owner.projectId || null }).select("id").single());
  await refresh();
  if (owner.projectId) await reloadProject(owner.projectId).catch(() => {});
}

export async function updateSku(sku, fields) {
  const s = cleanSku(fields);
  if (!remote) {
    const m = localActor();
    const d = readLocal();
    assertFreeLocal(d, [s.code], sku.id);
    const list = sku.productId ? d.products.find((x) => x.id === sku.productId).skus : d.drafts;
    const old = list.find((x) => x.id === sku.id);
    const before = skuLabel(old);
    Object.assign(old, s);
    if (sku.productId && before !== skuLabel(old)) logLocal(d, m, sku.productId, "sku_diubah", [{ field: "sku", before, after: skuLabel(old) }]);
    writeLocal(d);
    return;
  }
  must(await db().from("catalog_skus").update(s).eq("id", sku.id).select("id").single());
  await refresh();
  if (!sku.productId && sku.projectId) await reloadProject(sku.projectId).catch(() => {});
}

export async function deleteSku(sku) {
  if (!remote) {
    const m = localActor();
    const d = readLocal();
    if (sku.productId) {
      const p = d.products.find((x) => x.id === sku.productId);
      p.skus = p.skus.filter((x) => x.id !== sku.id);
      logLocal(d, m, sku.productId, "sku_dihapus", [{ field: "sku", before: skuLabel(sku), after: null }]);
    } else d.drafts = d.drafts.filter((x) => x.id !== sku.id);
    writeLocal(d);
    return;
  }
  must(await db().from("catalog_skus").delete().eq("id", sku.id).select("id").single());
  await refresh();
  if (!sku.productId && sku.projectId) await reloadProject(sku.projectId).catch(() => {});
}

// ─── Terbitkan dari Pengembangan ────────────────────────────────

export async function publishProject(project) {
  if (!remote) {
    const m = localActor();
    const d = readLocal();
    if (project.condition !== "selesai") throw new Error("Ubah kondisi produk ke Selesai dulu (lewat Tambah update) sebelum diterbitkan.");
    if (d.products.some((p) => p.projectId === project.id)) throw new Error("Produk ini sudah terbit di katalog.");
    const skus = d.drafts.filter((s) => s.projectId === project.id);
    if (!skus.length) throw new Error("Tambahkan minimal satu SKU dulu.");
    const now = new Date().toISOString();
    const id = newId();
    d.products.unshift({ id, name: project.name, category: project.category, status: "akan_launching", origin: "pengembangan", projectId: project.id, knowledge: {}, createdAt: now, updatedAt: now, skus: skus.map((s) => ({ ...s, productId: id })) });
    d.drafts = d.drafts.filter((s) => s.projectId !== project.id);
    logLocal(d, m, id, "diterbitkan");
    writeLocal(d);
    return id;
  }
  const id = must(await db().rpc("terbitkan_ke_katalog", { p_project: project.id }));
  await refresh();
  await reloadProject(project.id).catch(() => {});
  return id;
}

if (!remote && typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== LOCAL_KEY) return;
    fetchAll().then(notify);
  });
}
