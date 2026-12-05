# remotion-sea: engine produksi konten video

Satu repo untuk seluruh alur konten pendek (Reels, TikTok, Shorts):

**riset kompetitor → naskah → storyboard → render (Remotion) → kalender posting manual → ukur → ulangi.**

> **Mulai dari aplikasi web: http://localhost:3124.** Aplikasi ini memandu satu konten dari awal sampai siap posting, termasuk memberi tahu **footage seperti apa yang harus direkam dan apa yang diucapkan**. Remotion Studio (http://localhost:3123) dipakai untuk merapikan animasi saja. Lihat [bagian 2](#2-aplikasi-pemandu-produksi-mulai-di-sini).

Semua video dibangun dengan [Remotion](https://remotion.dev) (React). Setiap konten adalah satu folder di `content/<slug>/` berisi `storyboard.json`. File itu sekaligus menjadi sumber render, dokumen shot list, dan jadwal posting.

---

## 1. Pasang di laptop

### Cara A: Docker (disarankan; tidak perlu memasang Node/Python)

Yang dibutuhkan: Docker Desktop (sedang berjalan) dan Git. VS Code (ekstensi **Dev Containers**) opsional.

```bash
git clone https://github.com/yonesmontja/remotion-sea.git
```

```bash
cd remotion-sea
```

```bash
docker compose up -d --build
```

Build pertama memakan ±5–10 menit (mengunduh Chrome headless, Node, dan faster-whisper). Setelah itu buka **http://localhost:3124** (aplikasi pemandu). Studio ada di **http://localhost:3123**.

- Container ini terpisah dari aplikasi Docker Anda yang lain: proyek `remotion-sea`, container `remotion-sea-studio`, port **3124** (aplikasi), **3443** (aplikasi HTTPS untuk rekam dari HP) dan **3123** (Studio). Kalau port sudah dipakai, ubah angka kiri di `docker-compose.yml` (mis. `"3200:3123"`).
- Folder repo di-mount ke container. Edit di aplikasi (bagian 2), di Studio (bagian 2b), atau di VS Code; keduanya tersinkron otomatis.

Menjalankan perintah engine di dalam container:

```bash
docker compose exec studio npm run render -- retensi-video
```

```bash
docker compose exec studio python tools/transcribe.py retensi-video
```

```bash
docker compose exec studio npm run calendar
```

Hasil render muncul di folder `out/` di laptop Anda.

Mematikan dan menyalakan lagi:

```bash
docker compose stop
```

```bash
docker compose start
```

**Lewat VS Code:** buka folder repo, lalu Command Palette (`Ctrl/Cmd+Shift+P`) → **Dev Containers: Reopen in Container**. VS Code akan bekerja di dalam container, Studio otomatis jalan di port 3123, dan terminal VS Code langsung bisa menjalankan `npm run …` tanpa awalan `docker compose exec`.

Setelah `package.json` berubah (dependensi baru):

```bash
docker compose build && docker compose run --rm studio npm ci
```

### Cara B: langsung tanpa Docker

Yang dibutuhkan:

- [Node.js](https://nodejs.org) 22 LTS
- [Git](https://git-scm.com)
- Opsional untuk transkripsi: Python 3.10+ dan `pip install faster-whisper`

```bash
git clone https://github.com/yonesmontja/remotion-sea.git
```

```bash
cd remotion-sea
```

```bash
npm install
```

Footage **tidak** ikut di repo karena repo ini publik. Salin rekaman ke folder sesuai path `video` di storyboard, contohnya:

```
public/media/retensi-video/edited.mp4
```

## 2. Aplikasi pemandu produksi (mulai di sini)

Buka **http://localhost:3124**. Halaman awal menampilkan papan konten (Naskah → Siap rekam → Produksi → Posting). Klik **＋ Konten baru**, isi judul dan pesan utama. Setelah itu, satu konten dikerjakan lewat 7 langkah berurutan:

| Langkah | Apa yang dilakukan | Hasil |
|---|---|---|
| 1. Naskah | Tulis **persis kalimat yang akan diucapkan**, satu baris per kalimat (Hook, Masalah, Solusi, Payoff, CTA). Tiap baris menampilkan jumlah kata, perkiraan detik, dan peringatan (hook > 3 dtk, kalimat terlalu panjang, teks contoh belum diganti). Tempo bicara bisa diatur. | Naskah final, status **Siap rekam** |
| 2. Brief rekaman | Daftar take: kalimat yang diucapkan, arahan gaya, **wajah tampil atau suara saja**, durasi, dan **kata pemicu animasi** (berwarna, harus diucapkan persis). Ada juga persiapan (lokasi, framing, pakaian, audio) dan checklist. Bisa dicetak atau disimpan sebagai PDF. | Perekam tahu footage seperti apa yang dibuat |
| 3. Rekam & unggah | **Kamera + teleprompter dalam satu layar**: kamera tampil penuh, naskah bergulir di atas dekat lensa (mata tetap terlihat menatap kamera), hitung mundur 3-2-1, tombol **↺ Ulangi kalimat** saat salah ucap (tanpa berhenti merekam), ketuk teks untuk jeda gulungan, atur kecepatan & ukuran huruf, ganti kamera depan/belakang, level suara. Selesai → tonton ulang → **Pakai & unggah** (atau simpan ke perangkat). Bisa juga unggah file dari aplikasi kamera biasa. | Rekaman mentah masuk, analisis potong berjalan otomatis |
| 4. Cek potongan | Daftar bagian rekaman (take ulang merah, "eee"/di luar naskah kuning). Centang yang dipakai, ▶ untuk mendengar, **Putar hasil potong** untuk pratinjau. Aturan (jeda, eee, take terakhir, zoom) bisa diubah. | Potongan non-destruktif, rekaman asli tidak diubah |
| 5. Animasi | Adegan disusun **otomatis dari naskah**: tiap kalimat jadi satu adegan yang mulai saat kata pertamanya diucapkan. **Buka di Studio** untuk merapikan teks, warna, dan waktu. | Animasi menempel ke ucapan |
| 6. Render | Satu klik, dengan progres. Tanpa rekaman hasilnya animatik; dengan rekaman hasilnya video final. | `out/<slug>.mp4`, bisa diputar dan diunduh |
| 7. Posting | Hook, caption (penghitung 2200), hashtag, CTA, platform, tanggal dan jam tayang. Tombol salin caption, unduh video, tandai terposting, dan **buat kalender** (.ics/.csv/.md). | Siap diunggah manual ke platform |

Semua isian tersimpan otomatis ke `content/<slug>/storyboard.json`, sama dengan yang dipakai Studio, jadi aplikasi dan Studio selalu sinkron. Kalau adegan sudah dirapikan di Studio, matikan **Susun ulang otomatis** di langkah Animasi supaya perubahan naskah tidak menimpanya.

> **Merekam dengan kamera HP.** Browser hanya mengizinkan kamera lewat HTTPS, jadi aplikasi juga tersedia di **https://IP-laptop:3443** (sertifikat dibuat otomatis di `.cert/`, tidak di-commit). Langkah: HP dan laptop di Wi-Fi yang sama → buka langkah 3 di laptop, isi IP laptop (Pengaturan Windows → Wi-Fi → Properti → IPv4), salin tautan, kirim ke HP → di HP muncul peringatan "koneksi tidak privat": ketuk **Lanjutan → Lanjutkan** (sekali saja, wajar karena sertifikatnya buatan laptop sendiri) → izinkan kamera & mikrofon. Kalau tidak terbuka, izinkan Docker Desktop di Windows Firewall untuk jaringan privat. Dari laptop, webcam langsung bisa dipakai lewat http://localhost:3124.

### Akses publik lewat Cloudflare Tunnel (opsional)

Supaya aplikasi bisa dibuka dari mana saja (mis. `https://konten.domainanda.com`), termasuk merekam dari HP memakai data seluler tanpa peringatan sertifikat:

1. **Tambah rute di tunnel yang sudah ada.** Zero Trust → Networks → Tunnels → pilih tunnel → Edit → tab *Public hostname* / *Published application routes* → Add:
   - `konten` . `domainanda.com` → Type **HTTP**, URL **`host.docker.internal:3124`** (kalau cloudflared jalan di container Docker lain). Kalau cloudflared terpasang langsung di Windows, pakai `localhost:3124`.
   - Opsional, untuk Studio: `studio` . `domainanda.com` → HTTP `host.docker.internal:3123`. Lalu isi `STUDIO_PUBLIC_URL=https://studio.domainanda.com` di `docker-compose.yml` dan jalankan `docker compose up -d`.
2. **Wajib: kunci dengan Cloudflare Access.** Aplikasi ini tidak punya login. Tanpa Access, siapa pun yang tahu alamatnya bisa mengubah naskah, mengunggah, dan merender. Zero Trust → Access → Applications → Add → *Self-hosted* → isi hostname `konten` (dan `studio`) → policy **Allow**, *Include* → *Emails* → email Anda → metode login **One-time PIN**.
3. Buka `https://konten.domainanda.com` → masukkan kode PIN dari email → selesai.

Catatan: laptop dan Docker harus menyala. Unggahan dipecah per 20 MB (batas Cloudflare 100 MB per request) dan dicoba ulang otomatis kalau koneksi putus. Kecepatan unggah mengikuti kecepatan upload internet laptop.

## 2b. Kerja penuh di Studio (tanpa VS Code)

Semua isi konten bisa diubah **dan disimpan** langsung di Remotion Studio (browser). VS Code tidak wajib.

Buka **http://localhost:3123** (Docker) atau jalankan `npm run dev` (tanpa Docker).

| Mau apa | Caranya di Studio |
|---|---|
| Pilih konten | panel kiri → folder **Konten** → klik nama konten |
| Ubah naskah, adegan, waktu, teks, warna, caption posting, jadwal | panel kanan → **Default Props** → ketik di kolomnya. **Tersimpan otomatis** ke `content/<slug>/storyboard.json` |
| Atur waktu animasi | ketik di kolom waktu: `@kata` (ikut ucapan, mis. `@begitu-0.1`) atau detik (`4.2`). Kalau kata tidak ada di naskah, muncul kotak merah di pratinjau |
| Batal | `Ctrl+Z` di Studio (atau ikon ↶ kanan atas) |
| Konten baru | klik kanan **template** (atau konten lain) → **Duplicate...** → isi ID, mis. `tips-hook` → folder `content/tips-hook/` dibuat otomatis (status `konsep`) |
| Ganti nama | klik kanan → **Rename...** (folder ikut ganti nama) |
| Hapus | klik kanan → **Delete...** → konten dipindah ke `content/_arsip/` (bisa dikembalikan) |
| Masukkan rekaman | tab **Assets** (kiri atas) → seret file video dari laptop ke folder `media/<slug>` |
| Potong otomatis | terjadi sendiri setelah rekaman masuk, lihat bagian berikut |
| Render video / gambar | tombol **Render** kanan bawah → hasil di folder `out/` |

Setiap kali Anda menyimpan, `storyboard.md`, `brief-rekaman.md`, dan `teleprompter.txt` konten itu ikut diperbarui. Tab **JSON** di panel kanan menampilkan semua isi sekaligus kalau Anda lebih suka mengetik langsung.

### Potong otomatis rekaman mentah

Rekam langsung dari HP tanpa diedit. Kalau salah, ulangi kalimatnya dari awal kalimat.

1. Masukkan rekaman (nama file bebas), salah satu cara:
   - Studio → tab **Assets** → buka folder **media** → seret file video dari laptop tepat ke atas folder **&lt;slug&gt;** (folder menyala saat siap dilepas);
   - Studio → tab **Assets** → arahkan mouse ke folder **&lt;slug&gt;** → ikon **⋯** → **Upload...** → pilih file;
   - atau salin lewat File Explorer ke `remotion-sea\public\media\<slug>\`.
2. Studio menganalisis sendiri (±1–5 menit; kotak biru "Menganalisis…" di pratinjau):
   - Whisper mentranskripsi kata per kata, lalu dicocokkan dengan **naskah**;
   - kalimat yang diulang → hanya **take terakhir** yang disimpan;
   - **"eee/emm/hmm"** dibuang (kalau Whisper menuliskannya);
   - **jeda** lebih dari `jedaMaks` (default 0,4 dtk) dibuang, diukur dari kerasnya suara, bukan hanya dari teks;
   - ejaan Whisper diganti ejaan naskah ("kalo" → "Kalau", "huk" → "hook"), jadi caption dan jangkar `@kata` tetap tepat.
3. Kotak hijau muncul: ringkasan hasil (mis. "95 dtk → 61 dtk, 3 take ulang dibuang"). Panel kanan → **potong → segmen** berisi semua bagian. Centang/lepas **simpan** untuk memasukkan/membuang bagian; ubah `dari`/`sampai` untuk merapikan. Durasi dan animasi langsung menyesuaikan.
4. Klik **Render**.

File rekaman asli tidak diubah: pemotongan dilakukan saat render, jadi bisa diubah kapan saja. `zoomPotongan` memberi zoom 7% bergantian di tiap potongan supaya lompatan wajah tidak kentara. Ubah `jedaMaks`/`buangEee`/`takeTerakhir`, lalu centang `analisisUlang` untuk menyusun ulang daftar. Matikan `aktif` kalau ingin memakai video yang Anda edit sendiri (kolom `video`).

Batasannya: Whisper kadang tidak menuliskan "eee" yang menempel di kata. Dengarkan sekali sebelum render, lalu buang bagian yang masih mengganggu lewat `segmen`.

Satu-satunya yang masih memakai perintah: kalender posting.

```bash
docker compose exec studio npm run calendar
```

Cara kerjanya: `tools/studio-sync.mjs` membuat `src/studio/compositions.generated.tsx` dari setiap `storyboard.json` dengan props tertulis langsung (syarat Save di Studio). Setiap Save disalin balik ke `storyboard.json`, dan sebaliknya: mengedit `storyboard.json` (mis. di VS Code atau hasil `git pull`) langsung tampil di Studio. File yang lebih baru menang.

## 3. Alur produksi satu konten: konsep dulu, footage belakangan

```
KONSEP (tanpa kamera)                         PRODUKSI (setelah konsep disetujui)
naskah + adegan → animatik → ubah-ubah   →    brief rekaman → rekam → transkripsi → render final
```

| Tahap | Langkah | Perintah | Hasil |
|---|---|---|---|
| Konsep | 1. Buat konten | Studio: klik kanan **template** → **Duplicate...**, atau `npm run new -- tips-hook "3 hook yang bikin orang berhenti scroll"` | `content/tips-hook/storyboard.json` berstatus `konsep` |
| Konsep | 2. Tulis naskah & susun adegan | Studio: panel kanan `naskah` dan `scenes` (atau edit `storyboard.json`) | waktu diperkirakan otomatis dari naskah dan `tempo` |
| Konsep | 3. Lihat & ubah-ubah animatik | `npm run dev` | animatik: grafis + teks per kata + siluet presenter berisi kalimat naskah dan arahan |
| Konsep | 4. Dokumen storyboard | `npm run storyboard -- tips-hook` | `storyboard.md` (shot list, naskah, VO, rencana posting) |
| Konsep | 5. (opsional) Render animatik | `npm run render -- tips-hook` | `out/tips-hook-animatik.mp4` untuk dikirim ke tim/klien |
| Produksi | 6. **Permintaan footage** | `npm run brief -- tips-hook` | `brief-rekaman.md` (daftar take, arahan, wajah tampil/suara saja, durasi, checklist teknis) + `teleprompter.txt` |
| Produksi | 7. Rekam | rekam di HP tanpa diedit; seret ke Studio → Assets → `media/tips-hook` | rekaman mentah |
| Produksi | 8. Potong & transkripsi otomatis | jalan sendiri di Studio (atau `npm run potong -- tips-hook`) | take ulang/eee/jeda dibuang → **mode FINAL**: animasi menempel ke suara asli |
| Produksi | 9. Cek jangkar & frame kunci | `npm run storyboard -- tips-hook` lalu `npm run render -- tips-hook --keys` | peringatan kalau ada kata jangkar yang tidak terucap |
| Produksi | 10. Render final | `npm run render -- tips-hook` | `out/tips-hook.mp4` (1080×1920, 30 fps, audio) |
| Distribusi | 11. Jadwalkan | `npm run calendar` | `plan/kalender-<tgl>.md/.csv/.ics` |
| Ukur | 12. Ukur & riset | isi `research/data/posts.csv`, `npm run research` | laporan gap & ide konten berikutnya |

### Jangkar kata: satu storyboard untuk konsep dan final

Waktu animasi **tidak** ditulis dalam detik, melainkan ditempelkan ke kata di naskah:

| Jangkar | Artinya |
|---|---|
| `"@Awalnya"` | saat kata "Awalnya" mulai diucapkan |
| `"@begitu dijawab"` | saat frasa itu mulai |
| `"@kayak gini#2"` | kemunculan kedua frasa itu |
| `"@pergi>"` | saat kata "pergi" selesai diucapkan |
| `"@Awalnya-0.12"` / `"@hook+0.3"` | digeser beberapa detik |

- **Mode KONSEP** (belum ada `transcript.json`): waktu kata diperkirakan dari naskah dan `tempo` (kata/menit). Footage diganti animatik, dan lencana KONSEP tampil di layar. Ubah `tempo` untuk melihat versi lebih cepat atau lambat.
- **Mode FINAL** (sesudah rekaman masuk dan dianalisis): jangkar yang sama otomatis pindah ke waktu ucapan asli. Storyboard tidak perlu ditulis ulang.
- Angka detik biasa tetap boleh dipakai (mis. `"at": 4.2`), tapi tidak ikut bergeser saat rekaman masuk.
- `end` adegan boleh dikosongkan: adegan berakhir saat adegan berikutnya mulai.

Status konten (`post.status`): `konsep` → `siap-rekam` → `produksi` → `siap-render` → `siap-posting` → `terposting`.

### Template

| `template` | Untuk apa |
|---|---|
| `retensi` | Reel "Retensi Video": wajah + kartu grafik, grafik anjlok, timeline Hook/Pertanyaan/Rehook, payoff. Semua parameter ada di blok `retensi` pada storyboard. |
| `storyboard` | Mesin generik. Tiap adegan memilih `layout`: `face` (wajah layar penuh + kata penekanan), `split` (atas grafis, bawah wajah), `title`, `bullets` (item muncul sesuai detik ucapan), `stat` (angka menghitung naik), `cta`, `broll`. |

Teks per kata otomatis diambil dari `transcript.json`: satu kata sekaligus, Inter 900, dengan efek pop.

### Bagian penting `storyboard.json`

```jsonc
{
  "slug": "tips-hook",
  "template": "storyboard",
  "video": "media/tips-hook/edited.mp4",   // talking-head + sumber audio (belum perlu ada saat konsep)
  "tempo": 150,                             // kata/menit untuk estimasi konsep
  "naskah": [
    { "beat": "Hook", "teks": "Kalimat persis yang akan diucapkan.", "arahan": "gestur/ekspresi" }
  ],
  "rekaman": { "lokasi": "…", "framing": "…", "pakaian": "…", "audio": "…", "catatan": "…" },
  "style": { "accent": "#fcd34d", "dark": "#0e0e12", "grid": "#f4f3ef", "text": "#ffffff", "flash": true, "faceTop": 420 },
  "replace": { "payoffnya": "payoff-nya" }, // koreksi ejaan saat transkripsi
  "scenes": [
    { "id": "S1", "start": "@Kalau", "layout": "face", "beat": "Hook",
      "shot": "MCU tatap kamera", "visual": "kata 'salah' pop", "emphasis": { "word": "salah", "at": "@salah" } },
    { "id": "S2", "start": "@Mulai", "layout": "split", "title": "Coba ini:",
      "items": [{ "text": "Lempar pertanyaan", "at": "@lempar" }, { "text": "Tunda jawaban", "at": "@tunda", "color": "#60a5fa" }] }
  ],
  "post": {
    "status": "konsep | siap-rekam | produksi | siap-render | siap-posting | terposting",
    "pillar": "Edukasi konten", "platforms": ["instagram", "tiktok"],
    "hook": "…", "caption": "…", "hashtags": ["#…"], "cta": "…", "cover": "…",
    "schedule": { "date": "2026-12-14", "time": "19:00" }   // opsional: kunci tanggal
  }
}
```

## 4. Kalender posting (manual)

Atur ritme di `plan/kalender.json`: tanggal mulai, jumlah minggu, zona waktu, porsi pilar, dan slot mingguan (hari, jam, platform, pilar).

```bash
npm run calendar -- --mulai 2027-01-04 --minggu 8
```

Hasilnya:

- **`.md`**: checklist per slot, lengkap dengan caption dan hashtag yang siap disalin.
- **`.csv`**: untuk Google Sheets atau Excel.
- **`.ics`**: impor ke Google Calendar (Setelan → Impor) supaya ada pengingat 30 menit sebelum jam posting.

Konten dipilih berurutan menurut status (`siap-posting` → `siap-render` → `produksi` → `ide`), lalu dicocokkan dengan pilar slot. Slot yang belum terisi ditandai **KOSONG** sebagai tugas produksi. Setelah video tayang, ubah `post.status` menjadi `terposting`.

## 5. Riset kompetitor niche

1. Isi `research/kompetitor.json`: niche, audiens, akun Anda, dan akun kompetitor.
2. Kumpulkan data per posting ke `research/data/posts.csv`, dengan kolom sama seperti `posts.contoh.csv`. Cara mengumpulkannya ada di [`research/README.md`](research/README.md).
3. Jalankan analisis:

```bash
npm run research
```

Hasilnya `research/laporan-<tanggal>.md`, berisi:

- **Realita:** profil tiap akun (frekuensi, median tayangan, ER, share+save rate, durasi, format, hari terbaik).
- **Gap analysis:** Anda vs median kompetitor, pola hook, dan topik.
- **Problem statement**, **WWW** (target 30 hari), **Rekomendasi** + TDU.
- **Ide konten dari gap**, siap dibuat dengan `npm run new`.

Contoh format laporan (data fiktif): [`research/contoh-laporan.md`](research/contoh-laporan.md).

## 6. Peta ke kerangka strategis (RIM → Success plan)

| Kerangka | Di engine ini |
|---|---|
| **R**ealita | `npm run research` bagian 1: data akun Anda dan kompetitor |
| **I**majinasi | Ide konten dari gap + `npm run new` |
| **M**akna | `post.pillar` + porsi pilar di `plan/kalender.json` |
| F3 (Form Follows Function) | `scenes[].beat` (fungsi) menentukan `layout` (bentuk) |
| Gap analysis / Probstat / WWW | laporan riset bagian 2–4 |
| Solusi & rekomendasi | laporan riset bagian 5 + template video |
| Roadmap & program | `plan/kalender-*.md` (periode, slot, pilar) |
| TDU (Test dan Ukur) | data `posts.csv` diperbarui tiap minggu, lalu `npm run research` ulang |
| Success plan 4W1H | storyboard.md (what/how), kalender (when/where), `post.platforms` (where), pilar (why) |

## Struktur repo

```
content/<slug>/          storyboard.json, storyboard.md, brief-rekaman.md, teleprompter.txt, transcript.json (setelah rekam)
content/_template/       titik awal konten baru (composition "template")
src/engine/              komponen animasi bersama (grafik, grid, teks per kata, thumbnail)
src/templates/retensi/   template reel retensi
src/templates/storyboard/ mesin storyboard generik + skema zod
tools/                   new, brief, transcribe, storyboard, render, calendar, research
src/engine/concept.ts    estimasi waktu dari naskah + jangkar "@kata"
src/studio/              form Studio (skema), komponen pembungkus, file komposisi hasil generate
tools/studio-sync.mjs    sinkronisasi dua arah Studio ⇄ storyboard.json
tools/potong.mjs         potong otomatis rekaman mentah (take ulang, eee, jeda)
app/                     aplikasi pemandu produksi (HTML/CSS/JS tanpa framework, port 3124/3443); rekam.js = perekam kamera + teleprompter
tools/app-server.mjs     server aplikasi + API (konten, unggah, render, kalender)
tools/brief-data.mjs     data brief rekaman (dipakai aplikasi & brief.mjs)
tools/scenes.mjs         susun adegan otomatis dari naskah
plan/                    konfigurasi & hasil kalender
research/                konfigurasi, data, laporan riset
public/media/            footage lokal (tidak di-commit)
out/                     hasil render (tidak di-commit)
```

## Catatan

- Di mesin yang tidak bisa mengunduh Chrome (mis. container cloud), set `REMOTION_BROWSER=/path/ke/chrome-headless-shell`.
- Lisensi Remotion: gratis untuk individu dan perusahaan kecil. Lihat [remotion.dev/license](https://remotion.dev/license).
