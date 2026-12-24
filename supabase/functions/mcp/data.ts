// Pembaca data untuk server MCP. Semua query memakai klien Supabase atas nama pegawai yang login (token OAuth-nya),
// jadi RLS di supabase/schema.sql yang menentukan baris apa saja yang terlihat. Tidak ada service role di sini.
// Data dimuat sekali per permintaan MCP lalu disimpan di objek ini (satu panggilan tool = satu permintaan HTTP).

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { Kartu, Kolom, Riwayat, Subtask, TaskDesain } from "./logika.ts";
import { hariIniWib, tambahHari } from "./logika.ts";

export type Anggota = { email: string; name: string; role: string; active: boolean };
export type Divisi = { id: string; name: string; spv_email: string | null; position: number };
export type Board = {
  id: string;
  slug: string;
  division_id: string | null;
  name: string;
  description: string;
  card_label: string;
  kind: "umum" | "desain" | "pribadi";
  owner_email: string | null;
  position: number;
  features: { bantuan?: boolean; kategori_wajib?: boolean | string; [k: string]: unknown } | null;
};
export type AnggotaBoard = { board_id: string; email: string; access: "anggota" | "tamu" };

// Satu "tim" yang bisa dilihat akun ini: board umum, atau Tim Desain (task di tabel tasks).
export type Tim = {
  slug: string;
  nama: string;
  divisi: string;
  divisiId: string | null;
  jenis: "umum" | "desain";
  akses: "edit" | "comment" | "view";
  board: Board;
  kolom: Kolom[];
};

// Kolom yang dibaca (jangan pakai "*": lampiran dan isi besar lain tidak perlu dikirim ke Claude).
const KOLOM_KARTU =
  "id,board_id,column_id,title,description,category,requested_by,pic,target_date,column_since,hold_reason,closed,closed_reason,closed_at,private_owner,stage_plan,help_for_card,created_by,created_at";
const KOLOM_SUBTASK = "id,card_id,column_id,title,pic,start_date,due_date,done,done_at,position";
const KOLOM_TASK =
  "id,title,category,division,requester_name,description,due_date,status,pic,delay_reason,result_links,reference_links,created_at,started_at,finished_at";

// Task Finish yang dimuat: yang selesai dalam rentang ini (cukup untuk "selesai bulan ini" dan pencarian terbaru).
const HARI_FINISH = 120;

function periksa<T>(hasil: { data: T | null; error: { message: string } | null }, apa: string): T {
  if (hasil.error) throw new Error(`Gagal membaca ${apa}: ${hasil.error.message}`);
  return (hasil.data ?? []) as T;
}

export class Data {
  readonly hariIni: string;
  private cache = new Map<string, Promise<unknown>>();

  constructor(readonly db: SupabaseClient, readonly saya: Anggota, now: Date = new Date()) {
    this.hariIni = hariIniWib(now);
  }

  private sekali<T>(kunci: string, muat: () => Promise<T>): Promise<T> {
    if (!this.cache.has(kunci)) this.cache.set(kunci, muat());
    return this.cache.get(kunci) as Promise<T>;
  }

  divisi(): Promise<Divisi[]> {
    return this.sekali("divisi", async () =>
      periksa(await this.db.from("divisions").select("id,name,spv_email,position").order("position"), "divisi"));
  }

  anggota(): Promise<Anggota[]> {
    return this.sekali("anggota", async () =>
      periksa(await this.db.from("team_members").select("email,name,role,active"), "daftar anggota"));
  }

  boards(): Promise<Board[]> {
    return this.sekali("boards", async () =>
      periksa(
        await this.db.from("boards").select("id,slug,division_id,name,description,card_label,kind,owner_email,position,features").order("position"),
        "board",
      ));
  }

  kolom(): Promise<Kolom[]> {
    return this.sekali("kolom", async () =>
      periksa(
        await this.db.from("board_columns").select("id,board_id,name,position,status_group,reason_required").order("position"),
        "kolom board",
      ));
  }

  anggotaBoard(): Promise<AnggotaBoard[]> {
    return this.sekali("anggotaBoard", async () =>
      periksa(await this.db.from("board_members").select("board_id,email,access"), "anggota board"));
  }

  // Tim yang bisa dilihat akun ini. Hak akses diambil dari fungsi database yang sama dengan RLS (board_access, can_see_design).
  tim(): Promise<Tim[]> {
    return this.sekali("tim", async () => {
      const [boards, kolom, divisi] = await Promise.all([this.boards(), this.kolom(), this.divisi()]);
      const namaDivisi = new Map(divisi.map((d) => [d.id, d.name]));
      const urutDivisi = new Map(divisi.map((d) => [d.id, d.position]));
      const tim = await Promise.all(
        boards
          .filter((b) => b.kind !== "pribadi")
          .map(async (b): Promise<Tim | null> => {
            let akses: string | null;
            if (b.kind === "desain") {
              const r = await this.db.rpc("can_see_design");
              if (r.error) throw new Error(`Gagal memeriksa akses Desain: ${r.error.message}`);
              if (!r.data) return null;
              const e = await this.db.rpc("can_edit_design");
              akses = e.data ? "edit" : "view";
            } else {
              const r = await this.db.rpc("board_access", { p_board: b.id });
              if (r.error) throw new Error(`Gagal memeriksa akses board ${b.name}: ${r.error.message}`);
              akses = r.data as string | null;
            }
            if (!akses) return null;
            return {
              slug: b.slug,
              nama: b.kind === "desain" ? (b.name || "Desain") : b.name,
              divisi: (b.division_id && namaDivisi.get(b.division_id)) || "",
              divisiId: b.division_id,
              jenis: b.kind === "desain" ? "desain" : "umum",
              akses: akses as Tim["akses"],
              board: b,
              kolom: kolom.filter((c) => c.board_id === b.id).sort((x, y) => x.position - y.position),
            };
          }),
      );
      return tim
        .filter((t): t is Tim => !!t)
        .sort((a, b) =>
          (urutDivisi.get(a.divisiId || "") ?? 99) - (urutDivisi.get(b.divisiId || "") ?? 99) ||
          a.board.position - b.board.position || a.nama.localeCompare(b.nama));
    });
  }

  // Board tugas pribadi "Tanpa board" yang terlihat (milik sendiri; Direksi/Admin/SPV juga milik orang lain sesuai RLS).
  async boardPribadi(): Promise<Board[]> {
    return (await this.boards()).filter((b) => b.kind === "pribadi");
  }

  kartu(): Promise<Kartu[]> {
    return this.sekali("kartu", async () =>
      periksa(await this.db.from("cards").select(KOLOM_KARTU).is("deleted_at", null).limit(5000), "kartu"));
  }

  subtask(): Promise<Subtask[]> {
    return this.sekali("subtask", async () =>
      periksa(await this.db.from("subtasks").select(KOLOM_SUBTASK).order("position").limit(20000), "subtask"));
  }

  // Riwayat kartu (untuk tahap aktif kartu Tertahan dan detail kartu). Hanya kartu yang diminta.
  async riwayatKartu(ids: string[]): Promise<Riwayat[]> {
    if (!ids.length) return [];
    const hasil: Riwayat[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      const potong = ids.slice(i, i + 100);
      hasil.push(...periksa<Riwayat[]>(
        await this.db.from("card_history").select("card_id,action,detail,created_at,actor_name").in("card_id", potong)
          .order("created_at", { ascending: false }).limit(5000),
        "riwayat kartu",
      ));
    }
    return hasil;
  }

  async komentar(cardId: string, batas = 10) {
    return periksa<{ author_name: string; body: string; created_at: string }[]>(
      await this.db.from("card_comments").select("author_name,body,created_at").eq("card_id", cardId)
        .order("created_at", { ascending: false }).limit(batas),
      "komentar",
    );
  }

  async statusBantuan(cardIds: string[]) {
    if (!cardIds.length) return [];
    const r = await this.db.rpc("status_bantuan", { p_cards: cardIds });
    if (r.error) return []; // status bantuan hanya pelengkap; jangan menggagalkan detail kartu
    return (r.data ?? []) as Record<string, unknown>[];
  }

  // Task Desain: semua yang belum Finish + yang selesai 120 hari terakhir. Kosong bila akun tidak boleh melihat Desain (RLS).
  taskDesain(): Promise<TaskDesain[]> {
    return this.sekali("taskDesain", async () => {
      const tim = await this.tim();
      if (!tim.some((t) => t.jenis === "desain")) return [];
      const sejak = `${tambahHari(this.hariIni, -HARI_FINISH)}T00:00:00+07:00`;
      const [aktif, selesai] = await Promise.all([
        this.db.from("tasks").select(KOLOM_TASK).is("deleted_at", null).neq("status", "finish").limit(5000),
        this.db.from("tasks").select(KOLOM_TASK).is("deleted_at", null).eq("status", "finish").gte("finished_at", sejak)
          .order("finished_at", { ascending: false }).limit(2000),
      ]);
      return [...periksa<TaskDesain[]>(aktif, "task Desain"), ...periksa<TaskDesain[]>(selesai, "task Desain selesai")];
    });
  }

  async checklist(taskId: string) {
    return periksa<{ id: string; position: number; text: string; assignee: string | null; done: boolean; done_at: string | null }[]>(
      await this.db.from("task_checklist").select("id,position,text,assignee,done,done_at").eq("task_id", taskId).order("position"),
      "checklist",
    );
  }

  async riwayatTask(taskId: string, batas = 10) {
    return periksa<{ actor_name: string; action: string; changes: unknown; created_at: string }[]>(
      await this.db.from("task_history").select("actor_name,action,changes,created_at").eq("task_id", taskId)
        .order("created_at", { ascending: false }).limit(batas),
      "riwayat task",
    );
  }

  // Kategori (dan subtask bawaannya) satu board.
  async kategori(boardId: string) {
    return periksa<{ name: string; items: { column?: string; title: string }[] | null }[]>(
      await this.db.from("board_templates").select("name,items,position").eq("board_id", boardId).order("position"),
      "kategori board",
    );
  }

  // Hak khusus board Desain: SPV divisinya atau Admin (fungsi database yang sama dengan trigger tasks_before_update).
  async pemimpinDesain(): Promise<boolean> {
    const r = await this.db.rpc("is_design_lead");
    if (r.error) throw new Error(`Gagal memeriksa akses Desain: ${r.error.message}`);
    return !!r.data;
  }

  // Task Desain yang sudah pernah dibuka akun ini (badge "Baru" di aplikasi).
  async taskDibaca(): Promise<Set<string>> {
    const r = periksa<{ task_id: string }[]>(
      await this.db.from("task_reads").select("task_id").eq("member_email", this.saya.email).limit(10000),
      "penanda baca",
    );
    return new Set(r.map((x) => x.task_id));
  }
}
