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
sb.post.status = "konsep";
fs.writeFileSync(path.join(dir, "storyboard.json"), JSON.stringify(sb, null, 2) + "\n");
fs.mkdirSync(path.join(root, "public/media", slug), { recursive: true });
execFileSync("node", [path.join(root, "tools/sync-content.mjs")], { stdio: "inherit" });
console.log(`\nKonten baru: content/${slug}/
Tahap KONSEP (belum perlu rekam):
  1. Tulis "naskah" dan susun "scenes" di content/${slug}/storyboard.json (jangkar "@kata")
  2. Lihat animatiknya: npm run dev   (ubah-ubah sampai pas)
  3. Setelah disetujui: npm run brief -- ${slug}   → permintaan footage + teleprompter
Tahap PRODUKSI:
  4. Rekam, rapikan, taruh di public/media/${slug}/edited.mp4
  5. python tools/transcribe.py ${slug}   → animasi otomatis menyesuaikan suara asli
  6. npm run render -- ${slug}`);
