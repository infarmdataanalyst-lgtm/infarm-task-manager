// /tim/pengembangan (+ /:id) — Tim Prodev: produk yang sedang dikembangkan (tahap MD-2).
// Acuan tampilan: mockup https://claude.ai/artifact/Mu6ctnNHMvfRC7zGxKNo8G (artboard "Tim Prodev: Pengembangan").
// Prodev dan admin mengubah; BOD hanya melihat (ditegakkan database).

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, ExternalLink, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Avatar, Modal, useAction } from "../../components/ui";
import { canEditProdev } from "../../lib/roles";
import { daysBetween, fmtDateTime, fmtDay } from "../../lib/dates";
import { displayUrl, normalizeUrl } from "../../lib/links";
import { useProdev } from "../../data/useProdev";
import { useCatalog } from "../../data/useCatalog";
import { publishProject } from "../../data/catalogStore";
import SkuDialog from "./SkuDialog";
import { addUpdate, archiveProject, createProject, editProject } from "../../data/prodevStore";
import {
  byConditionThenTarget, CATEGORY_SUGGESTIONS, CONDITION_ORDER, CONDITIONS, describeUpdate, matchesProject,
  parseStages, progressPct, REQUESTER_SUGGESTIONS, stageIndex, STAGE_SUGGESTIONS,
} from "../../data/prodevModel";

function ConditionBadge({ condition }) {
  return <span className={`cond-badge cond-${condition}`}>{CONDITIONS[condition]?.label || condition}</span>;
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
  const submit = async (e) => {
    e.preventDefault();
    const fields = { name: f.name, category: f.category, requestedBy: f.requestedBy, targetDate: f.targetDate || null, pic: f.pic || null, stages: parseStages(f.stagesText) };
    const saved = await run(() => (editing ? editProject(project, fields) : createProject(fields)), editing ? "Produk diperbarui." : "Produk ditambahkan.");
    if (saved) onSaved(saved);
  };
  return (
    <Modal labelledBy="pf-title" onClose={() => !confirmDelete && onClose()}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="pf-title" className="h-section">{editing ? "Ubah produk" : "Produk baru"}</h2>
        <div className="field">
          <label className="label" htmlFor="pf-name">Nama produk</label>
          <input id="pf-name" className="input" required value={f.name} onChange={set("name")} placeholder="Contoh: Pupuk organik cair 1 L, kemasan baru" />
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
          <span className="hint">Tahapan bebas, menyesuaikan produk. {editing ? `Tahap aktif sekarang: "${project.currentStage}" (harus tetap ada).` : "Tahap pertama jadi tahap aktif."}</span>
        </div>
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

function UpdateForm({ project, run, busy }) {
  const blank = () => ({ stage: project.currentStage, condition: project.condition, note: "", link: "", internal: false });
  const [f, setF] = useState(blank);
  useEffect(() => setF(blank()), [project.id, project.currentStage, project.condition]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e) => {
    e.preventDefault();
    const ok = await run(() => addUpdate(project, { ...f, link: f.link ? normalizeUrl(f.link) : "" }), "Update disimpan.");
    // Tahap & kondisi tidak direset di sini: effect di atas menyamakannya dengan produk yang sudah diperbarui.
    if (ok) setF((prev) => ({ ...prev, note: "", link: "", internal: false }));
  };
  return (
    <form className="card card-pad-lg stack" onSubmit={submit} aria-labelledby="upd-title">
      <h3 id="upd-title" className="h-section">Tambah update</h3>
      <div className="pf-grid">
        <div className="field">
          <label className="label" htmlFor="upd-stage">Tahap</label>
          <select id="upd-stage" className="select" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}>
            {project.stages.map((s, i) => <option key={s} value={s}>{i + 1} · {s}</option>)}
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
        <label className="label" htmlFor="upd-note">Catatan</label>
        <textarea id="upd-note" className="textarea" rows={2} placeholder="Apa yang terjadi di tahap ini?" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </div>
      <div className="row-between">
        <label className="row" style={{ gap: 8, flex: "1 1 280px", flexWrap: "nowrap" }}>
          <input type="checkbox" className="checkbox" checked={f.internal} onChange={(e) => setF({ ...f, internal: e.target.checked })} />
          Internal (harga, vendor, MOQ): hanya Prodev dan BOD yang melihat
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>Simpan update</button>
      </div>
    </form>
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

// Kotak "SKU produk ini": muncul di tahap terakhir atau saat Selesai. SKU disiapkan di sini lalu ikut terbit ke katalog.
function SkuBox({ project, drafts, published, canEdit, run, busy }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null); // { sku } | { sku: null }
  if (published) {
    return (
      <section className="card card-pad-lg sku-box row" style={{ gap: 12 }} aria-label="Katalog">
        <BookOpen size={20} aria-hidden="true" style={{ color: "var(--brand-primary)" }} />
        <p className="grow">Sudah terbit di katalog sebagai <strong>{published.name}</strong> dengan {published.skus.length} SKU.</p>
        <Link className="btn btn-outline btn-sm" to={`/tim/katalog/${published.id}`}>Lihat di katalog</Link>
      </section>
    );
  }
  const ready = project.condition === "selesai";
  const publish = async () => {
    const id = await run(() => publishProject(project), "Produk terbit di katalog.");
    if (typeof id === "string") navigate(`/tim/katalog/${id}`);
  };
  return (
    <section className="card card-pad-lg sku-box stack" aria-labelledby="skubox-h">
      <div className="row-between">
        <h3 id="skubox-h" className="h-section">SKU produk ini ({drafts.length})</h3>
        {canEdit && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDialog({ sku: null })}><Plus size={15} aria-hidden="true" /> Tambah SKU</button>}
      </div>
      {drafts.length === 0 ? (
        <p className="muted small">Belum ada SKU. Isi kode SKU, nama SKU, dan varian/isi; semuanya ikut terbit ke katalog.</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: 420 }}>
            <thead><tr><th scope="col">Kode SKU</th><th scope="col">Nama SKU</th><th scope="col">Varian / isi</th>{canEdit && <th scope="col"><span className="sr-only">Aksi</span></th>}</tr></thead>
            <tbody>
              {drafts.map((s) => (
                <tr key={s.id}>
                  <td className="mono">{s.code}</td>
                  <td>{s.name || "-"}</td>
                  <td>{s.size || "-"}</td>
                  {canEdit && <td><button type="button" className="btn btn-text btn-sm" onClick={() => setDialog({ sku: s })} aria-label={`Ubah SKU ${s.code}`}><Pencil size={14} aria-hidden="true" /> Ubah</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canEdit && (
        <div className="row-between">
          <span className="small muted">{ready ? (drafts.length ? "Siap diterbitkan. Product knowledge diisi di Katalog setelah terbit." : "Tambahkan minimal satu SKU untuk menerbitkan.") : "Ubah kondisi ke Selesai (lewat Tambah update) untuk menerbitkan ke katalog."}</span>
          <button type="button" className="btn btn-primary" disabled={busy || !ready || !drafts.length} onClick={publish}>
            <BookOpen size={16} aria-hidden="true" /> Terbitkan ke katalog
          </button>
        </div>
      )}
      {dialog && <SkuDialog owner={{ projectId: project.id }} sku={dialog.sku} full={false} run={run} busy={busy} onClose={() => setDialog(null)} />}
    </section>
  );
}

function Detail({ project, catalog, canEdit, colorOf, run, busy, onEdit, onBack }) {
  const idx = stageIndex(project);
  const drafts = catalog.drafts.filter((s) => s.projectId === project.id);
  const published = catalog.products.find((p) => p.projectId === project.id);
  const showSku = published || drafts.length > 0 || project.condition === "selesai" || idx === project.stages.length - 1;
  const daysHere = project.stageSince ? daysBetween(project.stageSince, new Date()) : 0;
  return (
    <section className="stack-lg" aria-label="Detail produk" style={{ minWidth: 0 }}>
      <button type="button" className="btn btn-text show-mobile" style={{ alignSelf: "flex-start" }} onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" /> Semua produk
      </button>
      <div className="card card-pad-lg stack-lg">
        <div className="row" style={{ alignItems: "flex-start", gap: 12 }}>
          <div className="grow">
            <p className="small muted">
              {project.category}{project.requestedBy && ` · diminta ${project.requestedBy}`}{project.targetDate && ` · target ${fmtDay(project.targetDate)}`} · PIC{" "}
              <strong style={{ color: "var(--text)" }}>{project.pic || "belum ditentukan"}</strong>
            </p>
            <h2 className="h-page" style={{ marginTop: 2 }}>{project.name}</h2>
          </div>
          <ConditionBadge condition={project.condition} />
          {canEdit && (
            <button type="button" className="btn btn-secondary" onClick={onEdit}><Pencil size={15} aria-hidden="true" /> Ubah</button>
          )}
        </div>
        <ol className="stepper" aria-label="Tahap">
          {project.stages.map((s, i) => (
            <li key={s} className={i < idx || project.condition === "selesai" ? "done" : i === idx ? "current" : ""} aria-current={i === idx ? "step" : undefined}>
              <span className="no">{i + 1}</span>{s}
            </li>
          ))}
        </ol>
        <p className="small muted">Di tahap "{project.currentStage}" sejak {fmtDateTime(project.stageSince)}{daysHere > 0 ? ` (${daysHere} hari)` : ""}.</p>
      </div>
      {showSku && (canEdit || published || drafts.length > 0) && (
        <SkuBox project={project} drafts={drafts} published={published} canEdit={canEdit} run={run} busy={busy} />
      )}
      {canEdit && <UpdateForm project={project} run={run} busy={busy} />}
      <Timeline project={project} colorOf={colorOf} />
    </section>
  );
}

export default function DevelopmentPage() {
  const { member, members, colorOf, showToast } = useOutletContext();
  const { projects, loading, error, retry } = useProdev();
  const catalog = useCatalog();
  const { id } = useParams();
  const navigate = useNavigate();
  const [run, busy] = useAction(showToast);
  const [q, setQ] = useState("");
  const [mine, setMine] = useState(false);
  const [form, setForm] = useState(null); // { project } | { project: null }
  const canEdit = canEditProdev(member);
  const prodevMembers = members.filter((m) => m.role === "prodev");

  const counts = Object.fromEntries(CONDITION_ORDER.map((c) => [c, projects.filter((p) => p.condition === c).length]));
  const list = useMemo(
    () => projects.filter((p) => matchesProject(p, q) && (!mine || p.pic === member.name)).sort(byConditionThenTarget),
    [projects, q, mine, member.name]
  );
  const selected = projects.find((p) => p.id === id) || (!id ? list[0] : null);
  const open = (p) => navigate(`/tim/pengembangan/${p.id}`);

  return (
    <>
      {error && (
        <div className="load-error" role="alert">
          <span><strong>Daftar produk gagal dimuat.</strong> {error}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={retry}>Coba lagi</button>
        </div>
      )}
      <section aria-label="Ringkasan" className="chips">
        {CONDITION_ORDER.map((c) => (
          <div key={c} className="chip">
            <span className="dot" style={{ background: CONDITIONS[c].dot }} />
            <span className="label">{CONDITIONS[c].label}</span>
            <strong>{counts[c]}</strong>
          </div>
        ))}
      </section>

      <div className={`pd-layout ${id ? "has-detail" : ""}`}>
        <section className="pd-list stack" aria-label="Daftar produk">
          {canEdit && (
            <button type="button" className="btn btn-primary btn-cta" onClick={() => setForm({ project: null })}>
              <Plus size={18} aria-hidden="true" /> Produk baru
            </button>
          )}
          <label className="pd-search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Cari produk</span>
            <input type="search" placeholder="Cari nama, kategori, peminta, PIC, tahap" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {member.role === "prodev" && (
            <div className="segmented" role="group" aria-label="Tampilkan" style={{ alignSelf: "flex-start" }}>
              <button type="button" aria-pressed={mine} onClick={() => setMine(true)}>Pegangan saya</button>
              <button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>Semua</button>
            </div>
          )}
          {loading && <p className="muted">Memuat…</p>}
          {!loading && list.length === 0 && (
            <p className="empty-box">{projects.length ? "Tidak ada produk yang cocok." : canEdit ? "Belum ada produk. Klik Produk baru untuk mulai." : "Belum ada produk yang dikembangkan."}</p>
          )}
          {list.map((p) => (
            <button key={p.id} type="button" className={`pd-card ${selected?.id === p.id ? "selected" : ""}`} onClick={() => open(p)} aria-current={selected?.id === p.id ? "true" : undefined}>
              <span className="row-between" style={{ gap: 8 }}>
                <ConditionBadge condition={p.condition} />
                <span className="small muted">{p.targetDate ? `Target ${fmtDay(p.targetDate)}` : "Tanpa target"}</span>
              </span>
              <strong className="pd-name">{p.name}</strong>
              <span className="small muted">{p.category}{p.requestedBy && ` · diminta ${p.requestedBy}`}</span>
              <span className="row small" style={{ gap: 8 }}>
                {p.pic ? <><Avatar name={p.pic} color={colorOf(p.pic)} size={22} /><span className="grow">{p.pic}</span></> : <span className="grow muted">PIC belum ditentukan</span>}
                <span style={{ color: "#14532d", fontWeight: 600 }}>Tahap {stageIndex(p) + 1}/{p.stages.length} {p.currentStage}</span>
              </span>
              <span className="progress" aria-hidden="true"><span style={{ width: `${progressPct(p)}%` }} /></span>
            </button>
          ))}
        </section>

        <div className="pd-detail">
          {selected ? (
            <Detail project={selected} catalog={catalog} canEdit={canEdit} colorOf={colorOf} run={run} busy={busy}
              onEdit={() => setForm({ project: selected })} onBack={() => navigate("/tim/pengembangan")} />
          ) : (
            !loading && id && <p className="empty-box">Produk tidak ditemukan atau sudah dihapus. <Link to="/tim/pengembangan">Kembali ke daftar</Link></p>
          )}
        </div>
      </div>

      {form && (
        <ProjectForm project={form.project} prodevMembers={prodevMembers} me={member} run={run} busy={busy}
          onClose={() => setForm(null)}
          onSaved={(p) => {
            setForm(null);
            navigate(p ? `/tim/pengembangan/${p.id}` : "/tim/pengembangan");
          }} />
      )}
    </>
  );
}
