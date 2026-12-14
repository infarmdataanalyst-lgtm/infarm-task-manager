// Data halaman Audit (14 Des 2026, mockup Page 19).
// - Supabase: RPC audit_pekerjaan() (task_history + card_history, RLS tetap berlaku, penanda "perlu dicek" dihitung database) dan
//   audit_pengaturan() (tabel settings_history yang ditulis trigger). Per halaman dari server, tanpa batas 500 baris.
// - Mode uji coba: disusun dari riwayat lokal (localStore + boardStore + settingsLog), saringan dan penanda dihitung di browser.

import { STORAGE_MODE } from "../config";
import { db } from "./supabaseClient";
import { listAllHistory } from "./localStore";
import { localAuditCards } from "./boardStore";
import { readLocalSettingsLog } from "./settingsLog";
import { localFlag } from "../lib/audit";
import { canSeeDesign } from "../lib/roles";

const remote = STORAGE_MODE === "supabase";
const iso = (d) => (d ? new Date(d).toISOString() : null);

function failed(error) {
  const msg = `${error?.message || ""} ${error?.code || ""}`;
  if (msg.includes("audit_pekerjaan") || msg.includes("audit_pengaturan") || msg.includes("PGRST202") || msg.includes("settings_history"))
    return new Error("Audit belum siap di database. Jalankan ulang supabase/schema.sql.");
  return new Error(error?.message || "Riwayat gagal dimuat. Coba lagi.");
}

const workRow = (r) => ({
  key: `${r.kind}-${r.id}`, kind: r.kind, id: r.id, createdAt: r.created_at, actorEmail: r.actor_email, actorName: r.actor_name, action: r.action,
  detail: r.detail || {}, itemId: r.item_id, itemTitle: r.item_title, itemDeleted: r.item_deleted, boardId: r.board_id, boardSlug: r.board_slug,
  boardName: r.board_name, divisionId: r.division_id, divisionName: r.division_name, flag: r.flag,
});

// f: { from, to, divisionId, boardId, action, q, flagOnly, page, pageSize }
export async function listAuditWork(f) {
  const size = f.pageSize || 30;
  if (remote) {
    const { data, error } = await db().rpc("audit_pekerjaan", {
      p_from: iso(f.from), p_to: iso(f.to), p_division: f.divisionId || null, p_board: f.boardId || null, p_action: f.action || null,
      p_q: f.q?.trim() || null, p_flag: !!f.flagOnly, p_limit: size, p_offset: (f.page || 0) * size,
    });
    if (error) throw failed(error);
    return { rows: (data || []).map(workRow), total: Number(data?.[0]?.total || 0) };
  }
  const all = await localWork(f.boards || [], f.divisions || [], f.member);
  const q = (f.q || "").trim().toLowerCase();
  const rows = all.filter((r) => (!f.from || new Date(r.createdAt) >= f.from) && (!f.to || new Date(r.createdAt) < f.to)
    && (!f.divisionId || r.divisionId === f.divisionId) && (!f.boardId || r.boardId === f.boardId) && (!f.action || r.action === f.action)
    && (!q || `${r.itemTitle} ${r.actorName}`.toLowerCase().includes(q)) && (!f.flagOnly || r.flag));
  const page = f.page || 0;
  return { rows: rows.slice(page * size, (page + 1) * size), total: rows.length };
}

async function localWork(boards, divisions, member) {
  const desain = boards.find((b) => b.kind === "desain") || null;
  const desainDiv = divisions.find((d) => d.id === desain?.divisionId)?.name;
  // Padanan RLS task_history: hanya yang boleh melihat Desain.
  const tasks = (member && !canSeeDesign(member) ? [] : await listAllHistory(5000)).map((h) => ({
    key: `task-${h.id}`, kind: "task", id: h.id, createdAt: h.createdAt, actorEmail: ["requester", "sistem", ""].includes(h.actorName || "") ? null : h.actorName,
    actorName: h.actorName, action: h.action, detail: { changes: h.changes || [] }, itemId: h.taskId, itemTitle: h.taskTitle, itemDeleted: h.taskDeleted,
    boardId: desain?.id, boardSlug: "desain", boardName: desain?.name || "Tim Desain", divisionId: desain?.divisionId, divisionName: desainDiv, itemPic: h.taskPic,
  }));
  const cards = localAuditCards().flatMap(({ card, board, division }) => (card.history || []).map((h) => ({
    key: `kartu-${h.id}`, kind: "kartu", id: h.id, createdAt: h.created_at, actorEmail: h.actor_name || null, actorName: h.actor_name || "", action: h.action,
    detail: h.detail || {}, itemId: card.id, itemTitle: card.title, itemDeleted: !!card.deleted_at, boardId: board.id, boardSlug: board.slug,
    boardName: board.kind === "pribadi" ? "Tugas pribadi" : board.name, divisionId: board.division_id, divisionName: division?.name, itemPic: card.pic,
    fromDone: h.action === "dipindah" && (board.columns || []).some((c) => c.id === h.detail?.from_id && c.status_group === "selesai"),
  })));
  const all = [...tasks, ...cards];
  const byItem = new Map();
  all.forEach((r) => byItem.set(`${r.kind}${r.itemId}`, [...(byItem.get(`${r.kind}${r.itemId}`) || []), r]));
  return all.map((r) => ({ ...r, flag: localFlag(r, byItem.get(`${r.kind}${r.itemId}`)) }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

const settingRow = (r) => ({
  key: `s-${r.id}`, id: r.id, createdAt: r.created_at, actorEmail: r.actor_email, actorName: r.actor_name, area: r.area, target: r.target,
  targetKey: r.target_key, action: r.action, changes: r.changes || [], note: r.note || "", important: !!r.important, divisionIds: r.division_ids || [],
});

// f: { from, to, area, q, actor, importantOnly, page, pageSize, member, spvDivisions }
export async function listAuditSettings(f) {
  const size = f.pageSize || 30;
  if (remote) {
    const { data, error } = await db().rpc("audit_pengaturan", {
      p_from: iso(f.from), p_to: iso(f.to), p_area: f.area || null, p_q: f.q?.trim() || null, p_actor: f.actor || null,
      p_important: !!f.importantOnly, p_limit: size, p_offset: (f.page || 0) * size,
    });
    if (error) throw failed(error);
    return { rows: (data || []).map(settingRow), total: Number(data?.[0]?.total || 0) };
  }
  const q = (f.q || "").trim().toLowerCase();
  const mine = f.member?.role === "spv" ? (f.spvDivisions || []) : null; // padanan RLS settings_history
  const rows = readLocalSettingsLog().map(settingRow).filter((r) => (!mine || r.divisionIds.some((d) => mine.includes(d)))
    && (!f.from || new Date(r.createdAt) >= f.from) && (!f.to || new Date(r.createdAt) < f.to) && (!f.area || r.area === f.area)
    && (!f.actor || r.actorName === f.actor) && (!f.importantOnly || r.important)
    && (!q || `${r.target} ${r.actorName} ${r.note}`.toLowerCase().includes(q)));
  const page = f.page || 0;
  return { rows: rows.slice(page * size, (page + 1) * size), total: rows.length };
}

// Perubahan penting 30 hari terakhir untuk lonceng Admin.
export async function listImportantSettings() {
  const since = new Date(Date.now() - 30 * 864e5);
  const { rows } = await listAuditSettings({ from: since, importantOnly: true, pageSize: 50, page: 0 });
  return rows;
}
