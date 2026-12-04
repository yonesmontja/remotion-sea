// Membuat konten baru dari template.
// Pakai: npm run new -- <slug> ["Judul konten"]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const [slug, title] = process.argv.slice(2);
if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  console.error('Pakai: npm run new -- <slug> ["Judul"]   (slug: huruf kecil, angka, tanda -)');
  process.exit(1);
}
const dir = path.join(root, "content", slug);
if (fs.existsSync(dir)) {
  console.error(`content/${slug} sudah ada.`);
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
const sb = JSON.parse(fs.readFileSync(path.join(root, "content/_template/storyboard.json"), "utf8"));
sb.slug = slug;
sb.title = title ?? slug;
sb.video = `media/${slug}/edited.mp4`;
sb.post.status = "ide";
fs.writeFileSync(path.join(dir, "storyboard.json"), JSON.stringify(sb, null, 2) + "\n");
fs.copyFileSync(path.join(root, "content/_template/transcript.json"), path.join(dir, "transcript.json"));
fs.writeFileSync(
  path.join(dir, "naskah.md"),
  `# ${sb.title}\n\nTulis naskah di sini, satu kalimat per baris. Tandai fungsi tiap bagian:\n\n1. **Hook:** \n2. **Pertanyaan:** \n3. **Rehook:** \n4. **Payoff:** \n5. **CTA:** \n`,
);
fs.mkdirSync(path.join(root, "public/media", slug), { recursive: true });
execFileSync("node", [path.join(root, "tools/sync-content.mjs")], { stdio: "inherit" });
console.log(`\nKonten baru: content/${slug}/
Langkah berikut:
  1. Tulis naskah di content/${slug}/naskah.md, lalu rekam.
  2. Taruh hasil edit di public/media/${slug}/edited.mp4
  3. python tools/transcribe.py ${slug}
  4. Atur adegan di content/${slug}/storyboard.json, lihat di: npm run dev`);
