import { useCallback, useEffect, useMemo, useState } from "react";
import { loadBoards, peekBoards, subscribeBoards } from "./boardStore";

// Board umum + kartu + pembaruan otomatis (Realtime / tab lain). Pola sama dengan useProdev().
export function useBoards() {
  // Mulai dari cache bila sudah ada: tanpa ini setiap halaman tampil kosong satu kali lalu melompat (9 Des 2026).
  const [data, setData] = useState(() => peekBoards());
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    loadBoards()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (!alive) return;
        setData((prev) => prev || { divisions: [], boards: [], cards: [] });
        setError(e?.message || "Board gagal dimuat.");
      });
    const unsubscribe = subscribeBoards((d) => {
      if (!alive) return;
      setData(d);
      setError(null);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // 10 Des 2026: board salinan "Desain (uji coba)" (slug desain-uji, kartu salinan task) tidak dipakai lagi; uji coba Desain kini
  // tampilan baru atas data task Desain yang sama (/tim/desain-uji). Board salinan disembunyikan dari semua halaman.
  // 11 Des 2026: board pribadi (tugas pribadi satu akun) bukan tim: tidak ikut di boards/cards (menu Kanban, Dashboard, Atur board, notifikasi),
  // tersedia terpisah di privateBoards/privateCards dan allBoards/allCards (Tugas saya, halaman board, kinerja pegawai).
  const shown = useMemo(() => {
    const hidden = new Set((data?.boards || []).filter((b) => b.slug === "desain-uji").map((b) => b.id));
    const allBoards = (data?.boards || []).filter((b) => !hidden.has(b.id));
    const allCards = (data?.cards || []).filter((c) => !hidden.has(c.boardId));
    const priv = new Set(allBoards.filter((b) => b.kind === "pribadi").map((b) => b.id));
    return {
      allBoards, allCards,
      // 12 Des 2026: tugas pribadi di board tim (cards.private_owner) juga bukan bagian angka tim; hanya allCards/privateCards.
      boards: allBoards.filter((b) => !priv.has(b.id)), cards: allCards.filter((c) => !priv.has(c.boardId) && !c.privateOwner),
      privateBoards: allBoards.filter((b) => priv.has(b.id)), privateCards: allCards.filter((c) => priv.has(c.boardId) || c.privateOwner),
    };
  }, [data]);
  return {
    divisions: data?.divisions || [],
    boards: shown.boards,
    cards: shown.cards,
    privateBoards: shown.privateBoards,
    privateCards: shown.privateCards,
    allBoards: shown.allBoards,
    allCards: shown.allCards,
    loading: data === null,
    error,
    retry,
  };
}
