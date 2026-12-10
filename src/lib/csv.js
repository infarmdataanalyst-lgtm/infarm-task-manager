import { STATUS } from "../config";
import { fmtDay, fmtDateTime } from "./dates";
import { stageMinutes, workMinutesBetween } from "./worktime";
import { CLOSED, GROUPS, columnSegments } from "../data/boardModel";

// Escape sesuai RFC 4180: bungkus dengan kutip, kutip di dalam nilai digandakan.
const cell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

export function tasksToCsv(tasks) {
  const header = [
    "Judul", "Kategori", "Status", "PIC", "Deadline", "Divisi", "Nama Requester",
    "Dikirim", "Selesai", "Menit di Request", "Menit di On Progress", "Menit di Delay", "Total Menit", "Checklist", "Lampiran", "Link Referensi", "Link Hasil",
  ];
  const rows = tasks.map((t) => [
    t.title,
    t.category,
    STATUS[t.status]?.label,
    t.pic || "-",
    fmtDay(t.dueDate),
    t.division,
    t.requesterName,
    fmtDateTime(t.createdAt),
    fmtDateTime(t.finishedAt),
    ...(({ request, on_progress, delay, total }) => [request, on_progress, delay, total])(stageMinutes(t)),
    `${t.checklist.filter((c) => c.done).length}/${t.checklist.length}`,
    t.attachments.length,
    t.referenceLinks.map((l) => l.url).join(" "),
    t.resultLinks.map((l) => l.url).join(" "),
  ]);
  // BOM supaya Excel membaca UTF-8 dengan benar.
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export function downloadCsv(tasks, filename = "infarm-request-desain.csv") {
  downloadText(tasksToCsv(tasks), filename);
}

// ─── Format gabungan semua tim (10 Des 2026, keputusan pemilik proyek: satu format) ───
// Satu baris per task Desain atau kartu board umum. Menit dihitung per kelompok status, hanya jam kerja Sen–Jum 08.00–17.00
// (padanan Desain: Request = Belum mulai, On Progress = Berjalan, Delay = Tertahan). Kolom kelompok Selesai tidak dihitung.
// CSV Desain lama (tasksToCsv, 17 kolom) tetap dipakai di board Desain dan Kinerja Desain.
export const UNIFIED_HEADER = [
  "Divisi tim", "Tim", "Judul", "Kategori", "Kolom", "Kelompok status", "PIC", "Peminta", "Divisi peminta", "Deadline/target",
  "Dibuat", "Selesai/ditutup", "Menit belum mulai", "Menit berjalan", "Menit tertahan", "Total menit", "Subtask/checklist", "Alasan tertahan/ditutup", "Link hasil",
];
const DESAIN_GROUP = { request: "belum", on_progress: "berjalan", delay: "tertahan", finish: "selesai" };

// Menit per kelompok status kartu board umum, dari riwayat pindah kolom (columnSegments). Kartu ditutup berhenti di closedAt.
export function cardGroupMinutes(board, card, now = new Date()) {
  const out = { belum: 0, berjalan: 0, tertahan: 0, total: 0 };
  for (const seg of columnSegments(card)) {
    const group = board.columns.find((c) => c.id === seg.columnId)?.group;
    if (!group || group === "selesai" || !seg.start) continue;
    const m = workMinutesBetween(seg.start, seg.end || now);
    out[group] += m;
    out.total += m;
  }
  return out;
}

// Baris untuk task Desain. team = { divisionName, name }.
export function taskRow(t, team) {
  const m = stageMinutes(t);
  return [
    team.divisionName, team.name, t.title, t.category, STATUS[t.status]?.label, GROUPS[DESAIN_GROUP[t.status]]?.label, t.pic || "-",
    t.requesterName, t.division, fmtDay(t.dueDate), fmtDateTime(t.createdAt), t.status === "finish" ? fmtDateTime(t.finishedAt) : "",
    m.request, m.on_progress, m.delay, m.total, `${t.checklist.filter((c) => c.done).length}/${t.checklist.length}`,
    t.status === "delay" ? t.delayReason || "" : "", t.resultLinks.map((l) => l.url).join(" "),
  ];
}

// Baris untuk kartu board umum. team = { divisionName, name }.
export function cardRow(board, c, team) {
  const col = board.columns.find((x) => x.id === c.columnId);
  const m = cardGroupMinutes(board, c);
  const ended = c.closed ? c.closedAt : col?.group === "selesai" ? c.columnSince : null;
  return [
    team.divisionName, team.name, c.title, c.category, col?.name || "", c.closed ? "Ditutup" : GROUPS[col?.group]?.label || "", c.pic || "-",
    c.requestedBy, "", c.targetDate ? fmtDay(c.targetDate) : "", fmtDateTime(c.createdAt), ended ? fmtDateTime(ended) : "",
    m.belum, m.berjalan, m.tertahan, m.total, `${c.subtasks.filter((x) => x.done).length}/${c.subtasks.length}`,
    c.closed ? `${CLOSED[c.closed]?.label || c.closed}: ${c.closedReason || ""}` : c.holdReason || "",
    (c.resultLinks || []).map((l) => l.url).join(" "),
  ];
}

export const rowsToCsv = (header, rows) => "\ufeff" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
export const unifiedCsv = (rows) => rowsToCsv(UNIFIED_HEADER, rows);

// Kartu satu board umum dalam format gabungan (board tim, Kinerja tim).
export function cardsToCsv(board, cards, team) {
  return unifiedCsv(cards.map((c) => cardRow(board, c, team)));
}

export function downloadText(text, filename) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
