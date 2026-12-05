// Permintaan footage: dari konsep (naskah + adegan) → brief rekaman + teleprompter.
// Pakai: npm run brief -- <slug>
// Hasil: content/<slug>/brief-rekaman.md dan content/<slug>/teleprompter.txt
import fs from "node:fs";
import path from "node:path";
import { buildBrief, fmt } from "./brief-data.mjs";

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
const B = buildBrief(sb);
const r = B.rekaman;
const tempo = B.tempo;
let md = `# Permintaan footage: ${sb.title}\n\n`;
md += `Rekam setelah konsep (animatik) disetujui. Ikuti brief ini, lalu taruh hasilnya di \`public/${sb.video}\`.\n\n`;
md += `| | |\n|---|---|\n| Perkiraan durasi | **${B.durasi.toFixed(0)} dtk** (${B.kata} kata, tempo ${tempo} kata/menit) |\n| Jumlah take | ${sb.naskah.length} kalimat |\n`;
md += `| Lokasi / latar | ${r.lokasi ?? "-"} |\n| Framing | ${r.framing ?? "HP tegak 1080×1920, 30 fps"} |\n| Pakaian | ${r.pakaian ?? "-"} |\n| Audio | ${r.audio ?? "-"} |\n`;
if (r.catatan) md += `| Catatan | ${r.catatan} |\n`;

md += `\n## Daftar take\n\n**Wajah tampil** = wajah Anda terlihat di video, jadi ekspresi dan gestur penting. **Suara saja** = layar diisi grafis, tapi tetap rekam wajah karena suaranya dipakai.\n\n`;
md += `| # | Fungsi | Kalimat (ucapkan persis) | Arahan | Tampil | Perkiraan |\n|---|---|---|---|---|---|\n`;
B.takes.forEach((t) => {
  md += `| ${t.no} | ${t.beat || "-"} | ${t.teks.replace(/\|/g, "\\|")} | ${t.arahan || "-"} | ${t.tampil} | ${fmt(t.dari)}–${fmt(t.sampai)} (${String(t.durasi).replace(".", ",")} dtk) |\n`;
});

md += `\n## Kata yang memicu animasi\n\nUcapkan kata-kata dalam naskah persis seperti tertulis. Animasi menempel pada kata-kata ini, jadi kalau kata diganti saat rekam, jangkarnya bisa hilang:\n\n`;
md += B.pemicu.map((a) => `\`${a}\``).join(" · ") + "\n";
if (B.teksLayar.length) md += `\nTeks besar di layar: ${B.teksLayar.map((x) => `“${x}”`).join(", ")}.\n`;
md += `\n## Checklist teknis\n\n${B.checklist.map((c) => `- [ ] ${c}`).join("\n")}\n`;
md += `\n## Setelah rekam (tanpa edit manual)\n\n1. Buka Studio → tab **Assets** → seret file rekaman HP ke folder \`media/${slug}\` (nama file bebas). Atau salin ke \`public/media/${slug}/\`.\n2. Tunggu 1–5 menit. Studio menganalisis sendiri: take ulang, "eee", dan jeda panjang dibuang (kotak hijau muncul di pratinjau).\n3. Cek panel kanan → **potong → segmen**. Matikan/nyalakan **simpan** per bagian kalau perlu.\n4. Klik **Render**.\n\nKalau salah saat rekam, cukup ulangi kalimatnya dari awal kalimat. Sistem memakai take **terakhir**.\n`;
fs.writeFileSync(path.join(dir, "brief-rekaman.md"), md);

const tp = sb.naskah.map((l, i) => `${i + 1}. [${(l.beat ?? "").toUpperCase()}]${l.arahan ? `  (${l.arahan})` : ""}\n\n${l.teks}\n`).join("\n\n");
fs.writeFileSync(path.join(dir, "teleprompter.txt"), `${sb.title}\n${"=".repeat(sb.title.length)}\n\n${tp}`);
console.log(`brief: content/${slug}/brief-rekaman.md + teleprompter.txt (${B.durasi.toFixed(0)} dtk, ${sb.naskah.length} take)`);
