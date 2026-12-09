// Penanda "sudah dibaca" kartu per akun (9 Des 2026), dipakai bersama oleh lonceng notifikasi, kartu board, dan pop-up kartu.
// Satu salinan di memori untuk semua komponen; perubahan langsung terlihat di semua tempat.
import { useCallback, useEffect, useState } from "react";
import { listCardReads, markCardsRead } from "./boardStore";

let state = { email: null, map: null, since: null };
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(state));

// Notifikasi sebelum akun ini pertama kali memakai fitur ini dianggap sudah dibaca (3 hari ke belakang tetap tampil).
function sinceFor(email) {
  const key = `infarm_notif_since_${email}`;
  try {
    let v = localStorage.getItem(key);
    if (!v) {
      v = new Date(Date.now() - 3 * 864e5).toISOString();
      localStorage.setItem(key, v);
    }
    return v;
  } catch {
    return new Date(Date.now() - 3 * 864e5).toISOString();
  }
}

function load(email) {
  if (!email || state.email === email) return;
  state = { email, map: null, since: sinceFor(email) };
  emit();
  listCardReads(email)
    .then((rows) => {
      if (state.email !== email) return;
      state = { ...state, map: Object.fromEntries(rows.map((r) => [r.cardId, r.readAt])) };
      emit();
    })
    .catch(() => {
      if (state.email !== email) return;
      state = { ...state, map: {} };
      emit();
    });
}

export function useCardReads(email) {
  const [snap, setSnap] = useState(state);
  useEffect(() => {
    listeners.add(setSnap);
    load(email);
    setSnap(state);
    return () => listeners.delete(setSnap);
  }, [email]);
  // Batas "belum dibaca" untuk satu kartu: waktu terakhir dibuka, atau awal pemakaian fitur.
  const readAt = useCallback((cardId) => {
    const r = snap.map?.[cardId];
    if (!r) return snap.since;
    return snap.since && new Date(snap.since) > new Date(r) ? snap.since : r;
  }, [snap]);
  const mark = useCallback(async (ids) => {
    const list = (Array.isArray(ids) ? ids : [ids]).filter(Boolean);
    if (!list.length || !state.email) return;
    const now = new Date().toISOString();
    state = { ...state, map: { ...(state.map || {}), ...Object.fromEntries(list.map((id) => [id, now])) } };
    emit();
    try {
      await markCardsRead(list, state.email);
    } catch {
      // Penanda baca hanya pelengkap; gagal simpan tidak mengganggu pekerjaan.
    }
  }, []);
  return { ready: !!snap.map, readAt, mark };
}
