// Dialog kartu board umum: kartu baru/ubah, pindah kolom (alasan untuk Tertahan), tutup kartu, minta bantuan tim lain.

import React, { useState } from "react";
import { ArrowRight, Lock, X } from "lucide-react";
import { Link } from "react-router-dom";
import { DialogHead, Modal } from "../../components/ui";
import { canManageDivision } from "../../lib/roles";
import { canCheckSubtask, categoryRequired, CLOSED, helpOrigin, isHelpCard, moveBlockers, newCardTitle, usesCategory } from "../../data/boardModel";
import { normalizeUrl } from "../../lib/links";
import { newId } from "../../lib/images";
import { archiveCard, closeCard, createCard, deleteSubtask, ensurePrivateBoard, movePrivateCard, moveCard, peekBoards, requestHelp, saveCategory, updateCard, updateSubtask } from "../../data/boardStore";
import { Select, DateInput } from "../../components/Controls";

// Kolom papan "Tanpa board" sebelum papannya dibuat (sama dengan papan_pribadi() di SQL).
const PRIVATE_COLUMNS = [["Belum mulai", "belum"], ["Dikerjakan", "berjalan"], ["Tertahan", "tertahan"], ["Selesai", "selesai"]].map(([name, group]) => ({ id: `baru-${group}`, name, group }));
export const PRIVATE_PLACE = "__tanpa_board";

// Tugas pribadi (12 Des 2026, mockup Page 13 nomor 13.2): places = board tim tempat akun ini menjadi anggota; privateBoard = papan "Tanpa board"
// miliknya (boleh null, dibuat saat menyimpan). Dengan places, dialog menampilkan Tempat + Tahap awal, PIC selalu akun ini, kartu bertanda pribadi.
// Pilihan PIC kosong (16 Des 2026, mockup kemudahan 6.2): tim tanpa anggota diberi petunjuk, bukan daftar kosong.
// SPV tidak otomatis anggota (keputusan 6.1 B), jadi SPV/Admin diarahkan ke Divisi & tim; Anggota diminta menghubungi SPV.
export function NoPeopleHint({ me }) {
  return (
    <div className="pic-empty-hint" role="note">
      <strong className="small">Tim ini belum punya anggota</strong>
      {canManageDivision(me) ? (
        <>
          <span className="small muted">Tambahkan anggota dulu supaya bisa dipilih menjadi PIC. SPV juga perlu ditambahkan sebagai anggota untuk menjadi PIC.</span>
          <Link className="btn btn-secondary btn-sm" to="/tim/divisi">Buka Divisi dan tim</Link>
        </>
      ) : <span className="small muted">Minta SPV divisi menambahkan anggota supaya bisa dipilih menjadi PIC.</span>}
    </div>
  );
}

export function CardFormDialog({ board: boardProp, card, people, me, run, busy, onClose, onSaved, places = null, privateBoard = null, defaultPlace = "" }) {
  const editing = !!card;
  const privMode = !!places;
  const startPlace = card ? (boardProp.kind === "pribadi" ? PRIVATE_PLACE : boardProp.id) : defaultPlace || places?.[0]?.id || PRIVATE_PLACE;
  const [place, setPlace] = useState(startPlace);
  const fallbackPrivate = { id: PRIVATE_PLACE, kind: "pribadi", columns: PRIVATE_COLUMNS, templates: [], cardLabel: "Tugas", features: {} };
  const board = !privMode ? boardProp : place === PRIVATE_PLACE ? privateBoard || fallbackPrivate : places.find((b) => b.id === place) || boardProp;
  const stageCols = board.columns.filter((c) => c.group !== "tertahan");
  const [stage, setStage] = useState("");
  const [f, setF] = useState(() => ({
    title: card?.title || "",
    category: card?.category || "",
    pic: card?.pic || (people.some((p) => p.name === me.name) ? me.name : people[0]?.name || ""),
    targetDate: card?.targetDate || "",
    description: card?.description || "",
    useTemplate: true,
  }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newCat, setNewCat] = useState(null); // nama kategori baru (tugas pribadi) saat isian terbuka
  // Kategori per board (11 Des 2026, mockup Page 11): pilihan dari daftar board (board.templates). Board tanpa kategori tidak menampilkan isian ini;
  // tugas pribadi selalu menampilkannya karena pemiliknya bisa membuat kategori langsung dari sini ("+ Kategori baru…").
  const priv = privMode || board.kind === "pribadi";
  const onPrivateBoard = board.kind === "pribadi";
  const cats = board.templates;
  const withCategory = onPrivateBoard || usesCategory(board);
  const required = !priv && categoryRequired(board);
  const namePlaceholder = priv ? "Contoh: Siapkan bahan rapat mingguan" : board.slug === "prodev" ? "Contoh: Pupuk organik cair 1 L" : "";
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const tpl = cats.find((t) => t.name === f.category);
  const withTpl = !editing && !!tpl?.items.length && f.useTemplate;
  const pickCategory = (e) => {
    if (e.target.value === "__baru") setNewCat("");
    else setF({ ...f, category: e.target.value });
  };
  const addCategory = async () => {
    const n = (newCat || "").trim();
    if (!n) return;
    // Papan "Tanpa board" belum ada: dibuat dulu supaya kategorinya punya tempat.
    if (await run(async () => saveCategory(board.id === PRIVATE_PLACE ? await ensurePrivateBoard() : board, { name: n, items: [] }), `Kategori ${n} ditambahkan.`)) {
      setF({ ...f, category: cats.find((t) => t.name.toLowerCase() === n.toLowerCase())?.name || n });
      setNewCat(null);
    }
  };
  const submit = async (e) => {
    e.preventDefault();
    const fields = { title: f.title, category: f.category, pic: f.pic || null, targetDate: f.targetDate || null, description: f.description };
    if (privMode) {
      const saved = await run(async () => {
        const target = place === PRIVATE_PLACE ? privateBoard || (await ensurePrivateBoard()) : board;
        if (!editing) {
          const col = target.columns.find((c) => c.name === (stageCols.find((x) => x.id === stage) || stageCols[0])?.name);
          return createCard(target, { ...fields, pic: me.name, privateOwner: me.email, columnId: col?.id }, withTpl ? tpl.name : "");
        }
        await movePrivateCard(card, target);
        const fresh = peekBoards()?.cards.find((c) => c.id === card.id) || card;
        await updateCard(fresh, fields);
        return card.id;
      }, editing ? "Tugas pribadi diperbarui." : `Tugas pribadi ditambahkan${place === PRIVATE_PLACE ? "" : ` ke ${board.name}`}.`);
      if (saved) onSaved(typeof saved === "string" ? saved : card?.id, place);
      return;
    }
    const saved = await run(() => (editing ? updateCard(card, fields) : createCard(board, fields, withTpl ? tpl.name : "")), editing ? "Kartu diperbarui." : `${board.cardLabel} ditambahkan ke ${board.columns[0]?.name}.`);
    if (saved) onSaved(typeof saved === "string" ? saved : card?.id);
  };
  const changePlace = (e) => {
    const v = e.target.value;
    const nb = v === PRIVATE_PLACE ? privateBoard || fallbackPrivate : places.find((b) => b.id === v);
    setPlace(v);
    setStage("");
    // Kategori dan subtask bawaan mengikuti board tempatnya.
    if (f.category && !(nb?.templates || []).some((t) => t.name === f.category)) setF({ ...f, category: "" });
  };
  return (
    <Modal labelledBy="cf-title" onClose={() => !confirmDelete && onClose()} className="dlg">
      <form className="dlg-form" onSubmit={submit}>
        <DialogHead id="cf-title" title={priv ? (editing ? "Ubah tugas pribadi" : "Tugas pribadi baru") : editing ? `Ubah ${board.cardLabel.toLowerCase()}` : newCardTitle(board)} onClose={onClose} />
        <div className="dlg-body">
        <div className="field">
          <label className="label" htmlFor="cf-name">{priv ? "Judul" : `Nama ${board.cardLabel.toLowerCase()}`}</label>
          <input id="cf-name" className="input" required value={f.title} onChange={set("title")} placeholder={namePlaceholder} />
        </div>
        {privMode && (
          <div className="pf-grid">
            <div className="field">
              <label className="label" htmlFor="cf-place">Tempat</label>
              <Select id="cf-place" className="select" value={place} onChange={changePlace}>
                {places.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                <option value={PRIVATE_PLACE}>Tanpa board (hanya di Tugas saya)</option>
              </Select>
            </div>
            {!editing && (
              <div className="field">
                <label className="label" htmlFor="cf-stage">Tahap awal</label>
                <Select id="cf-stage" className="select" value={stage || stageCols[0]?.id || ""} onChange={(e) => setStage(e.target.value)}>
                  {stageCols.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
            )}
          </div>
        )}
        <div className="pf-grid">
          {withCategory && (
            <div className="field">
              <label className="label" htmlFor="cf-cat">Kategori{!required && <span className="label-opt"> (opsional)</span>}</label>
              {newCat === null ? (
                <Select id="cf-cat" className="select" value={f.category} onChange={pickCategory} required={required}>
                  <option value="">{required ? "Pilih kategori" : "Tanpa kategori"}</option>
                  {cats.map((t) => <option key={t.id} value={t.name}>{t.items.length ? `${t.name} · ${t.items.length} subtask` : t.name}</option>)}
                  {f.category && !cats.some((t) => t.name === f.category) && <option value={f.category}>{f.category}</option>}
                  {onPrivateBoard && <option value="__baru">+ Kategori baru…</option>}
                </Select>
              ) : (
                <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                  <input id="cf-cat" className="input" autoFocus value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Nama kategori baru, mis. Rapat"
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCategory(); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setNewCat(null); } }} />
                  <button type="button" className="btn btn-secondary" disabled={busy || !newCat.trim()} onClick={addCategory}>Tambah</button>
                  <button type="button" className="icon-btn icon-btn-plain" onClick={() => setNewCat(null)} aria-label="Batal menambah kategori"><X size={16} aria-hidden="true" /></button>
                </span>
              )}
            </div>
          )}
          <div className="field">
            <label className="label" htmlFor="cf-target">{priv ? "Deadline" : <>Target <span className="label-opt">(opsional)</span></>}</label>
            <DateInput id="cf-target" className="input" value={f.targetDate} onChange={set("targetDate")} />
          </div>
        </div>
        {!priv && (
          <div className="field">
            <label className="label" htmlFor="cf-pic">PIC</label>
            <Select id="cf-pic" className="select" value={f.pic} onChange={set("pic")}>
              <option value="">Belum ditentukan</option>
              {people.map((p) => <option key={p.email} value={p.name}>{p.name}{p.name === me.name ? " (Anda)" : ""}</option>)}
              {f.pic && !people.some((p) => p.name === f.pic) && <option value={f.pic}>{f.pic}</option>}
            </Select>
            {/* 16 Des 2026 (mockup kemudahan 4.1 A): PIC kartu baru terisi otomatis dengan pembuatnya bila pembuat anggota tim. */}
            {!editing && f.pic && f.pic === me.name && <span className="small muted">Terisi otomatis dengan pembuat kartu. Bisa diganti.</span>}
            {!people.length && <NoPeopleHint me={me} />}
          </div>
        )}
        {!editing && tpl?.items.length > 0 && (
          <div className="cf-tpl">
            <label className="row" style={{ gap: 8, flexWrap: "nowrap", alignItems: "flex-start", cursor: "pointer" }}>
              <input type="checkbox" className="checkbox" checked={f.useTemplate} onChange={(e) => setF({ ...f, useTemplate: e.target.checked })} style={{ marginTop: 1 }} />
              <span className="stack" style={{ gap: 2 }}>
                <strong className="small">Pakai {tpl.items.length} subtask bawaan {tpl.name}</strong>
                <span className="small muted">{f.useTemplate ? (priv || f.pic ? `Dibuat di tiap tahapnya${priv ? "" : ` dengan PIC ${f.pic}`}. Bisa diubah setelah kartu dibuat.` : "Pilih PIC kartu dulu: subtask bawaan memakai PIC kartu.") : "Subtask bisa ditambahkan nanti di detail."}</span>
              </span>
            </label>
          </div>
        )}
        <div className="field">
          <label className="label" htmlFor="cf-desc">{priv ? "Catatan (opsional)" : "Deskripsi (opsional)"}</label>
          <textarea id="cf-desc" className="textarea" rows={3} value={f.description} onChange={set("description")} />
        </div>
        {priv && (
          <p className="callout-cream small" role="note" style={{ margin: 0 }}>
            {privMode && !places.length && !editing ? "Akun ini belum menjadi anggota tim mana pun, jadi tugas ini hanya tampil di Tugas saya. " : ""}
            PIC otomatis Anda. {["bod", "admin"].includes(me?.role) ? "Tugas ini hanya terlihat oleh Anda dan Admin." : "Tugas ini hanya terlihat oleh Anda, SPV divisi, Direksi, dan Admin; mereka tidak bisa mengubahnya."}
          </p>
        )}
        </div>
        <div className="modal-actions dlg-foot" style={{ justifyContent: editing ? "space-between" : "flex-end" }}>
          {editing ? <button type="button" className="btn btn-text" style={{ color: "var(--rose-700)" }} onClick={() => setConfirmDelete(true)}>Hapus kartu</button> : <span />}
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary" disabled={busy || newCat !== null}>{editing ? "Simpan" : privMode ? "Tambah tugas pribadi" : "Buat kartu"}</button>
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
  // 16 Des 2026 (mockup kemudahan 4.3): dialog tetap menahan perpindahan; bila semua subtask penahan bisa dicentang,
  // tombol utama menjadi "Tandai selesai dan pindah" (centang semuanya lalu pindah, satu klik).
  const checkable = blockers.filter((s) => canCheckSubtask(board, card, s));
  const finishAll = blockers.length > 0 && checkable.length === blockers.length;
  const blockStages = [...new Set(blockers.map((s) => board.columns.find((c) => c.id === s.columnId)?.name).filter(Boolean))];
  const [delSub, setDelSub] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (blockers.length && !finishAll) return;
    setError("");
    let result = null;
    if (askResult) {
      const filled = links.filter((l) => l.value.trim()).map((l) => ({ id: l.id, url: normalizeUrl(l.value) }));
      if (filled.some((l) => !l.url)) return setError("Ada link yang tidak valid. Contoh: https://drive.google.com/…");
      result = { links: filled, note };
    }
    const ok = closing
      ? await run(() => closeCard(card, kind, reason), `Kartu ditutup: ${CLOSED[kind].label}.`)
      : finishAll
        ? await run(async () => {
          for (const s of blockers) await updateSubtask(card, s, { done: true });
          await moveCard(card, col, reason, result);
        }, `${blockers.length} subtask selesai. Dipindahkan ke ${col.name}.`)
        : await run(() => moveCard(card, col, reason, result), `Dipindahkan ke ${col.name}.`);
    if (ok) onClose();
  };
  // 21.10 (16 Des 2026): pilihan kolom sebagai radio besar berketerangan (mundur, berikutnya, alasan wajib); kolom sekarang tidak
  // ditawarkan. Tutup kartu (jarang, keluar dari board) jadi tautan di bawah, bukan tombol sejajar.
  const curIdx = board.columns.findIndex((c) => c.id === card.columnId);
  const option = (c, i) => {
    const note = c.id === nextId ? "berikutnya" : c.reasonRequired ? "alasan wajib" : c.group === "tertahan" ? "" : i < curIdx ? "mundur" : "lompat";
    return (
      <label key={c.id} className={`mv-opt ${pick === c.id ? "on" : ""}`}>
        <input type="radio" name="mv-pick" value={c.id} checked={pick === c.id} onChange={() => setPick(c.id)} />
        <span className="mv-radio" aria-hidden="true" />
        <strong>{c.name}</strong>
        {note && <span className="small muted mv-note">{note}</span>}
      </label>
    );
  };
  const cur = board.columns.find((c) => c.id === card.columnId);
  const title = presetColumnId && col?.reasonRequired ? `Tandai ${col.name.toLowerCase()}: ${card.title}` : closing ? `Tutup ${card.title}` : `Pindah ${card.title}`;
  return (
    <Modal labelledBy="mv-title" onClose={onClose} className="dlg">
      <form className="dlg-form" onSubmit={submit}>
        <DialogHead id="mv-title" title={title} onClose={onClose} />
        <div className="dlg-body">
        <p className="small muted" style={{ margin: 0 }}>Sekarang di <strong style={{ color: "var(--zinc-900)" }}>{cur?.name}</strong></p>
        {!presetColumnId && (
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
            <legend className="sr-only">Pindah ke kolom</legend>
            {board.columns.map((c, i) => (c.id === card.columnId ? null : option(c, i)))}
          </fieldset>
        )}
        {closing && (
          <div className="mv-closing">
            <span className="small"><strong>{CLOSED[kind].label}</strong> · {CLOSED[kind].note}</span>
            <button type="button" className="link-btn small" onClick={() => setPick(nextId || board.columns.find((c) => c.id !== card.columnId)?.id)}>Batal menutup</button>
          </div>
        )}
        {blockers.length > 0 && (
          <div className="mv-block" role="alert">
            <strong className="small mv-block-title"><Lock size={14} aria-hidden="true" /> {blockers.length} subtask di {blockStages.length === 1 && blockStages[0] === cur?.name ? "tahap ini" : `tahap ${blockStages.join(", ")}`} belum selesai</strong>
            {finishAll && <span className="small muted">Selesaikan atau hapus dulu, atau tekan Tandai selesai dan pindah bila semuanya memang sudah selesai.</span>}
            <ul className="mv-block-list">
              {blockers.map((s) => {
                const here = canCheckSubtask(board, card, s);
                const stage = board.columns.find((c) => c.id === s.columnId)?.name;
                return (
                  <li key={s.id}>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="small">{s.title}</span>
                      <span className="small muted"> {s.pic || ""}{stage !== cur?.name ? ` · ${stage}` : ""}{here ? "" : " · tahap depan, hapus bila tidak dipakai"}</span>
                    </span>
                    {here && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run(() => updateSubtask(card, s, { done: true }), "Subtask selesai.")}>Selesai</button>}
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setDelSub(s)}>Hapus</button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {!presetColumnId && !closing && (
          <p className="small muted" style={{ margin: 0 }}>
            Atau tutup kartu: {Object.entries(CLOSED).map(([k, v], i) => <React.Fragment key={k}>{i > 0 && " · "}<button type="button" className="link-btn mv-close-link" onClick={() => setPick(`close:${k}`)}>{v.label}</button></React.Fragment>)} (alasan wajib)
          </p>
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
        </div>
        <div className="modal-actions dlg-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" style={closing ? { background: "#334155", borderColor: "#334155" } : undefined} disabled={busy || (!col && !closing) || (blockers.length > 0 && !finishAll)}>
            {closing ? `Tutup kartu: ${CLOSED[kind].label}` : finishAll ? "Tandai selesai dan pindah" : col ? `Pindah ke ${col.name}` : "Simpan"}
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
    <Modal labelledBy="hp-title" onClose={onClose} className="dlg">
      <form className="dlg-form" onSubmit={submit}>
        <DialogHead id="hp-title" title="Minta bantuan tim lain" onClose={onClose} />
        <div className="dlg-body">
        <p className="small muted" style={{ margin: 0 }}>Untuk kartu <strong style={{ color: "var(--zinc-900)" }}>{card.title}</strong></p>
        <div className="field">
          <label className="label" htmlFor="hp-target">Ke tim</label>
          <Select id="hp-target" className="select" value={f.target} onChange={set("target")}>
            {targets.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
        </div>
        {design ? (
          <p className="small muted" style={{ margin: 0 }}>
            Bantuan ke Tim Desain memakai formulir request desain; isian nama dan divisi terisi otomatis. Status dan hasilnya tercatat di kartu ini.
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
        </div>
        <div className="modal-actions dlg-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{design && <ArrowRight size={16} aria-hidden="true" />}{design ? "Isi form request desain" : "Kirim permintaan"}</button>
        </div>
      </form>
    </Modal>
  );
}
