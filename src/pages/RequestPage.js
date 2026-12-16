// "/" — form request desain untuk divisi lain (tanpa login), lalu konfirmasi "Request sudah masuk".
// Requester tidak bisa melihat board atau progres; konfirmasi menampilkan isian yang dikirim.

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, FileText, Plus, Send } from "lucide-react";
import { CATEGORIES, DIVISIONS } from "../config";
import { submitRequest } from "../data/taskActions";
import { fmtDateTime, fmtDay, toYMD } from "../lib/dates";
import { displayUrl, normalizeUrl } from "../lib/links";
import { fmtBytes, newId } from "../lib/images";
import ReferenceEditor from "../components/ReferenceEditor";
import { AppHeader, Lightbox, LocalModeBanner, useAction, useDocumentTitle, useToast } from "../components/ui";
import { Select, DateInput } from "../components/Controls";

const EMPTY = { requesterName: "", division: DIVISIONS[0], title: "", category: CATEGORIES[0], dueDate: "", description: "" };

// drafts = file yang dipilih di form (masih ada di perangkat ini), dipakai untuk pratinjau tanpa mengunduh ulang.
function SentPage({ sent, drafts, onAgain }) {
  const [zoom, setZoom] = useState(null);
  const [files, setFiles] = useState([]);
  useEffect(() => {
    const list = drafts.map((a) => ({ ...a, url: URL.createObjectURL(a.blob), thumbUrl: a.previewUrl }));
    setFiles(list);
    return () => list.forEach((f) => URL.revokeObjectURL(f.url));
  }, [drafts]);
  const photos = files.filter((f) => f.type === "image");
  return (
    <main className="container container-form page">
      <div className="row" style={{ gap: 14, flexWrap: "nowrap" }}>
        <span className="success-icon"><Check size={24} strokeWidth={2.5} aria-hidden="true" /></span>
        <div>
          <h1 className="h-page">Request sudah masuk</h1>
          <p style={{ color: "var(--zinc-700)" }}>Request langsung muncul di board Tim Desain. Simpan ringkasan ini kalau perlu.</p>
        </div>
      </div>
      {/* 15 Des 2026 (mockup Page 24 nomor 24.1): ringkasan berupa daftar label-nilai, lalu satu tombol. */}
      <section className="card sent-card">
        <h2 className="h-section">{sent.title}</h2>
        <dl className="sent-sum">
          <dt>Peminta</dt><dd>{sent.requesterName} · {sent.division}</dd>
          <dt>Kategori</dt><dd>{sent.category}</dd>
          <dt>Deadline</dt><dd>{fmtDay(sent.dueDate)}</dd>
          <dt>Dikirim</dt><dd>{fmtDateTime(sent.createdAt)}</dd>
          {sent.description && <><dt>Brief</dt><dd style={{ whiteSpace: "pre-line" }}>{sent.description}</dd></>}
          <dt>Lampiran</dt>
          <dd>
            {!files.length && <span className="muted">Tidak ada</span>}
            {files.length > 0 && (
              <div className="sent-files">
                {photos.map((f, i) => (
                  <button key={f.id} type="button" className="sent-thumb" onClick={() => setZoom(i)} aria-label={`Perbesar ${f.name}`} title={`${f.name} · ${fmtBytes(f.size)}`}>
                    <img src={f.thumbUrl || f.url} alt="" />
                  </button>
                ))}
                {files.filter((f) => f.type === "pdf").map((f) => (
                  <a key={f.id} className="sent-pdf" href={f.url} target="_blank" rel="noopener noreferrer" title={`${f.name} · ${fmtBytes(f.size)}`}>
                    <FileText size={15} aria-hidden="true" /> {f.name}
                  </a>
                ))}
                <span className="small muted">{[photos.length && `${photos.length} foto`, files.length - photos.length && `${files.length - photos.length} PDF`].filter(Boolean).join(", ")}</span>
              </div>
            )}
          </dd>
          <dt>Link</dt>
          <dd>
            {!sent.referenceLinks.length && <span className="muted">Tidak ada</span>}
            {sent.referenceLinks.map((l) => (
              <a key={l.id} style={{ display: "block" }} href={l.url} target="_blank" rel="noopener noreferrer">{displayUrl(l.url)}</a>
            ))}
          </dd>
        </dl>
      </section>
      <p className="muted" style={{ margin: 0 }}>Ada yang kurang atau berubah? Hubungi Tim Desain (Denny atau Arum). Request yang sudah terkirim tidak bisa diubah dari form.</p>
      <div className="row sent-actions">
        <button type="button" className="btn btn-primary btn-cta" onClick={onAgain}><Plus size={18} aria-hidden="true" /> Kirim request lain</button>
      </div>
      {zoom !== null && <Lightbox images={photos} index={zoom} onClose={() => setZoom(null)} />}
    </main>
  );
}

// Isi form request desain (dipakai form publik "/" dan form bantuan dari kartu board tim).
// onSubmit(input) mengirim; mengembalikan hasil (truthy) bila berhasil. intro = kotak keterangan di atas detail.
// divisions = pilihan divisi (bantuan: divisi board peminta ditambahkan di depan). onSent(hasil, file) dipanggil setelah berhasil.
export function RequestForm({ initial, onSubmit, busy, showToast, intro = null, submitLabel = "Kirim request", onCancel = null, divisions = DIVISIONS, onSent }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, ...initial }));
  const [attachments, setAttachments] = useState([]);
  const [links, setLinks] = useState([]);
  const [linkInput, setLinkInput] = useState("");

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    let allLinks = links;
    if (linkInput.trim()) {
      const url = normalizeUrl(linkInput);
      if (!url) return showToast("Link referensi yang belum ditambahkan tidak valid. Perbaiki atau kosongkan dulu.", "error");
      allLinks = [...links, { id: newId(), url }];
    }
    const created = await onSubmit({
      ...form,
      title: form.title.trim(),
      requesterName: form.requesterName.trim(),
      description: form.description.trim(),
      attachments,
      referenceLinks: allLinks,
    });
    if (created) onSent?.(created, attachments);
  };

  return (
    // 15 Des 2026 (mockup Page 24 nomor 24.1): satu kartu dua kolom; tanda bintang diganti satu kalimat, yang opsional ditulis "(opsional)".
    <form className="request-layout request-card card card-pad-lg" onSubmit={submit} aria-label="Detail request">
      <section className="main stack-lg">
        {intro}
        <div className="grid-2">
          <div className="field">
            <label className="label" htmlFor="f-name">Nama kamu</label>
            <input id="f-name" className="input" required autoComplete="name" value={form.requesterName} onChange={set("requesterName")} />
          </div>
          <div className="field">
            <label className="label" htmlFor="f-division">Divisi</label>
            <Select id="f-division" className="select" value={form.division} onChange={set("division")}>
              {divisions.map((d) => <option key={d}>{d}</option>)}
            </Select>
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="f-title">Judul request</label>
          <input id="f-title" className="input" required placeholder="Contoh: Banner Flash Sale 11.11 Shopee" value={form.title} onChange={set("title")} />
        </div>
        <div className="grid-2">
          <div className="field">
            <label className="label" htmlFor="f-category">Kategori</label>
            <Select id="f-category" className="select" value={form.category} onChange={set("category")}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </div>
          <div className="field">
            <label className="label" htmlFor="f-due">Deadline</label>
            <DateInput id="f-due" className="input" required min={toYMD(new Date())} value={form.dueDate} onChange={set("dueDate")} />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="f-brief">Brief</label>
          <textarea id="f-brief" className="textarea" rows={6} required value={form.description} onChange={set("description")} aria-describedby="f-brief-hint" />
          <p id="f-brief-hint" className="hint">Tulis kebutuhan secara keseluruhan: ukuran, tone, teks yang wajib ada, dan tempat desain akan dipakai.</p>
        </div>
        <p className="form-note">Semua isian wajib, kecuali lampiran dan link.</p>
      </section>

      <aside className="side">
        <section className="stack" aria-label="Lampiran dan link referensi">
          <ReferenceEditor
            attachments={attachments}
            links={links}
            onAttachmentsChange={setAttachments}
            onLinksChange={setLinks}
            linkInput={linkInput}
            onLinkInputChange={setLinkInput}
            onError={(m) => showToast(m, "error")}
          />
        </section>
        <button type="submit" className="btn btn-primary btn-cta btn-block" disabled={busy}>
          <Send size={18} aria-hidden="true" />
          {busy ? "Mengirim…" : submitLabel}
        </button>
        {onCancel && <button type="button" className="btn btn-neutral btn-block" style={{ marginTop: 8 }} onClick={onCancel} disabled={busy}>Batal</button>}
      </aside>
    </form>
  );
}

export default function RequestPage() {
  const [sent, setSent] = useState(null);
  const [drafts, setDrafts] = useState([]);
  const [formKey, setFormKey] = useState(0);
  const [toast, showToast] = useToast();
  const [run, busy] = useAction(showToast);

  const again = () => {
    drafts.forEach((a) => a.previewUrl && URL.revokeObjectURL(a.previewUrl));
    setDrafts([]);
    setSent(null);
    setFormKey((k) => k + 1);
  };

  useDocumentTitle(sent ? "Request sudah masuk" : "Request desain", "infarm.id");

  return (
    <>
      {/* 16 Des 2026 (mockup kemudahan 1.4): tautan ke halaman masuk, supaya anggota tim yang membuka alamat utama tidak tersesat ke formulir. */}
      <AppHeader title="Request desain" eyebrow="Formulir publik" narrow>
        <Link to="/tim" className="header-link">Tim internal? Masuk <ChevronRight size={14} aria-hidden="true" /></Link>
      </AppHeader>
      {sent ? (
        <SentPage sent={sent} drafts={drafts} onAgain={again} />
      ) : (
        <main className="container container-narrow page">
          <LocalModeBanner />
          <div>
            <h1 className="h-page">Request desain</h1>
            <p className="muted" style={{ marginTop: 4 }}>Kirim kebutuhan desain ke Tim Desain INFARM.ID. Tim akan menentukan PIC dan mengerjakannya sesuai deadline.</p>
          </div>
          <RequestForm
            key={formKey}
            initial={{}}
            busy={busy}
            showToast={showToast}
            onSubmit={(input) => run(() => submitRequest(input))}
            onSent={(created, files) => { setDrafts(files); setSent(created); window.scrollTo(0, 0); }}
          />
        </main>
      )}
      {toast}
    </>
  );
}
