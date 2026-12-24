// Membuat supabase/functions/mcp/panduan.ts dari teks halaman Panduan penggunaan (src/pages/team/GuidePage.js),
// supaya jawaban Claude (tool panduan_aplikasi) selalu sama dengan panduan di aplikasi.
// Jalankan dari akar repo setiap kali teks Panduan berubah: node scripts/buat-panduan-mcp.js
// Setelah itu function mcp perlu di-deploy ulang (docs/PANDUAN-MCP.md).

process.env.NODE_ENV = process.env.BABEL_ENV = "development";
const fs = require("fs");
const path = require("path");
const babel = require("@babel/core");

const akar = path.resolve(__dirname, "..");
const src = path.join(akar, "src") + path.sep;
const asli = require.extensions[".js"];
require.extensions[".js"] = (mod, file) => {
  if (!file.startsWith(src)) return asli(mod, file);
  const { code } = babel.transformSync(fs.readFileSync(file, "utf8"), {
    filename: file, babelrc: false, configFile: false,
    presets: [[require.resolve("babel-preset-react-app"), { runtime: "automatic" }]],
    plugins: [require.resolve("@babel/plugin-transform-modules-commonjs")],
  });
  mod._compile(code, file);
};

const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { MemoryRouter } = require("react-router-dom");
const { SECTIONS } = require(path.join(src, "pages/team/GuidePage.js"));

// Bagian yang isinya tombol interaktif, bukan teks panduan.
const LEWATI = new Set(["uji-coba"]);

const teksHtml = (h) => h.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

function keTeks(asliHtml) {
  // Nomor dan ikon hiasan (aria-hidden) tidak ikut.
  const html = asliHtml.replace(/<span[^>]*aria-hidden="true"[^>]*>[^<]*<\/span>/g, "");
  // Tabel: setiap baris menjadi "kolom 1: kolom 2 | kolom 3 ...".
  let h = html.replace(/<table[\s\S]*?<\/table>/g, (t) => {
    const baris = [...t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => teksHtml(c[1])));
    const [kepala, ...isi] = baris;
    const kolom = kepala.length > 2 ? `(${kepala.join(" | ")})\n` : "";
    return `\n${kolom}${isi.map((r) => `- ${r[0]}: ${r.slice(1).join(" | ")}`).join("\n")}\n`;
  });
  h = h.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/g, (_, isi) => {
    let n = 0;
    return `\n${isi.replace(/<li[^>]*>([\s\S]*?)<\/li>/g, (__, x) => `${(n += 1)}. ${teksHtml(x.replace(/<\/strong>(?!\s*[.:])/g, "</strong>: "))}\n`)}`;
  });
  h = h.replace(/<li[^>]*>([\s\S]*?)<\/li>/g, (_, x) => `- ${teksHtml(x)}\n`).replace(/<\/(p|h\d|div|ul)>/g, "\n");
  return h.split("\n").map(teksHtml).filter(Boolean).join("\n");
}

// React memperingatkan useLayoutEffect saat dirender tanpa browser; tidak berpengaruh ke teks.
const catat = console.error;
console.error = (...a) => (String(a[0]).includes("useLayoutEffect") ? undefined : catat(...a));

const hasil = SECTIONS.filter((s) => !LEWATI.has(s.id)).map((s) => ({
  id: s.id, judul: s.title, peran: s.roles || null, ...(s.team ? { tim: s.team } : {}),
  isi: keTeks(renderToStaticMarkup(React.createElement(MemoryRouter, null, s.body))),
}));
const kosong = hasil.filter((s) => s.isi.length < 40);
if (kosong.length) throw new Error(`Bagian tanpa isi: ${kosong.map((s) => s.id).join(", ")}`);

const tujuan = path.join(akar, "supabase/functions/mcp/panduan.ts");
fs.writeFileSync(tujuan, `// DIBUAT OTOMATIS dari src/pages/team/GuidePage.js. Jangan diubah di sini.
// Perbarui dengan: node scripts/buat-panduan-mcp.js

export type BagianPanduan = { id: string; judul: string; peran: string[] | null; tim?: string; isi: string };

export const PANDUAN: BagianPanduan[] = ${JSON.stringify(hasil, null, 2)};
`);
console.log(`${hasil.length} bagian, ${Math.round(fs.statSync(tujuan).size / 1024)} KB → ${path.relative(akar, tujuan)}`);
