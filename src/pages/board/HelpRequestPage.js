// "/tim/board/:slug/kartu/:cardId/minta-desain" (9 Des 2026): minta bantuan Tim Desain dari kartu board tim lewat
// form request desain yang sama dengan form publik "/". Hasilnya masuk ke kolom Request board Desain, sedangkan kartu
// peminta mencatat permintaan itu (status + hasil tampil di kartu). Setelah terkirim kembali ke kartu.

import React from "react";
import { Link, Navigate, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { ArrowLeft, Hand } from "lucide-react";
import { DIVISIONS } from "../../config";
import { useBoards } from "../../data/useBoards";
import { boardAccess } from "../../data/boardModel";
import { requestDesignHelp } from "../../data/boardStore";
import { useAction } from "../../components/ui";
import { RequestForm } from "../RequestPage";

export default function HelpRequestPage() {
  const { member, showToast } = useOutletContext();
  const { boards, divisions, cards, loading } = useBoards();
  const { slug, cardId } = useParams();
  const navigate = useNavigate();
  const [run, busy] = useAction(showToast);

  const board = boards.find((b) => b.slug === slug);
  const card = cards.find((c) => c.id === cardId);
  const back = `/tim/board/${slug}/kartu/${cardId}`;

  if (loading) return <p className="muted">Memuat kartu…</p>;
  if (board?.kind === "desain") return <Navigate to="/tim" replace />;
  if (!board || !card) return <p className="empty-box">Kartu tidak ditemukan. <Link to={board ? `/tim/board/${slug}` : "/tim"}>Kembali ke board</Link></p>;
  if (boardAccess(board, member) !== "edit" || !board.features?.bantuan) {
    return <p className="empty-box">Minta bantuan dari kartu ini tidak tersedia untuk akun ini. <Link to={back}>Kembali ke kartu</Link></p>;
  }

  // Divisi peminta = divisi board ini; tetap bisa diganti ke daftar divisi form publik.
  const division = divisions.find((d) => d.id === board.divisionId)?.name || "Lainnya";
  const options = [division, ...DIVISIONS.filter((d) => d !== division)];

  const intro = (
    <div className="help-intro" role="note">
      <Hand size={18} aria-hidden="true" />
      <div>
        <strong>Bantuan untuk {board.name} › {card.title}</strong>
        <p className="small muted" style={{ margin: "2px 0 0" }}>
          Request masuk ke kolom Request board Tim Desain. Status dan hasilnya (link + catatan) tercatat di kartu ini.
        </p>
      </div>
    </div>
  );

  return (
    <div className="stack-lg">
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <Link to={back} className="btn btn-text" style={{ paddingLeft: 0 }}><ArrowLeft size={16} aria-hidden="true" /> Kembali ke kartu</Link>
        <span className="small muted">Minta bantuan Tim Desain</span>
      </div>
      <RequestForm
        initial={{ requesterName: member.name, division, title: "" }}
        divisions={options}
        busy={busy}
        showToast={showToast}
        intro={intro}
        submitLabel="Kirim ke Tim Desain"
        onCancel={() => navigate(back)}
        onSubmit={(input) => run(() => requestDesignHelp(card, input), "Request bantuan terkirim ke Tim Desain. Statusnya terlihat di kartu ini.")}
        onSent={() => navigate(back)}
      />
    </div>
  );
}
