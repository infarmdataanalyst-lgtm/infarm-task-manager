// "/oauth/izin": halaman persetujuan saat Claude (konektor MCP) meminta akses ke Infarm Task Manager (21 Des 2026).
// Supabase Auth (OAuth Server) mengarahkan pegawai ke sini dengan ?authorization_id=…; pegawai masuk dengan Gmail,
// melihat siapa yang meminta akses dan apa yang bisa dilakukannya, lalu Izinkan atau Tolak. Setelah itu browser kembali ke Claude.
// Tanpa authorization_id: daftar aplikasi yang sudah diberi akses, dengan tombol Cabut akses.
// Server MCP-nya: supabase/functions/mcp. Panduan pemasangan: docs/PANDUAN-MCP.md.

import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Eye, Lock, ShieldCheck } from "lucide-react";
import { STORAGE_MODE } from "../config";
import { signInWithGoogle, signOut, useAuth } from "../data/auth";
import { decideAuthorization, getAuthorization, listConnectedApps, revokeConnectedApp } from "../data/oauth";
import { GoogleIcon, LocalModeBanner, useConfirm, useDocumentTitle } from "../components/ui";
import { roleLabel } from "../lib/roles";

const remote = STORAGE_MODE === "supabase";

const hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return url || "";
  }
};

function Shell({ children }) {
  return (
    <main className="login-page">
      <section className="login-card oauth-card" aria-labelledby="oauth-title">
        <span className="brand-logo" style={{ width: 56, height: 56, borderRadius: 16, background: "var(--brand-surface)", border: "1px solid var(--brand-light)" }}>
          <img src="/logo-infarm.png" alt="Logo Infarm" />
        </span>
        {children}
      </section>
    </main>
  );
}

// Belum masuk / akun belum terdaftar: masuk dengan Gmail lalu kembali ke halaman ini (authorization_id tetap di alamat).
function SignInStep({ auth, onDeny, busy }) {
  const [error, setError] = useState("");
  const back = window.location.href;
  const login = async (other) => {
    setError("");
    try {
      if (other) await signOut();
      await signInWithGoogle(back);
    } catch (e) {
      setError(e.message);
    }
  };
  const denied = auth.status === "denied";
  return (
    <>
      {denied ? (
        <div role="alert" className="stack" style={{ alignItems: "center" }}>
          <span className="login-icon"><Lock size={22} aria-hidden="true" /></span>
          <h1 id="oauth-title" className="h-page">Akun ini belum terdaftar</h1>
          <p className="muted"><strong style={{ color: "var(--text)" }}>{auth.email}</strong> belum ada di daftar anggota, jadi tidak bisa menghubungkan Claude. Minta Admin atau SPV divisi menambahkannya, lalu ulangi.</p>
        </div>
      ) : (
        <div>
          <h1 id="oauth-title" className="h-page">Masuk untuk menghubungkan Claude</h1>
          <p className="muted" style={{ marginTop: 4 }}>Claude meminta akses ke Infarm Task Manager. Masuk dulu dengan Gmail yang terdaftar.</p>
        </div>
      )}
      {auth.status === "error" && <p role="alert" className="alert-error">{auth.message}</p>}
      {error && <p role="alert" className="alert-error">{error}</p>}
      <button type="button" className="google-btn" onClick={() => login(denied || auth.status === "error")}>
        <GoogleIcon /> {denied ? "Masuk dengan akun Google lain" : "Masuk dengan akun Gmail"}
      </button>
      {denied && onDeny && (
        <button type="button" className="btn btn-secondary" style={{ width: "100%" }} disabled={busy} onClick={onDeny}>Batalkan dan kembali ke Claude</button>
      )}
    </>
  );
}

// Permintaan akses: siapa, akun mana, apa saja yang bisa dilakukan; Izinkan / Tolak.
function ConsentStep({ authorizationId, auth }) {
  const [state, setState] = useState({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getAuthorization(authorizationId)
      .then((r) => {
        if (!alive) return;
        if (r.redirect) {
          setState({ status: "redirect" });
          window.location.assign(r.redirect);
        } else setState({ status: "ready", details: r.details, demo: r.demo });
      })
      .catch((e) => alive && setState({ status: "error", message: e.message }));
    return () => {
      alive = false;
    };
  }, [authorizationId]);

  const decide = async (approve) => {
    setError("");
    if (state.demo) {
      setError("Mode uji coba: tidak ada yang dikirim. Halaman ini bekerja penuh di website dengan Supabase.");
      return;
    }
    setBusy(true);
    try {
      const url = await decideAuthorization(authorizationId, approve);
      setState({ status: approve ? "approved" : "denied" });
      if (url) window.location.assign(url);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  if (state.status === "loading") return <><h1 id="oauth-title" className="h-page">Memuat permintaan akses…</h1><p className="muted" role="status">Tunggu sebentar.</p></>;
  if (state.status === "redirect" || state.status === "approved") {
    return <><h1 id="oauth-title" className="h-page">Akses diizinkan</h1><p className="muted" role="status">Mengalihkan kembali ke Claude…</p></>;
  }
  if (state.status === "denied") return <><h1 id="oauth-title" className="h-page">Akses ditolak</h1><p className="muted" role="status">Mengalihkan kembali ke Claude…</p></>;
  if (state.status === "error") {
    return (
      <div role="alert" className="stack" style={{ alignItems: "center" }}>
        <h1 id="oauth-title" className="h-page">Permintaan akses tidak bisa dibuka</h1>
        <p className="alert-error">{state.message}</p>
      </div>
    );
  }

  const d = state.details;
  const client = d.client?.name || "Aplikasi";
  const name = auth.member?.name;
  const email = auth.email || d.user?.email;
  return (
    <>
      <div>
        <h1 id="oauth-title" className="h-page">Izinkan {client} mengakses Infarm Task Manager?</h1>
        <p className="muted" style={{ marginTop: 4 }}>{client} akan memakai akun ini untuk menjawab pertanyaan dan mengubah pekerjaan sesuai permintaan Anda.</p>
      </div>
      <div className="oauth-account">
        <span className="small muted">Akun</span>
        <strong>{name || email}</strong>
        <span className="small muted">{email}{auth.member?.role ? ` · ${roleLabel(auth.member.role)}` : ""}</span>
        {remote && <button type="button" className="link-btn small" onClick={() => signOut().then(() => signInWithGoogle(window.location.href))}>Ganti akun</button>}
      </div>
      <ul className="oauth-list" aria-label={`Yang bisa dilakukan ${client}`}>
        <li><Eye size={16} aria-hidden="true" /><span>Membaca tugas, board, kartu, subtask, komentar, dan task Desain yang bisa dilihat akun ini.</span></li>
        <li><ShieldCheck size={16} aria-hidden="true" /><span>Hak aksesnya sama dengan akun ini di aplikasi: Anggota hanya timnya, SPV divisinya.</span></li>
        <li><Check size={16} aria-hidden="true" /><span>Mengubah pekerjaan setelah Anda menyetujuinya: membuat, mengubah, dan memindahkan kartu, subtask, komentar, tugas pribadi, request ke Tim Desain, serta task Desain (khusus yang boleh mengubahnya). Tercatat di riwayat atas nama akun ini.</span></li>
      </ul>
      <p className="small muted" style={{ textAlign: "left", width: "100%" }}>Setelah memilih, browser kembali ke <strong>{hostOf(d.redirect_uri)}</strong>. Akses bisa dicabut kapan saja di <Link to="/oauth/izin">Aplikasi terhubung</Link>.</p>
      {error && <p role="alert" className="alert-error">{error}</p>}
      <div className="oauth-actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => decide(true)}>Izinkan</button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => decide(false)}>Tolak</button>
      </div>
    </>
  );
}

// Tanpa authorization_id: aplikasi yang sudah diberi akses oleh akun ini, dengan Cabut akses.
function ConnectedApps({ auth }) {
  const [apps, setApps] = useState(null);
  const [error, setError] = useState("");
  const [confirmEl, ask] = useConfirm();
  const load = () => listConnectedApps().then(setApps).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  const revoke = async (app) => {
    const ok = await ask({
      title: `Cabut akses ${app.client?.name || "aplikasi ini"}?`,
      body: <p>{app.client?.name || "Aplikasi ini"} tidak bisa lagi membaca atau mengubah data Infarm Task Manager atas nama akun ini. Untuk memakainya lagi, sambungkan ulang dari aplikasinya.</p>,
      ok: "Cabut akses",
    });
    if (!ok) return;
    setError("");
    try {
      await revokeConnectedApp(app.client.id);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <>
      <div>
        <h1 id="oauth-title" className="h-page">Aplikasi terhubung</h1>
        <p className="muted" style={{ marginTop: 4 }}>Aplikasi yang diberi akses membaca dan mengubah data Infarm Task Manager atas nama {auth.member?.name || auth.email}.</p>
      </div>
      {error && <p role="alert" className="alert-error">{error}</p>}
      {apps === null && !error && <p className="muted" role="status">Memuat…</p>}
      {apps && !apps.length && <p className="muted">{remote ? "Belum ada aplikasi yang terhubung." : "Mode uji coba: daftar ini hanya terisi di website dengan Supabase."}</p>}
      {apps && apps.length > 0 && (
        <ul className="oauth-apps">
          {apps.map((a) => (
            <li key={a.client.id}>
              <span style={{ minWidth: 0 }}>
                <strong>{a.client.name || "Aplikasi"}</strong>
                <span className="small muted" style={{ display: "block" }}>Sejak {new Date(a.granted_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</span>
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => revoke(a)}>Cabut akses</button>
            </li>
          ))}
        </ul>
      )}
      <Link to="/tim" className="small" style={{ fontWeight: 600 }}>Kembali ke aplikasi</Link>
      {confirmEl}
    </>
  );
}

export default function OAuthConsentPage() {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id");
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  useDocumentTitle(authorizationId ? "Izinkan akses" : "Aplikasi terhubung");

  // Akun belum terdaftar tetap bisa menolak, supaya Claude tidak menunggu.
  const denyUnregistered = async () => {
    setBusy(true);
    try {
      const url = await decideAuthorization(authorizationId, false);
      if (url) window.location.assign(url);
    } catch {
      setBusy(false);
    }
  };

  if (!remote) {
    return (
      <Shell>
        <LocalModeBanner />
        {authorizationId ? <ConsentStep authorizationId={authorizationId} auth={{ member: { name: "Prodev 1", role: "anggota" }, email: "prodev1@contoh.id" }} /> : <ConnectedApps auth={{ member: { name: "Prodev 1" } }} />}
      </Shell>
    );
  }
  if (auth.status === "loading") return <main className="login-page" aria-busy="true" />;
  if (!authorizationId && auth.status === "member") return <Shell><ConnectedApps auth={auth} /></Shell>;
  if (!authorizationId && auth.status !== "member") {
    return (
      <Shell>
        <h1 id="oauth-title" className="h-page">Aplikasi terhubung</h1>
        <p className="muted">Masuk ke aplikasi dulu untuk melihat aplikasi yang diberi akses.</p>
        <Link to="/tim" className="btn btn-primary" style={{ width: "100%" }}>Masuk ke aplikasi</Link>
      </Shell>
    );
  }
  if (auth.status !== "member") {
    return <Shell><SignInStep auth={auth} busy={busy} onDeny={auth.status === "denied" ? denyUnregistered : null} /></Shell>;
  }
  return <Shell><ConsentStep authorizationId={authorizationId} auth={auth} /></Shell>;
}
