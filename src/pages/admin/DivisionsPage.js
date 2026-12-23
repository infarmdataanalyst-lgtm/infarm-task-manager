// /tim/divisi — Divisi, tim, dan anggota (8 Des 2026, peran v9).
// Admin: semua divisi (tambah/ganti nama divisi, tunjuk SPV). SPV: hanya divisinya (seperti admin, terbatas di divisinya).
// Anggota diatur masuk ke tim mana lewat centang tim; Anggota baru (Gmail) bisa ditambah SPV langsung ke timnya.
// Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (Page 2 nomor 13 dan 25).

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { Check, MoreHorizontal, Pencil, Plus, Search, UserPlus } from "lucide-react";
import { Avatar, DialogHead, Modal, Pager, useAction, LoadError, LoadingState } from "../../components/ui";
import { useNarrow } from "../../components/Schedule";
import { useBoards } from "../../data/useBoards";
import { openWorkOf, removedMessage } from "../../data/boardModel";
import { addDivision, addTeamMember, createBoard, setBoardMember, setMemberActive, updateDivision } from "../../data/boardStore";
import { refreshAuth } from "../../data/auth";
import { MEMBER_COLORS } from "../../data/members";
import { isAdmin, roleLabel } from "../../lib/roles";
import { Select } from "../../components/Controls";
const MEM_PAGE = 20;


function NewTeamDialog({ division, boards, run, busy, onClose, onCreated }) {
  const [f, setF] = useState({ name: "", cardLabel: "Kartu", copyFrom: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const slug = await run(() => createBoard({ divisionId: division.id, ...f }), `Tim ${f.name.trim()} dibuat.`);
    if (typeof slug === "string") onCreated(slug);
  };
  return (
    <Modal labelledBy="nt-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="nt-title" className="h-section">Tim baru di {division.name}</h2>
        <div className="field">
          <label className="label" htmlFor="nt-name">Nama tim</label>
          <input id="nt-name" className="input" required value={f.name} onChange={set("name")} placeholder="Contoh: Tim Content Creator" />
        </div>
        <div className="pf-grid">
          <div className="field">
            <label className="label" htmlFor="nt-card">Sebutan kartu</label>
            <input id="nt-card" className="input" value={f.cardLabel} onChange={set("cardLabel")} placeholder="Contoh: Konten, Produk, Deal" />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="nt-copy">Kolom awal</label>
          <Select id="nt-copy" className="select" value={f.copyFrom} onChange={set("copyFrom")}>
            <option value="">Bawaan: Antrean → Dikerjakan → Tertahan → Selesai</option>
            {boards.map((b) => <option key={b.id} value={b.id}>Salin kolom dan kategori dari {b.name}</option>)}
          </Select>
          <span className="small muted">Kolom, kategori, dan anggota bisa diubah setelahnya di Atur board.</span>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Buat tim</button>
        </div>
      </form>
    </Modal>
  );
}

function NewDivisionDialog({ run, busy, onClose, onCreated }) {
  const [name, setName] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    const id = await run(() => addDivision(name), `Divisi ${name.trim()} ditambahkan.`);
    if (typeof id === "string") onCreated(id);
  };
  return (
    <Modal labelledBy="nd-title" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit}>
        <h2 id="nd-title" className="h-section">Divisi baru</h2>
        <div className="field">
          <label className="label" htmlFor="nd-name">Nama divisi</label>
          <input id="nd-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-neutral" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Tambah divisi</button>
        </div>
      </form>
    </Modal>
  );
}

// Anggota baru langsung ke tim di divisi ini (peran Anggota), lewat dialog (21.19). Email Anggota yang sudah terdaftar cukup ditambahkan ke timnya.
function NewMemberDialog({ division, teams, run, busy, preset, onClose }) {
  const [f, setF] = useState({ email: "", name: "", color: MEMBER_COLORS[0], boards: preset ? [preset] : teams[0] ? [teams[0].id] : [] });
  const toggle = (id) => setF({ ...f, boards: f.boards.includes(id) ? f.boards.filter((x) => x !== id) : [...f.boards, id] });
  const submit = async (e) => {
    e.preventDefault();
    const ok = await run(async () => {
      await addTeamMember(f, f.boards);
      refreshAuth();
    }, `${f.name.trim() || f.email.trim()} ditambahkan ke tim.`);
    if (ok) onClose();
  };
  return (
    <Modal labelledBy="dv-new" onClose={onClose} className="dlg">
      <form className="dlg-form" onSubmit={submit}>
        <DialogHead id="dv-new" title={`Anggota baru di ${division.name}`} onClose={onClose} />
        <div className="dlg-body">
          <div className="field">
            <label className="label" htmlFor="dv-new-email">Gmail</label>
            <input id="dv-new-email" className="input" type="email" required autoFocus value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="nama@gmail.com" />
          </div>
          <div className="field">
            <label className="label" htmlFor="dv-new-name">Nama</label>
            <input id="dv-new-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Nama panggilan (dipakai sebagai PIC)" />
          </div>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label">Tim</legend>
            <span className="stack" style={{ gap: 6 }}>
              {teams.map((t) => (
                <label key={t.id} className="row" style={{ gap: 8, cursor: "pointer" }}>
                  <input type="checkbox" className="checkbox" checked={f.boards.includes(t.id)} onChange={() => toggle(t.id)} /> {t.name.replace(/^Tim /, "")}
                </label>
              ))}
            </span>
          </fieldset>
          <p className="small muted" style={{ margin: 0 }}>Peran: Anggota. Akun SPV, Direksi, dan Admin dibuat oleh Admin di halaman Anggota. Email Anggota yang sudah terdaftar cukup ditambahkan ke tim yang dicentang.</p>
        </div>
        <div className="modal-actions dlg-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Batal</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !f.boards.length}><UserPlus size={16} aria-hidden="true" /> Tambah anggota</button>
        </div>
      </form>
    </Modal>
  );
}

export default function DivisionsPage() {
  const narrow = useNarrow();
  const { member, allMembers, colorOf, showToast } = useOutletContext();
  const { divisions: allDivisions, boards, cards, loading, error, retry } = useBoards();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [run, busy] = useAction(showToast);
  const [dialog, setDialog] = useState(null); // "team" | "division"
  const [q, setQ] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [addTo, setAddTo] = useState(null); // tim yang dipilih lewat tombol Tambah anggota (6.3)
  const admin = isAdmin(member);
  // SPV hanya melihat divisinya.
  const divisions = admin ? allDivisions : allDivisions.filter((d) => member.spvDivisions?.includes(d.id));

  const selId = params.get("divisi") || divisions[0]?.id;
  const [memPage, setMemPage] = useState(0);
  useEffect(() => { setMemPage(0); }, [selId]);
  const div = divisions.find((d) => d.id === selId) || divisions[0];
  const people = useMemo(() => [...allMembers].sort((a, b) => a.name.localeCompare(b.name, "id")), [allMembers]);
  const nameOf = (email) => allMembers.find((m) => m.email === email)?.name || email;

  if (loading) return <LoadingState title="Memuat divisi…" columns={3} />;
  if (!div) return <p className="empty-box">{admin ? "Belum ada divisi." : "Akun ini belum ditunjuk sebagai SPV divisi mana pun. Hubungi Admin."} {error && <button type="button" className="btn btn-text" onClick={retry}>Coba lagi</button>}</p>;

  const divBoards = boards.filter((b) => b.divisionId === div.id);
  const inDivision = (m) => m.email === div.spvEmail || divBoards.some((b) => b.members.some((x) => x.email === m.email && x.access === "anggota"));
  const divPeople = people.filter(inDivision);
  const matchedMembers = divPeople.filter((m) => !q || `${m.name} ${m.email}`.toLowerCase().includes(q.toLowerCase()));
  // Banyak orang (16.8): 20 orang per halaman; kembali ke halaman 1 saat mencari atau pindah divisi.
  const memPages = Math.max(1, Math.ceil(matchedMembers.length / MEM_PAGE));
  const memNow = Math.min(memPage, memPages - 1);
  const shownMembers = matchedMembers.slice(memNow * MEM_PAGE, (memNow + 1) * MEM_PAGE);
  const subtitle = (d) => {
    const n = boards.filter((b) => b.divisionId === d.id).length;
    return [n ? `${n} tim` : "belum ada tim", d.spvEmail ? `SPV: ${nameOf(d.spvEmail)}` : "SPV belum ditentukan"].join(" · ");
  };
  const isMemberOf = (b, email) => b.members.some((x) => x.email === email && x.access === "anggota");
  const toggleTeam = (b, m) => run(() => setBoardMember(b, m.email, isMemberOf(b, m.email) ? null : "anggota"),
    isMemberOf(b, m.email) ? removedMessage(m.name, b.name, openWorkOf(b, cards, m.name)) : `${m.name} masuk ${b.name}.`);

  const openAdd = (boardId) => { setAddTo(boardId || null); setDialog("member"); };
  const colsText = (b) => (b.kind === "desain" ? ["Request", "On Progress", "Delay", "Finish"] : b.columns.map((c) => c.name));

  // 21.19 (16 Des 2026): divisi terpilih bergaris kiri hijau; kartu divisi (nama, SPV); tim sebagai tabel dengan urutan kolom
  // board-nya; keanggotaan berupa matriks centang per tim; penjelasan peran pindah ke Panduan penggunaan.
  return (
    <>
      {error && <LoadError title="Data gagal dimuat" message={error} onRetry={retry} />}
      <div className="pd-title-row hp-title">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page" style={{ margin: 0 }}>{admin ? "Divisi, tim, dan anggota" : `Divisi ${div.name}: tim dan anggota`}</h1>
          <p className="small muted" style={{ margin: 0 }}>Setiap tim punya satu board. Satu orang boleh menjadi anggota lebih dari satu tim.{admin ? "" : " Divisi lain tidak tampil."}</p>
        </div>
        {admin && !narrow && <button type="button" className="btn btn-secondary" onClick={() => setDialog("division")}><Plus size={16} aria-hidden="true" /> Divisi</button>}
      </div>
      {/* HP (22 Des 2026): divisi dipilih lewat dropdown (dulu deretan kotak yang harus digeser). */}

      <div className={admin || divisions.length > 1 ? "dv-layout" : ""}>
        {!narrow && (admin || divisions.length > 1) && (
          <nav className="card dv-divs" aria-label="Divisi">
            {divisions.map((d) => (
              <button key={d.id} type="button" className={`dv-div ${d.id === div.id ? "on" : ""}`} aria-current={d.id === div.id ? "true" : undefined} onClick={() => setParams({ divisi: d.id })}>
                <strong>{d.name}</strong><span>{subtitle(d)}</span>
              </button>
            ))}
          </nav>
        )}

        <div className="stack-lg" style={{ minWidth: 0 }}>
          <section className="card dv-card dv-divhead" aria-labelledby="dv-div-title">
            {renaming !== null ? (
              <form className="row dv-renameform" style={{ gap: 8 }} onSubmit={async (e) => { e.preventDefault(); if (await run(() => updateDivision(div, { name: renaming }), "Nama divisi diubah.")) setRenaming(null); }}>
                <label className="sr-only" htmlFor="dv-rename">Nama divisi</label>
                <input id="dv-rename" className="input" value={renaming} onChange={(e) => setRenaming(e.target.value)} autoFocus />
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Simpan</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRenaming(null)}>Batal</button>
              </form>
            ) : narrow && (admin || divisions.length > 1) ? (
              // HP (22 Des 2026): dropdown divisi sekaligus menjadi judul kartu ini, supaya nama divisi tidak ditulis dua kali.
              <div className="bm-bar hp-pick">
                <h2 id="dv-div-title" className="sr-only">{div.name}</h2>
                <Select className="select" aria-label="Pilih divisi" value={div.id} onChange={(e) => setParams({ divisi: e.target.value })}>
                  {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
                {admin && <button type="button" className="btn btn-secondary bm-dots" aria-label="Lainnya" aria-haspopup="dialog" onClick={() => setDialog("menu")}><MoreHorizontal size={18} aria-hidden="true" /></button>}
              </div>
            ) : (
              <span className="row" style={{ gap: 10, alignItems: "baseline" }}>
                <h2 id="dv-div-title" className="dv-div-name">{div.name}</h2>
                {admin && <button type="button" className="link-btn small" style={{ textDecoration: "underline" }} onClick={() => setRenaming(div.name)}>Ganti nama</button>}
              </span>
            )}
            {admin ? (
              <label className="row small dv-spv" style={{ gap: 10 }}>
                <span className="muted">SPV divisi</span>
                <Select className="select" value={div.spvEmail || ""} disabled={busy}
                  onChange={(e) => run(() => updateDivision(div, { spvEmail: e.target.value }), e.target.value ? `${nameOf(e.target.value)} menjadi SPV ${div.name}.` : `SPV ${div.name} dikosongkan.`)}>
                  <option value="">Belum ditentukan</option>
                  {people.filter((m) => m.active && m.role === "spv").map((m) => <option key={m.email} value={m.email}>{m.name}</option>)}
                </Select>
              </label>
            ) : <span className="small muted">SPV divisi: {nameOf(div.spvEmail)}</span>}
            {admin && !people.some((m) => m.active && m.role === "spv") && <p className="small muted" style={{ margin: 0, flexBasis: "100%" }}>Belum ada akun berperan SPV. Ubah peran akunnya di Anggota dulu.</p>}
          </section>

          <section className="card dv-card" aria-labelledby="dv-teams-title">
            <div className="row-between" style={{ gap: 10 }}>
              <h2 id="dv-teams-title" className="h-section" style={{ margin: 0 }}>{narrow ? "Tim" : `Tim di ${div.name}`}</h2>
              <button type="button" className="btn btn-secondary" data-tour="tim-baru" onClick={() => setDialog("team")}><Plus size={16} aria-hidden="true" /> Tim baru</button>
            </div>
            {divBoards.length ? (
              <div className="table-scroll">
                <table className="data-table dv-teams">
                  <colgroup><col style={{ width: "24%" }} /><col /><col style={{ width: "22%" }} /><col style={{ width: 120 }} /></colgroup>
                  <thead><tr><th scope="col">Tim</th><th scope="col">Kolom</th><th scope="col">Anggota</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
                  <tbody>
                    {divBoards.map((b) => {
                      const names = b.members.filter((m) => m.access === "anggota").map((m) => nameOf(m.email));
                      const tamu = b.members.filter((m) => m.access === "tamu").length;
                      const legacy = b.kind === "desain";
                      const spvOut = div.spvEmail && !isMemberOf(b, div.spvEmail);
                      return (
                        <tr key={b.id}>
                          <td>
                            <Link to={legacy ? "/tim" : `/tim/board/${b.slug}`} className="dv-team-name">{b.name.replace(/^Tim /, "")}</Link>
                            {legacy && <span className="bd-list-sub">form request publik</span>}
                          </td>
                          <td className="dv-cols">{colsText(b).map((c, i) => <React.Fragment key={i}>{i > 0 && <span className="muted" aria-hidden="true"> → </span>}{c}</React.Fragment>)}</td>
                          <td className="dv-team-mem">
                            {names.length ? names.join(", ") : <span className="dv-team-empty">Belum ada anggota</span>}
                            {(tamu > 0 || spvOut) && <span className="bd-list-sub">{[tamu ? `${tamu} tamu` : "", spvOut ? `SPV (${nameOf(div.spvEmail)}) bukan anggota` : ""].filter(Boolean).join(" · ")}</span>}
                          </td>
                          <td className="dv-team-act">
                            {!names.length && <button type="button" className="btn btn-primary btn-sm" onClick={() => openAdd(b.id)}><UserPlus size={15} aria-hidden="true" /> Tambah</button>}
                            <Link to={`/tim/atur-board/${b.slug}`} className="dv-link">{legacy ? "Atur anggota" : "Atur board"}</Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted small" style={{ margin: 0 }}>Divisi ini belum punya tim. Buat tim pertama dengan tombol Tim baru.</p>}
          </section>

          <section className="card dv-card" aria-labelledby="dv-mem-title" style={{ overflow: "hidden" }}>
            <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
              <h2 id="dv-mem-title" className="h-section" style={{ margin: 0 }}>{narrow ? "Anggota" : `Anggota ${div.name}`} <span className="muted" style={{ fontWeight: 500, fontSize: 14 }}>{divPeople.length}</span></h2>
              <span className="row dv-mem-tools" style={{ gap: 8 }}>
                <label className="pd-search" style={{ width: 240 }}>
                  <Search size={16} aria-hidden="true" /><span className="sr-only">Cari anggota</span>
                  <input type="search" placeholder="Cari nama atau email" value={q} onChange={(e) => { setQ(e.target.value); setMemPage(0); }} />
                </label>
                {divBoards.length > 0 && <button type="button" className="btn btn-secondary" onClick={() => openAdd(null)}><Plus size={16} aria-hidden="true" /> Anggota baru</button>}
              </span>
            </div>
            <div className="table-scroll">
              <table className="data-table dv-table dv-matrix">
                <thead>
                  <tr>
                    <th scope="col">Orang</th><th scope="col">Peran</th>
                    {divBoards.map((b) => <th key={b.id} scope="col" className="dv-mcol">{b.name.replace(/^Tim /, "")}</th>)}
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shownMembers.map((m) => {
                    const spvHere = m.email === div.spvEmail;
                    const canToggleActive = m.role === "anggota";
                    return (
                      <tr key={m.email} className={m.active ? "" : "inactive"}>
                        <td><span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><Avatar name={m.name} email={m.email} color={colorOf(m.name)} size={26} /><span className="stack" style={{ gap: 0, minWidth: 0 }}><strong>{m.name}</strong><span className="small muted" style={{ overflowWrap: "anywhere" }}>{m.email}</span></span></span></td>
                        <td data-label="Peran" className={spvHere ? "dv-role-spv" : ""}>
                          {spvHere ? "SPV" : roleLabel(m.role)}
                          {/* 6.1 B (16 Des 2026): SPV melihat semua tim, tetapi baru bisa menjadi PIC setelah dicentang sebagai anggota tim. */}
                          {spvHere && <span className="bd-list-sub">melihat semua tim; centang supaya bisa menjadi PIC</span>}
                        </td>
                        {divBoards.map((b) => (
                          <td key={b.id} className="dv-mcol" data-label={b.name.replace(/^Tim /, "")}>
                            <label className={`dv-mchk ${isMemberOf(b, m.email) ? "on" : ""}`}>
                              <input type="checkbox" className="checkbox" checked={isMemberOf(b, m.email)} disabled={busy} onChange={() => toggleTeam(b, m)}
                                aria-label={`${m.name} anggota ${b.name}`} />
                              <span className="dv-mchk-name" aria-hidden="true">{b.name.replace(/^Tim /, "")}</span>
                            </label>
                          </td>
                        ))}
                        <td data-label="Status">
                          <span className={`mbr-status ${m.active ? "on" : ""}`}>{m.active ? <><Check size={14} aria-hidden="true" /> Aktif</> : <><span className="sq" aria-hidden="true" /> Nonaktif</>}</span>
                          {canToggleActive && (
                            <button type="button" className="link-btn small dv-toggle" disabled={busy}
                              onClick={() => run(async () => { await setMemberActive(m.email, !m.active); refreshAuth(); }, m.active ? `${m.name} dinonaktifkan.` : `${m.name} diaktifkan lagi.`)}>
                              {m.active ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!shownMembers.length && <tr><td colSpan={divBoards.length + 3} className="muted small">Belum ada anggota di divisi ini.</td></tr>}
                </tbody>
              </table>
            </div>
            {memPages > 1 && <Pager label={`anggota ${div.name}`} unit="orang" pageSize={MEM_PAGE} page={memNow} pages={memPages} total={matchedMembers.length} onPage={setMemPage} />}
          </section>
        </div>
      </div>

      {dialog === "member" && <NewMemberDialog division={div} preset={divBoards.some((b) => b.id === addTo) ? addTo : null} teams={divBoards} run={run} busy={busy} onClose={() => setDialog(null)} />}
      {dialog === "menu" && (
        <Modal labelledBy="dv-menu-title" className="dlg" onClose={() => setDialog(null)}>
          <DialogHead id="dv-menu-title" title="Lainnya" onClose={() => setDialog(null)} />
          <div className="dlg-body bm-list">
            <button type="button" className="bm-item" onClick={() => { setDialog(null); setRenaming(div.name); }}><Pencil size={18} aria-hidden="true" /><span className="bm-item-name">Ganti nama divisi {div.name}</span></button>
            <button type="button" className="bm-item" onClick={() => setDialog("division")}><Plus size={18} aria-hidden="true" /><span className="bm-item-name">Tambah divisi</span></button>
          </div>
        </Modal>
      )}
      {dialog === "team" && <NewTeamDialog division={div} boards={boards.filter((b) => b.kind !== "desain")} run={run} busy={busy} onClose={() => setDialog(null)} onCreated={(slug) => navigate(`/tim/atur-board/${slug}`)} />}
      {dialog === "division" && <NewDivisionDialog run={run} busy={busy} onClose={() => setDialog(null)} onCreated={(id) => { setDialog(null); setParams({ divisi: id }); }} />}
    </>
  );
}
