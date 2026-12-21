// Routing aplikasi. Struktur link: lihat CLAUDE.md ("Struktur link").

import React, { useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import RequestPage from "./pages/RequestPage";
import HoverTip from "./components/HoverTip";
import TeamLayout from "./pages/team/TeamLayout";
import BoardPage from "./pages/team/BoardPage";
import AuditPage from "./pages/team/AuditPage";
import MembersPage from "./pages/team/MembersPage";
import DivisionsPage from "./pages/admin/DivisionsPage";
import BoardSettingsPage from "./pages/admin/BoardSettingsPage";
import DashboardPage from "./pages/team/DashboardPage";
import PersonPage from "./pages/team/PersonPage";
import DivisionPage from "./pages/team/DivisionPage";
import TeamSummaryPage from "./pages/team/TeamSummaryPage";
import AllTeamsPage from "./pages/team/AllTeamsPage";
import BoardPage2 from "./pages/board/BoardPage";
import MyTasksPage from "./pages/board/MyTasksPage";
import HelpRequestPage from "./pages/board/HelpRequestPage";
import GuidePage from "./pages/team/GuidePage";
import OAuthConsentPage from "./pages/OAuthConsentPage";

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

// Analitik dilebur ke Dashboard (10 Des 2026): link lama dialihkan ke tab Kinerja ringkasan tim, periode (?periode=, ?dari=&sampai=) ikut.
function ToKinerja({ slug }) {
  const { search } = useLocation();
  const params = useParams();
  return <Navigate to={`/tim/dashboard/${slug || params.slug}/kinerja${search}`} replace />;
}

// Link lama Desain (uji coba) ke task tertentu: /tim/desain-uji/task/:id → /tim/task/:id.
function ToDesainTask() {
  const { id } = useParams();
  return <Navigate to={`/tim/task/${id}`} replace />;
}

export default function App() {
  return (
    <>
      <LegacyHashRedirect />
      <HoverTip />
      <Routes>
        <Route path="/" element={<RequestPage />} />
        <Route path="/request" element={<Navigate to="/" replace />} />
        {/* 21 Des 2026: persetujuan akses Claude (konektor MCP, supabase/functions/mcp) + daftar aplikasi terhubung. */}
        <Route path="/oauth/izin" element={<OAuthConsentPage />} />
        <Route path="/tim" element={<TeamLayout />}>
          {/* 14 Des 2026: board Desain memakai tampilan Desain (uji coba) sebagai satu-satunya tampilan; link uji coba lama dialihkan. */}
          <Route index element={<BoardPage variant="uji" />} />
          <Route path="task/:id" element={<BoardPage variant="uji" />} />
          <Route path="desain-uji" element={<Navigate to="/tim" replace />} />
          <Route path="desain-uji/task/:id" element={<ToDesainTask />} />
          <Route path="board/desain-uji/*" element={<Navigate to="/tim" replace />} />
          <Route path="analitik" element={<ToKinerja slug="desain" />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="anggota" element={<MembersPage />} />
          <Route path="divisi" element={<DivisionsPage />} />
          <Route path="atur-board" element={<BoardSettingsPage />} />
          <Route path="atur-board/:slug" element={<BoardSettingsPage />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="dashboard/orang/:nama" element={<PersonPage />} />
          <Route path="dashboard/divisi/:div" element={<DivisionPage />} />
          <Route path="dashboard/:slug" element={<TeamSummaryPage />} />
          <Route path="dashboard/:slug/kinerja" element={<TeamSummaryPage tab="kinerja" />} />
          <Route path="kanban-semua" element={<AllTeamsPage />} />
          <Route path="tugas" element={<MyTasksPage />} />
          <Route path="tugas/kartu/:cardId" element={<MyTasksPage />} />
          <Route path="panduan" element={<GuidePage />} />
          <Route path="board/:slug" element={<BoardPage2 />} />
          <Route path="board/:slug/kartu/:cardId" element={<BoardPage2 />} />
          <Route path="board/:slug/kartu/:cardId/minta-desain" element={<HelpRequestPage />} />
          <Route path="analitik-tim/:slug" element={<ToKinerja />} />
          <Route path="analitik-prodev" element={<ToKinerja slug="prodev" />} />
          {/* Kanban Prodev lama (tabel prodev_*) dihapus 8 Des 2026: board Prodev memakai board umum. */}
          <Route path="pengembangan/*" element={<Navigate to="/tim/board/prodev" replace />} />
          {/* Katalog produk dihapus (8 Des 2026); link lama dialihkan ke Pengembangan. */}
          <Route path="katalog/*" element={<Navigate to="/tim/board/prodev" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
