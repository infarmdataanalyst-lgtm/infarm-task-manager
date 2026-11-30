// /tim/katalog (+ /:id) — Katalog produk: produk induk, 13 bagian product knowledge, dan SKU (tahap MD-3).
// Acuan tampilan: mockup https://claude.ai/artifact/Mu6ctnNHMvfRC7zGxKNo8G (artboard "Prodev: Katalog produk").
// Prodev dan admin mengubah; BOD hanya melihat (ditegakkan database).

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, History, LayoutList, Pencil, Plus, Search, Table2, Trash2 } from "lucide-react";
import { Modal, Pager, useAction } from "../../components/ui";
import { canEditProdev } from "../../lib/roles";
import { fmtDateTime } from "../../lib/dates";
import { useCatalog } from "../../data/useCatalog";
import { archiveProduct, createProduct, productHistory, saveSection, updateProduct } from "../../data/catalogStore";
import {
  byName, completenessPct, copyText, describeHistory, filledCount, isComplete, listLines, matchesProduct,
  parseSkuLines, PRODUCT_STATUS, SECTION_COUNT, SECTIONS, SKU_STATUS, suggestParentCode,
} from "../../data/catalogModel";
import { CATEGORY_SUGGESTIONS } from "../../data/prodevModel";
import SkuDialog from "./SkuDialog";

const PAGE_SIZE = 10;

const StatusBadge = ({ status }) => <span className={`cond-badge ${PRODUCT_STATUS[status]?.cls || ""}`}>{PRODUCT_STATUS[status]?.label || status}</span>;

function ProductDialog({ product, run, busy, onClose, onSaved }) {
  const editing = !!product;
  const [f, setF] = useState(() => ({ name: product?.name || "", parentCode: product?.parentCode || "", category: product?.category || "", status: product?.status || "aktif", skuText: "" }));
  const [parentTouched, setParentTouched] = useState(!!product);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const parsed = useMemo(() => parseSkuLines(f.skuText), [f.skuText]);
  // SKU induk diusulkan dari SKU pertama yang ditempel (Kategori-SKU), selama belum diketik sendiri.
  const suggested = parsed.skus.length ? suggestParentCode(parsed.skus.map((k) => k.code)) : "";
  const parentCode = parentTouched ? f.parentCode : suggested || f.parentCode;
  const submit = async (e) => {
    e.preventDefault();
    if (!editing && parsed.errors.length) return;
    const saved = await run(
      () => (editing ? updateProduct(product, { ...f, parentCode }) : createProduct({ ...f, parentCode, skus: parsed.skus })),
      editing ? "Produk diperbarui." : `Produk ditambahkan${parsed.skus.length ? ` dengan ${parsed.skus.length} SKU` : ""}.`
    );
    if (saved !== undefined) onSaved(editing ? product : saved);
  };
  return (
    <Modal labelledBy="cp-title" onClose={() => !confirmDelete && onClose()}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="cp-title" className="h-section">{editing ? "Ubah produk" : "Tambah produk & SKU"}</h2>
        <div className="field">
          <label className="label" htmlFor="cp-name">Nama produk</label>
          <input id="cp-name" className="input" required value={f.name} onChange={set("name")} placeholder="Contoh: Polybag Hitam Tebal 0,6 mm Kuat Tidak Mudah Sobek" />
        </div>
        <div className="field">
          <label className="label" htmlFor="cp-parent">SKU induk</label>
          <input id="cp-parent" className="input mono" value={parentCode} spellCheck={false} placeholder="Contoh: BAG-POLYH"
            onChange={(e) => { setParentTouched(true); setF({ ...f, parentCode: e.target.value.toUpperCase() }); }} />
          <span className="hint">Kategori-SKU dari kode Kategori-SKU-Varian, mis. NT-GUANO untuk NT-GUANO-500.{!editing && " Terisi otomatis dari SKU pertama."}</span>
        </div>
        <div className="pf-grid">
          <div className="field">
            <label className="label" htmlFor="cp-cat">Kategori</label>
            <input id="cp-cat" className="input" list="cp-cat-list" value={f.category} onChange={set("category")} placeholder="Garden Tools" />
            <datalist id="cp-cat-list">{CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="field">
            <label className="label" htmlFor="cp-status">Status</label>
            <select id="cp-status" className="select" value={f.status} onChange={set("status")}>
              {Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
        </div>
        {!editing && (
          <div className="field">
            <label className="label" htmlFor="cp-skus">SKU (opsional, satu per baris)</label>
            <textarea id="cp-skus" className="textarea mono" rows={5} value={f.skuText} onChange={set("skuText")}
              placeholder={"BAG-POLYH-1515, Polybag 15x15 isi 30 pcs, 1515\nBAG-POLYH-2020, Polybag 20x20 isi 30 pcs, 2020"} />
            <span className="hint">Format: kode, nama SKU, varian/isi. Bisa juga menempel tiga kolom dari spreadsheet. Kemasan dan barcode diisi nanti per SKU.</span>
            {parsed.errors.length > 0 && <ul className="field-errors" role="alert">{parsed.errors.map((er) => <li key={er}>{er}</li>)}</ul>}
            {parsed.skus.length > 0 && !parsed.errors.length && <span className="hint">{parsed.skus.length} SKU siap ditambahkan.</span>}
          </div>
        )}
        <div className="modal-actions" style={{ justifyContent: "space-between" }}>
          {editing ? (
            <button type="button" className="btn btn-text" style={{ color: "var(--rose-700)" }} onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} aria-hidden="true" /> Hapus produk
            </button>
          ) : <span />}
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary" disabled={busy || (!editing && parsed.errors.length > 0)}>{editing ? "Simpan" : "Tambah produk"}</button>
          </span>
        </div>
      </form>
      {confirmDelete && (
        <Modal labelledBy="cp-del" onClose={() => setConfirmDelete(false)}>
          <h2 id="cp-del" className="h-section">Hapus "{product.name}"?</h2>
          <p>Produk dan {product.skus.length} SKU-nya hilang dari katalog. Datanya tetap tersimpan di database, dan kode SKU-nya tetap terpakai.</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-neutral" onClick={() => setConfirmDelete(false)}>Batal</button>
            <button type="button" className="btn btn-danger" disabled={busy}
              onClick={async () => { if ((await run(() => archiveProduct(product), "Produk dihapus.")) !== undefined) onSaved(null); }}>
              <Trash2 size={16} aria-hidden="true" /> Ya, hapus
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

// Teks panjang ditampilkan sebagai cuplikan (beberapa baris) dengan tombol Selengkapnya.
const isLong = (section, text) => (section.list ? listLines(text).length > 4 : text.length > 280 || text.split("\n").length > 4);

function SectionCard({ product, section, no, canEdit, run, busy, showToast, startEditing = false, onDone }) {
  const text = product.knowledge[section.key] || "";
  const [editing, setEditingRaw] = useState(startEditing);
  const [expanded, setExpanded] = useState(false);
  const setEditing = (v) => {
    setEditingRaw(v);
    if (!v && onDone) onDone();
  };
  const [draft, setDraft] = useState(text);
  useEffect(() => { if (!editing) setDraft(text); }, [text, editing]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyText(section, text));
      showToast(`"${section.title}" disalin.`);
    } catch {
      showToast("Gagal menyalin. Blok teksnya lalu salin manual.", "error");
    }
  };
  const save = async (e) => {
    e.preventDefault();
    const ok = await run(() => saveSection(product, section.key, draft), draft.trim() ? "Tersimpan." : "Bagian dikosongkan.");
    if (ok !== undefined) setEditing(false);
  };
  const id = `sec-${section.key}`;
  return (
    <article className={`cat-section ${text ? "" : "empty"}`} aria-labelledby={id}>
      <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
        <span className="mono small muted">{String(no).padStart(2, "0")}</span>
        <h3 id={id} className="cat-section-title grow">{section.title}</h3>
        {!editing && text && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={copy} aria-label={`Salin ${section.title}`}><Copy size={14} aria-hidden="true" /> Salin</button>
        )}
        {!editing && canEdit && (
          <button type="button" className={`btn btn-sm ${text ? "btn-secondary" : "btn-primary"}`} onClick={() => setEditing(true)}
            aria-label={`${text ? "Ubah" : "Isi"} ${section.title}`}>
            {text ? <><Pencil size={14} aria-hidden="true" /> Ubah</> : "Isi sekarang"}
          </button>
        )}
      </div>
      {editing ? (
        <form className="stack" onSubmit={save}>
          <label className="sr-only" htmlFor={`${id}-input`}>{section.title}</label>
          <textarea id={`${id}-input`} className="textarea" rows={section.list ? 6 : 4} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
          {(section.list || section.hint) && <span className="hint">{section.list ? "Satu poin per baris; nomor ditambahkan otomatis. " : ""}{section.hint || ""}</span>}
          <div className="row" style={{ gap: 8, justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-neutral btn-sm" onClick={() => setEditing(false)}>Batal</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Simpan</button>
          </div>
        </form>
      ) : text ? (
        <>
          <div className={isLong(section, text) && !expanded ? "cat-clamp" : ""}>
            {section.list ? (
              <ol className="cat-list">{listLines(text).map((l, i) => <li key={i}>{l}</li>)}</ol>
            ) : (
              <p className="cat-text">{text}</p>
            )}
          </div>
          {isLong(section, text) && (
            <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start", paddingLeft: 0 }} onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
              {expanded ? "Ringkas" : "Selengkapnya"}
            </button>
          )}
        </>
      ) : (
        <p className="muted small">Belum diisi</p>
      )}
    </article>
  );
}

function HistoryBox({ product }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { setItems(null); setOpen(false); }, [product.id]);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    productHistory(product.id).then((h) => alive && setItems(h)).catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [open, product.id, product.updatedAt, product.skus.length]);
  return (
    <details className="card card-pad-lg" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="h-section" style={{ cursor: "pointer" }}><History size={16} aria-hidden="true" /> Riwayat perubahan</summary>
      {err && <p className="muted">{err}</p>}
      {open && !items && !err && <p className="muted">Memuat…</p>}
      {items && items.length === 0 && <p className="muted">Belum ada riwayat.</p>}
      {items && (
        <ol className="timeline">
          {items.map((h) => (
            <li key={h.id}>
              <div className="grow">
                <p className="small muted"><strong style={{ color: "var(--text)" }}>{h.actorName || "sistem"}</strong> · {fmtDateTime(h.createdAt)}</p>
                {describeHistory(h).map((t, i) => <p key={i} style={{ whiteSpace: "pre-line" }}>{t}</p>)}
              </div>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

function Detail({ product, canEdit, run, busy, showToast, onEdit, onBack }) {
  const [skuDialog, setSkuDialog] = useState(null); // { sku } | { sku: null }
  const [opened, setOpened] = useState([]); // bagian kosong yang sedang diisi
  useEffect(() => setOpened([]), [product.id]);
  const filled = filledCount(product);
  const indexed = SECTIONS.map((s, i) => ({ s, i }));
  const shownSections = indexed.filter(({ s }) => (product.knowledge[s.key] || "").trim() || opened.includes(s.key));
  const emptySections = indexed.filter(({ s }) => !(product.knowledge[s.key] || "").trim() && !opened.includes(s.key));
  return (
    <section className="stack-lg" aria-label="Detail produk" style={{ minWidth: 0 }}>
      <button type="button" className="btn btn-text show-mobile" style={{ alignSelf: "flex-start" }} onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" /> Semua produk
      </button>
      <div className="card card-pad-lg row" style={{ gap: 12, alignItems: "flex-start" }}>
        <div className="grow" style={{ minWidth: 220 }}>
          <p className="small muted">
            {product.category} · {product.origin === "pengembangan" ? "dari pengembangan" : "produk lama"} · {product.skus.length} SKU
            {product.projectId && <> · <Link to={`/tim/pengembangan/${product.projectId}`}>Lihat riwayat pengembangan</Link></>}
          </p>
          <h2 className="h-page" style={{ marginTop: 2 }}>{product.name}</h2>
          {product.parentCode && <p className="small"><span className="muted">SKU induk</span> <span className="mono">{product.parentCode}</span></p>}
        </div>
        <StatusBadge status={product.status} />
        <span className={`cond-badge ${filled === SECTION_COUNT ? "cond-berjalan" : "cond-tertahan"}`}>{filled} dari {SECTION_COUNT} bagian terisi</span>
        {canEdit && <button type="button" className="btn btn-secondary" onClick={onEdit}><Pencil size={15} aria-hidden="true" /> Ubah</button>}
      </div>

      <section className="card card-pad-lg stack" aria-labelledby="sku-h">
        <div className="row-between">
          <h3 id="sku-h" className="h-section">SKU ({product.skus.length})</h3>
          {canEdit && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSkuDialog({ sku: null })}><Plus size={15} aria-hidden="true" /> Tambah SKU</button>}
        </div>
        {product.skus.length === 0 ? (
          <p className="muted">Belum ada SKU.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table" style={{ minWidth: 480 }}>
              <thead>
                <tr><th scope="col">Kode SKU</th><th scope="col">Varian / isi</th><th scope="col">Kemasan</th><th scope="col">Barcode</th><th scope="col">Status</th>{canEdit && <th scope="col"><span className="sr-only">Aksi</span></th>}</tr>
              </thead>
              <tbody>
                {product.skus.map((s) => (
                  <tr key={s.id}>
                    <td className="mono" title={s.name || undefined}>{s.code}</td>
                    <td>{s.size || "-"}</td>
                    <td>{s.packaging || "-"}</td>
                    <td className="mono">{s.barcode || "-"}</td>
                    <td>{SKU_STATUS[s.status] || s.status}</td>
                    {canEdit && (
                      <td><button type="button" className="btn btn-text btn-sm" onClick={() => setSkuDialog({ sku: s })} aria-label={`Ubah SKU ${s.code}`}><Pencil size={14} aria-hidden="true" /> Ubah</button></td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="stack" aria-label="Product knowledge">
        {shownSections.length > 0 && (
          <div className="cat-sections">
            {shownSections.map(({ s, i }) => (
              <SectionCard key={`${product.id}-${s.key}`} product={product} section={s} no={i + 1} canEdit={canEdit} run={run} busy={busy} showToast={showToast}
                startEditing={opened.includes(s.key)} onDone={() => setOpened((o) => o.filter((k) => k !== s.key))} />
            ))}
          </div>
        )}
        {emptySections.length > 0 && (
          <div className="card card-pad cat-empty">
            <span className="small muted">Belum diisi ({emptySections.length}){canEdit ? ", klik untuk mengisi" : ""}:</span>
            <div className="cat-empty-list">
              {emptySections.map(({ s, i }) =>
                canEdit ? (
                  <button key={s.key} type="button" className="cat-empty-chip" onClick={() => setOpened((o) => [...o, s.key])}>
                    <Plus size={13} aria-hidden="true" /> <span className="mono">{String(i + 1).padStart(2, "0")}</span> {s.title}
                  </button>
                ) : (
                  <span key={s.key} className="cat-empty-chip static"><span className="mono">{String(i + 1).padStart(2, "0")}</span> {s.title}</span>
                )
              )}
            </div>
          </div>
        )}
      </section>

      <HistoryBox product={product} />

      {skuDialog && <SkuDialog owner={{ productId: product.id }} sku={skuDialog.sku} run={run} busy={busy} onClose={() => setSkuDialog(null)} />}
    </section>
  );
}

const TABLE_PAGE = 50;

// Tampilan tabel: semua produk sekaligus untuk memeriksa hasil impor / kelengkapan tanpa membuka satu per satu.
function CatalogTable({ list, onOpen }) {
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [list]);
  const pages = Math.max(1, Math.ceil(list.length / TABLE_PAGE));
  const rows = list.slice(page * TABLE_PAGE, (page + 1) * TABLE_PAGE);
  return (
    <section className="card card-pad stack" aria-label="Tabel katalog">
      <div className="table-scroll cat-table-wrap">
        <table className="data-table cat-table">
          <thead>
            <tr>
              <th scope="col">Produk induk</th>
              <th scope="col">SKU induk</th>
              <th scope="col">Kategori</th>
              <th scope="col">SKU · varian</th>
              <th scope="col">Terisi</th>
              {SECTIONS.map((sec, i) => (
                <th key={sec.key} scope="col" className="cat-col" title={sec.title}><span className="mono">{String(i + 1).padStart(2, "0")}</span><span className="sr-only"> {sec.title}</span></th>
              ))}
              <th scope="col">Deskripsi (cuplikan)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="cat-name-cell"><button type="button" className="link-btn" onClick={() => onOpen(p)}>{p.name}</button></td>
                <td className="mono nowrap">{p.parentCode || <span className="muted">-</span>}</td>
                <td className="nowrap">{p.category}</td>
                <td className="cat-sku-cell">
                  {p.skus.length === 0 ? <span className="muted">-</span> : p.skus.map((k) => (
                    <div key={k.id}><span className="mono">{k.code}</span>{k.size ? <span className="muted"> · {k.size}</span> : null}</div>
                  ))}
                </td>
                <td className={`mono nowrap cat-pct ${isComplete(p) ? "full" : filledCount(p) === 0 ? "zero" : ""}`}>{filledCount(p)}/{SECTION_COUNT}</td>
                {SECTIONS.map((sec) => {
                  const on = !!(p.knowledge[sec.key] || "").trim();
                  return (
                    <td key={sec.key} className={`cat-col ${on ? "on" : ""}`} title={`${sec.title}: ${on ? "terisi" : "belum diisi"}`}>
                      {on ? <Check size={14} aria-label="terisi" /> : <span aria-label="belum diisi">·</span>}
                    </td>
                  );
                })}
                <td className="cat-desc-cell">{p.knowledge.deskripsi ? <span className="cat-desc-text">{p.knowledge.deskripsi.replace(/\s+/g, " ").slice(0, 240)}</span> : <span className="muted">-</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {list.length > TABLE_PAGE && <Pager label="tabel katalog" unit="produk" pageSize={TABLE_PAGE} page={page} pages={pages} total={list.length} onPage={setPage} />}
    </section>
  );
}

export default function CatalogPage() {
  const { member, showToast } = useOutletContext();
  const { products, loading, error, retry } = useCatalog();
  const { id } = useParams();
  const navigate = useNavigate();
  const [run, busy] = useAction(showToast);
  const canEdit = canEditProdev(member);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [incomplete, setIncomplete] = useState(false);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(null); // { product } | { product: null }
  const [params, setParams] = useSearchParams();
  const tableView = params.get("tampilan") === "tabel" && !id;
  const setView = (table) => setParams(table ? { tampilan: "tabel" } : {}, { replace: true });

  const categories = useMemo(() => [...new Set(products.map((p) => p.category))].sort((a, b) => a.localeCompare(b, "id")), [products]);
  const list = useMemo(
    () => products.filter((p) => matchesProduct(p, q) && (!cat || p.category === cat) && (!incomplete || !isComplete(p))).sort(byName),
    [products, q, cat, incomplete]
  );
  useEffect(() => setPage(0), [q, cat, incomplete]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const selected = products.find((p) => p.id === id) || (!id ? shown[0] : null);
  const complete = products.filter(isComplete).length;
  const skuCount = products.reduce((n, p) => n + p.skus.length, 0);

  return (
    <>
      {error && (
        <div className="load-error" role="alert">
          <span><strong>Katalog gagal dimuat.</strong> {error}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={retry}>Coba lagi</button>
        </div>
      )}
      <div className="row-between cat-toolbar">
        <div className="segmented" role="group" aria-label="Tampilan katalog">
          <button type="button" aria-pressed={!tableView} onClick={() => { setView(false); }}><LayoutList size={15} aria-hidden="true" /> Per produk</button>
          <button type="button" aria-pressed={tableView} onClick={() => { if (id) navigate("/tim/katalog?tampilan=tabel"); else setView(true); }}><Table2 size={15} aria-hidden="true" /> Tabel</button>
        </div>
        <p className="cat-summary small"><strong>Kelengkapan katalog:</strong> {complete} dari {products.length} produk induk lengkap · {skuCount} SKU terdaftar</p>
      </div>
      <div className={`pd-layout ${id ? "has-detail" : ""} ${tableView ? "table-view" : ""}`}>
        <section className="pd-list stack" aria-label="Daftar katalog">
          <label className="pd-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Cari katalog</span>
            <input type="search" placeholder="Cari nama, SKU, kode, sasaran" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="row" style={{ gap: 8 }}>
            <label className="sr-only" htmlFor="cat-filter">Kategori</label>
            <select id="cat-filter" className="select" style={{ width: "auto" }} value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Semua kategori</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {canEdit && (
              <label className="row small" style={{ gap: 6, flexWrap: "nowrap" }}>
                <input type="checkbox" className="checkbox" checked={incomplete} onChange={(e) => setIncomplete(e.target.checked)} /> Belum lengkap saja
              </label>
            )}
          </div>
          {canEdit && (
            <button type="button" className="btn btn-primary" onClick={() => setForm({ product: null })}>
              <Plus size={16} aria-hidden="true" /> Tambah produk &amp; SKU
            </button>
          )}
          {tableView && !loading && <p className="small muted">{list.length} produk sesuai filter.</p>}
          {loading && <p className="muted">Memuat…</p>}
          {!loading && list.length === 0 && (
            <p className="empty-box">{products.length ? "Tidak ada produk yang cocok." : canEdit ? "Katalog masih kosong. Klik Tambah produk & SKU, atau terbitkan produk dari Pengembangan." : "Katalog masih kosong."}</p>
          )}
          {shown.length > 0 && !tableView && (
            <ul className="cat-items">
              {shown.map((p) => {
                const pct = completenessPct(p);
                return (
                  <li key={p.id}>
                    <button type="button" className={selected?.id === p.id ? "selected" : ""} aria-current={selected?.id === p.id ? "true" : undefined} onClick={() => navigate(`/tim/katalog/${p.id}`)}>
                      <span className="grow" style={{ minWidth: 0 }}>
                        <strong className="pd-name">{p.name}</strong>
                        <span className="small muted" style={{ display: "block" }}>{p.parentCode && p.parentCode !== p.name ? <><span className="mono">{p.parentCode}</span> · </> : null}{p.category} · {p.skus.length} SKU{p.origin === "pengembangan" ? " · dari pengembangan" : ""}{p.status !== "aktif" ? ` · ${PRODUCT_STATUS[p.status]?.label}` : ""}</span>
                      </span>
                      <span className={`mono small cat-pct ${pct === 100 ? "full" : pct === 0 ? "zero" : ""}`} title={`${filledCount(p)} dari ${SECTION_COUNT} bagian terisi`}>{pct}%</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {list.length > PAGE_SIZE && !tableView && <Pager label="katalog" unit="produk" pageSize={PAGE_SIZE} page={page} pages={pages} total={list.length} onPage={setPage} />}
        </section>

        <div className="pd-detail">
          {tableView ? (
            list.length > 0 && <CatalogTable list={list} onOpen={(p) => navigate(`/tim/katalog/${p.id}`)} />
          ) : selected ? (
            <Detail product={selected} canEdit={canEdit} run={run} busy={busy} showToast={showToast}
              onEdit={() => setForm({ product: selected })} onBack={() => navigate("/tim/katalog")} />
          ) : (
            !loading && id && <p className="empty-box">Produk tidak ditemukan atau sudah dihapus. <Link to="/tim/katalog">Kembali ke katalog</Link></p>
          )}
        </div>
      </div>

      {form && (
        <ProductDialog product={form.product} run={run} busy={busy} onClose={() => setForm(null)}
          onSaved={(p) => {
            setForm(null);
            navigate(p?.id ? `/tim/katalog/${p.id}` : "/tim/katalog");
          }} />
      )}
    </>
  );
}
