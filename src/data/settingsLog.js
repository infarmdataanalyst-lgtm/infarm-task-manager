// Riwayat pengaturan di mode uji coba (14 Des 2026): padanan tabel settings_history yang di Supabase ditulis trigger.
// Ditulis oleh members.js dan boardStore.js setelah perubahan berhasil. Disimpan di localStorage infarm_settings_history_v1.
// Tidak mengimpor store lain supaya tidak ada impor melingkar.

const KEY = "infarm_settings_history_v1";
const HIGH = ["admin", "spv", "bod"];

const read = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
function actor() {
  try {
    const email = localStorage.getItem("infarm_local_member") || "";
    const members = JSON.parse(localStorage.getItem("infarm_members_v8") || "null") || [];
    return { email, name: members.find((m) => m.email === email)?.name || email || "sistem" };
  } catch {
    return { email: "", name: "sistem" };
  }
}

export function readLocalSettingsLog() {
  return read();
}

// entry: { area, target, targetKey, divisionIds, action, changes, note, important }
export function logLocalSetting(entry) {
  try {
    const list = read();
    const a = actor();
    const id = (list[0]?.id || 0) + 1;
    list.unshift({ id, created_at: new Date().toISOString(), actor_email: a.email, actor_name: a.name, area: entry.area, target: entry.target || "",
      target_key: entry.targetKey || null, division_ids: entry.divisionIds || [], action: entry.action, changes: entry.changes || [], note: entry.note || "",
      important: !!entry.important });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 2000)));
  } catch {}
}

// Padanan team_members_audit(): perubahan satu akun.
export function logMemberChange(before, after) {
  const r = after || before;
  const target = `${r.name} (${r.email})`;
  if (!before) return logLocalSetting({ area: "akun", target, targetKey: r.email, action: "akun_ditambah", changes: [{ field: "role", before: null, after: r.role }], important: HIGH.includes(r.role) });
  if (!after) return logLocalSetting({ area: "akun", target, targetKey: r.email, action: "akun_dihapus", changes: [{ field: "role", before: before.role, after: null }], important: before.role === "admin" });
  if (before.role !== after.role) logLocalSetting({ area: "akun", target, targetKey: r.email, action: "peran_diubah", changes: [{ field: "role", before: before.role, after: after.role }], important: HIGH.includes(after.role) });
  if (!!before.active !== !!after.active) logLocalSetting({ area: "akun", target, targetKey: r.email, action: after.active ? "diaktifkan" : "dinonaktifkan", changes: [{ field: "active", before: !!before.active, after: !!after.active }], important: !after.active && after.role === "admin" });
  if (before.name !== after.name) logLocalSetting({ area: "akun", target, targetKey: r.email, action: "nama_diganti", changes: [{ field: "name", before: before.name, after: after.name }] });
}
