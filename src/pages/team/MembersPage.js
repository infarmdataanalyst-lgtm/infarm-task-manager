// /tim/anggota — admin (developer) mengelola siapa yang boleh masuk (login Google) dan perannya (lib/roles.js).
// Nama bisa diganti (14 Des 2026, ubah_nama_anggota): PIC task, checklist, kartu, dan subtask yang memakai nama lama ikut diganti.

import React, { useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Check, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { refreshAuth } from "../../data/auth";
import { addMember, removeMember, renameMember, updateMember } from "../../data/members";
import { Avatar, Modal, Pager, useAction, useConfirm } from "../../components/ui";
import { ROLE_ORDER, roleLabel, withAccess } from "../../lib/roles";
import { useBoards } from "../../data/useBoards";
import { Select } from "../../components/Controls";
import { useNarrow } from "../../components/Schedule";
import { ActiveFilters, FilterButton, FilterCheck, FilterField } from "../../components/FilterSheet";

// Dipanggil sebagai fungsi (bukan komponen <RoleOptions />): Select membaca <option> langsung dari children-nya.
function roleOptions() {
  return ROLE_ORDER.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>);
}

// Kolom Tim (21.18, 16 Des 2026): teks biasa, bukan pil hijau; "belum masuk tim" oranye tua supaya terlihat.
function MemberScope({ m, boards, divisions }) {
  const a = withAccess(m, boards, divisions);
  const divName = (id) => divisions.find((d) => d.id === id)?.name || id;
  const teamName = (t) => `${divName(t.divisionId)} › ${t.name.replace(/^Tim /, "")}`;
  const teams = a.teams.filter((t) => t.access === "anggota");
  const guest = a.teams.filter((t) => t.access === "tamu");
  let main;
  if (m.role === "admin") main = "Mengatur semua divisi, tim, dan akun";
  else if (m.role === "bod") main = "Melihat semua divisi tanpa mengubah";
  else if (m.role === "spv") {
    main = a.spvDivisions.length ? `SPV divisi ${a.spvDivisions.map(divName).join(", ")}`
      : <span className="member-warn">Belum menjadi SPV divisi mana pun: atur di <Link to="/tim/divisi">Divisi &amp; tim</Link></span>;
  } else {
    main = teams.length ? teams.map(teamName).join(", ")
      : <span className="member-warn">Belum masuk tim mana pun</span>;
  }
  return (
    <span className="member-scope small">
      <span>{main}</span>
      {m.role !== "anggota" && teams.length > 0 && <span className="muted">Juga anggota {teams.map(teamName).join(", ")}</span>}
      {guest.length > 0 && <span className="muted">Tamu di {guest.map(teamName).join(", ")}</span>}
    </span>
  );
}

const PAGE_SIZE = 20;
// Belum diatur: Anggota tanpa tim, SPV tanpa divisi (sama dengan peringatan di MemberScope).
const unassigned = (a) => (a.role === "anggota" && !a.teams.some((t) => t.access === "anggota")) || (a.role === "spv" && !a.spvDivisions.length);

export default function MembersPage() {
  const { allMembers, member: me, tasks, showToast } = useOutletContext();
  const [run, busy] = useAction(showToast);
  const { boards, divisions } = useBoards();
  const [form, setForm] = useState({ email: "", name: "", role: "anggota" });
  // Saring + halaman (16.8): cari nama/email, peran, divisi, status; 20 per halaman.
  const [filter, setFilter] = useState({ q: "", role: "", div: "", status: "", unset: false });
  const [page, setPage] = useState(0);
  const setF = (patch) => { setFilter((f) => ({ ...f, ...patch })); setPage(0); };
  const rows = useMemo(() => allMembers.map((m) => ({ m, a: withAccess(m, boards, divisions) })), [allMembers, boards, divisions]);
  const inDiv = (a, id) => a.spvDivisions.includes(id) || a.teams.some((t) => t.divisionId === id);
  const filtered = rows.filter(({ m, a }) => {
    const q = filter.q.trim().toLowerCase();
    if (q && !`${m.name} ${m.email}`.toLowerCase().includes(q)) return false;
    if (filter.role && m.role !== filter.role) return false;
    if (filter.div && !inDiv(a, filter.div)) return false;
    if (filter.status && (filter.status === "aktif") !== m.active) return false;
    if (filter.unset && !unassigned(a)) return false;
    return true;
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageNow = Math.min(page, pages - 1);
  const shown = filtered.slice(pageNow * PAGE_SIZE, (pageNow + 1) * PAGE_SIZE);
  const unsetCount = rows.filter(({ a }) => unassigned(a)).length;
  // Nama dipakai sebagai PIC, jadi nama yang sama di beberapa akun tidak bisa dibedakan (14 Des 2026).
  const sameName = (name) => allMembers.filter((x) => x.name.trim().toLowerCase() === String(name || "").trim().toLowerCase()).length;
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [renaming, setRenaming] = useState(null); // { m, name }
  const saveName = async (e) => {
    e.preventDefault();
    const { m, name } = renaming;
    let res = null;
    const ok = await run(async () => {
      res = await renameMember(m.email, name);
      refreshAuth();
    }, `Nama ${m.name} diganti menjadi ${name.trim()}.`);
    if (ok) {
      setRenaming(null);
      if (res?.nama_sama) showToast(`Nama diganti. PIC bernama ${m.name} tidak ikut diganti karena nama itu dipakai akun lain; ganti PIC-nya dari detail task/kartu bila perlu.`);
    }
  };

  // 1A (audit Direksi): ganti peran dan nonaktifkan selalu dikonfirmasi dulu, dengan akibatnya.
  const [confirmEl, confirm] = useConfirm();
  const ROLE_EFFECT = {
    anggota: "hanya melihat dan mengerjakan tim tempat dia menjadi anggota.",
    spv: "bisa mengatur board, tim, dan Anggota di divisinya (pilih divisinya di Divisi & tim).",
    bod: "bisa melihat semua divisi tanpa bisa mengubah apa pun.",
    admin: "bisa mengatur semua divisi, tim, dan akun.",
  };
  const askRole = (m, role) => confirm({
    title: `Ubah peran ${m.name}?`,
    ok: "Ubah peran",
    body: <><p style={{ margin: 0 }}>Dari <b>{roleLabel(m.role)}</b> menjadi <b>{roleLabel(role)}</b>.</p><p style={{ margin: 0 }}>{m.name} {ROLE_EFFECT[role] || ""}</p></>,
  });
  const askActive = (m) => confirm({
    title: `${m.active ? "Nonaktifkan" : "Aktifkan"} ${m.name}?`,
    ok: m.active ? "Nonaktifkan" : "Aktifkan",
    body: <p style={{ margin: 0 }}>{m.active ? `${m.name} langsung tidak bisa masuk. Task dan kartunya tetap ada.` : `${m.name} bisa masuk lagi dengan perannya sekarang (${roleLabel(m.role)}).`}</p>,
  });
  const change = (m, fields, message) => run(async () => {
    await updateMember(m.email, fields);
    refreshAuth();
  }, message);

  const add = async (e) => {
    e.preventDefault();
    if (sameName(form.name) > 0) { showToast(`Nama ${form.name.trim()} sudah dipakai akun lain. Pakai nama yang berbeda, karena nama dipakai sebagai PIC.`, "error"); return false; }
    const ok = await run(async () => {
      await addMember(form);
      refreshAuth();
    }, `${form.name.trim()} ditambahkan.`);
    if (ok) setForm({ email: "", name: "", role: "anggota" });
    return ok;
  };

  const activeTasks = (name) => tasks.filter((t) => t.pic === name && t.status !== "finish").length;

  const [adding, setAdding] = useState(false);
  // HP (22 Des 2026): baris Saring + Tambah anggota, lalu kotak cari; peran, divisi, dan status ada di lembar Saring.
  const narrow = useNarrow();
  const mobileFilters = [
    filter.role && { key: "role", label: `Peran: ${roleLabel(filter.role)}`, clear: () => setF({ role: "" }) },
    filter.div && { key: "div", label: `Divisi: ${divisions.find((d) => d.id === filter.div)?.name || ""}`, clear: () => setF({ div: "" }) },
    filter.status && { key: "status", label: filter.status === "aktif" ? "Aktif" : "Nonaktif", clear: () => setF({ status: "" }) },
    filter.unset && { key: "unset", label: "Belum masuk tim", clear: () => setF({ unset: false }) },
  ].filter(Boolean);
  const clearMobile = () => setF({ role: "", div: "", status: "", unset: false });
  return (
    <>
      {confirmEl}
      {/* 21.18 (16 Des 2026): judul + Tambah anggota di kanan atas (dialog); saringan sebaris dengan ringkasan jumlah per peran;
          tabel berkolom tetap Orang · Peran · Tim · Status; aktif/nonaktif lewat tautan, bukan centang yang mudah tersentuh. */}
      <div className="pd-title-row hp-title">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page" style={{ margin: 0 }}>Anggota</h1>
          <p className="small muted" style={{ margin: 0 }}>Hanya email di daftar ini yang bisa masuk. Peran menentukan akses; tim diatur di <Link to="/tim/divisi">Divisi &amp; tim</Link>.</p>
        </div>
        {!narrow && <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" /> Tambah anggota</button>}
      </div>

      {narrow ? (
        <div className="bm">
          <div className="bm-bar">
            <FilterButton title="Saring anggota" filters={mobileFilters} onClear={clearMobile} apply={`Tampilkan ${filtered.length} orang`}>
              <FilterField label="Peran">
                <Select className="select" aria-label="Saring peran" value={filter.role} onChange={(e) => setF({ role: e.target.value })}>
                  <option value="">Semua peran</option>
                  {ROLE_ORDER.map((r) => <option key={r} value={r}>{`${roleLabel(r)} (${allMembers.filter((m) => m.role === r).length})`}</option>)}
                </Select>
              </FilterField>
              <FilterField label="Divisi">
                <Select className="select" aria-label="Saring divisi" value={filter.div} onChange={(e) => setF({ div: e.target.value })}>
                  <option value="">Semua divisi</option>
                  {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </FilterField>
              <FilterField label="Status">
                <Select className="select" aria-label="Saring status" value={filter.status} onChange={(e) => setF({ status: e.target.value })}>
                  <option value="">Semua status</option>
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </Select>
              </FilterField>
              {(unsetCount > 0 || filter.unset) && <FilterCheck checked={filter.unset} onChange={(v) => setF({ unset: v })}>Hanya yang belum masuk tim ({unsetCount})</FilterCheck>}
            </FilterButton>
            <span className="bm-primary"><button type="button" className="btn btn-primary" data-tour="tambah-anggota" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" /> <span className="bm-ellipsis">Tambah anggota</span></button></span>
          </div>
          <input className="input" type="search" placeholder="Cari nama atau email" aria-label="Cari anggota" value={filter.q} onChange={(e) => setF({ q: e.target.value })} />
          <ActiveFilters filters={mobileFilters} onClear={clearMobile} text={`Menampilkan ${filtered.length} dari ${allMembers.length} orang`} />
          {unsetCount > 0 && !filter.unset && <button type="button" className="link-plain warn bm-hint" onClick={() => setF({ unset: true })}>{unsetCount} belum masuk tim</button>}
        </div>
      ) : (
      <div className="member-filter">
        <input className="input" type="search" placeholder="Cari nama atau email" aria-label="Cari anggota" value={filter.q} onChange={(e) => setF({ q: e.target.value })} />
        <Select className="select" aria-label="Saring peran" value={filter.role} onChange={(e) => setF({ role: e.target.value })}>
          <option value="">Semua peran</option>
          {roleOptions()}
        </Select>
        <Select className="select" aria-label="Saring divisi" value={filter.div} onChange={(e) => setF({ div: e.target.value })}>
          <option value="">Semua divisi</option>
          {divisions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <Select className="select" aria-label="Saring status" value={filter.status} onChange={(e) => setF({ status: e.target.value })}>
          <option value="">Semua status</option>
          <option value="aktif">Aktif</option>
          <option value="nonaktif">Nonaktif</option>
        </Select>
        <span className="member-counts small" role="group" aria-label="Jumlah per peran (klik untuk menyaring)">
          {ROLE_ORDER.map((r, i) => (
            <React.Fragment key={r}>{i > 0 && " · "}
              <button type="button" className={`link-plain ${filter.role === r ? "on" : ""}`} aria-pressed={filter.role === r} onClick={() => setF({ role: filter.role === r ? "" : r })}>{roleLabel(r)} {allMembers.filter((m) => m.role === r).length}</button>
            </React.Fragment>
          ))}
          {unsetCount > 0 && <> · <button type="button" className={`link-plain warn ${filter.unset ? "on" : ""}`} aria-pressed={filter.unset} onClick={() => setF({ unset: !filter.unset })}>{unsetCount} belum masuk tim</button></>}
        </span>
      </div>
      )}

      <section className="card member-table" aria-label="Daftar anggota">
        <div className="mbr-row mbr-head" aria-hidden="true"><span>Orang</span><span>Peran</span><span>Tim</span><span>Status</span><span /></div>
        {!shown.length && <p className="muted card-pad">Tidak ada anggota yang cocok dengan saringan ini.</p>}
        {shown.map(({ m }) => {
          const self = m.email === me.email;
          return (
            <div key={m.email} className={`mbr-row ${m.active ? "" : "inactive"}`}>
              <span className="mbr-who">
                <Avatar name={m.name} email={m.email} color={m.color} size={28} />
                <span className="stack" style={{ gap: 0, minWidth: 0 }}>
                  <span className="row" style={{ gap: 2, flexWrap: "nowrap" }}>
                    <strong>{m.name}</strong>
                    <button type="button" className="icon-btn icon-btn-plain member-rename" aria-label={`Ganti nama ${m.name}`} title="Ganti nama" disabled={busy}
                      onClick={() => setRenaming({ m, name: m.name })}><Pencil size={13} /></button>
                  </span>
                  <span className="small muted mbr-email">{m.email}</span>
                  {sameName(m.name) > 1 && <span className="small member-warn">Nama sama dengan {sameName(m.name) - 1} akun lain</span>}
                  {activeTasks(m.name) > 0 && <span className="small muted">{activeTasks(m.name)} task desain aktif</span>}
                </span>
              </span>
              <span>
                <Select className="select member-role" aria-label={`Peran ${m.name}`} value={m.role} disabled={busy || self}
                  title={self ? "Peran akun sendiri tidak bisa diubah dari sini" : undefined}
                  onChange={async (e) => { const role = e.target.value; if (role !== m.role && await askRole(m, role)) change(m, { role }, `${m.name} sekarang ${roleLabel(role)}.`); }}>
                  {roleOptions()}
                </Select>
              </span>
              <MemberScope m={m} boards={boards} divisions={divisions} />
              <span className={`mbr-status ${m.active ? "on" : ""}`}>{m.active ? <><Check size={14} aria-hidden="true" /> Aktif</> : <><span className="sq" aria-hidden="true" /> Nonaktif</>}</span>
              <span className="mbr-act">
                {self ? <span className="small muted">akun Anda</span> : (
                  <>
                    <button type="button" className="link-btn" disabled={busy} onClick={async () => (await askActive(m)) && change(m, { active: !m.active }, `${m.name} ${m.active ? "dinonaktifkan" : "diaktifkan"}.`)}>{m.active ? "Nonaktifkan" : "Aktifkan"}</button>
                    {!m.active && <button type="button" className="icon-btn icon-btn-plain" style={{ color: "var(--rose-600)" }} aria-label={`Hapus ${m.name}`} title="Hapus dari daftar" onClick={() => setConfirmRemove(m)}><Trash2 size={15} /></button>}
                  </>
                )}
              </span>
            </div>
          );
        })}
        {pages > 1 && <Pager label="daftar anggota" unit="orang" pageSize={PAGE_SIZE} page={pageNow} pages={pages} total={filtered.length} onPage={setPage} />}
      </section>

      {adding && (
        <Modal labelledBy="tambah-anggota" onClose={() => setAdding(false)}>
          <form className="stack-lg" onSubmit={async (e) => { if (await add(e)) setAdding(false); }}>
            <h2 id="tambah-anggota" className="h-section">Tambah anggota</h2>
            <div className="field">
              <label className="label" htmlFor="m-email">Email Google</label>
              <input id="m-email" className="input" type="email" required autoFocus placeholder="nama@gmail.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="field">
              <label className="label" htmlFor="m-name">Nama tampilan</label>
              <input id="m-name" className="input" required placeholder="Contoh: Rina" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <span className="hint">Dipakai sebagai PIC, jadi pakai nama yang berbeda untuk setiap akun.</span>
            </div>
            <div className="field">
              <label className="label" htmlFor="m-role">Peran</label>
              <Select id="m-role" className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {roleOptions()}
              </Select>
              <span className="hint">Tim Anggota dan divisi SPV diatur di Divisi &amp; tim.</span>
            </div>
            <p className="hint" style={{ margin: 0 }}>Bila Google Cloud (Google Auth Platform › Audience) masih berstatus Testing, tambahkan juga Gmail ini di Test users.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-neutral" onClick={() => setAdding(false)}>Batal</button>
              <button type="submit" className="btn btn-primary" disabled={busy}><UserPlus size={16} aria-hidden="true" /> Tambah anggota</button>
            </div>
          </form>
        </Modal>
      )}
      {renaming && (
        <Modal labelledBy="ganti-nama" onClose={() => setRenaming(null)}>
          <form className="stack" onSubmit={saveName}>
            <h2 id="ganti-nama" className="h-section">Ganti nama {renaming.m.name}</h2>
            <p className="small muted" style={{ margin: 0 }}>{renaming.m.email}</p>
            <div className="field">
              <label className="label" htmlFor="ganti-nama-input">Nama tampilan</label>
              <input id="ganti-nama-input" className="input" required maxLength={80} autoFocus value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} />
            </div>
            {renaming.name.trim() && renaming.name.trim().toLowerCase() !== renaming.m.name.trim().toLowerCase() && sameName(renaming.name) > 0 && (
              <p className="error-text" role="alert" style={{ margin: 0 }}>Nama ini sudah dipakai akun lain.</p>
            )}
            <p className="small" style={{ margin: 0, color: "var(--zinc-700)" }}>
              {sameName(renaming.m.name) > 1
                ? `Nama ${renaming.m.name} dipakai ${sameName(renaming.m.name)} akun, menjadi PIC yang memakai nama itu tidak ikut diganti (tidak jelas milik siapa).`
                : `PIC task Desain, pengerja checklist, PIC kartu, dan PIC subtask bernama ${renaming.m.name} ikut diganti dan tercatat di riwayatnya. Riwayat dan komentar lama tetap memakai nama lama.`}
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-neutral" onClick={() => setRenaming(null)}>Batal</button>
              <button type="submit" className="btn btn-primary"
                disabled={busy || !renaming.name.trim() || renaming.name.trim() === renaming.m.name || (renaming.name.trim().toLowerCase() !== renaming.m.name.trim().toLowerCase() && sameName(renaming.name) > 0)}>
                Simpan nama
              </button>
            </div>
          </form>
        </Modal>
      )}
      {confirmRemove && (
        <Modal labelledBy="hapus-anggota" onClose={() => setConfirmRemove(null)}>
          <h2 id="hapus-anggota" className="h-section">Hapus {confirmRemove.name} dari daftar?</h2>
          <p>
            {confirmRemove.email} tidak bisa masuk lagi. Task yang PIC-nya {confirmRemove.name} tetap ada dengan nama itu
            {activeTasks(confirmRemove.name) ? ` (${activeTasks(confirmRemove.name)} masih aktif; ganti PIC-nya dari detail task)` : ""}.
            Riwayat tetap tersimpan.
          </p>
          <div className="modal-actions">
            <button type="button" className="btn btn-neutral" onClick={() => setConfirmRemove(null)}>Batal</button>
            <button type="button" className="btn btn-danger" disabled={busy}
              onClick={async () => {
                const m = confirmRemove;
                if (await run(async () => { await removeMember(m.email); refreshAuth(); }, `${m.name} dihapus dari daftar.`)) setConfirmRemove(null);
              }}>
              <Trash2 size={16} aria-hidden="true" /> Ya, hapus
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
