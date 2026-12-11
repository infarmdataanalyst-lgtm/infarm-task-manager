// Dialog kartu board umum: kartu baru/ubah, pindah kolom (alasan untuk Tertahan), tutup kartu, minta bantuan tim lain.

import React, { useState } from "react";
import { Modal } from "../../components/ui";
import { activeStageId, CLOSED, GROUPS, helpOrigin, isHelpCard, moveBlockers, usesCategory } from "../../data/boardModel";
import { normalizeUrl } from "../../lib/links";
import { newId } from "../../lib/images";
import { archiveCard, closeCard, createCard, deleteSubtask, moveCard, requestHelp, updateCard, updateSubtask } from "../../data/boardStore";
import { Select, DateInput } from "../../components/Controls";

export function CardFormDialog({ board, card, people, me, run, busy, onClose, onSaved }) {
  const editing = !!card;
  const [f, setF] = useState(() => ({
    title: card?.title || "",
    category: card?.category || "",
    pic: card?.pic || (people.some((p) => p.name === me.name) ? me.name : people[0]?.name || ""),
    targetDate: card?.targetDate || "",
    description: card?.description || "",
    template: "",
  }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  // 11 Des 2026: Kategori hanya di board yang memakainya (usesCategory); tugas pribadi tanpa kategori dan tanpa pilihan PIC.
  const priv = board.kind === "pribadi";
  const withCategory = usesCategory(board);
  const namePlaceholder = priv ? "Contoh: Siapkan bahan rapat mingguan" : board.slug === "prodev" ? "Contoh: Pupuk organik cair 1 L" : "";
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const tplFor = (cat) => !withCategory ? undefined : board.templates.find((t) => t.name.toLowerCase() === cat.trim().toLowerCase())?.name || "";
  const template = f.template === "" ? tplFor(f.category) : f.template === "-" ? "" : f.template;
  const tpl = board.templates.find((t) => t.name === template);
  const submit = async (e) => {
    e.preventDefault();
    const fields = { title: f.title, category: f.category, pic: f.pic || null, targetDate: f.targetDate || null, description: f.description };
    const saved = await run(() => (editing ? updateCard(card, fields) : createCard(board, fields, template)), editing ? "Kartu diperbarui." : `${board.cardLabel} ditambahkan ke ${board.columns[0]?.name}.`);
    if (saved) onSaved(typeof saved === "string" ? saved : card?.id);
  };
  return (
    <Modal labelledBy="cf-title" onClose={() => !confirmDelete && onClose()}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="cf-title" className="h-section">{priv ? (editing ? "Ubah tugas pribadi" : "Tugas pribadi baru") : editing ? `Ubah ${board.cardLabel.toLowerCase()}` : board.firstLabel}</h2>
        <div className="field">
          <label className="label" htmlFor="cf-name">{priv ? "Judul" : `Nama ${board.cardLabel.toLowerCase()}`}</label>
          <input id="cf-name" className="input" required value={f.title} onChange={set("title")} placeholder={namePlaceholder} />
        </div>
        <div className="pf-grid">
          {withCategory && (
            <div className="field">
              <label className="label" htmlFor="cf-cat">Kategori (opsional)</label>
              <input id="cf-cat" className="input" list="cf-cat-list" value={f.category} onChange={set("category")} placeholder={board.templates[0]?.name || ""} />
              <datalist id="cf-cat-list">{board.templates.map((t) => <option key={t.id} value={t.name} />)}</datalist>
              {board.templates.length > 0 && <span className="hint">Kategori yang punya template mengisi subtask otomatis.</span>}
            </div>
          )}
          {!priv && (
            <div className="field">
              <label className="label" htmlFor="cf-pic">PIC</label>
              <Select id="cf-pic" className="select" value={f.pic} onChange={set("pic")}>
                <option value="">Belum ditentukan</option>
                {people.map((p) => <option key={p.email} value={p.name}>{p.name}</option>)}
                {f.pic && !people.some((p) => p.name === f.pic) && <option value={f.pic}>{f.pic}</option>}
              </Select>
            </div>
          )}
          <div className="field">
            <label className="label" htmlFor="cf-target">{priv ? "Deadline" : "Target"}</label>
            <DateInput id="cf-target" className="input" value={f.targetDate} onChange={set("targetDate")} />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="cf-desc">{priv ? "Catatan (opsional)" : "Deskripsi (opsional)"}</label>
          <textarea id="cf-desc" className="textarea" rows={3} value={f.description} onChange={set("description")} />
        </div>
        {priv && <p className="small muted" style={{ margin: 0 }}>PIC otomatis kamu. {["bod", "admin"].includes(me?.role) ? "Hanya kamu dan Admin yang bisa melihat dan mengubahnya." : "Hanya kamu dan Admin yang bisa mengubahnya; atasanmu bisa melihatnya."}</p>}
        {!editing && withCategory && board.templates.length > 0 && (
          <div className="field">
            <label className="label" htmlFor="cf-tpl">Subtask dari template</label>
            <Select id="cf-tpl" className="select" value={f.template === "" ? template || "-" : f.template} onChange={set("template")}>
              <option value="-">Tanpa template</option>
              {board.templates.map((t) => <option key={t.id} value={t.name}>{t.name} ({t.items.length} subtask)</option>)}
            </Select>
            <span className="hint">{tpl ? (f.pic ? `${tpl.items.length} subtask dibuat dengan PIC ${f.pic}; deadline diisi nanti di detail kartu.` : "Pilih PIC kartu dulu: subtask dari template memakai PIC kartu.") : "Subtask bisa ditambah nanti di detail kartu."}</span>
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

// Pindah ke…: semua perpindahan di satu tempat (9 Des 2026, mockup Page 4 nomor 3): kolom biasa, Tertahan (alasan wajib),
// dan Tutup kartu (Dihentikan / Gagal launching, alasan wajib, kartu masuk Arsip). presetColumnId = langsung ke kolom itu (mis. geser ke Tertahan).
export function MoveDialog({ board, card, presetColumnId, run, busy, onClose }) {
  const order = board.columns.filter((c) => c.group !== "tertahan");
  const nextId = order[order.findIndex((c) => c.id === card.columnId) + 1]?.id;
  const [pick, setPick] = useState(presetColumnId || nextId || board.columns.find((c) => c.id !== card.columnId)?.id);
  const [reason, setReason] = useState("");
  const closing = pick === "close:dihentikan" || pick === "close:gagal";
  const kind = closing ? pick.slice(6) : null;
  const col = closing ? null : board.columns.find((c) => c.id === pick);
  const needReason = closing || !!col?.reasonRequired;
  // Kartu bantuan masuk kolom selesai: link hasil + catatan (opsional) dikirim ke kartu peminta (9 Des 2026).
  const origin = helpOrigin(card.description);
  const askResult = !closing && col?.group === "selesai" && isHelpCard(card);
  const [links, setLinks] = useState(() => (card.resultLinks.length ? card.resultLinks.map((l) => ({ id: l.id || newId(), value: l.url })) : [{ id: newId(), value: "" }]));
  const [note, setNote] = useState(card.resultNote || "");
  const [error, setError] = useState("");
  // 10 Des 2026: subtask yang menahan pindah maju (moveBlockers). Hanya subtask di tahap aktif yang bisa ditandai selesai;
  // subtask di tahap yang dilewati hanya bisa dihapus (atau pindahkan kartu satu tahap dulu).
  const blockers = closing ? [] : moveBlockers(board, card, pick);
  const stageNow = activeStageId(board, card);
  const [delSub, setDelSub] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (blockers.length) return;
    setError("");
    let result = null;
    if (askResult) {
      const filled = links.filter((l) => l.value.trim()).map((l) => ({ id: l.id, url: normalizeUrl(l.value) }));
      if (filled.some((l) => !l.url)) return setError("Ada link yang tidak valid. Contoh: https://drive.google.com/…");
      result = { links: filled, note };
    }
    const ok = closing
      ? await run(() => closeCard(card, kind, reason), `Kartu ditutup: ${CLOSED[kind].label}.`)
      : await run(() => moveCard(card, col, reason, result), `Dipindah ke ${col.name}.`);
    if (ok) onClose();
  };
  const option = (value, label, dot, note, disabled = false) => (
    <label key={value} className={`mv-opt ${pick === value ? "on" : ""} ${disabled ? "off" : ""}`}>
      <input type="radio" name="mv-pick" value={value} checked={pick === value} disabled={disabled} onChange={() => setPick(value)} />
      <span className="dot" style={{ background: dot }} aria-hidden="true" />
      <strong>{label}</strong>
      {note && <span className="small muted mv-note">{note}</span>}
    </label>
  );
  return (
    <Modal labelledBy="mv-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit}>
        <div>
          <h2 id="mv-title" className="h-section">{presetColumnId && col?.reasonRequired ? `Tandai ${col.name.toLowerCase()}` : presetColumnId && askResult ? `Pindah ke ${col.name}` : "Pindah ke…"}</h2>
          <p className="small muted" style={{ margin: "4px 0 0" }}>{card.title} · sekarang di {board.columns.find((c) => c.id === card.columnId)?.name}</p>
        </div>
        {!presetColumnId && (
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend className="eyebrow" style={{ marginBottom: 6 }}>Kolom</legend>
            {board.columns.map((c) => option(c.id, c.name, GROUPS[c.group]?.dot, c.id === card.columnId ? "sekarang" : c.id === nextId ? "berikutnya" : c.reasonRequired ? "alasan wajib" : "", c.id === card.columnId))}
            <legend className="eyebrow" style={{ margin: "10px 0 6px" }}>Tutup kartu (keluar dari board, masuk Arsip)</legend>
            <div className="mv-close">
              {Object.entries(CLOSED).map(([k, v]) => option(`close:${k}`, v.label, k === "gagal" ? "#be123c" : "#334155", "alasan wajib"))}
            </div>
          </fieldset>
        )}
        {blockers.length > 0 && (
          <div className="mv-block" role="alert">
            <strong className="small">{blockers.length} subtask belum selesai, jadi kartu belum bisa pindah ke {col?.name}.</strong>
            <span className="small muted">Selesaikan atau hapus subtask berikut dulu.</span>
            <ul className="mv-block-list">
              {blockers.map((s) => {
                const here = s.columnId === stageNow;
                const stage = board.columns.find((c) => c.id === s.columnId)?.name;
                return (
                  <li key={s.id}>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="small" style={{ fontWeight: 600 }}>{s.title}</span>
                      <span className="small muted"> · {stage}{s.pic ? ` · ${s.pic}` : ""}{here ? "" : " · tahap ini dilewati, bisa dicentang setelah kartu sampai di sini"}</span>
                    </span>
                    {here && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run(() => updateSubtask(card, s, { done: true }), "Subtask selesai.")}>Selesai</button>}
                    <button type="button" className="btn btn-text btn-sm" style={{ color: "var(--rose-700)" }} disabled={busy} onClick={() => setDelSub(s)}>Hapus</button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {needReason && (
          <div className="field">
            <label className="label" htmlFor="mv-reason">Alasan <span className="required">*</span></label>
            <textarea id="mv-reason" className="textarea" rows={3} required value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder={closing ? "Contoh: harga pokok terlalu tinggi dibanding produk di pasar" : "Contoh: menunggu dokumen izin dari Kementan"} />
            <span className="small muted">{closing ? `${CLOSED[kind].note}. Kartu keluar dari board dan tersimpan di Arsip; bisa dibuka lagi.` : `Kartu pindah ke ${col.name} dan hitungan harinya dimulai.`}</span>
          </div>
        )}
        {askResult && (
          <div className="stack" style={{ gap: 8 }}>
            <p className="callout-cream" role="note" style={{ margin: 0 }}>Link hasil dan catatan ini dikirim ke peminta{origin ? ` (${origin.team} › ${origin.card})` : ""}.</p>
            <span className="label">Link hasil <span className="muted" style={{ fontWeight: 400 }}>(opsional)</span></span>
            {links.map((l, i) => (
              <div key={l.id} className="row" style={{ flexWrap: "nowrap", gap: 6 }}>
                <label className="sr-only" htmlFor={`mv-link-${l.id}`}>Link hasil {i + 1}</label>
                <input id={`mv-link-${l.id}`} className="input grow" type="text" inputMode="url" placeholder="Contoh: drive.google.com/…" value={l.value}
                  onChange={(e) => setLinks(links.map((x) => (x.id === l.id ? { ...x, value: e.target.value } : x)))} />
                {links.length > 1 && <button type="button" className="icon-btn icon-btn-plain" aria-label={`Hapus link ${i + 1}`} onClick={() => setLinks(links.filter((x) => x.id !== l.id))}>×</button>}
              </div>
            ))}
            <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setLinks([...links, { id: newId(), value: "" }])}>+ Tambah link</button>
            <label className="label" htmlFor="mv-note">Catatan untuk peminta <span className="muted" style={{ fontWeight: 400 }}>(opsional)</span></label>
            <textarea id="mv-note" className="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: versi latar kebun menyusul minggu depan" />
          </div>
        )}
        {error && <p role="alert" className="small" style={{ margin: 0, color: "var(--red-700, #be123c)" }}>{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" style={closing ? { background: "#334155", borderColor: "#334155" } : undefined} disabled={busy || (!col && !closing) || blockers.length > 0}>
            {closing ? "Tutup kartu" : col ? `Pindah ke ${col.name}` : "Simpan"}
          </button>
        </div>
      </form>
      {delSub && (
        <Modal labelledBy="mv-del-title" onClose={() => setDelSub(null)}>
          <div className="stack-lg">
            <h2 id="mv-del-title" className="h-section">Hapus subtask?</h2>
            <p className="small" style={{ margin: 0 }}>"{delSub.title}" dihapus dari kartu ini. Penghapusan tercatat di riwayat kartu.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-neutral" onClick={() => setDelSub(null)}>Batal</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={async () => { if (await run(() => deleteSubtask(card, delSub), "Subtask dihapus.")) setDelSub(null); }}>Hapus subtask</button>
            </div>
          </div>
        </Modal>
      )}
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

// Minta bantuan: tujuan Tim Desain diarahkan ke form request desain lengkap (onDesign, 9 Des 2026);
// tim lain memakai isian singkat di dialog ini.
export function HelpDialog({ board, boards, card, run, busy, onClose, onDesign }) {
  const targets = [{ value: "desain", label: "Tim Desain (Marketing)" }, ...boards.filter((b) => b.kind !== "desain" && b.id !== board.id && b.features?.bantuan).map((b) => ({ value: b.slug, label: b.name }))];
  const [f, setF] = useState({ target: targets[0].value, title: "", detail: "", dueDate: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const design = f.target === "desain";
  const submit = async (e) => {
    e.preventDefault();
    if (design) return onDesign();
    const label = targets.find((t) => t.value === f.target)?.label;
    if (await run(() => requestHelp(card, f), `Permintaan bantuan terkirim ke ${label}.`)) onClose();
  };
  return (
    <Modal labelledBy="hp-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="hp-title" className="h-section">Minta bantuan tim lain</h2>
        <div className="field">
          <label className="label" htmlFor="hp-target">Ke tim</label>
          <Select id="hp-target" className="select" value={f.target} onChange={set("target")}>
            {targets.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
        </div>
        {design ? (
          <p className="small muted" style={{ margin: 0 }}>
            Bantuan desain diisi lewat form request desain (kategori, deadline, brief, lampiran, link). Request masuk ke kolom Request board Tim Desain; status dan hasilnya tercatat di kartu ini.
          </p>
        ) : (
          <>
            <div className="field">
              <label className="label" htmlFor="hp-title-in">Butuh apa</label>
              <input id="hp-title-in" className="input" required value={f.title} onChange={set("title")} placeholder="Contoh: Foto produk untuk katalog" />
            </div>
            <div className="field">
              <label className="label" htmlFor="hp-detail">Detail</label>
              <textarea id="hp-detail" className="textarea" rows={3} value={f.detail} onChange={set("detail")} placeholder="Ukuran, isi, referensi" />
            </div>
            <div className="field">
              <label className="label" htmlFor="hp-due">Deadline</label>
              <DateInput id="hp-due" className="input" value={f.dueDate} onChange={set("dueDate")} />
            </div>
            <p className="small muted" style={{ margin: 0 }}>Masuk ke kolom pertama board tim itu. Statusnya terlihat di kartu ini.</p>
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{design ? "Isi form request desain" : "Kirim permintaan"}</button>
        </div>
      </form>
    </Modal>
  );
}
