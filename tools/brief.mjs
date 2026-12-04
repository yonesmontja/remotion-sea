// Permintaan footage: dari konsep (naskah + adegan) → brief rekaman + teleprompter.
// Pakai: npm run brief -- <slug>
// Hasil: content/<slug>/brief-rekaman.md dan content/<slug>/teleprompter.txt
import fs from "node:fs";
import path from "node:path";
import { prepare } from "../src/engine/concept.ts";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const slug = process.argv[2];
if (!slug) {
  console.error("Pakai: npm run brief -- <slug>");
  process.exit(1);
}
const dir = path.join(root, "content", slug);
const sb = JSON.parse(fs.readFileSync(path.join(dir, "storyboard.json"), "utf8"));
if (!sb.naskah?.length) {
  console.error(`content/${slug}/storyboard.json belum punya "naskah". Tulis naskah dulu (lihat content/_template).`);
  process.exit(1);
}
// Brief selalu dari estimasi naskah (rencana), bukan dari rekaman.
const p = prepare(sb, null);
const scenes = p.storyboard.scenes;
const ON_CAMERA = new Set(["face", "split"]);
const sceneAt = (t) => scenes.find((s) => t >= s.start && t < s.end) ?? scenes[scenes.length - 1];
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const words = sb.naskah.reduce((n, l) => n + l.teks.split(/\s+/).filter(Boolean).length, 0);
const tempo = sb.tempo ?? 150;
const r = sb.rekaman ?? {};

let md = `# Permintaan footage: ${sb.title}\n\n`;
md += `Rekam setelah konsep (animatik) disetujui. Ikuti brief ini, lalu taruh hasilnya di \`public/${sb.video}\`.\n\n`;
md += `| | |\n|---|---|\n| Perkiraan durasi | **${p.duration.toFixed(0)} dtk** (${words} kata, tempo ${tempo} kata/menit) |\n| Jumlah take | ${sb.naskah.length} kalimat |\n`;
md += `| Lokasi / latar | ${r.lokasi ?? "-"} |\n| Framing | ${r.framing ?? "HP tegak 1080×1920, 30 fps"} |\n| Pakaian | ${r.pakaian ?? "-"} |\n| Audio | ${r.audio ?? "-"} |\n`;
if (r.catatan) md += `| Catatan | ${r.catatan} |\n`;

md += `\n## Daftar take\n\n**Wajah tampil** = wajah Anda terlihat di video, jadi ekspresi dan gestur penting. **Suara saja** = layar diisi grafis, tapi tetap rekam wajah karena suaranya dipakai.\n\n`;
md += `| # | Fungsi | Kalimat (ucapkan persis) | Arahan | Tampil | Perkiraan |\n|---|---|---|---|---|---|\n`;
p.lines.forEach((l, i) => {
  const sc = sceneAt((l.start + l.end) / 2);
  const tampil = ON_CAMERA.has(sc.layout) ? (sc.layout === "split" ? "Wajah tampil (setengah bawah)" : "Wajah tampil") : "Suara saja";
  md += `| ${i + 1} | ${l.beat ?? "-"} | ${l.teks.replace(/\|/g, "\\|")} | ${l.arahan ?? "-"} | ${tampil} | ${fmt(l.start)}–${fmt(l.end)} (${(l.end - l.start).toFixed(1).replace(".", ",")} dtk) |\n`;
});

const emphases = scenes.filter((s) => s.emphasis).map((s) => `“${s.emphasis.word}”`);
const items = scenes.flatMap((s) => (s.items ?? []).map((it) => `“${it.text}”`));
md += `\n## Kata yang memicu animasi\n\nUcapkan kata-kata dalam naskah persis seperti tertulis. Animasi menempel pada kata-kata ini, jadi kalau kata diganti saat rekam, jangkarnya bisa hilang:\n\n`;
const anchors = new Set();
JSON.stringify(sb, (k, v) => (typeof v === "string" && v.startsWith("@") ? (anchors.add(v.replace(/^@/, "").replace(/[>#].*$|[+-][\d.]+$/, "")), v) : v));
md += [...anchors].map((a) => `\`${a}\``).join(" · ") + "\n";
if (emphases.length || items.length) md += `\nTeks besar di layar: ${[...emphases, ...items].join(", ")}.\n`;

md += `\n## Checklist teknis\n\n- [ ] HP tegak (vertikal), resolusi 1080×1920, **30 fps**\n- [ ] Kamera setinggi mata, mata di ±1/3 atas layar, sisakan ruang kepala\n- [ ] Cahaya dari depan/samping (jendela), bukan dari belakang\n- [ ] Mode pesawat / notifikasi mati\n- [ ] Rekam 2 dtk hening di awal (untuk denoise)\n- [ ] Rekam naskah utuh sekali jalan; kalau salah, ulangi kalimat itu dari awal kalimat (take terakhir yang dipakai otomatis)\n- [ ] Bicara di tempo ±${tempo} kata/menit (sedikit lebih cepat dari ngobrol biasa)\n`;
md += `\n## Setelah rekam (tanpa edit manual)\n\n1. Buka Studio → tab **Assets** → seret file rekaman HP ke folder \`media/${slug}\` (nama file bebas). Atau salin ke \`public/media/${slug}/\`.\n2. Tunggu 1–5 menit. Studio menganalisis sendiri: take ulang, "eee", dan jeda panjang dibuang (kotak hijau muncul di pratinjau).\n3. Cek panel kanan → **potong → segmen**. Matikan/nyalakan **simpan** per bagian kalau perlu.\n4. Klik **Render**.\n\nKalau salah saat rekam, cukup ulangi kalimatnya dari awal kalimat. Sistem memakai take **terakhir**.\n`;
fs.writeFileSync(path.join(dir, "brief-rekaman.md"), md);

const tp = sb.naskah.map((l, i) => `${i + 1}. [${(l.beat ?? "").toUpperCase()}]${l.arahan ? `  (${l.arahan})` : ""}\n\n${l.teks}\n`).join("\n\n");
fs.writeFileSync(path.join(dir, "teleprompter.txt"), `${sb.title}\n${"=".repeat(sb.title.length)}\n\n${tp}`);
console.log(`brief: content/${slug}/brief-rekaman.md + teleprompter.txt (${p.duration.toFixed(0)} dtk, ${sb.naskah.length} take)`);
