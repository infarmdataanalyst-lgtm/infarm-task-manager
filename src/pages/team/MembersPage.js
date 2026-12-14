// /tim/anggota — admin (developer) mengelola siapa yang boleh masuk (login Google) dan perannya (lib/roles.js).
// Nama bisa diganti (14 Des 2026, ubah_nama_anggota): PIC task, checklist, kartu, dan subtask yang memakai nama lama ikut diganti.

import React, { useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { refreshAuth } from "../../data/auth";
import { addMember, removeMember, renameMember, updateMember } from "../../data/members";
import { Avatar, Modal, Pager, useAction } from "../../components/ui";
import { ROLE_ORDER, roleLabel, withAccess } from "../../lib/roles";
import { useBoards } from "../../data/useBoards";
import { Select } from "../../components/Controls";

// Dipanggil sebagai fungsi (bukan komponen <RoleOptions />): Select membaca <option> langsung dari children-nya.
function roleOptions() {
  return ROLE_ORDER.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>);
}

// Keterangan peran + tim di bawah email (9 Des 2026): siapa dia dan masuk tim mana, bukan sekadar "Sesuai tim".
function MemberScope({ m, boards, divisions }) {
  const a = withAccess(m, boards, divisions);
  const divName = (id) => divisions.find((d) => d.id === id)?.name || id;
  const teamName = (t) => `${divName(t.divisionId)} › ${t.name.replace(/^Tim /, "")}`;
  const teams = a.teams.filter((t) => t.access === "anggota");
  const guest = a.teams.filter((t) => t.access === "tamu");
  let main;
  if (m.role === "admin") main = <span>Mengatur semua divisi, tim, dan akun</span>;
  else if (m.role === "bod") main = <span>Melihat semua divisi tanpa mengubah apa pun</span>;
  else if (m.role === "spv") {
    main = a.spvDivisions.length
      ? <span>SPV divisi {a.spvDivisions.map((id) => <span key={id} className="tag member-team">{divName(id)}</span>)}</span>
      : <span className="member-warn">Belum menjadi SPV divisi mana pun: atur di <Link to="/tim/divisi">Divisi &amp; tim</Link></span>;
  } else {
    main = teams.length
      ? <span>Anggota tim {teams.map((t) => <span key={t.boardId} className="tag member-team">{teamName(t)}</span>)}</span>
      : <span className="member-warn">Belum masuk tim mana pun: atur di <Link to="/tim/divisi">Divisi &amp; tim</Link></span>;
  }
  return (
    <span className="member-scope small">
      {main}
      {m.role !== "anggota" && teams.length > 0 && <span>Juga anggota tim {teams.map((t) => <span key={t.boardId} className="tag member-team">{teamName(t)}</span>)}</span>}
      {guest.length > 0 && <span className="muted">Tamu di {guest.map((t) => teamName(t)).join(", ")}</span>}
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

  const change = (m, fields, message) => run(async () => {
    await updateMember(m.email, fields);
    refreshAuth();
  }, message);

  const add = async (e) => {
    e.preventDefault();
    if (sameName(form.name) > 0) return showToast(`Nama ${form.name.trim()} sudah dipakai akun lain. Pakai nama yang berbeda, karena nama dipakai sebagai PIC.`, "error");
    const ok = await run(async () => {
      await addMember(form);
      refreshAuth();
    }, `${form.name.trim()} ditambahkan.`);
    if (ok) setForm({ email: "", name: "", role: "anggota" });
  };

  const activeTasks = (name) => tasks.filter((t) => t.pic === name && t.status !== "finish").length;

  return (
    <>
      <p style={{ color: "var(--zinc-700)" }}>
        Hanya email di daftar ini yang bisa masuk dengan akun Google. Empat peran: <strong>Anggota</strong> (melihat timnya),
        <strong>SPV</strong> (satu divisi, seperti Admin di divisinya), <strong>Direksi</strong> (melihat semua tanpa mengubah), dan <strong>Admin</strong>.
        Tim setiap anggota dan SPV setiap divisi diatur di <Link to="/tim/divisi">Divisi &amp; tim</Link>; SPV juga bisa menambah Anggota baru di divisinya.
        Menonaktifkan anggota langsung mengeluarkannya dari semua perangkat; task dan riwayat kerjanya tetap tersimpan.
      </p>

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
      </div>
      <div className="member-chips" role="group" aria-label="Jumlah per peran">
        {ROLE_ORDER.map((r) => {
          const n = allMembers.filter((m) => m.role === r).length;
          return <button key={r} type="button" className={`chip-filter ${filter.role === r ? "on" : ""}`} aria-pressed={filter.role === r} onClick={() => setF({ role: filter.role === r ? "" : r })}>{roleLabel(r)} {n}</button>;
        })}
        {unsetCount > 0 && <button type="button" className={`chip-filter warn ${filter.unset ? "on" : ""}`} aria-pressed={filter.unset} onClick={() => setF({ unset: !filter.unset })}>Belum masuk tim {unsetCount}</button>}
        <span className="small muted">{filtered.length} dari {allMembers.length} orang</span>
      </div>

      <section className="card member-list" aria-label="Daftar anggota">
        {!shown.length && <p className="muted card-pad">Tidak ada anggota yang cocok dengan saringan ini.</p>}
        {shown.map(({ m }) => {
          const self = m.email === me.email;
          return (
            <div key={m.email} className={`member-row ${m.active ? "" : "inactive"}`}>
              <Avatar name={m.name} email={m.email} color={m.color} size={36} />
              <span className="grow member-who">
                <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                  <strong>{m.name}{self ? " (kamu)" : ""}</strong>
                  <button type="button" className="icon-btn icon-btn-plain member-rename" aria-label={`Ganti nama ${m.name}`} title="Ganti nama" disabled={busy}
                    onClick={() => setRenaming({ m, name: m.name })}><Pencil size={14} /></button>
                </span>
                <span className="small muted">{m.email}</span>
                <MemberScope m={m} boards={boards} divisions={divisions} />
                {sameName(m.name) > 1 && <span className="small" style={{ color: "var(--amber-700, #b45309)" }}>Nama sama dengan {sameName(m.name) - 1} akun lain: PIC dan foto dengan nama ini tidak bisa dibedakan.</span>}
                {activeTasks(m.name) > 0 && <span className="small muted">{activeTasks(m.name)} task desain aktif sebagai PIC</span>}
              </span>
              <Select className="select member-role" aria-label={`Peran ${m.name}`} value={m.role} disabled={busy || self}
                title={self ? "Peranmu sendiri tidak bisa diubah dari sini" : undefined}
                onChange={(e) => change(m, { role: e.target.value }, `${m.name} sekarang ${roleLabel(e.target.value)}.`)}>
                {roleOptions()}
              </Select>
              <label className="member-active" title={self ? "Akunmu sendiri tidak bisa dinonaktifkan" : undefined}>
                <input type="checkbox" className="checkbox" checked={m.active} disabled={busy || self}
                  onChange={(e) => change(m, { active: e.target.checked }, `${m.name} ${e.target.checked ? "diaktifkan" : "dinonaktifkan"}.`)} />
                Aktif
              </label>
              {!m.active && (
                <button type="button" className="icon-btn icon-btn-plain" style={{ color: "var(--rose-600)" }} aria-label={`Hapus ${m.name}`} onClick={() => setConfirmRemove(m)}>
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          );
        })}
        {pages > 1 && <Pager label="daftar anggota" unit="orang" pageSize={PAGE_SIZE} page={pageNow} pages={pages} total={filtered.length} onPage={setPage} />}
      </section>

      <form className="card card-pad stack" onSubmit={add} aria-labelledby="tambah-anggota">
        <h2 id="tambah-anggota" className="h-section">Tambah anggota</h2>
        <div className="member-form">
          <div className="field">
            <label className="label" htmlFor="m-email">Email Google</label>
            <input id="m-email" className="input" type="email" required placeholder="nama@gmail.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="field">
            <label className="label" htmlFor="m-name">Nama tampilan</label>
            <input id="m-name" className="input" required placeholder="Contoh: Rina" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label className="label" htmlFor="m-role">Peran</label>
            <Select id="m-role" className="select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {roleOptions()}
            </Select>
          </div>
        </div>
        <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy}>
          <UserPlus size={16} aria-hidden="true" /> Tambah
        </button>
        <p className="hint">
          Bila Google Cloud (Google Auth Platform → Audience) masih berstatus Testing, tambahkan juga Gmail ini di Test users.
          Nama bisa diganti lewat ikon pensil; PIC dan pengerja checklist yang memakai nama lama ikut diganti. Pakai nama yang berbeda untuk setiap akun. Avatar memakai foto akun Google setelah orang itu masuk; sebelum itu inisial dua huruf dengan warna otomatis.
        </p>
      </form>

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
                ? `Nama ${renaming.m.name} dipakai ${sameName(renaming.m.name)} akun, jadi PIC yang memakai nama itu tidak ikut diganti (tidak jelas milik siapa).`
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
