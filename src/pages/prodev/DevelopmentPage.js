// /tim/pengembangan (+ /:id) — Kanban Prodev (8 Des 2026).
// Acuan tampilan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (artboard "Prodev: kanban mengikuti tahapan tiap produk").
// - "Semua produk" (/tim/pengembangan): satu baris per produk, kotak = tahapan produk itu (jumlahnya bisa beda),
//   tab per kondisi, cari, filter PIC, urutkan, 8 produk per halaman.
// - "Per produk" (/tim/pengembangan/:id): kanban dengan kolom = tahapan produk yang dipilih; kartu = update di tahap itu.
// Prodev dan admin mengubah; BOD hanya melihat (ditegakkan database).

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, ExternalLink, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Avatar, Modal, Pager, useAction, useNow } from "../../components/ui";
import { canEditProdev } from "../../lib/roles";
import { daysBetween, fmtDate, fmtDateTime, fmtDay } from "../../lib/dates";
import { displayUrl, normalizeUrl } from "../../lib/links";
import { useProdev } from "../../data/useProdev";
import { addUpdate, archiveProject, createProject, editProject } from "../../data/prodevStore";
import {
  CATEGORY_SUGGESTIONS, CONDITION_ORDER, CONDITIONS, conditionInfo, describeUpdate, isStopped, matchesProject,
  needsReason, parseStages, REQUESTER_SUGGESTIONS, stageIndex, stageTimeline, STAGE_SUGGESTIONS,
} from "../../data/prodevModel";

const PAGE_SIZE = 8;
const TABS = [...CONDITION_ORDER, "semua"];

function ConditionBadge({ condition }) {
  return <span className={`cond-badge cond-${condition}`}>{CONDITIONS[condition]?.label || condition}</span>;
}

const daysIn = (p, now) => (p.stageSince ? Math.max(0, daysBetween(p.stageSince, now)) : 0);

// Keterangan singkat di bawah nama produk.
function metaText(p, now) {
  const idx = stageIndex(p);
  if (p.condition === "selesai") {
    const last = stageTimeline(p).at(-1);
    return `Launching ${last?.date ? fmtDate(last.date) : "-"}`;
  }
  if (p.condition === "batal") return `Berhenti di tahap ${idx + 1}`;
  if (p.condition === "gagal") return `Gagal di tahap ${idx + 1}`;
  return `Tahap ${idx + 1} dari ${p.stages.length} · ${daysIn(p, now)} hari`;
}

function Clock() {
  const now = useNow(30000);
  return (
    <p className="pd-clock">
      <CalendarDays size={15} aria-hidden="true" />
      <strong>Hari ini: {now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</strong>
      <span className="mono">{now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB</span>
    </p>
  );
}

function ProjectForm({ project, prodevMembers, me, run, busy, onClose, onSaved }) {
  const editing = !!project;
  const [f, setF] = useState(() => ({
    name: project?.name || "",
    category: project?.category || "",
    requestedBy: project?.requestedBy || "",
    targetDate: project?.targetDate || "",
    pic: project?.pic || (me.role === "prodev" ? me.name : prodevMembers[0]?.name || ""),
    stagesText: (project?.stages || STAGE_SUGGESTIONS).join("\n"),
  }));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const stages = parseStages(f.stagesText);
  const submit = async (e) => {
    e.preventDefault();
    const fields = { name: f.name, category: f.category, requestedBy: f.requestedBy, targetDate: f.targetDate || null, pic: f.pic || null, stages };
    const saved = await run(() => (editing ? editProject(project, fields) : createProject(fields)), editing ? "Produk diperbarui." : "Produk ditambahkan.");
    if (saved) onSaved(saved);
  };
  return (
    <Modal labelledBy="pf-title" onClose={() => !confirmDelete && onClose()}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="pf-title" className="h-section">{editing ? "Ubah produk" : "Produk baru"}</h2>
        <div className="field">
          <label className="label" htmlFor="pf-name">Nama produk</label>
          <input id="pf-name" className="input" required value={f.name} onChange={set("name")} placeholder="Contoh: Pupuk organik cair 1 L" />
        </div>
        <div className="pf-grid">
          <div className="field">
            <label className="label" htmlFor="pf-cat">Kategori</label>
            <input id="pf-cat" className="input" list="pf-cat-list" value={f.category} onChange={set("category")} placeholder="Fertilizer" />
            <datalist id="pf-cat-list">{CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-req">Diminta oleh</label>
            <input id="pf-req" className="input" list="pf-req-list" value={f.requestedBy} onChange={set("requestedBy")} placeholder="Sales" />
            <datalist id="pf-req-list">{REQUESTER_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-target">Target</label>
            <input id="pf-target" className="input" type="date" value={f.targetDate} onChange={set("targetDate")} />
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-pic">PIC</label>
            <select id="pf-pic" className="select" value={f.pic} onChange={set("pic")}>
              <option value="">Belum ditentukan</option>
              {prodevMembers.map((m) => <option key={m.email} value={m.name}>{m.name}</option>)}
              {f.pic && !prodevMembers.some((m) => m.name === f.pic) && <option value={f.pic}>{f.pic}</option>}
            </select>
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="pf-stages">Rencana tahapan (satu per baris, urut)</label>
          <textarea id="pf-stages" className="textarea" rows={7} value={f.stagesText} onChange={set("stagesText")} />
          <span className="hint">
            Tahapan bebas per produk; inilah kolom kanban produk ini. {editing ? `Tahap aktif sekarang: "${project.currentStage}" (harus tetap ada).` : "Tahap pertama jadi tahap aktif."}
          </span>
        </div>
        {stages.length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="small" style={{ fontWeight: 600 }}>Pratinjau kanban: {stages.length} kolom</span>
            <ol className="pd-preview">{stages.map((s, i) => <li key={s}>{i + 1} | {s}</li>)}</ol>
          </div>
        )}
        <div className="modal-actions" style={{ justifyContent: "space-between" }}>
          {editing ? (
            <button type="button" className="btn btn-text" style={{ color: "var(--rose-700)" }} onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} aria-hidden="true" /> Hapus produk
            </button>
          ) : <span />}
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{editing ? "Simpan" : "Tambah produk"}</button>
          </span>
        </div>
      </form>
      {confirmDelete && (
        <Modal labelledBy="pd-del" onClose={() => setConfirmDelete(false)}>
          <h2 id="pd-del" className="h-section">Hapus "{project.name}"?</h2>
          <p>Produk hilang dari daftar. Data dan perjalanannya tetap tersimpan di database.</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-neutral" onClick={() => setConfirmDelete(false)}>Batal</button>
            <button type="button" className="btn btn-danger" disabled={busy}
              onClick={async () => { if (await run(() => archiveProject(project), "Produk dihapus.")) onSaved(null); }}>
              <Trash2 size={16} aria-hidden="true" /> Ya, hapus
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}

// Update Prodev: pindah tahap, ubah kondisi (alasan wajib untuk Tertahan/Dihentikan/Gagal), catatan, link.
function UpdateDialog({ project, initial, run, busy, onClose }) {
  const [f, setF] = useState(() => ({ stage: project.currentStage, condition: project.condition, note: "", link: "", internal: false, ...initial }));
  const reason = f.condition !== project.condition && needsReason(f.condition);
  const submit = async (e) => {
    e.preventDefault();
    const ok = await run(() => addUpdate(project, { ...f, link: f.link ? normalizeUrl(f.link) : "" }), "Update disimpan.");
    if (ok) onClose();
  };
  return (
    <Modal labelledBy="upd-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="upd-title" className="h-section">Update Prodev · {project.name}</h2>
        <div className="pf-grid">
          <div className="field">
            <label className="label" htmlFor="upd-stage">Tahap</label>
            <select id="upd-stage" className="select" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}>
              {project.stages.map((s, i) => <option key={s} value={s}>{i + 1} | {s}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="upd-cond">Kondisi</label>
            <select id="upd-cond" className="select" value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })}>
              {CONDITION_ORDER.map((c) => <option key={c} value={c}>{CONDITIONS[c].label}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="upd-link">Link (opsional)</label>
            <input id="upd-link" className="input" type="text" inputMode="url" placeholder="drive.google.com/…" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="upd-note">{reason ? <>Alasan <span className="required">*</span></> : "Catatan"}</label>
          <textarea id="upd-note" className="textarea" rows={3} required={reason}
            placeholder={reason ? `Kenapa ${CONDITIONS[f.condition].label.toLowerCase()}? Contoh: menunggu dokumen izin dari Kementan` : "Apa yang terjadi di tahap ini?"}
            value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </div>
        <label className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <input type="checkbox" className="checkbox" checked={f.internal} onChange={(e) => setF({ ...f, internal: e.target.checked })} />
          Internal (harga, vendor, MOQ): hanya Prodev dan BOD yang melihat
        </label>
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Simpan update</button>
        </div>
      </form>
    </Modal>
  );
}

function Timeline({ project, colorOf }) {
  return (
    <section className="card card-pad-lg" aria-labelledby="tl-title">
      <h3 id="tl-title" className="h-section" style={{ marginBottom: 8 }}>Perjalanan produk</h3>
      {project.updates.length === 0 && <p className="muted">Belum ada catatan.</p>}
      <ol className="timeline">
        {project.updates.map((u) => (
          <li key={u.id}>
            <Avatar name={u.authorName || "?"} color={colorOf(u.authorName)} size={28} />
            <div className="grow">
              <p className="small muted">
                <strong style={{ color: "var(--text)" }}>{u.authorName || "sistem"}</strong> · {fmtDateTime(u.createdAt)}
                {u.stage && <> · {u.stage}</>}
                {u.kind === "update" && u.condition && <> · <ConditionBadge condition={u.condition} /></>}
                {u.internal && <> · <span className="internal-tag">Internal</span></>}
              </p>
              {u.kind !== "update" && <p>{describeUpdate(u)}</p>}
              {u.note && <p style={{ whiteSpace: "pre-line" }}>{u.note}</p>}
              {u.link && (
                <a className="result-link" href={u.link} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={14} aria-hidden="true" /> <span>{displayUrl(u.link)}</span>
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Legend() {
  return (
    <div className="pd-legend" aria-label="Keterangan warna">
      <span><i className="sw done" />Sudah lewat</span>
      <span><i className="sw cur-berjalan" />Tahap sekarang</span>
      <span><i className="sw cur-tertahan" />Tertahan</span>
      <span><i className="sw cur-batal" />Dihentikan</span>
      <span><i className="sw cur-gagal" />Gagal launching</span>
      <span><i className="sw todo" />Belum</span>
    </div>
  );
}

function StageCells({ project }) {
  const stopped = isStopped(project.condition);
  return (
    <ol className="pd-cells" aria-label={`Tahapan ${project.name}`}>
      {stageTimeline(project).map((s, i) => (
        <li key={s.name} className={`pd-cell ${s.state === "current" ? `cur-${project.condition}` : s.state}${s.state === "todo" && stopped ? " faded" : ""}`}
          aria-current={s.state === "current" ? "step" : undefined}>
          <span className="nm">{i + 1} | {s.name}</span>
          <span className="dt">{s.date ? fmtDate(s.date) : "–"}</span>
        </li>
      ))}
    </ol>
  );
}

function ListView({ projects, member, colorOf, onOpen }) {
  const now = useNow(60000);
  const [tab, setTab] = useState("berjalan");
  const [q, setQ] = useState("");
  const [pic, setPic] = useState("");
  const [sort, setSort] = useState("lama");
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [tab, q, pic, sort]);

  const counts = Object.fromEntries(CONDITION_ORDER.map((c) => [c, projects.filter((p) => p.condition === c).length]));
  const pics = [...new Set(projects.map((p) => p.pic).filter(Boolean))].sort();
  const list = useMemo(() => {
    const rows = projects.filter((p) => (tab === "semua" || p.condition === tab) && (!pic || p.pic === pic) && matchesProject(p, q));
    const cmp = {
      lama: (a, b) => (tab === "selesai" ? daysIn(a, now) - daysIn(b, now) : daysIn(b, now) - daysIn(a, now)),
      baru: (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
      nama: (a, b) => a.name.localeCompare(b.name, "id"),
    }[sort];
    return rows.sort(cmp);
  }, [projects, tab, q, pic, sort, now]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const shown = list.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <section className="card card-pad-lg stack" aria-label="Semua produk">
      <div className="pd-tabs" role="tablist" aria-label="Kondisi produk">
        {TABS.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {k === "semua" ? "Semua" : CONDITIONS[k].label} <span className="n">{k === "semua" ? projects.length : counts[k]}</span>
          </button>
        ))}
      </div>
      <div className="pd-toolbar">
        <label className="pd-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Cari produk</span>
          <input type="search" placeholder="Cari nama, kategori, peminta, PIC, tahap" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="pd-filter">PIC
          <select className="select" value={pic} onChange={(e) => setPic(e.target.value)}>
            <option value="">Semua</option>
            {pics.map((n) => <option key={n} value={n}>{n}{n === member.name ? " (saya)" : ""}</option>)}
          </select>
        </label>
        <label className="pd-filter">Urutkan
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="lama">{tab === "selesai" ? "Launching terbaru" : "Paling lama di tahapnya"}</option>
            <option value="baru">Terakhir diperbarui</option>
            <option value="nama">Nama A–Z</option>
          </select>
        </label>
      </div>
      <Legend />
      <div className="pd-rows-scroll">
        <div className="pd-rows">
          {shown.map((p) => (
            <div key={p.id} className={`pd-row ${isStopped(p.condition) ? "stopped" : ""}`}>
              <div className="pd-row-head">
                <button type="button" className="pd-row-name" onClick={() => onOpen(p)}>{p.name}</button>
                <span className="row small" style={{ gap: 6 }}>
                  <ConditionBadge condition={p.condition} />
                  <span className="muted">{metaText(p, now)}</span>
                </span>
                <span className="row small muted" style={{ gap: 6 }}>
                  {p.pic && <Avatar name={p.pic} color={colorOf(p.pic)} size={18} />}
                  {p.category} · PIC {p.pic || "belum ditentukan"}
                </span>
              </div>
              <StageCells project={p} />
            </div>
          ))}
          {shown.length === 0 && (
            <p className="empty-box">{projects.length ? "Tidak ada produk yang cocok dengan pencarian atau filter ini." : "Belum ada produk yang dikembangkan."}</p>
          )}
        </div>
      </div>
      {list.length > PAGE_SIZE && (
        <Pager label="produk" unit="produk" pageSize={PAGE_SIZE} page={page} pages={pages} total={list.length} onPage={setPage} />
      )}
    </section>
  );
}

function Banner({ project, now }) {
  const info = conditionInfo(project);
  const cur = project.stages[stageIndex(project)];
  const reason = info.note || "Alasan belum ditulis.";
  const text = {
    berjalan: [`Berjalan.`, `Tahap ${cur} sejak ${fmtDate(project.stageSince)} (${daysIn(project, now)} hari).`],
    tertahan: [`Tertahan sejak ${fmtDate(info.since)}.`, reason],
    selesai: [`Sudah launching ${fmtDate(info.since)}.`, "Produk ini ada di tab Sudah launching dan tetap bisa dicari."],
    batal: [`Dihentikan ${fmtDate(info.since)} di tahap ${cur}.`, reason],
    gagal: [`Gagal launching ${fmtDate(info.since)}.`, reason],
  }[project.condition] || ["", ""];
  return (
    <div role="status" className={`pd-banner b-${project.condition}`}>
      <strong>{text[0]}</strong> <span>{text[1]}</span>
    </div>
  );
}

function StageColumns({ project, colorOf }) {
  const stopped = isStopped(project.condition);
  const updates = project.updates.filter((u) => u.kind === "update");
  return (
    <div className="pd-board-scroll">
      <div className="pd-board">
        {stageTimeline(project).map((s, i) => {
          const items = updates.filter((u) => u.stage === s.name);
          const badge = s.state === "done" ? "Selesai" : s.state === "current" ? { berjalan: "Sekarang", tertahan: "Tertahan", batal: "Dihentikan", gagal: "Gagal" }[project.condition] : stopped ? "Tidak dilanjutkan" : "Rencana";
          return (
            <section key={s.name} className={`pd-col ${s.state === "current" ? `cur-${project.condition}` : s.state}${s.state === "todo" && stopped ? " faded" : ""}`}
              aria-label={`Tahap ${i + 1} ${s.name}`}>
              <div className="pd-col-head">
                <div className="stack" style={{ gap: 2 }}>
                  <strong>{i + 1} | {s.name}</strong>
                  <span className="small muted">{s.date ? fmtDate(s.date) : "–"}</span>
                </div>
                <span className={`pd-col-badge ${s.state === "current" ? `cur-${project.condition}` : s.state}`}>{badge}</span>
              </div>
              {items.slice(0, 5).map((u) => (
                <article key={u.id} className="pd-note">
                  {u.note ? <p style={{ whiteSpace: "pre-line" }}>{u.note}</p> : <p className="muted">{u.condition ? `Kondisi: ${CONDITIONS[u.condition]?.label}` : "Pindah ke tahap ini"}</p>}
                  {u.link && <a className="result-link" href={u.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} aria-hidden="true" /> <span>{displayUrl(u.link)}</span></a>}
                  <span className="row small muted" style={{ gap: 6 }}>
                    <Avatar name={u.authorName || "?"} color={colorOf(u.authorName)} size={18} />
                    <span className="grow">{u.authorName || "sistem"}</span>
                    {u.internal && <span className="internal-tag">Internal</span>}
                    <span>{fmtDate(u.createdAt)}</span>
                  </span>
                </article>
              ))}
              {items.length > 5 && <p className="small muted">+{items.length - 5} catatan lain di Perjalanan produk</p>}
              {items.length === 0 && <p className="small muted pd-empty">{s.state === "todo" ? "Belum dimulai" : "Belum ada catatan"}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function DetailView({ project, projects, canEdit, colorOf, onPick, onEdit, onUpdate }) {
  const now = useNow(60000);
  const flat = CONDITION_ORDER.flatMap((c) => projects.filter((p) => p.condition === c).sort((a, b) => a.name.localeCompare(b.name, "id")));
  const pos = flat.findIndex((p) => p.id === project.id);
  const go = (d) => flat.length && onPick(flat[(pos + d + flat.length) % flat.length]);
  return (
    <section className="stack-lg" aria-label="Kanban per produk">
      <div className="pd-picker">
        <label className="row" style={{ gap: 8, fontWeight: 600 }}>Produk
          <select className="select" value={project.id} onChange={(e) => onPick(projects.find((p) => p.id === e.target.value))}>
            {CONDITION_ORDER.map((c) => {
              const items = flat.filter((p) => p.condition === c);
              return items.length ? (
                <optgroup key={c} label={`${CONDITIONS[c].label} (${items.length})`}>
                  {items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </optgroup>
              ) : null;
            })}
          </select>
        </label>
        <button type="button" className="btn btn-secondary" onClick={() => go(-1)}><ChevronLeft size={16} aria-hidden="true" /> Sebelumnya</button>
        <button type="button" className="btn btn-secondary" onClick={() => go(1)}>Berikutnya <ChevronRight size={16} aria-hidden="true" /></button>
        <span className="small muted">Produk {pos + 1} dari {flat.length} · dikelompokkan per kondisi</span>
      </div>

      <div className="card card-pad-lg stack">
        <div className="row" style={{ alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div className="grow">
            <h2 className="h-page" style={{ margin: 0 }}>{project.name}</h2>
            <p className="small muted row" style={{ gap: 6, marginTop: 4 }}>
              <ConditionBadge condition={project.condition} />
              {project.category}{project.requestedBy && ` · diminta ${project.requestedBy}`} · PIC {project.pic || "belum ditentukan"}
              {project.targetDate && ` · target ${fmtDay(project.targetDate)}`} · {metaText(project, now)}
            </p>
          </div>
          {canEdit && (
            <span className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={onEdit}><Pencil size={15} aria-hidden="true" /> Atur tahapan</button>
              <button type="button" className="btn btn-primary" onClick={() => onUpdate({})}><Plus size={16} aria-hidden="true" /> Update Prodev</button>
            </span>
          )}
        </div>
        {canEdit && (
          <div className="pd-cond-row">
            <span className="small" style={{ fontWeight: 600 }}>Ubah kondisi:</span>
            {CONDITION_ORDER.map((c) => (
              <button key={c} type="button" className={`pd-cond-btn ${c === project.condition ? `on cur-${c}` : ""}`} aria-pressed={c === project.condition}
                disabled={c === project.condition} onClick={() => onUpdate({ condition: c })}>
                {CONDITIONS[c].label}
              </button>
            ))}
            <span className="small muted">Selain Berjalan dan Sudah launching, alasan wajib diisi.</span>
          </div>
        )}
      </div>

      <Banner project={project} now={now} />
      <StageColumns project={project} colorOf={colorOf} />
      <Timeline project={project} colorOf={colorOf} />
    </section>
  );
}

export default function DevelopmentPage() {
  const { member, members, colorOf, showToast } = useOutletContext();
  const { projects, loading, error, retry } = useProdev();
  const { id } = useParams();
  const navigate = useNavigate();
  const [run, busy] = useAction(showToast);
  const [form, setForm] = useState(null); // { project } | { project: null }
  const [update, setUpdate] = useState(null); // { initial }
  const canEdit = canEditProdev(member);
  const prodevMembers = members.filter((m) => m.role === "prodev");
  const selected = id ? projects.find((p) => p.id === id) : null;
  const first = CONDITION_ORDER.map((c) => projects.find((p) => p.condition === c)).find(Boolean);
  const open = (p) => p && navigate(`/tim/pengembangan/${p.id}`);

  return (
    <>
      {error && (
        <div className="load-error" role="alert">
          <span><strong>Daftar produk gagal dimuat.</strong> {error}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={retry}>Coba lagi</button>
        </div>
      )}
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <span className="eyebrow">Pengembangan produk</span>
          <h1 className="h-page" style={{ margin: 0 }}>Kanban Prodev</h1>
          <Clock />
        </div>
        <div className="row" style={{ gap: 10 }}>
          <div className="segmented" role="group" aria-label="Tampilan">
            <button type="button" aria-pressed={!id} onClick={() => navigate("/tim/pengembangan")}>Semua produk</button>
            <button type="button" aria-pressed={!!id} disabled={!projects.length} onClick={() => open(selected || first)}>Per produk</button>
          </div>
          {canEdit && (
            <button type="button" className="btn btn-primary btn-cta" onClick={() => setForm({ project: null })}>
              <Plus size={18} aria-hidden="true" /> Produk baru
            </button>
          )}
        </div>
      </div>

      {loading && <p className="muted">Memuat…</p>}
      {!loading && !id && <ListView projects={projects} member={member} colorOf={colorOf} onOpen={open} />}
      {!loading && id && (selected ? (
        <DetailView project={selected} projects={projects} canEdit={canEdit} colorOf={colorOf} onPick={open}
          onEdit={() => setForm({ project: selected })} onUpdate={(initial) => setUpdate({ initial })} />
      ) : (
        <p className="empty-box">Produk tidak ditemukan atau sudah dihapus. <Link to="/tim/pengembangan">Kembali ke daftar</Link></p>
      ))}

      {form && (
        <ProjectForm project={form.project} prodevMembers={prodevMembers} me={member} run={run} busy={busy}
          onClose={() => setForm(null)}
          onSaved={(p) => {
            setForm(null);
            navigate(p ? `/tim/pengembangan/${p.id}` : "/tim/pengembangan");
          }} />
      )}
      {update && selected && (
        <UpdateDialog key={selected.id} project={selected} initial={update.initial} run={run} busy={busy} onClose={() => setUpdate(null)} />
      )}
    </>
  );
}
