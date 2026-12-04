// Render video final atau frame kunci.
// Pakai: npm run render -- <slug>            -> out/<slug>.mp4 (1080x1920, 30 fps, audio)
//        npm run render -- <slug> --keys     -> out/<slug>/kunci-*.png (tengah tiap adegan + momen penting)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { prepare } from "../src/engine/concept.ts";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const [slug, ...flags] = process.argv.slice(2);
if (!slug) {
  console.error("Pakai: npm run render -- <slug> [--keys]");
  process.exit(1);
}
execFileSync("node", [path.join(root, "tools/sync-content.mjs")], { stdio: "inherit" });
const trPath = path.join(root, "content", slug, "transcript.json");
const prep = prepare(JSON.parse(fs.readFileSync(path.join(root, "content", slug, "storyboard.json"), "utf8")), fs.existsSync(trPath) ? JSON.parse(fs.readFileSync(trPath, "utf8")) : null);
const sb = prep.storyboard;
console.log(`mode: ${prep.mode}${prep.mode === "konsep" ? " (animatik tanpa suara; footage belum ada)" : ""}`);
const id = slug.replace(/^_+/, "").replace(/[^a-zA-Z0-9-]/g, "-");
const rem = (args) => execFileSync("npx", ["remotion", ...args], { stdio: "inherit", cwd: root });

if (flags.includes("--keys")) {
  const dir = path.join(root, "out", slug);
  fs.mkdirSync(dir, { recursive: true });
  const times = new Set();
  for (const s of sb.scenes) {
    times.add(+(s.start + Math.min(1.2, (s.end - s.start) / 3)).toFixed(2));
    times.add(+((s.start + s.end) / 2).toFixed(2));
    for (const it of s.items ?? []) times.add(+(it.at + 0.5).toFixed(2));
    if (s.emphasis) times.add(+(s.emphasis.at + 0.4).toFixed(2));
  }
  for (const t of [...times].sort((a, b) => a - b)) {
    const out = path.join(dir, `kunci-${t.toFixed(2).padStart(5, "0")}s.png`);
    rem(["still", id, out, `--frame=${Math.round(t * 30)}`, "--scale=0.5", "--log=error"]);
    console.log("frame kunci", out);
  }
} else {
  rem(["render", id, path.join("out", `${slug}${prep.mode === "konsep" ? "-animatik" : ""}.mp4`), "--codec=h264", "--crf=18", "--audio-codec=aac"]);
}
