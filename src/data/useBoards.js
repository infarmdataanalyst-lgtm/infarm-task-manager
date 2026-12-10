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
  const shown = useMemo(() => {
    const hidden = new Set((data?.boards || []).filter((b) => b.slug === "desain-uji").map((b) => b.id));
    return { boards: (data?.boards || []).filter((b) => !hidden.has(b.id)), cards: (data?.cards || []).filter((c) => !hidden.has(c.boardId)) };
  }, [data]);
  return {
    divisions: data?.divisions || [],
    boards: shown.boards,
    cards: shown.cards,
    loading: data === null,
    error,
    retry,
  };
}
