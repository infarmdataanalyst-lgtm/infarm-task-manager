import { useCallback, useEffect, useState } from "react";
import { loadCatalog, subscribe } from "./catalogStore";

// Katalog (produk + SKU) dan SKU yang masih di Pengembangan, ikut berubah otomatis. Pola sama dengan useProdev().
export function useCatalog() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    loadCatalog()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (!alive) return;
        setData((prev) => prev || { products: [], drafts: [] });
        setError(e?.message || "Katalog gagal dimuat.");
      });
    const unsubscribe = subscribe((d) => {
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
  return { products: data?.products || [], drafts: data?.drafts || [], loading: data === null, error, retry };
}
