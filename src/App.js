// Routing aplikasi. Struktur link: lihat CLAUDE.md ("Struktur link").

import React, { useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import RequestPage from "./pages/RequestPage";
import TeamLayout from "./pages/team/TeamLayout";
import BoardPage from "./pages/team/BoardPage";
import AnalyticsPage from "./pages/team/AnalyticsPage";
import AuditPage from "./pages/team/AuditPage";
import MembersPage from "./pages/team/MembersPage";
import DivisionsPage from "./pages/admin/DivisionsPage";
import BoardSettingsPage from "./pages/admin/BoardSettingsPage";
import DashboardPage from "./pages/team/DashboardPage";
import DevelopmentPage from "./pages/prodev/DevelopmentPage";
import ProdevAnalyticsPage from "./pages/prodev/ProdevAnalyticsPage";
import AllTeamsPage from "./pages/team/AllTeamsPage";
import BoardPage2 from "./pages/board/BoardPage";
import MyTasksPage from "./pages/board/MyTasksPage";

// Link lama berbasis hash ("/#/request") sudah tersebar; alihkan ke path baru.
function LegacyHashRedirect() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    // "#access_token=…" milik login Google (Supabase), bukan link lama.
    if (hash.startsWith("#/")) navigate(hash.slice(1), { replace: true });
  }, [hash, navigate]);
  return null;
}

export default function App() {
  return (
    <>
      <LegacyHashRedirect />
      <Routes>
        <Route path="/" element={<RequestPage />} />
        <Route path="/request" element={<Navigate to="/" replace />} />
        <Route path="/tim" element={<TeamLayout />}>
          <Route index element={<BoardPage />} />
          <Route path="task/:id" element={<BoardPage />} />
          <Route path="analitik" element={<AnalyticsPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="anggota" element={<MembersPage />} />
          <Route path="divisi" element={<DivisionsPage />} />
          <Route path="atur-board" element={<BoardSettingsPage />} />
          <Route path="atur-board/:slug" element={<BoardSettingsPage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="kanban-semua" element={<AllTeamsPage />} />
          <Route path="tugas" element={<MyTasksPage />} />
          <Route path="board/:slug" element={<BoardPage2 />} />
          <Route path="board/:slug/kartu/:cardId" element={<BoardPage2 />} />
          <Route path="analitik-prodev" element={<ProdevAnalyticsPage />} />
          <Route path="pengembangan" element={<DevelopmentPage />} />
          <Route path="pengembangan/:id" element={<DevelopmentPage />} />
          {/* Katalog produk dihapus (8 Des 2026); link lama dialihkan ke Pengembangan. */}
          <Route path="katalog/*" element={<Navigate to="/tim/pengembangan" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
