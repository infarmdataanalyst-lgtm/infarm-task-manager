// /tim/audit — Audit semua tim (14 Des 2026, mockup Page 19; menggantikan Audit khusus task Desain).
// Tab Pekerjaan: riwayat task Desain + kartu semua board (RPC audit_pekerjaan, per halaman dari server, penanda "perlu dicek").
// Tab Pengaturan: perubahan akun, divisi, board, kolom, anggota board, kategori (tabel settings_history, ditulis trigger).
// Tab Task dan kartu terhapus: pulihkan (task: SPV Marketing/Admin; kartu: yang punya akses edit board).
// Akses: Admin dan Direksi semua divisi (Direksi lihat saja), SPV divisinya (ditegakkan RLS). Riwayat tidak bisa diubah siapa pun.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { AlertCircle, Download, RotateCcw, Search } from "lucide-react";
import * as actions from "../../data/taskActions";
import { listAuditSettings, listAuditWork } from "../../data/auditStore";
import { listDeletedCards, restoreCard } from "../../data/boardStore";
import { useBoards } from "../../data/useBoards";
import { boardAccess } from "../../data/boardModel";
import { describeSetting, describeWork, SETTING_ACTIONS, WORK_ACTIONS } from "../../lib/audit";
import { fmtDateTime } from "../../lib/dates";
import { downloadText } from "../../lib/csv";
import { isAdmin, isDesignLead } from "../../lib/roles";
import { Avatar, Pager, useAction } from "../../components/ui";
import { Select } from "../../components/Controls";
import { PeriodControl, PeriodSelect, useDashPeriod } from "./DashboardPage";
import { useNarrow } from "../../components/Schedule";
import { ActiveFilters, FilterButton, FilterCheck, FilterField } from "../../components/FilterSheet";

const PAGE_SIZE = 30;
const TABS = [["pekerjaan", "Pekerjaan"], ["pengaturan", "Pengaturan"], ["terhapus", "Task dan kartu terhapus"]];
const AREAS = [["", "Semua"], ["akun", "Akun"], ["board", "Board"], ["divisi", "Divisi"]];

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// 21.21 (16 Des 2026): aksi berupa teks tebal tanpa pil berwarna; warna hanya untuk penanda Perlu dicek (oranye tua + ikon).
// Nama pelaku sekali (email di tooltip), baris yang perlu dicek tidak diberi latar merah muda.
const Tone = ({ children }) => <strong className="au-act">{typeof children === "string" ? children.charAt(0).toUpperCase() + children.slice(1) : children}</strong>;
const Who = ({ name, email }) => (
  <span className="au-who" title={email || "otomatis"}>
    <Avatar name={name || "sistem"} email={email || undefined} size={24} />
    <strong>{name || "sistem"}</strong>
  </span>
);
const Flag = ({ children }) => <span className="au-flag"><AlertCircle size={13} aria-hidden="true" /> {children}</span>;
const itemHref = (r) => (r.kind === "task" ? `/tim/task/${r.itemId}` : r.boardName === "Tugas pribadi" ? `/tim/tugas/kartu/${r.itemId}` : `/tim/board/${r.boardSlug}/kartu/${r.itemId}`);

export default function AuditPage() {
  const narrow = useNarrow();
  const { allTasks = [], allMembers = [], member, showToast } = useOutletContext();
  const { boards, divisions } = useBoards();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => (TABS.some(([k]) => k === params.get("tab")) ? params.get("tab") : "pekerjaan"));
  const period = useDashPeriod();
  const range = period.cmp.current;
  const exportRef = useRef(null);
  const sub = member.role === "bod" ? "Direksi · semua divisi, lihat saja" : isAdmin(member) ? "Admin · semua divisi" : "SPV · divisi Anda";

  return (
    <>
      <div className="pd-title-row hp-title">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page" style={{ margin: 0 }}>Audit</h1>
          <p className="small muted" style={{ margin: 0 }}>{sub} · riwayat ditulis otomatis oleh database dan tidak bisa diubah atau dihapus siapa pun.</p>
        </div>
        {tab !== "terhapus" && !narrow && (
          <span className="row au-top" style={{ gap: 8 }}>
            <PeriodControl period={period} />
            {tab === "pekerjaan" && <button type="button" className="btn btn-secondary au-export" onClick={() => exportRef.current?.()}><Download size={16} aria-hidden="true" /> Export CSV</button>}
          </span>
        )}
      </div>
      <nav className="ul-tabs" role="tablist" aria-label="Bagian audit">
        {TABS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>)}
      </nav>
      {tab === "pekerjaan" && <WorkTab range={range} boards={boards} divisions={divisions} member={member} showToast={showToast} exportRef={exportRef} period={narrow ? period : null} />}
      {tab === "pengaturan" && <SettingsTab range={range} members={allMembers} member={member} showToast={showToast} initialImportant={params.get("penting") === "1"} period={narrow ? period : null} />}
      {tab === "terhapus" && <DeletedTab allTasks={allTasks} allMembers={allMembers} boards={boards} member={member} showToast={showToast} />}
    </>
  );
}

// Divisi yang boleh dilihat: Admin/Direksi semua, SPV divisinya.
const visibleDivisions = (divisions, member) => (member.role === "spv" ? divisions.filter((d) => (member.spvDivisions || []).includes(d.id)) : divisions);

// period terisi = HP (22 Des 2026): Saring · periode · Export CSV dalam satu baris, saringan di lembar Saring.
function WorkTab({ range, boards, divisions, member, showToast, exportRef, period }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const [div, setDiv] = useState("");
  const [board, setBoard] = useState("");
  const [action, setAction] = useState("");
  const [flagOnly, setFlagOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [flagCount, setFlagCount] = useState(null);
  const listRef = useRef(null);
  const divs = visibleDivisions(divisions, member);
  const teamOptions = boards.filter((b) => b.kind !== "pribadi" && (!div || b.divisionId === div) && divs.some((d) => d.id === b.divisionId));
  const filters = useMemo(() => ({ from: range.from, to: range.to, divisionId: div || null, boardId: board || null, action: action || null, q: dq, boards, divisions, member }),
    [range.from, range.to, div, board, action, dq, boards, divisions, member]);
  useEffect(() => setPage(0), [filters, flagOnly]);
  useEffect(() => {
    let alive = true;
    setData(null);
    listAuditWork({ ...filters, flagOnly, page, pageSize: PAGE_SIZE }).then((r) => alive && setData(r)).catch((e) => {
      if (!alive) return;
      setData({ rows: [], total: 0 });
      showToast(e.message, "error");
    });
    return () => { alive = false; };
  }, [filters, flagOnly, page, showToast]);
  useEffect(() => {
    let alive = true;
    listAuditWork({ ...filters, flagOnly: true, page: 0, pageSize: 1 }).then((r) => alive && setFlagCount(r.total)).catch(() => alive && setFlagCount(null));
    return () => { alive = false; };
  }, [filters]);

  const exportCsv = async () => {
    const rows = [];
    for (let p = 0; p < 50; p += 1) {
      const r = await listAuditWork({ ...filters, flagOnly, page: p, pageSize: 200 });
      rows.push(...r.rows);
      if (rows.length >= r.total || !r.rows.length) break;
    }
    if (!rows.length) return showToast("Tidak ada perubahan untuk diekspor.", "error");
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["Waktu", "Pelaku", "Email pelaku", "Divisi", "Tim", "Jenis", "Pekerjaan", "Aksi", "Perubahan", "Perlu dicek"];
    const lines = rows.map((r) => { const d = describeWork(r); return [fmtDateTime(r.createdAt), r.actorName, r.actorEmail || "", r.divisionName || "", r.boardName || "", r.kind === "task" ? "Task Desain" : "Kartu", r.itemTitle, d.label, d.text, r.flag || ""].map(esc).join(","); });
    downloadText(`﻿${[head.map(esc).join(","), ...lines].join("\r\n")}`, `infarm-audit-pekerjaan-${new Date().toISOString().slice(0, 10)}.csv`);
    showToast(`${rows.length} perubahan diekspor.`);
  };
  if (exportRef) exportRef.current = exportCsv;

  const flagText = `Hanya yang perlu dicek${flagCount !== null ? ` (${flagCount})` : ""}`;
  const mobileFilters = [
    div && { key: "div", label: `Divisi: ${divs.find((d) => d.id === div)?.name || ""}`, clear: () => { setDiv(""); setBoard(""); } },
    board && { key: "board", label: `Tim: ${teamOptions.find((b) => b.id === board)?.name || ""}`, clear: () => setBoard("") },
    action && { key: "action", label: WORK_ACTIONS.find(([k]) => k === action)?.[1] || action, clear: () => setAction("") },
    flagOnly && { key: "flag", label: "Perlu dicek", clear: () => setFlagOnly(false) },
  ].filter(Boolean);
  const clearMobile = () => { setDiv(""); setBoard(""); setAction(""); setFlagOnly(false); };
  const total = data ? data.total : null;

  return (
    <>
      {period ? (
        <div className="bm">
          <div className="bm-bar">
            <FilterButton title="Saring perubahan" filters={mobileFilters} onClear={clearMobile} apply={total === null ? "Tampilkan hasil" : `Tampilkan ${total} perubahan`}>
              {divs.length > 1 && <FilterField label="Divisi"><Select className="select" aria-label="Divisi" value={div} onChange={(e) => { setDiv(e.target.value); setBoard(""); }}>
            <option value="">Semua divisi</option>
            {divs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select></FilterField>}
              <FilterField label="Tim"><Select className="select" aria-label="Tim" value={board} onChange={(e) => setBoard(e.target.value)}>
          <option value="">Semua tim</option>
          {teamOptions.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select></FilterField>
              <FilterField label="Jenis aksi"><Select className="select" aria-label="Jenis aksi" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">Semua aksi</option>
          {WORK_ACTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select></FilterField>
              <FilterCheck checked={flagOnly} onChange={setFlagOnly}>{flagText}</FilterCheck>
            </FilterButton>
            <PeriodSelect period={period} />
            <button type="button" className="btn btn-secondary au-export" onClick={exportCsv}><Download size={16} aria-hidden="true" /> Export CSV</button>
          </div>
        <label className="input row au-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Cari judul pekerjaan atau pelaku</span>
          <input type="search" placeholder="Cari judul pekerjaan atau pelaku" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
          <ActiveFilters filters={mobileFilters} onClear={clearMobile} text={total === null ? "Memuat…" : `Menampilkan ${total} perubahan`} />
        </div>
      ) : (
      <div className="filter-bar">
        <label className="input row au-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Cari judul pekerjaan atau pelaku</span>
          <input type="search" placeholder="Cari judul pekerjaan atau pelaku" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {divs.length > 1 && (
          <Select className="select" aria-label="Divisi" value={div} onChange={(e) => { setDiv(e.target.value); setBoard(""); }}>
            <option value="">Semua divisi</option>
            {divs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        )}
        <Select className="select" aria-label="Tim" value={board} onChange={(e) => setBoard(e.target.value)}>
          <option value="">Semua tim</option>
          {teamOptions.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>
        <Select className="select" aria-label="Jenis aksi" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">Semua aksi</option>
          {WORK_ACTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
        <label className="au-check au-check-right"><input type="checkbox" className="checkbox" checked={flagOnly} onChange={(e) => setFlagOnly(e.target.checked)} /> {flagText}</label>
      </div>
      )}
      <section className="card au-list" aria-label="Daftar perubahan pekerjaan" ref={listRef}>
        <div className="au-head" aria-hidden="true"><span>Waktu</span><span>Pelaku</span><span>Divisi › Tim</span><span>Pekerjaan</span><span>Aksi</span><span>Perubahan</span></div>
        {data === null && <p className="column-empty" style={{ margin: 12 }}>Memuat…</p>}
        {data && !data.rows.length && <p className="column-empty" style={{ margin: 12 }}>Tidak ada perubahan yang cocok.</p>}
        {data?.rows.map((r) => {
          const d = describeWork(r);
          return (
            <div key={r.key} className={`au-row ${r.itemDeleted ? "" : "click"}`} onClick={r.itemDeleted ? undefined : (e) => { if (!e.target.closest("a")) navigate(itemHref(r)); }}>
              <span className="au-when">{fmtDateTime(r.createdAt)}</span>
              <Who name={r.actorName} email={r.actorEmail} />
              <span className="small">{r.divisionName ? `${r.divisionName} › ` : ""}{r.boardName}</span>
              <span className="au-item">{r.itemDeleted ? <strong>{r.itemTitle} <span className="muted">(terhapus)</span></strong> : <Link to={itemHref(r)}>{r.itemTitle}</Link>}</span>
              <span><Tone>{d.label}</Tone></span>
              <span className="small au-change">{d.text}{r.flag && <Flag>Perlu dicek: {r.flag}</Flag>}</span>
            </div>
          );
        })}
      </section>
      {data && data.total > PAGE_SIZE && (
        <Pager label="daftar perubahan" unit="perubahan" pageSize={PAGE_SIZE} page={page} pages={Math.ceil(data.total / PAGE_SIZE)} total={data.total}
          onPage={(n) => { setPage(n); listRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }} />
      )}
      <p className="hint">Perlu dicek = deadline/target dimundurkan setelah lewat, dihapus oleh orang yang bukan PIC, selesai lalu dibuka lagi 3 kali atau lebih dalam 30 hari, atau diubah di luar jam kerja (Senin–Jumat 08.00–17.00 WIB). Ini penanda, bukan tuduhan.</p>
    </>
  );
}

function SettingsTab({ range, members, member, showToast, initialImportant, period }) {
  const [area, setArea] = useState("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const [actor, setActor] = useState("");
  const [important, setImportant] = useState(initialImportant);
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [impCount, setImpCount] = useState(null);
  const listRef = useRef(null);
  const base = useMemo(() => ({ from: range.from, to: range.to, area: area || null, q: dq, actor: actor || null, member, spvDivisions: member.spvDivisions }),
    [range.from, range.to, area, dq, actor, member]);
  useEffect(() => setPage(0), [base, important]);
  useEffect(() => {
    let alive = true;
    setData(null);
    listAuditSettings({ ...base, importantOnly: important, page, pageSize: PAGE_SIZE }).then((r) => alive && setData(r)).catch((e) => {
      if (!alive) return;
      setData({ rows: [], total: 0 });
      showToast(e.message, "error");
    });
    return () => { alive = false; };
  }, [base, important, page, showToast]);
  useEffect(() => {
    let alive = true;
    listAuditSettings({ ...base, importantOnly: true, page: 0, pageSize: 1 }).then((r) => alive && setImpCount(r.total)).catch(() => alive && setImpCount(null));
    return () => { alive = false; };
  }, [base]);
  const actors = useMemo(() => [...new Set(members.filter((m) => m.role !== "anggota").map((m) => m.name))].sort(), [members]);
  const impText = `Hanya perubahan penting${impCount !== null ? ` (${impCount})` : ""}`;
  const mobileFilters = [
    area && { key: "area", label: AREAS.find(([k]) => k === area)?.[1], clear: () => setArea("") },
    actor && { key: "actor", label: `Pelaku: ${actor}`, clear: () => setActor("") },
    important && { key: "imp", label: "Perubahan penting", clear: () => setImportant(false) },
  ].filter(Boolean);
  const clearMobile = () => { setArea(""); setActor(""); setImportant(false); };
  const total = data ? data.total : null;

  return (
    <>
      {period ? (
        <div className="bm">
          <div className="bm-bar">
            <FilterButton title="Saring perubahan" filters={mobileFilters} onClear={clearMobile} apply={total === null ? "Tampilkan hasil" : `Tampilkan ${total} perubahan`}>
              <FilterField label="Jenis pengaturan"><div className="segmented" role="group" aria-label="Bagian pengaturan">
          {AREAS.map(([k, l]) => <button key={k || "semua"} type="button" aria-pressed={area === k} onClick={() => setArea(k)}>{l}</button>)}
        </div></FilterField>
              <FilterField label="Pelaku"><Select className="select" aria-label="Pelaku" value={actor} onChange={(e) => setActor(e.target.value)}>
          <option value="">Semua pelaku</option>
          {actors.map((a) => <option key={a} value={a}>{a}</option>)}
        </Select></FilterField>
              <FilterCheck checked={important} onChange={setImportant}>{impText}</FilterCheck>
            </FilterButton>
            <PeriodSelect period={period} />
          </div>
        <label className="input row au-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Cari nama orang, board, atau divisi</span>
          <input type="search" placeholder="Cari nama orang, board, atau divisi" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
          <ActiveFilters filters={mobileFilters} onClear={clearMobile} text={total === null ? "Memuat…" : `Menampilkan ${total} perubahan`} />
        </div>
      ) : (
      <div className="filter-bar">
        <div className="segmented" role="group" aria-label="Bagian pengaturan">
          {AREAS.map(([k, l]) => <button key={k || "semua"} type="button" aria-pressed={area === k} onClick={() => setArea(k)}>{l}</button>)}
        </div>
        <label className="input row au-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Cari nama orang, board, atau divisi</span>
          <input type="search" placeholder="Cari nama orang, board, atau divisi" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <Select className="select" aria-label="Pelaku" value={actor} onChange={(e) => setActor(e.target.value)}>
          <option value="">Semua pelaku</option>
          {actors.map((a) => <option key={a} value={a}>{a}</option>)}
        </Select>
        <label className="au-check"><input type="checkbox" className="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} /> {impText}</label>
      </div>
      )}
      <section className="card au-list" aria-label="Daftar perubahan pengaturan" ref={listRef}>
        <div className="au-head" aria-hidden="true"><span>Waktu</span><span>Pelaku</span><span>Bagian</span><span>Yang diubah</span><span>Aksi</span><span>Perubahan</span></div>
        {data === null && <p className="column-empty" style={{ margin: 12 }}>Memuat…</p>}
        {data && !data.rows.length && <p className="column-empty" style={{ margin: 12 }}>Belum ada perubahan pengaturan yang cocok. Riwayat pengaturan mulai dicatat sejak fitur ini dipasang.</p>}
        {data?.rows.map((r) => {
          const d = describeSetting(r);
          return (
            <div key={r.key} className="au-row">
              <span className="au-when">{fmtDateTime(r.createdAt)}</span>
              <Who name={r.actorName} email={r.actorEmail} />
              <span className="small">{AREAS.find(([k]) => k === r.area)?.[1] || r.area}</span>
              <span className="au-item"><strong>{r.target}</strong></span>
              <span><Tone>{d.label}</Tone></span>
              <span className="small au-change">
                {d.text && <span>{d.text}{d.changes.length ? " · " : ""}</span>}
                {d.changes.map((c, i) => (
                  <span key={i}>{i > 0 && " · "}{c.only ? <>{c.label}: <strong>{c.after === "(kosong)" ? c.before : c.after}</strong></> : <>{c.label}: <s className="muted">{c.before}</s> → <strong>{c.after}</strong></>}</span>
                ))}
                {r.important && <Flag>Perubahan penting</Flag>}
              </span>
            </div>
          );
        })}
      </section>
      {data && data.total > PAGE_SIZE && (
        <Pager label="daftar perubahan pengaturan" unit="perubahan" pageSize={PAGE_SIZE} page={page} pages={Math.ceil(data.total / PAGE_SIZE)} total={data.total}
          onPage={(n) => { setPage(n); listRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }} />
      )}
      <p className="hint">Dicatat: akun (tambah, hapus, peran, aktif/nonaktif, nama), divisi (tambah, nama, SPV), board (tim baru, info, fitur, hapus), kolom, anggota dan tamu board, serta kategori. Perubahan penting (peran Admin, SPV, atau Direksi; akun Admin dinonaktifkan atau dihapus; SPV divisi baru) juga dikirim ke lonceng semua Admin.</p>
    </>
  );
}

function DeletedTab({ allTasks, allMembers, boards, member, showToast }) {
  const [run, busy] = useAction(showToast);
  const [cards, setCards] = useState(null);
  const [page, setPage] = useState(0);
  const [stamp, setStamp] = useState(0);
  useEffect(() => {
    let alive = true;
    listDeletedCards().then((list) => alive && setCards(list)).catch((e) => { if (alive) { setCards([]); showToast(e.message, "error"); } });
    return () => { alive = false; };
  }, [stamp, showToast]);
  const nameOfEmail = (email) => allMembers.find((m) => m.email === email)?.name || email || "-";
  const rows = useMemo(() => [
    ...allTasks.filter((t) => t.deletedAt).map((t) => ({ key: `t-${t.id}`, kind: "task", id: t.id, title: t.title, where: `Tim Desain · ${t.division}`, deletedAt: t.deletedAt, by: nameOfEmail(t.deletedBy), canRestore: isDesignLead(member) })),
    ...(cards || []).map((c) => {
      const b = boards.find((x) => x.id === c.boardId);
      return { key: `k-${c.id}`, kind: "kartu", id: c.id, title: c.title, where: c.boardName, deletedAt: c.deletedAt, by: c.deletedBy || "-", canRestore: !!b && member.role !== "bod" && boardAccess(b, member) === "edit" && (isAdmin(member) || member.role === "spv") };
    }),
  ].sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt)), [allTasks, cards, boards, member]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const p = Math.min(page, pages - 1);
  const restore = (r) => run(async () => {
    if (r.kind === "task") await actions.restoreTask(r.id);
    else await restoreCard(r.id);
    setStamp((s) => s + 1);
  }, `"${r.title}" dipulihkan.`);
  return (
    <>
      <section className="card audit-list" aria-label="Task dan kartu terhapus">
        {cards === null && <p className="column-empty" style={{ margin: 12 }}>Memuat…</p>}
        {cards !== null && !rows.length && <p className="column-empty" style={{ margin: 12 }}>Tidak ada task atau kartu terhapus.</p>}
        {rows.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE).map((r) => (
          <div key={r.key} className="deleted-row">
            <span className="grow">
              <strong>{r.title}</strong> <span className="muted">({r.where})</span>
              <span className="small muted" style={{ display: "block" }}>{r.kind === "task" ? "Task Desain" : "Kartu"} · dihapus {r.by} · {fmtDateTime(r.deletedAt)}</span>
            </span>
            {r.canRestore && (
              <button type="button" className="btn btn-outline" disabled={busy} onClick={() => restore(r)}>
                <RotateCcw size={16} aria-hidden="true" /> Pulihkan
              </button>
            )}
          </div>
        ))}
      </section>
      {pages > 1 && <Pager label="task dan kartu terhapus" unit="item" pageSize={PAGE_SIZE} page={p} pages={pages} total={rows.length} onPage={setPage} />}
      {member.role === "bod" && <p className="hint">Direksi melihat saja; memulihkan dilakukan Admin atau SPV divisinya.</p>}
    </>
  );
}

export { SETTING_ACTIONS };
