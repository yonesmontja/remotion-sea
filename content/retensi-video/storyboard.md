# Storyboard: Grafik retensi: cara bikin penonton bertahan sampai habis

> **Mode FINAL.** Waktu mengikuti transkrip rekaman asli.

| | |
|---|---|
| Slug | `retensi-video` |
| Template | retensi |
| Durasi | 28.4 dtk · 4 adegan |
| Format | 1080×1920, 30 fps |
| Footage | `public/media/retensi-video/edited.mp4` |
| Mode | final |
| Tempo bicara | 112 kata/menit (di bawah 140–160 yang ideal untuk reel) |

## Shot list

| # | Waktu | Fungsi | Layout | Shot | Visual / motion | Teks di layar | VO (dari transkrip) |
|---|---|---|---|---|---|---|---|
| S1 | 0:00.0–0:10.3 | Hook + penekanan | face | MCU, tatap kamera, latar dinding hijau | Kartu grafik gelap (skala 0,72) turun dari atas. Kurva pink anjlok, 👁 67. Di 'ini cara…' angka naik ke 2,1 jt dan kurva melandai. Kartu keluar 7,0 dtk. Kata 'salah' (serif miring) pop 9,15 dtk. |  | Kalau grafik retensi videomu kayak gini, ini cara paling gampang bikin jadi kayak gini. Selama ini, kamu mungkin salah paham. |
| S2 | 0:10.3–0:16.1 | Masalah | title | Grafik layar penuh, thumbnail presenter di atas | Garis pink tergambar dengan titik hijau, zona merah muncul 13,1 dtk, garis anjlok 13,4–14,6 dtk ('begitu dijawab'), titik jadi merah. Mengecil jadi kartu 'Berapa lama orang nonton reel-mu' di atas grid terang. |  | Awalnya aman, kamu bikin orang penasaran, tapi begitu dijawab mereka langsung pergi. |
| S3 | 0:16.1–0:22.3 | Solusi | split | Layar terbagi: atas grafis, bawah wajah (crop dari y=420) | Bar timeline: Hook kuning 16,55 · Jawaban hijau 16,9 · Pertanyaan #1 biru 17,9 · Rehook oranye 20,0 (panah ↓) · Pertanyaan #2 ungu 20,7. Playhead putih bergerak. |  | Mulai dari hook, lempar pertanyaan, tunda jawabannya lalu rehook dengan pertanyaan kedua. |
| S4 | 0:22.3–0:28.4 | Payoff | title | Grafik landai layar penuh | Label kuning '• Payoff' pop 23,9 dtk ('payoff-nya'). Mengecil jadi kartu di atas grid 26,0 dtk. |  | Baru di akhir, bongkar payoff-nya, penonton bertahan sampai habis. |

## Rencana posting

- **Status:** siap-posting
- **Pilar:** Edukasi konten
- **Format:** Reel 9:16, 28 dtk
- **Platform:** instagram, tiktok, youtube-shorts, facebook
- **Hook (3 dtk pertama):** Kalau grafik retensi videomu kayak gini…
- **Cover:** Frame 4,6 dtk (angka 2,1 jt)
- **CTA:** Simpan & ikuti untuk tips konten berikutnya

**Caption:**

> Penonton kabur di tengah video? Biasanya bukan karena videonya jelek, tapi karena jawabannya kamu kasih terlalu cepat.
> 
> Pola yang bikin orang bertahan:
> 1. Hook
> 2. Lempar pertanyaan
> 3. Tunda jawabannya
> 4. Rehook dengan pertanyaan kedua
> 5. Baru bongkar payoff di akhir
> 
> Simpan buat video berikutnya 📌
>
> #tipskonten #contentcreator #reelsindonesia #retensivideo #belajarkonten

## Checklist produksi

- [ ] Naskah final (hook ≤ 3 dtk, ada pertanyaan + rehook, payoff di akhir)
- [ ] Animatik konsep disetujui (`npm run dev` / `npm run render -- retensi-video`)
- [ ] Brief rekaman: `npm run brief -- retensi-video`
- [ ] Rekam & rapikan (potong jeda, audio -14 LUFS)
- [ ] Transkripsi: `python tools/transcribe.py retensi-video`
- [ ] Cek frame kunci: `npm run render -- retensi-video --keys`
- [ ] Render final: `npm run render -- retensi-video`
- [ ] Masukkan ke kalender: `npm run calendar`

## Naskah

| # | Fungsi | Kalimat | Arahan | Waktu |
|---|---|---|---|---|
| 1 | Hook | Kalau grafik retensi videomu kayak gini, ini cara paling gampang bikin jadi kayak gini. | Tunjuk ke atas (ke kartu grafik) saat 'kayak gini' pertama; energi tinggi | 0:00.0–0:07.0 |
| 2 | Penekanan | Selama ini kamu mungkin salah paham. | Pelan, tatap kamera, tekan kata 'salah' | 0:07.6–0:10.0 |
| 3 | Masalah | Awalnya aman, kamu bikin orang penasaran, tapi begitu dijawab, mereka langsung pergi. | Gestur tangan 'jatuh' saat 'langsung pergi' | 0:10.5–0:15.6 |
| 4 | Solusi | Mulai dari hook, lempar pertanyaan, tunda jawabannya, lalu rehook dengan pertanyaan kedua. | Hitung dengan jari tiap langkah | 0:16.3–0:21.9 |
| 5 | Payoff | Baru di akhir, bongkar payoff-nya. Penonton bertahan sampai habis. | Senyum, tutup dengan anggukan | 0:22.4–0:27.9 |
