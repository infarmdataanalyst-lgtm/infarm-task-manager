import { STATUS } from "../config";
import { fmtDay, fmtDateTime } from "./dates";
import { stageMinutes } from "./worktime";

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

// Kartu board umum (10 Des 2026, Export CSV di board Desain uji coba): satu baris per kartu, bisa dibuka di Excel.
export function cardsToCsv(board, cards) {
  const header = ["Judul", "Kategori", "Kolom", "PIC", "Peminta", "Target", "Dibuat", "Di kolom ini sejak", "Subtask", "Alasan ditunda", "Ditutup", "Link hasil"];
  const col = (c) => board.columns.find((x) => x.id === c.columnId)?.name || "";
  const rows = cards.map((c) => [
    c.title, c.category, col(c), c.pic || "-", c.requestedBy, c.targetDate ? fmtDay(c.targetDate) : "", fmtDateTime(c.createdAt), fmtDateTime(c.columnSince),
    `${c.subtasks.filter((x) => x.done).length}/${c.subtasks.length}`, c.holdReason || "", c.closed ? `${c.closed}: ${c.closedReason || ""}` : "",
    (c.resultLinks || []).map((l) => l.url).join(" "),
  ]);
  return "\ufeff" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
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
