# Mengumpulkan data riset

`npm run research` membaca `research/data/posts.csv`. Satu baris = satu posting.

| Kolom | Isi |
|---|---|
| `platform` | instagram / tiktok / youtube / facebook |
| `handle` | @akun (sama persis dengan `research/kompetitor.json`) |
| `tanggal`, `jam` | `2026-11-28`, `19:00` |
| `url` | tautan posting (opsional) |
| `format` | reel / carousel / video / foto / live |
| `durasi_dtk` | durasi video |
| `hook` | kalimat atau teks 3 detik pertama, ditulis apa adanya |
| `topik` | label topik singkat yang konsisten, mis. `retensi`, `hook`, `alat`, `studi kasus` |
| `views`, `likes`, `comments`, `shares`, `saves` | angka. Kosongkan kalau tidak terlihat |
| `followers` | jumlah pengikut akun saat data diambil |

Mulai dari contoh:

```bash
cp research/data/posts.contoh.csv research/data/posts.csv
```

Lalu hapus baris contoh dan isi dengan data asli.

## Sumber data

**Akun Anda sendiri** (paling lengkap, termasuk saves dan shares):

- Instagram: Profesional dashboard → Insights → Konten yang Anda bagikan. Atau Meta Business Suite → Insights → Konten, yang bisa diekspor ke CSV.
- TikTok: Creator tools → Analytics → Konten.
- YouTube: Studio → Analytics → Konten → Ekspor.

**Kompetitor** (hanya angka publik):

- Buka profil, ambil 10–20 posting terakhir. Catat tayangan, suka, komentar, dan hook.
- Saves dan shares kompetitor biasanya tidak terlihat. Biarkan kosong; SSR dihitung dari data yang ada.
- Pilih 3–5 akun: 1–2 akun besar di niche yang sama, 2–3 akun selevel atau sedikit di atas Anda.

**Lewat Claude:** kirim daftar akun dan niche di sesi Claude Code. Claude bisa membantu mengumpulkan angka publik dari web ke format CSV ini. Hasilnya tetap perlu dicek, karena data publik platform sering tidak lengkap.

## Ritme TDU (Test dan Ukur)

1. Minggu 0: isi data dan jalankan `npm run research` untuk baseline.
2. Tiap minggu: tambah baris posting baru (milik Anda dan kompetitor), lalu jalankan ulang.
3. Bandingkan ER dan SSR antar laporan. Pertahankan pola hook dan topik yang naik.
