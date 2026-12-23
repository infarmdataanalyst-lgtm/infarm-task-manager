# Membuat data dummy board Tim Prodev (8 Des 2026):
#   supabase/board-prodev-dummy.sql  (jalankan sekali di Supabase dev)
#   src/data/boardDummy.js           (mode uji coba / localStorage)
# Tanggal relatif terhadap "hari ini" saat data dijalankan. Jalankan: python3 supabase/tools/gen-dummy-prodev.py
import json, os, uuid

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
COLS = ["Usulan", "Riset", "Vendor & sampling", "Uji & izin", "Persiapan launching", "Tertahan", "Launching"]
TPL = {
    "Fertilizer": [("Riset", "Kumpulkan kebutuhan dari Sales"), ("Riset", "Bandingkan 5 produk kompetitor"), ("Vendor & sampling", "Hubungi 3 maklon"), ("Vendor & sampling", "Bandingkan MOQ dan harga"), ("Vendor & sampling", "Terima dan cek sample"), ("Uji & izin", "Uji aplikasi di tanaman"), ("Uji & izin", "Cek endapan setelah 2 minggu"), ("Uji & izin", "Daftar izin edar Kementan"), ("Persiapan launching", "Brief label ke Tim Desain"), ("Persiapan launching", "Produksi batch pertama"), ("Persiapan launching", "Isi SKU dan umumkan ke Sales")],
    "Benih BCA": [("Riset", "Pilih varietas"), ("Vendor & sampling", "Kontrak dengan penangkar"), ("Uji & izin", "Uji tanam di 2 lokasi"), ("Uji & izin", "Catat daya kecambah"), ("Uji & izin", "Lengkapi dokumen pelepasan varietas"), ("Persiapan launching", "Desain sachet ke Tim Desain"), ("Persiapan launching", "Isi SKU dan umumkan ke Sales")],
    "Pot & Polybag": [("Riset", "Kumpulkan keluhan produk lama"), ("Vendor & sampling", "Survei 2 pabrik"), ("Vendor & sampling", "Uji ketebalan sample"), ("Uji & izin", "Uji jemur 14 hari"), ("Persiapan launching", "Tentukan isi per pak"), ("Persiapan launching", "Isi SKU dan umumkan ke Sales")],
    "Media Tanam": [("Riset", "Cek permintaan di marketplace"), ("Vendor & sampling", "Minta penawaran 2 supplier"), ("Vendor & sampling", "Cek kadar EC"), ("Uji & izin", "Uji kembang blok"), ("Persiapan launching", "Isi SKU dan umumkan ke Sales")],
    "Garden Tools": [("Riset", "Bandingkan produk kompetitor"), ("Vendor & sampling", "Minta sample 2 pemasok"), ("Uji & izin", "Uji ketahanan"), ("Persiapan launching", "Foto produk ke Tim Desain"), ("Persiapan launching", "Isi SKU dan umumkan ke Sales")],
}
P1, P2 = "Prodev 1", "Prodev 2"
# (judul, kategori, PIC, diminta, [(kolom, hari)], target (hari dari sekarang), extra)
# Kolom terakhir di path = kolom sekarang; hari = lama di kolom itu (untuk kolom sekarang: sudah berapa hari).
PRODUCTS = [
    ("Pupuk Organik Cair 1 L", "Fertilizer", P1, "Sales", [("Usulan", 3), ("Riset", 10), ("Vendor & sampling", 12)], 83, {"overdue": 1, "desc": "POC kemasan 1 L untuk tanaman sayur dan buah, harga di bawah kompetitor.", "comments": [("Sales 1", "Pelanggan toko tani minta juga ukuran 500 ml.", 0.05), (P1, "Noted, saya tanyakan MOQ 500 ml sekalian ke maklon.", 0.02)], "help": ("desain", "Label kemasan Pupuk Organik Cair 1 L", "Ukuran 10x14 cm. Komposisi dan nomor izin menyusul.", 12)}),
    ("Polybag Premium 40x40", "Pot & Polybag", P2, "Sales", [("Usulan", 2), ("Riset", 8), ("Vendor & sampling", 15)], 43, {"desc": "Polybag lebih tebal (0,15 mm) dan tahan UV untuk tanaman buah."}),
    ("Cocopeat Blok 5 kg", "Media Tanam", P2, "Sales", [("Usulan", 4), ("Riset", 6), ("Vendor & sampling", 7)], 64, {}),
    ("Benih Tomat Cherry", "Benih BCA", P1, "Marketing", [("Usulan", 5), ("Riset", 11)], 69, {"comments": [("Marketing 1", "Bisa launching sebelum Ramadan? Kami siapkan kampanye.", 1)]}),
    ("Benih Selada Keriting", "Benih BCA", P1, "Sales", [("Usulan", 2), ("Riset", 9), ("Vendor & sampling", 14), ("Uji & izin", 15)], 55, {}),
    ("Fungisida Organik 500 ml", "Fertilizer", P2, "Sales", [("Usulan", 3), ("Riset", 12), ("Vendor & sampling", 20), ("Uji & izin", 26)], 97, {"overdue": 1}),
    ("Nutrisi AB Mix 1 L", "Fertilizer", P1, "Sales", [("Usulan", 2), ("Riset", 7), ("Vendor & sampling", 18), ("Uji & izin", 25), ("Persiapan launching", 6)], 12, {"comments": [("Sales 1", "Sudah ada 3 toko yang tanya stok, kabari begitu siap ya.", 2)]}),
    ("Pupuk Hayati Cair 1 L", "Fertilizer", P2, "Sales", [("Usulan", 3)], 190, {"desc": "Usulan dari Sales: pupuk hayati untuk lahan sawah."}),
    ("Pot Gantung Anyaman", "Pot & Polybag", P2, "Marketing", [("Usulan", 9)], 150, {}),
    ("Gunting Dahan Premium", "Garden Tools", P2, "Sales", [("Usulan", 4), ("Riset", 5)], 83, {}),
    ("Benih Cabai Hibrida", "Benih BCA", P1, "Sales", [("Usulan", 3), ("Riset", 10), ("Vendor & sampling", 20), ("Uji & izin", 30), ("Tertahan", 34)], 175, {"hold": "Menunggu dokumen pelepasan varietas dari Kementan."}),
    ("Herbisida Selektif 1 L", "Fertilizer", P2, "Sales", [("Usulan", 2), ("Riset", 8), ("Vendor & sampling", 21), ("Uji & izin", 20), ("Tertahan", 39)], 114, {"hold": "Izin pestisida masih diproses di Kementan."}),
    ("Media Tanam Kaktus 1 kg", "Media Tanam", P1, "Marketing", [("Usulan", 2), ("Riset", 7), ("Vendor & sampling", 14), ("Uji & izin", 10), ("Persiapan launching", 8), ("Launching", 10)], -8, {}),
    ("Polybag 30x30 Isi 10", "Pot & Polybag", P2, "Sales", [("Usulan", 3), ("Riset", 6), ("Vendor & sampling", 12), ("Uji & izin", 14), ("Persiapan launching", 9), ("Launching", 18)], -24, {}),
    ("Benih Bayam Merah", "Benih BCA", P1, "Sales", [("Usulan", 2), ("Riset", 9), ("Vendor & sampling", 15), ("Uji & izin", 21), ("Persiapan launching", 7), ("Launching", 55)], -50, {}),
    ("Pupuk Cair Rumput Laut", "Fertilizer", P2, "Marketing", [("Usulan", 3), ("Riset", 10), ("Vendor & sampling", 15)], 60, {"closed": ("dihentikan", "Harga pokok terlalu tinggi dibanding produk di pasar.", 20)}),
    ("Lampu Tanam LED 20 W", "Garden Tools", P1, "Sales", [("Usulan", 2), ("Riset", 8), ("Vendor & sampling", 12), ("Uji & izin", 18), ("Persiapan launching", 10)], 10, {"closed": ("gagal", "Sertifikasi SNI tidak lolos.", 40)}),
]

def plan():
    cards = []
    for i, (title, cat, pic, req, path, target, ex) in enumerate(PRODUCTS):
        cid = str(uuid.UUID(int=0x5eed0000000000000000000000000000 + i + 1))
        closed = ex.get("closed")
        end = closed[2] if closed else 0           # kartu tertutup: berhenti bergerak sejak hari itu
        total = sum(d for _, d in path)
        start = end + total                       # hari lalu saat kartu dibuat
        t = start
        moves, entered = [], {}
        for j, (col, d) in enumerate(path):
            entered[col] = t
            if j:
                moves.append({"from": path[j - 1][0], "to": col, "ago": t, "reason": ex.get("hold") if col == "Tertahan" else None})
            t -= d
        cur = path[-1][0]
        # kolom "tahap terakhir" yang dicapai (untuk Tertahan: kolom sebelum Tertahan)
        reached = [c for c, _ in path if c not in ("Tertahan",)]
        last_stage = reached[-1]
        order = [c for c in COLS if c not in ("Usulan", "Tertahan", "Launching")]
        subs = []
        other = P2 if pic == P1 else P1
        overdue_left = ex.get("overdue", 0)
        for k, (col, st) in enumerate(TPL[cat]):
            ci = order.index(col)
            li = order.index(last_stage) if last_stage in order else (len(order) if last_stage == "Launching" else -1)
            who = pic if k % 3 != 2 else other
            if cur == "Launching" or ci < li:
                done = True
                d_ago = entered.get(col, entered.get(last_stage, start)) - 2 if col in entered else start - 3
                due = -max(1, d_ago - 1)
                done_ago = max(end + 1, d_ago)
            elif ci == li and cur not in ("Tertahan",) and not closed:
                idx = [x for x in TPL[cat] if x[0] == col].index((col, st))
                done = idx == 0 and len([x for x in TPL[cat] if x[0] == col]) > 1
                done_ago = max(1, entered[col] - 3) if done else None
                if done:
                    due = -max(1, entered[col] - 4)
                elif overdue_left:
                    due, overdue_left = -2, overdue_left - 1
                else:
                    due = 1 + idx * 4
            elif ci == li:
                done, done_ago, due = False, None, (-5 if closed else 7 + k)
            else:
                done, done_ago = False, None
                due = 10 + (ci - li) * 14 + k
            subs.append({"id": str(uuid.UUID(int=0x5eed0001000000000000000000000000 + i * 100 + k)), "column": col, "title": st, "pic": who, "due": due, "done": done, "doneAgo": done_ago if done else None, "pos": k + 1})
        comments = [{"name": n, "body": b, "ago": a} for n, b, a in ex.get("comments", [])]
        help_ = None
        if ex.get("help"):
            tgt, ht, hd, hdue = ex["help"]
            help_ = {"id": str(uuid.UUID(int=0x5eed0002000000000000000000000000 + i)), "task": str(uuid.UUID(int=0x5eed0003000000000000000000000000 + i)), "target": tgt, "title": ht, "detail": hd, "due": hdue, "ago": 1}
        cards.append({"id": cid, "title": title, "category": cat, "pic": pic, "requestedBy": req, "description": ex.get("desc", ""), "target": target,
                      "column": cur, "createdAgo": start, "columnSinceAgo": entered[cur], "hold": ex.get("hold"), "moves": moves,
                      "closed": closed[0] if closed else None, "closedReason": closed[1] if closed else None, "closedAgo": closed[2] if closed else None,
                      "subtasks": subs, "comments": comments, "help": help_, "position": i + 1})
    return cards

def ts(days):
    return f"now() - interval '{days * 24:.2f} hours'"

def q(s):
    return "null" if s is None else "'" + str(s).replace("'", "''") + "'"

def col(name):
    return f"(select id from public.board_columns where board_id = (select id from public.boards where slug = 'prodev') and name = {q(name)})"

def sql(cards):
    out = ["-- Data dummy board Tim Prodev (dibuat otomatis oleh supabase/tools/gen-dummy-prodev.py). Jalankan SEKALI di Supabase DEV,",
           "-- setelah supabase/schema.sql. Tanggal relatif terhadap saat dijalankan. PIC memakai nama 'Prodev 1' dan 'Prodev 2':",
           "-- samakan dengan nama anggota Prodev di halaman Anggota (atau ganti teks di file ini sebelum dijalankan).",
           "-- Menghapus data dummy: lihat bagian paling bawah file ini.",
           "begin;",
           "alter table public.cards disable trigger cards_before, disable trigger cards_after;" if False else "alter table public.cards disable trigger cards_before;",
           "alter table public.cards disable trigger cards_after;",
           "alter table public.subtasks disable trigger subtasks_before;",
           "alter table public.subtasks disable trigger subtasks_after;",
           "alter table public.card_comments disable trigger card_comments_before;",
           ""]
    for c in cards:
        out.append(f"-- {c['title']}")
        out.append("insert into public.cards (id, board_id, column_id, title, description, category, requested_by, pic, target_date, position, column_since, hold_reason, closed, closed_reason, closed_at, created_by, created_at, updated_at) values ("
                   f"'{c['id']}', (select id from public.boards where slug = 'prodev'), {col(c['column'])}, {q(c['title'])}, {q(c['description'])}, {q(c['category'])}, {q(c['requestedBy'])}, {q(c['pic'])}, "
                   f"(current_date + {c['target']}), {c['position']}, {ts(c['columnSinceAgo'])}, {q(c['hold'])}, {q(c['closed'])}, {q(c['closedReason'])}, {ts(c['closedAgo']) if c['closed'] else 'null'}, "
                   f"'dummy@infarm.test', {ts(c['createdAgo'])}, {ts(min(c['columnSinceAgo'], c['closedAgo'] or 99))}) on conflict (id) do nothing;")
        hist = [f"('{c['id']}'::uuid, 'dummy@infarm.test', {q(c['pic'])}, 'dibuat', jsonb_build_object('column', 'Usulan'), {ts(c['createdAgo'])})"]
        for m in c["moves"]:
            hist.append(f"('{c['id']}'::uuid, 'dummy@infarm.test', {q(c['pic'])}, 'dipindah', jsonb_build_object('from', {q(m['from'])}, 'to', {q(m['to'])}, 'from_id', {col(m['from'])}, 'to_id', {col(m['to'])}, 'reason', {q(m['reason'])}), {ts(m['ago'])})")
        for s in c["subtasks"]:
            out.append(f"insert into public.subtasks (id, card_id, column_id, title, pic, due_date, done, done_at, position, created_at) values ('{s['id']}', '{c['id']}', {col(s['column'])}, {q(s['title'])}, {q(s['pic'])}, (current_date + {s['due']}), {str(s['done']).lower()}, {ts(s['doneAgo']) if s['done'] else 'null'}, {s['pos']}, {ts(c['createdAgo'])}) on conflict (id) do nothing;")
            if s["done"]:
                hist.append(f"('{c['id']}'::uuid, 'dummy@infarm.test', {q(s['pic'])}, 'subtask_selesai', jsonb_build_object('title', {q(s['title'])}, 'pic', {q(s['pic'])}, 'due', (current_date + {s['due']})), {ts(s['doneAgo'])})")
        if c["closed"]:
            hist.append(f"('{c['id']}'::uuid, 'dummy@infarm.test', {q(c['pic'])}, 'ditutup', jsonb_build_object('kind', {q(c['closed'])}, 'reason', {q(c['closedReason'])}), {ts(c['closedAgo'])})")
        for m in c["comments"]:
            out.append(f"insert into public.card_comments (card_id, author_email, author_name, body, created_at) values ('{c['id']}', 'dummy@infarm.test', {q(m['name'])}, {q(m['body'])}, {ts(m['ago'])});")
        if c["help"]:
            h = c["help"]
            out.append(f"insert into public.tasks (id, title, category, division, requester_name, description, due_date) values ('{h['task']}', {q(h['title'])}, 'Lainnya', 'Product Development', {q(c['pic'])}, {q('[Bantuan untuk Tim Prodev · ' + c['title'] + '] ' + h['detail'])}, (current_date + {h['due']})) on conflict (id) do nothing;")
            out.append(f"insert into public.card_help (id, card_id, target, target_task, title, due_date, created_by, created_by_name, created_at) values ('{h['id']}', '{c['id']}', 'desain', '{h['task']}', {q(h['title'])}, (current_date + {h['due']}), 'dummy@infarm.test', {q(c['pic'])}, {ts(h['ago'])}) on conflict (id) do nothing;")
            hist.append(f"('{c['id']}'::uuid, 'dummy@infarm.test', {q(c['pic'])}, 'bantuan_diminta', jsonb_build_object('target', 'desain', 'title', {q(h['title'])}), {ts(h['ago'])})")
        out.append(f"insert into public.card_history (card_id, actor_email, actor_name, action, detail, created_at) select * from (values {', '.join(hist)}) v where not exists (select 1 from public.card_history where card_id = '{c['id']}');")
        out.append("")
    out += ["alter table public.cards enable trigger cards_before;", "alter table public.cards enable trigger cards_after;",
            "alter table public.subtasks enable trigger subtasks_before;", "alter table public.subtasks enable trigger subtasks_after;",
            "alter table public.card_comments enable trigger card_comments_before;", "commit;", "",
            "-- ─── Menghapus semua data dummy (jalankan bila perlu) ───────────",
            "-- delete from public.card_help where card_id in (select id from public.cards where created_by = 'dummy@infarm.test');",
            "-- delete from public.tasks where id::text like '5eed0003-%';",
            "-- delete from public.cards where created_by = 'dummy@infarm.test';"]
    return "\n".join(out) + "\n"

cards = plan()
open(os.path.join(ROOT, "supabase", "board-prodev-dummy.sql"), "w").write(sql(cards))
open(os.path.join(ROOT, "src", "data", "boardDummy.js"), "w").write(
    "// Data dummy board Tim Prodev untuk mode uji coba (dibuat otomatis oleh supabase/tools/gen-dummy-prodev.py).\n"
    "// Angka *Ago/due/target = hari relatif terhadap saat data dibuat di browser.\n"
    "export const DUMMY_TEMPLATES = " + json.dumps({k: [{"column": c, "title": t} for c, t in v] for k, v in TPL.items()}, ensure_ascii=False) + ";\n"
    "export const DUMMY_PRODEV = " + json.dumps(cards, ensure_ascii=False, indent=1) + ";\n")
print(len(cards), "kartu")
