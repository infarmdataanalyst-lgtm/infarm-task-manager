// Daftar kategori kartu satu board (11 Des 2026, mockup Page 11 nomor 1–5 dan 11).
// Dipakai di Atur board (Admin/SPV) dan di papan pribadi (pemiliknya, tombol "Kategori").
// Tahap = kolom board, sama untuk semua kategori; tiap kategori boleh punya subtask bawaan per tahap (template), boleh juga tanpa subtask.
// Ganti nama ikut mengubah kartu yang memakainya; kategori yang dipakai kartu tidak bisa dihapus (database menolak: kategori_dipakai).

import React, { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Modal } from "../../components/ui";
import { categoryRequired } from "../../data/boardModel";
import { deleteCategory, moveCategory, saveCategory, updateBoard } from "../../data/boardStore";

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Nama + subtask per tahap (kolom selain Tertahan) untuk satu kategori.
function CategoryForm({ board, cat, run, busy, onDone }) {
  const initial = { id: cat.id, name: cat.name, items: cat.items.map((it) => ({ ...it })) };
  const [f, setF] = useState(initial);
  const stages = board.columns.filter((c) => c.group !== "tertahan");
  const add = (column) => setF({ ...f, items: [...f.items, { column, title: "" }] });
  const patch = (idx, title) => setF({ ...f, items: f.items.map((it, j) => (j === idx ? { ...it, title } : it)) });
  const remove = (idx) => setF({ ...f, items: f.items.filter((_, j) => j !== idx) });
  const save = async (e) => {
    e.preventDefault();
    if (await run(() => saveCategory(board, f), `Kategori ${f.name.trim()} disimpan.`)) onDone();
  };
  return (
    <form className="cat-form stack" onSubmit={save}>
      <div className="field" style={{ maxWidth: 360 }}>
        <label className="label" htmlFor={`cat-name-${cat.id}`}>Nama kategori</label>
        <input id={`cat-name-${cat.id}`} className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </div>
      <div>
        <strong className="small">Subtask per tahap untuk {f.name.trim() || "kategori ini"}</strong>
        <p className="small muted" style={{ margin: "2px 0 0" }}>Opsional. Dibuat otomatis saat {board.cardLabel.toLowerCase()} berkategori ini ditambahkan, dengan PIC kartu. Tahap = kolom board, sama untuk semua kategori.</p>
      </div>
      <div className="ab-tpl-grid">
        {stages.map((c) => {
          const rows = f.items.map((it, idx) => ({ it, idx })).filter(({ it }) => it.column === c.name);
          return (
            <div key={c.id} className="ab-tpl-col">
              <strong className="small">{c.name}</strong>
              {rows.map(({ it, idx }) => (
                <span key={idx} className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                  <input className="input" value={it.title} onChange={(e) => patch(idx, e.target.value)} aria-label={`Subtask di ${c.name}`} placeholder="Nama subtask" />
                  <button type="button" className="icon-btn icon-btn-plain" onClick={() => remove(idx)} aria-label={`Hapus subtask ${it.title}`}><X size={16} aria-hidden="true" /></button>
                </span>
              ))}
              {!rows.length && <span className="small muted">Belum ada subtask</span>}
              <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => add(c.name)}><Plus size={14} aria-hidden="true" /> Subtask di {c.name}</button>
            </div>
          );
        })}
      </div>
      <div className="row" style={{ gap: 8, justifyContent: "flex-end" }}>
        <button type="button" className="btn btn-neutral" onClick={onDone}>Batal</button>
        <button type="submit" className="btn btn-primary" disabled={busy || !f.name.trim() || sameJson(f, initial)}>Simpan kategori</button>
      </div>
    </form>
  );
}

export default function CategoriesEditor({ board, cards, run, busy, title = "Kategori kartu" }) {
  const [open, setOpen] = useState(null); // id kategori yang sedang diubah
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(null);
  const cats = board.templates;
  const used = (cat) => cards.filter((c) => c.boardId === board.id && c.category === cat.name).length;
  const priv = board.kind === "pribadi";
  const unit = priv ? "tugas" : board.cardLabel.toLowerCase();
  const add = async (e) => {
    e.preventDefault();
    const n = name.trim();
    if (await run(() => saveCategory(board, { name: n, items: [] }), `Kategori ${n} ditambahkan.`)) setName("");
  };
  const required = categoryRequired(board);
  return (
    <section className="card card-pad-lg stack" aria-labelledby={`cat-h-${board.id}`}>
      <div>
        <h2 id={`cat-h-${board.id}`} className="h-section" style={{ margin: 0 }}>{title}</h2>
        <p className="small muted" style={{ margin: "4px 0 0" }}>
          {cats.length ? `${cats.length} kategori · urutan di sini = urutan di pilihan Kategori. ` : ""}
          {priv ? "Kategori tugas pribadi hanya diatur oleh pemiliknya." : "Diatur Admin dan SPV divisi. Anggota memilih dari daftar ini saat menambah kartu."}
        </p>
      </div>
      {cats.length ? (
        <ul className="cat-list">
          {cats.map((t, i) => {
            const n = used(t);
            return (
              <li key={t.id} className={open === t.id ? "open" : ""}>
                <div className="cat-row">
                  <span className="cat-move">
                    <button type="button" className="icon-btn icon-btn-plain" disabled={busy || i === 0} onClick={() => run(() => moveCategory(board, t, -1))} aria-label={`Naikkan ${t.name}`}><ArrowUp size={15} aria-hidden="true" /></button>
                    <button type="button" className="icon-btn icon-btn-plain" disabled={busy || i === cats.length - 1} onClick={() => run(() => moveCategory(board, t, 1))} aria-label={`Turunkan ${t.name}`}><ArrowDown size={15} aria-hidden="true" /></button>
                  </span>
                  <strong className="cat-name">{t.name}</strong>
                  <span className={`tag ${t.items.length ? "cat-tpl" : "cat-none"}`}>{t.items.length ? `${t.items.length} subtask otomatis` : "Tanpa subtask"}</span>
                  <span className="small muted cat-used">{n ? `dipakai ${n} ${unit}` : "belum dipakai"}</span>
                  <span className="row cat-actions" style={{ gap: 6, flexWrap: "nowrap" }}>
                    <button type="button" className="btn btn-outline btn-sm" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? "Tutup" : "Ubah"}</button>
                    <button type="button" className="icon-btn icon-btn-plain" disabled={busy || n > 0} onClick={() => setConfirm(t)}
                      title={n ? `Dipakai ${n} ${unit}, jadi tidak bisa dihapus. Ganti namanya saja.` : `Hapus ${t.name}`} aria-label={`Hapus kategori ${t.name}`}>
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </span>
                </div>
                {open === t.id && <CategoryForm key={`${t.id}-${t.name}-${t.items.length}`} board={board} cat={t} run={run} busy={busy} onDone={() => setOpen(null)} />}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="empty-box" style={{ margin: 0 }}>Belum ada kategori. {priv ? "Tugas pribadi tetap bisa dibuat tanpa kategori." : `Selama kosong, isian Kategori tidak tampil di ${unit} baru.`}</p>
      )}
      <form className="row cat-add" style={{ gap: 8 }} onSubmit={add}>
        <label className="sr-only" htmlFor={`cat-new-${board.id}`}>Nama kategori baru</label>
        <input id={`cat-new-${board.id}`} className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={priv ? "Nama kategori baru, mis. Rapat" : "Nama kategori baru"} />
        <button type="submit" className="btn btn-add" disabled={busy || !name.trim()}><Plus size={16} aria-hidden="true" /> Tambah kategori</button>
      </form>
      {!priv && (
        <label className="ab-feature" style={{ cursor: "pointer" }}>
          <input type="checkbox" className="sr-only" role="switch" checked={!!board.features?.kategori_wajib} disabled={busy}
            onChange={(e) => run(() => updateBoard(board, { features: { ...board.features, kategori_wajib: e.target.checked } }), e.target.checked ? "Kategori wajib diisi." : "Kategori tidak wajib.")} />
          <span className={`ab-switch ${board.features?.kategori_wajib ? "on" : ""}`} aria-hidden="true" />
          <span className="stack" style={{ gap: 2 }}>
            <strong className="small">Kategori wajib diisi</strong>
            <span className="small muted">{required ? `${board.cardLabel} baru tidak bisa disimpan tanpa kategori (kecuali permintaan bantuan dari tim lain).` : cats.length ? `Mati: ${unit} boleh tanpa kategori.` : "Berlaku setelah board punya kategori."}</span>
          </span>
        </label>
      )}
      {confirm && (
        <Modal labelledBy="cat-del" onClose={() => setConfirm(null)}>
          <div className="stack-lg">
            <h2 id="cat-del" className="h-section">Hapus kategori {confirm.name}?</h2>
            <p>Kategori ini belum dipakai {unit} mana pun{confirm.items.length ? `, dan ${confirm.items.length} subtask bawaannya ikut terhapus` : ""}.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-neutral" onClick={() => setConfirm(null)}>Batal</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={async () => { if (await run(() => deleteCategory(board, confirm), "Kategori dihapus.")) setConfirm(null); }}>Hapus</button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
