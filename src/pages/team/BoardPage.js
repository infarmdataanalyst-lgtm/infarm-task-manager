// /tim dan /tim/task/:id — board Kanban: Request → On Progress → Delay → Finish.
// Kartu bisa digeser maju/mundur (desktop) atau lewat "Pindah ke…" (desktop & HP).

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { STATUS, STATUSES } from "../../config";
import * as actions from "../../data/taskActions";
import { canLeaveRequest, involves, notPicMessage } from "../../data/taskModel";
import { daysBetween, isOverdue, parseDay, today } from "../../lib/dates";
import { Avatar, Pager, useAction, useConfirm, useNow } from "../../components/ui";
import TaskCard from "./TaskCard";
import { DESAIN_DOT, inThisMonth } from "../../data/boardModel";
import { inTeam } from "../../lib/roles";
import { CalendarDays, Columns3, Link as LinkIcon, Download, GanttChart } from "lucide-react";
import { CalendarView, Timeline, useNarrow } from "../../components/Schedule";
import BoardMobile from "../../components/BoardMobile";
import { FilterField } from "../../components/FilterSheet";
import { taskItem } from "../../lib/schedule";
import TaskDetail from "./TaskDetail";
import MoveDialog from "./MoveDialog";
import { Select } from "../../components/Controls";

// Setiap kolom menampilkan maksimal PAGE_SIZE kartu; sisanya lewat tombol ‹ › di bawah kolom.
const PAGE_SIZE = 10;
const FIRST_PAGES = { request: 0, on_progress: 0, delay: 0, finish: 0 };

// Pencarian: judul, brief, nama requester, dan divisi (tidak peka huruf besar/kecil, cocok sebagian).
const matchesQuery = (t, q) => [t.title, t.description, t.requesterName, t.division].some((v) => (v || "").toLowerCase().includes(q));

const byDue = (a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || new Date(a.createdAt) - new Date(b.createdAt);

function matchesDue(task, due) {
  if (due === "all") return true;
  if (due === "overdue") return isOverdue(task);
  if (!task.dueDate || task.status === "finish") return false;
  const diff = daysBetween(today(), parseDay(task.dueDate));
  return due === "today" ? diff === 0 : diff >= 0 && diff <= 7;
}

const DUE_LABEL = { today: "Deadline hari ini", week: "7 hari ke depan", overdue: "Lewat deadline" };
const VIEWS = [{ key: "board", label: "Board" }, { key: "timeline", label: "Timeline" }, { key: "kalender", label: "Kalender" }];
const STAGE_DOT = { request: DESAIN_DOT.belum, on_progress: DESAIN_DOT.berjalan, delay: DESAIN_DOT.tertahan, finish: DESAIN_DOT.selesai };

const canDrag = () => typeof window !== "undefined" && window.matchMedia("(min-width: 721px) and (pointer: fine)").matches;

// variant "uji" (10 Des 2026, /tim/desain-uji): tampilan baru atas data dan aturan yang sama dengan board Desain (task, lampiran,
// waktu kerja, arsip Drive, riwayat, MoveDialog, TaskDetail). Bedanya hanya tampilan: kartu angka bisa diklik untuk menyaring, kartu ringkas,
// Salin link form + Export CSV di baris filter (header sama dengan halaman lain). Board Desain lama (/tim) tidak berubah.
export default function BoardPage({ variant = "classic" }) {
  const { tasks, showToast, query, member, designers, colorOf, isNew, markRead, exportRef, readOnly, copyRequestLink, exportCsv } = useOutletContext();
  const uji = variant === "uji";
  const base = "/tim"; // 14 Des 2026: tampilan uji coba kini dipakai di /tim (satu-satunya board Desain)
  const narrow = useNarrow();
  const [stat, setStat] = useState(""); // uji: kartu angka yang dipilih (request | on_progress | delay | late | finish)
  const location = useLocation();
  const kanbanRef = useRef(null);
  // Tampilan Board / Timeline / Kalender (8 Des 2026), diingat per akun.
  const viewKey = `infarm_view_desain${uji ? "_uji" : ""}_${member.email}`;
  const [view, setViewState] = useState(() => { try { return localStorage.getItem(viewKey) || "board"; } catch { return "board"; } });
  const setView = (v) => { setViewState(v); try { localStorage.setItem(viewKey, v); } catch {} };
  const { id } = useParams();
  const navigate = useNavigate();
  const [run, busy] = useAction(showToast);
  // 1A (audit Direksi): Admin/SPV yang bertindak atas task milik PIC lain diminta konfirmasi dulu.
  const [confirmEl, confirm] = useConfirm();
  const othersTask = (t) => !!t.pic && t.pic !== member?.name;
  const confirmOthers = (t, verb) => !othersTask(t) ? Promise.resolve(true) : confirm({
    title: `${verb} task milik ${t.pic}?`,
    ok: `Ya, ${verb.toLowerCase()}`,
    body: <p style={{ margin: 0 }}>Task <b>{t.title}</b> dipegang {t.pic}. Perubahan ini tercatat atas nama Anda di riwayat task dan Audit.</p>,
  });
  const now = useNow();
  // "Tugas saya | Semua" untuk anggota Tim Desain (seperti production; dikembalikan 10 Des 2026).
  const [mine, setMine] = useState(false);
  const [pic, setPic] = useState("all");
  const [due, setDue] = useState("all");
  const [activeCol, setActiveCol] = useState("request");
  const [showAllFinished, setShowAllFinished] = useState(false);
  const [moving, setMoving] = useState(null); // { task, target }
  const [dragId, setDragId] = useState(null);
  const [dropCol, setDropCol] = useState(null);
  const [pages, setPages] = useState(FIRST_PAGES);
  const [follow, setFollow] = useState(null); // { id, status }: buka halaman tempat kartu yang baru dipindah
  const bodyRefs = useRef({});
  const goPage = useCallback((status, page) => {
    setPages((p) => ({ ...p, [status]: page }));
    bodyRefs.current[status]?.scrollTo?.({ top: 0 });
  }, []);
  // BOD hanya melihat: kartu tidak bisa digeser.
  const canDragCards = useMemo(canDrag, []);
  const draggable = canDragCards && !readOnly;

  // Task Finish lama yang tidak dimuat board: dari pencarian database dan dari link langsung.
  const [archive, setArchive] = useState([]);
  const [linked, setLinked] = useState(null); // { id, task|null }
  const q = query.trim().toLowerCase();
  useEffect(() => {
    if (q.length < 2) {
      setArchive([]);
      return undefined;
    }
    let alive = true;
    const timer = setTimeout(() => {
      actions.searchTasks(q).then((list) => alive && setArchive(list)).catch(() => alive && setArchive([]));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q]);
  const loadedIds = useMemo(() => new Set(tasks.map((t) => t.id)), [tasks]);
  const archiveHits = useMemo(() => archive.filter((t) => !loadedIds.has(t.id)), [archive, loadedIds]);
  const archiveIds = useMemo(() => new Set(archiveHits.map((t) => t.id)), [archiveHits]);

  const fromLoaded = id ? tasks.find((t) => t.id === id) || archiveHits.find((t) => t.id === id) : null;
  useEffect(() => {
    if (!id || fromLoaded || linked?.id === id) return undefined;
    let alive = true;
    actions.getTask(id).then((t) => alive && setLinked({ id, task: t && !t.deletedAt ? t : null })).catch(() => alive && setLinked({ id, task: null }));
    return () => {
      alive = false;
    };
  }, [id, fromLoaded, linked]);
  const selected = fromLoaded || (id && linked && linked.id === id ? linked.task : null);
  const notFound = !!id && !selected && !!linked && linked.id === id;

  // Membuka detail = akun ini sudah melihat task tersebut (badge "Baru" hilang untuk akun ini saja).
  useEffect(() => {
    if (selected) markRead(selected.id);
  }, [selected, markRead]);

  // Dari banner "Lihat": tampilkan kolom Request.
  const focusAt = location.state?.focus === "request" ? location.state.at : null;
  useEffect(() => {
    if (!focusAt) return;
    setActiveCol("request");
    goPage("request", 0);
    kanbanRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focusAt, goPage]);
  const closeDetail = useCallback(() => navigate(base), [navigate, base]);

  // Angka ringkas selalu dari SEMUA task (tidak terpengaruh filter).
  // Kolom Finish dan kartu angka Selesai = bulan ini, sama dengan Dashboard (18 Des 2026, audit Direksi 2A; dulu 30 hari).
  const recentFinished = (t) => inThisMonth(t.finishedAt);
  const chips = [
    { key: "request", label: "Request", sub: "belum mulai", value: tasks.filter((t) => t.status === "request").length },
    { key: "on_progress", label: "On Progress", sub: "berjalan", value: tasks.filter((t) => t.status === "on_progress").length },
    { key: "delay", label: "Delay", sub: "tertahan", value: tasks.filter((t) => t.status === "delay").length },
    { key: "late", label: "Terlambat", value: tasks.filter(isOverdue).length },
    { key: "finish", label: "Selesai bulan ini", value: tasks.filter((t) => t.status === "finish" && recentFinished(t)).length },
  ];

  const hasMine = inTeam(member, "desain") || tasks.some((t) => involves(t, member.name));
  const filtered = useMemo(() => {
    return [...tasks, ...archiveHits].filter(
      (t) =>
        (!mine || involves(t, member.name)) &&
        (pic === "all" || involves(t, pic)) &&
        matchesDue(t, due) &&
        (!q || matchesQuery(t, q)) &&
        (!stat || (stat === "late" ? isOverdue(t) : t.status === stat))
    );
  }, [tasks, archiveHits, q, mine, member.name, pic, due, stat]);

  const columns = STATUSES.map((s) => {
    let items = filtered.filter((t) => t.status === s);
    let hidden = 0;
    if (s === "finish") {
      items.sort((a, b) => new Date(b.finishedAt) - new Date(a.finishedAt));
      // Saat mencari, semua hasil Finish ditampilkan (tidak dibatasi bulan ini).
      if (!showAllFinished && !q) {
        const recent = items.filter(recentFinished);
        hidden = items.length - recent.length;
        items = recent;
      }
    } else {
      items.sort(byDue);
    }
    const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const page = Math.min(pages[s] || 0, pageCount - 1);
    return { status: s, items, total: items.length, hidden, page, pageCount, visible: items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) };
  });

  // Cari/filter berubah: semua kolom kembali ke halaman 1.
  useEffect(() => {
    setPages(FIRST_PAGES);
  }, [q, mine, pic, due, stat, showAllFinished]);

  // Setelah memindah kartu: kolom tujuan membuka halaman tempat kartu itu berada.
  useEffect(() => {
    if (!follow) return;
    const col = columns.find((c) => c.status === follow.status);
    const index = col ? col.items.findIndex((t) => t.id === follow.id) : -1;
    if (index < 0) return;
    setFollow(null);
    setActiveCol(follow.status);
    if (Math.floor(index / PAGE_SIZE) !== col.page) goPage(follow.status, Math.floor(index / PAGE_SIZE));
  }, [follow, columns, goPage]);

  const filtersActive = query || mine || pic !== "all" || due !== "all" || !!stat;

  const resetFilters = () => { setMine(false); setPic("all"); setDue("all"); setStat(""); };
  // Bagian atas board di HP (22 Des 2026, mockup Page 27): saringan aktif + jumlah task di board (Finish bulan ini saja, seperti kolomnya).
  const statLabel = chips.find((c) => c.key === stat)?.label;
  const activeFilters = [
    stat && { key: "stat", label: stat === "late" ? "Terlambat" : `Tahap: ${statLabel}`, clear: () => setStat("") },
    mine && { key: "mine", label: "Tugas saya", clear: () => setMine(false) },
    pic !== "all" && { key: "pic", label: `PIC: ${pic}`, clear: () => setPic("all") },
    due !== "all" && { key: "due", label: DUE_LABEL[due], clear: () => setDue("all") },
  ].filter(Boolean);
  const shownCount = columns.reduce((n, c) => n + c.total, 0);
  const boardCount = Math.max(shownCount, tasks.filter((t) => t.status !== "finish" || showAllFinished || recentFinished(t)).length);

  // Export CSV di header: task yang tampil sesuai filter/pencarian (semua halaman kolom, Finish mengikuti 30 hari / "lihat lainnya").
  const exportList = columns.flatMap((c) => c.items);
  useEffect(() => {
    if (!exportRef) return undefined;
    const today = new Date().toISOString().slice(0, 10);
    exportRef.current = {
      label: filtersActive ? "sesuai saringan Kanban" : "semua task di Kanban",
      filename: `infarm-kanban${filtersActive ? "-filter" : ""}-${today}.csv`,
      tasks: () => exportList,
    };
  });
  useEffect(() => () => {
    if (exportRef) exportRef.current = null;
  }, [exportRef]);

  const assign = (t, name) => run(() => actions.assignPic(t.id, name), `PIC "${t.title}": ${name}. Task tetap di Request sampai ${name} memulainya.`);
  const start = async (t) => {
    if (!(await confirmOthers(t, "Mulai"))) return;
    if (await run(() => actions.startTask(t.id), `"${t.title}" mulai dikerjakan. Waktu On Progress berjalan.`)) setFollow({ id: t.id, status: "on_progress" });
  };

  // Geser kartu: pindah langsung bila tidak perlu isian; selain itu buka dialog dengan tujuan terpilih.
  const drop = async (status) => {
    const t = tasks.find((x) => x.id === dragId);
    setDragId(null);
    setDropCol(null);
    if (!t || t.status === status) return;
    const leaving = t.status === "request" && status !== "request";
    if (leaving && t.pic && !canLeaveRequest(t, member)) return showToast(notPicMessage(t.pic), "error");
    const needsDialog = status === "finish" || status === "delay" || (leaving && !t.pic);
    if (!(await confirmOthers(t, "Pindahkan"))) return;
    if (needsDialog) setMoving({ task: t, target: status });
    else run(() => actions.moveTask(t.id, status), `Dipindahkan ke ${STATUS[status].label}.`).then((ok) => ok && setFollow({ id: t.id, status }));
  };

  return (
    <>
      {confirmEl}
      {narrow ? (
        <BoardMobile unit="task" views={VIEWS} view={view} onView={setView}
          primary={<button type="button" className="btn btn-secondary" onClick={copyRequestLink}><LinkIcon size={15} aria-hidden="true" /> Salin link form</button>}
          more={[{ label: "Export CSV (sesuai saringan)", Icon: Download, onClick: exportCsv }, { label: "Salin link form request", Icon: LinkIcon, onClick: copyRequestLink }]}
          filters={activeFilters} onClear={resetFilters} shown={shownCount} total={boardCount} filterKey={[q, mine, pic, due, stat].join("|")}
          stages={view === "board" ? columns.map((c) => ({ id: c.status, name: STATUS[c.status].label, count: c.total, dot: STAGE_DOT[c.status] })) : null} active={activeCol} onPick={setActiveCol}>
          <FilterField label="Tampilkan">
            <div className="segmented" role="group" aria-label="Tampilkan">
              <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>Semua</button>
              <button type="button" aria-pressed={mine} disabled={!hasMine} onClick={() => setMine(true)}>Tugas saya</button>
            </div>
            {!hasMine && <span className="small muted">Tidak ada tugas milik akun ini di board ini.</span>}
          </FilterField>
          <FilterField label="PIC">
            <Select className="select" aria-label="Saring PIC" value={pic} onChange={(e) => setPic(e.target.value)}>
              <option value="all">Semua PIC</option>
              {designers.map((d) => <option key={d.email} value={d.name}>{`${d.name} (${tasks.filter((t) => t.status !== "finish" && involves(t, d.name)).length})`}</option>)}
            </Select>
          </FilterField>
          <FilterField label="Deadline">
            <Select className="select" aria-label="Saring deadline" value={due} onChange={(e) => setDue(e.target.value)}>
              <option value="all">Semua deadline</option>
              <option value="today">Deadline hari ini</option>
              <option value="week">7 hari ke depan</option>
              {due === "overdue" && <option value="overdue">Lewat deadline</option>}
            </Select>
          </FilterField>
          <label className="bm-check"><input type="checkbox" checked={stat === "late"} onChange={(e) => setStat(e.target.checked ? "late" : "")} /> <span>Hanya yang terlambat ({tasks.filter(isOverdue).length})</span></label>
        </BoardMobile>
      ) : (
      <>
      <section aria-label={uji ? "Ringkasan, klik untuk menyaring" : "Ringkasan"} className="chips">
        {chips.map((c) => uji ? (
          // Uji coba: kartu angka menyaring task; semua kolom tetap tampil (task tetap di kolomnya, kolom lain kosong).
          <button key={c.key} type="button" className={`chip chip-btn ${c.key === "late" ? "late" : ""}`} aria-pressed={stat === c.key} onClick={() => setStat(stat === c.key ? "" : c.key)}>
            <span className={`dot dot-${c.key}`} />
            <span className="label">{c.label}{c.sub && <span className="chip-sub">{c.sub}</span>}</span>
            <strong>{c.value}</strong>
          </button>
        ) : (
          <div key={c.key} className={`chip ${c.key === "late" ? "late" : ""}`}>
            <span className={`dot dot-${c.key}`} />
            <span className="label">{c.label}{c.sub && <span className="chip-sub">{c.sub}</span>}</span>
            <strong>{c.value}</strong>
          </div>
        ))}
      </section>

      <div className="filter-bar">
        {/* Sama untuk semua peran (10 Des 2026): yang dibedakan hanya data yang terlihat, bukan tampilan. */}
        <div className="segmented" role="group" aria-label="Tampilkan">
          <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>Semua</button>
          {/* 9 (audit Direksi): bukan anggota Tim Desain dan tidak memegang task = pilihan ini nonaktif dengan keterangan. */}
          <button type="button" aria-pressed={mine} disabled={!hasMine} title={hasMine ? undefined : "Anda bukan anggota Tim Desain dan tidak memegang task di sini, jadi tidak punya tugas di board ini."} onClick={() => setMine(true)}>Tugas saya</button>
        </div>
        {uji || designers.length > 6 ? (
          // Desain (uji coba): filter PIC berupa dropdown seperti board tim lain (10 Des 2026).
          // Board Desain: tombol nama selama timnya kecil; lebih dari 6 desainer = dropdown dengan kotak cari (16.5).
          <Select className="select" aria-label="Saring PIC" value={pic} onChange={(e) => setPic(e.target.value)}>
            <option value="all">Semua PIC</option>
            {designers.map((d) => (
              <option key={d.email} value={d.name}>{`${d.name} (${tasks.filter((t) => t.status !== "finish" && involves(t, d.name)).length})`}</option>
            ))}
          </Select>
        ) : (
          <div className="pills scroll-row" role="group" aria-label="Saring PIC">
            {designers.map((d) => {
              const count = tasks.filter((t) => t.status !== "finish" && involves(t, d.name)).length;
              return (
                <button key={d.email} type="button" className="pill pill-avatar" aria-pressed={pic === d.name} onClick={() => setPic(pic === d.name ? "all" : d.name)}>
                  <Avatar name={d.name} color={d.color} size={24} /> {d.name} ({count})
                </button>
              );
            })}
          </div>
        )}
        <Select className="select" aria-label="Saring deadline" value={due} onChange={(e) => setDue(e.target.value)}>
          <option value="all">Semua deadline</option>
          <option value="today">Deadline hari ini</option>
          <option value="week">7 hari ke depan</option>
          <option value="overdue">Terlambat</option>
        </Select>
        {filtersActive && (
          <button type="button" className="btn btn-text" onClick={resetFilters}>
            Hapus saringan
          </button>
        )}
        <span className="segmented" role="group" aria-label="Tampilan" style={{ marginLeft: "auto" }}>
          <button type="button" aria-pressed={view === "board"} onClick={() => setView("board")}><Columns3 size={15} aria-hidden="true" /> Board</button>
          <button type="button" aria-pressed={view === "timeline"} onClick={() => setView("timeline")}><GanttChart size={15} aria-hidden="true" /> Timeline</button>
          <button type="button" aria-pressed={view === "kalender"} onClick={() => setView("kalender")}><CalendarDays size={15} aria-hidden="true" /> Kalender</button>
        </span>
        {uji && (
          <>
            <button type="button" className="btn btn-secondary" data-tour="form-csv" onClick={exportCsv}><Download size={16} aria-hidden="true" /> Export CSV</button>
            <button type="button" className="btn btn-secondary" data-tour="form-csv" onClick={copyRequestLink}><LinkIcon size={16} aria-hidden="true" /> Salin link form</button>
          </>
        )}
      </div>
      </>
      )}

      {view !== "board" ? (
        <DesignSchedule view={view} tasks={filtered} designers={designers} colorOf={colorOf} base={base} />
      ) : (
      <>
      <section aria-label="Kanban" className={`kanban ${uji ? "kanban-uji" : ""}`} ref={kanbanRef}>
        {columns.map((c) => (
          <div
            key={c.status}
            className={`column column-${c.status} ${activeCol === c.status ? "active" : ""} ${dropCol === c.status ? "drop-target" : ""}`}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              if (dropCol !== c.status) setDropCol(c.status);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setDropCol(null)}
            onDrop={(e) => {
              e.preventDefault();
              drop(c.status);
            }}
          >
            <div className="column-head">
              <span className={`dot dot-${c.status}`} style={{ width: 10, height: 10, borderRadius: 9999, display: "inline-block" }} />
              <span style={{ fontWeight: 700 }}>{STATUS[c.status].label}</span>
              <span className="small muted">{STATUS[c.status].note}</span>
              <span className="count">{c.total}</span>
            </div>
            <div className="column-body" ref={(el) => (bodyRefs.current[c.status] = el)}>
              {c.total === 0 && <p className="column-empty">{filtersActive ? "Tidak ada yang cocok dengan saringan." : "Kosong"}</p>}
              {c.visible.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  isNew={isNew(t)}
                  fromArchive={archiveIds.has(t.id)}
                  now={now}
                  member={member}
                  designers={designers}
                  colorOf={colorOf}
                  busy={busy}
                  readOnly={readOnly}
                  draggable={draggable}
                  dragging={dragId === t.id}
                  onDragStart={(task) => setDragId(task.id)}
                  onDragEnd={() => { setDragId(null); setDropCol(null); }}
                  onAssign={assign}
                  onStart={start}
                  onMove={async (task) => (await confirmOthers(task, "Pindahkan")) && setMoving({ task })}
                  compact={uji}
                  base={base}
                />
              ))}
              {c.pageCount > 1 && <Pager label={`kolom ${STATUS[c.status].label}`} unit="task" pageSize={PAGE_SIZE} page={c.page} pages={c.pageCount} total={c.total} onPage={(n) => goPage(c.status, n)} />}
              {c.status === "finish" && (c.hidden > 0 || showAllFinished) && (
                <button type="button" className="btn btn-text" onClick={() => setShowAllFinished(!showAllFinished)}>
                  {showAllFinished ? "Tampilkan bulan ini saja" : `Lihat ${c.hidden} task yang selesai sebelum bulan ini`}
                </button>
              )}
            </div>
          </div>
        ))}
      </section>
      </>
      )}

      {notFound && (
        <div className="modal-wrap">
          <div className="modal" role="alertdialog" aria-labelledby="nf-title">
            <h2 id="nf-title" className="h-section">Task tidak ditemukan</h2>
            <p>Task ini mungkin sudah dihapus.</p>
            <div className="modal-actions"><button type="button" className="btn btn-primary" onClick={closeDetail}>Kembali ke board</button></div>
          </div>
        </div>
      )}
      {selected && !moving && (
        <TaskDetail
          task={selected}
          now={now}
          member={member}
          designers={designers}
          colorOf={colorOf}
          run={run}
          busy={busy}
          readOnly={readOnly}
          onClose={closeDetail}
          onAssign={assign}
          onStart={start}
          onMove={async (task, target) => (await confirmOthers(task, "Pindahkan")) && setMoving({ task, target })}
        />
      )}
      {moving && !readOnly && (
        <MoveDialog
          key={moving.task.id}
          task={tasks.find((t) => t.id === moving.task.id) || moving.task}
          initialTarget={moving.target}
          designers={designers}
          member={member}
          run={run}
          busy={busy}
          onClose={() => setMoving(null)}
          onDone={(status) => {
            setFollow({ id: moving.task.id, status });
            setMoving(null);
          }}
        />
      )}
    </>
  );
}

// Timeline (per desainer) dan Kalender task Desain: mulai dikerjakan sampai deadline; Request = hanya deadline.
function DesignSchedule({ view, tasks, designers, colorOf, base = "/tim" }) {
  const items = tasks.filter((t) => (t.dueDate || (t.status === "finish" && t.finishedAt)) && (t.status !== "finish" || daysBetween(t.finishedAt || t.dueDate, new Date()) <= 30)).map((t) => ({ ...taskItem(t, colorOf(t.pic)), href: `${base}/task/${t.id}` }));
  if (view === "kalender") return <CalendarView items={items} />;
  const rows = [...designers.map((d) => ({ key: d.email, label: <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><Avatar name={d.name} email={d.email} color={colorOf(d.name)} size={24} /><span className="tl-rowlabel"><strong>{d.name}</strong><span className="small muted">{items.filter((it) => it.pic === d.name && !it.done).length} task aktif</span></span></span>, items: items.filter((it) => it.pic === d.name) }))];
  const none = items.filter((it) => !it.pic || !designers.some((d) => d.name === it.pic));
  if (none.length) rows.push({ key: "none", label: <span className="tl-rowlabel"><strong>Belum ada PIC</strong><span className="small muted">di kolom Request</span></span>, items: none });
  const unscheduled = tasks.filter((t) => !t.dueDate && t.status !== "finish").map((t) => ({ id: t.id, title: t.title, sub: `${t.requesterName} (${t.division})`, href: `${base}/task/${t.id}` }));
  return <Timeline rows={rows} labelTitle="Desainer" unit="desainer" unscheduled={unscheduled} />;
}
