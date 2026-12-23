// Status bantuan untuk semua kartu yang pernah meminta bantuan (9 Des 2026): dipakai baris "Bantuan …" di kartu board
// dan notifikasi "bantuan selesai". Diambil ulang saat kartu berubah dan tiap 60 detik selama tab terlihat
// (status task Desain tidak ikut Realtime board).
import { useEffect, useMemo, useState } from "react";
import { helpStatus } from "./boardStore";

export function useHelpStatus(cards) {
  const ids = useMemo(() => cards.filter((c) => c.history.some((h) => h.action === "bantuan_diminta")).map((c) => c.id), [cards]);
  const key = ids.join(",") + "|" + cards.reduce((n, c) => n + c.history.length, 0);
  const [list, setList] = useState([]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") setTick((n) => n + 1); }, 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    let alive = true;
    if (!ids.length) { setList([]); return undefined; }
    helpStatus(ids).then((l) => alive && setList(l)).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);
  const byCard = useMemo(() => {
    const m = {};
    list.forEach((h) => { (m[h.cardId] = m[h.cardId] || []).push(h); });
    return m;
  }, [list]);
  return { list, byCard };
}
