# Storyboard: Contoh: 3 kesalahan bikin reel sepi

| | |
|---|---|
| Slug | `_template` |
| Template | storyboard |
| Durasi | 19.0 dtk · 4 adegan |
| Format | 1080×1920, 30 fps |
| Footage | tanpa footage (grafis penuh) |
| Tempo bicara | 126 kata/menit (di bawah 140–160 yang ideal untuk reel) |

## Shot list

| # | Waktu | Fungsi | Layout | Shot | Visual / motion | Teks di layar | VO (dari transkrip) |
|---|---|---|---|---|---|---|---|
| S1 | 0:00.0–0:03.3 | Hook | title | Grafis penuh | Judul besar masuk dari bawah | 3 kesalahan<br>yang bikin reel kamu sepi | Tiga kesalahan yang bikin reel kamu sepi |
| S2 | 0:03.3–0:12.5 | Isi (list) | bullets | Grafis penuh, presenter VO | Item muncul satu per satu saat disebut | Cek reel kamu:<br>• Hook kepanjangan @3.9s<br>• Tanpa pertanyaan @6.5s<br>• Jawaban terlalu cepat @9.7s | penonton. Nomor satu, hook kamu kepanjangan. Nomor dua, nggak ada pertanyaan yang bikin penasaran. Nomor tiga, jawabannya dikasih terlalu cepat. |
| S3 | 0:12.5–0:15.5 | Bukti | stat | Angka besar | Angka menghitung naik | rata-rata penonton bertahan<br>3 dtk | Rata-rata penonton cuma bertahan tiga detik. |
| S4 | 0:15.5–0:19.0 | CTA | cta | Thumbnail presenter + tombol | Tombol berdenyut | Cek reel terakhirmu<br>Simpan video ini | detik. Simpan video ini, lalu cek reel terakhirmu. |

## Rencana posting

- **Status:** ide
- **Pilar:** Edukasi konten
- **Format:** Reel 9:16, 19 dtk
- **Platform:** instagram, tiktok
- **Hook (3 dtk pertama):** Tiga kesalahan yang bikin reel kamu sepi penonton.
- **Cover:** Frame 1 dtk
- **CTA:** Simpan

**Caption:**

> Cek reel terakhirmu: ada yang kena nomor berapa?
>
> #tipskonten #reelsindonesia

## Checklist produksi

- [ ] Naskah final (hook ≤ 3 dtk, ada pertanyaan + rehook, payoff di akhir)
- [ ] Rekam & rapikan (potong jeda, audio -14 LUFS)
- [ ] Transkripsi: `python tools/transcribe.py _template`
- [ ] Cek frame kunci: `npm run render -- _template --keys`
- [ ] Render final: `npm run render -- _template`
- [ ] Masukkan ke kalender: `npm run calendar`
