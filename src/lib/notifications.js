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
export function buildNotifications({ cards, boards, me, readAt, help = [] }) {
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
      push(card, { id: `c-${m.id}`, kind: "komentar", actor: m.authorName, text: "berkomentar di kartu yang kamu ikuti", quote: m.body, createdAt: m.createdAt });
    }
    for (const h of card.history) {
      if (h.actorName === me.name) continue;
      const d = h.detail || {};
      if (h.action === "dipindah") push(card, { id: `h-${h.id}`, kind: "pindah", actor: h.actorName, text: `memindah kartu ke ${d.to}${d.reason ? ` (alasan: ${d.reason})` : ""}`, createdAt: h.createdAt });
      else if (h.action === "ditutup") push(card, { id: `h-${h.id}`, kind: "tutup", actor: h.actorName, text: `menutup kartu (${d.reason || d.kind})`, createdAt: h.createdAt });
      else if (h.action === "dibuka_lagi") push(card, { id: `h-${h.id}`, kind: "pindah", actor: h.actorName, text: "membuka lagi kartu", createdAt: h.createdAt });
      else if ((h.action === "subtask_ditambah" || h.action === "subtask_diubah") && d.pic === me.name && (!d.before || d.before.pic !== me.name))
        push(card, { id: `h-${h.id}`, kind: "pic", actor: h.actorName, text: `menjadikanmu PIC subtask "${d.title}"${d.due ? ` · deadline ${new Date(`${d.due}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}` : ""}`, createdAt: h.createdAt });
      else if (h.action === "diubah" && (d.changes || []).some((c) => c.field === "pic" && c.after === me.name))
        push(card, { id: `h-${h.id}`, kind: "pic", actor: h.actorName, text: "menjadikanmu PIC kartu", createdAt: h.createdAt });
    }
  }
  for (const h of help) {
    const card = cards.find((c) => c.id === h.cardId);
    if (!card || h.group !== "selesai" || !h.finishedAt) continue;
    const n = h.resultLinks?.length || 0;
    push(card, { id: `b-${h.id}`, kind: "bantuan", actor: h.targetName || "Tim lain", text: `menyelesaikan bantuan "${h.title}"${n ? ` · ${n} link hasil` : ""}`, quote: h.resultNote || null, createdAt: h.finishedAt });
  }
  return out.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
