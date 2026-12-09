// /tim/atur-board/:slug — Admin: pengaturan satu board tim (8 Des 2026). Sama untuk semua board umum.
// Info board, kolom (urutan, kelompok status, alasan wajib), template subtask per kategori, fitur, anggota dan tamu.
// Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (Page 2, "Admin atur board").

import React, { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Avatar, Modal, useAction } from "../../components/ui";
import { useBoards } from "../../data/useBoards";
import { GROUPS } from "../../data/boardModel";
import { copyDesignToTrial, deleteBoard, deleteTemplate, saveColumns, saveTemplate, setBoardMember, updateBoard } from "../../data/boardStore";
import { isAdmin, roleLabel } from "../../lib/roles";
import { Select } from "../../components/Controls";

const GROUP_KEYS = ["belum", "berjalan", "tertahan", "selesai"];
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function InfoSection({ board, divisions, run, busy }) {
  const initial = useMemo(() => ({ name: board.name, description: board.description, divisionId: board.divisionId, cardLabel: board.cardLabel, firstLabel: board.firstLabel }), [board]);
  const [f, setF] = useState(initial);
  useEffect(() => setF(initial), [initial]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const dirty = !sameJson(f, initial);
  return (
    <section className="card card-pad-lg stack" aria-labelledby="ab-info">
      <h2 id="ab-info" className="h-section" style={{ margin: 0 }}>Info board</h2>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => updateBoard(board, f), "Info board disimpan."); }}>
        <div className="pf-grid">
          <div className="field">
            <label className="label" htmlFor="ab-name">Nama tim</label>
            <input id="ab-name" className="input" required value={f.name} onChange={set("name")} />
          </div>
          <div className="field">
            <label className="label" htmlFor="ab-div">Divisi</label>
            <Select id="ab-div" className="select" value={f.divisionId} onChange={set("divisionId")}>
              {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </div>
          <div className="field">
            <label className="label" htmlFor="ab-card">Sebutan kartu</label>
            <input id="ab-card" className="input" value={f.cardLabel} onChange={set("cardLabel")} placeholder="Contoh: Produk" />
          </div>
          <div className="field">
            <label className="label" htmlFor="ab-first">Tombol tambah kartu</label>
            <input id="ab-first" className="input" value={f.firstLabel} onChange={set("firstLabel")} placeholder="Contoh: Usulan produk" />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="ab-desc">Keterangan di bawah judul board</label>
          <input id="ab-desc" className="input" value={f.description} onChange={set("description")} placeholder="Contoh: Satu kartu = satu produk." />
        </div>
        {dirty && (
          <div className="row" style={{ gap: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>Simpan info</button>
            <button type="button" className="btn btn-neutral" onClick={() => setF(initial)}>Batal</button>
          </div>
        )}
      </form>
    </section>
  );
}

function ColumnsSection({ board, cards, run, busy }) {
  const initial = useMemo(() => board.columns.map((c) => ({ id: c.id, name: c.name, group: c.group, reasonRequired: c.reasonRequired })), [board]);
  const [cols, setCols] = useState(initial);
  useEffect(() => setCols(initial), [initial]);
  const dirty = !sameJson(cols, initial);
  const countIn = (id) => cards.filter((k) => k.boardId === board.id && k.columnId === id).length;
  const patch = (i, fields) => setCols(cols.map((c, j) => (j === i ? { ...c, ...fields } : c)));
  const swap = (i, j) => {
    const next = [...cols];
    [next[i], next[j]] = [next[j], next[i]];
    setCols(next);
  };
  return (
    <section className="card card-pad-lg stack" aria-labelledby="ab-cols">
      <div>
        <h2 id="ab-cols" className="h-section" style={{ margin: 0 }}>Kolom</h2>
        <p className="small muted" style={{ margin: "4px 0 0" }}>Kolom pertama menerima kartu baru. Setiap kolom masuk ke satu kelompok status supaya Dashboard dan Semua tim bisa membandingkan semua tim.</p>
      </div>
      <div className="ab-cols" role="list">
        <div className="ab-col ab-col-head" aria-hidden="true"><span>Urutan</span><span>Nama kolom</span><span>Kelompok status</span><span>Alasan</span><span /></div>
        {cols.map((c, i) => {
          const n = c.id ? countIn(c.id) : 0;
          return (
            <div key={c.id || `baru-${i}`} className="ab-col" role="listitem">
              <span className="row" style={{ gap: 2, flexWrap: "nowrap" }}>
                <button type="button" className="icon-btn icon-btn-plain" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Naikkan ${c.name || "kolom"}`}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" className="icon-btn icon-btn-plain" disabled={i === cols.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Turunkan ${c.name || "kolom"}`}><ArrowDown size={16} aria-hidden="true" /></button>
              </span>
              <span className="stack" style={{ gap: 2 }}>
                <input className="input" value={c.name} onChange={(e) => patch(i, { name: e.target.value })} aria-label={`Nama kolom ${i + 1}`} placeholder="Nama kolom" />
                {c.id && <span className="small muted">{n} kartu{i === 0 ? " · kolom kartu baru" : ""}</span>}
                {!c.id && <span className="small" style={{ color: "var(--brand-primary)" }}>Kolom baru</span>}
              </span>
              <Select className="select" value={c.group} onChange={(e) => patch(i, { group: e.target.value, reasonRequired: e.target.value === "tertahan" ? true : c.reasonRequired })} aria-label={`Kelompok status ${c.name}`}>
                {GROUP_KEYS.map((g) => <option key={g} value={g}>{GROUPS[g].label}</option>)}
              </Select>
              <label className="row small" style={{ gap: 6, flexWrap: "nowrap" }}>
                <input type="checkbox" className="checkbox" checked={c.reasonRequired} onChange={(e) => patch(i, { reasonRequired: e.target.checked })} /> Wajib
              </label>
              <button type="button" className="icon-btn icon-btn-plain" disabled={n > 0 || cols.length <= 2} title={n > 0 ? "Masih berisi kartu" : undefined}
                onClick={() => setCols(cols.filter((_, j) => j !== i))} aria-label={`Hapus kolom ${c.name}`}><Trash2 size={16} aria-hidden="true" /></button>
            </div>
          );
        })}
      </div>
      <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
        <button type="button" className="btn btn-secondary" onClick={() => setCols([...cols, { id: "", name: "", group: "berjalan", reasonRequired: false }])}><Plus size={16} aria-hidden="true" /> Kolom</button>
        {dirty && (
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-neutral" onClick={() => setCols(initial)}>Batal</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => saveColumns(board, cols), "Kolom disimpan.")}>Simpan kolom</button>
          </span>
        )}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Kolom yang masih berisi kartu tidak bisa dihapus. "Alasan wajib": kartu yang masuk ke kolom ini harus diberi alasan (mis. Tertahan). Kartu juga bisa ditutup sebagai Dihentikan atau Gagal (alasan wajib) lalu masuk Arsip.</p>
    </section>
  );
}

function TemplatesSection({ board, run, busy }) {
  const [sel, setSel] = useState(board.templates[0]?.id || "baru");
  const current = board.templates.find((t) => t.id === sel);
  const initial = useMemo(() => (current ? { id: current.id, name: current.name, items: current.items.map((it) => ({ ...it })) } : { id: null, name: "", items: [] }), [current]);
  const [tpl, setTpl] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setTpl(initial), [initial]);
  const dirty = !sameJson(tpl, initial);
  const cols = board.columns;
  const add = (column) => setTpl({ ...tpl, items: [...tpl.items, { column, title: "" }] });
  const patch = (idx, title) => setTpl({ ...tpl, items: tpl.items.map((it, j) => (j === idx ? { ...it, title } : it)) });
  const remove = (idx) => setTpl({ ...tpl, items: tpl.items.filter((_, j) => j !== idx) });
  const save = async () => {
    const ok = await run(() => saveTemplate(board, tpl), tpl.id ? "Template disimpan." : `Template ${tpl.name.trim()} dibuat.`);
    if (ok && !tpl.id) setSel(null);
  };
  // Setelah template baru tersimpan: pilih template dengan nama itu.
  useEffect(() => {
    if (sel === null) {
      const t = board.templates.find((x) => x.name.toLowerCase() === tpl.name.trim().toLowerCase());
      setSel(t ? t.id : board.templates[0]?.id || "baru");
    }
  }, [sel, board.templates, tpl.name]);
  return (
    <section className="card card-pad-lg stack" aria-labelledby="ab-tpl">
      <div>
        <h2 id="ab-tpl" className="h-section" style={{ margin: 0 }}>Template subtask</h2>
        <p className="small muted" style={{ margin: "4px 0 0" }}>Dipilih saat {board.cardLabel.toLowerCase()} baru dibuat (otomatis bila kategorinya sama dengan nama template). PIC dan deadline diisi per kartu.</p>
      </div>
      <div className="segmented ab-tpl-tabs" role="group" aria-label="Template">
        {board.templates.map((t) => <button key={t.id} type="button" aria-pressed={sel === t.id} onClick={() => setSel(t.id)}>{t.name}</button>)}
        <button type="button" aria-pressed={sel === "baru"} onClick={() => setSel("baru")}><Plus size={14} aria-hidden="true" /> Template</button>
      </div>
      <div className="field" style={{ maxWidth: 360 }}>
        <label className="label" htmlFor="ab-tpl-name">Nama template (= kategori)</label>
        <input id="ab-tpl-name" className="input" value={tpl.name} onChange={(e) => setTpl({ ...tpl, name: e.target.value })} placeholder="Contoh: Fertilizer" />
      </div>
      <div className="ab-tpl-grid">
        {cols.map((c) => {
          const rows = tpl.items.map((it, idx) => ({ it, idx })).filter(({ it }) => it.column === c.name);
          return (
            <div key={c.id} className="ab-tpl-col">
              <strong className="small">{c.name}</strong>
              {rows.map(({ it, idx }) => (
                <span key={idx} className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                  <input className="input" value={it.title} onChange={(e) => patch(idx, e.target.value)} aria-label={`Langkah di ${c.name}`} placeholder="Langkah" />
                  <button type="button" className="icon-btn icon-btn-plain" onClick={() => remove(idx)} aria-label={`Hapus langkah ${it.title}`}><X size={16} aria-hidden="true" /></button>
                </span>
              ))}
              <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => add(c.name)}><Plus size={14} aria-hidden="true" /> Langkah</button>
            </div>
          );
        })}
      </div>
      <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
        {tpl.id ? <button type="button" className="btn btn-text" style={{ color: "var(--rose-700)" }} onClick={() => setConfirm(true)}><Trash2 size={15} aria-hidden="true" /> Hapus template</button> : <span />}
        {(dirty || !tpl.id) && (
          <span className="row" style={{ gap: 8 }}>
            {dirty && <button type="button" className="btn btn-neutral" onClick={() => setTpl(initial)}>Batal</button>}
            <button type="button" className="btn btn-primary" disabled={busy || !tpl.name.trim()} onClick={save}>{tpl.id ? "Simpan template" : "Buat template"}</button>
          </span>
        )}
      </div>
      {confirm && (
        <Modal labelledBy="ab-tpl-del" onClose={() => setConfirm(false)}>
          <div className="stack-lg">
            <h2 id="ab-tpl-del" className="h-section">Hapus template {tpl.name}?</h2>
            <p>Kartu yang sudah dibuat dari template ini tidak berubah.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-neutral" onClick={() => setConfirm(false)}>Batal</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={async () => { if (await run(() => deleteTemplate(board, current), "Template dihapus.")) { setConfirm(false); setSel(board.templates.find((t) => t.id !== current.id)?.id || "baru"); } }}>Hapus</button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

function MembersSection({ board, people, colorOf, nameOf, run, busy }) {
  const [email, setEmail] = useState("");
  const [access, setAccess] = useState("anggota");
  const auto = [];
  const listed = board.members.filter((m) => !auto.some((a) => a.email === m.email));
  const candidates = people.filter((m) => !["admin", "bod"].includes(m.role) && !auto.some((a) => a.email === m.email) && !board.members.some((x) => x.email === m.email));
  return (
    <section className="card card-pad-lg stack" aria-labelledby="ab-mem">
      <div>
        <h2 id="ab-mem" className="h-section" style={{ margin: 0 }}>Anggota board</h2>
        <p className="small muted" style={{ margin: "4px 0 0" }}>Anggota mengerjakan kartu dan muncul sebagai pilihan PIC. Tamu hanya melihat dan berkomentar.</p>
      </div>
      <ul className="ab-members">
        {board.spvEmail && (
          <li><Avatar name={nameOf(board.spvEmail)} color={colorOf(nameOf(board.spvEmail))} size={24} /><strong>{nameOf(board.spvEmail)}</strong><span className="muted small grow">SPV divisi (otomatis)</span></li>
        )}
        {auto.map((m) => (
          <li key={m.email}><Avatar name={m.name} color={colorOf(m.name)} size={24} /><strong>{m.name}</strong><span className="muted small grow">anggota (peran {roleLabel(m.role)})</span></li>
        ))}
        {listed.map((m) => (
          <li key={m.email}>
            <Avatar name={nameOf(m.email)} color={colorOf(nameOf(m.email))} size={24} /><strong>{nameOf(m.email)}</strong>
            <Select className="select select-sm grow" value={m.access} disabled={busy} aria-label={`Akses ${nameOf(m.email)}`} onChange={(e) => run(() => setBoardMember(board, m.email, e.target.value), "Akses diubah.")}>
              <option value="anggota">anggota</option>
              <option value="tamu">tamu: lihat dan komentar</option>
            </Select>
            <button type="button" className="icon-btn icon-btn-plain" disabled={busy} onClick={() => run(() => setBoardMember(board, m.email, null), `${nameOf(m.email)} dikeluarkan dari board.`)} aria-label={`Keluarkan ${nameOf(m.email)}`}><X size={16} aria-hidden="true" /></button>
          </li>
        ))}
        {!board.spvEmail && !auto.length && !listed.length && <li className="muted small">Belum ada anggota.</li>}
      </ul>
      <form className="ab-add" onSubmit={async (e) => { e.preventDefault(); if (await run(() => setBoardMember(board, email, access), `${nameOf(email)} ditambahkan sebagai ${access}.`)) setEmail(""); }}>
        <label className="sr-only" htmlFor="ab-add-who">Orang</label>
        <Select id="ab-add-who" className="select" value={email} onChange={(e) => setEmail(e.target.value)} required>
          <option value="">Pilih orang…</option>
          {candidates.map((m) => <option key={m.email} value={m.email}>{m.name} ({roleLabel(m.role)})</option>)}
        </Select>
        <label className="sr-only" htmlFor="ab-add-acc">Akses</label>
        <Select id="ab-add-acc" className="select" value={access} onChange={(e) => setAccess(e.target.value)}>
          <option value="anggota">Anggota</option>
          <option value="tamu">Tamu</option>
        </Select>
        <button type="submit" className="btn btn-secondary" disabled={busy || !email}><Plus size={16} aria-hidden="true" /> Tambah</button>
      </form>
      <p className="small muted" style={{ margin: 0 }}>Orang yang belum terdaftar: tambahkan Gmail-nya di <Link to="/tim/divisi">Divisi &amp; tim</Link> (Anggota baru).</p>
    </section>
  );
}

function FeaturesSection({ board, run, busy }) {
  const f = board.features || {};
  const toggle = (key, value) => run(() => updateBoard(board, { features: { ...f, [key]: value } }), "Fitur board disimpan.");
  const items = [
    ["bantuan", "Minta dan menerima bantuan", "Kartu di board ini bisa meminta bantuan tim lain, dan tim lain bisa mengirim permintaan ke kolom pertama board ini."],
  ];
  return (
    <section className="card card-pad-lg stack" aria-labelledby="ab-feat">
      <h2 id="ab-feat" className="h-section" style={{ margin: 0 }}>Fitur board</h2>
      <div className="ab-feature">
        <span className="ab-switch on" aria-hidden="true" />
        <span className="stack" style={{ gap: 2 }}><strong className="small">Subtask dengan PIC dan deadline</strong><span className="small muted">Selalu aktif. Masuk ke Tugas saya masing-masing orang.</span></span>
      </div>
      {items.map(([key, title, desc]) => (
        <label key={key} className="ab-feature" style={{ cursor: "pointer" }}>
          <input type="checkbox" className="sr-only" role="switch" checked={!!f[key]} disabled={busy} onChange={(e) => toggle(key, e.target.checked)} />
          <span className={`ab-switch ${f[key] ? "on" : ""}`} aria-hidden="true" />
          <span className="stack" style={{ gap: 2 }}><strong className="small">{title}</strong><span className="small muted">{desc}</span></span>
        </label>
      ))}
      <p className="small muted" style={{ margin: 0 }}>Fitur khusus board Desain (form request publik, hanya PIC yang memulai, waktu kerja, lampiran ke Google Drive) baru bisa diatur di sini setelah board Desain dipindah ke sistem ini.</p>
    </section>
  );
}

export default function BoardSettingsPage() {
  const { slug } = useParams();
  const { member, allMembers, colorOf, showToast } = useOutletContext();
  const { divisions: allDivisions, boards: allBoards, cards, loading, error, retry } = useBoards();
  // SPV hanya mengatur board di divisinya.
  const admin = isAdmin(member);
  const divisions = admin ? allDivisions : allDivisions.filter((d) => member.spvDivisions?.includes(d.id));
  const boards = allBoards.filter((b) => divisions.some((d) => d.id === b.divisionId));
  const navigate = useNavigate();
  const [run, busy] = useAction(showToast);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const people = useMemo(() => allMembers.filter((m) => m.active), [allMembers]);
  const nameOf = (email) => allMembers.find((m) => m.email === email)?.name || email;

  if (loading) return <p className="muted">Memuat board…</p>;
  if (!slug && boards[0]) return <Navigate to={`/tim/atur-board/${boards[0].slug}`} replace />;
  const board = boards.find((b) => b.slug === slug);
  if (!board) return <p className="empty-box">Board tidak ditemukan{admin ? "" : " di divisimu"}. <Link to="/tim/divisi">Kembali ke Divisi &amp; tim</Link> {error && <button type="button" className="btn btn-text" onClick={retry}>Coba lagi</button>}</p>;
  const division = divisions.find((d) => d.id === board.divisionId);
  const cardCount = cards.filter((c) => c.boardId === board.id).length;

  return (
    <>
      {error && <div className="load-error" role="alert"><span><strong>Data gagal dimuat.</strong> {error}</span><button type="button" className="btn btn-outline btn-sm" onClick={retry}>Coba lagi</button></div>}
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page div-team" style={{ margin: 0 }}>Atur board: {division?.name} <span className="sep" aria-hidden="true">|</span> {board.name.replace(/^Tim /, "")}</h1>
          <p className="small muted" style={{ margin: 0 }}>Perubahan langsung berlaku untuk semua orang di board ini.</p>
        </div>
        <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <label className="sr-only" htmlFor="ab-pick">Pilih board</label>
          <Select id="ab-pick" className="select" value={board.slug} onChange={(e) => navigate(`/tim/atur-board/${e.target.value}`)}>
            {divisions.map((d) => {
              const list = boards.filter((b) => b.divisionId === d.id);
              return list.length ? <optgroup key={d.id} label={d.name}>{list.map((b) => <option key={b.id} value={b.slug}>{b.name}</option>)}</optgroup> : null;
            })}
          </Select>
          <Link to={`/tim/board/${board.slug}`} className="btn btn-secondary">Buka board</Link>
        </span>
      </div>

      {board.kind === "desain" ? (
        <div className="ab-layout">
          <div className="stack-lg" style={{ minWidth: 0 }}>
          <section className="card card-pad-lg stack" aria-labelledby="ab-legacy">
            <h2 id="ab-legacy" className="h-section" style={{ margin: 0 }}>Board Tim Desain</h2>
            <p className="small muted" style={{ margin: 0 }}>
              Tim Desain masih memakai board lama: Request → On Progress → Delay → Finish, form request publik, waktu kerja, dan pemindahan lampiran ke Google Drive.
              Kolom dan template belum bisa diatur di sini. Yang diatur di sini: siapa anggota Tim Desain (pilihan PIC) dan tamu.
            </p>
            <Link to="/tim" className="btn btn-secondary" style={{ alignSelf: "flex-start" }}>Buka board Desain</Link>
          </section>
          <TrialSection boards={boards} cards={cards} run={run} busy={busy} />
          </div>
          <MembersSection board={board} people={people} colorOf={colorOf} nameOf={nameOf} run={run} busy={busy} />
        </div>
      ) : (
      <div className="ab-layout">
        <div className="stack-lg" style={{ minWidth: 0 }}>
          <InfoSection board={board} divisions={divisions} run={run} busy={busy} />
          <ColumnsSection board={board} cards={cards} run={run} busy={busy} />
          <TemplatesSection key={board.id} board={board} run={run} busy={busy} />
        </div>
        <div className="stack-lg" style={{ minWidth: 0 }}>
          <MembersSection board={board} people={people} colorOf={colorOf} nameOf={nameOf} run={run} busy={busy} />
          <FeaturesSection board={board} run={run} busy={busy} />
          <section className="card card-pad-lg stack" aria-labelledby="ab-del">
            <h2 id="ab-del" className="h-section" style={{ margin: 0 }}>Hapus board</h2>
            <p className="small muted" style={{ margin: 0 }}>{cardCount ? `Board ini berisi ${cardCount} kartu (termasuk arsip), jadi tidak bisa dihapus.` : "Hanya board yang belum pernah berisi kartu yang bisa dihapus."}</p>
            <button type="button" className="btn btn-outline" style={{ alignSelf: "flex-start", color: "var(--rose-700)" }} disabled={!!cardCount || busy} onClick={() => setConfirmDelete(true)}><Trash2 size={15} aria-hidden="true" /> Hapus board</button>
          </section>
        </div>
      </div>
      )}

      {confirmDelete && (
        <Modal labelledBy="ab-del-title" onClose={() => setConfirmDelete(false)}>
          <div className="stack-lg">
            <h2 id="ab-del-title" className="h-section">Hapus board {board.name}?</h2>
            <p>Kolom, template, dan daftar anggota board ini ikut terhapus.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-neutral" onClick={() => setConfirmDelete(false)}>Batal</button>
              <button type="button" className="btn btn-danger" disabled={busy}
                onClick={async () => { if (await run(() => deleteBoard(board), `Board ${board.name} dihapus.`)) navigate(`/tim/divisi?divisi=${board.divisionId}`); }}>Hapus</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

// Uji coba: salinan task Desain di mesin board umum (board "Desain (uji coba)"). Board Desain tidak berubah.
function TrialSection({ boards, cards, run, busy }) {
  const navigate = useNavigate();
  const trial = boards.find((b) => b.slug === "desain-uji");
  const count = trial ? cards.filter((c) => c.boardId === trial.id).length : 0;
  const copy = () => run(async () => {
    const res = await copyDesignToTrial();
    navigate(`/tim/board/${res.slug}`);
  }, trial ? "Salinan uji coba disegarkan" : "Board uji coba dibuat");
  return (
    <section className="card card-pad-lg stack" aria-labelledby="ab-trial">
      <h2 id="ab-trial" className="h-section" style={{ margin: 0 }}>Uji coba di sistem board baru</h2>
      <p className="small muted" style={{ margin: 0 }}>
        Menyalin task Desain ke board terpisah "Desain (uji coba)" dengan kolom Request → On Progress → Delay → Finish. Checklist menjadi subtask, deadline menjadi target.
        Board Desain yang sekarang, form request, waktu kerja, dan lampiran tidak berubah. Perubahan di board uji coba tidak mengalir balik.
      </p>
      <p className="small muted" style={{ margin: 0 }}>
        {trial ? `Board uji coba berisi ${count} kartu. Segarkan untuk menyalin task baru dan mengikuti kolom, PIC, judul, dan deadline terbaru (subtask hanya disalin sekali).` : "Board uji coba belum dibuat."}
      </p>
      <span className="row" style={{ gap: 8 }}>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={copy}>{trial ? "Segarkan salinan" : "Buat board uji coba"}</button>
        {trial && <Link to={`/tim/board/${trial.slug}`} className="btn btn-secondary">Buka board uji coba</Link>}
      </span>
    </section>
  );
}
