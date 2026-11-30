import { useCallback, useEffect, useState } from "react";
import { listProjects, subscribe } from "./prodevStore";

// Daftar produk Pengembangan + pembaruan otomatis (Realtime / tab lain). Pola sama dengan useTasks().
export function useProdev() {
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    listProjects()
      .then((list) => {
        if (!alive) return;
        setProjects(list);
        setError(null);
      })
      .catch((e) => {
        if (!alive) return;
        setProjects((prev) => prev || []);
        setError(e?.message || "Daftar produk gagal dimuat.");
      });
    const unsubscribe = subscribe((list) => {
      if (!alive) return;
      setProjects(list);
      setError(null);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { projects: projects || [], loading: projects === null, error, retry };
}
