// "/" — form request desain untuk divisi lain (tanpa login), lalu konfirmasi "Request sudah masuk".
// Requester tidak bisa melihat board atau progres; konfirmasi menampilkan isian yang dikirim.

import React, { useEffect, useState } from "react";
import { Check, FileText, Info, Send } from "lucide-react";
import { CATEGORIES, DIVISIONS } from "../config";
import { submitRequest } from "../data/taskActions";
import { fmtDateTime, fmtDay, toYMD } from "../lib/dates";
import { displayUrl, normalizeUrl } from "../lib/links";
import { fmtBytes, newId } from "../lib/images";
import ReferenceEditor from "../components/ReferenceEditor";
import { AppHeader, Lightbox, LocalModeBanner, useAction, useToast } from "../components/ui";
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
      <section className="card sent-card">
        <div className="card-top">
          <span className="tag tag-category">{sent.category}</span>
          <span className="small muted" style={{ marginLeft: "auto" }}>Deadline {fmtDay(sent.dueDate)}</span>
        </div>
        <h2 className="h-section">{sent.title}</h2>
        <p className="small muted">{sent.requesterName} ({sent.division}) · dikirim {fmtDateTime(sent.createdAt)}</p>
        {sent.description && <p style={{ color: "var(--zinc-700)", whiteSpace: "pre-line" }}>{sent.description}</p>}
        <div className="stack" style={{ borderTop: "1px solid var(--zinc-100)", paddingTop: 10 }}>
          <p className="eyebrow">Lampiran dan link yang dikirim</p>
          {!sent.attachments.length && !sent.referenceLinks.length && <p className="muted">Tanpa lampiran dan link.</p>}
          {photos.length > 0 && (
            <div className="file-grid">
              {photos.map((f, i) => (
                <button key={f.id} type="button" className="file-tile" onClick={() => setZoom(i)} aria-label={`Perbesar ${f.name}`}>
                  <span className="thumb"><img src={f.thumbUrl || f.url} alt="" /></span>
                  <span className="caption" style={{ display: "block" }}>{f.name} · {fmtBytes(f.size)}</span>
                </button>
              ))}
            </div>
          )}
          {files.filter((f) => f.type === "pdf").map((f) => (
            <a key={f.id} className="link-row" href={f.url} target="_blank" rel="noopener noreferrer">
              <FileText size={16} color="var(--rose-700)" aria-hidden="true" />
              <span className="url">{f.name} · {fmtBytes(f.size)}</span>
              <span className="small muted">Buka</span>
            </a>
          ))}
          {sent.referenceLinks.map((l) => (
            <a key={l.id} className="small" href={l.url} target="_blank" rel="noopener noreferrer">{displayUrl(l.url)}</a>
          ))}
        </div>
      </section>
      <p className="callout-cream">
        <Info size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
        <span>Ada yang kurang atau berubah? Hubungi Denny atau Arum langsung. Request yang sudah terkirim tidak bisa diedit dari form.</span>
      </p>
      <div className="row sent-actions">
        <button type="button" className="btn btn-primary btn-cta" onClick={onAgain}>Kirim request lain</button>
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
    <form className="request-layout" onSubmit={submit}>
      <section className="main card card-pad-lg stack-lg" aria-labelledby="detail-heading">
        {intro}
        <h1 id="detail-heading" className="h-section">Detail request</h1>
        <div className="grid-2 keep">
          <div className="field">
            <label className="label" htmlFor="f-name">Nama kamu <span className="required">*</span></label>
            <input id="f-name" className="input" required autoComplete="name" value={form.requesterName} onChange={set("requesterName")} />
          </div>
          <div className="field">
            <label className="label" htmlFor="f-division">Divisi <span className="required">*</span></label>
            <Select id="f-division" className="select" value={form.division} onChange={set("division")}>
              {divisions.map((d) => <option key={d}>{d}</option>)}
            </Select>
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="f-title">Judul request <span className="required">*</span></label>
          <input id="f-title" className="input" required placeholder="Contoh: Banner Flash Sale 11.11 Shopee" value={form.title} onChange={set("title")} />
        </div>
        <div className="grid-2 keep">
          <div className="field">
            <label className="label" htmlFor="f-category">Kategori <span className="required">*</span></label>
            <Select id="f-category" className="select" value={form.category} onChange={set("category")}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </div>
          <div className="field">
            <label className="label" htmlFor="f-due">Deadline <span className="required">*</span></label>
            <DateInput id="f-due" className="input" required min={toYMD(new Date())} value={form.dueDate} onChange={set("dueDate")} />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="f-brief">Brief</label>
          <textarea id="f-brief" className="textarea" rows={6} value={form.description} onChange={set("description")} aria-describedby="f-brief-hint" />
          <p id="f-brief-hint" className="hint">Tulis kebutuhan secara keseluruhan: ukuran, tone, teks yang wajib ada, dan tempat desain akan dipakai.</p>
        </div>
      </section>

      <aside className="side">
        <section className="card card-pad-lg stack" aria-labelledby="ref-heading">
          <h2 id="ref-heading" className="h-section">Lampiran dan referensi</h2>
          <p className="hint" style={{ marginTop: -4 }}>Unggah foto/PDF, tempel link, atau keduanya.</p>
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

  return (
    <>
      <AppHeader title="Request desain" subtitle="Kirim kebutuhan desain ke Tim Desain infarm.id" narrow />
      {sent ? (
        <SentPage sent={sent} drafts={drafts} onAgain={again} />
      ) : (
        <main className="container container-narrow page">
          <LocalModeBanner />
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
