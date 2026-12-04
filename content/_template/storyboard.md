# Storyboard: Contoh: 3 kesalahan bikin reel sepi

> **Mode KONSEP.** Waktu diperkirakan dari naskah (tempo 150 kata/menit), dan footage diganti animatik. Setelah konsep disetujui: `npm run brief -- _template`.

| | |
|---|---|
| Slug | `_template` |
| Template | storyboard |
| Durasi | 18.4 dtk · 4 adegan |
| Format | 1080×1920, 30 fps |
| Footage | `public/media/_template/edited.mp4` |
| Mode | konsep |
| Tempo bicara | 143 kata/menit  |

## Shot list

| # | Waktu | Fungsi | Layout | Shot | Visual / motion | Teks di layar | VO (dari transkrip) |
|---|---|---|---|---|---|---|---|
| S1 | 0:00.0–0:03.4 | Hook | face | MCU tatap kamera | Wajah penuh, kata 'sepi' pop besar | “sepi” @2.13s | Tiga kesalahan yang bikin reel kamu sepi penonton. |
| S2 | 0:03.4–0:12.8 | Isi (list) | split | Layar terbagi: atas daftar, bawah wajah | Item muncul saat disebut | Cek reel kamu:<br>• Hook kepanjangan @4.06s<br>• Tanpa pertanyaan @6.31s<br>• Jawaban terlalu cepat @10.83s | Nomor satu, hook kamu kepanjangan. Nomor dua, nggak ada pertanyaan yang bikin penasaran. Dan nomor tiga paling sering kejadian: jawabannya dikasih terlalu cepat. |
| S3 | 0:12.8–0:15.4 | Bukti | stat | Angka besar (VO) | Angka menghitung naik | rata-rata penonton bertahan<br>3 dtk | Rata-rata penonton cuma bertahan tiga detik. |
| S4 | 0:15.4–0:18.4 | CTA | cta | Thumbnail presenter + tombol | Tombol berdenyut | Cek reel terakhirmu<br>Simpan video ini | Simpan video ini, lalu cek reel terakhirmu. |

## Rencana posting

- **Status:** konsep
- **Pilar:** Edukasi konten
- **Format:** Reel 9:16
- **Platform:** instagram, tiktok
- **Hook (3 dtk pertama):** Tiga kesalahan yang bikin reel kamu sepi penonton.
- **Cover:** Frame 1 dtk
- **CTA:** Simpan

**Caption:**

> Cek reel terakhirmu: kena nomor berapa?
>
> #tipskonten #reelsindonesia

## Checklist produksi

- [ ] Naskah final (hook ≤ 3 dtk, ada pertanyaan + rehook, payoff di akhir)
- [ ] Animatik konsep disetujui (`npm run dev` / `npm run render -- _template`)
- [ ] Brief rekaman: `npm run brief -- _template`
- [ ] Rekam & rapikan (potong jeda, audio -14 LUFS)
- [ ] Transkripsi: `python tools/transcribe.py _template`
- [ ] Cek frame kunci: `npm run render -- _template --keys`
- [ ] Render final: `npm run render -- _template`
- [ ] Masukkan ke kalender: `npm run calendar`

## Naskah

| # | Fungsi | Kalimat | Arahan | Waktu |
|---|---|---|---|---|
| 1 | Hook | Tiga kesalahan yang bikin reel kamu sepi penonton. | Langsung bicara, tanpa salam; angkat 3 jari | 0:00.3–0:02.8 |
| 2 | Isi | Nomor satu, hook kamu kepanjangan. | Satu jari | 0:03.4–0:05.0 |
| 3 | Isi | Nomor dua, nggak ada pertanyaan yang bikin penasaran. | Dua jari | 0:05.6–0:08.3 |
| 4 | Rehook | Dan nomor tiga paling sering kejadian: jawabannya dikasih terlalu cepat. | Condong ke kamera | 0:08.8–0:12.2 |
| 5 | Bukti | Rata-rata penonton cuma bertahan tiga detik. | Serius, jeda sebentar sebelum 'tiga detik' | 0:12.8–0:14.8 |
| 6 | CTA | Simpan video ini, lalu cek reel terakhirmu. | Senyum, tunjuk ke bawah | 0:15.4–0:17.6 |
