// Uji logika murni server MCP: deno test supabase/functions/mcp/logika_test.ts
import { deepStrictEqual as assertEquals } from "node:assert";
import {
  cariPilihan, cocok, hariIniWib, kartuTerlambat, kelompokWaktu, keteranganDeadline, lewatRencana, pekanDari, selisihHari,
  subtaskPenahan, tahapAktif, tulisTanggal,
} from "./logika.ts";
import type { Kartu, Kolom, Subtask } from "./logika.ts";

Deno.test("hari ini memakai WIB, bukan UTC", () => {
  assertEquals(hariIniWib(new Date("2026-12-20T17:30:00Z")), "2026-12-21"); // 00.30 WIB
  assertEquals(hariIniWib(new Date("2026-12-21T16:59:00Z")), "2026-12-21"); // 23.59 WIB
});

Deno.test("pekan Senin–Minggu", () => {
  assertEquals(pekanDari("2026-12-21"), { dari: "2026-12-21", sampai: "2026-12-27" });
  assertEquals(pekanDari("2026-12-27"), { dari: "2026-12-21", sampai: "2026-12-27" });
  assertEquals(selisihHari("2026-12-31", "2027-01-02"), 2);
  assertEquals(tulisTanggal("2026-12-21"), "Sen, 21 Des 2026");
});

Deno.test("keterangan dan kelompok deadline", () => {
  assertEquals(keteranganDeadline("2026-12-19", "2026-12-21"), "lewat 2 hari");
  assertEquals(keteranganDeadline("2026-12-21", "2026-12-21"), "hari ini");
  assertEquals(keteranganDeadline("2026-12-22", "2026-12-21"), "besok");
  assertEquals(kelompokWaktu("2026-12-28", "2026-12-21"), "7 hari ke depan");
  assertEquals(kelompokWaktu("2026-12-29", "2026-12-21"), "Nanti");
  assertEquals(kelompokWaktu(null, "2026-12-21"), "Tanpa deadline");
});

const kol = (id: string, g: Kolom["status_group"], position: number): Kolom => ({ id, board_id: "b", name: id, position, status_group: g, reason_required: false });
const kartu = (over: Partial<Kartu>): Kartu => ({
  id: "k", board_id: "b", column_id: "riset", title: "x", description: "", category: "", requested_by: "", pic: "A", target_date: null,
  column_since: "2026-12-01T00:00:00Z", hold_reason: null, closed: null, closed_reason: null, closed_at: null, private_owner: null,
  stage_plan: {}, help_for_card: null, created_by: null, created_at: "2026-12-01T00:00:00Z", ...over,
});

Deno.test("kartu terlambat: target lewat, belum selesai, tidak ditutup", () => {
  assertEquals(kartuTerlambat(kartu({ target_date: "2026-12-20" }), kol("riset", "berjalan", 2), "2026-12-21"), true);
  assertEquals(kartuTerlambat(kartu({ target_date: "2026-12-21" }), kol("riset", "berjalan", 2), "2026-12-21"), false);
  assertEquals(kartuTerlambat(kartu({ target_date: "2026-12-20" }), kol("riset", "selesai", 2), "2026-12-21"), false);
  assertEquals(kartuTerlambat(kartu({ target_date: "2026-12-20", closed: "gagal" }), kol("riset", "berjalan", 2), "2026-12-21"), false);
});

Deno.test("lewat rencana tahap kolom sekarang", () => {
  const k = kartu({ stage_plan: { riset: { start: "2026-12-01", end: "2026-12-20" } } });
  assertEquals(lewatRencana(k, "2026-12-21"), "2026-12-20");
  assertEquals(lewatRencana(k, "2026-12-20"), null);
});

Deno.test("tahap aktif kartu di Tertahan = kolom asal", () => {
  const k = kartu({ column_id: "tahan" });
  const riwayat = [
    { card_id: "k", action: "dipindah", detail: { from_id: "usulan", to_id: "riset" }, created_at: "2026-12-02T00:00:00Z", actor_name: "A" },
    { card_id: "k", action: "dipindah", detail: { from_id: "riset", to_id: "tahan" }, created_at: "2026-12-05T00:00:00Z", actor_name: "A" },
  ];
  assertEquals(tahapAktif(k, kol("tahan", "tertahan", 6), riwayat), "riset");
  assertEquals(tahapAktif(kartu({}), kol("riset", "berjalan", 2), riwayat), "riset");
});

Deno.test("pencocokan teks dan pilihan", () => {
  assertEquals(cocok("pupuk cair", "Pupuk Organik Cair 1 L"), true);
  assertEquals(cocok("pupuk padat", "Pupuk Organik Cair 1 L"), false);
  const boards = [{ slug: "desain", nama: "Tim Desain" }, { slug: "desain-uji", nama: "Desain (uji coba)" }, { slug: "prodev", nama: "Tim Prodev" }];
  assertEquals(cariPilihan("desain", boards, (b) => [b.slug, b.nama]).map((b) => b.slug), ["desain"]); // persis didahulukan
  assertEquals(cariPilihan("tim", boards, (b) => [b.slug, b.nama]).length, 2); // ambigu
  assertEquals(cariPilihan("prod", boards, (b) => [b.slug, b.nama]).map((b) => b.slug), ["prodev"]);
});

Deno.test("subtask penahan sama dengan aturan aplikasi", () => {
  const kol = (id: string, position: number, status_group: Kolom["status_group"]): Kolom => ({ id, board_id: "b", name: id, position, status_group, reason_required: status_group === "tertahan" });
  const kolom = new Map([kol("a", 1, "belum"), kol("b", 2, "berjalan"), kol("t", 3, "tertahan"), kol("c", 4, "selesai")].map((c) => [c.id, c]));
  const sub = (id: string, column_id: string | null, done = false) => ({ id, column_id, done }) as Subtask;
  const subs = [sub("1", "a"), sub("2", "a", true), sub("3", "b"), sub("4", null), sub("5", "c")];
  const ids = (ke: string, aktif: string | null) => subtaskPenahan(subs, kolom.get(ke)!, aktif, kolom).map((s) => s.id);
  assertEquals(ids("b", "a"), ["1"]);
  assertEquals(ids("c", "a"), ["1", "3"]);
  assertEquals(ids("t", "a"), []);
  assertEquals(ids("a", "b"), []);
  assertEquals(ids("c", null), []);
});
