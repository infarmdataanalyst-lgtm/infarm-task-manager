// Dialog kartu board umum: kartu baru/ubah, pindah kolom (alasan untuk Tertahan), tutup kartu, minta bantuan tim lain.

import React, { useState } from "react";
import { Modal } from "../../components/ui";
import { CLOSED } from "../../data/boardModel";
import { archiveCard, closeCard, createCard, moveCard, requestHelp, updateCard } from "../../data/boardStore";

export function CardFormDialog({ board, card, people, me, run, busy, onClose, onSaved }) {
  const editing = !!card;
  const [f, setF] = useState(() => ({
    title: card?.title || "",
    category: card?.category || "",
    requestedBy: card?.requestedBy || "",
    pic: card?.pic || (people.some((p) => p.name === me.name) ? me.name : people[0]?.name || ""),
    targetDate: card?.targetDate || "",
    description: card?.description || "",
    template: "",
  }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const tplFor = (cat) => board.templates.find((t) => t.name.toLowerCase() === cat.trim().toLowerCase())?.name || "";
  const template = f.template === "" ? tplFor(f.category) : f.template === "-" ? "" : f.template;
  const tpl = board.templates.find((t) => t.name === template);
  const submit = async (e) => {
    e.preventDefault();
    const fields = { title: f.title, category: f.category, requestedBy: f.requestedBy, pic: f.pic || null, targetDate: f.targetDate || null, description: f.description };
    const saved = await run(() => (editing ? updateCard(card, fields) : createCard(board, fields, template)), editing ? "Kartu diperbarui." : `${board.cardLabel} ditambahkan ke ${board.columns[0]?.name}.`);
    if (saved) onSaved(typeof saved === "string" ? saved : card?.id);
  };
  return (
    <Modal labelledBy="cf-title" onClose={() => !confirmDelete && onClose()}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="cf-title" className="h-section">{editing ? `Ubah ${board.cardLabel.toLowerCase()}` : board.firstLabel}</h2>
        <div className="field">
          <label className="label" htmlFor="cf-name">Nama {board.cardLabel.toLowerCase()}</label>
          <input id="cf-name" className="input" required value={f.title} onChange={set("title")} placeholder="Contoh: Pupuk organik cair 1 L" />
        </div>
        <div className="pf-grid">
          <div className="field">
            <label className="label" htmlFor="cf-cat">Kategori</label>
            <input id="cf-cat" className="input" list="cf-cat-list" value={f.category} onChange={set("category")} placeholder="Fertilizer" />
            <datalist id="cf-cat-list">{board.templates.map((t) => <option key={t.id} value={t.name} />)}</datalist>
          </div>
          <div className="field">
            <label className="label" htmlFor="cf-req">Diminta oleh</label>
            <input id="cf-req" className="input" value={f.requestedBy} onChange={set("requestedBy")} placeholder="Sales" />
          </div>
          <div className="field">
            <label className="label" htmlFor="cf-pic">PIC</label>
            <select id="cf-pic" className="select" value={f.pic} onChange={set("pic")}>
              <option value="">Belum ditentukan</option>
              {people.map((p) => <option key={p.email} value={p.name}>{p.name}</option>)}
              {f.pic && !people.some((p) => p.name === f.pic) && <option value={f.pic}>{f.pic}</option>}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="cf-target">Target</label>
            <input id="cf-target" className="input" type="date" value={f.targetDate} onChange={set("targetDate")} />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="cf-desc">Deskripsi (opsional)</label>
          <textarea id="cf-desc" className="textarea" rows={3} value={f.description} onChange={set("description")} />
        </div>
        {!editing && board.templates.length > 0 && (
          <div className="field">
            <label className="label" htmlFor="cf-tpl">Subtask dari template</label>
            <select id="cf-tpl" className="select" value={f.template === "" ? template || "-" : f.template} onChange={set("template")}>
              <option value="-">Tanpa template</option>
              {board.templates.map((t) => <option key={t.id} value={t.name}>{t.name} ({t.items.length} subtask)</option>)}
            </select>
            <span className="hint">{tpl ? `${tpl.items.length} subtask dibuat dengan PIC ${f.pic || "kosong"}; deadline diisi nanti di detail kartu.` : "Subtask bisa ditambah nanti di detail kartu."}</span>
          </div>
        )}
        <div className="modal-actions" style={{ justifyContent: "space-between" }}>
          {editing ? <button type="button" className="btn btn-text" style={{ color: "var(--rose-700)" }} onClick={() => setConfirmDelete(true)}>Hapus kartu</button> : <span />}
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{editing ? "Simpan" : `Tambah ke ${board.columns[0]?.name}`}</button>
          </span>
        </div>
      </form>
      {confirmDelete && (
        <Modal labelledBy="cf-del" onClose={() => setConfirmDelete(false)}>
          <h2 id="cf-del" className="h-section">Hapus "{card.title}"?</h2>
          <p>Kartu hilang dari board. Untuk produk yang dihentikan atau gagal, pakai <strong>Tutup kartu</strong> supaya alasannya tercatat. Hapus hanya untuk kartu yang salah dibuat.</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-neutral" onClick={() => setConfirmDelete(false)}>Batal</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={async () => { if (await run(() => archiveCard(card), "Kartu dihapus.")) onSaved(null); }}>Ya, hapus</button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

export function MoveDialog({ board, card, presetColumnId, run, busy, onClose }) {
  const [colId, setColId] = useState(presetColumnId || board.columns.find((c) => c.id !== card.columnId)?.id);
  const [reason, setReason] = useState("");
  const col = board.columns.find((c) => c.id === colId);
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => moveCard(card, col, reason), `Dipindah ke ${col.name}.`)) onClose();
  };
  return (
    <Modal labelledBy="mv-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="mv-title" className="h-section">{col?.reasonRequired && presetColumnId ? `Tandai ${col.name.toLowerCase()}` : "Pindah ke…"}</h2>
        {!presetColumnId && (
          <div className="field">
            <label className="label" htmlFor="mv-col">Kolom</label>
            <select id="mv-col" className="select" value={colId} onChange={(e) => setColId(e.target.value)}>
              {board.columns.map((c, i) => <option key={c.id} value={c.id} disabled={c.id === card.columnId}>{i + 1} | {c.name}{c.id === card.columnId ? " (sekarang)" : ""}</option>)}
            </select>
          </div>
        )}
        {col?.reasonRequired && (
          <>
            <p className="muted" style={{ margin: 0 }}>Kartu pindah ke kolom {col.name} dan hitungan harinya dimulai.</p>
            <div className="field">
              <label className="label" htmlFor="mv-reason">Alasan <span className="required">*</span></label>
              <textarea id="mv-reason" className="textarea" rows={3} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: menunggu dokumen izin dari Kementan" />
            </div>
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !col}>Simpan</button>
        </div>
      </form>
    </Modal>
  );
}

export function CloseDialog({ card, run, busy, onClose }) {
  const [kind, setKind] = useState("dihentikan");
  const [reason, setReason] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => closeCard(card, kind, reason), `Kartu ditutup: ${CLOSED[kind].label}.`)) onClose();
  };
  return (
    <Modal labelledBy="cl-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="cl-title" className="h-section">Tutup kartu "{card.title}"</h2>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend className="sr-only">Jenis penutupan</legend>
          {Object.entries(CLOSED).map(([k, v]) => (
            <label key={k} className={`bd-radio ${kind === k ? "on" : ""}`}>
              <input type="radio" name="tutup" value={k} checked={kind === k} onChange={() => setKind(k)} />
              <span><strong>{v.label}</strong><br /><span className="small muted">{v.note}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label className="label" htmlFor="cl-reason">Alasan <span className="required">*</span></label>
          <textarea id="cl-reason" className="textarea" rows={3} required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: harga pokok terlalu tinggi dibanding produk di pasar" />
        </div>
        <p className="small muted" style={{ margin: 0 }}>Kartu keluar dari board dan tersimpan di Arsip. Bisa dibuka lagi bila perlu.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" style={{ background: "#334155" }} disabled={busy}>Tutup kartu</button>
        </div>
      </form>
    </Modal>
  );
}

export function HelpDialog({ board, boards, card, run, busy, onClose }) {
  const targets = [{ value: "desain", label: "Tim Desain (Marketing)" }, ...boards.filter((b) => b.id !== board.id && b.features?.bantuan).map((b) => ({ value: b.slug, label: b.name }))];
  const [f, setF] = useState({ target: targets[0].value, title: "", detail: "", dueDate: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const label = targets.find((t) => t.value === f.target)?.label;
    if (await run(() => requestHelp(card, f), `Permintaan bantuan terkirim ke ${label}.`)) onClose();
  };
  return (
    <Modal labelledBy="hp-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="hp-title" className="h-section">Minta bantuan tim lain</h2>
        <div className="field">
          <label className="label" htmlFor="hp-target">Ke tim</label>
          <select id="hp-target" className="select" value={f.target} onChange={set("target")}>
            {targets.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="hp-title-in">Butuh apa</label>
          <input id="hp-title-in" className="input" required value={f.title} onChange={set("title")} placeholder="Contoh: Label kemasan 1 L" />
        </div>
        <div className="field">
          <label className="label" htmlFor="hp-detail">Detail</label>
          <textarea id="hp-detail" className="textarea" rows={3} value={f.detail} onChange={set("detail")} placeholder="Ukuran, isi, referensi" />
        </div>
        <div className="field">
          <label className="label" htmlFor="hp-due">Deadline</label>
          <input id="hp-due" className="input" type="date" value={f.dueDate} onChange={set("dueDate")} />
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {f.target === "desain" ? "Masuk ke kolom Request di board Tim Desain sebagai request dari kamu, dengan keterangan kartu ini." : "Masuk ke kolom pertama board tim itu."} Statusnya terlihat di kartu ini.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Kirim permintaan</button>
        </div>
      </form>
    </Modal>
  );
}
