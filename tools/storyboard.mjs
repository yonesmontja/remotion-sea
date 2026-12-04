// Membuat dokumen storyboard (shot list) dari content/<slug>/storyboard.json + transcript.json.
// Pakai: npm run storyboard -- <slug>      -> content/<slug>/storyboard.md
//        npm run storyboard -- --all       -> semua konten
import fs from "node:fs";
import path from "node:path";
import { prepare } from "../src/engine/concept.ts";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
const slugs = args.includes("--all")
  ? fs.readdirSync(path.join(root, "content")).filter((s) => fs.existsSync(path.join(root, "content", s, "storyboard.json")))
  : args;
if (!slugs.length) {
  console.error("Pakai: npm run storyboard -- <slug> | --all");
  process.exit(1);
}

const fmt = (s) => {
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};
const cell = (s) => (s ?? "").toString().replace(/\|/g, "\\|").replace(/\n/g, "<br>");

for (const slug of slugs) {
  const dir = path.join(root, "content", slug);
  const raw = JSON.parse(fs.readFileSync(path.join(dir, "storyboard.json"), "utf8"));
  const trPath = path.join(dir, "transcript.json");
  const prep = prepare(raw, fs.existsSync(trPath) ? JSON.parse(fs.readFileSync(trPath, "utf8")) : null);
  const sb = prep.storyboard;
  const words = prep.words;
  const vo = (a, b) => words.filter((w) => w.start >= a - 0.01 && w.start < b).map((w) => w.w).join(" ");
  const dur = sb.duration ?? Math.max(...sb.scenes.map((s) => s.end));
  const wpm = words.length ? Math.round((words.length / dur) * 60) : 0;

  let md = `# Storyboard: ${sb.title}\n\n`;
  md += prep.mode === "konsep"
    ? `> **Mode KONSEP.** Waktu diperkirakan dari naskah (tempo ${raw.tempo ?? 150} kata/menit), dan footage diganti animatik. Setelah konsep disetujui: \`npm run brief -- ${slug}\`.\n\n`
    : `> **Mode FINAL.** Waktu mengikuti transkrip rekaman asli.\n\n`;
  if (prep.missing.length) md += `> ⚠️ **Jangkar tidak ditemukan** (kata tidak ada di ${prep.mode === "konsep" ? "naskah" : "rekaman"}): ${prep.missing.map((m) => "`" + m + "`").join(", ")}. Animasi di jangkar ini jatuh ke 0 dtk; perbaiki di storyboard.json.\n\n`;
  md += `| | |\n|---|---|\n`;
  md += `| Slug | \`${slug}\` |\n| Template | ${sb.template} |\n| Durasi | ${dur.toFixed(1)} dtk · ${sb.scenes.length} adegan |\n`;
  md += `| Format | 1080×1920, 30 fps |\n| Footage | ${sb.video ? "`public/" + sb.video + "`" : "tanpa footage (grafis penuh)"} |\n`;
  md += `| Mode | ${prep.mode} |\n`;
  if (wpm) md += `| Tempo bicara | ${wpm} kata/menit ${wpm < 140 ? "(di bawah 140–160 yang ideal untuk reel)" : ""} |\n`;
  md += `\n## Shot list\n\n| # | Waktu | Fungsi | Layout | Shot | Visual / motion | Teks di layar | VO (dari transkrip) |\n|---|---|---|---|---|---|---|---|\n`;
  for (const s of sb.scenes) {
    const onscreen = [
      s.title,
      s.subtitle,
      s.value != null ? `${s.valuePrefix ?? ""}${s.value}${s.valueSuffix ?? ""}` : null,
      s.emphasis ? `“${s.emphasis.word}” @${s.emphasis.at}s` : null,
      ...(s.items ?? []).map((i) => `• ${i.text} @${i.at}s`),
    ]
      .filter(Boolean)
      .join("\n");
    md += `| ${s.id} | ${fmt(s.start)}–${fmt(s.end)} | ${cell(s.beat)} | ${s.layout} | ${cell(s.shot)} | ${cell(s.visual)} | ${cell(onscreen)} | ${cell(vo(s.start, s.end))} |\n`;
  }
  if (sb.post) {
    const p = sb.post;
    md += `\n## Rencana posting\n\n- **Status:** ${p.status ?? "-"}\n- **Pilar:** ${p.pillar ?? "-"}\n- **Format:** ${p.format ?? "-"}\n- **Platform:** ${(p.platforms ?? []).join(", ")}\n`;
    md += `- **Hook (3 dtk pertama):** ${p.hook ?? "-"}\n- **Cover:** ${p.cover ?? "-"}\n- **CTA:** ${p.cta ?? "-"}\n`;
    if (p.schedule) md += `- **Jadwal tetap:** ${p.schedule.date} ${p.schedule.time ?? ""}\n`;
    md += `\n**Caption:**\n\n${(p.caption ?? "").split("\n").map((l) => "> " + l).join("\n")}\n>\n> ${(p.hashtags ?? []).join(" ")}\n`;
  }
  md += `\n## Checklist produksi\n\n- [ ] Naskah final (hook ≤ 3 dtk, ada pertanyaan + rehook, payoff di akhir)\n- [ ] Animatik konsep disetujui (\`npm run dev\` / \`npm run render -- ${slug}\`)\n- [ ] Brief rekaman: \`npm run brief -- ${slug}\`\n- [ ] Rekam & rapikan (potong jeda, audio -14 LUFS)\n- [ ] Transkripsi: \`python tools/transcribe.py ${slug}\`\n- [ ] Cek frame kunci: \`npm run render -- ${slug} --keys\`\n- [ ] Render final: \`npm run render -- ${slug}\`\n- [ ] Masukkan ke kalender: \`npm run calendar\`\n`;
  if (raw.naskah?.length) {
    md += `\n## Naskah\n\n| # | Fungsi | Kalimat | Arahan | Waktu |\n|---|---|---|---|---|\n`;
    prep.lines.forEach((l, i) => (md += `| ${i + 1} | ${cell(l.beat)} | ${cell(l.teks)} | ${cell(l.arahan)} | ${fmt(l.start)}–${fmt(l.end)} |\n`));
  }
  fs.writeFileSync(path.join(dir, "storyboard.md"), md);
  console.log(`storyboard: content/${slug}/storyboard.md [${prep.mode}]${prep.missing.length ? " ⚠️ jangkar hilang: " + prep.missing.join(", ") : ""}`);
}
