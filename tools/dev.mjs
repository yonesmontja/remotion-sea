// Jalankan Remotion Studio + sinkronisasi otomatis dua arah.
// - Save di Studio  → content/<slug>/storyboard.json (+ storyboard.md & brief-rekaman.md diperbarui)
// - Ubah storyboard.json / tambah transcript.json → Studio ikut berubah
// - Rekaman mentah masuk ke public/media/<slug>/ → potong otomatis (take ulang, eee, jeda)
// Pakai: npm run dev   (argumen tambahan diteruskan ke `remotion studio`)
import fs from "node:fs";
import path from "node:path";
import { spawn, execFile } from "node:child_process";
import { STUDIO_FILE, generate, listSlugs, pull, root, sync } from "./studio-sync.mjs";
import { analyze, detectRaw, needsAnalysis, recompute } from "./potong.mjs";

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

// Potong otomatis: tunggu upload selesai (ukuran file stabil), lalu analisis satu per satu.
let busy = false;
const sizes = {};
setInterval(async () => {
  if (busy) return;
  for (const slug of listSlugs()) {
    let sb;
    try {
      sb = JSON.parse(fs.readFileSync(path.join(root, "content", slug, "storyboard.json"), "utf8"));
    } catch {
      continue;
    }
    if (sb.potong?.analisisUlang) {
      const rawTr = path.join(root, "content", slug, "transcript-mentah.json");
      const src = detectRaw(slug, sb);
      if (src && fs.existsSync(rawTr) && JSON.parse(fs.readFileSync(rawTr, "utf8")).sumber === src) {
        log(`potong: ${slug} disusun ulang. ${recompute(slug)}`);
        docs(slug);
        return;
      }
      if (src) {
        busy = true;
        await analyze(slug, src, log);
        busy = false;
        docs(slug);
        return;
      }
    }
    const src = needsAnalysis(slug, sb);
    if (!src) continue;
    const size = fs.statSync(path.join(root, "public", src)).size;
    if (!size || sizes[src] !== size) {
      sizes[src] = size; // masih diunggah/disalin: cek lagi sebentar
      continue;
    }
    busy = true;
    await analyze(slug, src, log);
    busy = false;
    docs(slug);
    return;
  }
}, 3000);

const studio = spawn("npx", ["remotion", "studio", ...process.argv.slice(2)], { cwd: root, stdio: "inherit" });
studio.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => studio.kill(sig));
