import { useCallback, useEffect, useState } from "react";
import { loadBoards, subscribeBoards } from "./boardStore";

// Board umum + kartu + pembaruan otomatis (Realtime / tab lain). Pola sama dengan useProdev().
export function useBoards() {
  const [data, setData] = useState(null);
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
