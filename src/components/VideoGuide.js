// Pop-up video panduan peran (21 Des 2026). Diputar lewat pemutar Google Drive; tautan cadangan membuka Drive di tab baru.
import React from "react";
import { ExternalLink } from "lucide-react";
import { DialogHead, Modal } from "./ui";
import { videoDriveUrl, videoEmbedUrl } from "../lib/videos";

export default function VideoGuide({ video, onClose }) {
  return (
    <Modal labelledBy="vg-title" onClose={onClose} className="dlg video-guide">
      <DialogHead id="vg-title" title={`Video panduan: ${video.title}`} sub={`${video.length} · tanpa suara, penjelasan berupa teks di layar`} onClose={onClose} />
      <div className="dlg-body stack" style={{ gap: 10 }}>
        <div className="video-frame">
          <iframe src={videoEmbedUrl(video)} title={`Video panduan ${video.title}`} allow="autoplay; fullscreen" allowFullScreen loading="lazy" />
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Video tidak tampil? <a href={videoDriveUrl(video)} target="_blank" rel="noreferrer">Buka di Google Drive <ExternalLink size={13} aria-hidden="true" style={{ verticalAlign: "-2px" }} /></a>
        </p>
      </div>
    </Modal>
  );
}
