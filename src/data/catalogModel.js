// Model data Katalog produk (tahap MD-3). Tabel: catalog_products + catalog_skus + catalog_history (supabase/schema.sql).
// Produk induk menyimpan product knowledge (13 bagian); SKU di bawahnya. Kode SKU unik di seluruh katalog.

// 13 bagian product knowledge. list: ditulis satu poin per baris, ditampilkan dan disalin bernomor.
// Kunci harus sama dengan daftar di katalog_isi_bagian() (SQL).
export const SECTIONS = [
  { key: "ringkasan", title: "Ringkasan untuk sales", hint: "Singkat, siap disalin ke WhatsApp." },
  { key: "deskripsi", title: "Deskripsi" },
  { key: "manfaat", title: "Manfaat", list: true },
  { key: "keunggulan", title: "Keunggulan", list: true },
  { key: "cara_pakai", title: "Cara pakai", list: true },
  { key: "komposisi", title: "Komposisi / bahan aktif" },
  { key: "sasaran", title: "Sasaran", hint: "Tanaman, hama, atau hewan sasaran. Ikut dipakai pencarian." },
  { key: "peringatan", title: "Peringatan & keamanan", list: true },
  { key: "penyimpanan", title: "Penyimpanan & masa simpan" },
  { key: "izin", title: "Nomor izin / registrasi" },
  { key: "faq", title: "FAQ & jawaban keberatan", list: true, hint: "Satu tanya-jawab per baris, mis. \"Aman untuk sayur? Aman, ...\"" },
  { key: "pelengkap", title: "Produk pelengkap" },
  { key: "materi", title: "Link foto & materi promosi", hint: "Satu link per baris." },
];
export const SECTION_COUNT = SECTIONS.length;

export const PRODUCT_STATUS = {
  aktif: { label: "Aktif", cls: "cat-aktif" },
  akan_launching: { label: "Akan launching", cls: "cat-launching" },
  tidak_diproduksi: { label: "Tidak diproduksi", cls: "cat-off" },
};
export const SKU_STATUS = { aktif: "Aktif", tidak_aktif: "Tidak aktif" };

const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

export function normalizeSku(s) {
  return {
    id: s.id,
    code: (s.code || "").toUpperCase(),
    productId: s.productId ?? s.product_id ?? null,
    projectId: s.projectId ?? s.project_id ?? null,
    name: s.name || "",
    size: s.size || "",
    packaging: s.packaging || "",
    barcode: s.barcode || "",
    status: s.status || "aktif",
    createdAt: s.createdAt ?? s.created_at ?? null,
  };
}

export function normalizeProduct(p) {
  return {
    id: p.id,
    name: p.name || "",
    parentCode: p.parentCode ?? p.parent_code ?? null,
    category: p.category || "Lainnya",
    status: p.status || "aktif",
    origin: p.origin || "lama",
    projectId: p.projectId ?? p.project_id ?? null,
    knowledge: obj(p.knowledge),
    createdAt: p.createdAt ?? p.created_at ?? null,
    updatedAt: p.updatedAt ?? p.updated_at ?? null,
    deletedAt: p.deletedAt ?? p.deleted_at ?? null,
    skus: arr(p.skus).map(normalizeSku).sort((a, b) => a.code.localeCompare(b.code)),
  };
}

export function normalizeHistory(h) {
  return {
    id: h.id,
    productId: h.productId ?? h.product_id,
    createdAt: h.createdAt ?? h.created_at,
    actorEmail: h.actorEmail ?? h.actor_email ?? null,
    actorName: h.actorName ?? h.actor_name ?? "",
    action: h.action,
    changes: arr(h.changes),
  };
}

export const filledCount = (p) => SECTIONS.filter((s) => (p.knowledge[s.key] || "").trim()).length;
export const completenessPct = (p) => Math.round((filledCount(p) / SECTION_COUNT) * 100);
export const isComplete = (p) => filledCount(p) === SECTION_COUNT;

// Poin daftar: satu per baris; nomor/tanda di awal baris dibuang supaya tidak dobel saat disalin.
export const listLines = (text) =>
  String(text || "")
    .split("\n")
    .map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").trim())
    .filter(Boolean);

export function copyText(section, text) {
  if (!section.list) return String(text || "").trim();
  return listLines(text).map((l, i) => `${i + 1}. ${l}`).join("\n");
}

export const normalizeCode = (c) => String(c || "").trim().toUpperCase();

// Baris SKU yang ditempel: "kode, nama SKU, isi" (pisah koma) atau kolom dari spreadsheet (pisah tab).
// Nama boleh berisi koma: kolom pertama = kode, kolom terakhir = isi (bila ada 3 kolom atau lebih).
export function parseSkuLines(text) {
  const skus = [];
  const errors = [];
  const seen = new Set();
  String(text || "").split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const parts = (line.includes("\t") ? line.split("\t") : line.split(",")).map((x) => x.trim());
    const code = normalizeCode(parts[0]);
    const size = parts.length >= 3 ? parts[parts.length - 1] : "";
    const name = parts.slice(1, parts.length >= 3 ? -1 : undefined).join(", ").trim();
    if (!code) errors.push(`Baris ${i + 1}: kode SKU kosong.`);
    else if (/\s/.test(code)) errors.push(`Baris ${i + 1}: kode SKU "${code}" berisi spasi. Pisahkan kode dan nama dengan koma.`);
    else if (seen.has(code)) errors.push(`Baris ${i + 1}: kode ${code} ditulis dua kali.`);
    else {
      seen.add(code);
      skus.push({ code, name, size });
    }
  });
  return { skus, errors };
}

export function matchesProduct(p, q) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [p.name, p.parentCode, p.category, p.knowledge.sasaran, ...p.skus.flatMap((k) => [k.code, k.name])].some((v) => (v || "").toLowerCase().includes(s));
}

export const byName = (a, b) => a.name.localeCompare(b.name, "id", { sensitivity: "base" });

// SKU induk = Kategori-SKU dari kode Kategori-SKU-Varian (mis. NT-GUANO-500 → NT-GUANO). Hanya usulan; Prodev bisa mengubah.
export function suggestParentCode(codes) {
  const parts = (codes[0] || "").split("-");
  return parts.length >= 3 ? parts.slice(0, -1).join("-").replace(/^\d+(?=[A-Z])/, "") : codes[0] || "";
}

// ─── Teks riwayat ───────────────────────────────────────────────

const FIELD_LABEL = { name: "nama", parent_code: "SKU induk", category: "kategori", status: "status", sku: "SKU" };
const sectionTitle = (field) => SECTIONS.find((s) => `knowledge.${s.key}` === field)?.title;
const short = (v) => {
  const t = String(v ?? "").replace(/\s+/g, " ").trim();
  return t.length > 60 ? `${t.slice(0, 57)}…` : t;
};

export function describeHistory(h) {
  switch (h.action) {
    case "dibuat": return ["menambahkan produk ini"];
    case "diterbitkan": return ["menerbitkan produk ini dari Pengembangan"];
    case "dihapus": return ["menghapus produk ini"];
    case "dipulihkan": return ["memulihkan produk ini"];
    case "sku_ditambah": return [`menambah SKU ${h.changes[0]?.after || ""}`];
    case "sku_dihapus": return [`menghapus SKU ${h.changes[0]?.before || ""}`];
    case "sku_diubah": return [`mengubah SKU ${h.changes[0]?.before || ""} → ${h.changes[0]?.after || ""}`];
    default:
      return h.changes.map((c) => {
        const sec = sectionTitle(c.field);
        if (sec) return c.after ? `${c.before ? "mengubah" : "mengisi"} "${sec}": ${short(c.after)}` : `mengosongkan "${sec}"`;
        const show = (v) => (c.field === "status" ? PRODUCT_STATUS[v]?.label || v : v || "-");
        return `mengubah ${FIELD_LABEL[c.field] || c.field}: ${show(c.before)} → ${show(c.after)}`;
      });
  }
}
