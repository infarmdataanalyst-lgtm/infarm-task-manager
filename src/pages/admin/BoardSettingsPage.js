// /tim/atur-board/:slug — Admin: pengaturan satu board tim (8 Des 2026). Sama untuk semua board umum.
// Info board, kolom (urutan, kelompok status, alasan wajib), kategori kartu (+ subtask per tahap, 11 Des 2026), fitur, anggota dan tamu.
// Acuan: mockup https://claude.ai/artifact/6T3tgujeQNAvHDXkbDjte3 (Page 2, "Admin atur board").

import React, { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Avatar, Modal, useAction, LoadError, LoadingState } from "../../components/ui";
import { useNarrow } from "../../components/Schedule";
import { useBoards } from "../../data/useBoards";
import { GROUPS, openWorkOf, removedMessage } from "../../data/boardModel";
import { deleteBoard, saveColumns, setBoardMember, updateBoard } from "../../data/boardStore";
import CategoriesEditor from "../board/CategoriesEditor";
import { isAdmin, roleLabel } from "../../lib/roles";
import { Select } from "../../components/Controls";

const GROUP_KEYS = ["belum", "berjalan", "tertahan", "selesai"];
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function InfoSection({ board, divisions, run, busy }) {
  const initial = useMemo(() => ({ name: board.name, description: board.description, divisionId: board.divisionId, cardLabel: board.cardLabel }), [board]);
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
      <div className="row-between" style={{ gap: 10 }}>
        <h2 id="ab-cols" className="h-section" style={{ margin: 0 }}>Kolom <span className="small muted" style={{ fontWeight: 500, fontFamily: "var(--font-sans)" }}>urutan dari kiri ke kanan; kolom pertama menerima kartu baru</span></h2>
        <button type="button" className="btn btn-secondary" onClick={() => setCols([...cols, { id: "", name: "", group: "berjalan", reasonRequired: false }])}><Plus size={16} aria-hidden="true" /> Kolom</button>
      </div>
      <div className="ab-cols" role="list">
        <div className="ab-col ab-col-head" aria-hidden="true"><span>Urutan</span><span>Nama kolom</span><span>Kelompok status</span><span>Alasan wajib</span><span>Isi</span><span /></div>
        {cols.map((c, i) => {
          const n = c.id ? countIn(c.id) : 0;
          return (
            <div key={c.id || `baru-${i}`} className="ab-col" role="listitem">
              <span className="row" style={{ gap: 2, flexWrap: "nowrap" }}>
                <button type="button" className="icon-btn icon-btn-plain" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Naikkan ${c.name || "kolom"}`}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" className="icon-btn icon-btn-plain" disabled={i === cols.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Turunkan ${c.name || "kolom"}`}><ArrowDown size={16} aria-hidden="true" /></button>
              </span>
              <input className="input" value={c.name} onChange={(e) => patch(i, { name: e.target.value })} aria-label={`Nama kolom ${i + 1}`} placeholder="Nama kolom" />
              <Select className="select" value={c.group} onChange={(e) => patch(i, { group: e.target.value, reasonRequired: e.target.value === "tertahan" ? true : c.reasonRequired })} aria-label={`Kelompok status ${c.name}`}>
                {GROUP_KEYS.map((g) => <option key={g} value={g}>{GROUPS[g].label}</option>)}
              </Select>
              <label className="row small ab-reason" style={{ gap: 6, flexWrap: "nowrap" }}>
                <input type="checkbox" className="checkbox" checked={c.reasonRequired} onChange={(e) => patch(i, { reasonRequired: e.target.checked })} aria-label={`Alasan wajib di ${c.name || "kolom ini"}`} /><span className="ab-m-only">Alasan wajib</span>
              </label>
              <span className="small muted">{c.id ? `${n} kartu` : <span style={{ color: "var(--brand-primary)" }}>baru</span>}</span>
              <button type="button" className="icon-btn icon-btn-plain" disabled={n > 0 || cols.length <= 2} title={n > 0 ? "Masih berisi kartu" : undefined}
                onClick={() => setCols(cols.filter((_, j) => j !== i))} aria-label={`Hapus kolom ${c.name}`}><Trash2 size={16} aria-hidden="true" /></button>
            </div>
          );
        })}
      </div>
      {dirty && (
        <div className="row" style={{ gap: 8, justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-secondary" onClick={() => setCols(initial)}>Batal</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => saveColumns(board, cols), "Kolom disimpan.")}>Simpan kolom</button>
        </div>
      )}
      <p className="small muted" style={{ margin: 0 }}>Kolom berisi kartu tidak bisa dihapus. Kelompok status menentukan angka di Dashboard dan Semua tim; alasan wajib berarti kartu yang masuk ke kolom ini harus diberi alasan.</p>
    </section>
  );
}

function MembersSection({ board, cards = [], people, colorOf, nameOf, run, busy }) {
  const [email, setEmail] = useState("");
  const [access, setAccess] = useState("anggota");
  const [allShown, setAllShown] = useState(false);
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
        {/* 6.1 B (16 Des 2026): SPV mengatur board otomatis, tetapi baru jadi pilihan PIC setelah ditambahkan sebagai anggota. */}
        {board.spvEmail && !board.members.some((m) => m.email === board.spvEmail) && (
          <li>
            <Avatar name={nameOf(board.spvEmail)} email={board.spvEmail} color={colorOf(nameOf(board.spvEmail))} size={24} /><strong>{nameOf(board.spvEmail)}</strong>
            <span className="muted small grow">SPV divisi, bukan anggota. Belum bisa dipilih menjadi PIC.</span>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => run(() => setBoardMember(board, board.spvEmail, "anggota"), `${nameOf(board.spvEmail)} ditambahkan sebagai anggota.`)}>Jadikan anggota</button>
          </li>
        )}
        {auto.map((m) => (
          <li key={m.email}><Avatar name={m.name} email={m.email} color={colorOf(m.name)} size={24} /><strong>{m.name}</strong><span className="muted small grow">anggota (peran {roleLabel(m.role)})</span></li>
        ))}
        {(allShown ? listed : listed.slice(0, 10)).map((m) => (
          <li key={m.email}>
            <Avatar name={nameOf(m.email)} email={m.email} color={colorOf(nameOf(m.email))} size={24} /><strong>{nameOf(m.email)}</strong>
            <Select className="select select-sm grow" value={m.access} disabled={busy} aria-label={`Akses ${nameOf(m.email)}`} onChange={(e) => run(() => setBoardMember(board, m.email, e.target.value), "Akses diubah.")}>
              <option value="anggota">anggota</option>
              <option value="tamu">tamu: lihat dan komentar</option>
            </Select>
            <button type="button" className="icon-btn icon-btn-plain" disabled={busy} onClick={() => run(() => setBoardMember(board, m.email, null), m.access === "anggota" ? removedMessage(nameOf(m.email), board.name, openWorkOf(board, cards, nameOf(m.email))) : `${nameOf(m.email)} dikeluarkan dari board.`)} aria-label={`Keluarkan ${nameOf(m.email)}`}><X size={16} aria-hidden="true" /></button>
          </li>
        ))}
        {!board.spvEmail && !auto.length && !listed.length && <li className="muted small">Belum ada anggota.</li>}
      </ul>
      {/* Banyak orang (16.8): 10 pertama lalu "Tampilkan N lainnya"; daftar Tambah punya kotak cari (Select, > 10 pilihan). */}
      {listed.length > 10 && <button type="button" className="btn btn-text btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setAllShown(!allShown)}>{allShown ? "Tampilkan 10 saja" : `Tampilkan ${listed.length - 10} lainnya`}</button>}
      <form className="ab-add" onSubmit={async (e) => { e.preventDefault(); if (await run(() => setBoardMember(board, email, access), `${nameOf(email)} ditambahkan sebagai ${access}.`)) setEmail(""); }}>
        <div className="ab-add-who">
          <label className="sr-only" htmlFor="ab-add-who">Orang</label>
          <Select id="ab-add-who" className="select" value={email} onChange={(e) => setEmail(e.target.value)} required>
            <option value="">Pilih orang…</option>
            {candidates.map((m) => <option key={m.email} value={m.email}>{`${m.name} (${roleLabel(m.role)}) · ${m.email}`}</option>)}
          </Select>
        </div>
        <div className="ab-add-row">
          <label className="sr-only" htmlFor="ab-add-acc">Akses</label>
          <Select id="ab-add-acc" className="select" value={access} onChange={(e) => setAccess(e.target.value)}>
            <option value="anggota">Anggota</option>
            <option value="tamu">Tamu</option>
          </Select>
          <button type="submit" className="btn btn-secondary" disabled={busy || !email}><Plus size={16} aria-hidden="true" /> Tambah</button>
        </div>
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
  const isOn = (key) => !!f[key];
  return (
    <section className="card card-pad-lg stack" aria-labelledby="ab-feat">
      <h2 id="ab-feat" className="h-section" style={{ margin: 0 }}>Fitur board</h2>
      <div className="ab-feature">
        <span className="ab-switch on" aria-hidden="true" />
        <span className="stack" style={{ gap: 2 }}><strong className="small">Subtask dengan PIC dan deadline</strong><span className="small muted">Selalu aktif. Masuk ke Tugas saya masing-masing orang.</span></span>
      </div>
      {items.map(([key, title, desc]) => (
        <label key={key} className="ab-feature" style={{ cursor: "pointer" }}>
          <input type="checkbox" className="sr-only" role="switch" checked={isOn(key)} disabled={busy} onChange={(e) => toggle(key, e.target.checked)} />
          <span className={`ab-switch ${isOn(key) ? "on" : ""}`} aria-hidden="true" />
          <span className="stack" style={{ gap: 2 }}><strong className="small">{title}</strong><span className="small muted">{desc}</span></span>
        </label>
      ))}
      <p className="small muted" style={{ margin: 0 }}>Fitur khusus board Desain baru bisa diatur di sini setelah board Desain pindah ke sistem ini.</p>
    </section>
  );
}

export default function BoardSettingsPage() {
  const narrow = useNarrow();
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
  const [params, setParams] = useSearchParams();
  const people = useMemo(() => allMembers.filter((m) => m.active), [allMembers]);
  const nameOf = (email) => allMembers.find((m) => m.email === email)?.name || email;

  if (loading) return <LoadingState title="Memuat board…" columns={3} />;
  if (!slug && boards[0]) return <Navigate to={`/tim/atur-board/${boards[0].slug}`} replace />;
  const board = boards.find((b) => b.slug === slug);
  if (!board) return <p className="empty-box">Board tidak ditemukan{admin ? "" : " di divisi Anda"}. <Link to="/tim/divisi">Kembali ke Divisi &amp; tim</Link> {error && <button type="button" className="btn btn-text" onClick={retry}>Coba lagi</button>}</p>;
  const division = divisions.find((d) => d.id === board.divisionId);
  const cardCount = cards.filter((c) => c.boardId === board.id).length;
  const legacy = board.kind === "desain";
  const tabs = legacy ? [["anggota", "Anggota"]] : [["info", "Info"], ["kolom", "Kolom"], ["kategori", "Kategori kartu"], ["anggota", "Anggota"], ["fitur", "Fitur"], ["hapus", "Hapus board"]];
  const tab = tabs.some(([k]) => k === params.get("bagian")) ? params.get("bagian") : legacy ? "anggota" : "kolom";
  const setTab = (k) => setParams((p) => { const n = new URLSearchParams(p); n.set("bagian", k); return n; }, { replace: true });
  const mem = board.members.filter((m) => m.access === "anggota").map((m) => nameOf(m.email));
  const guests = board.members.filter((m) => m.access === "tamu").length;
  const summary = [
    ["info", "Info", `${board.name.replace(/^Tim /, "")} · ${division?.name || ""} · sebutan ${board.cardLabel.toLowerCase()}`],
    ["kolom", "Kolom", board.columns.map((c) => c.name).join(" → ")],
    ["kategori", "Kategori kartu", board.templates.length ? `${board.templates.length} kategori${board.features?.kategori_wajib ? " · wajib diisi" : ""}` : "belum ada kategori"],
    ["anggota", "Anggota", `${mem.length ? mem.join(", ") : "belum ada anggota"} · ${guests} tamu`],
    ["fitur", "Fitur", `subtask · minta bantuan ${board.features?.bantuan ? "aktif" : "nonaktif"}`],
    ["hapus", "Hapus board", cardCount ? "tidak bisa: board berisi kartu" : "bisa, board masih kosong"],
  ];

  return (
    <>
      {error && <LoadError title="Data gagal dimuat" message={error} onRetry={retry} />}
      <div className="pd-title-row hp-title keep-sub">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page" style={{ margin: 0 }}>Atur board</h1>
          <p className="small muted" style={{ margin: 0 }}>{division?.name} › {board.name.replace(/^Tim /, "")} · perubahan langsung berlaku untuk semua orang di board ini.</p>
        </div>
        <span className="row ab-pick-row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <label className="sr-only" htmlFor="ab-pick">Pilih board</label>
          <Select id="ab-pick" className="select" value={board.slug} onChange={(e) => navigate(`/tim/atur-board/${e.target.value}${params.get("bagian") ? `?bagian=${params.get("bagian")}` : ""}`)}>
            {divisions.map((d) => {
              const list = boards.filter((b) => b.divisionId === d.id);
              return list.length ? <optgroup key={d.id} label={d.name}>{list.map((b) => <option key={b.id} value={b.slug}>{b.name}</option>)}</optgroup> : null;
            })}
          </Select>
          <Link to={board.kind === "desain" ? "/tim" : `/tim/board/${board.slug}`} className="btn btn-secondary">Buka board</Link>
        </span>
      </div>

      {/* 21.20 (16 Des 2026): satu bagian per tab (dulu semua bertumpuk di dua kolom dan meluap 22px di layar 1440px);
          panel kanan merangkum tab lain supaya pengaturan board tetap terlihat dalam satu layar. */}
      {/* HP (22 Des 2026): bagian dipilih lewat dropdown supaya enam tab tidak perlu digeser; board Desain hanya punya satu bagian. */}
      {narrow ? (tabs.length > 1 && (
        <Select className="select hp-section" aria-label="Bagian pengaturan board" value={tab} onChange={(e) => setTab(e.target.value)}>
          {tabs.map(([k, l]) => <option key={k} value={k}>{`Bagian: ${l}`}</option>)}
        </Select>
      )) : (
      <nav className="ul-tabs" role="tablist" aria-label="Bagian pengaturan board">
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}
      </nav>
      )}
      <div className="ab-layout">
        <div className="stack-lg" style={{ minWidth: 0 }} role="tabpanel" aria-label={tabs.find(([k]) => k === tab)?.[1]}>
          {legacy && tab === "anggota" && (
            <p className="small muted" style={{ margin: 0 }}>Kolom Desain tetap (Request → On Progress → Delay → Finish) dengan form request publik dan waktu kerja. Yang diatur di sini: anggota Tim Desain (pilihan PIC) dan tamu.{!narrow && <> <Link to="/tim">Buka board Desain</Link></>}</p>
          )}
          {tab === "info" && <InfoSection board={board} divisions={divisions} run={run} busy={busy} />}
          {tab === "kolom" && <ColumnsSection board={board} cards={cards} run={run} busy={busy} />}
          {tab === "kategori" && <CategoriesEditor key={board.id} board={board} cards={cards} run={run} busy={busy} />}
          {tab === "anggota" && <MembersSection board={board} cards={cards} people={people} colorOf={colorOf} nameOf={nameOf} run={run} busy={busy} />}
          {tab === "fitur" && <FeaturesSection board={board} run={run} busy={busy} />}
          {tab === "hapus" && (
            <section className="card card-pad-lg stack" aria-labelledby="ab-del">
              <h2 id="ab-del" className="h-section" style={{ margin: 0 }}>Hapus board</h2>
              <p className="small" style={{ margin: 0, color: "var(--zinc-700)" }}>Menghapus board juga menghapus kolom, kategori, dan daftar anggotanya. Hanya board yang belum pernah berisi kartu yang bisa dihapus, supaya riwayat pekerjaan tidak hilang. Untuk tim yang tidak dipakai lagi, keluarkan anggotanya saja.</p>
              <p className="small muted" style={{ margin: 0 }}>{cardCount ? `Board ini berisi ${cardCount} kartu (termasuk arsip), jadi tidak bisa dihapus.` : "Board ini belum pernah berisi kartu, jadi bisa dihapus."}</p>
              <button type="button" className="btn btn-outline" style={{ alignSelf: "flex-start", color: "var(--rose-700)" }} disabled={!!cardCount || busy} onClick={() => setConfirmDelete(true)}><Trash2 size={15} aria-hidden="true" /> Hapus board</button>
            </section>
          )}
        </div>
        {!legacy && !narrow && (
          <aside className="card card-pad-lg ab-summary" aria-labelledby="ab-sum">
            <h2 id="ab-sum" className="h-section" style={{ margin: 0 }}>Yang diatur di tab lain</h2>
            {summary.filter(([k]) => k !== tab).map(([k, l, v]) => (
              <button key={k} type="button" className="ab-sum-row" onClick={() => setTab(k)}><strong className="small">{l}</strong><span className="small muted">{v}</span></button>
            ))}
          </aside>
        )}
      </div>

      {confirmDelete && (
        <Modal labelledBy="ab-del-title" onClose={() => setConfirmDelete(false)}>
          <div className="stack-lg">
            <h2 id="ab-del-title" className="h-section">Hapus board {board.name}?</h2>
            <p>Kolom, kategori, dan daftar anggota board ini ikut terhapus.</p>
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

