// Potong otomatis rekaman mentah: take ulang, "eee", dan jeda panjang dibuang.
// Biasanya jalan sendiri lewat `npm run dev` (Studio) begitu rekaman mentah masuk ke public/media/<slug>/.
// Manual: npm run potong -- <slug>          analisis (transkripsi mentah + daftar potongan)
//         npm run potong -- <slug> --ulang  susun ulang daftar potongan dari transkrip yang sudah ada
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { buildCuts } from "../src/engine/concept.ts";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const VIDEO = /\.(mp4|mov|m4v|webm|mkv)$/i;
const sbFile = (slug) => path.join(root, "content", slug, "storyboard.json");
const rawFile = (slug) => path.join(root, "content", slug, "transcript-mentah.json");
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const write = (slug, sb) => fs.writeFileSync(sbFile(slug), JSON.stringify(sb, null, 2) + "\n");
const DEFAULTS = { aktif: true, sumber: "", status: "menunggu", pesan: "", jedaMaks: 0.4, buangEee: true, takeTerakhir: true, zoomPotongan: true, analisisUlang: false, segmen: [] };

/** Rekaman mentah: potong.sumber, atau file video terbaru di public/media/<slug>/ selain video final. */
export const detectRaw = (slug, sb) => {
  if (sb.potong?.sumber) return fs.existsSync(path.join(root, "public", sb.potong.sumber)) ? sb.potong.sumber : null;
  const dir = path.join(root, "public", "media", slug);
  if (!fs.existsSync(dir)) return null;
  const final = sb.video ? path.basename(sb.video) : "";
  const files = fs
    .readdirSync(dir)
    .filter((f) => VIDEO.test(f) && f !== final)
    .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  return files.length ? `media/${slug}/${files[0].f}` : null;
};

/** Perlu transkripsi mentah? (sumber baru / berubah sejak transkripsi terakhir) */
export const needsAnalysis = (slug, sb) => {
  const src = detectRaw(slug, sb);
  if (!src || sb.potong?.status === "menganalisis") return null;
  if (sb.potong?.status === "gagal" && sb.potong?.sumber === src) return null; // tunggu file baru / analisisUlang
  const rf = rawFile(slug);
  if (!fs.existsSync(rf)) return src;
  const raw = read(rf);
  if (raw.sumber !== src || fs.statSync(path.join(root, "public", src)).mtimeMs > fs.statSync(rf).mtimeMs) return src;
  return null;
};

/** Susun daftar potongan dari transcript-mentah.json dengan pengaturan di storyboard. */
export const recompute = (slug) => {
  const sb = read(sbFile(slug));
  const raw = read(rawFile(slug));
  const potong = { ...DEFAULTS, ...sb.potong, sumber: raw.sumber };
  const { segmen, pesan, fixes } = buildCuts(raw.words, sb.naskah ?? [], potong, raw.hening ?? []);
  // Simpan ejaan naskah untuk kata yang cocok ("kalo" → "Kalau") supaya caption & jangkar "@kata" tepat.
  raw.words = raw.words.map((w, i) => {
    const { n, ...rest } = w;
    return fixes[i] && fixes[i] !== w.w ? { ...rest, n: fixes[i] } : rest;
  });
  fs.writeFileSync(rawFile(slug), JSON.stringify(raw, null, 1));
  sb.potong = { ...potong, status: "cek", pesan, analisisUlang: false, segmen };
  write(slug, sb);
  return pesan;
};

const python = () => process.env.PYTHON ?? (process.platform === "win32" ? "python" : "python3");

/** Transkripsi rekaman mentah lalu susun potongan. Status ditulis ke storyboard.json supaya tampil di Studio. */
export const analyze = (slug, src, log = console.log) =>
  new Promise((resolve) => {
    const sb = read(sbFile(slug));
    sb.potong = { ...DEFAULTS, ...sb.potong, sumber: src, status: "menganalisis", pesan: "", analisisUlang: false };
    write(slug, sb);
    log(`potong: menganalisis ${src} …`);
    let err = "";
    const p = spawn(python(), [path.join(root, "tools", "transcribe.py"), slug, "--mentah"], { cwd: root });
    p.stdout.on("data", () => {});
    p.stderr.on("data", (d) => (err = (err + d).slice(-2000)));
    const fail = (msg) => {
      const cur = read(sbFile(slug));
      cur.potong = { ...cur.potong, status: "gagal", pesan: msg };
      write(slug, cur);
      log(`potong: gagal (${msg})`);
      resolve(false);
    };
    p.on("error", (e) => fail(`Python tidak ditemukan (${e.message}). Pasang Python + faster-whisper, atau pakai Docker.`));
    p.on("close", (code, signal) => {
      if (signal === "SIGKILL") return fail("proses dihentikan sistem (kemungkinan memori Docker kurang; naikkan memori di Docker Desktop atau pakai video lebih pendek)");
      if (code !== 0) return fail(err.trim().split("\n").slice(-2).join(" ") || `kode ${code}`);
      try {
        const pesan = recompute(slug);
        log(`potong: ${slug} siap dicek. ${pesan}`);
        resolve(true);
      } catch (e) {
        fail(`menyusun potongan gagal: ${e.message}`);
      }
    });
  });

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const [slug, ...flags] = process.argv.slice(2);
  if (!slug) {
    console.error("Pakai: npm run potong -- <slug> [--ulang]");
    process.exit(1);
  }
  if (flags.includes("--ulang")) console.log(recompute(slug));
  else {
    const src = detectRaw(slug, read(sbFile(slug)));
    if (!src) {
      console.error(`Rekaman mentah tidak ditemukan. Taruh di public/media/${slug}/ (nama bebas, selain ${path.basename(read(sbFile(slug)).video ?? "")}).`);
      process.exit(1);
    }
    process.exit((await analyze(slug, src)) ? 0 : 1);
  }
}
