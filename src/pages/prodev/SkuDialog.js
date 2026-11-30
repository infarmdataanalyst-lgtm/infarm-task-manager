// Dialog tambah/ubah/hapus satu SKU. Dipakai di Katalog (SKU produk induk) dan Pengembangan (SKU yang disiapkan).

import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { Modal } from "../../components/ui";
import { SKU_STATUS } from "../../data/catalogModel";
import { addSku, deleteSku, updateSku } from "../../data/catalogStore";

// owner: { productId } | { projectId }; sku: SKU yang diubah, atau null untuk SKU baru.
// full: tampilkan kemasan, barcode, status (katalog). Di Pengembangan cukup kode, nama, isi.
export default function SkuDialog({ owner, sku, full = true, run, busy, onClose }) {
  const editing = !!sku;
  const [f, setF] = useState(() => ({
    code: sku?.code || "",
    name: sku?.name || "",
    size: sku?.size || "",
    packaging: sku?.packaging || "",
    barcode: sku?.barcode || "",
    status: sku?.status || "aktif",
  }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const ok = await run(() => (editing ? updateSku(sku, f) : addSku(owner, f)), editing ? "SKU diperbarui." : "SKU ditambahkan.");
    if (ok) onClose();
  };
  return (
    <Modal labelledBy="sku-title" onClose={() => !confirmDelete && onClose()}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="sku-title" className="h-section">{editing ? `Ubah SKU ${sku.code}` : "Tambah SKU"}</h2>
        <div className="pf-grid">
          <div className="field">
            <label className="label" htmlFor="sku-code">Kode SKU</label>
            <input id="sku-code" className="input mono" required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="NT-POC-1L" autoCapitalize="characters" spellCheck={false} />
          </div>
          <div className="field">
            <label className="label" htmlFor="sku-size">Isi / ukuran</label>
            <input id="sku-size" className="input" value={f.size} onChange={set("size")} placeholder="1 L" />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="sku-name">Nama SKU</label>
          <input id="sku-name" className="input" value={f.name} onChange={set("name")} placeholder="Pupuk organik cair 1 L" />
        </div>
        {full && (
          <div className="pf-grid">
            <div className="field">
              <label className="label" htmlFor="sku-pack">Kemasan</label>
              <input id="sku-pack" className="input" value={f.packaging} onChange={set("packaging")} placeholder="Botol, pouch, …" />
            </div>
            <div className="field">
              <label className="label" htmlFor="sku-bar">Barcode</label>
              <input id="sku-bar" className="input mono" inputMode="numeric" value={f.barcode} onChange={set("barcode")} />
            </div>
            <div className="field">
              <label className="label" htmlFor="sku-status">Status</label>
              <select id="sku-status" className="select" value={f.status} onChange={set("status")}>
                {Object.entries(SKU_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
        )}
        <span className="hint">Kode SKU unik di seluruh katalog dan Pengembangan; huruf kecil otomatis jadi huruf besar.</span>
        <div className="modal-actions" style={{ justifyContent: "space-between" }}>
          {editing ? (
            <button type="button" className="btn btn-text" style={{ color: "var(--rose-700)" }} onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} aria-hidden="true" /> Hapus SKU
            </button>
          ) : <span />}
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{editing ? "Simpan" : "Tambah SKU"}</button>
          </span>
        </div>
      </form>
      {confirmDelete && (
        <Modal labelledBy="sku-del" onClose={() => setConfirmDelete(false)}>
          <h2 id="sku-del" className="h-section">Hapus SKU {sku.code}?</h2>
          <p>SKU dihapus dari daftar dan kodenya bisa dipakai lagi. Penghapusan tercatat di riwayat.</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-neutral" onClick={() => setConfirmDelete(false)}>Batal</button>
            <button type="button" className="btn btn-danger" disabled={busy}
              onClick={async () => { if (await run(() => deleteSku(sku), "SKU dihapus.")) onClose(); }}>
              <Trash2 size={16} aria-hidden="true" /> Ya, hapus
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
