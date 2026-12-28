// /tim/panduan — Panduan penggunaan lengkap (semua peran). Dibuka dari menu akun (avatar → Panduan penggunaan).
// Bagian disaring sesuai peran akun ("Untuk peran saya"); "Semua peran" menampilkan semuanya. Bisa dicetak / disimpan PDF.
// Teks panduan ditulis di sini supaya selalu ikut versi aplikasi. Bila alur berubah, perbarui bagian yang terkait.

import React, { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { FlaskConical, Printer } from "lucide-react";
import { homePath, inTeam, roleLabel } from "../../lib/roles";
import { Select } from "../../components/Controls";
import { TRIAL_PARTS, TRIAL_STEPS, TRIAL_WHO, startTrial, useTrial } from "../../lib/trial";

// Peran: anggota, spv, bod, admin. "desain" = anggota Tim Desain (board lama). null = semua peran.
const ALL = null;
const TEAM = ["anggota", "spv", "admin"]; // yang mengerjakan / mengatur pekerjaan
const SEE_ALL = ["spv", "bod", "admin"];

function Steps({ items }) {
  return <ol className="guide-steps">{items.map((t, i) => <li key={i}>{t}</li>)}</ol>;
}
function Points({ items }) {
  return <ul className="guide-points">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>;
}
function Note({ children }) {
  return <p className="guide-note">{children}</p>;
}
function Table({ head, rows }) {
  return (
    <div className="table-scroll">
      <table className={`data-table guide-table ${head.length > 2 ? "multi" : ""}`}>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} data-label={head[j]}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

// Bagian Uji coba: tombol Mulai/Lanjutkan membuka panel uji coba yang tetap terbuka sambil berpindah halaman.
function TrialSection() {
  const { member } = useOutletContext();
  const t = useTrial(member.email);
  const resume = t.step > 0;
  const part = TRIAL_STEPS[t.step].part;
  // Panel uji coba membuka halaman langkahnya sendiri.
  const begin = (opts) => startTrial(member.email, opts);
  return (
    <>
      <p>Urutan ini mencoba seluruh alur dalam satu kali jalan: menambah orang ke tim, mengerjakan kartu di board tim, meminta bantuan Tim Desain, sampai hasilnya terlihat di Dashboard dan Audit (sekitar 20 menit). Setiap bagian diberi label siapa yang melakukannya, jadi skenario ini bisa dipakai bersama oleh semua peran.</p>
      <div className="row no-print" style={{ gap: 8, flexWrap: "wrap", margin: "4px 0 12px" }}>
        <button type="button" className="btn btn-primary" onClick={() => begin({ fromStart: !resume })}>
          <FlaskConical size={15} aria-hidden="true" /> {resume ? `Lanjutkan uji coba (bagian ${part + 1})` : "Mulai uji coba"}
        </button>
        {resume && <button type="button" className="btn btn-secondary" onClick={() => begin({ fromStart: true })}>Mulai dari awal</button>}
      </div>
      <Note>Mulai uji coba membuka panel kecil di pojok kanan bawah (di HP: di atas menu bawah) dan langsung membuka halaman langkah pertama. Bagian yang harus diklik diberi bingkai oranye; setelah diklik atau diisi, panel lanjut sendiri ke langkah berikutnya dan membuka halamannya bila perlu. Di samping bingkai tertulis nama fitur itu dan gunanya, beserta tombol untuk melewati langkah atau bagian itu. Tombol Lanjut tersedia untuk langkah yang hanya dilihat. Langkah yang tidak perlu dicoba bisa dilewati satu per satu (Lewati langkah), atau satu bagian sekaligus (Lewati bagian ini).</Note>
      <ol className="guide-steps trial-list">
        {TRIAL_PARTS.map((s, i) => (
          <li key={s.title}>
            <strong>{s.title}.</strong> <span className="trial-who-tag">{TRIAL_WHO[s.who]}</span> {s.text}
            {" "}<button type="button" className="link-btn no-print" onClick={() => begin({ part: i })}>Mulai dari bagian ini</button>
          </li>
        ))}
      </ol>
      <p className="small muted">Langkah berlabel Admin atau SPV hanya bisa dilakukan Admin, atau SPV untuk divisinya. Akun Direksi yang hanya melihat bisa mengikuti langkahnya tanpa mengubah data. Bila peran seseorang berubah, isi &quot;Untuk peran saya&quot; di Panduan ikut berubah, dan riwayat perubahan peran (sebelum › sesudah, pelaku, waktu) tercatat di Audit › Pengaturan.</p>
    </>
  );
}

// 8.1 (16 Des 2026): lima langkah pertama untuk Anggota, paling atas di Panduan.
const START_STEPS = [
  ["Masuk dengan akun Gmail", "Gunakan Gmail yang didaftarkan SPV divisi. Belum bisa masuk? Hubungi SPV."],
  ["Buka Tugas saya", "Semua kartu dan subtask dengan PIC Anda ada di sini, dari deadline terdekat."],
  ["Kerjakan di board tim", "Setiap kartu berisi satu pekerjaan. Gunakan Pindah setelah tahapnya selesai."],
  ["Centang subtask yang selesai", "Subtask tahap depan baru bisa dicentang setelah kartu sampai di tahap itu."],
  ["Tulis komentar atau minta bantuan", "Komentar memberi tahu PIC kartu. Minta bantuan mengirim permintaan ke tim lain, mis. Tim Desain."],
];

// Diekspor juga untuk scripts/buat-panduan-mcp.js (tool panduan_aplikasi di konektor Claude). Setelah teks di sini berubah, jalankan skrip itu.
export const SECTIONS = [
  {
    id: "mulai", title: "Mulai di sini untuk Anggota", roles: ALL,
    body: (
      <>
        <p>Lima langkah pertama. Bagian lain di bawah bisa dibaca saat perlu.</p>
        <ol className="guide-start">
          {START_STEPS.map(([t, d], i) => (
            <li key={t}><span className="guide-start-n" aria-hidden="true">{i + 1}</span><span><strong>{t}</strong><span className="small muted">{d}</span></span></li>
          ))}
          <li className="ask"><span className="guide-start-n" aria-hidden="true">?</span><span><strong>Masih bingung?</strong><span className="small muted">Klik tanda tanya di header, lalu Tur halaman ini.</span></span></li>
        </ol>
      </>
    ),
  },
  {
    // 17 Des 2026: skenario uji coba menyeluruh (permintaan Direksi). Langkahnya dari lib/trial.js, dipakai juga panel uji coba.
    id: "uji-coba", title: "Uji coba dari awal sampai akhir", roles: ALL,
    body: <TrialSection />,
  },
  {
    id: "mengenal", title: "Mengenal aplikasi", roles: ALL,
    body: (
      <>
        <p>
          Infarm Task Manager adalah satu tempat untuk mencatat dan memantau pekerjaan semua tim di INFARM.ID. Setiap pekerjaan berada di
          board milik timnya, dan Direksi bisa memantau semuanya tanpa mengubah apa pun.
        </p>
        <p>Susunan datanya dari yang paling besar:</p>
        <Table
          head={["Bagian", "Artinya", "Contoh"]}
          rows={[
            ["Divisi", "Kelompok besar di perusahaan, dipimpin satu SPV.", "Marketing, Product Development"],
            ["Tim (board)", "Papan kerja satu tim. Satu divisi bisa punya beberapa tim.", "Tim Desain, Tim Prodev, Content Creator"],
            ["Kolom", "Tahap pekerjaan di board, dari kiri ke kanan.", "Usulan → Riset → … → Launching"],
            ["Kartu", "Satu pekerjaan atau satu produk yang sedang dikerjakan.", "Pupuk organik cair 1 L"],
            ["Subtask", "Langkah kecil di dalam kartu, masing-masing punya PIC dan deadline.", "Cari 3 vendor botol"],
          ]}
        />
        <p>Bagian tampilan yang selalu ada:</p>
        <Points
          items={[
            "Header hijau: logo, nama aplikasi dengan peran atau tim Anda (di halaman board: nama board), menu utama, tanggal dan jam berjalan (layar lebar), lonceng notifikasi, dan avatar akun di kanan.",
            "Menu utama ada di header hijau: Tugas saya · Dashboard · Board · Admin. Kinerja tiap tim ada di Dashboard, tab Kinerja. Menu yang tampil mengikuti peran akun. Untuk berpindah tim di halaman board, klik judul board di header.",
            "Akun yang melihat lebih dari satu board (mis. Admin, Direksi, anggota beberapa tim) mendapat baris tab di bawah header: Semua tim · Desain · Prodev · …; klik tab untuk pindah board. Nama board di header (tanda panah di sampingnya) juga bisa diklik untuk pindah. Menu Admin punya baris pilihan serupa. Tim terakhir yang dibuka diingat.",
            "Di HP, menu utama pindah ke bawah layar (halaman aktif ditandai warna dan garis kecil di bawah labelnya), dan menu akun dibuka lewat tombol Akun.",
            "Avatar orang: foto akun Google setelah orang itu pernah masuk; sebelum itu inisial dua huruf (Prodev 1 = P1, Arum = AR) dengan warna yang dipilih otomatis. Di dalam satu tim warnanya selalu berbeda; antartim boleh sama karena nama dan tim selalu tertulis. Hanya alamat fotonya yang disimpan, gambarnya tetap di Google. Beri setiap akun nama yang berbeda: nama dipakai sebagai PIC, jadi akun bernama sama tidak bisa dibedakan (halaman Anggota memberi peringatan dan menolak nama yang sudah dipakai).",
            "Daftar pilihan (dropdown) yang berisi lebih dari 10 pilihan, misalnya daftar orang, punya kotak cari di atasnya: ketik sebagian nama untuk menyaring.",
            "Header sama di semua halaman: judul halaman di kiri (mis. Product Development › Prodev, Tugas saya, Admin › Divisi & tim), lalu menu, kotak cari, jam, lonceng notifikasi, dan akun di posisi yang tetap (di HP: ikon kaca pembesar; tulisan kecil Infarm Task Manager tidak ditampilkan supaya judul muat). Lihat bagian Mencari task dan kartu.",
          ]}
        />
      </>
    ),
  },
  {
    id: "cari", title: "Mencari task dan kartu", roles: ALL,
    body: (
      <>
        <p>Kotak cari ada di header semua halaman. Di halaman board, kotak cari menyaring task atau kartu di board itu. Di halaman lain (Tugas saya, Dashboard, Admin), kotak cari mencari kartu dan task di semua board yang boleh dilihat dan menampilkan daftar singkat; klik hasil (atau Enter untuk hasil pertama) untuk membukanya. Ketik sebagian kata; huruf besar/kecil tidak berpengaruh. Esc mengosongkan pencarian.</p>
        <Table
          head={["Board", "Yang dicari"]}
          rows={[
            ["Board Desain", "Judul, brief, nama peminta, dan divisi. Task Finish lama yang tidak tampil di board ikut dicari ke database (label Dari arsip lama)."],
            ["Board tim", "Nama kartu, kategori, PIC, peminta, deskripsi, kolom, alasan tertahan/ditutup, subtask (nama dan PIC), dan komentar. Kartu di arsip ikut disaring."],
          ]}
        />
        <p>Pencarian dikosongkan saat pindah halaman. Halaman Divisi &amp; tim dan Audit punya kotak cari sendiri di halamannya.</p>
      </>
    ),
  },
  {
    id: "peran", title: "Peran dan hak akses", roles: ALL,
    body: (
      <>
        <p>Peran menentukan apa yang bisa dilakukan. Tim menentukan board mana yang dikerjakan. Satu orang bisa menjadi anggota lebih dari satu tim.</p>
        <Table
          head={["Peran", "Siapa", "Yang bisa dilakukan"]}
          rows={[
            ["Peminta", "Divisi lain, tanpa login", "Mengisi form request desain saja."],
            ["Anggota", "Anggota tim (mis. desainer, Prodev, Content Creator)", "Melihat dan mengerjakan board tim tempat dia menjadi anggota, plus Tugas saya. Di board tim lain yang mengundangnya sebagai tamu: melihat kartu terkait dan berkomentar."],
            ["SPV", "Satu orang per divisi", "Semua yang bisa dilakukan Admin, tetapi hanya di divisinya: board, kolom, kategori kartu, anggota tim, akun Anggota baru, Dashboard divisi, dan Audit divisinya. Tidak melihat divisi lain."],
            ["Direksi", "Akun direksi", "Melihat semua divisi, tim, dashboard, dan analitik. Tidak bisa mengubah apa pun."],
            ["Admin", "Pengelola aplikasi", "Semua, termasuk membuat divisi, menunjuk SPV, dan mengelola akun SPV, Direksi, dan Admin."],
          ]}
        />
        <Note>Admin dan SPV yang memulai, memindahkan, atau menggeser task/kartu milik PIC lain diminta konfirmasi dulu ("Mulai task milik Arum?"). Perubahan itu tercatat atas nama akun yang melakukannya di riwayat dan Audit.</Note>
        <p>Halaman pertama setelah masuk: SPV, Direksi, dan Admin membuka Dashboard; Anggota langsung membuka board timnya (anggota beberapa tim: board terakhir yang dibuka). Tampilan setiap halaman sama untuk semua peran; yang berbeda hanya data yang terlihat dan tombol yang mengubah data (Direksi hanya melihat). Di board Desain, pilih Tugas saya atau Semua di baris saringan (bawaan Semua).</p>
        <Note>Aturan akses dikunci di database. Tombol yang tidak tampil bukan sekadar disembunyikan: perubahan dari akun yang tidak berhak juga ditolak server.</Note>
      </>
    ),
  },
  {
    id: "masuk", title: "Masuk, keluar, dan menu akun", roles: ALL,
    body: (
      <>
        <Steps
          items={[
            "Buka alamat aplikasi lalu tambahkan /tim di belakangnya (halaman tim).",
            "Klik Masuk dengan akun Gmail dan pilih Gmail yang sudah didaftarkan Admin atau SPV. Halaman masuk ditujukan untuk semua tim; form request desain publik punya tautan Tim internal? Masuk ke halaman ini.",
            "Bila muncul Akun ini belum terdaftar (dengan Gmail yang sedang dipakai), minta Admin atau SPV divisi menambahkan Gmail tersebut, lalu klik Masuk dengan akun Google lain.",
            "Halaman yang bukan untuk peran Anda menampilkan Halaman ini tidak tersedia untuk peran Anda, beserta untuk siapa halaman itu dan tombol ke halaman yang boleh dibuka.",
          ]}
        />
        <p>Klik avatar di kanan atas untuk membuka menu akun: nama, email, dan peran, lalu Panduan penggunaan (halaman ini), Hubungkan ke Claude (bila konektornya sudah aktif), Salin link form request (bagi yang bisa melihat board Desain), dan Keluar. Di HP, menu akun di halaman Tim Desain juga berisi Export CSV.</p>
        <Note>Akun yang dinonaktifkan langsung tidak bisa masuk lagi. Datanya tetap tersimpan.</Note>
      </>
    ),
  },
  {
    id: "tur", title: "Tur halaman", roles: ALL,
    body: (
      <>
        <p>Saat pertama kali masuk, muncul sambutan singkat. Pilih Mulai tur untuk mengenal halaman yang sedang dibuka, atau Nanti saja. Sambutan ini hanya muncul sekali per akun.</p>
        <Steps
          items={[
            "Klik ikon tanda tanya di header, di samping lonceng.",
            "Pilih Tur halaman ini. Jumlah langkahnya terlihat di bawah tulisan itu.",
            "Bagian yang dibahas diberi bingkai oranye. Klik Lanjut atau Kembali, atau tekan panah kanan dan kiri di keyboard.",
            "Klik Lewati tur atau tekan Esc untuk berhenti kapan saja.",
          ]}
        />
        <p>Tur tersedia di Tugas saya, board Desain, board tim, Semua tim, Dashboard (semua divisi dan divisi), ringkasan tim (Sekarang dan Kinerja), profil orang, Divisi &amp; tim, Atur board, Anggota, Audit, dan form bantuan ke Tim Desain. Saat tampilan List, Timeline, atau Kalender sedang terbuka, tombol yang sama membuka tur khusus tampilan itu. Di Atur board dan Audit, tur membahas tab yang sedang terbuka. Tur Tugas saya, board, dan Dashboard juga mengenalkan header: menu utama, kotak cari, lonceng, dan menu akun.</p>
        <p>Pop-up detail kartu dan pop-up task Desain punya tur sendiri: klik ikon tanda tanya di kepala pop-up, di samping ikon Ubah. Tur itu membahas PIC, waktu di tiap kolom, subtask per tahap atau checklist, lampiran, bantuan, komentar, riwayat, dan tombol pindah.</p>
        <p>Langkah yang tidak berlaku untuk peran Anda, atau bagian yang tidak tampil di layar (mis. belum ada kartu, atau tampilan HP), dilewati otomatis. Di HP, kotak langkah pindah ke atas layar bila bagian yang dibahas ada di bawah. Menu tanda tanya juga berisi <strong>Video panduan</strong> (video peran akun Anda: Admin, SPV divisi, Direksi, atau Anggota tim; tanpa suara, penjelasan berupa teks di layar) dan membuka Panduan penggunaan ini. Panel uji coba langkah demi langkah dibuka dari bagian Uji coba dari awal sampai akhir.</p>
      </>
    ),
  },
  {
    id: "form", title: "Form request desain (untuk divisi lain)", roles: ALL,
    body: (
      <>
        <p>Divisi mana pun bisa meminta pekerjaan desain lewat form publik di halaman utama aplikasi, tanpa login. Tim Desain bisa membagikan link-nya dengan tombol Salin link form di baris saringan board Desain (link langsung tersalin, tinggal ditempel).</p>
        <Steps
          items={[
            "Isi nama, divisi, judul, kategori, deadline, dan brief. Semua isian wajib, kecuali lampiran dan link (ditandai opsional).",
            "Di brief, tulis apa yang dibutuhkan: ukuran, isi teks, dan tujuan pemakaian.",
            "Tambahkan link referensi bila ada (boleh tanpa https://).",
            "Lampirkan maksimal 5 file: foto JPG, PNG, atau WEBP (dikompres otomatis), atau PDF maksimal 5 MB per file.",
            "Klik Kirim request. Halaman Request sudah masuk menampilkan ringkasan isian (peminta, kategori, deadline, brief, lampiran, link); foto bisa diperbesar. Klik Kirim request lain untuk request berikutnya.",
          ]}
        />
        <Note>Peminta tidak bisa melihat progres atau mengubah request setelah dikirim. Untuk perubahan, hubungi Tim Desain langsung.</Note>
      </>
    ),
  },
  {
    id: "tugas", title: "Tugas saya", roles: [...TEAM, "bod"],
    body: (
      <>
        <p>Halaman Tugas saya mengumpulkan semua pekerjaan dengan PIC Anda dari semua tim: kartu, subtask, dan task desain.</p>
        <Points
          items={[
            "Pekerjaan dikelompokkan: Terlambat, Hari ini, 7 hari ke depan, Nanti, dan Tanpa deadline. Tiap kelompok menampilkan 10 baris lalu Tampilkan N lainnya. Bila tugas lebih dari 30, kelompok Nanti dan Tanpa deadline dilipat; klik judul kelompok untuk membuka atau melipatnya (pilihan ini diingat).",
            "Kotak Cari di tugas saya menyaring judul, tim, dan tahap.",
            "Bagian Dari Infarm 360 muncul di atas daftar selama ada penilaian 360° yang harus Anda isi. Isinya kemajuan (mis. 1 dari 7 selesai) dan deadline, tanpa nama yang dinilai, dan hanya Anda yang melihatnya (Admin, Direksi, dan SPV tidak). Klik Buka Infarm 360 untuk mengisi. Angkanya berubah sendiri beberapa detik setelah satu penilaian dikirim, dan tandanya menjadi Selesai setelah semuanya dikirim. Penilaian ini juga tampil di Kalender Tugas saya pada tanggal deadline-nya, tetapi tidak di Timeline atau Kalender board. Bagian ini hilang saat form penilaian ditutup.",
            "Di HP, baris pertama berisi Saring (tim, cari, Kelompokkan), pilihan Daftar atau Kalender, dan Tugas pribadi. Baris kedua: Semua, Hari ini, Minggu ini, Terlambat.",
            "Baris alat selalu sama: di kiri Daftar | Kalender dan pilihan tim (Semua tim saya atau satu tim, termasuk Pribadi); di kanan kontrol tampilan itu. Di Daftar: saring Semua, Hari ini, Minggu ini, atau Terlambat, lalu Kelompokkan. Di Kalender: Minggu | Bulan, Hari ini, dan ‹ periode ›. Bila Anda anggota beberapa tim, setiap baris punya label warna tim. Semua kelompok ada dalam satu kartu dengan judul kolom Tugas, Tim, Tahap sekarang, dan Deadline; kelompok yang kosong tetap tertulis (mis. Hari ini · tidak ada) supaya jelas memang kosong. Klik tugas membuka pop-up di halaman ini; tautan \"Buka di board\" membuka board timnya.",
            "Pilih tampilan Daftar atau Kalender. Kalender memakai warna tim supaya pembagian tugas antartim mudah dibedakan.",
            "Centang subtask langsung dari daftar untuk menandainya selesai. Subtask di tahap yang belum dicapai kartunya diberi keterangan Bisa dicentang saat kartu di tahap X; subtask di tahap yang sudah dilewati tetap bisa dicentang.",
            "Kelompok Tanpa deadline menampilkan tombol Deadline di setiap subtask yang boleh diubah, supaya tugas itu muncul di kalender.",
            "Bila belum ada tugas, halaman ini menampilkan tiga langkah awal dan tombol ke board tim. SPV yang belum menjadi anggota tim mana pun melihat Semua tugas saya, bukan Semua tim saya, beserta petunjuk menambahkan diri sebagai anggota di Divisi & tim.",
            "Bagian Bantuan yang diminta menampilkan status permintaan ke tim lain sebagai teks (oranye = belum selesai, hijau = selesai). Bagian Komentar baru di kartu yang Anda ikuti menampilkan komentar 7 hari terakhir.",
            "Tugas pribadi: tombol + Tugas pribadi mencatat tugas Anda sendiri (judul, tempat, tahap awal, deadline, catatan, dan kategori bila mau). PIC otomatis Anda, dan kartunya diberi label Pribadi.",
            "Tempat tugas pribadi: pilih board tim tempat Anda menjadi anggota (tugas tampil sebagai kartu di board itu, memakai kolom dan kategorinya), atau Tanpa board (hanya tampil di daftar dan kalender Tugas saya, dengan tahap Belum mulai → Dikerjakan → Tertahan → Selesai). Bila Anda belum menjadi anggota tim mana pun, pilihannya hanya Tanpa board. Tempat bisa diganti lewat Ubah › Tempat.",
            "Tugas tanpa board dibuka sebagai pop-up dari Tugas saya: di sana Anda bisa menambah subtask, memindahkan tahap, berkomentar, dan mengubahnya. Kategori tugas tanpa board milik Anda sendiri; buat langsung dari dialog lewat pilihan + Kategori baru….",
            "Akun yang dinonaktifkan tetap tercatat sebagai PIC di kartu dan task lamanya, dengan label nonaktif di samping namanya. Ganti PIC bila pekerjaan itu masih berjalan.",
            "Siapa yang melihat tugas pribadi: pemiliknya, SPV divisinya, Direksi, dan Admin, di board mana pun tugas itu berada. Hanya pemiliknya (dan Admin bila perlu perbaikan) yang bisa mengubahnya. Anggota lain dan tamu board tidak melihatnya (termasuk di angka kolom, Timeline, Kalender, pencarian, dan notifikasi). Tugas pribadi tidak bisa diberi tamu atau meminta bantuan tim lain, PIC subtasknya hanya pemiliknya, dan tidak dihitung di Kondisi tim maupun Kinerja tim.",
            "Pekerjaan bersama SPV dan Direksi: Admin bisa membuat divisi Manajemen dengan tim SPV (Admin › Divisi & tim), lalu memasukkan semua SPV dan Direksi sebagai anggota. Isinya terlihat semua anggotanya.",
          ]}
        />
      </>
    ),
  },
  {
    id: "notifikasi", title: "Notifikasi", roles: TEAM,
    body: (
      <>
        <p>Lonceng di header (di sebelah nama akun) menampilkan notifikasi yang menyangkut akun Anda. Angka merah = jumlah yang belum dibaca.</p>
        <Points
          items={[
            "Isinya dari kartu yang Anda ikuti (Anda PIC kartu atau subtask, pembuat, tamu yang diundang, pernah berkomentar, atau meminta bantuan dari kartu itu): komentar baru, kartu dipindahkan atau ditutup, Anda dijadikan PIC kartu atau subtask, dan bantuan yang Anda minta sudah selesai (beserta jumlah link hasil). Beberapa komentar atau penugasan di kartu yang sama digabung menjadi satu baris (mis. \"menulis 5 komentar baru\").",
            "Request desain baru: anggota Tim Desain, SPV Marketing, dan Admin menerima notifikasi setiap request yang masuk dari form (tab Request). Klik untuk membuka task di board Desain; notifikasi itu terbaca setelah task dibuka. Direksi tidak menerimanya.",
            "Pilih Belum dibaca, Semua, Request, Komentar, Bantuan, atau Pengaturan (hanya Admin). Setiap baris diawali ikon jenisnya (komentar, pindah, bantuan, penugasan) dan, untuk komentar, kutipan isinya; yang belum dibaca bertitik hijau. Klik satu notifikasi untuk membuka kartunya; Tandai semua dibaca (kanan atas panel) menghapus angka merah. Panel memuat 30 hari terakhir, 20 baris pertama lalu Tampilkan lebih banyak.",
            "Di board, kartu dengan komentar yang belum dibaca diberi garis biru dan label N komentar baru. Di detail kartu, komentar itu disorot biru di bawah pemisah Belum dibaca.",
            "Bagian Komentar dan masukan di detail kartu menampilkan 3 komentar terbaru (ditambah semua yang belum dibaca). Klik Tampilkan N komentar sebelumnya untuk melihat semuanya.",
            "Status dibaca dicatat per akun: membuka kartu tidak menghilangkan tanda untuk orang lain. Kartu dianggap dibaca saat detailnya dibuka.",
          ]}
        />
      </>
    ),
  },
  {
    id: "desain", title: "Board Tim Desain", roles: ["anggota", "spv", "bod", "admin"], team: "desain",
    body: (
      <>
        <p>Board Desain memproses request dari form. Kolomnya: Request → On Progress → Delay → Finish. Di atas board ada kartu angka Request, On Progress, Delay, Terlambat, dan Selesai bulan ini (sama dengan Dashboard). Di bawah Request, On Progress, dan Delay tertulis kelompok statusnya (belum mulai, berjalan, tertahan), yang sama dengan kelompok di board tim lain dan Dashboard. Kartunya timbul seperti tombol: klik salah satunya untuk menyaring kartu (kartu tampak tertekan), klik lagi untuk melepas.</p>
        <Table
          head={["Kolom", "Artinya"]}
          rows={[
            ["Request", "Request baru masuk. PIC ditentukan di sini; kartu tetap di Request sampai PIC memulai."],
            ["On Progress", "Sedang dikerjakan. Waktu kerja berjalan."],
            ["Delay", "Ditunda karena menunggu sesuatu (mis. bahan dari peminta). Waktu kerja berhenti."],
            ["Finish", "Selesai. Link hasil boleh diisi (opsional)."],
          ]}
        />
        <p>Alur kerja harian:</p>
        <Steps
          items={[
            "Request baru masuk ke lonceng notifikasi (tab Request). Kartu yang belum pernah dibuka akun ini diberi tanda Baru di kolom Request.",
            "Tentukan PIC dengan tombol nama desainer di kartu. PIC bisa diganti selama kartu masih di Request.",
            "PIC klik Mulai kerjakan untuk memindahkan kartu ke On Progress. Hanya PIC sendiri atau SPV/Admin yang bisa memulai task milik orang lain.",
            "Pindahkan kartu dengan menggeser (desktop) atau tombol Pindah ke… (desktop dan HP). Saat ke Delay, alasan boleh ditulis. Saat ke Finish, isi link hasil bila ada.",
            "Revisi: pindahkan kartu dari Finish ke On Progress atau Delay. Waktu kerja melanjutkan total sebelumnya.",
          ]}
        />
        <p>Di detail task (klik kartu):</p>
        <Points
          items={[
            "Ikon hijau untuk mengubah isi request, merah untuk menghapus (masuk arsip, bisa dipulihkan SPV/Admin), abu-abu untuk menutup.",
            "Checklist bisa dibagi ke beberapa orang. Setiap item punya pengerja, jadi satu task bisa dikerjakan bersama walau PIC tetap satu.",
            "Waktu kerja dirinci: di Request, di On Progress, di Delay, dan total. Hanya jam kerja Senin–Jumat 08.00–17.00 WIB yang dihitung (1 hari = 9 jam kerja).",
            "Lampiran bisa ditambahkan atau dihapus (maksimal 5). 30 hari setelah Finish, lampiran dipindahkan otomatis ke Google Drive dan link foldernya muncul di Link referensi.",
            "Riwayat mencatat semua perubahan beserta akun pelakunya.",
          ]}
        />
        <p>Lainnya: cari judul, brief, peminta, atau divisi di kotak cari header; saring per PIC (dropdown Semua PIC) dan deadline; setiap kolom menampilkan 10 kartu per halaman; Salin link form dan Export CSV ada di kanan baris saringan (Export CSV mengikuti saringan yang aktif); tampilan Board · Timeline · Kalender.</p>
        <p>Di HP, bagian atas board diringkas. Baris pertama: Saring (semua saringan dalam satu tempat: Tugas saya, PIC, deadline, dan yang terlambat; angka di tombol = jumlah saringan yang aktif), pilihan tampilan, tombol Salin link form, dan titik tiga (Export CSV). Baris kedua: tahap beserta jumlah task. Ketuk satu tahap untuk membukanya; tahap yang tidak muat ada di tombol bertanda + (mis. +4). Bila ada saringan aktif, tertulis Menampilkan X dari Y task beserta tautan Hapus saringan, dan tahap yang berisi hasil langsung dibuka.</p>
        <Note>Kartu merah bertanda Terlambat berarti sudah lewat deadline dan belum Finish. Terlambat bukan kolom.</Note>
      </>
    ),
  },
  {
    id: "board", title: "Board tim (Prodev, Content Creator, dan tim lain)", roles: ["anggota", "spv", "bod", "admin"],
    body: (
      <>
        <p>Semua tim selain Desain memakai board yang sama cara kerjanya. Kolom setiap board diatur SPV atau Admin, dan setiap kolom masuk salah satu kelompok status: Belum, Berjalan, Tertahan, atau Selesai. Warna titik di kartu angka dan kepala kolom menunjukkan kelompok itu, sama di semua board termasuk Desain: abu = belum dikerjakan, cokelat (soil) = berjalan, amber = tertahan atau Delay, hijau = selesai. Latar semua kolom sama.</p>
        <p>Istilah status berbeda antar-board, tetapi setiap kolom masuk satu kelompok status yang sama di semua board dan Dashboard:</p>
        <Table head={["Kelompok status", "Board Desain", "Board Prodev", "Tim baru (bawaan)"]} rows={[
          ["Belum mulai", "Request", "Usulan", "Antrean"],
          ["Berjalan", "On Progress", "Riset, Vendor & sampling, Uji & izin, Persiapan launching", "Dikerjakan"],
          ["Tertahan", "Delay", "Tertahan", "Tertahan"],
          ["Selesai", "Finish", "Launching", "Selesai"],
        ]} />
        <p>Nama board ("Divisi › Tim") tampil di header hijau kiri atas; pindah ke board lain lewat tab di bawah header atau dengan mengklik nama itu. Board menampilkan 4 kolom sekaligus. Kolom berikutnya terlihat sebagian di tepi kanan: geser dengan tombol panah hijau di kanan (bertuliskan sisa kolomnya, mis. +3 kolom), dengan penanda "Kolom 1–4 dari 7" di bawah board (tombol ‹ › dan titik per kolom), atau dengan menggeser touchpad ke samping. Di HP, board tim menampilkan satu kolom selebar layar: pilih tahap lewat baris nama tahap di atas board (sama dengan board Desain). Tampilan List menampilkan semua kartu dalam satu tabel per kolom board (kelompok bisa dilipat) dengan kolom Kartu, Keadaan, PIC, Target, Subtask, dan Di tahap ini. Keadaan mengumpulkan tanda penting: subtask terlambat atau lewat target (merah) dan alasan tertahan (oranye); tanda pendek berarti tidak ada masalah. Klik baris mana pun untuk membuka kartunya. Di HP, tiap kartu tampil dalam dua baris ringkas.</p>
        <p>Bagian atas board berisi kartu angka per kelompok status, Subtask terlambat, dan Selesai bulan ini. Kartu angka tampak timbul seperti tombol: klik untuk menyaring (kartu tampak tertekan), klik lagi untuk melepas. Lalu satu baris berisi saringan (Semua/Tugas saya, PIC, kategori), pilihan tampilan Board · List · Timeline · Kalender, Export CSV, dan tombol tambah kartu di paling kanan. Saat ada saringan yang aktif, muncul baris Menampilkan X dari Y kartu dengan chip setiap saringan (klik X untuk melepasnya) dan Hapus semua saringan. Saringan PIC diurutkan dari yang memegang kartu aktif terbanyak. Bila kolom tidak muat di layar, tombol bulat hijau › di tepi kanan board (dengan jumlah kolom yang tersisa, mis. +4) menggeser ke kolom berikutnya, dan tombol putih ‹ di tepi kiri kembali. Tombol ini menempel di tepi board dan ikut turun saat halaman digulir.</p>
        <p>Di HP, bagian atas board diringkas. Baris pertama: Saring (semua saringan dalam satu tempat: Tugas saya, PIC, kategori, dan subtask terlambat; angka di tombol = jumlah saringan yang aktif), pilihan tampilan, tombol tambah kartu, dan titik tiga (Export CSV dan arsip). Baris kedua: tahap beserta jumlah kartu. Ketuk satu tahap untuk membukanya; tahap yang tidak muat ada di tombol bertanda + (mis. +4). Bila ada saringan aktif, tertulis Menampilkan X dari Y kartu beserta tautan Hapus saringan, dan tahap yang berisi hasil langsung dibuka.</p>
        <p>Setiap kolom menampilkan 10 kartu; kolom yang lebih banyak punya tombol ‹ › dan keterangan "1–10 dari 23" di bawah kartu ke-10 (angka di kepala kolom tetap total). Kolom selesai hanya memuat kartu yang selesai bulan ini; tautan di bawah kolom menampilkan yang lebih lama, dan pencarian selalu menemukannya.</p>
        <p>Membuat dan mengerjakan kartu:</p>
        <Steps
          items={[
            "Klik tombol tambah kartu (namanya sama dengan sebutan kartu board itu, mis. Produk). Isi nama, PIC, target, dan deskripsi. Kategori dipilih dari daftar kategori board itu (mis. Prodev: Fertilizer, Benih BCA; Content Creator: Reels, Feed, Story); isian ini tidak muncul di board yang belum punya kategori. Di board yang mewajibkan kategori (mis. Prodev) kartu tidak bisa disimpan tanpa kategori. Kategori baru hanya ditambahkan Admin atau SPV di Atur board.",
            "Bila kategori yang dipilih punya subtask bawaan, kotak Pakai subtask bawaan tercentang: subtask dibuat otomatis di tahapnya masing-masing dengan PIC kartu. Hilangkan centangnya bila tidak perlu.",
            "Buka kartu untuk menambah subtask (tombol + Subtask). Setiap subtask wajib punya tahap: pilihannya semua tahap kartu (Tertahan tidak termasuk) dan tahap kartu sekarang terpilih lebih dulu; tombol Tambah baru aktif setelah tahap dipilih. PIC juga wajib dipilih (tombol Tambah nonaktif sampai PIC dipilih, dan PIC subtask tidak bisa dikosongkan). Subtask juga punya tanggal mulai (opsional) dan deadline. Template subtask memakai PIC kartu, jadi pilih PIC kartu dulu bila memakai template. Klik subtask untuk mengubahnya langsung.",
            "Pindahkan kartu dengan menggeser, tombol hijau di bawah detail kartu (ke kolom berikutnya, atau Lanjutkan bila kartu tertahan), atau Pindah ke…. Kolom bertanda alasan wajib (biasanya Tertahan) meminta alasan sebelum kartu dipindahkan. Kartu baru bisa pindah ke tahap berikutnya setelah semua subtask di tahap sekarang selesai. Bila masih ada yang belum, Pindah ke… menampilkan daftarnya dengan tombol Selesai dan Hapus; selesaikan atau hapus dulu, lalu pindahkan. Dialognya menyebut jumlah dan tahapnya; bila semua subtask itu boleh dicentang, tombol Tandai selesai dan pindah menyelesaikan semuanya lalu memindahkan kartu. Pindah ke Tertahan, mundur ke tahap sebelumnya, dan menutup kartu tetap bisa kapan saja.",
            "Kartu angka di atas board (Belum mulai, Berjalan, Tertahan, Subtask terlambat, Selesai bulan ini) bisa diklik untuk menyaring kartu; semua kolom tetap tampil, kartu hasil saringan tetap di tahapnya dan kolom lain kosong. Klik lagi kartu angka itu atau Hapus saringan untuk melepas.",
            "Centang subtask yang selesai. Subtask di tahap yang belum dicapai kartu baru bisa dicentang setelah kartu sampai di tahap itu (keterangan: Bisa dicentang saat kartu di tahap ini); subtask di tahap sekarang dan tahap yang sudah dilewati tetap bisa dicentang, jadi pekerjaan yang tertinggal masih bisa diselesaikan. Contohnya, kartu di Usulan harus dipindahkan ke Riset dulu sebelum subtask Riset bisa dicentang. Subtask yang sudah dicentang tetap bisa dibuka lagi, dan subtask tanpa tahap selalu bisa dicentang. Progres subtask tampil di kartu (mis. 2/5 dengan persentase di bawahnya), bersama subtask yang sedang berjalan (Sekarang) atau alasan bila kartu tertahan.",
            "Wajah kartu: baris PIC kartu (bila PIC kartu kosong, PIC subtask yang sedang berjalan dengan tanda PIC subtask), lalu jumlah komentar dan sudah berapa hari kartu di tahap ini. Di desktop, tombol Pindah ada di kanan baris itu; di HP tetap berupa tombol di bawah kartu.",
            "PIC kartu: saat membuat kartu, PIC terisi otomatis dengan pembuatnya bila ia anggota tim, dan bisa diganti. Di detail kartu tanpa PIC, tombol Jadikan X PIC kartu memakai PIC subtask yang sedang berjalan. PIC yang sudah tidak di tim tetap tertulis dengan tanda bukan anggota tim dan tombol Ganti PIC. Bila tim belum punya anggota, pilihan PIC menampilkan petunjuk menambah anggota.",
            "Subtask baru di tahap yang punya rencana tahap: deadline terisi dari akhir rencana tahap itu dan bisa diubah.",
            "Dialog Pindah menampilkan kolom tujuan sebagai pilihan besar dengan keterangan (mundur, berikutnya, lompat, alasan wajib); kolom sekarang tidak ditawarkan. Bila pekerjaan berhenti, klik Dihentikan atau Gagal launching di baris Atau tutup kartu di bawahnya, lalu tulis alasannya. Kartu keluar dari board dan masuk arsip (Lihat arsip): tabel kartu, jenis penutupan, tanggal, dan alasan, dengan tautan Buka lagi per baris.",
          ]}
        />
        <p>Detail kartu tersusun seperti detail task Desain: bagian atas (kolom, status, target, judul, kategori · pembuat · tanggal dibuat, ikon Ubah, Hapus, Tutup) dan tombol di bawah (Pindah ke… dan tombol utama) tetap terlihat saat isinya digulir. Kotak hijau berisi PIC (bisa diganti langsung), PIC subtask lain, Target, dan Pada tahap ini (berapa hari kartu di tahap sekarang, plus rencananya). Bagian Waktu di tiap kolom menunjukkan berapa hari kartu berada di setiap kolom dan totalnya, dalam hari kalender: board sampai 4 kolom memakai kotak per kolom, board dengan lebih dari 4 kolom memakai langkah bernomor (hijau = sudah dilalui, lingkaran hijau = tahap sekarang, abu-abu = belum, dengan tanggal rencana bila ada). Hari di Tertahan ditandai oranye di tahap tempat kartu berhenti. Hapus menghilangkan kartu dari board; untuk pekerjaan yang tidak dilanjutkan lebih tepat memakai Tutup kartu.</p>
        <p>Fitur di detail kartu:</p>
        <Points
          items={[
            "Subtask dikelompokkan per tahap (Usulan, Riset, …), masing-masing satu baris dengan tanggal rencananya dan jumlah selesai (mis. 0 dari 2). Tahap yang belum dicapai kartu diberi ikon gembok; aturannya ditulis sekali di bawah judul Subtask. Tahap sekarang yang belum punya subtask menampilkan tautan Tambah subtask.",
            "Rencana tahap (opsional): perkiraan mulai dan selesai per tahap. Rencana tidak mengikat; bila terlewati, kartu diberi tanda Lewat rencana, bukan Terlambat.",
            "Komentar untuk diskusi dan masukan, terlihat oleh anggota dan tamu kartu.",
            "Minta bantuan tim lain: untuk Tim Desain, Anda diarahkan ke form request desain yang sama dengan form request biasa (judul, kategori, deadline, brief, lampiran foto/PDF, link). Nama, divisi, dan keterangan kartu sudah terisi, dan setelah dikirim, halaman kembali ke kartu. Request itu masuk ke kolom Request board Desain. Bantuan ke tim lain diisi singkat di dialog dan masuk sebagai kartu di kolom pertama board tim itu. Kartu yang meminta bantuan diberi baris Bantuan beserta statusnya (Belum diambil, Dikerjakan, Selesai · N link hasil), jadi tidak perlu diingat-ingat. Di detail kartu, bagian Bantuan tim lain menampilkan PIC penolong, deadline, dan hasilnya: link (Drive, Canva, dan lain-lain) yang bisa dibuka beserta catatan penolong.",
            "Bila tim Anda yang menolong: task atau kartunya berlabel Bantuan untuk <tim> › <kartu>. Saat dipindahkan ke Finish (Desain) atau ke kolom selesai (board tim), isi link hasil dan catatan untuk peminta; keduanya langsung terlihat di kartu peminta.",
            "Undang tamu: orang dari tim lain yang sudah menjadi tamu board bisa diundang ke kartu tertentu.",
            "Riwayat: semua perubahan (termasuk sebelum → sesudah pada subtask) beserta pelakunya, tidak bisa diubah.",
          ]}
        />
        <Note>Tamu hanya melihat kartu yang terkait dengannya: diundang ke kartu, menjadi PIC kartu atau subtask, membuat kartu, atau pernah berkomentar. Tamu bisa berkomentar, tetapi tidak bisa mengubah kartu.</Note>
      </>
    ),
  },
  {
    id: "jadwal", title: "Timeline dan Kalender", roles: ["anggota", "spv", "bod", "admin"],
    body: (
      <>
        <p>Timeline dan Kalender membantu melihat apa yang harus dikerjakan dan kapan. Keduanya tersedia di board tim, board Desain, Tugas saya (Kalender), dan Board semua tim.</p>
        <Points
          items={[
            "Timeline: batang dari tanggal mulai sampai deadline. Pilih Minggu (Senin–Minggu), Bulan (satu bulan penuh), atau Kuartal (tiga bulan), lalu geser periode dengan tombol ‹ ›. Hari ini ditandai tanggal merah tebal dan satu garis merah tipis; garis bantu putus-putus menandai awal tiap minggu. Batang oranye bergaris miring dengan kata Delay atau Tertahan di depan judul = pekerjaan yang sedang tertahan. Pekerjaan yang sudah selesai tampil hijau muda dengan centang; warna itu tidak dipakai untuk pekerjaan yang belum selesai. Batangnya berakhir di tanggal selesai, bukan di deadline: selesai lebih awal = batang lebih pendek, selesai terlambat = batang sampai tanggal selesai (deadline tetap tertulis di keterangan). Kontrol periode Timeline dan Kalender selalu di kanan dengan urutan yang sama (skala, Hari ini, ‹ periode ›), jadi tidak berpindah saat berganti tampilan.",
            "Di board tim, Timeline bisa dikelompokkan per kartu atau per PIC. Per kartu, setiap baris menampilkan satu batang ringkasan (mis. 3/7 subtask) yang warnanya mengikuti keadaan kartu: cokelat muda = berjalan, oranye muda = tertahan, merah muda = ada subtask terlambat, hijau muda = selesai. Rencana tahap tampil saat baris dibuka (atau bila kartu belum punya jadwal subtask). Klik nama kartu di kiri untuk menampilkan subtasknya; klik lagi untuk menutup. Ikon di samping nama membuka detail kartu. Per PIC, setiap orang menampilkan subtask yang dipegangnya, serta target dan rencana tahap kartu yang PIC-nya dia. Kalender board tim juga menampilkan rencana tahap sebagai bar abu bergaris kiri; subtask dan target tetap ditampilkan lebih dulu.",
            "Arahkan kursor ke bar atau titik untuk melihat rinciannya: jadwal, lama, PIC, dan status (mis. 12 hari lagi atau lewat deadline). Klik untuk membuka detail.",
            "Baris alat Timeline ada di dalam kartunya: Kelompokkan dan centang Sembunyikan … tanpa jadwal pada periode ini di kiri, periode di kanan. Timeline menampilkan 10 baris per halaman (tombol ‹ › di kanan bawah). Di kiri bawah ada centang Sembunyikan yang sudah selesai (aktif bawaannya, dengan jumlahnya; pilihan ini diingat di perangkat ini) dan keterangan warna.",
            "Subtask tanpa tanggal mulai tampil sebagai titik di deadline. Yang belum punya tanggal sama sekali ada di panel Belum dijadwalkan.",
            "Kalender: tampilan Bulan atau Minggu, dengan keterangan warna di atasnya (Dikerjakan, Delay atau Tertahan, Selesai, Lewat deadline). Klik tanggal untuk melihat daftar pekerjaan hari itu; setiap pekerjaan menyebut rentangnya atau tanggal deadline-nya.",
            "Di HP, Timeline dan Kalender langsung terbuka di skala Minggu supaya tujuh hari muat di layar. Kalender Minggu di HP tampil sebagai daftar per hari (pekerjaan berentang ditulis sekali, di hari pertamanya minggu itu). Skala lain dipilih lewat dropdown di samping periode. Kelompokkan, kedua centang Sembunyikan, dan keterangan warna Timeline ada di tombol Atur tampilan di ujung kanan baris itu; baris yang disembunyikan disebut di bawah Timeline. Keterangan warna Kalender dibuka lewat tautan Keterangan warna di bawahnya.",
            "Di board Desain, task tampil dari mulai dikerjakan sampai deadline; task yang masih di Request tampil sebagai titik deadline.",
          ]}
        />
      </>
    ),
  },
  {
    id: "semua-tim", title: "Board semua tim", roles: SEE_ALL,
    body: (
      <>
        <p>Menu Board → Semua tim menampilkan ringkasan semua board yang bisa dilihat akun ini dalam satu halaman. Direksi dan Admin melihat semua divisi; SPV melihat divisinya.</p>
        <Points
          items={[
            "Ringkas: setiap tim dengan jumlah kartu per kolom dan kartu yang paling perlu dilihat.",
            "Di HP, semua saringan halaman ini (perlu perhatian, divisi, tim, orang) ada di tombol Saring, dan tampilan dipilih lewat dropdown di sampingnya.",
            "Hanya yang perlu perhatian (baris kedua, tampilan Ringkas): menyembunyikan tim yang berjalan normal, menampilkan tim dan kartu yang terlambat dan tertahan. Bila tim lebih dari 6, pilihan ini aktif saat halaman dibuka; di bawahnya tertulis jumlah tim lain tanpa masalah dengan tombol Tampilkan semua tim.",
            "Saringan divisi dan kotak Cari tim (bila tim lebih dari 6) untuk mempersempit daftar.",
            "Timeline dan Kalender: semua pekerjaan lintas tim, dikelompokkan Tim › PIC atau Tim. Di Timeline ada saringan tim dan kotak Cari orang; baris dibagi 10 per halaman.",
            "Klik Buka board untuk masuk ke board tim tersebut.",
          ]}
        />
      </>
    ),
  },
  {
    id: "dashboard", title: "Dashboard", roles: null,
    body: (
      <>
        <p>Dashboard bertingkat: <strong>semua divisi › divisi › tim › orang</strong>. Jejak di atas halaman (mis. Dashboard › Marketing › Desain) bisa diklik untuk naik satu tingkat, dan pilihan periode ikut terbawa. Periode: <strong>Minggu ini</strong>, <strong>Bulan ini</strong>, atau <strong>Pilih tanggal</strong> untuk melihat tanggal-tanggal sebelumnya (pilihan cepat Minggu lalu, 7 hari terakhir, 2 minggu terakhir, Bulan lalu, 30 hari terakhir, atau rentang sendiri); dibandingkan dengan rentang sama panjang tepat sebelumnya (selama periode masih berjalan: sampai hari yang sama, mis. 1–17 Des dibanding 1–17 Nov). Grafik aliran 8 minggu berakhir pada akhir rentang itu. Angka &quot;Terlambat sekarang&quot;, &quot;Aktif&quot;, &quot;Tertahan&quot;, dan Perlu perhatian selalu keadaan hari ini. Direksi dan Admin mulai dari semua divisi; SPV (atau siapa pun yang hanya melihat satu divisi) langsung membuka dashboard divisinya; Anggota dengan satu tim langsung membuka ringkasan timnya.</p>
        <Points
          items={[
            "Ringkasan di setiap tingkat: Selesai pada periode (naik atau turun dibanding periode sebelumnya, dengan grafik masuk dan selesai 8 minggu), Tepat waktu (meter; hijau 80% ke atas), Terlambat sekarang, Aktif, dan Tertahan (dua kotak terpisah).",
            "Grafik masuk dan selesai: garis putus-putus cokelat = pekerjaan baru masuk per minggu, area hijau = selesai per minggu. Bila garis masuk terus di atas area selesai, antrean menumpuk; keterangan Masuk dan Selesai ada di baris judul grafik ringkasan, dan kalimat di bawah grafik kartu menyimpulkan 4 minggu terakhir dengan angka (mis. 7 masuk, 5 selesai. Antrean bertambah 2.); kata stabil hanya dipakai bila jumlah masuk dan selesai sama. Arahkan kursor ke grafik untuk angka per minggu.",
            "Semua divisi: satu kartu per divisi (selesai, terlambat, aktif, tertahan, grafik masuk dan selesai, tepat waktu). Klik kartu untuk membuka divisinya. Kondisi divisi: tabel ringkas per divisi berisi persentase tepat waktu, rata-rata hari kerja per pekerjaan, pekerjaan aktif, dan yang terlambat. Perlu perhatian: 5 teratas dari semua divisi, dengan batang lama terlambat atau tertahan.",
            "Divisi: Kinerja per tim (kartu per tim; klik untuk ringkasan tim), Jumlah pekerjaan per status, 8 minggu terakhir (belum mulai, berjalan, tertahan/Delay, selesai pada akhir tiap minggu; label sumbu = tanggal Senin), Perbandingan tim periode ini dan periode sebelumnya (titik penuh = periode ini, titik kosong = periode sebelumnya, angkanya ditulis dalam kurung; garis hijau membaik, merah menurun) untuk Pekerjaan selesai dan Tepat waktu, Pekerjaan selesai per hari (lihat poin berikut), Kinerja pegawai, dan Perlu perhatian di divisi itu.",
            "Pekerjaan selesai per hari, 4 minggu terakhir: tabel seperti kalender. Di atas tertulis rentang tiap minggu (mis. 7–13 Des) dan di bawahnya hari serta tanggal (Sen 7, Sel 8, …; hari ini disorot hijau). Satu baris per tim (di tab Kinerja: per orang); angka di kotak = jumlah yang selesai hari itu, makin gelap hijaunya makin banyak, kotak kosong = tidak ada yang selesai, kotak bergaris putus-putus = hari yang belum lewat. Kolom Total = jumlah 4 minggu. Di HP tabel bisa digeser dan dimulai dari minggu terakhir.",
            "Setiap halaman Dashboard dibagi menjadi bagian dengan judul hijau besar dan garis pemisah: Ringkasan, Kinerja divisi/tim, Kinerja pegawai (hanya SPV, Direksi, Admin), dan Perlu perhatian. Di ringkasan tim: tab Sekarang = Kondisi tim saat ini dan Pekerjaan per orang; tab Kinerja = Kinerja tim dan Kinerja pegawai. Angka di kartu tim/divisi (selesai, terlambat, aktif, tertahan) tampil sebagai kotak kecil; kotak merah = ada yang terlambat, oranye = ada yang tertahan.",
            "Kinerja pegawai (hanya SPV untuk divisinya, Direksi, dan Admin): tampil sebagai Kartu bila 6 orang atau kurang, dan sebagai Peta (satu baris per orang, kotak per minggu) bila lebih dari 6. Tombol Kartu | Peta untuk mengganti; pilihan ini diingat. Di HP selalu Kartu. Urutan: yang perlu perhatian dulu. Saring dengan kotak Cari nama, Tim, dan tombol status (Kelebihan beban, Perlu perhatian, Normal, Belum ada data); daftar dibagi 15 orang per halaman.",
            "Tugas pribadi di profil orang (SPV untuk Anggota di divisinya, Direksi, dan Admin): klik nama orang untuk membuka profilnya. Bagian Tugas pribadi berisi semua tugas pribadi orang itu, di board tim maupun Tanpa board, dengan saringan Belum selesai dan Selesai 30 hari. Klik judul untuk membukanya: tugas di board tim dibuka di board-nya, tugas Tanpa board dibuka sebagai pop-up. SPV dan Direksi hanya melihat; Admin bisa mengubah, tetapi tempatnya hanya bisa diganti pemiliknya.",
            "Label status orang: Kelebihan beban (memegang 5 pekerjaan atau lebih bersamaan dan jauh di atas rekan setimnya), Perlu perhatian (3 atau lebih terlambat), Normal, atau Belum ada data. Sedang dikerjakan menghitung task, kartu, dan subtask yang belum selesai.",
            "Klik nama atau kartu orang (juga di tab Kinerja tim) untuk membuka profilnya: angka periode, pekerjaan yang sedang dikerjakan per tim, kinerja per tim, selesai per minggu, dan pekerjaan yang perlu perhatian.",
            "Perlu perhatian: kartu atau task yang tertahan/delay, terlambat, atau (board tim) lebih dari 21 hari di satu kolom; 5 teratas, lalu Tampilkan semua (15 per halaman). Klik untuk membukanya.",
            "Klik kartu tim untuk membuka ringkasan tim dengan dua tab: Sekarang dan Kinerja.",
            "Sekarang: kondisi saat ini, yaitu angka utama, Perlu perhatian di tim itu, jumlah belum selesai per kolom, selesai (Prodev: launching) terbaru, dan pekerjaan per orang.",
            "Kinerja: angka kinerja tim dengan pilihan periode (lihat bagian Kinerja tim). Di tim selain Desain, SPV, Direksi, dan Admin juga melihat Perbandingan antarorang di bawahnya (lihat bagian Kinerja tim).",
            "Export CSV di kanan atas mengunduh semua task dan kartu dari tingkat yang sedang dibuka (semua divisi, satu divisi) dalam satu file.",
          ]}
        />
      </>
    ),
  },
  {
    id: "analitik", title: "Kinerja tim", roles: ["anggota", "spv", "bod", "admin"],
    body: (
      <>
        <p>Kinerja tim ada di Dashboard → klik nama tim → tab Kinerja.</p>
        <p><strong>Kinerja Tim Desain</strong></p>
        <Points
          items={[
            "Periode: Minggu ini, Bulan ini, atau Pilih tanggal (pilihan cepat Minggu lalu, 7 hari terakhir, 2 minggu terakhir, Bulan lalu, 30 hari terakhir, atau rentang sendiri).",
            "Angka dibandingkan dengan periode tepat sebelumnya. Selama periode masih berjalan, pembandingnya dipotong sampai hari yang sama (mis. Bulan ini pada tanggal 17 dibanding tanggal 1–17 bulan lalu), supaya awal bulan tidak tampak turun. Hijau berarti membaik, merah memburuk.",
            "Kinerja tiap desainer: task selesai, persen tepat waktu, rata-rata waktu pengerjaan, rata-rata menunggu dikerjakan, dan jumlah masuk Delay.",
            "Perbandingan antardesainer, per kategori, dan per divisi. Arahkan kursor (atau ketuk di HP) ke grafik dan ikon (i) untuk penjelasan.",
            "Cetak / simpan PDF menghasilkan laporan A4 lanskap lengkap dengan daftar task selesai. Link dengan rentang tanggal bisa dibagikan.",
            "Export CSV (di samping Cetak / simpan PDF) mengunduh task yang masuk atau selesai pada periode terpilih, dengan 17 kolom (lihat bagian Export CSV).",
          ]}
        />
        <p><strong>Kinerja tim lain (mis. Prodev)</strong></p>
        <Points
          items={[
            "Periode Minggu ini, Bulan ini, atau Pilih tanggal (rentang sendiri, mis. untuk laporan), dibanding periode sebelumnya. Rentang tersimpan di alamat halaman sehingga link-nya bisa dibagikan.",
            "Kartu selesai (launching untuk Prodev), lama pengerjaan, tepat target, dan kartu baru (jumlah yang tertahan sekarang ada di tab Sekarang); hari per tahap; selesai per bulan; kinerja tiap PIC; per kategori.",
            "Kinerja tiap PIC menampilkan 6 kartu pertama; tombol di bawahnya membuka sisanya.",
            "Perbandingan antarorang (SPV, Direksi, Admin; periode mengikuti pilihan di atasnya): Pekerjaan selesai per orang (urut terbanyak, angka periode sebelumnya dalam kurung), Tepat waktu (titik penuh = periode ini, titik kosong = periode sebelumnya), Lama pengerjaan per kartu (tiap titik = satu orang, garis putus-putus = nilai tengah tim, merah = jauh lebih lama dari biasanya di tim ini), dan Pekerjaan selesai per hari per orang. Daftar menampilkan 8 orang; tombol di bawahnya membuka sisanya.",
            "Export CSV (di samping pilihan periode) mengunduh kartu yang dibuat, selesai, atau ditutup pada periode terpilih.",
          ]}
        />
      </>
    ),
  },
  {
    id: "export-csv", title: "Export CSV", roles: ["anggota", "spv", "bod", "admin"],
    body: (
      <>
        <p>File CSV bisa dibuka di Excel atau Google Sheets. Isinya hanya data yang memang bisa dilihat akun ini. Waktu dihitung dalam menit, hanya jam kerja Senin–Jumat 08.00–17.00 WIB.</p>
        <Points
          items={[
            "Board Desain dan Kinerja Tim Desain: format Desain 17 kolom (Judul, Kategori, Status, PIC, Deadline, Divisi, Nama Requester, Dikirim, Selesai, menit di Request, On Progress, dan Delay, Total Menit, Checklist, Lampiran, Link Referensi, Link Hasil). Di board mengikuti saringan dan pencarian; di Kinerja mengikuti periode.",
            "Board tim lain, Kinerja tim lain, dan Dashboard (Export CSV semua tim): satu format untuk semua tim, satu baris per task atau kartu. Kolomnya: Divisi tim, Tim, Judul, Kategori, Kolom, Kelompok status, PIC, Peminta, Divisi peminta, Deadline/target, Dibuat, Selesai/ditutup, menit belum mulai, berjalan, dan tertahan, Total menit, Subtask/checklist, Alasan tertahan/ditutup, Link hasil.",
            "Menit di format gabungan mengikuti kelompok status kolom. Untuk task Desain: Request = belum mulai, On Progress = berjalan, Delay = tertahan. Waktu di kolom selesai tidak dihitung.",
            "Board tim: kartu yang ditutup ikut diekspor saat mencari atau membuka arsip.",
          ]}
        />
      </>
    ),
  },
  {
    id: "admin-divisi", title: "Admin divisi: Divisi & tim", roles: ["spv", "admin"],
    body: (
      <>
        <p>Menu Admin → Divisi &amp; tim (SPV: Admin divisi). SPV hanya melihat dan mengatur divisinya.</p>
        <Steps
          items={[
            "Divisi baru dan SPV divisi: hanya Admin. Divisi yang dipilih di kiri ditandai garis hijau; nama divisi (Ganti nama) dan SPV divisi ada di kartu paling atas.",
            "Tim di divisi tampil sebagai tabel: nama tim (klik untuk membuka board-nya), urutan kolom board, anggota, dan tautan Atur board.",
            "SPV melihat dan mengatur semua tim divisinya, tetapi tidak otomatis menjadi anggota tim. Supaya bisa dipilih menjadi PIC, centang tim untuk SPV di daftar orang (atau Jadikan anggota di Atur board). Tabel tim menulis bila SPV belum menjadi anggota tim itu. Tim tanpa anggota menulis Belum ada anggota dengan tombol Tambah.",
            "Tim baru: klik Tim baru di divisi, isi nama tim dan sebutan kartu (sekaligus nama tombol tambah kartu di board). Pilih kolom bawaan (Antrean → Dikerjakan → Tertahan → Selesai) atau salin kolom dan kategori dari board lain.",
            "Anggota baru: tombol Anggota baru membuka dialog; isi Gmail dan nama, lalu centang tim. Akun baru otomatis berperan Anggota. SPV hanya bisa menambah Anggota.",
            "Atur tim seseorang lewat tabel orang: satu kolom centang per tim. Daftar orang punya kotak cari dan dibagi 20 orang per halaman. Penjelasan peran ada di bagian Peran dan hak akses di panduan ini.",
            "Mengeluarkan orang dari tim tidak mengganti PIC kartu dan subtask yang sedang ia pegang. Pesan setelah dikeluarkan menyebut berapa kartu dan subtask yang masih memakai namanya; ganti PIC-nya di board. Di Dashboard › tim › Pekerjaan per orang, namanya ditandai \"bukan anggota tim\" sampai PIC-nya diganti.",
            "Di HP, divisi dipilih dari dropdown di atas, dan tim setiap orang tampil sebagai tombol centang bernama tim.",
            "Nonaktifkan akun yang tidak dipakai. Akun nonaktif tidak bisa masuk, tetapi pekerjaannya tetap ada. Aktifkan lagi kapan saja.",
          ]}
        />
      </>
    ),
  },
  {
    id: "atur-board", title: "Admin divisi: Atur board", roles: ["spv", "admin"],
    body: (
      <>
        <p>Menu Admin → Atur board, lalu pilih board. Pengaturan dibagi per tab: Info, Kolom, Kategori kartu, Anggota, Fitur, dan Hapus board; panel di kanan merangkum isi tab lain (klik untuk membukanya). Di HP, bagian itu dipilih dari dropdown Bagian. Perubahan langsung berlaku untuk semua orang di board itu.</p>
        <Points
          items={[
            "Info board: nama, deskripsi, divisi, dan sebutan kartu (mis. Produk). Sebutan kartu sekaligus menjadi nama tombol tambah kartu di board, dan judul dialognya Produk baru.",
            "Kolom: tambah, ganti nama, ubah urutan, pilih kelompok status, dan centang alasan wajib. Kolom yang masih berisi kartu (termasuk arsip) tidak bisa dihapus. Ganti nama kolom ikut mengubah subtask bawaan di semua kategori. Kartu juga bisa ditutup sebagai Dihentikan atau Gagal launching (alasan wajib) lalu masuk Arsip.",
            "Kategori kartu: daftar kategori board ini (tiap tim punya daftarnya sendiri, mis. Content Creator: Reels, Feed, Story). Tambah, ganti nama, urutkan dengan panah, dan hapus. Ganti nama ikut mengubah kartu yang memakainya; kategori yang sudah dipakai kartu (termasuk arsip) tidak bisa dihapus.",
            "Subtask bawaan per kategori (opsional): klik Ubah pada kategori, lalu isi subtask di tiap tahap. Tahap = kolom board, sama untuk semua kategori; yang berbeda hanya subtasknya (mis. Reels punya subtask di Ide dan Dikerjakan, Story tanpa subtask).",
            "Kategori wajib diisi: bila dinyalakan, kartu baru harus berkategori (kecuali permintaan bantuan dari tim lain). Bawaannya mati; Prodev menyala.",
            "Fitur: subtask, tamu, dan minta bantuan bisa dinyalakan atau dimatikan per board.",
            "Anggota dan tamu: anggota mengerjakan board; tamu hanya melihat kartu terkait dan berkomentar. PIC hanya bisa dipilih dari anggota board. Tambah orang lewat daftar Pilih orang (ketik nama atau email untuk mencari); daftar anggota menampilkan 10 orang lalu Tampilkan N lainnya.",
            "Hapus board (tab sendiri): hanya board yang belum pernah berisi kartu, supaya riwayat pekerjaan tidak hilang.",
          ]}
        />
        <p><strong>Board Tim Desain</strong>: kolomnya tetap (Request → On Progress → Delay → Finish), jadi yang diatur di sini hanya anggota dan tamu. Fitur khusus Desain (form request publik, hanya PIC yang memulai, waktu kerja, lampiran ke Google Drive) berjalan otomatis.</p>
      </>
    ),
  },
  {
    id: "admin", title: "Admin: Anggota dan Audit", roles: ["spv", "admin", "bod"],
    body: (
      <>
        <p><strong>Anggota</strong> (hanya Admin): tabel Orang · Peran · Tim · Status. Tombol Tambah anggota di kanan atas membuka dialog (Gmail, nama, peran). Ubah peran dari pilihan di tiap baris; Nonaktifkan dan Aktifkan berupa tautan di ujung baris. Keduanya meminta konfirmasi yang menyebut akibatnya sebelum disimpan; hapus hanya untuk akun nonaktif. Kolom Tim menulis tim akun itu (mis. "Marketing › Desain" atau "SPV divisi Product Development"); tulisan oranye berarti akun itu belum masuk tim atau belum menjadi SPV divisi mana pun. Nama bisa diganti lewat ikon pensil di samping nama: PIC task, pengerja checklist, PIC kartu, dan PIC subtask yang memakai nama lama ikut diganti (riwayat dan komentar lama tetap). Setiap akun harus punya nama yang berbeda. Database selalu menyisakan minimal satu Admin aktif. Di atas daftar ada kotak cari, saringan peran, divisi, dan status; di kanannya jumlah per peran dan Belum masuk tim (klik untuk menyaring). Daftar dibagi 20 orang per halaman.</p>
        <p>Di HP, saringan peran, divisi, dan status di Anggota serta divisi, tim, aksi, pelaku, dan penanda di Audit ada di satu tombol Saring. Angka di tombol adalah jumlah saringan yang aktif; Hapus saringan melepas semuanya. Periode Audit dipilih dari dropdown di sampingnya.</p>
        <p><strong>Audit</strong> (Admin dan Direksi untuk semua divisi, Direksi lihat saja; SPV untuk divisinya) punya tiga tab:</p>
        <ul>
          <li><strong>Pekerjaan</strong>: semua perubahan task Desain dan kartu semua board (termasuk subtask dan tugas pribadi yang boleh dilihat). Saring dengan kotak cari (judul atau pelaku), divisi, tim, jenis aksi, dan periode (Minggu ini, Bulan ini, Pilih tanggal). Perubahan bertanda <strong>Perlu dicek</strong> (tulisan oranye tua dengan ikon): deadline/target dimundurkan setelah lewat, dihapus oleh orang yang bukan PIC, selesai lalu dibuka lagi 3 kali atau lebih dalam 30 hari, atau diubah di luar jam kerja. Ini penanda, bukan tuduhan. Klik baris untuk membuka task atau kartunya. Export CSV (kanan atas, di samping periode) mengikuti saringan.</li>
          <li><strong>Pengaturan</strong>: perubahan akun (tambah, hapus, peran, aktif/nonaktif, nama), divisi (tambah, nama, SPV), board (tim baru, info, fitur, hapus), kolom, anggota dan tamu board, serta kategori. <strong>Perubahan penting</strong> (peran naik ke Admin, SPV, atau Direksi; akun Admin dinonaktifkan atau dihapus; SPV divisi baru) diberi tanda dan juga dikirim ke lonceng semua Admin.</li>
          <li><strong>Task dan kartu terhapus</strong>: Pulihkan task Desain (SPV Marketing, Admin) atau kartu board (Admin, SPV divisinya).</li>
        </ul>
        <p>Semua riwayat ditulis otomatis oleh database dan tidak bisa diubah atau dihapus siapa pun, termasuk Admin. Riwayat pengaturan mulai dicatat sejak fitur ini dipasang.</p>
        <Note>Lebih aman menonaktifkan akun daripada menghapusnya: task dan kartu menyimpan nama PIC, jadi nama lama tetap tampil walau akunnya dihapus.</Note>
      </>
    ),
  },
  {
    id: "direksi", title: "Untuk Direksi", roles: ["bod", "admin"],
    body: (
      <Points
        items={[
          "Mulai dari Dashboard untuk gambaran semua divisi, lalu Board → Semua tim untuk melihat pekerjaan yang perlu perhatian.",
          "Untuk mencoba seluruh alur sendiri, buka bagian Uji coba dari awal sampai akhir, lalu Mulai uji coba (butuh akses Admin selama uji coba).",
          "Semua board, detail kartu, riwayat, dan analitik bisa dibuka. Tombol ubah tidak tampil dan database menolak perubahan dari akun Direksi.",
          "Laporan Desain bisa dicetak dari Dashboard → Desain → Kinerja → Cetak / simpan PDF.",
        ]}
      />
    ),
  },
  {
    // 21 Des 2026: konektor Claude (server MCP supabase/functions/mcp, tahap 2: membaca + tiga perubahan, 24 Des 2026). Masih diuji di develop.
    id: "claude", title: "Bertanya lewat Claude (uji coba)", roles: ALL,
    body: (
      <>
        <p>Infarm Task Manager bisa disambungkan ke Claude sebagai konektor. Setelah tersambung, pegawai cukup bertanya, misalnya &quot;tugas saya minggu ini apa saja?&quot;, dan Claude menjawab dari data aplikasi ini. Fitur ini masih diuji dan belum dibuka untuk semua pegawai.</p>
        <Points
          items={[
            "Menyambungkan: buka menu akun › Hubungkan ke Claude, lalu klik Salin link (tersedia bila konektornya sudah aktif; di sana juga ada video tutorial). Di Claude, klik nama profil › Pengaturan › Plugin › Temukan dan tambahkan plugin lainnya › Tambahkan › Tambahkan konektor kustom, tempel link di URL server, lalu klik Lanjutkan dan Tambahkan. Browser terbuka sendiri: masuk dengan Gmail yang terdaftar, periksa akunnya, lalu klik Izinkan.",
            "Yang bisa ditanyakan: profil dan tim saya, Tugas saya (bisa per periode atau hanya yang terlambat), jadwal dan deadline suatu periode, yang perlu perhatian (terlambat, tertahan, lewat rencana tahap, terlalu lama di satu kolom), daftar board, ringkasan board, pencarian kartu dan task Desain, detail satu kartu atau task, request desain baru, dan ringkasan semua tim.",
            "Contoh pertanyaan: \"Tugas saya yang terlambat apa saja?\", \"Deadline tim Prodev bulan ini?\", \"Kartu pupuk organik sudah sampai mana?\", \"Ada request desain baru hari ini?\", \"Bandingkan beban kerja semua tim bulan ini\".",
            "Claude bertanya balik bila pertanyaannya kurang jelas: board tidak disebut padahal akun bisa melihat beberapa board, judul kartu cocok dengan beberapa kartu, atau nama orang cocok dengan beberapa akun. Jawab dengan memilih salah satu pilihannya.",
            "Hak aksesnya sama dengan di aplikasi: Anggota hanya timnya, tamu hanya kartu yang terkait dengannya, SPV divisinya, Direksi dan Admin semua divisi.",
            "Susunan tim juga bisa ditanyakan: \"Siapa saja anggota tim Prodev?\", \"Kolom board Prodev apa saja?\".",
            "Cara memakai aplikasi, riwayat, dan kinerja juga bisa ditanyakan: \"Bagaimana cara menutup kartu?\", \"Siapa yang mengubah target kartu ini?\". Riwayat lintas kartu dan kinerja per orang hanya untuk SPV (divisinya), Direksi, dan Admin.",
            "Kartu board tim dan tugas pribadi: Claude bisa membuat kartu, mengubah judul, deskripsi, kategori, PIC, dan target, menambah dan mengubah subtask, menandai subtask selesai, memindahkan kartu, menulis komentar, dan mencatat tugas pribadi. Contoh: \"Buat kartu Pupuk organik di board Prodev, target 31 Januari\".",
            "Bantuan Tim Desain: request bisa dikirim dari sebuah kartu (judul, kategori, deadline, dan brief wajib). Lampiran file tidak bisa dikirim lewat Claude; pakai link atau form di aplikasi.",
            "Task Desain (Tim Desain, SPV Marketing, Admin): menentukan PIC, memindahkan task beserta alasan Delay atau link hasil, dan mengisi checklist. Task hanya bisa dimulai oleh PIC-nya, SPV Marketing, atau Admin.",
            "Claude menampilkan ringkasan dulu; data baru berubah setelah Anda menyetujuinya. Periksa ringkasannya, terutama nama kartu, PIC, dan tanggal.",
            "Aturan aplikasi tetap berlaku: kolom Tertahan wajib alasan, PIC harus anggota tim, kartu tidak bisa pindah maju selama subtask di tahap sekarang belum selesai, tamu hanya bisa berkomentar, dan Direksi hanya melihat. Perubahan tercatat di riwayat atas nama akun Anda.",
            "Yang tetap dikerjakan di aplikasi: menghapus, mengarsipkan, dan menutup kartu, mengirim lampiran, serta mengatur akun, peran, divisi, dan board. Claude memberi tautannya.",
            "Mencabut akses: buka /oauth/izin (Aplikasi terhubung) saat sudah masuk, lalu Cabut akses. Memutus konektor di Claude juga menghentikan pemakaiannya.",
          ]}
        />
      </>
    ),
  },
  {
    id: "masalah", title: "Pertanyaan umum dan masalah", roles: ALL,
    body: (
      <Table
        head={["Yang terjadi", "Penyebab dan solusi"]}
        rows={[
          ["Tidak bisa masuk / akun belum terdaftar", "Gmail belum didaftarkan atau sudah dinonaktifkan. Hubungi Admin atau SPV divisi."],
          ["Halaman tidak tersedia untuk peran Anda", "Halaman itu khusus peran atau tim lain. Gunakan menu yang tampil di akun Anda."],
          ["Board atau kartu tidak terlihat", "Akun Anda belum menjadi anggota tim itu, atau sebagai tamu, kartu itu tidak terkait dengan akun Anda. Minta SPV menambahkan Anda ke tim atau mengundang Anda ke kartu."],
          ["Tidak bisa memulai task desain", "Hanya PIC task itu, SPV, atau Admin yang bisa memulai. Minta PIC diganti bila perlu."],
          ["Diminta menulis alasan", "Kolom tujuan mewajibkan alasan (mis. Tertahan), atau kartu ditutup sebagai Dihentikan/Gagal."],
          ["Waktu kerja tidak bertambah", "Hanya jam kerja Senin–Jumat 08.00–17.00 WIB yang dihitung, dan waktu berhenti di Delay dan Finish. Hari libur nasional belum dikecualikan."],
          ["Data gagal dimuat", "Biasanya koneksi terputus. Klik Coba lagi. Bila terus muncul, hubungi Admin."],
          ["Lampiran task lama tidak ada", "30 hari setelah Finish lampiran dipindahkan ke Google Drive. Buka link folder di Link referensi."],
        ]}
      />
    ),
  },
];

const fits = (section, member) => {
  if (!section.roles || member.role === "admin") return true;
  if (!section.roles.includes(member.role)) return false;
  if (section.team === "desain" && member.role === "anggota") return inTeam(member, "desain");
  return true;
};

export default function GuidePage() {
  const { member } = useOutletContext();
  const [all, setAll] = useState(member.role === "admin");
  const shown = useMemo(() => SECTIONS.filter((s) => all || fits(s, member)), [all, member]);

  // Tautan langsung ke satu bagian (mis. /tim/panduan#uji-coba): gulir ke bagian itu setelah tampil.
  useEffect(() => {
    const id = decodeURIComponent((window.location.hash || "").slice(1));
    if (!id) return;
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 150);
    return () => clearTimeout(t);
  }, []);

  // 21.22 (16 Des 2026): daftar isi menempel saat digulir dan menandai bagian yang sedang dibaca.
  const [current, setCurrent] = useState(shown[0]?.id);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const els = shown.map((x) => document.getElementById(x.id)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top);
      if (vis[0]) setCurrent(vis[0].target.id);
    }, { rootMargin: "-10% 0px -70% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [shown]);

  return (
    <div className="guide">
      {/* Panduan dicetak tegak (halaman lain, mis. laporan analitik, memakai A4 lanskap). Hanya berlaku selama halaman ini terbuka. */}
      <style>{"@media print { @page { size: A4 portrait; margin: 14mm; } }"}</style>
      <div className="pd-title-row">
        <div className="stack" style={{ gap: 4 }}>
          <h1 className="h-page" style={{ margin: 0 }}>Panduan penggunaan</h1>
          <p className="small muted no-print" style={{ margin: 0 }}>Ditulis untuk semua peran. Pilih Untuk peran saya supaya hanya bagian yang Anda pakai yang tampil.</p>
          <p className="small muted print-only" style={{ margin: 0 }}>Infarm Task Manager · {all ? "semua peran" : `untuk peran ${roleLabel(member.role)}`}</p>
        </div>
        <span className="row no-print" style={{ gap: 8 }}>
          {/* Satu dropdown menggantikan dua tombol sejajar (21.22). */}
          <Select className="select guide-role" aria-label="Bagian yang ditampilkan" value={all ? "semua" : "peranku"} onChange={(e) => setAll(e.target.value === "semua")}>
            <option value="peranku">Untuk peran saya: {roleLabel(member.role)}</option>
            <option value="semua">Semua peran</option>
          </Select>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Cetak / simpan PDF</button>
        </span>
      </div>

      <div className="guide-layout">
        <nav className="guide-toc no-print" aria-label="Daftar isi">
          <ol>{shown.map((s, i) => <li key={s.id}><a href={`#${s.id}`} className={current === s.id ? "on" : ""} aria-current={current === s.id ? "location" : undefined}>{i + 1}. {s.title}</a></li>)}</ol>
        </nav>
        <div className="guide-body">
          {shown.map((s, i) => (
            <section key={s.id} id={s.id} className="guide-section" aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`} className="h-section">{i + 1}. {s.title}</h2>
              {s.body}
            </section>
          ))}
          <p className="small muted">Ada yang belum jelas atau alur di aplikasi berbeda dengan panduan ini? Hubungi Admin. <Link to={homePath(member)}>Kembali ke halaman utama</Link>.</p>
        </div>
      </div>
    </div>
  );
}
