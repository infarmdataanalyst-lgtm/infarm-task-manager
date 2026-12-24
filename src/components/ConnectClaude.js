// Pop-up "Hubungkan ke Claude" (23 Des 2026, permintaan pemilik proyek): alamat konektor (server MCP) + tombol Salin link
// dan video tutorial. Dibuka dari menu akun; hanya tampil bila MCP_URL terisi (konektor sudah terpasang di database itu).
import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Eye, PlayCircle } from "lucide-react";
import { DialogHead, Modal } from "./ui";
import VideoGuide from "./VideoGuide";
import { MCP_URL } from "../config";
import { CLAUDE_VIDEO } from "../lib/videos";

export default function ConnectClaude({ showToast, onClose }) {
  const [copied, setCopied] = useState(false);
  const [video, setVideo] = useState(false);
  const field = useRef(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(MCP_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      field.current?.focus();
      field.current?.select();
      showToast("Link belum tersalin. Salin link yang sudah ditandai secara manual.", "error");
    }
  };
  return (
    <>
      <Modal labelledBy="hc-title" onClose={onClose} className="dlg connect-claude">
        <DialogHead id="hc-title" title="Hubungkan ke Claude" sub="Salin link ini, lalu tempel di Claude." onClose={onClose} />
        <div className="dlg-body">
          <div className="cc-link">
            <input ref={field} className="input" type="text" readOnly value={MCP_URL} aria-label="Link konektor Claude" onFocus={(e) => e.target.select()} />
            <button type="button" className="btn btn-primary" onClick={copy}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} <span aria-live="polite">{copied ? "Tersalin" : "Salin link"}</span>
            </button>
          </div>
          <ol className="cc-steps">
            <li>Di Claude, klik nama profil, lalu <strong>Pengaturan › Plugin › Temukan dan tambahkan plugin lainnya</strong>.</li>
            <li>Klik <strong>Tambahkan › Tambahkan konektor kustom</strong>, tempel link di URL server, lalu <strong>Lanjutkan</strong> dan <strong>Tambahkan</strong>.</li>
            <li>Browser terbuka sendiri. Masuk dengan Gmail yang terdaftar, periksa nama akunnya, lalu klik <strong>Izinkan</strong>.</li>
          </ol>
          <button type="button" className="btn btn-secondary btn-block" onClick={() => setVideo(true)}>
            <PlayCircle size={16} aria-hidden="true" /> Lihat video tutorial ({CLAUDE_VIDEO.length})
          </button>
          <p className="small muted cc-note"><Eye size={16} aria-hidden="true" /> <span>Hak akses Claude sama dengan akun ini, dan kartu hanya diubah setelah Anda menyetujuinya. Akses bisa dicabut di <Link to="/oauth/izin">Aplikasi terhubung</Link>.</span></p>
        </div>
      </Modal>
      {video && <VideoGuide video={CLAUDE_VIDEO} onClose={() => setVideo(false)} />}
    </>
  );
}
