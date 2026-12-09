// Pop-up detail kartu board umum: info, subtask (PIC + deadline) per kelompok kolom, bantuan tim lain, komentar, riwayat,
// dan aksi (tandai tertahan, tutup kartu, pindah). Tampilan sama dengan pop-up detail task Desain.

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Hand, MessageSquare, Pencil, Plus, Trash2, X } from "lucide-react";
import { Avatar, Modal } from "../../components/ui";
import { daysBetween, fmtDateTime, fmtDay, fmtDayShort } from "../../lib/dates";
import { CLOSED, columnOf, describeHistory, GROUPS, HELP_STATUS, isPastPlan, isSubtaskLate, isSubtaskToday, planOf } from "../../data/boardModel";
import { addComment, addSubtask, deleteSubtask, helpStatus, moveCard, reopenCard, setCardGuests, updateStagePlan, updateSubtask } from "../../data/boardStore";
import { CloseDialog, HelpDialog, MoveDialog } from "./CardDialogs";
import { DateInput, Select } from "../../components/Controls";

// Rentang tanggal singkat, mis. "2–6 Des" atau "28 Nov – 3 Des".
export function fmtRange(start, end) {
  if (!start) return end ? fmtDayShort(end) : "";
  if (!end) return `mulai ${fmtDayShort(start)}`;
  const a = new Date(`${start}T00:00:00`);
  const b = new Date(`${end}T00:00:00`);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${fmtDayShort(end)}`;
  return `${fmtDayShort(start)} – ${fmtDayShort(end)}`;
}

function SubtaskRow({ board, card, s, canEdit, people, colorOf, run, busy }) {
  const late = isSubtaskLate(s);
  const [edit, setEdit] = useState(null);
  if (edit) {
    const save = async (e) => {
      e.preventDefault();
      if (await run(() => updateSubtask(card, s, edit), "Subtask diperbarui.")) setEdit(null);
    };
    return (
      <li className="bd-sub-edit">
        <form className="bd-subform" onSubmit={save}>
          <label className="field"><span className="label">Subtask</span>
            <input className="input" required autoFocus value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
          <label className="field"><span className="label">PIC</span>
            <Select className="select" value={edit.pic || ""} onChange={(e) => setEdit({ ...edit, pic: e.target.value })}>
              <option value="">Tanpa PIC</option>
              {people.map((p) => <option key={p.email} value={p.name}>{p.name}</option>)}
              {edit.pic && !people.some((p) => p.name === edit.pic) && <option value={edit.pic}>{edit.pic}</option>}
            </Select></label>
          <label className="field"><span className="label">Tahap</span>
            <Select className="select" value={edit.columnId || ""} onChange={(e) => setEdit({ ...edit, columnId: e.target.value })}>
              {board.columns.filter((c) => c.group !== "tertahan").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="">Tanpa kelompok</option>
            </Select></label>
          <label className="field"><span className="label">Mulai <span className="muted" style={{ fontWeight: 400 }}>(opsional)</span></span>
            <DateInput className="input" value={edit.startDate || ""} max={edit.dueDate || undefined} onChange={(e) => setEdit({ ...edit, startDate: e.target.value })} /></label>
          <label className="field"><span className="label">Deadline</span>
            <DateInput className="input" value={edit.dueDate || ""} min={edit.startDate || undefined} onChange={(e) => setEdit({ ...edit, dueDate: e.target.value })} /></label>
          <div className="bd-subform-foot">
            <span className="small muted">Isi Mulai bila ingin tampil sebagai rentang di Timeline dan Kalender. Kosongkan bila cukup deadline saja.</span>
            <span className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-neutral btn-sm" onClick={() => setEdit(null)}>Batal</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Simpan</button>
            </span>
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="bd-sub">
      <input type="checkbox" className="checkbox" checked={s.done} disabled={!canEdit || busy} aria-label={`Selesai: ${s.title}`}
        onChange={(e) => run(() => updateSubtask(card, s, { done: e.target.checked }))} />
      <span className={`grow ${s.done ? "done" : ""}`}>{s.title}</span>
      <span className="row small" style={{ gap: 6, flexWrap: "nowrap", minWidth: 110 }}>
        {s.pic ? <><Avatar name={s.pic} color={colorOf(s.pic)} size={20} />{s.pic}</> : <span className="muted">Tanpa PIC</span>}
      </span>
      <span className="stack" style={{ minWidth: 104, gap: 1 }}>
        {s.startDate && <span className="small">{fmtRange(s.startDate, s.dueDate)}</span>}
        {late ? <span className="badge badge-late">Lewat {daysBetween(s.dueDate, new Date())} hari</span>
          : isSubtaskToday(s) ? <span className="badge" style={{ background: "var(--amber-50)", color: "var(--amber-800)" }}>Hari ini</span>
          : <span className="small muted">{s.dueDate ? `${s.startDate ? "deadline " : ""}${fmtDayShort(s.dueDate)}` : "belum dijadwalkan"}</span>}
      </span>
      {canEdit && (
        <span className="row" style={{ gap: 2, flexWrap: "nowrap" }}>
          <button type="button" className="icon-btn icon-btn-plain" aria-label={`Ubah subtask ${s.title}`} disabled={busy}
            onClick={() => setEdit({ title: s.title, pic: s.pic || "", columnId: s.columnId || "", startDate: s.startDate || "", dueDate: s.dueDate || "" })}>
            <Pencil size={14} aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn icon-btn-plain" aria-label={`Hapus subtask ${s.title}`} disabled={busy} onClick={() => run(() => deleteSubtask(card, s), "Subtask dihapus.")}>
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </span>
      )}
    </li>
  );
}

// Rencana tahap (opsional, tidak mengikat): mulai dan selesai tiap kolom selain Tertahan.
function StagePlanDialog({ board, card, run, busy, onClose }) {
  const cols = board.columns.filter((c) => c.group !== "tertahan");
  const [plan, setPlan] = useState(() => Object.fromEntries(cols.map((c) => [c.id, { start: card.stagePlan?.[c.id]?.start || "", end: card.stagePlan?.[c.id]?.end || "" }])));
  const set = (id, k, v) => setPlan({ ...plan, [id]: { ...plan[id], [k]: v } });
  const save = async (e) => {
    e.preventDefault();
    if (await run(() => updateStagePlan(card, plan), "Rencana tahap disimpan.")) onClose();
  };
  return (
    <Modal labelledBy="sp-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={save}>
        <div>
          <h2 id="sp-title" className="h-section">Rencana tahap: {card.title}</h2>
          <p className="small muted" style={{ margin: "4px 0 0" }}>Semua tanggal opsional. Isi hanya tanggal selesai bila cukup tenggatnya saja. Kolom Tertahan tidak punya rencana.</p>
        </div>
        <div className="sp-grid">
          <span className="small muted">Tahap</span><span className="small muted">Mulai</span><span className="small muted">Selesai</span>
          {cols.map((c) => (
            <React.Fragment key={c.id}>
              <strong className="small" style={{ alignSelf: "center" }}><span className="dot" style={{ background: GROUPS[c.group]?.dot }} aria-hidden="true" /> {c.name}</strong>
              <DateInput className="input" aria-label={`Mulai ${c.name}`} value={plan[c.id].start} max={plan[c.id].end || undefined} onChange={(e) => set(c.id, "start", e.target.value)} />
              <DateInput className="input" aria-label={`Selesai ${c.name}`} value={plan[c.id].end} min={plan[c.id].start || undefined} onChange={(e) => set(c.id, "end", e.target.value)} />
            </React.Fragment>
          ))}
        </div>
        <p className="small" style={{ margin: 0, background: "var(--amber-50)", color: "var(--amber-800)", padding: "8px 10px", borderRadius: 8 }}>
          Rencana tidak mengikat: kartu tetap bisa dipindah kapan saja. Bila lewat rencana, kartu diberi tanda "lewat rencana", bukan terlambat.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Simpan rencana</button>
        </div>
      </form>
    </Modal>
  );
}

function AddSubtask({ board, card, people, run, busy }) {
  const blank = () => ({ title: "", pic: card.pic || "", startDate: "", dueDate: "", columnId: card.columnId });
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
      <Select id="as-pic" className="select" value={f.pic} onChange={(e) => setF({ ...f, pic: e.target.value })}>
        <option value="">Tanpa PIC</option>
        {people.map((p) => <option key={p.email} value={p.name}>{p.name}</option>)}
      </Select>
      <label className="sr-only" htmlFor="as-start">Mulai (opsional)</label>
      <DateInput id="as-start" className="input" title="Mulai (opsional)" value={f.startDate} max={f.dueDate || undefined} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
      <label className="sr-only" htmlFor="as-due">Deadline</label>
      <DateInput id="as-due" className="input" title="Deadline" value={f.dueDate} min={f.startDate || undefined} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
      <label className="sr-only" htmlFor="as-col">Kelompok</label>
      <Select id="as-col" className="select" value={f.columnId || ""} onChange={(e) => setF({ ...f, columnId: e.target.value })}>
        {board.columns.filter((c) => c.group === "berjalan").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        <option value="">Tanpa kelompok</option>
      </Select>
      <span className="row" style={{ gap: 6 }}>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Tambah</button>
        <button type="button" className="btn btn-neutral btn-sm" onClick={() => setOpen(false)}>Tutup</button>
      </span>
    </form>
  );
}

// Tamu kartu: tamu board hanya melihat kartu yang terkait; di sini anggota mengundang tamu ke kartu ini.
function GuestPanel({ card, guestPeople, canEdit, colorOf, run, busy }) {
  const [pick, setPick] = useState("");
  const invited = guestPeople.filter((m) => card.guests.includes(m.email));
  const others = card.guests.filter((e) => !guestPeople.some((m) => m.email === e));
  const candidates = guestPeople.filter((m) => !card.guests.includes(m.email));
  if (!guestPeople.length && !card.guests.length) return null;
  return (
    <section className="stack" aria-labelledby="cd-guests" style={{ border: "1px solid var(--zinc-100)", borderRadius: 14, padding: 14, gap: 8 }}>
      <h3 id="cd-guests" className="h-section" style={{ margin: 0 }}>Tamu kartu ini</h3>
      <span className="small muted">Tamu board hanya melihat kartu yang diundang, kartu tempat dia PIC, atau yang pernah dia komentari.</span>
      {invited.map((m) => (
        <span key={m.email} className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <Avatar name={m.name} color={colorOf(m.name)} size={22} /><span className="grow small">{m.name}</span>
          {canEdit && <button type="button" className="icon-btn icon-btn-plain" aria-label={`Keluarkan ${m.name} dari kartu ini`} disabled={busy}
            onClick={() => run(() => setCardGuests(card, card.guests.filter((e) => e !== m.email)), `${m.name} tidak lagi melihat kartu ini.`)}><X size={14} aria-hidden="true" /></button>}
        </span>
      ))}
      {others.map((e) => <span key={e} className="small muted">{e}</span>)}
      {!invited.length && !others.length && <span className="small muted">Belum ada tamu yang diundang.</span>}
      {canEdit && candidates.length > 0 && (
        <form className="row" style={{ gap: 6, flexWrap: "nowrap" }} onSubmit={async (e) => { e.preventDefault(); if (pick && await run(() => setCardGuests(card, [...card.guests, pick]), "Tamu diundang ke kartu ini.")) setPick(""); }}>
          <label className="sr-only" htmlFor="cd-guest-pick">Undang tamu</label>
          <Select id="cd-guest-pick" className="select grow" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Undang tamu board…</option>
            {candidates.map((m) => <option key={m.email} value={m.email}>{m.name}</option>)}
          </Select>
          <button type="submit" className="btn btn-secondary btn-sm" disabled={!pick || busy}>Undang</button>
        </form>
      )}
    </section>
  );
}

export default function CardDetail({ board, boards, card, access, people, guestPeople = [], colorOf, run, busy, onClose, onEdit }) {
  const canEdit = access === "edit" && !card.closed;
  const canComment = access === "edit" || access === "comment";
  const col = columnOf(board, card);
  const [dialog, setDialog] = useState(null); // move | hold | close | help
  const [help, setHelp] = useState([]);
  const [comment, setComment] = useState("");
  const [openGroups, setOpenGroups] = useState({});
  const [planOpen, setPlanOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    helpStatus([card.id]).then((h) => alive && setHelp(h)).catch(() => {});
    return () => { alive = false; };
  }, [card.id, card.history.length]);

  const groups = [...board.columns.filter((c) => card.subtasks.some((s) => s.columnId === c.id) || (c.group !== "tertahan" && planOf(card, c.id))).map((c) => ({ id: c.id, name: c.name })),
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
              {isPastPlan(card) && <span className="badge" style={{ background: "var(--amber-50)", color: "var(--amber-800)" }}>Lewat rencana</span>}
            </span>
            <h2 id="cd-title" className="h-page" style={{ margin: 0, fontSize: 20 }}>{card.title}</h2>
            {card.sourceTask && <span className="small muted">Salinan uji coba dari board Desain. <Link to={`/tim/task/${card.sourceTask}`}>Buka task aslinya</Link></span>}
          </div>
          <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
            {canEdit && <button type="button" className="icon-btn icon-btn-edit" aria-label="Ubah kartu" onClick={onEdit}><Pencil size={16} aria-hidden="true" /></button>}
            <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}><X size={16} aria-hidden="true" /></button>
          </span>
        </div>

        <div className="bd-info">
          <div><span>Kategori</span><strong>{card.category || "-"}</strong></div>
          <div><span>PIC</span><strong>{card.pic || "Belum ditentukan"}</strong></div>
          <div><span>Target</span><strong>{card.targetDate ? fmtDay(card.targetDate) : "-"}</strong></div>
          <div><span>Di kolom ini</span><strong>{card.columnSince ? `${Math.max(0, daysBetween(card.columnSince, new Date()))} hari` : "-"}{planOf(card, card.columnId)?.end ? ` · rencana sampai ${fmtDayShort(planOf(card, card.columnId).end)}` : ""}</strong></div>
        </div>
        {card.closed && <div className="pd-banner b-batal"><strong>{CLOSED[card.closed].label} {fmtDateTime(card.closedAt)}.</strong> {card.closedReason}</div>}
        {!card.closed && col?.group === "tertahan" && <div className="pd-banner b-tertahan"><strong>Tertahan sejak {fmtDay(card.columnSince?.slice(0, 10))}.</strong> {card.holdReason}</div>}
        {card.description && <p style={{ margin: 0, whiteSpace: "pre-line" }}>{card.description}</p>}

        <div className="bd-detail-grid">
          <section className="stack" aria-labelledby="cd-subs" style={{ minWidth: 0 }}>
            <div className="row-between">
              <h3 id="cd-subs" className="h-section">Subtask ({doneN}/{card.subtasks.length})</h3>
              {canEdit && (
                <span className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn btn-neutral btn-sm" onClick={() => setPlanOpen(true)}><CalendarDays size={14} aria-hidden="true" /> Rencana tahap</button>
                  <AddSubtask board={board} card={card} people={people} run={run} busy={busy} />
                </span>
              )}
            </div>
            {card.subtasks.length === 0 && <p className="muted small" style={{ margin: 0 }}>Belum ada subtask. Pecah pekerjaan kartu ini menjadi langkah dengan PIC dan deadline.</p>}
            {groups.map((g) => {
              const subs = subsOf(g);
              const open = isOpen(g);
              return (
                <div key={g.id || "none"} className="bd-group">
                  <button type="button" className="bd-group-head" aria-expanded={open} onClick={() => setOpenGroups({ ...openGroups, [g.id]: !open })}>
                    <span className="row" style={{ gap: 8 }}>
                      <strong>{open ? "▾" : "▸"} {g.name}</strong>
                      {g.id && planOf(card, g.id) && <span className="bd-plan-chip"><CalendarDays size={12} aria-hidden="true" /> {fmtRange(planOf(card, g.id).start, planOf(card, g.id).end)}</span>}
                    </span>
                    <span className="small muted">{subs.filter((s) => s.done).length}/{subs.length}{g.id === card.columnId ? " · kolom sekarang" : ""}</span>
                  </button>
                  {open && <ul className="bd-subs">{subs.map((s) => <SubtaskRow key={s.id} board={board} card={card} s={s} canEdit={canEdit} people={people} colorOf={colorOf} run={run} busy={busy} />)}</ul>}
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
            <GuestPanel card={card} guestPeople={guestPeople} canEdit={canEdit} colorOf={colorOf} run={run} busy={busy} />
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
      {planOpen && <StagePlanDialog board={board} card={card} run={run} busy={busy} onClose={() => setPlanOpen(false)} />}
      {dialog === "move" && <MoveDialog board={board} card={card} run={run} busy={busy} onClose={() => setDialog(null)} />}
      {dialog === "hold" && <MoveDialog board={board} card={card} presetColumnId={hold.id} run={run} busy={busy} onClose={() => setDialog(null)} />}
      {dialog === "close" && <CloseDialog card={card} run={run} busy={busy} onClose={() => setDialog(null)} />}
      {dialog === "help" && <HelpDialog board={board} boards={boards} card={card} run={run} busy={busy} onClose={() => setDialog(null)} />}
    </Modal>
  );
}
