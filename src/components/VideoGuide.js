// Pop-up video panduan (21 Des 2026). Video peran diputar lewat pemutar Google Drive; video yang punya `src` (file di aplikasi)
// memakai pemutar browser. Tautan cadangan membuka videonya di tab baru.
import React from "react";
import { ExternalLink } from "lucide-react";
import { DialogHead, Modal } from "./ui";
import { videoDriveUrl, videoEmbedUrl } from "../lib/videos";

export default function VideoGuide({ video, onClose }) {
  const url = video.src || videoDriveUrl(video);
  return (
    <Modal labelledBy="vg-title" onClose={onClose} className="dlg video-guide">
      <DialogHead id="vg-title" title={`Video panduan: ${video.title}`} sub={`${video.length} · tanpa suara, penjelasan berupa teks di layar`} onClose={onClose} />
      <div className="dlg-body stack" style={{ gap: 10 }}>
        <div className="video-frame">
          {video.src
            ? <video src={video.src} controls playsInline preload="metadata" aria-label={`Video panduan ${video.title}`} />
            : <iframe src={videoEmbedUrl(video)} title={`Video panduan ${video.title}`} allow="autoplay; fullscreen" allowFullScreen loading="lazy" />}
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {video.note && `${video.note} `}Video tidak tampil? <a href={url} target="_blank" rel="noreferrer">{video.src ? "Buka di tab baru" : "Buka di Google Drive"} <ExternalLink size={13} aria-hidden="true" style={{ verticalAlign: "-2px" }} /></a>
        </p>
      </div>
    </Modal>
  );
}
