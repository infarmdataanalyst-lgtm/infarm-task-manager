// /tim/anggota — admin (developer) mengelola siapa yang boleh masuk (login Google) dan perannya (lib/roles.js).
// Nama tidak bisa diubah setelah dibuat karena PIC dan pengerja checklist disimpan dengan nama.

import React, { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Trash2, UserPlus } from "lucide-react";
import { refreshAuth } from "../../data/auth";
import { addMember, MEMBER_COLORS, removeMember, updateMember } from "../../data/members";
import { Avatar, Modal, useAction } from "../../components/ui";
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

function ColorPicker({ value, onChange, label }) {
  return (
    <div className="color-picker" role="radiogroup" aria-label={label}>
      {MEMBER_COLORS.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={`Warna ${c}`} style={{ background: c }} onClick={() => onChange(c)} />
      ))}
    </div>
  );
}

export default function MembersPage() {
  const { allMembers, member: me, tasks, showToast } = useOutletContext();
  const [run, busy] = useAction(showToast);
  const { boards, divisions } = useBoards();
  const [form, setForm] = useState({ email: "", name: "", role: "anggota", color: MEMBER_COLORS[0] });
  const [confirmRemove, setConfirmRemove] = useState(null);

  const change = (m, fields, message) => run(async () => {
    await updateMember(m.email, fields);
    refreshAuth();
  }, message);

  const add = async (e) => {
    e.preventDefault();
    const ok = await run(async () => {
      await addMember(form);
      refreshAuth();
    }, `${form.name.trim()} ditambahkan.`);
    if (ok) setForm({ email: "", name: "", role: "anggota", color: MEMBER_COLORS[0] });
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

      <section className="card member-list" aria-label="Daftar anggota">
        {allMembers.map((m) => {
          const self = m.email === me.email;
          return (
            <div key={m.email} className={`member-row ${m.active ? "" : "inactive"}`}>
              <Avatar name={m.name} color={m.color} size={36} />
              <span className="grow member-who">
                <strong>{m.name}{self ? " (kamu)" : ""}</strong>
                <span className="small muted">{m.email}</span>
                <MemberScope m={m} boards={boards} divisions={divisions} />
                {activeTasks(m.name) > 0 && <span className="small muted">{activeTasks(m.name)} task desain aktif sebagai PIC</span>}
              </span>
              <Select className="select member-role" aria-label={`Peran ${m.name}`} value={m.role} disabled={busy || self}
                title={self ? "Peranmu sendiri tidak bisa diubah dari sini" : undefined}
                onChange={(e) => change(m, { role: e.target.value }, `${m.name} sekarang ${roleLabel(e.target.value)}.`)}>
                {roleOptions()}
              </Select>
              <ColorPicker value={m.color} label={`Warna ${m.name}`} onChange={(color) => change(m, { color })} />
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
          <div className="field">
            <span className="label">Warna</span>
            <ColorPicker value={form.color} label="Warna anggota baru" onChange={(color) => setForm({ ...form, color })} />
          </div>
        </div>
        <button type="submit" className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy}>
          <UserPlus size={16} aria-hidden="true" /> Tambah
        </button>
        <p className="hint">
          Bila Google Cloud (Google Auth Platform → Audience) masih berstatus Testing, tambahkan juga Gmail ini di Test users.
          Nama tidak bisa diubah setelah dibuat karena dipakai sebagai PIC di task.
        </p>
      </form>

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
