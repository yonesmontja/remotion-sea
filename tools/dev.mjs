// Jalankan Remotion Studio + sinkronisasi otomatis dua arah.
// - Save di Studio  → content/<slug>/storyboard.json (+ storyboard.md & brief-rekaman.md diperbarui)
// - Ubah storyboard.json / tambah transcript.json → Studio ikut berubah
// Pakai: npm run dev   (argumen tambahan diteruskan ke `remotion studio`)
import fs from "node:fs";
import path from "node:path";
import { spawn, execFile } from "node:child_process";
import { STUDIO_FILE, generate, listSlugs, pull, root, sync } from "./studio-sync.mjs";

const stamp = () => new Date().toLocaleTimeString("id-ID", { hour12: false });
const log = (m) => console.log(`[${stamp()}] ${m}`);

const docs = (slug) => {
  const run = (tool) => execFile("node", ["--no-warnings", path.join(root, "tools", tool), slug], { cwd: root }, (err, out) => (err ? log(`${tool} ${slug}: ${err.message.split("\n")[0]}`) : log(out.trim())));
  run("storyboard.mjs");
  if (JSON.parse(fs.readFileSync(path.join(root, "content", slug, "storyboard.json"), "utf8")).naskah?.length) run("brief.mjs");
};

sync({ log });

// Pantau dengan polling (andal juga di Docker Desktop Windows/Mac, tempat event file sering tidak sampai).
const snapshot = () => {
  const files = [STUDIO_FILE];
  for (const s of listSlugs()) files.push(path.join(root, "content", s, "storyboard.json"), path.join(root, "content", s, "transcript.json"));
  return Object.fromEntries(files.map((f) => [f, fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0]));
};
let last = snapshot();
setInterval(() => {
  const now = snapshot();
  const diff = Object.keys({ ...now, ...last }).filter((f) => now[f] !== last[f]);
  if (!diff.length) return;
  try {
    if (diff.includes(STUDIO_FILE)) for (const slug of pull({ log })) docs(slug);
    generate();
  } catch (e) {
    log(`sinkronisasi gagal: ${e.message}`);
  }
  last = snapshot();
}, 1000);

const studio = spawn("npx", ["remotion", "studio", ...process.argv.slice(2)], { cwd: root, stdio: "inherit" });
studio.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => studio.kill(sig));
