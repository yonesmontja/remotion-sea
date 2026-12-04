# Riset kompetitor: ISI: mis. edukasi pembuatan konten video untuk UMKM

> ⚠️ **CONTOH dengan data fiktif**, hanya untuk menunjukkan format laporan. Jangan dipakai untuk keputusan.

Data: `research/data/posts.contoh.csv` · 15 posting · 1 akun Anda · 2 kompetitor · dibuat 2026-12-04

> **Definisi.** ER = (suka + komentar + bagikan + simpan) ÷ tayangan. SSR = (bagikan + simpan) ÷ tayangan: sinyal paling kuat bahwa konten dianggap berharga. Semua angka median per posting.

## 1. Realita: profil akun

| Akun | Platform | Pengikut | Posting/minggu | Median tayangan | ER | SSR | Durasi | Format | Hari terbaik |
|---|---|---|---|---|---|---|---|---|---|
| **@contoh_saya (Anda)** | instagram | 1.230 | 1,1 | 960 | 8,1% | 2,22% | 38 dtk | reel 3, carousel 1 | Sabtu |
| @contoh_kompetitor_a | instagram | 52.900 | 2,3 | 51.000 | 10,7% | 5,63% | 25 dtk | reel 5, carousel 1 | Kamis |
| @contoh_kompetitor_b | tiktok | 89.400 | 2,3 | 95.000 | 11,4% | 3,47% | 34 dtk | video 5 | Minggu |

## 2. Gap analysis: Anda vs median kompetitor

| Indikator | Anda | Kompetitor | Gap |
|---|---|---|---|
| Frekuensi posting / minggu | 1,1 | 2,3 | ⚠️ 54% di bawah |
| Median tayangan | 960 | 61.000 | ⚠️ 98% di bawah |
| Engagement rate (ER) | 8,1% | 10,9% | ⚠️ 25% di bawah |
| Share + save rate (SSR) | 2,22% | 4,90% | ⚠️ 55% di bawah |
| Durasi video (dtk) | 38 | 28 | ⚠️ 36% lebih panjang |

### Pola hook

| Pola | Posting kompetitor | ER kompetitor | Posting Anda | ER Anda |
|---|---|---|---|---|
| POV / cerita pribadi | 3 | 11,8% | 1 | 6,0% |
| Angka / daftar | 5 | 11,4% | 1 | 10,2% |
| Larangan / kesalahan | 2 | 11,4% | 0 | - |
| Cara / tutorial | 1 | 10,6% | 1 | 6,2% |
| Pertanyaan | 1 | 10,0% | 0 | - |
| Kondisional (kalau…) | 0 | - | 1 | 10,0% |
| Pembukaan lambat | 0 | - | 1 | 6,0% |

### Topik (diurutkan dari daya tarik kompetitor)

| Topik | Posting kompetitor | Median tayangan | ER kompetitor | Posting Anda | ER Anda |
|---|---|---|---|---|---|
| caption | 1 | 22.000 | 17,5% | 0 | - |
| behind the scenes | 2 | 135.000 | 11,9% | 0 | - |
| studi kasus | 1 | 88.000 | 11,8% | 0 | - |
| retensi | 3 | 54.000 | 10,6% | 1 | 10,0% |
| algoritma | 1 | 95.000 | 9,8% | 0 | - |
| hook | 2 | 50.000 | 10,2% | 0 | - |
| alat | 1 | 43.000 | 9,6% | 1 | 10,2% |
| tips umum | 0 | - | - | 2 | 6,1% |

### 5 posting kompetitor terkuat (tayangan × ER)

| Akun | Tanggal | Format | Hook | Topik | Tayangan | ER |
|---|---|---|---|---|---|---|
| @contoh_kompetitor_b | 2026-11-15 | video | Aku coba posting 30 hari berturut-turut | behind the scenes | 150.000 | 12,3% |
| @contoh_kompetitor_b | 2026-11-01 | video | POV: kamu edit 3 jam tapi views 100 | behind the scenes | 120.000 | 11,4% |
| @contoh_kompetitor_a | 2026-11-16 | reel | Aku bedah reel 1 juta views | studi kasus | 88.000 | 11,8% |
| @contoh_kompetitor_b | 2026-11-04 | video | Ini alasan videomu nggak FYP | algoritma | 95.000 | 9,8% |
| @contoh_kompetitor_b | 2026-11-11 | video | Kesalahan editing yang bikin penonton skip | retensi | 77.000 | 12,0% |

## 3. Problem statement

Dalam data ini, akun Anda tertinggal karena frekuensi posting 1,1×/minggu, sedangkan kompetitor 2,3×; konten belum cukup "layak disimpan/dibagikan" (SSR 2,22% vs 4,90%); video lebih panjang (38 vs 28 dtk); 1 hook Anda dibuka lambat ("hari ini…", "halo…"); topik yang terbukti menarik di niche belum Anda sentuh: caption, behind the scenes, studi kasus, algoritma, hook.

## 4. WWW (What We Want): target 30 hari

- Posting **2×/minggu** secara konsisten (pakai `npm run calendar`).
- SSR naik ke **3,92%**: setiap video punya satu hal yang layak disimpan (daftar, template, angka).
- ER naik ke **8,7%**.
- Durasi reel di kisaran **22–31 dtk**.

## 5. Rekomendasi

1. **Hook:** pakai pola "POV / cerita pribadi" (ER kompetitor 11,8%). Buka langsung dengan masalah dalam ≤ 3 dtk, tanpa salam.
2. **Struktur:** Hook → Pertanyaan → Rehook → Payoff di akhir (template `retensi`/`storyboard`).
3. **Gandakan yang sudah berhasil:** posting terbaik Anda "5 alat edit gratis" (ER 10,2%). Buat 2–3 lanjutan dari sudut berbeda.
4. **TDU (Test dan Ukur):** uji 2 hook berbeda untuk topik yang sama dalam 2 minggu, lalu bandingkan ER & SSR di laporan berikutnya.

## 6. Ide konten dari gap

| Ide | Dasar | Pola hook | Layout |
|---|---|---|---|
| Versi Anda untuk topik "caption" | @contoh_kompetitor_a: "Template caption yang bikin orang komentar" (22.000 tayangan) | POV / cerita pribadi | bullets / split |
| Versi Anda untuk topik "behind the scenes" | @contoh_kompetitor_b: "Aku coba posting 30 hari berturut-turut" (150.000 tayangan) | POV / cerita pribadi | bullets / split |
| Versi Anda untuk topik "studi kasus" | @contoh_kompetitor_a: "Aku bedah reel 1 juta views" (88.000 tayangan) | POV / cerita pribadi | bullets / split |
| Versi Anda untuk topik "algoritma" | @contoh_kompetitor_b: "Ini alasan videomu nggak FYP" (95.000 tayangan) | POV / cerita pribadi | bullets / split |
| Versi Anda untuk topik "hook" | @contoh_kompetitor_a: "Jangan pakai hook ini lagi" (61.000 tayangan) | POV / cerita pribadi | bullets / split |

Buat konten: `npm run new -- <slug> "Judul"`, isi storyboard, lalu jadwalkan dengan `npm run calendar`.
