// /tim/board/:slug (+ /kartu/:cardId) — board umum satu tim (8 Des 2026). Pola sama dengan board Desain:
// chip angka → filter → kolom kanban (geser kartu di desktop) atau tampilan List (tabel, subtask bisa dibuka).
// Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (Page 2: board Prodev, detail kartu, List).

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { AlertCircle, Archive, ArrowLeftRight, CalendarDays, ChevronDown, Pause, Link as LinkIcon, Download, Play, ChevronLeft, ChevronRight, Clock, Columns3, GanttChart, Hand, List, MessageSquare, Plus, X } from "lucide-react";
import { BoardCalendar, BoardTimeline } from "./BoardSchedule";
import { AttachmentStrip, Avatar, DialogHead, InactiveTag, Modal, Pager, useAction, useConfirm, useNow, LoadError, LoadingState } from "../../components/ui";
import { daysBetween, fmtDate, fmtDayShort, today } from "../../lib/dates";
import { useBoards } from "../../data/useBoards";
import {
  boardAccess, cardAccess, CLOSED, privatePlaces, columnOf, DESAIN_DOT, DESAIN_NOTE, isDesainLook, pastPlanBadge, recentlyDone, columnTint, currentSubtask, daysInColumn, GROUPS, groupOf, helpOrigin, helpSummary, isCardLate, isHelpCard, isSubtaskLate, matchesCard, moveBlockers,
} from "../../data/boardModel";
import { moveCard, reopenCard, updateCard } from "../../data/boardStore";
import { unreadComments } from "../../lib/notifications";
import { cardsToCsv, downloadText } from "../../lib/csv";
import { toYmd } from "../../lib/periods";
import { teamName } from "../../lib/teamOverview";
import CardDetail from "./CardDetail";
import { CardFormDialog, MoveDialog } from "./CardDialogs";
import { Select } from "../../components/Controls";
import { useNarrow } from "../../components/Schedule";
import BoardMobile from "../../components/BoardMobile";
import { FilterField } from "../../components/FilterSheet";

const NEW_DAYS = 3;
const VIEWS = [{ key: "board", label: "Board" }, { key: "list", label: "List" }, { key: "timeline", label: "Timeline" }, { key: "kalender", label: "Kalender" }];

// Baris bantuan di kartu (9 Des 2026): peminta melihat status bantuan yang dimintanya; penolong melihat untuk siapa kartunya.
function HelpRow({ help }) {
  const sum = helpSummary(help);
  if (!sum) return null;
  return (
    <span className={`help-row ${sum.done ? "done" : ""}`}>
      <Hand size={13} aria-hidden="true" /><strong>{sum.label}</strong><span className="help-row-status">{sum.status}</span>
    </span>
  );
}

function BoardCard({ board, card, colorOf, canEdit, now, onOpen, onMove, dragging, onDragStart, onDragEnd, help, unread = 0, look = false, people = [], me = null, canLead = false, onSetPic, onStart, source = null }) {
  const origin = isHelpCard(card) ? helpOrigin(card.description) : null;
  const col = columnOf(board, card);
  const done = card.subtasks.filter((s) => s.done).length;
  const total = card.subtasks.length;
  const lateSubs = card.subtasks.filter(isSubtaskLate).length;
  const cur = currentSubtask(card, board);
  const days = daysInColumn(card, now);
  const isNew = col?.group === "belum" && card.createdAt && daysBetween(card.createdAt, now) < NEW_DAYS;
  const lateCard = isCardLate(board, card);
  // PIC subtask sebagai pengganti saat PIC kartu kosong: subtask yang sedang berjalan, lalu subtask belum selesai pertama.
  const subPic = card.pic ? "" : (cur?.pic || card.subtasks.find((x) => !x.done && x.pic)?.pic || "");
  return (
    <article className={`task-card bd-card ${dragging ? "dragging" : ""} ${unread ? "has-unread" : ""} ${card.privateOwner ? "is-private" : ""}`} draggable={canEdit} onClick={onOpen}
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", card.id); e.dataTransfer.effectAllowed = "move"; onDragStart(); }} onDragEnd={onDragEnd}>
      <div className="card-top">
        {card.privateOwner && <span className="tag priv-tag" title="Tugas pribadi: hanya pemiliknya, SPV divisinya, Direksi, dan Admin yang melihat kartu ini">Pribadi</span>}
        {isNew && !card.privateOwner && <span className="badge badge-new">Baru</span>}
        {col?.group === "tertahan" && !look && <span className="badge" style={{ background: "#fff7ed", color: "#c2410c" }}>Tertahan {days} hari</span>}
        {lateSubs > 0 && <span className="badge badge-late">{lateSubs} subtask terlambat</span>}
        {lateCard && <span className="badge badge-late">{look ? `Terlambat ${daysBetween(card.targetDate, now)} hari` : "Lewat target"}</span>}
        {!lateCard && pastPlanBadge(board, card) && <span className="badge badge-plan" title={pastPlanBadge(board, card).title}>{pastPlanBadge(board, card).label}</span>}
        {col?.group === "selesai" && <span className="badge" style={{ background: "var(--brand-primary)", color: "#fff" }}>Selesai {look ? fmtDayShort(card.columnSince.slice(0, 10)) : fmtDate(card.columnSince)}</span>}
        {card.category && <span className="tag tag-category">{card.category}</span>}
        {card.targetDate && col?.group !== "selesai" && <span className={`tag tag-due ${lateCard ? "late" : ""}`} title="Target kartu"><Clock size={11} aria-hidden="true" />{fmtDayShort(card.targetDate)}</span>}
      </div>
      {origin && <span className="help-tag"><Hand size={12} aria-hidden="true" /> Bantuan untuk {origin.team} › {origin.card}</span>}
      <a href={`/tim/board/${board.slug}/kartu/${card.id}`} className="task-title" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onOpen(); }}>{card.title}</a>
      {look && (source ? <span className="task-sub">{source.requesterName} · {source.division}</span> : card.requestedBy && <span className="task-sub">{card.requestedBy}</span>)}
      {/* Board Desain (uji coba): lampiran request asli (task sumber) tetap tampil seperti di board Desain. */}
      {source && <AttachmentStrip attachments={source.attachments} />}
      {/* Kartu ringkas (9 Des 2026 sore, 7.C / 5.4): progres satu baris, 2/5 dengan persen di bawahnya. */}
      {total > 0 && (
        <div className="bd-prog" title={`Subtask ${done} dari ${total} selesai`}>
          <div className="progress"><div style={{ width: `${(done / total) * 100}%` }} /></div>
          <span className="bd-prog-n"><strong>{done}/{total}</strong><span>{Math.round((done / total) * 100)}%</span></span>
        </div>
      )}
      {col?.group === "tertahan" && card.holdReason && <span className="bd-line bd-hold" title={card.holdReason}><strong>{look ? "Ditunda:" : "Alasan:"}</strong> {card.holdReason}</span>}
      {cur && col?.group !== "selesai" && col?.group !== "tertahan" && (
        <span className="bd-line bd-now" title={`${cur.title}${cur.pic ? ` · ${cur.pic}` : ""}${cur.dueDate ? ` · ${fmtDayShort(cur.dueDate)}` : ""}`}><span className="muted">Sekarang:</span> {cur.title}</span>
      )}
      {unread > 0 && <span className="unread-tag"><MessageSquare size={12} aria-hidden="true" /> {unread} komentar baru</span>}
      <HelpRow help={help} />
      {/* Wajah kartu (16 Des 2026, mockup kemudahan 3.4): baris PIC sendiri; bila PIC kartu kosong, tampil PIC subtask yang
          sedang berjalan dengan tanda "PIC subtask". Komentar dan lama di tahap ditulis dengan kata, ikon pindah diberi label. */}
      <div className="task-meta">
        {card.pic ? <span className="pic"><Avatar name={card.pic} color={colorOf(card.pic)} size={20} />{card.pic}<InactiveTag name={card.pic} /></span>
          : subPic ? <span className="pic"><Avatar name={subPic} color={colorOf(subPic)} size={20} />{subPic}<InactiveTag name={subPic} /><span className="tag bd-subpic-tag">PIC subtask</span></span>
          : <span className="muted">{look && canEdit && col?.group === "belum" ? "" : "PIC belum ditentukan"}</span>}
      </div>
      <div className="task-meta bd-card-foot">
        <span className="muted">
          {card.comments.length > 0 && <>{card.comments.length} komentar · </>}
          {days < 1 ? "Masuk tahap ini hari ini" : `${days} hari di tahap ini`}
        </span>
        {canEdit && (
          <button type="button" className="bd-move-btn hide-mobile" aria-label={`Pindah ${card.title} ke…`} onClick={(e) => { e.stopPropagation(); onMove(); }}>
            <ArrowLeftRight size={13} aria-hidden="true" /> Pindah
          </button>
        )}
      </div>
      {/* Gaya Desain: kartu di kolom pertama memakai tombol yang sudah biasa (Tentukan PIC Arum/Denny, Mulai kerjakan, Ganti PIC). */}
      {look && canEdit && col?.group === "belum" && (
        <div className="card-actions bd-look-actions" onClick={(e) => e.stopPropagation()}>
          {!card.pic ? (
            <>
              <span className="small muted">Tentukan PIC</span>
              <div className="grid-2 keep">
                {people.map((p, i) => <button key={p.email} type="button" className={`btn ${i % 2 ? "btn-outline" : "btn-outline-soil"}`} style={{ borderColor: p.color, color: p.color }} onClick={() => onSetPic(card, p.name)}>{p.name}</button>)}
              </div>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-primary btn-block" disabled={!(canLead || me?.name === card.pic)} title={canLead || me?.name === card.pic ? undefined : `Hanya ${card.pic} (PIC) atau SPV/Admin yang bisa memulai.`} onClick={() => onStart(card)}>
                <Play size={15} aria-hidden="true" /> Mulai kerjakan
              </button>
              {people.filter((p) => p.name !== card.pic).slice(0, 1).map((p) => (
                <button key={p.email} type="button" className="btn btn-text btn-sm" onClick={() => onSetPic(card, p.name)}>Ganti PIC ke {p.name}</button>
              ))}
            </>
          )}
        </div>
      )}
      {/* HP: tombol Pindah ke… tetap penuh (ukuran sentuh 44px); desktop: ikon di baris PIC. */}
      {canEdit && !(look && col?.group === "belum") && (
        <div className="card-actions show-mobile">
          <button type="button" className="btn btn-neutral btn-sm" style={{ width: "100%" }} onClick={(e) => { e.stopPropagation(); onMove(); }}>
            <ArrowLeftRight size={14} aria-hidden="true" /> Pindah ke…
          </button>
        </div>
      )}
    </article>
  );
}

// Lebar kolom (9 Des 2026): sampai 4 kolom membagi rata lebar halaman (selebar kolom board Desain); lebih dari 4 kolom
// = 4 kolom terlihat, kolom kelima mengintip ±60px di tepi kanan, sisanya digeser (ColumnPager). HP: kolom 272px, digeser.
const MAX_FIT = 4;
const COL_PAGE = 10;
const GAP = 12;
// Lebar satu langkah geser = lebar kolom + jarak, dihitung dari board yang tampil.
const colStep = (el, n) => (n ? (el.scrollWidth + GAP) / n : 272 + GAP);
// Penggeser kolom (16 Des 2026, mockup kemudahan 3.5; menggantikan tombol bulat di tepi kanan dan titik di bawah board):
// satu kontrol "Kolom 1–4 dari 7 ‹ Kolom berikutnya ›" di baris tampilan (Board/List/Timeline/Kalender). Kolom kelima tetap
// mengintip dan memudar di tepi. scrollEl = elemen board yang digeser (state dari ref callback). HP memakai tab kolom.
function ColumnPager({ scrollEl, columns }) {
  const scrollRef = { current: scrollEl };
  const [view, setView] = useState({ first: 0, last: 0, start: true, end: true });
  const update = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const step = colStep(el, columns.length);
    const first = Math.round(el.scrollLeft / step);
    const last = Math.min(columns.length - 1, Math.floor((el.scrollLeft + el.clientWidth + GAP) / step) - 1);
    const next = { first, last: Math.max(first, last), start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 };
    el.dataset.start = String(next.start);
    el.dataset.end = String(next.end);
    setView((v) => (v.first === next.first && v.last === next.last && v.start === next.start && v.end === next.end ? v : next));
  }, [scrollEl, columns.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // useLayoutEffect: ukur sebelum layar digambar, supaya penunjuk tidak muncul belakangan.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    let frame = 0;
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // Ukur ulang bila lebar board berubah setelah tampil (data datang belakangan, kolom ditambah, font selesai dimuat).
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onScroll) : null;
    if (ro) { ro.observe(el); if (el.firstElementChild) ro.observe(el.firstElementChild); }
    return () => { cancelAnimationFrame(frame); el.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); ro?.disconnect(); };
  }, [scrollEl, update]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (i) => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ left: Math.max(0, Math.min(columns.length - 1, i)) * colStep(el, columns.length), behavior: "smooth" });
  };
  if (view.start && view.end) return null; // semua kolom sudah terlihat
  const step = Math.max(1, view.last - view.first + 1);
  const range = `Kolom ${view.first + 1}–${view.last + 1} dari ${columns.length}`;
  // Tombol tepi (16 Des 2026, masukan pemilik proyek): tidak memakan baris sendiri. Tombol › hijau menempel di tepi kanan
  // board (di atas kolom yang mengintip), ‹ putih di tepi kiri setelah digeser; keduanya ikut turun saat halaman digulir.
  return (
    <>
      <span className="sr-only" aria-live="polite">{range}</span>
      {!view.start && (
        <div className="bd-edge left hide-mobile">
          <button type="button" className="bd-edge-btn" onClick={() => go(view.first - step)} title={`Kolom sebelumnya · ${range}`} aria-label="Kolom sebelumnya"><ChevronLeft size={20} aria-hidden="true" /></button>
        </div>
      )}
      {!view.end && (
        <div className="bd-edge right hide-mobile">
          <button type="button" className="bd-edge-btn primary" onClick={() => go(view.first + step)} title={`Kolom berikutnya · ${range}`} aria-label="Kolom berikutnya">
            <ChevronRight size={20} aria-hidden="true" />
            <span className="bd-edge-n">+{columns.length - 1 - view.last}</span>
          </button>
        </div>
      )}
    </>
  );
}

// List (mockup 21.07, 16 Des 2026): satu kartu, kelompok per kolom yang bisa dilipat, kolom tabel sama lebar di semua
// kelompok; Keadaan mengumpulkan tanda penting (subtask terlambat, lewat target, alasan tertahan); seluruh baris membuka kartu.
function cardState(board, c) {
  const col = board.columns.find((x) => x.id === c.columnId);
  const late = c.subtasks.filter(isSubtaskLate).length;
  if (col?.group === "tertahan") return { kind: "held", text: c.holdReason || "Tertahan" };
  if (late) return { kind: "late", text: `${late} subtask terlambat` };
  if (c.targetDate && col?.group !== "selesai" && c.targetDate < toYmd(new Date())) return { kind: "late", text: "Lewat target" };
  return null;
}

function ListView({ board, cards, colorOf, onOpen }) {
  const [shut, setShut] = useState({});
  const groups = board.columns.map((col) => ({ col, rows: cards.filter((c) => c.columnId === col.id) })).filter((g) => g.rows.length);
  if (!groups.length) return null;
  return (
    <section className="card bd-list" aria-label="Daftar kartu">
      {groups.map(({ col, rows }) => {
        const open = !shut[col.id];
        return (
          <div key={col.id} className="bd-list-group">
            <button type="button" className="bd-list-head" aria-expanded={open} onClick={() => setShut({ ...shut, [col.id]: open })}>
              {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
              <span className="sq" style={{ background: GROUPS[col.group].dot }} aria-hidden="true" />
              <strong>{col.name}</strong><span className="muted">{rows.length}</span>
            </button>
            {open && (
              <table className="data-table bd-table">
                <colgroup><col style={{ width: "36%" }} /><col style={{ width: "18%" }} /><col style={{ width: "12%" }} /><col style={{ width: "9%" }} /><col style={{ width: "15%" }} /><col style={{ width: "10%" }} /></colgroup>
                <thead><tr><th scope="col">Kartu</th><th scope="col">Keadaan</th><th scope="col">PIC</th><th scope="col">Target</th><th scope="col">Subtask</th><th scope="col" className="num">Di tahap ini</th></tr></thead>
                <tbody>
                  {rows.map((c) => {
                    const done = c.subtasks.filter((s) => s.done).length;
                    const st = cardState(board, c);
                    return (
                      <tr key={c.id} className="bd-list-row" onClick={() => onOpen(c)}>
                        <td>
                          <button type="button" className="bd-list-title" onClick={(e) => { e.stopPropagation(); onOpen(c); }}>{c.title}</button>
                          {c.category && <span className="bd-list-sub">{c.category}</span>}
                        </td>
                        <td data-label="">{st ? <span className={`bd-state ${st.kind}`}>{st.kind === "held" ? <Pause size={13} aria-hidden="true" /> : <AlertCircle size={13} aria-hidden="true" />}{st.text}</span> : <span className="muted" aria-label="tidak ada">—</span>}</td>
                        <td>{c.pic ? <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}><Avatar name={c.pic} color={colorOf(c.pic)} size={22} /><strong className="small">{c.pic}</strong><InactiveTag name={c.pic} /></span> : <span className="muted">—</span>}</td>
                        <td data-label="Target">{c.targetDate ? fmtDayShort(c.targetDate) : "—"}</td>
                        <td data-label="Subtask">{c.subtasks.length ? <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><span className="progress" style={{ width: 96 }}><div style={{ width: `${(done / c.subtasks.length) * 100}%` }} /></span><span className="small muted">{done}/{c.subtasks.length}</span></span> : "—"}</td>
                        <td className="num" data-label="Di tahap ini">{daysInColumn(c)} hari</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
    </section>
  );
}

// Arsip (mockup 21.10, 16 Des 2026): tabel kartu ditutup dengan jenis, tanggal, dan alasan; Buka lagi sebagai tautan per baris.
function ArchiveDialog({ board, cards, canEdit, run, busy, onOpen, onClose }) {
  return (
    <Modal labelledBy="ar-title" onClose={onClose} className="dlg dlg-wide">
      <div className="dlg-form">
        <DialogHead id="ar-title" title={`Arsip ${board.name.replace(/^Tim /, "")}`} sub={`${cards.length} kartu ditutup`} onClose={onClose} />
        <div className="dlg-body">
          {cards.length === 0 ? <p className="muted" style={{ margin: 0 }}>Belum ada kartu yang ditutup. Kartu yang dihentikan atau gagal launching tersimpan di sini beserta alasannya.</p> : (
            <div className="table-scroll">
              <table className="data-table ar-table">
                <thead><tr><th scope="col">Kartu</th><th scope="col">Ditutup</th><th scope="col">Alasan</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
                <tbody>
                  {cards.map((c) => (
                    <tr key={c.id}>
                      <td><button type="button" className="bd-list-title" onClick={() => onOpen(c)}>{c.title}</button><span className="bd-list-sub">di {columnOf(board, c)?.name}</span></td>
                      <td>
                        <span className={`bd-state ${c.closed === "gagal" ? "late" : "held"}`}>{c.closed === "gagal" ? <AlertCircle size={13} aria-hidden="true" /> : <Pause size={13} aria-hidden="true" />}{CLOSED[c.closed]?.label}</span>
                        <span className="bd-list-sub">{fmtDate(c.closedAt)}</span>
                      </td>
                      <td className="small">{c.closedReason}</td>
                      <td>{canEdit && <button type="button" className="link-btn ar-reopen" disabled={busy} onClick={() => run(() => reopenCard(c), "Kartu dibuka lagi.")}>Buka lagi</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="modal-actions dlg-foot"><button type="button" className="btn btn-secondary" onClick={onClose}>Tutup</button></div>
      </div>
    </Modal>
  );
}

export default function BoardPage() {
  const { member, members, colorOf, showToast, copyRequestLink, tasks: designTasks = [], query: q, helpByCard = {}, cardReads } = useOutletContext();
  // allBoards/allCards: termasuk tugas pribadi (12 Des 2026: kartu pribadi di board tim; papan pribadi dialihkan ke Tugas saya).
  const { allBoards: boards, allCards, divisions = [], loading, error, retry } = useBoards();
  const { slug, cardId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = ["list", "timeline", "kalender"].includes(params.get("tampilan")) ? params.get("tampilan") : "board";
  const viewSuffix = view === "board" ? "" : `?tampilan=${view}`;
  const [run, busy] = useAction(showToast);
  const [confirmEl, confirm] = useConfirm();
  const now = useNow(60000);
  const narrow = useNarrow();
  const [mine, setMine] = useState(false);
  const [pic, setPic] = useState("");
  const [cat, setCat] = useState("");
  const [stat, setStat] = useState("");
  const [due, setDue] = useState("all"); // gaya Desain: Semua deadline / hari ini / 7 hari / terlambat // kartu angka yang dipilih (10 Des 2026): belum | berjalan | tertahan | terlambat | selesai
  const [form, setForm] = useState(null); // { card } | { card: null }
  const [move, setMove] = useState(null); // { card, columnId }
  const [archive, setArchive] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [dropCol, setDropCol] = useState(null);
  const [scrollEl, setScrollEl] = useState(null);
  const [mCol, setMCol] = useState(null); // HP: kolom yang dipilih di tab kolom (14 Des 2026)
  // Banyak kartu (16.5): 10 kartu per kolom, halaman tiap kolom berdiri sendiri, kembali ke halaman 1 saat saringan berubah.
  const [colPage, setColPage] = useState({});
  const [oldDone, setOldDone] = useState(false);
  useEffect(() => { setColPage({}); }, [q, stat, pic, cat, due, mine, slug]);

  const board = boards.find((b) => b.slug === slug);
  const access = board ? boardAccess(board, member) : null;
  const canEdit = access === "edit";
  // Pilihan PIC = anggota tim ini (bukan tamu, SPV, atau admin).
  const people = useMemo(() => (board ? members.filter((m) => board.members.some((x) => x.email === m.email && x.access === "anggota")) : []), [board, members]);
  const boardCards = useMemo(() => (board ? allCards.filter((c) => c.boardId === board.id) : []), [allCards, board]);
  const open = boardCards.filter((c) => !c.closed);
  const closedAll = boardCards.filter((c) => c.closed).sort((a, b) => new Date(b.closedAt) - new Date(a.closedAt));
  // Saat mencari, arsip ikut disaring supaya kartu yang sudah ditutup tetap bisa ditemukan.
  const closed = q.trim() ? closedAll.filter((c) => matchesCard(c, q, board)) : closedAll;
  const look = isDesainLook(board);
  const statOk = (c) => !stat || (stat === "terlambat" ? (look ? isCardLate(board, c) : c.subtasks.some(isSubtaskLate)) : stat === "selesai" ? recentlyDone(board, c) : groupOf(board, c) === stat);
  const dueOk = (c) => {
    if (due === "all") return true;
    if (due === "overdue") return isCardLate(board, c);
    if (!c.targetDate || groupOf(board, c) === "selesai") return false;
    const diff = daysBetween(today(), c.targetDate);
    return due === "today" ? diff === 0 : diff >= 0 && diff <= 7;
  };
  // Gaya Desain: PIC = PIC kartu atau pengerja subtask (seperti "bersama" di board Desain).
  const involves = (c, name) => c.pic === name || c.subtasks.some((x) => x.pic === name);
  const shown = open.filter((c) => statOk(c) && dueOk(c) && (!mine || c.pic === member.name || c.subtasks.some((s) => s.pic === member.name && !s.done))
    && (!pic || (look ? involves(c, pic) : c.pic === pic)) && (!cat || c.category === cat) && matchesCard(c, q, board)
    // Gaya Desain: kolom Finish hanya bulan ini (kecuali saat mencari), seperti board Desain.
    && (!look || q.trim() || groupOf(board, c) !== "selesai" || recentlyDone(board, c)));
  // Kolom selesai memuat kartu yang selesai bulan ini saja (16.5; 18 Des 2026: dulu 30 hari); yang lebih lama tetap bisa dicari, disaring lewat kartu angka, atau dibuka dengan tautan di kolom.
  const hideOldDone = (c) => !q.trim() && stat !== "selesai" && !oldDone && groupOf(board, c) === "selesai" && !recentlyDone(board, c);
  const exportCards = () => {
    const list = shown.concat(q.trim() || archive ? closed : []);
    if (!list.length) return showToast("Tidak ada kartu untuk diekspor dengan saringan ini.", "error");
    const team = { name: teamName(board), divisionName: divisions.find((d) => d.id === board.divisionId)?.name || "" };
    downloadText(cardsToCsv(board, list, team), `infarm-${board.slug}-${toYmd(new Date())}.csv`);
    showToast(`${list.length} kartu diekspor.`);
  };
  const selected = cardId ? boardCards.find((c) => c.id === cardId) : null;
  const openCard = (c) => navigate(`/tim/board/${slug}/kartu/${c.id}${viewSuffix}`);
  const closeCardView = () => navigate(`/tim/board/${slug}${viewSuffix}`);

  if (loading) return <LoadingState title="Memuat board…" text="Kolom dan kartu tampil sebentar lagi. Bila lebih dari 10 detik, periksa koneksi." />;
  if (board?.kind === "desain") return <Navigate to="/tim" replace />; // Tim Desain memakai board lama
  // 12 Des 2026 (mockup Page 13): papan pribadi tidak lagi tampil sebagai kanban; tugas "Tanpa board" dibuka di Tugas saya.
  if (board?.kind === "pribadi") return <Navigate to={cardId ? `/tim/tugas/kartu/${cardId}` : "/tim/tugas"} replace />;
  if (!board) return <p className="empty-box">Board tidak ditemukan. {error && <>({error}) <button type="button" className="btn btn-text" onClick={retry}>Coba lagi</button></>}</p>;
  if (!access) return <p className="empty-box">Board ini tidak tersedia untuk akun ini. Minta SPV divisi board ini atau Admin menambahkan akun Anda sebagai anggota atau tamu.</p>;

  const count = (fn) => open.filter(fn).length;
  const pageOf = (colId, items) => Math.min(colPage[colId] || 0, Math.max(0, Math.ceil(items.length / COL_PAGE) - 1));
  const pageItems = (colId, items) => { const p = pageOf(colId, items); return items.slice(p * COL_PAGE, (p + 1) * COL_PAGE); };
  // Kartu angka dipilih (10 Des 2026): semua kolom tetap tampil; kartu hasil saringan tetap di tahapnya, kolom lain kosong.
  const boardCols = board.columns;
  // 9 (audit Direksi): "Tugas saya" aktif hanya untuk anggota tim ini atau yang memegang kartu/subtask di sini.
  const hasMine = board.members.some((x) => x.email === member.email && x.access === "anggota") || open.some((c) => c.pic === member.name || c.subtasks.some((x) => x.pic === member.name));
  const activeMCol = boardCols.some((c) => c.id === mCol) ? mCol : boardCols[0]?.id;
  const lateSubs = open.reduce((n, c) => n + c.subtasks.filter(isSubtaskLate).length, 0);
  // Filter kategori = daftar kategori board (urutan Atur board), ditambah kategori lama di kartu yang belum masuk daftar.
  const cats = [...new Set([...board.templates.map((t) => t.name), ...open.map((c) => c.category).filter(Boolean)])].filter((n) => open.some((c) => c.category === n));
  // Filter PIC (16.5): urut dari kartu aktif terbanyak; daftar mendapat kotak cari bila lebih dari 10 orang (Select).
  const picCount = (n) => open.filter((c) => c.pic === n).length;
  const pics = [...new Set(open.map((c) => c.pic).filter(Boolean))].sort((a, b) => picCount(b) - picCount(a) || a.localeCompare(b));
  const statLabel = (g) => (look ? board.columns.find((c) => c.group === g)?.name || GROUPS[g].label : GROUPS[g].label);
  const statTabs = [
    { key: "", label: "Semua", n: open.length },
    ...["belum", "berjalan", "tertahan"].map((g) => ({ key: g, label: statLabel(g), n: count((c) => groupOf(board, c) === g) })),
    look ? { key: "terlambat", label: "Terlambat", n: count((c) => isCardLate(board, c)), late: true }
      : { key: "terlambat", label: "Subtask terlambat", n: lateSubs, late: true, title: "Kartu yang punya subtask terlambat" },
    { key: "selesai", label: "Selesai bulan ini", n: count((c) => recentlyDone(board, c)) },
  ];
  const DUE_LABEL = { today: "Deadline hari ini", week: "7 hari ke depan", overdue: "Terlambat" };
  const activeFilters = [
    stat && { key: "stat", label: stat === "terlambat" ? statTabs.find((t) => t.key === "terlambat").label : `Tahap: ${statTabs.find((t) => t.key === stat)?.label}`, clear: () => setStat("") },
    mine && { key: "mine", label: "Tugas saya", clear: () => setMine(false) },
    pic && { key: "pic", label: `PIC: ${pic}`, clear: () => setPic("") },
    cat && { key: "cat", label: `Kategori: ${cat}`, clear: () => setCat("") },
    due !== "all" && { key: "due", label: DUE_LABEL[due], clear: () => setDue("all") },
  ].filter(Boolean);
  // Bagian atas board di HP (22 Des 2026, mockup Page 27): jumlah kartu = yang benar-benar tampil di kolom (selesai bulan ini).
  const visibleOf = (list) => (view === "board" ? list.filter((c) => !hideOldDone(c)) : list).length;
  const clearFilters = () => { setStat(""); setMine(false); setPic(""); setCat(""); setDue("all"); };
  // 1A (audit Direksi): Admin/SPV yang memindahkan kartu milik PIC lain diminta konfirmasi dulu (anggota tim tidak).
  const confirmOthers = (c) => (!["admin", "spv"].includes(member.role) || !c.pic || c.pic === member.name) ? Promise.resolve(true) : confirm({
    title: `Pindahkan kartu milik ${c.pic}?`,
    ok: "Ya, pindahkan",
    body: <p style={{ margin: 0 }}>Kartu <b>{c.title}</b> dipegang {c.pic}. Perubahan ini tercatat atas nama Anda di riwayat kartu dan Audit.</p>,
  });
  const drop = async (col) => {
    const card = boardCards.find((c) => c.id === dragId);
    setDragId(null);
    setDropCol(null);
    if (!card || card.columnId === col.id) return;
    if (!(await confirmOthers(card))) return;
    // Subtask tahap ini belum selesai (moveBlockers) → dialog Pindah ke… menampilkan subtask yang harus diselesaikan atau dihapus.
    if (col.reasonRequired || (col.group === "selesai" && isHelpCard(card)) || moveBlockers(board, card, col.id).length) setMove({ card, columnId: col.id });
    else await run(() => moveCard(card, col), `Dipindahkan ke ${col.name}.`);
  };

  // Board Desain (uji coba): data request asli (brief, lampiran, link referensi, peminta) dibaca dari task sumbernya, tidak disalin ulang.
  const sourceOf = (c) => (look && c.sourceTask ? designTasks.find((t) => t.id === c.sourceTask) || null : null);
  // Gaya Desain: tentukan/ganti PIC di kolom pertama (kartu tetap di kolomnya) dan Mulai kerjakan = pindah ke kolom berikutnya.
  const canLead = ["admin", "spv"].includes(member.role) || (member.spvDivisions || []).includes(board.divisionId);
  const setCardPic = (c, name) => run(() => updateCard(c, { title: c.title, category: c.category, pic: name, targetDate: c.targetDate, description: c.description }), `PIC: ${name}.`);
  const startCard = async (c) => {
    if (!(await confirmOthers(c))) return;
    const next = board.columns.find((x) => x.group === "berjalan");
    if (!next) return;
    if (moveBlockers(board, c, next.id).length) setMove({ card: c, columnId: next.id });
    else run(() => moveCard(c, next), `Mulai dikerjakan: ${c.title}.`);
  };

  return (
    <>
      {confirmEl}
      {error && <LoadError title="Board gagal dimuat" message={error} onRetry={retry} />}
      {narrow ? (
        <BoardMobile unit="kartu" views={VIEWS} view={view} onView={(v) => setParams(v === "board" ? {} : { tampilan: v })}
          primary={canEdit ? <button type="button" className="btn btn-add" onClick={() => setForm({ card: null })}><Plus size={16} aria-hidden="true" /> <span className="bm-ellipsis">{board.firstLabel}</span></button>
            : <span className="tag bm-access">{access === "comment" ? "Tamu: kartu terkait" : "Lihat saja"}</span>}
          more={[{ label: "Export CSV (sesuai saringan)", Icon: Download, onClick: exportCards }, { label: `Lihat arsip (${closed.length})`, Icon: Archive, onClick: () => setArchive(true) }]}
          filters={activeFilters} onClear={clearFilters} shown={visibleOf(shown)} total={visibleOf(open)} filterKey={[slug, q, mine, pic, cat, due, stat].join("|")}
          stages={view === "board" ? boardCols.map((col) => ({ id: col.id, name: col.name, count: shown.filter((c) => c.columnId === col.id && !hideOldDone(c)).length, dot: GROUPS[col.group].dot })) : null}
          active={activeMCol} onPick={setMCol}>
          <FilterField label="Tampilkan">
            <div className="segmented" role="group" aria-label="Tampilkan">
              <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>Semua</button>
              <button type="button" aria-pressed={mine} disabled={!hasMine} onClick={() => setMine(true)}>Tugas saya</button>
            </div>
            {!hasMine && <span className="small muted">Tidak ada tugas milik akun ini di board ini.</span>}
          </FilterField>
          {pics.length > 0 && (
            <FilterField label="PIC">
              <Select className="select" aria-label="Saring PIC" value={pic} onChange={(e) => setPic(e.target.value)}>
                <option value="">Semua PIC</option>
                {pics.map((n) => <option key={n} value={n}>{`${n} (${picCount(n)})`}</option>)}
              </Select>
            </FilterField>
          )}
          {cats.length > 0 && (
            <FilterField label="Kategori">
              <Select className="select" aria-label="Saring kategori" value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">Semua kategori</option>
                {cats.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </FilterField>
          )}
          <label className="bm-check"><input type="checkbox" checked={stat === "terlambat"} onChange={(e) => setStat(e.target.checked ? "terlambat" : "")} /> <span>Hanya yang punya subtask terlambat ({count((c) => c.subtasks.some(isSubtaskLate))})</span></label>
        </BoardMobile>
      ) : (
      <>
      {/* Kartu angka (16 Des 2026, mockup Page 25 pilihan D; menggantikan tab saringan 3.1): kartu timbul seperti tombol,
          klik = saring tahap itu (tampak tertekan), klik lagi = lepas. */}
      <section aria-label="Ringkasan, klik kartu untuk menyaring" className="chips">
        {statTabs.filter((t) => t.key).map((t) => (
          <button key={t.key} type="button" aria-pressed={stat === t.key} className={`chip chip-btn ${t.late ? "late" : ""}`} title={t.title || `Klik untuk menyaring: ${t.label}`} onClick={() => setStat(stat === t.key ? "" : t.key)}>
            <span className="dot" style={{ background: t.late ? "var(--rose-600)" : t.key === "selesai" ? GROUPS.selesai.dot : GROUPS[t.key]?.dot }} />
            <span className="label">{t.label}</span>
            <strong>{t.n}</strong>
          </button>
        ))}
      </section>

      <div className="filter-bar">
        {look ? (
          <>
            {/* Gaya Desain: tombol PIC dengan jumlah kartu aktif + Semua deadline, seperti board Desain. */}
            {people.map((d) => (
              <button key={d.email} type="button" className="pill pill-avatar" aria-pressed={pic === d.name} onClick={() => setPic(pic === d.name ? "" : d.name)}>
                <Avatar name={d.name} color={d.color} size={24} /> {d.name} ({open.filter((c) => groupOf(board, c) !== "selesai" && involves(c, d.name)).length})
              </button>
            ))}
            <Select className="select" aria-label="Saring deadline" value={due} onChange={(e) => setDue(e.target.value)}>
              <option value="all">Semua deadline</option>
              <option value="today">Deadline hari ini</option>
              <option value="week">7 hari ke depan</option>
              <option value="overdue">Terlambat</option>
            </Select>
          </>
        ) : (
        <>
        <div className="segmented" role="group" aria-label="Tampilkan">
          <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>Semua</button>
          {/* 9 (audit Direksi): bukan anggota tim dan tidak memegang kartu di sini = pilihan ini nonaktif dengan keterangan. */}
          <button type="button" aria-pressed={mine} disabled={!hasMine} title={hasMine ? undefined : "Anda bukan anggota tim ini dan tidak memegang kartu di sini, jadi tidak punya tugas di board ini."} onClick={() => setMine(true)}>Tugas saya</button>
        </div>
        {pics.length > 0 && (
          <Select className="select" aria-label="Saring PIC" value={pic} onChange={(e) => setPic(e.target.value)}>
            <option value="">Semua PIC</option>
            {pics.map((n) => <option key={n} value={n}>{n} ({picCount(n)})</option>)}
          </Select>
        )}
        {cats.length > 0 && (
          <Select className="select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Saring kategori">
            <option value="">Semua kategori</option>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        )}
        </>
        )}
        {/* Baris saringan (16 Des 2026, masukan pemilik proyek): penggeser kolom pindah ke baris sendiri tepat di atas board
            (lihat bd-pager-row di bawah), supaya tombol tambah kartu muat sebaris di kanan, setelah Export CSV. */}
        <span className="bd-viewbar">
        <span className="segmented" role="group" aria-label="Tampilan">
          <button type="button" aria-pressed={view === "board"} onClick={() => setParams({})}><Columns3 size={15} aria-hidden="true" /> Board</button>
          <button type="button" aria-pressed={view === "list"} onClick={() => setParams({ tampilan: "list" })}><List size={15} aria-hidden="true" /> List</button>
          <button type="button" aria-pressed={view === "timeline"} onClick={() => setParams({ tampilan: "timeline" })}><GanttChart size={15} aria-hidden="true" /> Timeline</button>
          <button type="button" aria-pressed={view === "kalender"} onClick={() => setParams({ tampilan: "kalender" })}><CalendarDays size={15} aria-hidden="true" /> Kalender</button>
        </span>
        </span>
        {access === "view" && <span className="tag" style={{ background: "#f1f5f9", color: "#334155" }}>Lihat saja</span>}
        {access === "comment" && <span className="tag" style={{ background: "var(--brand-cream)", color: "var(--brand-soil)" }} title="Tamu hanya melihat kartu yang terkait dengan akunnya">Tamu: kartu terkait</span>}
        {/* Gaya Desain (10 Des 2026): tugas tim Desain datang dari request divisi lain, bukan dibuat sendiri. Tombol tambah kartu
            diganti Salin & buka form (link form request) + Export CSV (kartu sesuai filter), seperti di board Desain. */}
        {/* Export CSV (10 Des 2026, semua tim, format gabungan): kartu sesuai filter; kartu ditutup ikut saat mencari atau Arsip dibuka. */}
        <button type="button" className="btn btn-secondary" onClick={exportCards} title="Export CSV kartu sesuai saringan"><Download size={16} aria-hidden="true" /> Export CSV</button>
        {look ? (
          <button type="button" className="btn btn-secondary" onClick={copyRequestLink}><LinkIcon size={16} aria-hidden="true" /> Salin link form</button>
        ) : null}
        {!look && canEdit && <button type="button" className="btn btn-add" onClick={() => setForm({ card: null })}><Plus size={16} aria-hidden="true" /> {board.firstLabel}</button>}
      </div>

      {/* Penanda saringan aktif (16 Des 2026, mockup kemudahan 3.3): muncul hanya saat ada saringan. */}
      {activeFilters.length > 0 && (
        <div className="bd-active-filters" role="status">
          <span className="small muted">Menampilkan {shown.length} dari {open.length} kartu</span>
          {activeFilters.map((f) => (
            <button key={f.key} type="button" className="tag bd-filter-chip" aria-label={`Lepas saringan ${f.label}`} onClick={f.clear}>{f.label} <X size={12} aria-hidden="true" /></button>
          ))}
          <button type="button" className="btn btn-text btn-sm bd-clear-all" onClick={clearFilters}>Hapus semua saringan</button>
        </div>
      )}
      </>
      )}

      {view === "board" ? (
        <>
        <div className="bd-board-wrap">
        {boardCols.length > MAX_FIT && <ColumnPager scrollEl={scrollEl} columns={boardCols} />}
        <div className="bd-board-scroll" ref={setScrollEl}>
          <div className={`bd-board ${boardCols.length > MAX_FIT ? "wide" : "fit"}`} style={{ "--n": boardCols.length }}>
            {boardCols.map((col) => {
              const i = board.columns.indexOf(col);
              const inCol = shown.filter((c) => c.columnId === col.id);
              const older = inCol.filter(hideOldDone).length;
              const items = inCol.filter((c) => !hideOldDone(c)).sort((a, b) => (col.group === "selesai" ? new Date(b.columnSince) - new Date(a.columnSince) : (a.targetDate || "9999").localeCompare(b.targetDate || "9999")));
              return (
                <section key={col.id} className={`column ${dropCol === col.id ? "drop-target" : ""} ${activeMCol === col.id ? "m-active" : ""}`} style={{ background: columnTint(col, i) }} aria-label={col.name}
                  onDragOver={(e) => { if (canEdit && dragId) { e.preventDefault(); setDropCol(col.id); } }} onDragLeave={() => setDropCol(null)} onDrop={(e) => { e.preventDefault(); drop(col); }}>
                  <div className="column-head"><span className="dot" style={{ width: 10, height: 10, borderRadius: 999, background: look ? DESAIN_DOT[col.group] : GROUPS[col.group].dot }} /><strong>{col.name}</strong>{look && DESAIN_NOTE[col.group] && <span className="small muted">{DESAIN_NOTE[col.group]}</span>}<span className="count">{items.length}</span></div>
                  <div className="column-body">
                    {pageItems(col.id, items).map((c) => (
                      <BoardCard key={c.id} board={board} card={c} colorOf={colorOf} canEdit={cardAccess(board, c, member) === "edit"} now={now} dragging={dragId === c.id}
                        help={helpByCard[c.id]} unread={cardReads?.ready ? unreadComments(c, member, cardReads.readAt(c.id)).length : 0}
                        look={look} people={people} me={member} canLead={canLead} onSetPic={setCardPic} onStart={startCard} source={sourceOf(c)}
                        onOpen={() => openCard(c)} onMove={async () => (await confirmOthers(c)) && setMove({ card: c })} onDragStart={() => setDragId(c.id)} onDragEnd={() => { setDragId(null); setDropCol(null); }} />
                    ))}
                    {!items.length && <div className="column-empty">{col.reasonRequired ? "Tidak ada yang tertahan" : "Kosong"}</div>}
                    {items.length > COL_PAGE && (
                      <Pager label={`kolom ${col.name}`} unit="kartu" pageSize={COL_PAGE} page={pageOf(col.id, items)} pages={Math.ceil(items.length / COL_PAGE)} total={items.length}
                        onPage={(n) => setColPage((p) => ({ ...p, [col.id]: n }))} />
                    )}
                    {older > 0 && <button type="button" className="btn btn-text btn-sm col-older" onClick={() => setOldDone(true)}>Tampilkan {older} kartu yang selesai sebelum bulan ini</button>}
                    {oldDone && col.group === "selesai" && !q.trim() && <button type="button" className="btn btn-text btn-sm col-older" onClick={() => { setOldDone(false); setColPage((p) => ({ ...p, [col.id]: 0 })); }}>Tampilkan bulan ini saja</button>}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
        </div>
        </>
      ) : view === "list" ? (
        <ListView board={board} cards={shown} colorOf={colorOf} onOpen={openCard} />
      ) : view === "timeline" ? (
        <BoardTimeline board={board} cards={shown} people={people} colorOf={colorOf} suffix={viewSuffix} />
      ) : (
        <BoardCalendar board={board} cards={shown} colorOf={colorOf} suffix={viewSuffix} />
      )}

      <div className="card card-pad-lg row-between bd-closed-row" style={{ padding: "12px 16px" }}>
        <span><strong>{q.trim() ? `Ditutup yang cocok (${closed.length} dari ${closedAll.length})` : `Ditutup (${closed.length})`}</strong> <span className="muted">· {Object.entries(CLOSED).map(([k, v]) => `${v.label} ${closed.filter((c) => c.closed === k).length}`).join(" · ")}. Kartu yang ditutup keluar dari board, alasannya tersimpan.</span></span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setArchive(true)}>Lihat arsip</button>
      </div>

      {selected && (
        <CardDetail key={selected.id} source={sourceOf(selected)} board={board} boards={boards} card={selected} access={cardAccess(board, selected, member)}
          people={selected.privateOwner ? members.filter((m) => m.email === selected.privateOwner) : people} allMembers={members} colorOf={colorOf} run={run} busy={busy} me={member} cardReads={cardReads}
          guestPeople={selected.privateOwner ? [] : members.filter((m) => board.members.some((x) => x.email === m.email && x.access === "tamu"))}
          onClose={closeCardView} onEdit={() => setForm({ card: selected })} />
      )}
      {cardId && !selected && !loading && (
        <Modal labelledBy="nf" onClose={closeCardView}><h2 id="nf" className="h-section">Kartu tidak ditemukan</h2><p>Kartu mungkin sudah dihapus. <Link to={`/tim/board/${slug}`}>Kembali ke board</Link></p></Modal>
      )}
      {form && (
        <CardFormDialog board={board} card={form.card} people={people} me={member} run={run} busy={busy} onClose={() => setForm(null)}
          {...(form.card?.privateOwner === member.email ? { places: privatePlaces(boards, member), privateBoard: boards.find((b) => b.kind === "pribadi" && b.ownerEmail === member.email) || null } : {})}
          onSaved={(id, place) => {
            setForm(null);
            if (!id) return closeCardView();
            if (place === "__tanpa_board") return navigate(`/tim/tugas/kartu/${id}`);
            const target = place ? boards.find((b) => b.id === place) : null;
            navigate(`/tim/board/${target?.slug || slug}/kartu/${id}`);
          }} />
      )}
      {move && <MoveDialog board={board} card={boardCards.find((c) => c.id === move.card.id) || move.card} presetColumnId={move.columnId} run={run} busy={busy} onClose={() => setMove(null)} />}
      {archive && <ArchiveDialog board={board} cards={closed} canEdit={canEdit} run={run} busy={busy} onOpen={(c) => { setArchive(false); openCard(c); }} onClose={() => setArchive(false)} />}
    </>
  );
}

