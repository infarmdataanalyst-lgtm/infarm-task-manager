// Pop-up detail kartu board umum, mengikuti pola pop-up task Desain (9 Des 2026, mockup Page 4):
// kepala diam (label, judul, Ubah/Hapus/Tutup), isi satu kolom (info, waktu di tiap kolom, deskripsi, subtask, tamu, bantuan,
// komentar, riwayat), kaki diam dua tombol (Pindah ke… + aksi utama). Tertahan dan Tutup kartu ada di dialog Pindah ke….

import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeftRight, ArrowRight, CalendarDays, Check, ChevronDown, ChevronRight, ExternalLink, Hand, Lock, Link as LinkIcon, Pencil, Play, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { AttachmentList, Avatar, InactiveTag, isInactiveName, LinkList, Modal, nameLabel } from "../../components/ui";
import { TourButton } from "../../components/Tour";
import { daysBetween, fmtDateTime, fmtDay, fmtDayShort, parseDay, today } from "../../lib/dates";
import { toYmd } from "../../lib/periods";
import { canCheckSubtask, CLOSED, currentSubtask, moveBlockers, columnOf, columnTimes, describeHistory, fmtSpan, GROUPS, helpStatusText, helpOrigin, isHelpCard, pastPlanBadge, isSubtaskLate, isSubtaskToday, planOf, subtaskStage, usesCategory } from "../../data/boardModel";
import { addComment, addSubtask, archiveCard, deleteSubtask, helpStatus, moveCard, reopenCard, setCardGuests, updateCard, updateStagePlan, updateSubtask } from "../../data/boardStore";
import { HelpDialog, MoveDialog, NoPeopleHint } from "./CardDialogs";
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
          <label className="field"><span className="label">PIC <span className="required">*</span></span>
            <Select className="select" required value={edit.pic || ""} onChange={(e) => setEdit({ ...edit, pic: e.target.value })}>
              <option value="">Pilih PIC…</option>
              {people.map((p) => <option key={p.email} value={p.name}>{p.name}</option>)}
              {edit.pic && !people.some((p) => p.name === edit.pic) && <option value={edit.pic}>{nameLabel(edit.pic)}</option>}
            </Select></label>
          <label className="field"><span className="label">Tahap <span className="required">*</span></span>
            <Select className="select" required value={stageIds(board).includes(edit.columnId) ? edit.columnId : ""} onChange={(e) => setEdit({ ...edit, columnId: e.target.value })}>
              <option value="">Pilih tahap…</option>
              {stageCols(board).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select></label>
          <label className="field"><span className="label">Mulai <span className="muted" style={{ fontWeight: 400 }}>(opsional)</span></span>
            <DateInput className="input" value={edit.startDate || ""} max={edit.dueDate || undefined} onChange={(e) => setEdit({ ...edit, startDate: e.target.value })} /></label>
          <label className="field"><span className="label">Deadline</span>
            <DateInput className="input" value={edit.dueDate || ""} min={edit.startDate || undefined} onChange={(e) => setEdit({ ...edit, dueDate: e.target.value })} /></label>
          <div className="bd-subform-foot">
            <span className="small muted">Isi Mulai bila ingin tampil sebagai rentang di Timeline dan Kalender. Kosongkan bila cukup deadline saja.</span>
            <span className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-neutral btn-sm" onClick={() => setEdit(null)}>Batal</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !stageIds(board).includes(edit.columnId) || !edit.pic}>Simpan</button>
            </span>
          </div>
        </form>
      </li>
    );
  }
  const stageOk = canCheckSubtask(board, card, s);
  const stageName = board.columns.find((c) => c.id === s.columnId)?.name || "";
  return (
    <li className={`bd-sub ${stageOk ? "" : "locked"}`}>
      {/* Tandai selesai bila kartu sudah sampai di tahap subtask ini atau melewatinya (16 Des 2026, mockup kemudahan 4.2 A;
          dulu hanya tepat di tahapnya). Membuka lagi selalu boleh. Alasan centang terkunci tertulis di baris, bukan hanya tooltip. */}
      <input type="checkbox" className="checkbox" checked={s.done} disabled={!canEdit || busy || !stageOk}
        aria-label={stageOk ? `Selesai: ${s.title}` : `${s.title}: kartu belum sampai di tahap ${stageName}`}
        title={stageOk ? undefined : `Bisa ditandai selesai setelah kartu sampai di tahap ${stageName}.`}
        onChange={(e) => run(() => updateSubtask(card, s, { done: e.target.checked }))} />
      <span className="grow stack" style={{ gap: 1 }}>
        <span className={s.done ? "done" : ""}>{s.title}</span>
        {!stageOk && <span className="small bd-sub-lock-note">Bisa dicentang saat kartu di tahap ini</span>}
      </span>
      <span className="row small" style={{ gap: 6, flexWrap: "nowrap", minWidth: 110 }}>
        {s.pic ? <><Avatar name={s.pic} color={colorOf(s.pic)} size={20} />{s.pic}<InactiveTag name={s.pic} /></> : <span className="muted">Tanpa PIC</span>}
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
          Rencana tidak mengikat: kartu tetap bisa dipindahkan kapan saja. Bila lewat rencana, kartu diberi tanda "lewat rencana", bukan terlambat.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Simpan rencana</button>
        </div>
      </form>
    </Modal>
  );
}

// Tambah subtask (9 Des 2026): tahap wajib dipilih dari semua tahap kartu (bukan hanya kolom "berjalan");
// Tertahan bukan tahap kerja. Bawaan = tahap kartu sekarang. Tombol Tambah nonaktif sampai tahap dipilih.
function AddSubtask({ board, card, people, me, run, busy, onClose, stage }) {
  const firstStage = stage && stageIds(board).includes(stage) ? stage : stageIds(board).includes(card.columnId) ? card.columnId : "";
  // 16 Des 2026 (mockup kemudahan 4.5): deadline terisi dari akhir rencana tahap yang dipilih (bila ada); tetap bisa diubah.
  const planEnd = (colId) => planOf(card, colId)?.end || "";
  const blank = () => ({ title: "", pic: card.pic || "", startDate: "", dueDate: planEnd(firstStage), columnId: firstStage });
  const [f, setF] = useState(blank);
  const setStage = (colId) => setF((x) => ({ ...x, columnId: colId, dueDate: !x.dueDate || x.dueDate === planEnd(x.columnId) ? planEnd(colId) : x.dueDate }));
  const fromPlan = !!f.dueDate && f.dueDate === planEnd(f.columnId);
  const stagePlan = planOf(card, f.columnId);
  // 10 Des 2026: PIC juga wajib (padanan subtasks_before: pic_wajib).
  const ok = stageIds(board).includes(f.columnId) && !!f.pic;
  const submit = async (e) => {
    e.preventDefault();
    if (!ok) return;
    if (await run(() => addSubtask(card, f), "Subtask ditambahkan.")) setF(blank());
  };
  return (
    <form className="bd-addsub-card" onSubmit={submit}>
      <strong>Subtask baru</strong>
      <div className="bd-addsub-grid">
        <label className="field"><span className="label">Nama subtask <span className="required">*</span></span>
          <input className="input" required autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label className="field"><span className="label">Tahap <span className="required">*</span></span>
          <Select className="select" required value={f.columnId} onChange={(e) => setStage(e.target.value)}>
            <option value="">Pilih tahap…</option>
            {stageCols(board).map((c) => <option key={c.id} value={c.id}>{c.name}{c.id === card.columnId ? " (tahap sekarang)" : ""}</option>)}
          </Select></label>
        <label className="field"><span className="label">PIC <span className="required">*</span></span>
          <Select className="select" required value={f.pic} onChange={(e) => setF({ ...f, pic: e.target.value })}>
            <option value="">Pilih PIC…</option>
            {people.map((p) => <option key={p.email} value={p.name}>{p.name}</option>)}
          </Select>
          {!people.length && me && <NoPeopleHint me={me} />}</label>
        <label className="field"><span className="label">Mulai <span className="muted" style={{ fontWeight: 400 }}>(opsional)</span></span>
          <DateInput className="input" value={f.startDate} max={f.dueDate || undefined} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></label>
        <label className="field"><span className="label">Deadline</span>
          <DateInput className="input" value={f.dueDate} min={f.startDate || undefined} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></label>
      </div>
      {fromPlan && <span className="small muted">Deadline diisi dari akhir rencana tahap {board.columns.find((c) => c.id === f.columnId)?.name} ({fmtRange(stagePlan.start, stagePlan.end)}). Bisa diubah.</span>}
      <div className="row" style={{ gap: 6 }}>
        {!ok && <span className="small" style={{ color: "var(--amber-800, #92400e)" }}>{!stageIds(board).includes(f.columnId) ? "Pilih tahap dulu: subtask selalu masuk ke salah satu tahap kartu." : "Pilih PIC dulu: setiap subtask punya penanggung jawab."}</span>}
        <span className="grow" />
        <button type="button" className="btn btn-neutral btn-sm" onClick={onClose}>Tutup</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !ok}>Tambah</button>
      </div>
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
    <section className="stack" aria-labelledby="cd-guests" style={{ gap: 8 }}>
      <h3 id="cd-guests" className="cd-h3">Tamu kartu ini</h3>
      <span className="small muted">Tamu board hanya melihat kartu yang diundang, kartu tempat dia PIC, atau yang pernah dia komentari.</span>
      {invited.map((m) => (
        <span key={m.email} className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <Avatar name={m.name} email={m.email} color={colorOf(m.name)} size={22} /><span className="grow small">{m.name}</span>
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

// Tahap untuk subtask = semua kolom kecuali kelompok Tertahan.
const stageCols = (board) => board.columns.filter((c) => c.group !== "tertahan");
const stageIds = (board) => stageCols(board).map((c) => c.id);

// Waktu di tiap kolom: board ≤ 4 kolom = kotak per kolom (sama dengan Desain); > 4 kolom = langkah berurutan (model B, Page 4 nomor 7).
const MAX_BOXES = 4;
function TimeSection({ board, card, col }) {
  const t = columnTimes(board, card);
  const state = card.closed ? "ditutup" : col?.group === "tertahan" ? "tertahan" : col?.group === "selesai" ? "selesai" : "berjalan";
  const totalLabel = card.closed ? "Total sampai ditutup" : col?.group === "selesai" ? `Total sampai ${col.name}` : "Total sampai sekarang";
  const ymd = (iso) => (iso ? toYmd(new Date(iso)) : null);
  if (board.columns.length <= MAX_BOXES) {
    return (
      <section className="stack" aria-label="Waktu di tiap kolom">
        <h3 className="cd-h3">Waktu di tiap kolom · {state}</h3>
        <dl className="time-grid" style={{ gridTemplateColumns: `repeat(${board.columns.length + 1}, minmax(0, 1fr))` }}>
          {board.columns.map((c) => (
            <div key={c.id} className={c.id === card.columnId && !card.closed ? "running" : ""}>
              <dt><span className="dot" style={{ background: GROUPS[c.group]?.dot }} />{c.name}</dt>
              <dd>{t.ms[c.id] ? fmtSpan(t.ms[c.id]) : "-"}</dd>
            </div>
          ))}
          <div className="total"><dt>{totalLabel}</dt><dd>{fmtSpan(t.total)}</dd></div>
        </dl>
        <p className="hint">Waktu kalender (termasuk malam dan akhir pekan), berhenti saat kartu selesai atau ditutup.</p>
      </section>
    );
  }
  const steps = board.columns.filter((c) => c.group !== "tertahan");
  const curId = col?.group === "tertahan" ? t.lastStep : card.columnId;
  const cur = steps.findIndex((c) => c.id === curId);
  return (
    <section className="stack" aria-label="Waktu di tiap kolom">
      <div className="row-between">
        <h3 className="cd-h3">Waktu di tiap kolom · {state}</h3>
        <span className="small"><span className="muted">{totalLabel.replace(/^Total /, "Total ")}</span> <strong>{fmtSpan(t.total)}</strong></span>
      </div>
      <ol className="cd-steps">
        {steps.map((c, i) => {
          const st = i < cur ? "done" : i === cur ? (c.group === "selesai" ? "done" : "now") : "next";
          const r = t.range[c.id];
          const plan = planOf(card, c.id);
          const note = st === "next" ? (plan ? fmtRange(plan.start, plan.end) : "")
            : st === "now" ? (r ? (col?.group === "tertahan" && r.end ? fmtRange(ymd(r.start), ymd(r.end)) : `sejak ${fmtDayShort(ymd(r.last || r.start))}`) : "")
            : c.group === "selesai" && r ? fmtDayShort(ymd(r.start))
            : r ? fmtRange(ymd(r.start), ymd(r.end) || ymd(r.start)) : "";
          const hold = t.holdMs[c.id];
          return (
            <li key={c.id} className={`cd-step ${st}`} aria-current={st === "now" ? "step" : undefined}>
              <span className="cd-step-dot" aria-hidden="true">{st === "done" && i < cur ? <Check size={14} /> : i + 1}</span>
              <span className="cd-step-name">{c.name}</span>
              <strong className="cd-step-val">{c.group === "selesai" && st === "done" ? "selesai" : t.ms[c.id] ? fmtSpan(t.ms[c.id]) : "-"}</strong>
              {note && <span className="cd-step-note">{note}</span>}
              {hold > 0 && <span className="badge cd-step-hold">{col?.group === "tertahan" && c.id === curId ? "Sedang tertahan" : "Tertahan"} {fmtSpan(hold)}</span>}
            </li>
          );
        })}
      </ol>
      <p className="hint">Waktu kalender (termasuk malam dan akhir pekan). Waktu di Tertahan dihitung di tahap tempat kartu berhenti.</p>
    </section>
  );
}

export default function CardDetail({ source = null, board, boards, card, access, people, guestPeople = [], allMembers = [], colorOf, run, busy, onClose, onEdit, me = null, cardReads = null, boardHref = null }) {
  // Penanda baca (9 Des 2026): batas "belum dibaca" diambil saat pop-up dibuka, lalu kartu ditandai dibaca (juga saat ditutup).
  const location = useLocation();
  const navigate = useNavigate();
  // Bantuan ke Tim Desain = form request desain lengkap (9 Des 2026). Tanpa tim tujuan lain: langsung ke form itu.
  const designHelpPath = `/tim/board/${board.slug}/kartu/${card.id}/minta-desain`;
  const otherHelpTargets = boards.some((b) => b.kind !== "desain" && b.id !== board.id && b.features?.bantuan);
  const [seenBefore] = useState(() => cardReads?.readAt(card.id) || null);
  const firstNewRef = useRef(null);
  useEffect(() => {
    cardReads?.mark(card.id);
    return () => cardReads?.mark(card.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);
  const isNewComment = (m) => !!seenBefore && !!me && m.authorEmail !== me.email && m.authorName !== me.name && new Date(m.createdAt) > new Date(seenBefore);
  const newComments = card.comments.filter(isNewComment);
  useEffect(() => {
    if (location.state?.fromNotif && firstNewRef.current) firstNewRef.current.scrollIntoView({ block: "center" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const origin = isHelpCard(card) ? helpOrigin(card.description) : null;
  const [movePreset, setMovePreset] = useState(null);
  const canEdit = access === "edit" && !card.closed;
  const canComment = access === "edit" || access === "comment";
  const col = columnOf(board, card);
  const [dialog, setDialog] = useState(null); // move | help | delete
  const [help, setHelp] = useState([]);
  const [comment, setComment] = useState("");
  const [openGroups, setOpenGroups] = useState({});
  const [planOpen, setPlanOpen] = useState(false);
  const [allHistory, setAllHistory] = useState(false);
  const [allComments, setAllComments] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addStage, setAddStage] = useState(null);
  useEffect(() => {
    let alive = true;
    helpStatus([card.id]).then((h) => alive && setHelp(h)).catch(() => {});
    return () => { alive = false; };
  }, [card.id, card.history.length]);

  // 21.06 (16 Des 2026): tahap sekarang selalu tampil walau belum punya subtask, supaya ada ajakan "Tambah subtask".
  const groups = [...board.columns.filter((c) => card.subtasks.some((s) => s.columnId === c.id) || (c.group !== "tertahan" && (planOf(card, c.id) || (c.id === card.columnId && !card.closed)))).map((c) => ({ id: c.id, name: c.name })),
    ...(card.subtasks.some((s) => !s.columnId || !board.columns.some((c) => c.id === s.columnId)) ? [{ id: null, name: "Tanpa tahap" }] : [])];
  const subsOf = (g) => card.subtasks.filter((s) => (g.id ? s.columnId === g.id : !s.columnId || !board.columns.some((c) => c.id === s.columnId)));
  const isOpen = (g) => openGroups[g.id] ?? (g.id === card.columnId || subsOf(g).some((s) => !s.done && (isSubtaskLate(s) || g.id === card.columnId)));
  const doneN = card.subtasks.filter((s) => s.done).length;
  const lateN = card.subtasks.filter(isSubtaskLate).length;
  const order = board.columns.filter((c) => c.group !== "tertahan");
  const next = col?.group === "tertahan" ? null : order[order.findIndex((c) => c.id === card.columnId) + 1];
  const backId = col?.group === "tertahan"
    ? (card.history.find((h) => h.action === "dipindah" && h.detail.to_id === card.columnId)?.detail?.from_id || columnTimes(board, card).lastStep)
    : null;
  const lastBeforeHold = backId ? board.columns.find((c) => c.id === backId && c.group !== "tertahan") : null;
  const creator = allMembers.find((m) => m.email === card.createdBy)?.name || card.history.find((h) => h.action === "dibuat")?.actorName || card.createdBy || "";
  const otherPics = [...new Set(card.subtasks.map((s) => s.pic).filter((n) => n && n !== card.pic))];
  // 16 Des 2026 (mockup kemudahan 4.1 B): PIC kartu kosong → tampilkan PIC subtask yang berjalan + tombol jadikan PIC kartu.
  const subPic = !card.pic && !card.privateOwner ? (currentSubtask(card, board)?.pic || card.subtasks.find((x) => !x.done && x.pic)?.pic || "") : "";
  // 4.4 A: PIC yang sudah bukan anggota tim tetap tertulis, diberi tanda dan ajakan mengganti (akun nonaktif sudah punya tanda sendiri).
  const picOutside = !!card.pic && !card.privateOwner && !card.closed && !isInactiveName(card.pic) && !people.some((p) => p.name === card.pic);
  const plan = planOf(card, card.columnId);
  const targetLate = !!card.targetDate && !card.closed && col?.group !== "selesai" && parseDay(card.targetDate) < today();
  const history = allHistory ? card.history : card.history.slice(0, 12);
  // Komentar (9 Des 2026 sore): tampil 3 terbaru (ditambah semua yang belum dibaca); komentar lama lewat tombol.
  const COMMENT_PREVIEW = 3;
  const commentLimit = Math.max(COMMENT_PREVIEW, newComments.length);
  const shownComments = allComments ? card.comments : card.comments.slice(-commentLimit);
  const hiddenComments = card.comments.length - shownComments.length;
  const sendComment = async (e) => {
    e.preventDefault();
    if (await run(() => addComment(card, comment), "Komentar terkirim.")) setComment("");
  };

  return (
    <>
    <Modal labelledBy="cd-title" onClose={() => !dialog && !planOpen && onClose()} className="detail">
      <div className="detail-head">
        <div className="detail-topline">
          {card.privateOwner && <span className="tag priv-tag">Pribadi</span>}
          <span className="tag" style={{ background: "var(--zinc-100)", color: "var(--zinc-700)" }}>{col?.name}</span>
          {card.closed ? <span className={`cond-badge cond-${card.closed === "gagal" ? "gagal" : "batal"}`}>{CLOSED[card.closed].label}</span>
            : GROUPS[col?.group]?.label !== col?.name && <span className="cond-badge" style={{ background: "#fff", border: `1px solid ${GROUPS[col?.group]?.dot}`, color: GROUPS[col?.group]?.dot }}>{GROUPS[col?.group]?.label}</span>}
          {card.targetDate && <span className={`tag ${targetLate ? "tag-due late" : "tag-due"}`} style={{ marginLeft: 0 }}>Target {fmtDay(card.targetDate)}</span>}
          {lateN > 0 && <span className="badge badge-late">{lateN} subtask terlambat</span>}
          {pastPlanBadge(board, card) && <span className="badge badge-plan" title={pastPlanBadge(board, card).title}>{pastPlanBadge(board, card).label}</span>}
          <div className="detail-icons">
            <TourButton tourKey="kartu" />
            {canEdit && <button type="button" className="icon-btn icon-btn-edit" aria-label="Ubah kartu" title="Ubah" onClick={onEdit}><Pencil size={17} /></button>}
            {access === "edit" && <button type="button" className="icon-btn icon-btn-delete" aria-label="Hapus kartu" title="Hapus" onClick={() => setDialog("delete")}><Trash2 size={17} /></button>}
            <button type="button" className="icon-btn icon-btn-close" aria-label="Tutup" title="Tutup" onClick={onClose}><X size={18} /></button>
          </div>
        </div>
        <h2 id="cd-title" style={{ fontSize: 18, fontWeight: 700 }}>{card.title}</h2>
        <p className="muted">{[usesCategory(board) || card.category ? card.category || "Tanpa kategori" : null, creator ? `dibuat ${creator}` : null, fmtDateTime(card.createdAt)].filter(Boolean).join(" · ")}</p>
        {/* Dibuka dari Tugas saya (12 Des 2026, catatan uji F3): pop-up tetap di halaman itu, board-nya lewat tautan ini. */}
        {boardHref && <Link to={boardHref} className="small cd-board-link">Buka di board {board.name} ›</Link>}
        {card.privateOwner && <span className="small muted">Tugas pribadi{board.kind === "pribadi" ? " tanpa board" : ""}: hanya pemiliknya, SPV divisinya, Direksi, dan Admin yang melihat ini; hanya pemiliknya yang mengubah.</span>}
        {card.sourceTask && <span className="small muted">Salinan uji coba dari board Desain. <Link to={`/tim/task/${card.sourceTask}`}>Buka task aslinya</Link></span>}
      </div>

      <div className="detail-body">
        {card.closed && <div className="pd-banner b-batal"><strong>{CLOSED[card.closed].label} {fmtDateTime(card.closedAt)}.</strong> {card.closedReason}</div>}
        {!card.closed && col?.group === "tertahan" && <div className="pd-banner b-tertahan"><strong>Tertahan sejak {fmtDay(card.columnSince?.slice(0, 10))} ({Math.max(0, daysBetween(card.columnSince, new Date()))} hari).</strong> {card.holdReason}</div>}
        {origin && <p className="callout-cream" role="note" style={{ margin: 0 }}><Hand size={14} aria-hidden="true" /> <span><strong>Bantuan untuk {origin.team} › {origin.card}.</strong> Saat kartu ini masuk kolom selesai, isi link hasil dan catatan: keduanya dikirim ke peminta.</span></p>}
        <dl className="info-grid">
          <div>
            <dt>PIC</dt>
            <dd>
              {card.pic && <Avatar name={card.pic} color={colorOf(card.pic)} size={22} />}
              {canEdit && !card.privateOwner ? (
                <Select id="cd-pic-select" className="select" style={{ minHeight: 28, padding: "0 4px", fontWeight: 700, border: 0, background: "transparent", width: "auto" }} aria-label={card.pic ? "Ganti PIC" : "Tentukan PIC"} value={card.pic || ""}
                  onChange={(e) => run(() => updateCard(card, { ...card, pic: e.target.value || null }), e.target.value ? `PIC diganti ke ${e.target.value}.` : "PIC dikosongkan.")}>
                  <option value="">{card.pic ? "Tanpa PIC" : "Belum ada, pilih…"}</option>
                  {people.map((p) => <option key={p.email} value={p.name}>{p.name}</option>)}
                  {card.pic && !people.some((p) => p.name === card.pic) && <option value={card.pic}>{nameLabel(card.pic)}</option>}
                </Select>
              ) : (card.pic || "-")}
              <InactiveTag name={card.pic} />
              {picOutside && <span className="tag inactive-tag">bukan anggota tim</span>}
            </dd>
          </div>
          <div>
            <dt>PIC subtask lain</dt>
            <dd style={{ flexWrap: "wrap" }}>{otherPics.length ? otherPics.map((n) => <span key={n} className="row" style={{ gap: 4 }}><Avatar name={n} color={colorOf(n)} size={22} />{n}<InactiveTag name={n} /></span>) : "-"}</dd>
          </div>
          <div><dt>Target</dt><dd>{card.targetDate ? fmtDay(card.targetDate) : "-"}</dd></div>
          <div>
            <dt>Pada tahap ini</dt>
            <dd>{card.columnSince ? `${Math.max(0, daysBetween(card.columnSince, new Date()))} hari` : "-"}{plan?.end ? ` · rencana s.d. ${fmtDayShort(plan.end)}` : ""}</dd>
          </div>
        </dl>

        {canEdit && !card.privateOwner && !people.length && me && <NoPeopleHint me={me} />}
        {subPic && (
          <div className="cd-pic-note">
            <span className="small"><strong>Belum ada PIC kartu</strong> · PIC subtask: {subPic}</span>
            {canEdit && people.some((p) => p.name === subPic) && (
              <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run(() => updateCard(card, { ...card, pic: subPic }), `PIC kartu: ${subPic}.`)}>Jadikan {subPic} PIC kartu</button>
            )}
          </div>
        )}
        {picOutside && (
          <div className="cd-pic-note warn">
            <span className="small">{card.pic} sudah tidak di tim {board.name.replace(/^Tim /, "")}. Ganti PIC bila pekerjaan masih berjalan.</span>
            {canEdit && <button type="button" className="btn btn-secondary btn-sm" onClick={() => document.getElementById("cd-pic-select")?.click()}>Ganti PIC</button>}
          </div>
        )}

        <TimeSection board={board} card={card} col={col} />

        {source ? (
          <>
            {/* Board Desain (uji coba): isi request asli dari task sumber (hanya dibaca; datanya tetap di board Desain). */}
            <section className="stack">
              <h3 className="cd-h3">Brief</h3>
              <p className="small muted" style={{ margin: 0 }}>{source.requesterName} · {source.division} · {source.category}</p>
              <p style={{ margin: 0, color: "var(--zinc-700)", whiteSpace: "pre-line" }}>{source.description || "Tidak ada brief."}</p>
            </section>
            <section className="stack">
              <h3 className="cd-h3">Lampiran dan referensi</h3>
              <AttachmentList task={source} />
              <LinkList links={source.referenceLinks} />
            </section>
          </>
        ) : (
        <section className="stack">
          <h3 className="cd-h3">Deskripsi</h3>
          <p style={{ margin: 0, color: "var(--zinc-700)", whiteSpace: "pre-line" }}>{(origin ? origin.rest : card.description) || "Tidak ada deskripsi."}</p>
        </section>
        )}

        <section className="stack" aria-labelledby="cd-subs">
          <div className="row-between">
            <h3 id="cd-subs" className="cd-h3">Subtask <span className="cd-h3-meta">{card.subtasks.length ? `${doneN} dari ${card.subtasks.length} selesai` : "belum ada"}</span></h3>
            {canEdit && (
              <span className="row" style={{ gap: 6 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPlanOpen(true)}><CalendarDays size={14} aria-hidden="true" /> Rencana tahap</button>
                <button type="button" className="btn btn-secondary btn-sm" aria-expanded={addOpen} onClick={() => { setAddStage(null); setAddOpen(!addOpen); }}><Plus size={14} aria-hidden="true" /> Subtask</button>
              </span>
            )}
          </div>
          {/* 21.06: aturan centang cukup ditulis sekali, tiap tahap yang terkunci diberi ikon gembok. */}
          {canEdit && groups.some((g) => g.id && subtaskStage(board, card, { columnId: g.id }) === "nanti" && subsOf(g).some((x) => !x.done)) && (
            <p className="cd-lock-note"><Lock size={13} aria-hidden="true" /> Subtask di tahap berikutnya bisa dicentang setelah kartu pindah ke tahap itu.</p>
          )}
          {canEdit && addOpen && <AddSubtask key={addStage || "x"} stage={addStage} board={board} card={card} people={people} me={me} run={run} busy={busy} onClose={() => setAddOpen(false)} />}
          {card.subtasks.length === 0 && groups.length === 0 && <p className="muted small" style={{ margin: 0 }}>Belum ada subtask. Pecah pekerjaan kartu ini menjadi langkah dengan PIC dan deadline.</p>}
          {groups.length > 0 && (
            <div className="cd-stages">
              {groups.map((g) => {
                const subs = subsOf(g);
                const open = isOpen(g);
                const p = g.id ? planOf(card, g.id) : null;
                const locked = !!g.id && subtaskStage(board, card, { columnId: g.id }) === "nanti" && subs.some((x) => !x.done);
                return (
                  <div key={g.id || "none"} className="cd-stage">
                    <button type="button" className="cd-stage-head" aria-expanded={open} onClick={() => setOpenGroups({ ...openGroups, [g.id]: !open })}>
                      {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                      <strong>{g.name}</strong>
                      {p && <span className="cd-stage-date">{fmtRange(p.start, p.end)}</span>}
                      {g.id === card.columnId && <span className="sr-only">(tahap sekarang)</span>}
                      <span className="cd-stage-count">
                        {subs.length ? `${subs.filter((s) => s.done).length} dari ${subs.length}` : "belum ada subtask"}
                        {locked && <Lock size={13} aria-label="terkunci sampai kartu pindah ke tahap ini" />}
                      </span>
                    </button>
                    {open && (subs.length
                      ? <ul className="bd-subs">{subs.map((s) => <SubtaskRow key={s.id} board={board} card={card} s={s} canEdit={canEdit} people={people} colorOf={colorOf} run={run} busy={busy} />)}</ul>
                      : <p className="cd-stage-empty">Tahap ini belum punya subtask.{canEdit && g.id && <> <button type="button" className="link-btn" onClick={() => { setAddStage(g.id); setAddOpen(true); }}>Tambah subtask</button></>}</p>)}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <GuestPanel card={card} guestPeople={guestPeople} canEdit={canEdit} colorOf={colorOf} run={run} busy={busy} />

        {!card.privateOwner && (board.features?.bantuan || help.length > 0) && (
          <section className="stack" aria-labelledby="cd-help">
            <h3 id="cd-help" className="cd-h3">Bantuan tim lain</h3>
            {help.length === 0 && <p className="small muted" style={{ margin: 0 }}>Belum ada permintaan bantuan.</p>}
            {help.map((h) => (
              <div key={h.id} className={`bd-help-item ${h.group === "selesai" ? "done" : ""}`}>
                <span className="row-between" style={{ gap: 8 }}>
                  <strong>{h.title}</strong>
                  <span className="cond-badge" style={{ background: h.group === "selesai" ? "var(--brand-primary)" : "var(--brand-surface)", color: h.group === "selesai" ? "#fff" : "var(--brand-primary)" }}>
                    {h.group === "selesai" ? `Selesai${h.finishedAt ? ` ${fmtDayShort(toYmd(new Date(h.finishedAt)))}` : ""}` : helpStatusText(h)}
                  </span>
                </span>
                <span className="small muted">ke <strong>{h.targetName}</strong> · diminta {h.createdByName}{h.createdAt ? `, ${fmtDayShort(toYmd(new Date(h.createdAt)))}` : ""} · {h.pic ? `PIC ${h.pic}` : "belum diambil"}{h.dueDate ? ` · deadline ${fmtDayShort(h.dueDate)}` : ""}</span>
                {(h.resultLinks.length > 0 || h.resultNote) && <span className="cd-h3" style={{ fontSize: 13 }}>Hasil</span>}
                {h.resultLinks.map((l, i) => (
                  <a key={l.id || i} className="help-result" href={l.url} target="_blank" rel="noopener noreferrer">
                    <LinkIcon size={14} aria-hidden="true" />
                    <span className="grow" style={{ minWidth: 0 }}><strong className="small">{l.label || `Link hasil ${i + 1}`}</strong><br /><span className="url">{l.url}</span></span>
                    <span className="small" style={{ color: "var(--brand-primary)", fontWeight: 700 }}>Buka <ExternalLink size={12} aria-hidden="true" /></span>
                  </a>
                ))}
                {h.resultNote && <span className="small" style={{ whiteSpace: "pre-line" }}><strong>Catatan {h.pic || "penolong"}:</strong> {h.resultNote}</span>}
                {h.group === "selesai" && !h.resultLinks.length && !h.resultNote && <span className="small muted">Selesai tanpa link hasil. Tanyakan lewat komentar bila perlu.</span>}
              </div>
            ))}
            {canEdit && board.features?.bantuan && <button type="button" className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => (otherHelpTargets ? setDialog("help") : navigate(designHelpPath))}><Hand size={15} aria-hidden="true" /> {otherHelpTargets ? "Minta bantuan tim lain" : "Minta bantuan Tim Desain"}</button>}
          </section>
        )}

        <section className="stack" aria-labelledby="cd-com">
          <div className="row-between">
            <h3 id="cd-com" className="cd-h3">Komentar dan masukan ({card.comments.length})</h3>
            {newComments.length > 0 && <span className="cond-badge" style={{ background: "#2563eb", color: "#fff" }}>{newComments.length} baru</span>}
          </div>
          {card.comments.length === 0 && !canComment && <p className="small muted" style={{ margin: 0 }}>Belum ada komentar.</p>}
          {hiddenComments > 0 && (
            <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAllComments(true)}>
              Tampilkan {hiddenComments} komentar sebelumnya
            </button>
          )}
          {shownComments.map((m) => (
            <React.Fragment key={m.id}>
            {m.id === newComments[0]?.id && <div className="cd-unread-sep" ref={firstNewRef}>Belum dibaca</div>}
            <div className={`row ${isNewComment(m) ? "cd-comment-new" : ""}`} style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
              <Avatar name={m.authorName || "?"} color={colorOf(m.authorName)} size={26} />
              <div className="stack" style={{ gap: 2 }}>
                <span className="small"><strong>{m.authorName}</strong> <span className="muted">· {fmtDateTime(m.createdAt)}</span>{isNewComment(m) && <> <span className="cond-badge" style={{ background: "#2563eb", color: "#fff" }}>Baru</span></>}</span>
                <span style={{ whiteSpace: "pre-line" }}>{m.body}</span>
              </div>
            </div>
            </React.Fragment>
          ))}
          {allComments && card.comments.length > commentLimit && (
            <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAllComments(false)}>
              Tampilkan {commentLimit} terbaru saja
            </button>
          )}
          {canComment && (
            <form className="stack" style={{ gap: 6 }} onSubmit={sendComment}>
              <label className="sr-only" htmlFor="cd-com-in">Tulis komentar</label>
              <textarea id="cd-com-in" className="textarea" rows={2} placeholder="Tulis komentar atau masukan" value={comment} onChange={(e) => setComment(e.target.value)} />
              <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: "flex-end" }} disabled={busy || !comment.trim()}>Kirim</button>
            </form>
          )}
        </section>

        <section className="stack" aria-label="Riwayat kartu">
          <h3 className="cd-h3">Riwayat</h3>
          <ol className="bd-history">
            {history.map((h) => (
              <li key={h.id}><Avatar name={h.actorName || "?"} color={colorOf(h.actorName)} size={18} /> <strong>{h.actorName || "sistem"}</strong> {describeHistory(h)} <span className="muted">· {fmtDateTime(h.createdAt)}</span></li>
            ))}
          </ol>
          {card.history.length > 12 && (
            <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAllHistory(!allHistory)}>
              {allHistory ? "Tampilkan 12 terbaru" : `Tampilkan semua (${card.history.length})`}
            </button>
          )}
        </section>
      </div>

      {access === "view" ? (
        <div className="detail-foot"><p className="small muted" style={{ margin: 0 }}>Direksi hanya dapat melihat kartu ini.</p></div>
      ) : access === "comment" ? (
        <div className="detail-foot"><p className="small muted" style={{ margin: 0 }}>Sebagai tamu di board ini, Anda bisa melihat kartu ini dan berkomentar.</p></div>
      ) : card.closed ? (
        <div className="detail-foot">
          <button type="button" className="btn btn-primary btn-cta primary" disabled={busy} onClick={() => run(() => reopenCard(card), "Kartu dibuka lagi.")}>
            <RotateCcw size={18} aria-hidden="true" /> Buka lagi kartu
          </button>
        </div>
      ) : (
        <div className="detail-foot">
          <button type="button" className="btn btn-secondary btn-lg move" onClick={() => { setMovePreset(null); setDialog("move"); }}>
            <ArrowLeftRight size={16} aria-hidden="true" /> Pindah ke…
          </button>
          {lastBeforeHold ? (
            <button type="button" className="btn btn-primary btn-cta primary" disabled={busy} onClick={() => (moveBlockers(board, card, lastBeforeHold.id).length ? (setMovePreset(lastBeforeHold.id), setDialog("move")) : run(() => moveCard(card, lastBeforeHold), `Dilanjutkan di ${lastBeforeHold.name}.`))}>
              <Play size={18} aria-hidden="true" /> Lanjutkan di {lastBeforeHold.name}
            </button>
          ) : next ? (
            <button type="button" className="btn btn-primary btn-cta primary" disabled={busy}
              onClick={() => ((next.group === "selesai" && origin) || moveBlockers(board, card, next.id).length ? (setMovePreset(next.id), setDialog("move")) : run(() => moveCard(card, next), `Dipindahkan ke ${next.name}.`))}>
              Pindah ke {next.name} <ArrowRight size={18} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      )}
    </Modal>
    {planOpen && <StagePlanDialog board={board} card={card} run={run} busy={busy} onClose={() => setPlanOpen(false)} />}
    {dialog === "move" && <MoveDialog board={board} card={card} presetColumnId={movePreset} run={run} busy={busy} onClose={() => setDialog(null)} />}
    {dialog === "help" && <HelpDialog board={board} boards={boards} card={card} run={run} busy={busy} onClose={() => setDialog(null)} onDesign={() => navigate(designHelpPath)} />}
    {dialog === "delete" && (
      <Modal labelledBy="cd-del" onClose={() => setDialog(null)}>
        <h2 id="cd-del" className="h-section">Hapus kartu ini?</h2>
        <p className="muted" style={{ margin: 0 }}>"{card.title}" hilang dari board beserta subtasknya. Riwayatnya tetap tersimpan. Untuk produk yang tidak dilanjutkan, lebih tepat memakai Pindah ke… › Tutup kartu (masuk Arsip).</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={() => setDialog(null)}>Batal</button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={async () => { if (await run(() => archiveCard(card), "Kartu dihapus.")) { setDialog(null); onClose(); } }}>Ya, hapus</button>
        </div>
      </Modal>
    )}
    </>
  );
}
