// Data dummy board Tim Prodev untuk mode uji coba (dibuat otomatis oleh supabase/tools/gen-dummy-prodev.py).
// Angka *Ago/due/target = hari relatif terhadap saat data dibuat di browser.
export const DUMMY_TEMPLATES = {"Fertilizer": [{"column": "Riset", "title": "Kumpulkan kebutuhan dari Sales"}, {"column": "Riset", "title": "Bandingkan 5 produk kompetitor"}, {"column": "Vendor & sampling", "title": "Hubungi 3 maklon"}, {"column": "Vendor & sampling", "title": "Bandingkan MOQ dan harga"}, {"column": "Vendor & sampling", "title": "Terima dan cek sample"}, {"column": "Uji & izin", "title": "Uji aplikasi di tanaman"}, {"column": "Uji & izin", "title": "Cek endapan setelah 2 minggu"}, {"column": "Uji & izin", "title": "Daftar izin edar Kementan"}, {"column": "Persiapan launching", "title": "Brief label ke Tim Desain"}, {"column": "Persiapan launching", "title": "Produksi batch pertama"}, {"column": "Persiapan launching", "title": "Isi SKU dan umumkan ke Sales"}], "Benih BCA": [{"column": "Riset", "title": "Pilih varietas"}, {"column": "Vendor & sampling", "title": "Kontrak dengan penangkar"}, {"column": "Uji & izin", "title": "Uji tanam di 2 lokasi"}, {"column": "Uji & izin", "title": "Catat daya kecambah"}, {"column": "Uji & izin", "title": "Lengkapi dokumen pelepasan varietas"}, {"column": "Persiapan launching", "title": "Desain sachet ke Tim Desain"}, {"column": "Persiapan launching", "title": "Isi SKU dan umumkan ke Sales"}], "Pot & Polybag": [{"column": "Riset", "title": "Kumpulkan keluhan produk lama"}, {"column": "Vendor & sampling", "title": "Survei 2 pabrik"}, {"column": "Vendor & sampling", "title": "Uji ketebalan sample"}, {"column": "Uji & izin", "title": "Uji jemur 14 hari"}, {"column": "Persiapan launching", "title": "Tentukan isi per pak"}, {"column": "Persiapan launching", "title": "Isi SKU dan umumkan ke Sales"}], "Media Tanam": [{"column": "Riset", "title": "Cek permintaan di marketplace"}, {"column": "Vendor & sampling", "title": "Minta penawaran 2 supplier"}, {"column": "Vendor & sampling", "title": "Cek kadar EC"}, {"column": "Uji & izin", "title": "Uji kembang blok"}, {"column": "Persiapan launching", "title": "Isi SKU dan umumkan ke Sales"}], "Garden Tools": [{"column": "Riset", "title": "Bandingkan produk kompetitor"}, {"column": "Vendor & sampling", "title": "Minta sample 2 pemasok"}, {"column": "Uji & izin", "title": "Uji ketahanan"}, {"column": "Persiapan launching", "title": "Foto produk ke Tim Desain"}, {"column": "Persiapan launching", "title": "Isi SKU dan umumkan ke Sales"}]};
export const DUMMY_PRODEV = [
 {
  "id": "5eed0000-0000-0000-0000-000000000001",
  "title": "Pupuk Organik Cair 1 L",
  "category": "Fertilizer",
  "pic": "Prodev 1",
  "requestedBy": "Sales",
  "description": "POC kemasan 1 L untuk tanaman sayur dan buah, harga di bawah kompetitor.",
  "target": 83,
  "column": "Vendor & sampling",
  "createdAgo": 25,
  "columnSinceAgo": 12,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 22,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 12,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000000",
    "column": "Riset",
    "title": "Kumpulkan kebutuhan dari Sales",
    "pic": "Prodev 1",
    "due": -19,
    "done": true,
    "doneAgo": 20,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000001",
    "column": "Riset",
    "title": "Bandingkan 5 produk kompetitor",
    "pic": "Prodev 1",
    "due": -19,
    "done": true,
    "doneAgo": 20,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000002",
    "column": "Vendor & sampling",
    "title": "Hubungi 3 maklon",
    "pic": "Prodev 2",
    "due": -8,
    "done": true,
    "doneAgo": 9,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000003",
    "column": "Vendor & sampling",
    "title": "Bandingkan MOQ dan harga",
    "pic": "Prodev 1",
    "due": -2,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000004",
    "column": "Vendor & sampling",
    "title": "Terima dan cek sample",
    "pic": "Prodev 1",
    "due": 9,
    "done": false,
    "doneAgo": null,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000005",
    "column": "Uji & izin",
    "title": "Uji aplikasi di tanaman",
    "pic": "Prodev 2",
    "due": 29,
    "done": false,
    "doneAgo": null,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000006",
    "column": "Uji & izin",
    "title": "Cek endapan setelah 2 minggu",
    "pic": "Prodev 1",
    "due": 30,
    "done": false,
    "doneAgo": null,
    "pos": 7
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000007",
    "column": "Uji & izin",
    "title": "Daftar izin edar Kementan",
    "pic": "Prodev 1",
    "due": 31,
    "done": false,
    "doneAgo": null,
    "pos": 8
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000008",
    "column": "Persiapan launching",
    "title": "Brief label ke Tim Desain",
    "pic": "Prodev 2",
    "due": 46,
    "done": false,
    "doneAgo": null,
    "pos": 9
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000009",
    "column": "Persiapan launching",
    "title": "Produksi batch pertama",
    "pic": "Prodev 1",
    "due": 47,
    "done": false,
    "doneAgo": null,
    "pos": 10
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000000a",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": 48,
    "done": false,
    "doneAgo": null,
    "pos": 11
   }
  ],
  "comments": [
   {
    "name": "Sales 1",
    "body": "Pelanggan toko tani minta juga ukuran 500 ml.",
    "ago": 0.05
   },
   {
    "name": "Prodev 1",
    "body": "Noted, saya tanyakan MOQ 500 ml sekalian ke maklon.",
    "ago": 0.02
   }
  ],
  "help": {
   "id": "5eed0002-0000-0000-0000-000000000000",
   "task": "5eed0003-0000-0000-0000-000000000000",
   "target": "desain",
   "title": "Label kemasan Pupuk Organik Cair 1 L",
   "detail": "Ukuran 10x14 cm. Komposisi dan nomor izin menyusul.",
   "due": 12,
   "ago": 1
  },
  "position": 1
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000002",
  "title": "Polybag Premium 40x40",
  "category": "Pot & Polybag",
  "pic": "Prodev 2",
  "requestedBy": "Sales",
  "description": "Polybag lebih tebal (0,15 mm) dan tahan UV untuk tanaman buah.",
  "target": 43,
  "column": "Vendor & sampling",
  "createdAgo": 25,
  "columnSinceAgo": 15,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 23,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 15,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000064",
    "column": "Riset",
    "title": "Kumpulkan keluhan produk lama",
    "pic": "Prodev 2",
    "due": -20,
    "done": true,
    "doneAgo": 21,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000065",
    "column": "Vendor & sampling",
    "title": "Survei 2 pabrik",
    "pic": "Prodev 2",
    "due": -11,
    "done": true,
    "doneAgo": 12,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000066",
    "column": "Vendor & sampling",
    "title": "Uji ketebalan sample",
    "pic": "Prodev 1",
    "due": 5,
    "done": false,
    "doneAgo": null,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000067",
    "column": "Uji & izin",
    "title": "Uji jemur 14 hari",
    "pic": "Prodev 2",
    "due": 27,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000068",
    "column": "Persiapan launching",
    "title": "Tentukan isi per pak",
    "pic": "Prodev 2",
    "due": 42,
    "done": false,
    "doneAgo": null,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000069",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": 43,
    "done": false,
    "doneAgo": null,
    "pos": 6
   }
  ],
  "comments": [],
  "help": null,
  "position": 2
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000003",
  "title": "Cocopeat Blok 5 kg",
  "category": "Media Tanam",
  "pic": "Prodev 2",
  "requestedBy": "Sales",
  "description": "",
  "target": 64,
  "column": "Vendor & sampling",
  "createdAgo": 17,
  "columnSinceAgo": 7,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 13,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 7,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-0000000000c8",
    "column": "Riset",
    "title": "Cek permintaan di marketplace",
    "pic": "Prodev 2",
    "due": -10,
    "done": true,
    "doneAgo": 11,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000000c9",
    "column": "Vendor & sampling",
    "title": "Minta penawaran 2 supplier",
    "pic": "Prodev 2",
    "due": -3,
    "done": true,
    "doneAgo": 4,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000000ca",
    "column": "Vendor & sampling",
    "title": "Cek kadar EC",
    "pic": "Prodev 1",
    "due": 5,
    "done": false,
    "doneAgo": null,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000000cb",
    "column": "Uji & izin",
    "title": "Uji kembang blok",
    "pic": "Prodev 2",
    "due": 27,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000000cc",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 2",
    "due": 42,
    "done": false,
    "doneAgo": null,
    "pos": 5
   }
  ],
  "comments": [],
  "help": null,
  "position": 3
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000004",
  "title": "Benih Tomat Cherry",
  "category": "Benih BCA",
  "pic": "Prodev 1",
  "requestedBy": "Marketing",
  "description": "",
  "target": 69,
  "column": "Riset",
  "createdAgo": 16,
  "columnSinceAgo": 11,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 11,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-00000000012c",
    "column": "Riset",
    "title": "Pilih varietas",
    "pic": "Prodev 1",
    "due": 1,
    "done": false,
    "doneAgo": null,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000012d",
    "column": "Vendor & sampling",
    "title": "Kontrak dengan penangkar",
    "pic": "Prodev 1",
    "due": 25,
    "done": false,
    "doneAgo": null,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000012e",
    "column": "Uji & izin",
    "title": "Uji tanam di 2 lokasi",
    "pic": "Prodev 2",
    "due": 40,
    "done": false,
    "doneAgo": null,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000012f",
    "column": "Uji & izin",
    "title": "Catat daya kecambah",
    "pic": "Prodev 1",
    "due": 41,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000130",
    "column": "Uji & izin",
    "title": "Lengkapi dokumen pelepasan varietas",
    "pic": "Prodev 1",
    "due": 42,
    "done": false,
    "doneAgo": null,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000131",
    "column": "Persiapan launching",
    "title": "Desain sachet ke Tim Desain",
    "pic": "Prodev 2",
    "due": 57,
    "done": false,
    "doneAgo": null,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000132",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": 58,
    "done": false,
    "doneAgo": null,
    "pos": 7
   }
  ],
  "comments": [
   {
    "name": "Marketing 1",
    "body": "Bisa launching sebelum Ramadan? Kami siapkan kampanye.",
    "ago": 1
   }
  ],
  "help": null,
  "position": 4
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000005",
  "title": "Benih Selada Keriting",
  "category": "Benih BCA",
  "pic": "Prodev 1",
  "requestedBy": "Sales",
  "description": "",
  "target": 55,
  "column": "Uji & izin",
  "createdAgo": 40,
  "columnSinceAgo": 15,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 38,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 29,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 15,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000190",
    "column": "Riset",
    "title": "Pilih varietas",
    "pic": "Prodev 1",
    "due": -35,
    "done": true,
    "doneAgo": 36,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000191",
    "column": "Vendor & sampling",
    "title": "Kontrak dengan penangkar",
    "pic": "Prodev 1",
    "due": -26,
    "done": true,
    "doneAgo": 27,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000192",
    "column": "Uji & izin",
    "title": "Uji tanam di 2 lokasi",
    "pic": "Prodev 2",
    "due": -11,
    "done": true,
    "doneAgo": 12,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000193",
    "column": "Uji & izin",
    "title": "Catat daya kecambah",
    "pic": "Prodev 1",
    "due": 5,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000194",
    "column": "Uji & izin",
    "title": "Lengkapi dokumen pelepasan varietas",
    "pic": "Prodev 1",
    "due": 9,
    "done": false,
    "doneAgo": null,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000195",
    "column": "Persiapan launching",
    "title": "Desain sachet ke Tim Desain",
    "pic": "Prodev 2",
    "due": 29,
    "done": false,
    "doneAgo": null,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000196",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": 30,
    "done": false,
    "doneAgo": null,
    "pos": 7
   }
  ],
  "comments": [],
  "help": null,
  "position": 5
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000006",
  "title": "Fungisida Organik 500 ml",
  "category": "Fertilizer",
  "pic": "Prodev 2",
  "requestedBy": "Sales",
  "description": "",
  "target": 97,
  "column": "Uji & izin",
  "createdAgo": 61,
  "columnSinceAgo": 26,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 58,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 46,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 26,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-0000000001f4",
    "column": "Riset",
    "title": "Kumpulkan kebutuhan dari Sales",
    "pic": "Prodev 2",
    "due": -55,
    "done": true,
    "doneAgo": 56,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001f5",
    "column": "Riset",
    "title": "Bandingkan 5 produk kompetitor",
    "pic": "Prodev 2",
    "due": -55,
    "done": true,
    "doneAgo": 56,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001f6",
    "column": "Vendor & sampling",
    "title": "Hubungi 3 maklon",
    "pic": "Prodev 1",
    "due": -43,
    "done": true,
    "doneAgo": 44,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001f7",
    "column": "Vendor & sampling",
    "title": "Bandingkan MOQ dan harga",
    "pic": "Prodev 2",
    "due": -43,
    "done": true,
    "doneAgo": 44,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001f8",
    "column": "Vendor & sampling",
    "title": "Terima dan cek sample",
    "pic": "Prodev 2",
    "due": -43,
    "done": true,
    "doneAgo": 44,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001f9",
    "column": "Uji & izin",
    "title": "Uji aplikasi di tanaman",
    "pic": "Prodev 1",
    "due": -22,
    "done": true,
    "doneAgo": 23,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001fa",
    "column": "Uji & izin",
    "title": "Cek endapan setelah 2 minggu",
    "pic": "Prodev 2",
    "due": -2,
    "done": false,
    "doneAgo": null,
    "pos": 7
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001fb",
    "column": "Uji & izin",
    "title": "Daftar izin edar Kementan",
    "pic": "Prodev 2",
    "due": 9,
    "done": false,
    "doneAgo": null,
    "pos": 8
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001fc",
    "column": "Persiapan launching",
    "title": "Brief label ke Tim Desain",
    "pic": "Prodev 1",
    "due": 32,
    "done": false,
    "doneAgo": null,
    "pos": 9
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001fd",
    "column": "Persiapan launching",
    "title": "Produksi batch pertama",
    "pic": "Prodev 2",
    "due": 33,
    "done": false,
    "doneAgo": null,
    "pos": 10
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000001fe",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 2",
    "due": 34,
    "done": false,
    "doneAgo": null,
    "pos": 11
   }
  ],
  "comments": [],
  "help": null,
  "position": 6
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000007",
  "title": "Nutrisi AB Mix 1 L",
  "category": "Fertilizer",
  "pic": "Prodev 1",
  "requestedBy": "Sales",
  "description": "",
  "target": 12,
  "column": "Persiapan launching",
  "createdAgo": 58,
  "columnSinceAgo": 6,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 56,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 49,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 31,
    "reason": null
   },
   {
    "from": "Uji & izin",
    "to": "Persiapan launching",
    "ago": 6,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000258",
    "column": "Riset",
    "title": "Kumpulkan kebutuhan dari Sales",
    "pic": "Prodev 1",
    "due": -53,
    "done": true,
    "doneAgo": 54,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000259",
    "column": "Riset",
    "title": "Bandingkan 5 produk kompetitor",
    "pic": "Prodev 1",
    "due": -53,
    "done": true,
    "doneAgo": 54,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000025a",
    "column": "Vendor & sampling",
    "title": "Hubungi 3 maklon",
    "pic": "Prodev 2",
    "due": -46,
    "done": true,
    "doneAgo": 47,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000025b",
    "column": "Vendor & sampling",
    "title": "Bandingkan MOQ dan harga",
    "pic": "Prodev 1",
    "due": -46,
    "done": true,
    "doneAgo": 47,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000025c",
    "column": "Vendor & sampling",
    "title": "Terima dan cek sample",
    "pic": "Prodev 1",
    "due": -46,
    "done": true,
    "doneAgo": 47,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000025d",
    "column": "Uji & izin",
    "title": "Uji aplikasi di tanaman",
    "pic": "Prodev 2",
    "due": -28,
    "done": true,
    "doneAgo": 29,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000025e",
    "column": "Uji & izin",
    "title": "Cek endapan setelah 2 minggu",
    "pic": "Prodev 1",
    "due": -28,
    "done": true,
    "doneAgo": 29,
    "pos": 7
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000025f",
    "column": "Uji & izin",
    "title": "Daftar izin edar Kementan",
    "pic": "Prodev 1",
    "due": -28,
    "done": true,
    "doneAgo": 29,
    "pos": 8
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000260",
    "column": "Persiapan launching",
    "title": "Brief label ke Tim Desain",
    "pic": "Prodev 2",
    "due": -2,
    "done": true,
    "doneAgo": 3,
    "pos": 9
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000261",
    "column": "Persiapan launching",
    "title": "Produksi batch pertama",
    "pic": "Prodev 1",
    "due": 5,
    "done": false,
    "doneAgo": null,
    "pos": 10
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000262",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": 9,
    "done": false,
    "doneAgo": null,
    "pos": 11
   }
  ],
  "comments": [
   {
    "name": "Sales 1",
    "body": "Sudah ada 3 toko yang tanya stok, kabari begitu siap ya.",
    "ago": 2
   }
  ],
  "help": null,
  "position": 7
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000008",
  "title": "Pupuk Hayati Cair 1 L",
  "category": "Fertilizer",
  "pic": "Prodev 2",
  "requestedBy": "Sales",
  "description": "Usulan dari Sales: pupuk hayati untuk lahan sawah.",
  "target": 190,
  "column": "Usulan",
  "createdAgo": 3,
  "columnSinceAgo": 3,
  "hold": null,
  "moves": [],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-0000000002bc",
    "column": "Riset",
    "title": "Kumpulkan kebutuhan dari Sales",
    "pic": "Prodev 2",
    "due": 24,
    "done": false,
    "doneAgo": null,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002bd",
    "column": "Riset",
    "title": "Bandingkan 5 produk kompetitor",
    "pic": "Prodev 2",
    "due": 25,
    "done": false,
    "doneAgo": null,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002be",
    "column": "Vendor & sampling",
    "title": "Hubungi 3 maklon",
    "pic": "Prodev 1",
    "due": 40,
    "done": false,
    "doneAgo": null,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002bf",
    "column": "Vendor & sampling",
    "title": "Bandingkan MOQ dan harga",
    "pic": "Prodev 2",
    "due": 41,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002c0",
    "column": "Vendor & sampling",
    "title": "Terima dan cek sample",
    "pic": "Prodev 2",
    "due": 42,
    "done": false,
    "doneAgo": null,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002c1",
    "column": "Uji & izin",
    "title": "Uji aplikasi di tanaman",
    "pic": "Prodev 1",
    "due": 57,
    "done": false,
    "doneAgo": null,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002c2",
    "column": "Uji & izin",
    "title": "Cek endapan setelah 2 minggu",
    "pic": "Prodev 2",
    "due": 58,
    "done": false,
    "doneAgo": null,
    "pos": 7
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002c3",
    "column": "Uji & izin",
    "title": "Daftar izin edar Kementan",
    "pic": "Prodev 2",
    "due": 59,
    "done": false,
    "doneAgo": null,
    "pos": 8
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002c4",
    "column": "Persiapan launching",
    "title": "Brief label ke Tim Desain",
    "pic": "Prodev 1",
    "due": 74,
    "done": false,
    "doneAgo": null,
    "pos": 9
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002c5",
    "column": "Persiapan launching",
    "title": "Produksi batch pertama",
    "pic": "Prodev 2",
    "due": 75,
    "done": false,
    "doneAgo": null,
    "pos": 10
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000002c6",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 2",
    "due": 76,
    "done": false,
    "doneAgo": null,
    "pos": 11
   }
  ],
  "comments": [],
  "help": null,
  "position": 8
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000009",
  "title": "Pot Gantung Anyaman",
  "category": "Pot & Polybag",
  "pic": "Prodev 2",
  "requestedBy": "Marketing",
  "description": "",
  "target": 150,
  "column": "Usulan",
  "createdAgo": 9,
  "columnSinceAgo": 9,
  "hold": null,
  "moves": [],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000320",
    "column": "Riset",
    "title": "Kumpulkan keluhan produk lama",
    "pic": "Prodev 2",
    "due": 24,
    "done": false,
    "doneAgo": null,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000321",
    "column": "Vendor & sampling",
    "title": "Survei 2 pabrik",
    "pic": "Prodev 2",
    "due": 39,
    "done": false,
    "doneAgo": null,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000322",
    "column": "Vendor & sampling",
    "title": "Uji ketebalan sample",
    "pic": "Prodev 1",
    "due": 40,
    "done": false,
    "doneAgo": null,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000323",
    "column": "Uji & izin",
    "title": "Uji jemur 14 hari",
    "pic": "Prodev 2",
    "due": 55,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000324",
    "column": "Persiapan launching",
    "title": "Tentukan isi per pak",
    "pic": "Prodev 2",
    "due": 70,
    "done": false,
    "doneAgo": null,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000325",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": 71,
    "done": false,
    "doneAgo": null,
    "pos": 6
   }
  ],
  "comments": [],
  "help": null,
  "position": 9
 },
 {
  "id": "5eed0000-0000-0000-0000-00000000000a",
  "title": "Gunting Dahan Premium",
  "category": "Garden Tools",
  "pic": "Prodev 2",
  "requestedBy": "Sales",
  "description": "",
  "target": 83,
  "column": "Riset",
  "createdAgo": 9,
  "columnSinceAgo": 5,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 5,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000384",
    "column": "Riset",
    "title": "Bandingkan produk kompetitor",
    "pic": "Prodev 2",
    "due": 1,
    "done": false,
    "doneAgo": null,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000385",
    "column": "Vendor & sampling",
    "title": "Minta sample 2 pemasok",
    "pic": "Prodev 2",
    "due": 25,
    "done": false,
    "doneAgo": null,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000386",
    "column": "Uji & izin",
    "title": "Uji ketahanan",
    "pic": "Prodev 1",
    "due": 40,
    "done": false,
    "doneAgo": null,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000387",
    "column": "Persiapan launching",
    "title": "Foto produk ke Tim Desain",
    "pic": "Prodev 2",
    "due": 55,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000388",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 2",
    "due": 56,
    "done": false,
    "doneAgo": null,
    "pos": 5
   }
  ],
  "comments": [],
  "help": null,
  "position": 10
 },
 {
  "id": "5eed0000-0000-0000-0000-00000000000b",
  "title": "Benih Cabai Hibrida",
  "category": "Benih BCA",
  "pic": "Prodev 1",
  "requestedBy": "Sales",
  "description": "",
  "target": 175,
  "column": "Tertahan",
  "createdAgo": 97,
  "columnSinceAgo": 34,
  "hold": "Menunggu dokumen pelepasan varietas dari Kementan.",
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 94,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 84,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 64,
    "reason": null
   },
   {
    "from": "Uji & izin",
    "to": "Tertahan",
    "ago": 34,
    "reason": "Menunggu dokumen pelepasan varietas dari Kementan."
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-0000000003e8",
    "column": "Riset",
    "title": "Pilih varietas",
    "pic": "Prodev 1",
    "due": -91,
    "done": true,
    "doneAgo": 92,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000003e9",
    "column": "Vendor & sampling",
    "title": "Kontrak dengan penangkar",
    "pic": "Prodev 1",
    "due": -81,
    "done": true,
    "doneAgo": 82,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000003ea",
    "column": "Uji & izin",
    "title": "Uji tanam di 2 lokasi",
    "pic": "Prodev 2",
    "due": 9,
    "done": false,
    "doneAgo": null,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000003eb",
    "column": "Uji & izin",
    "title": "Catat daya kecambah",
    "pic": "Prodev 1",
    "due": 10,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000003ec",
    "column": "Uji & izin",
    "title": "Lengkapi dokumen pelepasan varietas",
    "pic": "Prodev 1",
    "due": 11,
    "done": false,
    "doneAgo": null,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000003ed",
    "column": "Persiapan launching",
    "title": "Desain sachet ke Tim Desain",
    "pic": "Prodev 2",
    "due": 29,
    "done": false,
    "doneAgo": null,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000003ee",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": 30,
    "done": false,
    "doneAgo": null,
    "pos": 7
   }
  ],
  "comments": [],
  "help": null,
  "position": 11
 },
 {
  "id": "5eed0000-0000-0000-0000-00000000000c",
  "title": "Herbisida Selektif 1 L",
  "category": "Fertilizer",
  "pic": "Prodev 2",
  "requestedBy": "Sales",
  "description": "",
  "target": 114,
  "column": "Tertahan",
  "createdAgo": 90,
  "columnSinceAgo": 39,
  "hold": "Izin pestisida masih diproses di Kementan.",
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 88,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 80,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 59,
    "reason": null
   },
   {
    "from": "Uji & izin",
    "to": "Tertahan",
    "ago": 39,
    "reason": "Izin pestisida masih diproses di Kementan."
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-00000000044c",
    "column": "Riset",
    "title": "Kumpulkan kebutuhan dari Sales",
    "pic": "Prodev 2",
    "due": -85,
    "done": true,
    "doneAgo": 86,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000044d",
    "column": "Riset",
    "title": "Bandingkan 5 produk kompetitor",
    "pic": "Prodev 2",
    "due": -85,
    "done": true,
    "doneAgo": 86,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000044e",
    "column": "Vendor & sampling",
    "title": "Hubungi 3 maklon",
    "pic": "Prodev 1",
    "due": -77,
    "done": true,
    "doneAgo": 78,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000044f",
    "column": "Vendor & sampling",
    "title": "Bandingkan MOQ dan harga",
    "pic": "Prodev 2",
    "due": -77,
    "done": true,
    "doneAgo": 78,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000450",
    "column": "Vendor & sampling",
    "title": "Terima dan cek sample",
    "pic": "Prodev 2",
    "due": -77,
    "done": true,
    "doneAgo": 78,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000451",
    "column": "Uji & izin",
    "title": "Uji aplikasi di tanaman",
    "pic": "Prodev 1",
    "due": 12,
    "done": false,
    "doneAgo": null,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000452",
    "column": "Uji & izin",
    "title": "Cek endapan setelah 2 minggu",
    "pic": "Prodev 2",
    "due": 13,
    "done": false,
    "doneAgo": null,
    "pos": 7
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000453",
    "column": "Uji & izin",
    "title": "Daftar izin edar Kementan",
    "pic": "Prodev 2",
    "due": 14,
    "done": false,
    "doneAgo": null,
    "pos": 8
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000454",
    "column": "Persiapan launching",
    "title": "Brief label ke Tim Desain",
    "pic": "Prodev 1",
    "due": 32,
    "done": false,
    "doneAgo": null,
    "pos": 9
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000455",
    "column": "Persiapan launching",
    "title": "Produksi batch pertama",
    "pic": "Prodev 2",
    "due": 33,
    "done": false,
    "doneAgo": null,
    "pos": 10
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000456",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 2",
    "due": 34,
    "done": false,
    "doneAgo": null,
    "pos": 11
   }
  ],
  "comments": [],
  "help": null,
  "position": 12
 },
 {
  "id": "5eed0000-0000-0000-0000-00000000000d",
  "title": "Media Tanam Kaktus 1 kg",
  "category": "Media Tanam",
  "pic": "Prodev 1",
  "requestedBy": "Marketing",
  "description": "",
  "target": -8,
  "column": "Launching",
  "createdAgo": 51,
  "columnSinceAgo": 10,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 49,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 42,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 28,
    "reason": null
   },
   {
    "from": "Uji & izin",
    "to": "Persiapan launching",
    "ago": 18,
    "reason": null
   },
   {
    "from": "Persiapan launching",
    "to": "Launching",
    "ago": 10,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-0000000004b0",
    "column": "Riset",
    "title": "Cek permintaan di marketplace",
    "pic": "Prodev 1",
    "due": -46,
    "done": true,
    "doneAgo": 47,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000004b1",
    "column": "Vendor & sampling",
    "title": "Minta penawaran 2 supplier",
    "pic": "Prodev 1",
    "due": -39,
    "done": true,
    "doneAgo": 40,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000004b2",
    "column": "Vendor & sampling",
    "title": "Cek kadar EC",
    "pic": "Prodev 2",
    "due": -39,
    "done": true,
    "doneAgo": 40,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000004b3",
    "column": "Uji & izin",
    "title": "Uji kembang blok",
    "pic": "Prodev 1",
    "due": -25,
    "done": true,
    "doneAgo": 26,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000004b4",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": -15,
    "done": true,
    "doneAgo": 16,
    "pos": 5
   }
  ],
  "comments": [],
  "help": null,
  "position": 13
 },
 {
  "id": "5eed0000-0000-0000-0000-00000000000e",
  "title": "Polybag 30x30 Isi 10",
  "category": "Pot & Polybag",
  "pic": "Prodev 2",
  "requestedBy": "Sales",
  "description": "",
  "target": -24,
  "column": "Launching",
  "createdAgo": 62,
  "columnSinceAgo": 18,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 59,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 53,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 41,
    "reason": null
   },
   {
    "from": "Uji & izin",
    "to": "Persiapan launching",
    "ago": 27,
    "reason": null
   },
   {
    "from": "Persiapan launching",
    "to": "Launching",
    "ago": 18,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000514",
    "column": "Riset",
    "title": "Kumpulkan keluhan produk lama",
    "pic": "Prodev 2",
    "due": -56,
    "done": true,
    "doneAgo": 57,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000515",
    "column": "Vendor & sampling",
    "title": "Survei 2 pabrik",
    "pic": "Prodev 2",
    "due": -50,
    "done": true,
    "doneAgo": 51,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000516",
    "column": "Vendor & sampling",
    "title": "Uji ketebalan sample",
    "pic": "Prodev 1",
    "due": -50,
    "done": true,
    "doneAgo": 51,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000517",
    "column": "Uji & izin",
    "title": "Uji jemur 14 hari",
    "pic": "Prodev 2",
    "due": -38,
    "done": true,
    "doneAgo": 39,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000518",
    "column": "Persiapan launching",
    "title": "Tentukan isi per pak",
    "pic": "Prodev 2",
    "due": -24,
    "done": true,
    "doneAgo": 25,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000519",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": -24,
    "done": true,
    "doneAgo": 25,
    "pos": 6
   }
  ],
  "comments": [],
  "help": null,
  "position": 14
 },
 {
  "id": "5eed0000-0000-0000-0000-00000000000f",
  "title": "Benih Bayam Merah",
  "category": "Benih BCA",
  "pic": "Prodev 1",
  "requestedBy": "Sales",
  "description": "",
  "target": -50,
  "column": "Launching",
  "createdAgo": 109,
  "columnSinceAgo": 55,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 107,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 98,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 83,
    "reason": null
   },
   {
    "from": "Uji & izin",
    "to": "Persiapan launching",
    "ago": 62,
    "reason": null
   },
   {
    "from": "Persiapan launching",
    "to": "Launching",
    "ago": 55,
    "reason": null
   }
  ],
  "closed": null,
  "closedReason": null,
  "closedAgo": null,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000578",
    "column": "Riset",
    "title": "Pilih varietas",
    "pic": "Prodev 1",
    "due": -104,
    "done": true,
    "doneAgo": 105,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000579",
    "column": "Vendor & sampling",
    "title": "Kontrak dengan penangkar",
    "pic": "Prodev 1",
    "due": -95,
    "done": true,
    "doneAgo": 96,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000057a",
    "column": "Uji & izin",
    "title": "Uji tanam di 2 lokasi",
    "pic": "Prodev 2",
    "due": -80,
    "done": true,
    "doneAgo": 81,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000057b",
    "column": "Uji & izin",
    "title": "Catat daya kecambah",
    "pic": "Prodev 1",
    "due": -80,
    "done": true,
    "doneAgo": 81,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000057c",
    "column": "Uji & izin",
    "title": "Lengkapi dokumen pelepasan varietas",
    "pic": "Prodev 1",
    "due": -80,
    "done": true,
    "doneAgo": 81,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000057d",
    "column": "Persiapan launching",
    "title": "Desain sachet ke Tim Desain",
    "pic": "Prodev 2",
    "due": -59,
    "done": true,
    "doneAgo": 60,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-00000000057e",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": -59,
    "done": true,
    "doneAgo": 60,
    "pos": 7
   }
  ],
  "comments": [],
  "help": null,
  "position": 15
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000010",
  "title": "Pupuk Cair Rumput Laut",
  "category": "Fertilizer",
  "pic": "Prodev 2",
  "requestedBy": "Marketing",
  "description": "",
  "target": 60,
  "column": "Vendor & sampling",
  "createdAgo": 48,
  "columnSinceAgo": 35,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 45,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 35,
    "reason": null
   }
  ],
  "closed": "dihentikan",
  "closedReason": "Harga pokok terlalu tinggi dibanding produk di pasar.",
  "closedAgo": 20,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-0000000005dc",
    "column": "Riset",
    "title": "Kumpulkan kebutuhan dari Sales",
    "pic": "Prodev 2",
    "due": -42,
    "done": true,
    "doneAgo": 43,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005dd",
    "column": "Riset",
    "title": "Bandingkan 5 produk kompetitor",
    "pic": "Prodev 2",
    "due": -42,
    "done": true,
    "doneAgo": 43,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005de",
    "column": "Vendor & sampling",
    "title": "Hubungi 3 maklon",
    "pic": "Prodev 1",
    "due": -5,
    "done": false,
    "doneAgo": null,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005df",
    "column": "Vendor & sampling",
    "title": "Bandingkan MOQ dan harga",
    "pic": "Prodev 2",
    "due": -5,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005e0",
    "column": "Vendor & sampling",
    "title": "Terima dan cek sample",
    "pic": "Prodev 2",
    "due": -5,
    "done": false,
    "doneAgo": null,
    "pos": 5
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005e1",
    "column": "Uji & izin",
    "title": "Uji aplikasi di tanaman",
    "pic": "Prodev 1",
    "due": 29,
    "done": false,
    "doneAgo": null,
    "pos": 6
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005e2",
    "column": "Uji & izin",
    "title": "Cek endapan setelah 2 minggu",
    "pic": "Prodev 2",
    "due": 30,
    "done": false,
    "doneAgo": null,
    "pos": 7
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005e3",
    "column": "Uji & izin",
    "title": "Daftar izin edar Kementan",
    "pic": "Prodev 2",
    "due": 31,
    "done": false,
    "doneAgo": null,
    "pos": 8
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005e4",
    "column": "Persiapan launching",
    "title": "Brief label ke Tim Desain",
    "pic": "Prodev 1",
    "due": 46,
    "done": false,
    "doneAgo": null,
    "pos": 9
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005e5",
    "column": "Persiapan launching",
    "title": "Produksi batch pertama",
    "pic": "Prodev 2",
    "due": 47,
    "done": false,
    "doneAgo": null,
    "pos": 10
   },
   {
    "id": "5eed0001-0000-0000-0000-0000000005e6",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 2",
    "due": 48,
    "done": false,
    "doneAgo": null,
    "pos": 11
   }
  ],
  "comments": [],
  "help": null,
  "position": 16
 },
 {
  "id": "5eed0000-0000-0000-0000-000000000011",
  "title": "Lampu Tanam LED 20 W",
  "category": "Garden Tools",
  "pic": "Prodev 1",
  "requestedBy": "Sales",
  "description": "",
  "target": 10,
  "column": "Persiapan launching",
  "createdAgo": 90,
  "columnSinceAgo": 50,
  "hold": null,
  "moves": [
   {
    "from": "Usulan",
    "to": "Riset",
    "ago": 88,
    "reason": null
   },
   {
    "from": "Riset",
    "to": "Vendor & sampling",
    "ago": 80,
    "reason": null
   },
   {
    "from": "Vendor & sampling",
    "to": "Uji & izin",
    "ago": 68,
    "reason": null
   },
   {
    "from": "Uji & izin",
    "to": "Persiapan launching",
    "ago": 50,
    "reason": null
   }
  ],
  "closed": "gagal",
  "closedReason": "Sertifikasi SNI tidak lolos.",
  "closedAgo": 40,
  "subtasks": [
   {
    "id": "5eed0001-0000-0000-0000-000000000640",
    "column": "Riset",
    "title": "Bandingkan produk kompetitor",
    "pic": "Prodev 1",
    "due": -85,
    "done": true,
    "doneAgo": 86,
    "pos": 1
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000641",
    "column": "Vendor & sampling",
    "title": "Minta sample 2 pemasok",
    "pic": "Prodev 1",
    "due": -77,
    "done": true,
    "doneAgo": 78,
    "pos": 2
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000642",
    "column": "Uji & izin",
    "title": "Uji ketahanan",
    "pic": "Prodev 2",
    "due": -65,
    "done": true,
    "doneAgo": 66,
    "pos": 3
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000643",
    "column": "Persiapan launching",
    "title": "Foto produk ke Tim Desain",
    "pic": "Prodev 1",
    "due": -5,
    "done": false,
    "doneAgo": null,
    "pos": 4
   },
   {
    "id": "5eed0001-0000-0000-0000-000000000644",
    "column": "Persiapan launching",
    "title": "Isi SKU dan umumkan ke Sales",
    "pic": "Prodev 1",
    "due": -5,
    "done": false,
    "doneAgo": null,
    "pos": 5
   }
  ],
  "comments": [],
  "help": null,
  "position": 17
 }
];
