// /tim/tugas — Tugas saya (8 Des 2026): semua kartu, subtask, dan task desain milik akun ini dari semua board,
// dikelompokkan per deadline. Samping: bantuan yang diminta dan komentar baru di kartu miliknya.

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { Avatar, Modal, useAction } from "../../components/ui";
import { STATUS } from "../../config";
import { daysBetween, fmtDayShort, parseDay, today } from "../../lib/dates";
import { useBoards } from "../../data/useBoards";
import { isSpv, myTeams } from "../../lib/roles";
import { ymd } from "../../lib/schedule";
import { CalendarView, useNarrow } from "../../components/Schedule";
import { ActiveFilters, FilterButton, FilterField } from "../../components/FilterSheet";
import { CalendarDays, ChevronRight, List, Plus } from "lucide-react";
import { canCheckSubtask, cardAccess, columnOf, groupOf, HELP_STATUS, helpStatusText, privatePlaces, subtaskStage } from "../../data/boardModel";
import { helpStatus, updateSubtask } from "../../data/boardStore";
import Infarm360 from "../../components/Infarm360";
import { calendarItemOf, useInfarm360 } from "../../data/infarm360";
import { CardFormDialog } from "./CardDialogs";
import CardDetail from "./CardDetail";
import { DateInput, Select } from "../../components/Controls";

// Banyak tugas (16.6): 10 baris per kelompok lalu "Tampilkan N lainnya"; kelompok jauh dilipat bila tugas lebih dari 30.
const GROUP_ROWS = 10;
const FOLD_FROM = 30;
const FILTERS = [["semua", "Semua"], ["hari", "Hari ini"], ["minggu", "Minggu ini"], ["telat", "Terlambat"]];

// Waktu komentar ringkas (21.11): "hari ini 11.37", "kemarin", atau tanggal.
function whenText(iso) {
  const d = new Date(iso);
  const n = daysBetween(d, new Date());
  if (n <= 0) return `hari ini ${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
  if (n === 1) return "kemarin";
  return fmtDayShort(ymd(d));
}

// Warna label tim di Tugas saya (urutan tim akun ini).
const TEAM_COLORS = ["#00843b", "#b45309", "#0e7490", "#7c3aed", "#be185d"];

function bucket(due) {
  if (!due) return "tanpa";
  const d = daysBetween(today(), parseDay(due));
  if (d < 0) return "telat";
  if (d === 0) return "hari";
  if (d <= 7) return "minggu";
  return "nanti";
}
const BUCKETS = [["telat", "Terlambat"], ["hari", "Hari ini"], ["minggu", "7 hari ke depan"], ["nanti", "Nanti"], ["tanpa", "Tanpa deadline"]];

// Layar kosong dengan langkah (16 Des 2026, mockup kemudahan 2.2). SPV tidak otomatis anggota tim (keputusan 6.1 B),
// jadi langkah keduanya menyebut menambahkan diri sebagai anggota supaya bisa menjadi PIC.
function EmptyTasks({ member, boards }) {
  const own = myTeams(member).map((t) => boards.find((b) => b.id === t.boardId)).filter(Boolean);
  const spv = isSpv(member) && !own.length;
  const target = own[0] || (spv ? boards.find((b) => member.spvDivisions.includes(b.divisionId)) : null);
  const href = target ? (target.kind === "desain" ? "/tim" : `/tim/board/${target.slug}`) : null;
  return (
    <div className="mt-empty" role="status">
      <h2 className="h-section">Belum ada tugas</h2>
      <p className="small muted" style={{ margin: 0 }}>Tugas muncul di sini setelah Anda menjadi PIC kartu atau subtask, atau setelah menambah tugas pribadi.</p>
      <ol className="small">
        <li>{own.length ? "Buka board tim dan lihat kartu yang berjalan." : spv ? "Buka board tim di divisi Anda." : "Minta SPV divisi menambahkan akun Anda ke tim."}</li>
        <li>{spv ? <>Supaya bisa dipilih menjadi PIC, tambahkan akun Anda sebagai anggota tim di <Link to="/tim/divisi">Divisi &amp; tim</Link>.</> : "Tambah kartu baru, atau minta SPV menjadikan Anda PIC."}</li>
        <li>Isi deadline subtask supaya muncul di kalender.</li>
      </ol>
      <div className="row" style={{ gap: 8 }}>
        {href && <Link className="btn btn-primary" to={href}>Buka board {target.name.replace(/^Tim /, "")}</Link>}
        <Link className="btn btn-outline" to="/tim/panduan">Buka panduan</Link>
      </div>
    </div>
  );
}

export default function MyTasksPage() {
  const { member, members = [], tasks, colorOf, showToast, cardReads } = useOutletContext();
  const { cardId } = useParams();
  // allBoards/allCards: termasuk board pribadi (11 Des 2026: tugas pribadi tampil di sini dengan label "Pribadi").
  const { allBoards: boards, allCards: cards, boards: teamBoards = [], privateBoards = [], loading } = useBoards();
  // 12 Des 2026 (mockup Page 13): papan pribadi tidak lagi tampil sebagai kanban. + Tugas pribadi memilih Tempat: board tim tempat akun ini
  // menjadi anggota, atau Tanpa board (kartu di papan pribadinya, dibuka sebagai pop-up di /tim/tugas/kartu/:id).
  const [privForm, setPrivForm] = useState(null); // { card } saat dialog tugas pribadi terbuka (card null = baru)
  const [run, busy] = useAction(showToast);
  const navigate = useNavigate();
  const [filter, setFilter] = useState("semua");
  const [groupBy, setGroupBy] = useState("deadline");
  const [team, setTeam] = useState("semua");
  const [mode, setMode] = useState("daftar"); // daftar | kalender
  const [help, setHelp] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [search, setSearch] = useState("");
  // Banyak tugas (16.6): kelompok jauh dilipat bila tugas > FOLD_FROM; pilihan buka/lipat diingat per akun.
  const foldKey = `infarm_mt_fold_${member.email}`;
  const [foldPref, setFoldPref] = useState(() => { try { return JSON.parse(localStorage.getItem(foldKey) || "{}"); } catch { return {}; } });
  const toggleFold = (k, now) => {
    const next = { ...foldPref, [k]: !now };
    setFoldPref(next);
    try { localStorage.setItem(foldKey, JSON.stringify(next)); } catch {}
  };
  const me = member.name;
  const row360 = useInfarm360(member.email);
  // Tugas pribadi (11 Des 2026, mockup Page 10): board pribadi dibuat otomatis saat pertama dipakai; PIC = akun ini.
  const myPrivate = privateBoards.find((b) => b.ownerEmail === member.email);
  // Pop-up tugas tanpa board (/tim/tugas/kartu/:id). Kartu pribadi di board tim dialihkan ke board-nya.
  const openCard = cardId ? cards.find((c) => c.id === cardId) : null;
  const openBoard = openCard ? boards.find((b) => b.id === openCard.boardId) : null;
  const [editCard, setEditCard] = useState(null); // ubah kartu tim dari pop-up Tugas saya
  const places = useMemo(() => privatePlaces(teamBoards, member), [teamBoards, member]);
  const newPrivate = () => setPrivForm({ card: null });
  const people = [{ email: member.email, name: member.name, color: member.color }];

  const items = useMemo(() => {
    const out = [];
    cards.forEach((c) => {
      const b = boards.find((x) => x.id === c.boardId);
      if (!b || c.closed) return;
      const col = columnOf(b, c);
      const canEdit = cardAccess(b, c, member) === "edit";
      const noBoard = b.kind === "pribadi"; // Tanpa board: hanya di Tugas saya
      const priv = !!c.privateOwner;
      const label = noBoard ? "Pribadi" : b.name;
      const slug = noBoard ? "pribadi" : b.slug;
      // Semua kartu dibuka sebagai pop-up di Tugas saya (12 Des 2026, catatan uji F3); board-nya lewat "Buka di board".
      const href = `/tim/tugas/kartu/${c.id}`;
      if (c.pic === me && groupOf(b, c) !== "selesai") {
        out.push({ key: `k-${c.id}`, kind: priv ? "Tugas pribadi" : "Kartu", line: priv ? ["Tugas pribadi", c.category].filter(Boolean).join(" · ") : "Kartu · Anda PIC", title: c.title, crumb: [noBoard ? "tanpa board" : b.name, priv ? c.category : null].filter(Boolean).join(" · "),
          column: col?.name, due: c.targetDate, href, board: label, slug, who: c.pic, priv });
      }
      c.subtasks.filter((s) => s.pic === me && !s.done).forEach((s) => out.push({
        key: `s-${s.id}`, kind: "Subtask", line: `Subtask · ${c.title}`, title: s.title, crumb: `${label} › ${c.title}`, column: b.columns.find((x) => x.id === s.columnId)?.name || col?.name,
        due: s.dueDate, start: s.startDate, href, board: label, slug, who: s.pic, sub: s, card: c, canEdit, priv,
        // Tandai selesai bila tahap subtask sudah dicapai kartu (16 Des 2026, 4.2 A); alasannya tertulis di baris, bukan hanya tooltip.
        stageOk: canCheckSubtask(b, c, s), stageName: b.columns.find((x) => x.id === s.columnId)?.name, stagePos: subtaskStage(b, c, s),
      }));
    });
    tasks.filter((t) => t.pic === me && t.status !== "finish").forEach((t) => out.push({
      key: `t-${t.id}`, kind: "Task desain", line: `Task desain · ${t.requesterName} (${t.division})`, title: t.title, crumb: `Tim Desain · ${t.requesterName} (${t.division})`, column: STATUS[t.status]?.label, due: t.dueDate, start: t.status !== "request" && t.startedAt ? ymd(new Date(t.startedAt)) : null, href: `/tim/task/${t.id}`, board: "Tim Desain", slug: "desain", who: t.pic,
    }));
    return out.sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  }, [cards, boards, tasks, member, me]);

  const myCards = useMemo(() => cards.filter((c) => c.pic === me || c.subtasks.some((s) => s.pic === me)), [cards, me]);
  const askedIds = useMemo(() => cards.filter((c) => c.history.some((h) => h.action === "bantuan_diminta" && h.actorName === me)).map((c) => c.id).join(","), [cards, me]);
  useEffect(() => {
    let alive = true;
    const ids = askedIds ? askedIds.split(",") : [];
    helpStatus(ids).then((h) => alive && setHelp(h.filter((x) => x.createdByName === me))).catch(() => {});
    return () => { alive = false; };
  }, [askedIds, me]);
  const comments = myCards
    .flatMap((c) => c.comments.filter((m) => m.authorName !== me && daysBetween(m.createdAt, new Date()) <= 7).map((m) => ({ ...m, card: c, board: boards.find((b) => b.id === c.boardId) })))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6);

  // Anggota di lebih dari satu tim (mis. Arum: Desain + Content Creator): label warna tim + filter Tim.
  const teamList = useMemo(() => {
    const slugs = [...new Set([...myTeams(member).map((t) => t.slug), ...items.map((it) => it.slug)])];
    return slugs.map((slug, i) => {
      const b = boards.find((x) => x.slug === slug);
      return { slug, name: slug === "pribadi" ? "Pribadi" : (b?.name || "Tim Desain").replace(/^Tim /, ""), color: slug === "pribadi" ? "#6b4e3d" : TEAM_COLORS[i % TEAM_COLORS.length] };
    });
  }, [member, items, boards]);
  const multiTeam = teamList.length > 1;
  // 16 Des 2026: akun tanpa tim (mis. SPV yang belum ditambahkan sebagai anggota, Direksi) tidak melihat "Semua tim saya (0)",
  // yang terbaca seperti akunnya belum masuk tim. Angka dalam kurung = jumlah tugas.
  const allLabel = myTeams(member).length ? "Semua tim saya" : "Semua tugas saya";
  const teamOf = (slug) => teamList.find((t) => t.slug === slug);
  const needle = search.trim().toLowerCase();
  const inTeamFilter = (it) => (team === "semua" || it.slug === team)
    && (!needle || `${it.title} ${it.crumb} ${it.column} ${it.board || ""} ${teamOf(it.slug)?.name || ""}`.toLowerCase().includes(needle));
  // Penilaian 360 di Kalender: bukan pekerjaan tim, jadi hanya tampil saat tidak disaring per tim.
  const cal360 = calendarItemOf(row360);
  const item360 = cal360 && team === "semua" && `${cal360.title} ${cal360.sub}`.toLowerCase().includes(needle) ? cal360 : null;
  const shown = items.filter(inTeamFilter).filter((it) => filter === "semua" || bucket(it.due) === filter || (filter === "minggu" && ["hari", "telat"].includes(bucket(it.due))));
  const groups = groupBy === "deadline"
    ? BUCKETS.map(([k, label]) => ({ key: k, label, items: shown.filter((it) => bucket(it.due) === k) }))
    : [...new Set(shown.map((it) => it.board))].map((b) => ({ key: b, label: b, items: shown.filter((it) => it.board === b) }));
  const lateN = items.filter(inTeamFilter).filter((it) => bucket(it.due) === "telat").length;
  // HP (22 Des 2026): satu baris Saring · tampilan · Tugas pribadi; tim, cari, dan Kelompokkan ada di lembar Saring.
  const narrow = useNarrow();
  const mobileFilters = [
    team !== "semua" && { key: "team", label: `Tim: ${teamOf(team)?.name || team}`, clear: () => setTeam("semua") },
    needle && { key: "q", label: `Cari: ${search.trim()}`, clear: () => setSearch("") },
  ].filter(Boolean);
  const clearMobile = () => { setTeam("semua"); setSearch(""); };
  const mobileBar = narrow && (
    <div className="bm">
      <div className="bm-bar">
        <FilterButton title="Saring tugas" filters={mobileFilters} onClear={clearMobile} apply={`Tampilkan ${mode === "kalender" ? items.filter(inTeamFilter).length : shown.length} tugas`}>
          <FilterField label="Tim">
            <Select className="select" aria-label="Saring tim" value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value="semua">{`${allLabel} (${items.length})`}</option>
              {teamList.map((t) => <option key={t.slug} value={t.slug}>{`${t.name} (${items.filter((it) => it.slug === t.slug).length})`}</option>)}
            </Select>
          </FilterField>
          <FilterField label="Cari"><input className="input" type="search" placeholder="Cari di tugas saya" aria-label="Cari di tugas saya" value={search} onChange={(e) => setSearch(e.target.value)} /></FilterField>
          {mode === "daftar" && (
            <FilterField label="Kelompokkan">
              <Select className="select" aria-label="Kelompokkan" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}><option value="deadline">Deadline</option><option value="board">Tim</option></Select>
            </FilterField>
          )}
        </FilterButton>
        <Select className="select bm-view" aria-label="Tampilan" value={mode} onChange={(e) => setMode(e.target.value)}><option value="daftar">Daftar</option><option value="kalender">Kalender</option></Select>
        <span className="bm-primary mt-actions"><button type="button" className="btn btn-add" disabled={busy} onClick={newPrivate}><Plus size={16} aria-hidden="true" /> <span className="bm-ellipsis">Tugas pribadi</span></button></span>
      </div>
      <ActiveFilters filters={mobileFilters} onClear={clearMobile} text={`Menampilkan ${items.filter(inTeamFilter).length} dari ${items.length} tugas`} />
      {mode === "daftar" && (
        <div className="segmented bm-seg" role="group" aria-label="Saring waktu">
          {FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}{k === "telat" && lateN > 0 && <span className="bm-n">{lateN}</span>}</button>)}
        </div>
      )}
    </div>
  );

  // Kiri baris alat: sama persis di Daftar dan Kalender (posisi tidak berubah saat berganti tampilan).
  const toolbarLeft = (
    <>
      <span className="segmented" role="group" aria-label="Tampilan">
        <button type="button" aria-pressed={mode === "daftar"} onClick={() => setMode("daftar")}><List size={15} aria-hidden="true" /> Daftar</button>
        <button type="button" aria-pressed={mode === "kalender"} onClick={() => setMode("kalender")}><CalendarDays size={15} aria-hidden="true" /> Kalender</button>
      </span>
      <Select className="select mt-team-select" aria-label="Saring tim" value={team} onChange={(e) => setTeam(e.target.value)}>
        <option value="semua">{allLabel} ({items.length})</option>
        {teamList.map((t) => <option key={t.slug} value={t.slug}>{t.name} ({items.filter((it) => it.slug === t.slug).length})</option>)}
      </Select>
      <input className="input mt-search" type="search" placeholder="Cari di tugas saya" aria-label="Cari di tugas saya" value={search} onChange={(e) => setSearch(e.target.value)} />
    </>
  );

  return (
    <>
      {/* Tata letak tetap (12 Des 2026, mockup Page 12 nomor 12.2): tombol aksi selalu dua di kanan atas; baris alat selalu ada dengan
          Daftar | Kalender + saringan tim di kiri, kontrol khusus tampilan di kanan. Tidak ada tombol yang muncul/hilang menggeser tombol lain. */}
      <div className="pd-title-row mt-title-row hp-title">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page" style={{ margin: 0 }}>Tugas saya</h1>
          <p className="small muted" style={{ margin: 0 }}>Kartu, subtask, dan tugas pribadi dari semua tim Anda, diurutkan dari deadline terdekat.</p>
        </div>
        {!narrow && (
          <span className="row mt-actions" style={{ gap: 8 }}>
            <button type="button" className="btn btn-add" disabled={busy} onClick={newPrivate}><Plus size={16} aria-hidden="true" /> Tugas pribadi</button>
          </span>
        )}
      </div>
      {mobileBar}
      {mode === "kalender" ? (
        <CalendarView toolbar={narrow ? null : toolbarLeft} items={[item360, ...items.filter(inTeamFilter).map((it) => ({
          id: it.key, title: it.title, sub: it.crumb, start: it.start || null, end: it.due || null,
          color: multiTeam ? teamOf(it.slug)?.color : colorOf(it.who), late: bucket(it.due) === "telat", href: it.href,
        }))].filter((it) => it && (it.start || it.end))} />
      ) : (
      <>
      {!narrow && (
      <div className="tl-toolbar">
        <div className="row tl-toolbar-left" style={{ gap: 8 }}>{toolbarLeft}</div>
        <div className="row tl-toolbar-right" style={{ gap: 8 }}>
          <span className="segmented" role="group" aria-label="Saring">
            {FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}{k === "telat" && <span className="mt-count">{lateN}</span>}</button>)}
          </span>
          <label className="pd-filter">Kelompokkan
            <Select className="select" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}><option value="deadline">Deadline</option><option value="board">Tim</option></Select>
          </label>
        </div>
      </div>
      )}
      <div className="bd-mytasks">
        <div className="stack" style={{ minWidth: 0 }}>
          <Infarm360 row={row360} />
          {loading && <p className="muted">Memuat…</p>}
          {!loading && !shown.length && (items.length ? <p className="empty-box">Tidak ada tugas untuk saringan ini.</p> : <EmptyTasks member={member} boards={teamBoards} />)}
          {/* 21.11 (16 Des 2026): semua kelompok dalam satu kartu bersekat; kelompok kosong tetap tampil dengan "tidak ada"
              supaya jelas memang kosong. Tim = kotak warna kecil + teks, tahap = teks biasa (bukan pil yang terlihat seperti tombol). */}
          {!loading && shown.length > 0 && (
          <section className="card mt-list" aria-label="Daftar tugas">
          {groups.filter((g) => g.items.length || (groupBy === "deadline" && filter === "semua" && !needle && g.key !== "tanpa")).map((g) => {
            const empty = !g.items.length;
            const folded = empty || (!needle && (foldPref[g.key] ?? (!["telat", "hari", "minggu"].includes(g.key) && shown.length > FOLD_FROM)));
            return (
            <div key={g.key} className="bd-mt-group" role="group" aria-label={g.label}>
              <button type="button" className="bd-mt-head bd-mt-fold" aria-expanded={!folded} disabled={empty} onClick={() => toggleFold(g.key, folded)}>
                <ChevronRight size={16} className={folded ? "" : "open"} aria-hidden="true" />
                <strong style={{ color: g.key === "telat" && !empty ? "var(--rose-700)" : undefined }}>{g.label}</strong>
                <span className="muted">{empty ? "tidak ada" : g.items.length}</span>
                {/* 16 Des 2026 (2.1): ajakan mengisi deadline. */}
                {g.key === "tanpa" && <span className="small muted mt-group-hint">Isi deadline supaya muncul di kalender.</span>}
              </button>
              {!folded && <>
              {/* 12 Des 2026: judul kolom supaya label di kanan jelas artinya. */}
              <div className="bd-mt-row bd-mt-colhead" aria-hidden="true"><span /><span>Tugas</span><span>Tim</span><span>Tahap sekarang</span><span>Deadline</span></div>
              {(!expanded[g.key] ? g.items.slice(0, GROUP_ROWS) : g.items).map((it) => {
                const b = bucket(it.due);
                const t = teamOf(it.slug);
                return (
                  <div key={it.key} className={`bd-mt-row ${it.sub ? "" : "no-check"}`}>
                    {it.sub ? (
                      <input type="checkbox" className="checkbox" checked={false} disabled={!it.canEdit || !it.stageOk || busy}
                        aria-label={it.stageOk ? `Tandai selesai: ${it.title}` : `${it.title}: kartu belum di tahap ${it.stageName}`}
                        title={it.stageOk ? undefined : `Bisa ditandai selesai setelah kartu dipindahkan ke tahap ${it.stageName}.`}
                        onChange={() => run(() => updateSubtask(it.card, it.sub, { done: true }), "Subtask selesai.")} />
                    ) : <span style={{ width: 18 }} aria-hidden="true" />}
                    <Link to={it.href} className="grow stack bd-mt-title" style={{ gap: 2 }}>
                      <strong>{it.title}</strong>
                      <span className="small muted">{it.line}</span>
                      {/* 16 Des 2026 (2.1): alasan centang terkunci tertulis di baris (tooltip tidak tampil di HP). */}
                      {it.sub && it.stagePos === "nanti" && <span className="small mt-stage-note">Bisa dicentang saat kartu di tahap {it.stageName}</span>}
                      {it.sub && it.stagePos === "lalu" && <span className="small mt-stage-note">Tahap {it.stageName} sudah dilewati, masih bisa dicentang</span>}
                    </Link>
                    <span className="bd-mt-cell mt-team" aria-label="Tim">
                      <span className="sq" style={{ background: it.slug === "pribadi" ? "var(--zinc-400)" : t?.color }} aria-hidden="true" />
                      {it.slug === "pribadi" ? "Pribadi" : t?.name || it.board}
                      {it.priv && it.slug !== "pribadi" && <span className="muted"> · pribadi</span>}
                    </span>
                    <span className="bd-mt-cell" aria-label="Tahap sekarang">{it.column}</span>
                    <span className="bd-mt-due" aria-label="Deadline">
                      {b === "telat" ? <strong className="mt-due late">lewat {daysBetween(parseDay(it.due), today())} hari</strong>
                        : b === "hari" ? <strong className="mt-due today">hari ini</strong>
                        : it.due ? <strong className="mt-due">{fmtDayShort(it.due)}</strong>
                        : it.sub && it.canEdit ? (
                          <DateInput className="btn btn-sm mt-add-due" placeholder="Deadline" aria-label={`Isi deadline: ${it.title}`} value=""
                            min={it.sub.startDate || undefined} disabled={busy}
                            onChange={(e) => e.target.value && run(() => updateSubtask(it.card, it.sub, { dueDate: e.target.value }), "Deadline subtask disimpan.")} />
                        ) : <span className="small muted">–</span>}
                    </span>
                  </div>
                );
              })}
              {g.items.length > GROUP_ROWS && (
                <div className="bd-mt-more">
                  <button type="button" className="btn btn-text btn-sm" onClick={() => setExpanded({ ...expanded, [g.key]: !expanded[g.key] })}>
                    {expanded[g.key] ? "Tampilkan lebih sedikit" : `Tampilkan ${g.items.length - GROUP_ROWS} lainnya`}
                  </button>
                </div>
              )}
              </>}
            </div>
            );
          })}
          </section>
          )}
        </div>
        <aside className="stack" style={{ minWidth: 0 }}>
          {/* 21.11: panel kanan tanpa kotak di dalam kotak; tiap bantuan/komentar dipisah garis tipis, status bantuan berupa teks. */}
          <section className="card card-pad-lg mt-side" aria-labelledby="mt-help">
            <h2 id="mt-help" className="h-section">Bantuan yang diminta</h2>
            {!help.length && <p className="small muted" style={{ margin: 0 }}>Belum ada. Minta bantuan tim lain dari detail kartu.</p>}
            {help.map((h) => {
              const card = cards.find((c) => c.id === h.cardId);
              const b = boards.find((x) => x.id === card?.boardId);
              const done = h.group === "selesai";
              return (
                <div key={h.id} className="mt-side-item">
                  <strong className="small">{h.title}</strong>
                  <span className="small muted">ke {h.targetName || (h.target === "desain" ? "Tim Desain" : h.target)}{h.dueDate ? ` · deadline ${fmtDayShort(h.dueDate)}` : ""}{card ? <> · untuk <Link to={`/tim/board/${b?.slug}/kartu/${card.id}`}>{card.title}</Link></> : ""}</span>
                  <span className={`small mt-help-st ${done ? "done" : ""}`}>{done ? HELP_STATUS.finish : helpStatusText(h)}{h.resultLinks?.length ? ` · ${h.resultLinks.length} link hasil` : ""}</span>
                </div>
              );
            })}
          </section>
          <section className="card card-pad-lg mt-side" aria-labelledby="mt-com">
            <h2 id="mt-com" className="h-section">Komentar baru di kartu yang Anda ikuti</h2>
            {!comments.length && <p className="small muted" style={{ margin: 0 }}>Tidak ada komentar baru 7 hari terakhir.</p>}
            {comments.map((m) => (
              <div key={m.id} className="mt-side-item row" style={{ gap: 10, alignItems: "flex-start", flexWrap: "nowrap" }}>
                <Avatar name={m.authorName} color={colorOf(m.authorName)} size={26} />
                <div className="stack" style={{ gap: 2 }}>
                  <span className="small"><strong>{m.authorName}</strong> <span className="muted">di</span> <Link to={m.board?.kind === "pribadi" ? `/tim/tugas/kartu/${m.card.id}` : `/tim/board/${m.board?.slug}/kartu/${m.card.id}`}>{m.card.title}</Link></span>
                  <span>{m.body}</span>
                  <span className="small muted">{whenText(m.createdAt)}</span>
                </div>
              </div>
            ))}
          </section>
        </aside>
      </div>
      </>
      )}
      {openCard && openBoard && (
        <CardDetail key={openCard.id} board={openBoard} boards={teamBoards} card={openCard} access={cardAccess(openBoard, openCard, member)}
          people={openCard.privateOwner ? people : members.filter((m) => openBoard.members.some((x) => x.email === m.email && x.access === "anggota"))}
          guestPeople={openCard.privateOwner ? [] : members.filter((m) => openBoard.members.some((x) => x.email === m.email && x.access === "tamu"))}
          allMembers={members} colorOf={colorOf} run={run} busy={busy} me={member} cardReads={cardReads}
          boardHref={openBoard.kind === "pribadi" ? null : `/tim/board/${openBoard.slug}/kartu/${openCard.id}`}
          onClose={() => navigate("/tim/tugas")}
          onEdit={() => (openCard.privateOwner === member.email ? setPrivForm({ card: openCard }) : setEditCard(openCard))} />
      )}
      {editCard && (
        <CardFormDialog board={boards.find((b) => b.id === editCard.boardId)} card={editCard} me={member} run={run} busy={busy}
          people={members.filter((m) => boards.find((b) => b.id === editCard.boardId)?.members.some((x) => x.email === m.email && x.access === "anggota"))}
          onClose={() => setEditCard(null)} onSaved={(id) => { setEditCard(null); if (!id) navigate("/tim/tugas"); }} />
      )}
      {cardId && !openCard && !loading && (
        <Modal labelledBy="mt-nf" onClose={() => navigate("/tim/tugas")}><h2 id="mt-nf" className="h-section">Tugas tidak ditemukan</h2><p>Tugas mungkin sudah dihapus atau bukan milik akun ini. <Link to="/tim/tugas">Kembali ke Tugas saya</Link></p></Modal>
      )}
      {privForm && (
        <CardFormDialog board={privForm.card ? boards.find((b) => b.id === privForm.card.boardId) : myPrivate || places[0] || { kind: "pribadi", columns: [], templates: [] }}
          card={privForm.card} people={people} me={member} run={run} busy={busy} places={places} privateBoard={myPrivate || null}
          onClose={() => setPrivForm(null)}
          onSaved={(id, place) => {
            setPrivForm(null);
            if (!id) navigate("/tim/tugas");
            else if (privForm.card && place && place !== "__tanpa_board") navigate(`/tim/board/${places.find((b) => b.id === place)?.slug}/kartu/${id}`);
          }} />
      )}
    </>
  );
}
