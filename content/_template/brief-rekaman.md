# Permintaan footage: Contoh: 3 kesalahan bikin reel sepi

Rekam setelah konsep (animatik) disetujui. Ikuti brief ini, lalu taruh hasilnya di `public/media/_template/edited.mp4`.

| | |
|---|---|
| Perkiraan durasi | **18 dtk** (44 kata, tempo 150 kata/menit) |
| Jumlah take | 6 kalimat |
| Lokasi / latar | Ruangan terang, latar polos |
| Framing | HP tegak 1080×1920, 30 fps, kepala sampai dada |
| Pakaian | Warna polos kontras dengan latar |
| Audio | Mic dekat, ruangan tidak bergema |
| Catatan | Rekam naskah utuh; ulangi kalimat yang salah |

## Daftar take

**Wajah tampil** = wajah Anda terlihat di video, jadi ekspresi dan gestur penting. **Suara saja** = layar diisi grafis, tapi tetap rekam wajah karena suaranya dipakai.

| # | Fungsi | Kalimat (ucapkan persis) | Arahan | Tampil | Perkiraan |
|---|---|---|---|---|---|
| 1 | Hook | Tiga kesalahan yang bikin reel kamu sepi penonton. | Langsung bicara, tanpa salam; angkat 3 jari | Wajah tampil | 0:00.3–0:02.8 (2,5 dtk) |
| 2 | Isi | Nomor satu, hook kamu kepanjangan. | Satu jari | Wajah tampil (setengah bawah) | 0:03.4–0:05.0 (1,7 dtk) |
| 3 | Isi | Nomor dua, nggak ada pertanyaan yang bikin penasaran. | Dua jari | Wajah tampil (setengah bawah) | 0:05.6–0:08.3 (2,6 dtk) |
| 4 | Rehook | Dan nomor tiga paling sering kejadian: jawabannya dikasih terlalu cepat. | Condong ke kamera | Wajah tampil (setengah bawah) | 0:08.8–0:12.2 (3,4 dtk) |
| 5 | Bukti | Rata-rata penonton cuma bertahan tiga detik. | Serius, jeda sebentar sebelum 'tiga detik' | Suara saja | 0:12.8–0:14.8 (2,0 dtk) |
| 6 | CTA | Simpan video ini, lalu cek reel terakhirmu. | Senyum, tunjuk ke bawah | Suara saja | 0:15.4–0:17.6 (2,2 dtk) |

## Kata yang memicu animasi

Ucapkan kata-kata dalam naskah persis seperti tertulis. Animasi menempel pada kata-kata ini, jadi kalau kata diganti saat rekam, jangkarnya bisa hilang:

`Tiga kesalahan` · `sepi` · `Nomor satu` · `hook kamu` · `nggak ada` · `jawabannya` · `Rata-rata` · `Simpan`

Teks besar di layar: “sepi”, “Hook kepanjangan”, “Tanpa pertanyaan”, “Jawaban terlalu cepat”.

## Checklist teknis

- [ ] HP tegak (vertikal), resolusi 1080×1920, **30 fps**
- [ ] Kamera setinggi mata, mata di ±1/3 atas layar, sisakan ruang kepala
- [ ] Cahaya dari depan/samping (jendela), bukan dari belakang
- [ ] Mode pesawat / notifikasi mati
- [ ] Rekam 2 dtk hening di awal (untuk denoise)
- [ ] Rekam naskah utuh sekali jalan; kalau salah, ulangi kalimat itu saja, editor memakai take terakhir
- [ ] Bicara di tempo ±150 kata/menit (sedikit lebih cepat dari ngobrol biasa)

## Setelah rekam

```bash
# 1. salin rekaman yang sudah dirapikan ke public/media/_template/edited.mp4
# 2. transkripsi kata per kata → mode FINAL
python tools/transcribe.py _template
# 3. cek jangkar & frame kunci
npm run storyboard -- _template
npm run render -- _template --keys
```
