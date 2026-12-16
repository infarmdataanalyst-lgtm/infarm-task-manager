// /tim/divisi — Divisi, tim, dan anggota (8 Des 2026, peran v9).
// Admin: semua divisi (tambah/ganti nama divisi, tunjuk SPV). SPV: hanya divisinya (seperti admin, terbatas di divisinya).
// Anggota diatur masuk ke tim mana lewat centang tim; Anggota baru (Gmail) bisa ditambah SPV langsung ke timnya.
// Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (Page 2 nomor 13 dan 25).

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { Plus, Search, UserPlus } from "lucide-react";
import { Avatar, Modal, Pager, useAction, LoadError, LoadingState } from "../../components/ui";
import { useBoards } from "../../data/useBoards";
import { openWorkOf, removedMessage } from "../../data/boardModel";
import { addDivision, addTeamMember, createBoard, setBoardMember, setMemberActive, updateDivision } from "../../data/boardStore";
import { refreshAuth } from "../../data/auth";
import { MEMBER_COLORS } from "../../data/members";
import { isAdmin, roleLabel } from "../../lib/roles";
import { Select } from "../../components/Controls";
const MEM_PAGE = 20;


function NewTeamDialog({ division, boards, run, busy, onClose, onCreated }) {
  const [f, setF] = useState({ name: "", cardLabel: "Kartu", firstLabel: "", copyFrom: "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const slug = await run(() => createBoard({ divisionId: division.id, ...f, firstLabel: f.firstLabel || `${f.cardLabel || "Kartu"} baru` }), `Tim ${f.name.trim()} dibuat.`);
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
          <div className="field">
            <label className="label" htmlFor="nt-first">Tombol tambah kartu</label>
            <input id="nt-first" className="input" value={f.firstLabel} onChange={set("firstLabel")} placeholder={`${f.cardLabel || "Kartu"} baru`} />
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

// Anggota baru langsung ke tim di divisi ini (peran Anggota). Email Anggota yang sudah terdaftar cukup ditambahkan ke timnya.
function NewMemberForm({ teams, run, busy, preset }) {
  const [f, setF] = useState({ email: "", name: "", color: MEMBER_COLORS[0], boards: preset ? [preset] : teams[0] ? [teams[0].id] : [] });
  const toggle = (id) => setF({ ...f, boards: f.boards.includes(id) ? f.boards.filter((x) => x !== id) : [...f.boards, id] });
  const submit = async (e) => {
    e.preventDefault();
    const ok = await run(async () => {
      await addTeamMember(f, f.boards);
      refreshAuth();
    }, `${f.name.trim() || f.email.trim()} ditambahkan ke tim.`);
    if (ok) setF({ ...f, email: "", name: "" });
  };
  return (
    <form className="card card-pad-lg stack" onSubmit={submit} aria-labelledby="ad-new">
      <h2 id="ad-new" className="h-section" style={{ margin: 0 }}>Anggota baru</h2>
      <div className="pf-grid">
        <div className="field">
          <label className="label" htmlFor="ad-new-email">Gmail</label>
          <input id="ad-new-email" className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="nama@gmail.com" />
        </div>
        <div className="field">
          <label className="label" htmlFor="ad-new-name">Nama</label>
          <input id="ad-new-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Nama panggilan (dipakai sebagai PIC)" />
        </div>
      </div>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label">Tim</legend>
        <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {teams.map((t) => (
            <label key={t.id} className={`ad-team-check ${f.boards.includes(t.id) ? "on" : ""}`}>
              <input type="checkbox" checked={f.boards.includes(t.id)} onChange={() => toggle(t.id)} /> {t.name.replace(/^Tim /, "")}
            </label>
          ))}
        </span>
      </fieldset>
      <p className="small muted" style={{ margin: 0 }}>Peran: Anggota. Akun SPV, Direksi, dan Admin dibuat oleh Admin di halaman Anggota. Email Anggota yang sudah terdaftar cukup ditambahkan ke tim yang dicentang.</p>
      <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-end" }} disabled={busy || !f.boards.length}><UserPlus size={16} aria-hidden="true" /> Tambah anggota</button>
    </form>
  );
}

export default function DivisionsPage() {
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
  if (!div) return <p className="empty-box">{admin ? "Belum ada divisi." : "Kamu belum ditunjuk sebagai SPV divisi mana pun. Hubungi Admin."} {error && <button type="button" className="btn btn-text" onClick={retry}>Coba lagi</button>}</p>;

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
    return [n ? `${n} tim` : "belum ada tim", d.spvEmail ? `SPV ${nameOf(d.spvEmail)}` : "SPV belum ditentukan"].join(" · ");
  };
  const isMemberOf = (b, email) => b.members.some((x) => x.email === email && x.access === "anggota");
  const toggleTeam = (b, m) => run(() => setBoardMember(b, m.email, isMemberOf(b, m.email) ? null : "anggota"),
    isMemberOf(b, m.email) ? removedMessage(m.name, b.name, openWorkOf(b, cards, m.name)) : `${m.name} masuk ${b.name}.`);

  return (
    <>
      {error && <LoadError title="Data gagal dimuat" message={error} onRetry={retry} />}
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page" style={{ margin: 0 }}>{admin ? "Divisi, tim & anggota" : `Divisi ${div.name}: tim & anggota`}</h1>
          <p className="small muted" style={{ margin: 0 }}>
            Setiap tim punya satu board. Centang tim untuk mengatur anggota masuk ke tim mana; satu orang boleh di lebih dari satu tim.
            {admin ? <> Akun SPV, Direksi, dan Admin diatur di <Link to="/tim/anggota">Anggota</Link>.</> : " Divisi lain tidak tampil."}
          </p>
        </div>
        <span className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn-secondary" data-tour="tim-baru" onClick={() => setDialog("team")}><Plus size={16} aria-hidden="true" /> Tim baru</button>
          {admin && <button type="button" className="btn btn-secondary" onClick={() => setDialog("division")}><Plus size={16} aria-hidden="true" /> Divisi</button>}
        </span>
      </div>

      <div className={admin || divisions.length > 1 ? "ad-layout" : ""}>
        {(admin || divisions.length > 1) && (
          <nav className="card ad-divs" aria-label="Divisi">
            {divisions.map((d) => (
              <button key={d.id} type="button" className={`ad-div ${d.id === div.id ? "on" : ""}`} aria-current={d.id === div.id ? "true" : undefined} onClick={() => setParams({ divisi: d.id })}>
                <strong>{d.name}</strong><span>{subtitle(d)}</span>
              </button>
            ))}
          </nav>
        )}

        <div className="stack-lg" style={{ minWidth: 0 }}>
          <section className="card card-pad-lg stack" aria-labelledby="ad-div-title">
            <div className="row-between" style={{ flexWrap: "wrap", gap: 10 }}>
              {renaming !== null ? (
                <form className="row" style={{ gap: 8 }} onSubmit={async (e) => { e.preventDefault(); if (await run(() => updateDivision(div, { name: renaming }), "Nama divisi diubah.")) setRenaming(null); }}>
                  <label className="sr-only" htmlFor="ad-rename">Nama divisi</label>
                  <input id="ad-rename" className="input" value={renaming} onChange={(e) => setRenaming(e.target.value)} autoFocus />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Simpan</button>
                  <button type="button" className="btn btn-neutral btn-sm" onClick={() => setRenaming(null)}>Batal</button>
                </form>
              ) : (
                <h2 id="ad-div-title" className="h-section" style={{ margin: 0 }}>
                  Tim di {div.name} {admin && <button type="button" className="btn btn-text btn-sm" onClick={() => setRenaming(div.name)}>Ubah nama divisi</button>}
                </h2>
              )}
              {admin ? (
                <label className="row small" style={{ gap: 8 }}>
                  <strong>SPV divisi</strong>
                  <Select className="select" value={div.spvEmail || ""} disabled={busy}
                    onChange={(e) => run(() => updateDivision(div, { spvEmail: e.target.value }), e.target.value ? `${nameOf(e.target.value)} menjadi SPV ${div.name}.` : `SPV ${div.name} dikosongkan.`)}>
                    <option value="">Belum ditentukan</option>
                    {people.filter((m) => m.active && m.role === "spv").map((m) => <option key={m.email} value={m.email}>{m.name}</option>)}
                  </Select>
                </label>
              ) : <span className="small muted">SPV: {nameOf(div.spvEmail)}</span>}
            </div>
            {admin && !people.some((m) => m.active && m.role === "spv") && <p className="small muted" style={{ margin: 0 }}>Belum ada akun berperan SPV. Ubah peran akunnya di Anggota dulu.</p>}

            {divBoards.map((b) => {
              const open = cards.filter((c) => c.boardId === b.id && !c.closed).length;
              const n = b.members.filter((m) => m.access === "anggota").length;
              // 6.3 + 6.1 B (16 Des 2026): baris tim menyebut SPV; SPV tidak otomatis jadi anggota, jadi ditandai bila belum ditambahkan.
              const spvLine = div.spvEmail ? `SPV ${nameOf(div.spvEmail)}${isMemberOf(b, div.spvEmail) ? "" : " (bukan anggota)"}` : "SPV belum ditentukan";
              const tamu = b.members.filter((m) => m.access === "tamu").length;
              const legacy = b.kind === "desain";
              return (
                <div key={b.id} className="ad-team">
                  <span className="stack" style={{ gap: 2 }}>
                    <strong>{b.name}</strong>
                    <span className={`small ${n ? "muted" : "ad-team-empty"}`}>{n ? `${n} anggota` : "Belum ada anggota"}{tamu ? ` · ${tamu} tamu` : ""} · {spvLine}</span>
                    <span className="small muted">{legacy ? "Board Request → On Progress → Delay → Finish, form request publik" : `${b.columns.length} kolom · ${open} ${b.cardLabel.toLowerCase()} aktif`}</span>
                  </span>
                  <span className="row" style={{ gap: 8 }}>
                    {!n && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => {
                        setAddTo(b.id);
                        setTimeout(() => { document.getElementById("ad-new")?.scrollIntoView({ behavior: "smooth", block: "start" }); document.getElementById("ad-new-email")?.focus({ preventScroll: true }); }, 50);
                      }}><UserPlus size={16} aria-hidden="true" /> Tambah anggota</button>
                    )}
                    <Link to={legacy ? "/tim" : `/tim/board/${b.slug}`} className="btn btn-secondary btn-sm">Buka board</Link>
                    <Link to={`/tim/atur-board/${b.slug}`} className="btn btn-outline btn-sm">{legacy ? "Atur anggota" : "Atur board"}</Link>
                  </span>
                </div>
              );
            })}
            {!divBoards.length && <p className="muted small" style={{ margin: 0 }}>Divisi ini belum punya tim.</p>}
          </section>

          <section className="card" aria-labelledby="ad-mem-title" style={{ overflow: "hidden" }}>
            <div className="row-between" style={{ padding: "14px 16px 10px", flexWrap: "wrap", gap: 8 }}>
              <h2 id="ad-mem-title" className="h-section" style={{ margin: 0 }}>Anggota {div.name} ({divPeople.length})</h2>
              <label className="pd-search" style={{ width: 260 }}>
                <Search size={16} aria-hidden="true" /><span className="sr-only">Cari anggota</span>
                <input type="search" placeholder="Cari nama atau email" value={q} onChange={(e) => { setQ(e.target.value); setMemPage(0); }} />
              </label>
            </div>
            <div className="table-scroll">
              <table className="data-table ad-table">
                <colgroup><col style={{ width: "30%" }} /><col style={{ width: "12%" }} /><col style={{ width: "44%" }} /><col style={{ width: "14%" }} /></colgroup>
                <thead><tr><th scope="col">Nama</th><th scope="col">Peran</th><th scope="col">Tim</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {shownMembers.map((m) => {
                    const spvHere = m.email === div.spvEmail;
                    const canToggleActive = m.role === "anggota";
                    return (
                      <tr key={m.email} className={m.active ? "" : "inactive"}>
                        <td><span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><Avatar name={m.name} email={m.email} color={colorOf(m.name)} size={26} /><span className="stack" style={{ gap: 0, minWidth: 0 }}><strong>{m.name}</strong><span className="small muted" style={{ overflowWrap: "anywhere" }}>{m.email}</span></span></span></td>
                        <td>{spvHere ? "SPV" : roleLabel(m.role)}</td>
                        <td>
                          {/* 6.1 B (16 Des 2026): SPV melihat semua tim otomatis, tetapi baru bisa jadi PIC setelah dicentang sebagai anggota tim. */}
                          {spvHere && <span className="small muted" style={{ display: "block", marginBottom: 4 }}>Melihat semua tim {div.name}. Centang tim supaya bisa dipilih jadi PIC.</span>}
                          {(
                            <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                              {divBoards.map((b) => (
                                <label key={b.id} className={`ad-team-check ${isMemberOf(b, m.email) ? "on" : ""}`}>
                                  <input type="checkbox" checked={isMemberOf(b, m.email)} disabled={busy} onChange={() => toggleTeam(b, m)} /> {b.name.replace(/^Tim /, "")}
                                </label>
                              ))}
                            </span>
                          )}
                        </td>
                        <td>
                          {canToggleActive ? (
                            <button type="button" className="btn btn-text btn-sm" disabled={busy}
                              onClick={() => run(async () => { await setMemberActive(m.email, !m.active); refreshAuth(); }, m.active ? `${m.name} dinonaktifkan.` : `${m.name} diaktifkan lagi.`)}>
                              {m.active ? "Aktif · nonaktifkan" : "Nonaktif · aktifkan"}
                            </button>
                          ) : <span className="small muted">{m.active ? "Aktif" : "Nonaktif"}</span>}
                        </td>
                      </tr>
                    );
                  })}
                  {!shownMembers.length && <tr><td colSpan={4} className="muted small">Belum ada anggota di divisi ini.</td></tr>}
                </tbody>
              </table>
            </div>
            {memPages > 1 && <div style={{ padding: "8px 16px 12px" }}><Pager label={`anggota ${div.name}`} unit="orang" pageSize={MEM_PAGE} page={memNow} pages={memPages} total={matchedMembers.length} onPage={setMemPage} /></div>}
          </section>

          {divBoards.length > 0 && <NewMemberForm key={`${div.id}-${addTo || ""}`} preset={divBoards.some((b) => b.id === addTo) ? addTo : null} teams={divBoards} run={run} busy={busy} />}

          <section className="card card-pad-lg" aria-labelledby="ad-roles">
            <h2 id="ad-roles" className="h-section">Peran</h2>
            <dl className="ad-roles">
              {[
                ["Anggota", "Melihat dan mengerjakan tim tempat dia dicentang, dengan saringan Tugas saya. Bisa menjadi tamu di board lain (melihat dan berkomentar)."],
                ["SPV", "Satu per divisi. Bisa semua yang bisa dilakukan Admin, tetapi hanya di divisinya: tim, board, anggota, dan audit."],
                ["Direksi", "Melihat semua divisi dan tim, tanpa bisa mengubah."],
                ["Admin", "Semua, termasuk divisi baru, akun SPV/Direksi/Admin, dan pengaturan sistem."],
              ].map(([r, d]) => <React.Fragment key={r}><dt>{r}</dt><dd>{d}</dd></React.Fragment>)}
            </dl>
          </section>
        </div>
      </div>

      {dialog === "team" && <NewTeamDialog division={div} boards={boards.filter((b) => b.kind !== "desain")} run={run} busy={busy} onClose={() => setDialog(null)} onCreated={(slug) => navigate(`/tim/atur-board/${slug}`)} />}
      {dialog === "division" && <NewDivisionDialog run={run} busy={busy} onClose={() => setDialog(null)} onCreated={(id) => { setDialog(null); setParams({ divisi: id }); }} />}
    </>
  );
}
