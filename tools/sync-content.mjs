// Membuat src/content.generated.ts dari semua folder content/<slug>/ (storyboard.json + transcript.json).
// Dijalankan otomatis oleh `npm run dev`, `npm run render`, dan `npm run new`.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const contentDir = path.join(root, "content");
const slugs = fs
  .readdirSync(contentDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(contentDir, d.name, "storyboard.json")))
  .map((d) => d.name)
  .sort();

const ident = (s) => "c_" + s.replace(/[^a-zA-Z0-9]/g, "_");
let out = "// FILE INI DIBUAT OTOMATIS oleh tools/sync-content.mjs. Jangan diedit manual.\n";
for (const s of slugs) {
  out += `import ${ident(s)}_sb from "../content/${s}/storyboard.json";\n`;
  const hasTr = fs.existsSync(path.join(contentDir, s, "transcript.json"));
  if (hasTr) out += `import ${ident(s)}_tr from "../content/${s}/transcript.json";\n`;
}
out += "\nexport const CONTENT = [\n";
for (const s of slugs) {
  const hasTr = fs.existsSync(path.join(contentDir, s, "transcript.json"));
  out += `  { slug: ${JSON.stringify(s)}, storyboard: ${ident(s)}_sb, transcript: ${hasTr ? ident(s) + "_tr" : "{ duration: 0, words: [] }"} },\n`;
}
out += "];\n";
fs.writeFileSync(path.join(root, "src", "content.generated.ts"), out);
console.log(`sync-content: ${slugs.length} konten -> src/content.generated.ts (${slugs.join(", ")})`);
