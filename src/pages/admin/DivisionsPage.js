// /tim/divisi — Admin: divisi, SPV divisi, tim (board) di tiap divisi, dan siapa mengerjakan board mana (8 Des 2026).
// Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (Page 2, "Admin divisi dan anggota").
// Akun (Gmail, peran, aktif) tetap dikelola di /tim/anggota; di sini hanya hubungan orang ↔ divisi/board.

import React, { useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { Avatar, Modal, useAction } from "../../components/ui";
import { useBoards } from "../../data/useBoards";
import { boardAccess } from "../../data/boardModel";
import { addDivision, createBoard, updateDivision } from "../../data/boardStore";
import { roleLabel } from "../../lib/roles";

const teamName = (b) => b.name.replace(/^Tim /, "");

// Tim yang dikerjakan / dikunjungi satu orang, mis. "Prodev · tamu di Sales Online".
function teamsOf(member, boards, divisions) {
  if (member.role === "admin") return "Semua (admin)";
  if (member.role === "bod") return "Semua (lihat saja)";
  const parts = [];
  if (["designer", "spv_desain"].includes(member.role)) parts.push("Desain");
  divisions.filter((d) => d.spvEmail === member.email).forEach((d) => parts.push(`SPV ${d.name}`));
  boards.forEach((b) => {
    if (b.spvEmail === member.email) return;
    const acc = boardAccess(b, member);
    if (acc === "edit") parts.push(teamName(b));
    if (acc === "comment") parts.push(`tamu di ${teamName(b)}`);
  });
  return parts.join(" · ") || "Belum ada tim";
}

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
          <select id="nt-copy" className="select" value={f.copyFrom} onChange={set("copyFrom")}>
            <option value="">Bawaan: Antrean → Dikerjakan → Tertahan → Selesai</option>
            {boards.map((b) => <option key={b.id} value={b.id}>Salin kolom dan template dari {b.name}</option>)}
          </select>
          <span className="small muted">Kolom, template subtask, dan anggota bisa diubah setelahnya di Atur board.</span>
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

export default function DivisionsPage() {
  const { allMembers, colorOf, showToast } = useOutletContext();
  const { divisions, boards, cards, loading, error, retry } = useBoards();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [run, busy] = useAction(showToast);
  const [dialog, setDialog] = useState(null); // "team" | "division"
  const [q, setQ] = useState("");
  const [renaming, setRenaming] = useState(null);

  const selId = params.get("divisi") || divisions[0]?.id;
  const div = divisions.find((d) => d.id === selId) || divisions[0];
  const people = useMemo(() => allMembers.filter((m) => m.active).sort((a, b) => a.name.localeCompare(b.name, "id")), [allMembers]);
  const nameOf = (email) => allMembers.find((m) => m.email === email)?.name || email;

  if (loading) return <p className="muted">Memuat divisi…</p>;
  if (!div) return <p className="empty-box">Belum ada divisi. {error && <button type="button" className="btn btn-text" onClick={retry}>Coba lagi</button>}</p>;

  const divBoards = boards.filter((b) => b.divisionId === div.id);
  // Tim Desain masih memakai board lama (tabel tasks), tampil sebagai tim di Marketing.
  const designHere = div.id === "marketing";
  const shownMembers = people.filter((m) => !q || `${m.name} ${m.email}`.toLowerCase().includes(q.toLowerCase()));
  const subtitle = (d) => {
    const n = boards.filter((b) => b.divisionId === d.id).length + (d.id === "marketing" ? 1 : 0);
    return [n ? `${n} tim` : "belum ada tim", d.spvEmail ? `SPV ${nameOf(d.spvEmail)}` : "SPV belum ditentukan"].join(" · ");
  };

  return (
    <>
      {error && <div className="load-error" role="alert"><span><strong>Data gagal dimuat.</strong> {error}</span><button type="button" className="btn btn-outline btn-sm" onClick={retry}>Coba lagi</button></div>}
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page" style={{ margin: 0 }}>Divisi, tim &amp; anggota</h1>
          <p className="small muted" style={{ margin: 0 }}>Setiap tim punya satu board. SPV divisi bisa mengerjakan semua board di divisinya. Akun Gmail dan peran diatur di <Link to="/tim/anggota">Anggota</Link>.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => setDialog("division")}><Plus size={16} aria-hidden="true" /> Divisi</button>
      </div>

      <div className="ad-layout">
        <nav className="card ad-divs" aria-label="Divisi">
          {divisions.map((d) => (
            <button key={d.id} type="button" className={`ad-div ${d.id === div.id ? "on" : ""}`} aria-current={d.id === div.id ? "true" : undefined} onClick={() => setParams({ divisi: d.id })}>
              <strong>{d.name}</strong><span>{subtitle(d)}</span>
            </button>
          ))}
        </nav>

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
                  Divisi {div.name} <button type="button" className="btn btn-text btn-sm" onClick={() => setRenaming(div.name)}>Ubah nama</button>
                </h2>
              )}
              <label className="row small" style={{ gap: 8 }}>
                <strong>SPV divisi</strong>
                <select className="select" value={div.spvEmail || ""} disabled={busy}
                  onChange={(e) => run(() => updateDivision(div, { spvEmail: e.target.value }), e.target.value ? `${nameOf(e.target.value)} menjadi SPV ${div.name}.` : `SPV ${div.name} dikosongkan.`)}>
                  <option value="">Belum ditentukan</option>
                  {people.filter((m) => !["bod", "admin"].includes(m.role)).map((m) => <option key={m.email} value={m.email}>{m.name} ({roleLabel(m.role)})</option>)}
                </select>
              </label>
            </div>

            {designHere && (
              <div className="ad-team">
                <span className="stack" style={{ gap: 2 }}>
                  <strong>Tim Desain</strong>
                  <span className="small muted">Board lama (Request → On Progress → Delay → Finish), form request publik. Anggota: peran Desainer dan SPV Tim Desain.</span>
                </span>
                <Link to="/tim" className="btn btn-secondary btn-sm">Buka board</Link>
              </div>
            )}
            {divBoards.map((b) => {
              const open = cards.filter((c) => c.boardId === b.id && !c.closed).length;
              const anggota = b.members.filter((m) => m.access === "anggota").length + people.filter((m) => b.roleDefault && m.role === b.roleDefault).length;
              const tamu = b.members.filter((m) => m.access === "tamu").length;
              return (
                <div key={b.id} className="ad-team">
                  <span className="stack" style={{ gap: 2 }}>
                    <strong>{b.name}</strong>
                    <span className="small muted">{b.columns.length} kolom · {open} {b.cardLabel.toLowerCase()} aktif · {anggota} anggota{tamu ? ` · ${tamu} tamu` : ""}</span>
                  </span>
                  <span className="row" style={{ gap: 8 }}>
                    <Link to={`/tim/board/${b.slug}`} className="btn btn-secondary btn-sm">Buka board</Link>
                    <Link to={`/tim/atur-board/${b.slug}`} className="btn btn-outline btn-sm">Atur board</Link>
                  </span>
                </div>
              );
            })}
            {!designHere && !divBoards.length && <p className="muted small" style={{ margin: 0 }}>Divisi ini belum punya tim.</p>}
            <button type="button" className="btn btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => setDialog("team")}><Plus size={16} aria-hidden="true" /> Tim baru di divisi ini</button>
          </section>

          <section className="card" aria-labelledby="ad-mem-title" style={{ overflow: "hidden" }}>
            <div className="row-between" style={{ padding: "14px 16px 10px", flexWrap: "wrap", gap: 8 }}>
              <h2 id="ad-mem-title" className="h-section" style={{ margin: 0 }}>Anggota ({people.length})</h2>
              <label className="pd-search" style={{ width: 260 }}>
                <Search size={16} aria-hidden="true" /><span className="sr-only">Cari anggota</span>
                <input type="search" placeholder="Cari nama atau email" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
            </div>
            <div className="table-scroll">
              <table className="data-table ad-table">
                <colgroup><col style={{ width: "30%" }} /><col style={{ width: "18%" }} /><col style={{ width: "52%" }} /></colgroup>
                <thead><tr><th scope="col">Nama</th><th scope="col">Peran</th><th scope="col">Tim</th></tr></thead>
                <tbody>
                  {shownMembers.map((m) => (
                    <tr key={m.email}>
                      <td><span className="row" style={{ gap: 8, flexWrap: "nowrap" }}><Avatar name={m.name} color={colorOf(m.name)} size={26} /><span className="stack" style={{ gap: 0, minWidth: 0 }}><strong>{m.name}</strong><span className="small muted" style={{ overflowWrap: "anywhere" }}>{m.email}</span></span></span></td>
                      <td>{roleLabel(m.role)}</td>
                      <td className="small">{teamsOf(m, boards, divisions)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted" style={{ padding: "10px 16px", margin: 0 }}>Menambah orang ke tim (anggota atau tamu): buka <strong>Atur board</strong> tim itu. Orang baru: tambahkan Gmail-nya di <Link to="/tim/anggota">Anggota</Link> dengan peran Anggota tim.</p>
          </section>

          <section className="card card-pad-lg" aria-labelledby="ad-roles">
            <h2 id="ad-roles" className="h-section">Peran</h2>
            <dl className="ad-roles">
              {[
                ["Anggota tim", "Mengerjakan board tim yang ditambahkan Admin. Bisa menjadi tamu di board lain: melihat dan berkomentar."],
                ["SPV divisi", "Mengerjakan semua board di divisinya (ditunjuk di halaman ini)."],
                ["Desainer, SPV Tim Desain, Tim Prodev", "Peran lama: otomatis anggota board timnya."],
                ["BOD", "Dashboard, semua board dan analitik, hanya melihat."],
                ["Admin", "Semua, termasuk divisi, tim, anggota, dan pengaturan board."],
              ].map(([r, d]) => <React.Fragment key={r}><dt>{r}</dt><dd>{d}</dd></React.Fragment>)}
            </dl>
          </section>
        </div>
      </div>

      {dialog === "team" && <NewTeamDialog division={div} boards={boards} run={run} busy={busy} onClose={() => setDialog(null)} onCreated={(slug) => navigate(`/tim/atur-board/${slug}`)} />}
      {dialog === "division" && <NewDivisionDialog run={run} busy={busy} onClose={() => setDialog(null)} onCreated={(id) => { setDialog(null); setParams({ divisi: id }); }} />}
    </>
  );
}
