import { useCallback, useEffect, useState } from "react";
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
  return {
    divisions: data?.divisions || [],
    boards: data?.boards || [],
    cards: data?.cards || [],
    loading: data === null,
    error,
    retry,
  };
}
