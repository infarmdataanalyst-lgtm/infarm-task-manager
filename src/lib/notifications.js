// Notifikasi (9 Des 2026): disusun dari kartu yang sudah dimuat (komentar + riwayat) dan status bantuan.
// Hanya yang menyangkut akun ini: kartu yang dia ikuti (PIC kartu/subtask, pembuat, tamu yang diundang, pernah berkomentar,
// atau meminta bantuan dari kartu itu), dan bukan perbuatannya sendiri. "Belum dibaca" = lebih baru dari waktu terakhir
// kartu itu dibuka akun ini (card_reads).

const DAYS = 30;

export function followsCard(card, me) {
  if (!me) return false;
  return card.pic === me.name
    || card.createdBy === me.email
    || (card.guests || []).includes(me.email)
    || card.subtasks.some((s) => s.pic === me.name)
    || card.comments.some((m) => m.authorEmail === me.email || m.authorName === me.name)
    || card.history.some((h) => h.action === "bantuan_diminta" && h.actorName === me.name);
}

// Komentar orang lain yang belum dibaca di kartu ini.
export function unreadComments(card, me, readAt) {
  if (!me || !readAt || !followsCard(card, me)) return [];
  const t = new Date(readAt);
  return card.comments.filter((m) => m.authorEmail !== me.email && m.authorName !== me.name && new Date(m.createdAt) > t);
}

// [{ id, kind, actor, text, quote, card, board, createdAt, unread }], terbaru dulu.
export function buildNotifications({ cards, boards, me, readAt, help = [], requests = [], isNewTask = () => false }) {
  if (!me) return [];
  const since = Date.now() - DAYS * 864e5;
  const boardOf = (c) => boards.find((b) => b.id === c.boardId);
  const out = [];
  const push = (card, n) => {
    if (new Date(n.createdAt).getTime() < since) return;
    const r = readAt(card.id);
    out.push({ ...n, card, board: boardOf(card), unread: !r || new Date(n.createdAt) > new Date(r) });
  };
  for (const card of cards) {
    if (card.deletedAt || !followsCard(card, me)) continue;
    for (const m of card.comments) {
      if (m.authorEmail === me.email || m.authorName === me.name) continue;
      push(card, { id: `c-${m.id}`, kind: "komentar", actor: m.authorName, text: "berkomentar di kartu yang Anda ikuti", quote: m.body, createdAt: m.createdAt });
    }
    for (const h of card.history) {
      if (h.actorName === me.name) continue;
      const d = h.detail || {};
      if (h.action === "dipindah") push(card, { id: `h-${h.id}`, kind: "pindah", actor: h.actorName, text: `memindahkan kartu ke ${d.to}${d.reason ? ` (alasan: ${d.reason})` : ""}`, createdAt: h.createdAt });
      else if (h.action === "ditutup") push(card, { id: `h-${h.id}`, kind: "tutup", actor: h.actorName, text: `menutup kartu (${d.reason || d.kind})`, createdAt: h.createdAt });
      else if (h.action === "dibuka_lagi") push(card, { id: `h-${h.id}`, kind: "pindah", actor: h.actorName, text: "membuka lagi kartu", createdAt: h.createdAt });
      else if ((h.action === "subtask_ditambah" || h.action === "subtask_diubah") && d.pic === me.name && (!d.before || d.before.pic !== me.name))
        push(card, { id: `h-${h.id}`, kind: "pic", actor: h.actorName, text: `menjadikan Anda PIC subtask "${d.title}"${d.due ? ` · deadline ${new Date(`${d.due}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}` : ""}`, createdAt: h.createdAt });
      else if (h.action === "diubah" && (d.changes || []).some((c) => c.field === "pic" && c.after === me.name))
        push(card, { id: `h-${h.id}`, kind: "pic", actor: h.actorName, text: "menjadikan Anda PIC kartu", createdAt: h.createdAt });
    }
  }
  for (const h of help) {
    const card = cards.find((c) => c.id === h.cardId);
    if (!card || h.group !== "selesai" || !h.finishedAt) continue;
    const n = h.resultLinks?.length || 0;
    push(card, { id: `b-${h.id}`, kind: "bantuan", actor: h.targetName || "Tim lain", text: `menyelesaikan bantuan "${h.title}"${n ? ` · ${n} link hasil` : ""}`, quote: h.resultNote || null, createdAt: h.finishedAt });
  }
  // Request desain baru (12 Des 2026, 16.1): menggantikan banner hijau. Belum dibaca = task masih di Request dan belum pernah dibuka akun ini.
  for (const t of requests) {
    if (new Date(t.createdAt).getTime() < since) continue;
    out.push({ id: `r-${t.id}`, kind: "request", actor: t.requesterName || "Requester", text: `mengirim request desain${t.division ? ` (${t.division})` : ""}`,
      quote: t.dueDate ? `Deadline ${new Date(`${t.dueDate}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}` : null,
      card: { id: t.id, title: t.title }, board: { name: "Desain" }, createdAt: t.createdAt, unread: isNewTask(t) });
  }
  return groupByCard(out).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

// Banyak tugas (16.9): komentar dan penugasan PIC di kartu yang sama digabung menjadi satu baris
// ("5 komentar baru dari Prodev 2, Ainur, +1"), dengan waktu terbaru. Baris gabungan belum dibaca bila salah satunya belum.
function groupByCard(list) {
  const keep = [];
  const groups = new Map();
  for (const n of list) {
    if (n.kind !== "komentar" && n.kind !== "pic") { keep.push(n); continue; }
    const key = `${n.kind}|${n.card.id}|${n.unread ? 1 : 0}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(n);
  }
  for (const g of groups.values()) {
    if (g.length === 1) { keep.push(g[0]); continue; }
    g.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const actors = [...new Set(g.map((n) => n.actor || "Seseorang"))];
    const who = actors.length > 2 ? `${actors.slice(0, 2).join(", ")}, +${actors.length - 2}` : actors.join(" dan ");
    const text = g[0].kind === "komentar"
      ? `menulis ${g.length} komentar ${g[0].unread ? "baru " : ""}di kartu yang Anda ikuti`
      : `menjadikan Anda PIC di ${g.length} tempat pada kartu ini`;
    keep.push({ ...g[0], id: `${g[0].id}-g${g.length}`, actor: who, text, count: g.length });
  }
  return keep;
}
