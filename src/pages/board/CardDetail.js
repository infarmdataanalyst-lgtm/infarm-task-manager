// Pop-up detail kartu board umum: info, subtask (PIC + deadline) per kelompok kolom, bantuan tim lain, komentar, riwayat,
// dan aksi (tandai tertahan, tutup kartu, pindah). Tampilan sama dengan pop-up detail task Desain.

import React, { useEffect, useState } from "react";
import { Hand, MessageSquare, Pencil, Plus, Trash2, X } from "lucide-react";
import { Avatar, Modal } from "../../components/ui";
import { daysBetween, fmtDateTime, fmtDay, fmtDayShort } from "../../lib/dates";
import { CLOSED, columnOf, describeHistory, GROUPS, HELP_STATUS, isSubtaskLate, isSubtaskToday } from "../../data/boardModel";
import { addComment, addSubtask, deleteSubtask, helpStatus, moveCard, reopenCard, updateSubtask } from "../../data/boardStore";
import { CloseDialog, HelpDialog, MoveDialog } from "./CardDialogs";

function SubtaskRow({ card, s, canEdit, colorOf, run, busy }) {
  const late = isSubtaskLate(s);
  return (
    <li className="bd-sub">
      <input type="checkbox" className="checkbox" checked={s.done} disabled={!canEdit || busy} aria-label={`Selesai: ${s.title}`}
        onChange={(e) => run(() => updateSubtask(card, s, { done: e.target.checked }))} />
      <span className={`grow ${s.done ? "done" : ""}`}>{s.title}</span>
      <span className="row small" style={{ gap: 6, flexWrap: "nowrap", minWidth: 110 }}>
        {s.pic ? <><Avatar name={s.pic} color={colorOf(s.pic)} size={20} />{s.pic}</> : <span className="muted">Tanpa PIC</span>}
      </span>
      <span style={{ minWidth: 96 }}>
        {late ? <span className="badge badge-late">Lewat {daysBetween(s.dueDate, new Date())} hari</span>
          : isSubtaskToday(s) ? <span className="badge" style={{ background: "var(--amber-50)", color: "var(--amber-800)" }}>Hari ini</span>
          : <span className="small muted">{s.dueDate ? fmtDayShort(s.dueDate) : "–"}</span>}
      </span>
      {canEdit && (
        <button type="button" className="icon-btn" aria-label={`Hapus subtask ${s.title}`} disabled={busy} onClick={() => run(() => deleteSubtask(card, s), "Subtask dihapus.")}>
          <Trash2 size={14} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

function AddSubtask({ board, card, people, run, busy }) {
  const blank = () => ({ title: "", pic: card.pic || "", dueDate: "", columnId: card.columnId });
  const [f, setF] = useState(blank);
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}><Plus size={14} aria-hidden="true" /> Subtask</button>;
  const submit = async (e) => {
    e.preventDefault();
    if (await run(() => addSubtask(card, f), "Subtask ditambahkan.")) setF(blank());
  };
  return (
    <form className="bd-addsub" onSubmit={submit}>
      <label className="sr-only" htmlFor="as-title">Nama subtask</label>
      <input id="as-title" className="input" required autoFocus placeholder="Nama subtask" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <label className="sr-only" htmlFor="as-pic">PIC</label>
      <select id="as-pic" className="select" value={f.pic} onChange={(e) => setF({ ...f, pic: e.target.value })}>
        <option value="">Tanpa PIC</option>
        {people.map((p) => <option key={p.email} value={p.name}>{p.name}</option>)}
      </select>
      <label className="sr-only" htmlFor="as-due">Deadline</label>
      <input id="as-due" className="input" type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
      <label className="sr-only" htmlFor="as-col">Kelompok</label>
      <select id="as-col" className="select" value={f.columnId || ""} onChange={(e) => setF({ ...f, columnId: e.target.value })}>
        {board.columns.filter((c) => c.group === "berjalan").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        <option value="">Tanpa kelompok</option>
      </select>
      <span className="row" style={{ gap: 6 }}>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Tambah</button>
        <button type="button" className="btn btn-neutral btn-sm" onClick={() => setOpen(false)}>Tutup</button>
      </span>
    </form>
  );
}

export default function CardDetail({ board, boards, card, access, people, colorOf, run, busy, onClose, onEdit }) {
  const canEdit = access === "edit" && !card.closed;
  const canComment = access === "edit" || access === "comment";
  const col = columnOf(board, card);
  const [dialog, setDialog] = useState(null); // move | hold | close | help
  const [help, setHelp] = useState([]);
  const [comment, setComment] = useState("");
  const [openGroups, setOpenGroups] = useState({});
  useEffect(() => {
    let alive = true;
    helpStatus([card.id]).then((h) => alive && setHelp(h)).catch(() => {});
    return () => { alive = false; };
  }, [card.id, card.history.length]);

  const groups = [...board.columns.filter((c) => card.subtasks.some((s) => s.columnId === c.id)).map((c) => ({ id: c.id, name: c.name })),
    ...(card.subtasks.some((s) => !s.columnId || !board.columns.some((c) => c.id === s.columnId)) ? [{ id: null, name: "Tanpa kelompok" }] : [])];
  const subsOf = (g) => card.subtasks.filter((s) => (g.id ? s.columnId === g.id : !s.columnId || !board.columns.some((c) => c.id === s.columnId)));
  const isOpen = (g) => openGroups[g.id] ?? (g.id === card.columnId || subsOf(g).some((s) => !s.done && (isSubtaskLate(s) || g.id === card.columnId)));
  const doneN = card.subtasks.filter((s) => s.done).length;
  const lateN = card.subtasks.filter(isSubtaskLate).length;
  const hold = board.columns.find((c) => c.group === "tertahan");
  const order = board.columns.filter((c) => c.group !== "tertahan");
  const next = col?.group === "tertahan" ? null : order[order.findIndex((c) => c.id === card.columnId) + 1];
  const lastBeforeHold = col?.group === "tertahan" ? board.columns.find((c) => c.id === card.history.find((h) => h.action === "dipindah" && h.detail.to_id === card.columnId)?.detail?.from_id) : null;
  const sendComment = async (e) => {
    e.preventDefault();
    if (await run(() => addComment(card, comment), "Komentar terkirim.")) setComment("");
  };

  return (
    <Modal labelledBy="cd-title" onClose={() => !dialog && onClose()} className="bd-modal">
      <div className="stack-lg">
        <div className="row" style={{ alignItems: "flex-start", gap: 12, flexWrap: "nowrap" }}>
          <div className="grow stack" style={{ gap: 6 }}>
            <span className="row" style={{ gap: 6 }}>
              <span className="tag" style={{ background: "var(--zinc-100)", color: "var(--zinc-700)" }}>{col?.name}</span>
              {card.closed ? <span className={`cond-badge cond-${card.closed === "gagal" ? "gagal" : "batal"}`}>{CLOSED[card.closed].label}</span>
                : <span className="cond-badge" style={{ background: "#fff", border: `1px solid ${GROUPS[col?.group]?.dot}`, color: GROUPS[col?.group]?.dot }}>{GROUPS[col?.group]?.label}</span>}
              {lateN > 0 && <span className="badge badge-late">{lateN} subtask terlambat</span>}
            </span>
            <h2 id="cd-title" className="h-page" style={{ margin: 0, fontSize: 20 }}>{card.title}</h2>
          </div>
          <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
            {canEdit && <button type="button" className="icon-btn icon-btn-edit" aria-label="Ubah kartu" onClick={onEdit}><Pencil size={16} aria-hidden="true" /></button>}
            <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}><X size={16} aria-hidden="true" /></button>
          </span>
        </div>

        <div className="bd-info">
          <div><span>Kategori</span><strong>{card.category || "-"}</strong></div>
          <div><span>Diminta oleh</span><strong>{card.requestedBy || "-"}</strong></div>
          <div><span>PIC</span><strong>{card.pic || "Belum ditentukan"}</strong></div>
          <div><span>Target</span><strong>{card.targetDate ? fmtDay(card.targetDate) : "-"}</strong></div>
          <div><span>Di kolom ini</span><strong>{card.columnSince ? `${Math.max(0, daysBetween(card.columnSince, new Date()))} hari` : "-"}</strong></div>
        </div>
        {card.closed && <div className="pd-banner b-batal"><strong>{CLOSED[card.closed].label} {fmtDateTime(card.closedAt)}.</strong> {card.closedReason}</div>}
        {!card.closed && col?.group === "tertahan" && <div className="pd-banner b-tertahan"><strong>Tertahan sejak {fmtDay(card.columnSince?.slice(0, 10))}.</strong> {card.holdReason}</div>}
        {card.description && <p style={{ margin: 0, whiteSpace: "pre-line" }}>{card.description}</p>}

        <div className="bd-detail-grid">
          <section className="stack" aria-labelledby="cd-subs" style={{ minWidth: 0 }}>
            <div className="row-between">
              <h3 id="cd-subs" className="h-section">Subtask ({doneN}/{card.subtasks.length})</h3>
              {canEdit && <AddSubtask board={board} card={card} people={people} run={run} busy={busy} />}
            </div>
            {card.subtasks.length === 0 && <p className="muted small" style={{ margin: 0 }}>Belum ada subtask. Pecah pekerjaan kartu ini menjadi langkah dengan PIC dan deadline.</p>}
            {groups.map((g) => {
              const subs = subsOf(g);
              const open = isOpen(g);
              return (
                <div key={g.id || "none"} className="bd-group">
                  <button type="button" className="bd-group-head" aria-expanded={open} onClick={() => setOpenGroups({ ...openGroups, [g.id]: !open })}>
                    <strong>{open ? "▾" : "▸"} {g.name}</strong>
                    <span className="small muted">{subs.filter((s) => s.done).length}/{subs.length}{g.id === card.columnId ? " · kolom sekarang" : ""}</span>
                  </button>
                  {open && <ul className="bd-subs">{subs.map((s) => <SubtaskRow key={s.id} card={card} s={s} canEdit={canEdit} colorOf={colorOf} run={run} busy={busy} />)}</ul>}
                </div>
              );
            })}
            <h3 className="h-section" style={{ marginTop: 8 }}>Riwayat</h3>
            <ol className="bd-history">
              {card.history.slice(0, 12).map((h) => (
                <li key={h.id}><Avatar name={h.actorName || "?"} color={colorOf(h.actorName)} size={18} /> <strong>{h.actorName || "sistem"}</strong> {describeHistory(h)} <span className="muted">· {fmtDateTime(h.createdAt)}</span></li>
              ))}
              {card.history.length > 12 && <li className="muted">+{card.history.length - 12} riwayat lebih lama</li>}
            </ol>
          </section>

          <aside className="stack" style={{ minWidth: 0 }}>
            {(board.features?.bantuan || help.length > 0) && (
              <section className="bd-help stack" aria-labelledby="cd-help">
                <h3 id="cd-help" className="h-section row" style={{ gap: 6, color: "var(--brand-soil)" }}><Hand size={16} aria-hidden="true" /> Bantuan tim lain</h3>
                {help.length === 0 && <p className="small muted" style={{ margin: 0 }}>Belum ada permintaan bantuan.</p>}
                {help.map((h) => (
                  <div key={h.id} className="bd-help-item">
                    <strong className="small">{h.title}</strong>
                    <span className="small row" style={{ gap: 6 }}>
                      {h.target === "desain" ? "Tim Desain" : h.target} ·
                      <span className="cond-badge" style={{ background: h.group === "selesai" ? "var(--brand-primary)" : "var(--brand-surface)", color: h.group === "selesai" ? "#fff" : "var(--brand-primary)" }}>{HELP_STATUS[h.status] || h.status}</span>
                    </span>
                    <span className="small muted">{h.pic ? `PIC ${h.pic}` : "Belum diambil"}{h.dueDate ? ` · deadline ${fmtDayShort(h.dueDate)}` : ""}</span>
                  </div>
                ))}
                {canEdit && board.features?.bantuan && <button type="button" className="btn btn-secondary" onClick={() => setDialog("help")}><Plus size={15} aria-hidden="true" /> Minta bantuan tim lain</button>}
              </section>
            )}
            <section className="bd-comments stack" aria-labelledby="cd-com">
              <h3 id="cd-com" className="h-section row" style={{ gap: 6 }}><MessageSquare size={16} aria-hidden="true" /> Komentar &amp; feedback ({card.comments.length})</h3>
              {card.comments.map((m) => (
                <div key={m.id} className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
                  <Avatar name={m.authorName || "?"} color={colorOf(m.authorName)} size={26} />
                  <div className="stack" style={{ gap: 2 }}>
                    <span className="small"><strong>{m.authorName}</strong> <span className="muted">· {fmtDateTime(m.createdAt)}</span></span>
                    <span style={{ whiteSpace: "pre-line" }}>{m.body}</span>
                  </div>
                </div>
              ))}
              {canComment && (
                <form className="stack" style={{ gap: 6 }} onSubmit={sendComment}>
                  <label className="sr-only" htmlFor="cd-com-in">Tulis komentar</label>
                  <textarea id="cd-com-in" className="textarea" rows={2} placeholder="Tulis komentar atau feedback" value={comment} onChange={(e) => setComment(e.target.value)} />
                  <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: "flex-end" }} disabled={busy || !comment.trim()}>Kirim</button>
                </form>
              )}
            </section>
          </aside>
        </div>

        {access === "edit" && (
          <div className="bd-actions">
            {card.closed ? (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(() => reopenCard(card), "Kartu dibuka lagi.")}>Buka lagi kartu</button>
            ) : (
              <>
                <span className="row" style={{ gap: 8 }}>
                  {hold && col?.group !== "tertahan" && <button type="button" className="btn btn-neutral" style={{ color: "#c2410c" }} onClick={() => setDialog("hold")}>Tandai tertahan</button>}
                  <button type="button" className="btn btn-neutral" onClick={() => setDialog("close")}>Tutup kartu…</button>
                </span>
                <span className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setDialog("move")}>Pindah ke…</button>
                  {lastBeforeHold && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => moveCard(card, lastBeforeHold), `Dilanjutkan di ${lastBeforeHold.name}.`)}>Lanjutkan di {lastBeforeHold.name}</button>}
                  {next && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => moveCard(card, next), `Dipindah ke ${next.name}.`)}>Pindah ke {next.name}</button>}
                </span>
              </>
            )}
          </div>
        )}
      </div>
      {dialog === "move" && <MoveDialog board={board} card={card} run={run} busy={busy} onClose={() => setDialog(null)} />}
      {dialog === "hold" && <MoveDialog board={board} card={card} presetColumnId={hold.id} run={run} busy={busy} onClose={() => setDialog(null)} />}
      {dialog === "close" && <CloseDialog card={card} run={run} busy={busy} onClose={() => setDialog(null)} />}
      {dialog === "help" && <HelpDialog board={board} boards={boards} card={card} run={run} busy={busy} onClose={() => setDialog(null)} />}
    </Modal>
  );
}
