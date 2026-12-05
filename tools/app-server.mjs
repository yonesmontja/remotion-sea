// Aplikasi web pemandu produksi: ide → naskah → brief rekaman → teleprompter → upload → potong → render → posting.
// Jalan bersama Studio lewat `npm run dev` (port 3124), atau sendiri: `npm run app`.
// Tanpa dependensi tambahan: http bawaan Node + halaman statis di app/.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn, execFile } from "node:child_process";
import { buildBrief } from "./brief-data.mjs";
import { autoScenes } from "./scenes.mjs";
import { compId, generate, listSlugs, loadTranscript, root } from "./studio-sync.mjs";
import { prepare } from "../src/engine/concept.ts";

const APP_DIR = path.join(root, "app");
const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;
const STATUS = ["ide", "konsep", "siap-rekam", "produksi", "siap-render", "siap-posting", "terposting"];
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".mp4": "video/mp4", ".mov": "video/quicktime", ".m4v": "video/mp4", ".webm": "video/webm", ".png": "image/png", ".svg": "image/svg+xml", ".ics": "text/calendar; charset=utf-8", ".csv": "text/csv; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8" };
const VIDEO = /\.(mp4|mov|m4v|webm|mkv)$/i;

const sbFile = (slug) => path.join(root, "content", slug, "storyboard.json");
const readSb = (slug) => JSON.parse(fs.readFileSync(sbFile(slug), "utf8"));
const writeSb = (slug, sb) => fs.writeFileSync(sbFile(slug), JSON.stringify(sb, null, 2) + "\n");
const exists = (f) => fs.existsSync(f);
const outFiles = (slug) =>
  ["", "-animatik"].map((s) => `${slug}${s}.mp4`).filter((f) => exists(path.join(root, "out", f))).map((f) => ({ file: f, url: `/out/${f}`, mtime: fs.statSync(path.join(root, "out", f)).mtimeMs }));

/** Buat ulang storyboard.md / brief-rekaman.md / teleprompter.txt di latar belakang (setelah disimpan). */
const docTimers = {};
const regenDocs = (slug) => {
  clearTimeout(docTimers[slug]);
  docTimers[slug] = setTimeout(() => {
    for (const tool of ["storyboard.mjs", "brief.mjs"]) execFile("node", ["--no-warnings", path.join(root, "tools", tool), slug], { cwd: root }, () => {});
  }, 1500);
};

const slugify = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40)
    .replace(/-$/, "") || "konten";

/** Naskah awal: kerangka retensi yang sudah terbukti (hook → masalah → solusi → payoff → CTA). */
const starterNaskah = (ide) => [
  { beat: "Hook", teks: ide ? `${ide.replace(/[.!?]+$/, "")}?` : "Tulis kalimat pembuka yang bikin orang berhenti scroll.", arahan: "Langsung bicara tanpa salam, energi tinggi, ≤ 3 detik" },
  { beat: "Masalah", teks: "Tulis masalah atau kesalahan yang sering dialami penonton.", arahan: "Tatap kamera, nada serius" },
  { beat: "Solusi", teks: "Tulis caranya dalam dua atau tiga langkah singkat.", arahan: "Hitung dengan jari tiap langkah" },
  { beat: "Payoff", teks: "Tulis hasil yang didapat penonton kalau mengikuti cara ini.", arahan: "Senyum, yakin" },
  { beat: "CTA", teks: "Simpan video ini dan ikuti untuk tips berikutnya.", arahan: "Tunjuk ke bawah / ke tombol" },
];

const createContent = ({ title, ide, pilar }) => {
  if (!title?.trim()) throw Object.assign(new Error("Judul wajib diisi"), { status: 400 });
  let slug = slugify(title);
  for (let i = 2; exists(path.join(root, "content", slug)); i++) slug = `${slugify(title).slice(0, 36)}-${i}`;
  const tpl = JSON.parse(fs.readFileSync(path.join(root, "content/_template/storyboard.json"), "utf8"));
  const sb = {
    slug,
    title: title.trim(),
    template: "storyboard",
    video: `media/${slug}/edited.mp4`,
    tempo: 150,
    ide: ide ?? "",
    naskah: starterNaskah(ide),
    rekaman: tpl.rekaman,
    style: tpl.style,
    scenes: [],
    post: { ...tpl.post, pillar: pilar || tpl.post.pillar, hook: "", caption: "", status: "konsep" },
  };
  sb.scenes = autoScenes(sb);
  fs.mkdirSync(path.join(root, "content", slug), { recursive: true });
  writeSb(slug, sb);
  generate();
  regenDocs(slug);
  return slug;
};

const summary = (slug) => {
  const sb = readSb(slug);
  let durasi = null, mode = "konsep";
  try {
    const p = prepare(sb, loadTranscript(slug, sb));
    durasi = +p.duration.toFixed(1);
    mode = p.mode;
  } catch {
    /* naskah belum lengkap */
  }
  return { slug, id: compId(slug), title: sb.title, status: sb.post?.status ?? "konsep", pilar: sb.post?.pillar ?? "", jadwal: sb.post?.schedule ?? null, durasi, mode, potong: sb.potong?.status ?? null, render: outFiles(slug)[0]?.url ?? null, template: sb.template };
};

// ------------------------------------------------------------------ render (satu antrean)
const jobs = {};
const startRender = (slug) => {
  if (Object.values(jobs).some((j) => j.state === "jalan")) throw Object.assign(new Error("Masih ada render yang berjalan. Tunggu selesai dulu."), { status: 409 });
  const job = (jobs[slug] = { state: "jalan", progress: 0, log: "", mulai: Date.now() });
  const p = spawn("node", ["--no-warnings", path.join(root, "tools", "render.mjs"), slug], { cwd: root, env: process.env });
  const onData = (d) => {
    const s = d.toString();
    job.log = (job.log + s).slice(-4000);
    const all = [...s.matchAll(/(Rendered|Encoded|Rendering|Encoding)[^\d]*(\d+)\/(\d+)/gi)];
    if (all.length) {
      const m = all[all.length - 1];
      const frac = Number(m[2]) / Number(m[3]);
      job.progress = Math.round((/encod/i.test(m[1]) ? 0.7 + 0.3 * frac : 0.7 * frac) * 100);
    }
  };
  p.stdout.on("data", onData);
  p.stderr.on("data", onData);
  p.on("close", (code) => {
    job.state = code === 0 ? "selesai" : "gagal";
    job.progress = code === 0 ? 100 : job.progress;
    if (code === 0) {
      const sb = readSb(slug);
      if (sb.post && STATUS.indexOf(sb.post.status) < STATUS.indexOf("siap-posting") && summary(slug).mode === "final") {
        sb.post.status = "siap-posting";
        writeSb(slug, sb);
      }
    }
  });
};

// ------------------------------------------------------------------ HTTP
const send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
};
const readBody = (req, limit = 2e6) =>
  new Promise((resolve, reject) => {
    let b = "";
    req.on("data", (d) => {
      b += d;
      if (b.length > limit) reject(Object.assign(new Error("Data terlalu besar"), { status: 413 }));
    });
    req.on("end", () => {
      try {
        resolve(b ? JSON.parse(b) : {});
      } catch {
        reject(Object.assign(new Error("JSON tidak valid"), { status: 400 }));
      }
    });
  });

/** Kirim file dengan dukungan Range (supaya video bisa diputar & digeser di browser). */
const sendFile = (req, res, file) => {
  if (!exists(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: "File tidak ada" });
  const size = fs.statSync(file).size;
  const type = MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
  fs.createReadStream(file).pipe(res);
};
const inside = (base, rel) => {
  const f = path.resolve(base, "." + path.sep + decodeURIComponent(rel));
  return f.startsWith(base + path.sep) ? f : null;
};

const handlers = async (req, res, url) => {
  const parts = url.pathname.split("/").filter(Boolean);
  const m = req.method;

  if (parts[0] !== "api") {
    if (parts[0] === "media") return sendFile(req, res, inside(path.join(root, "public"), url.pathname.slice(1)) ?? "");
    if (parts[0] === "out") return sendFile(req, res, inside(path.join(root, "out"), parts.slice(1).join("/")) ?? "");
    if (parts[0] === "plan") return sendFile(req, res, inside(path.join(root, "plan"), parts.slice(1).join("/")) ?? "");
    const f = inside(APP_DIR, parts.join("/") || "index.html");
    return sendFile(req, res, f && exists(f) ? f : path.join(APP_DIR, "index.html"));
  }

  if (parts[1] === "info") return send(res, 200, { studioPort: Number(process.env.STUDIO_PORT ?? 3123), status: STATUS });

  if (parts[1] === "konten" && parts.length === 2) {
    if (m === "GET") return send(res, 200, listSlugs().filter((s) => !s.startsWith("_")).map(summary));
    if (m === "POST") return send(res, 201, { slug: createContent(await readBody(req)) });
  }

  const slug = parts[2];
  if (parts[1] === "konten" && slug) {
    if (!SLUG.test(slug) || !exists(sbFile(slug))) return send(res, 404, { error: "Konten tidak ditemukan" });
    const action = parts[3];

    if (!action && m === "GET") {
      const sb = readSb(slug);
      let brief = null, briefError = null;
      try {
        brief = buildBrief(sb);
      } catch (e) {
        briefError = e.message;
      }
      const job = jobs[slug] ? { state: jobs[slug].state, progress: jobs[slug].progress, log: jobs[slug].log.slice(-600) } : null;
      return send(res, 200, { sb, brief, briefError, summary: summary(slug), out: outFiles(slug), job });
    }

    if (!action && m === "PUT") {
      // Simpan sebagian kolom (naskah, rekaman, post, potong, …). Kolom lain tidak disentuh.
      const patch = await readBody(req);
      const sb = readSb(slug);
      for (const k of ["title", "ide", "tempo", "naskah", "rekaman", "post", "potong", "scenes", "style", "adeganOtomatis"]) if (k in patch) sb[k] = patch[k];
      // Naskah berubah → adegan ikut disusun ulang (kecuali dimatikan setelah dirapikan di Studio).
      if (("naskah" in patch || "tempo" in patch) && !("scenes" in patch) && sb.template === "storyboard" && sb.adeganOtomatis !== false && sb.naskah?.length) {
        try {
          sb.scenes = autoScenes(sb);
        } catch {}
      }
      writeSb(slug, sb);
      regenDocs(slug);
      return send(res, 200, { ok: true, summary: summary(slug) });
    }

    if (action === "adegan-otomatis" && m === "POST") {
      const sb = readSb(slug);
      if (sb.template !== "storyboard") return send(res, 400, { error: "Adegan otomatis hanya untuk template storyboard. Template ini diatur di Studio." });
      sb.scenes = autoScenes(sb);
      writeSb(slug, sb);
      regenDocs(slug);
      return send(res, 200, { scenes: sb.scenes });
    }

    if (action === "upload" && m === "POST") {
      const name = path.basename(url.searchParams.get("nama") ?? "").replace(/[^\w.-]/g, "_");
      if (!VIDEO.test(name)) return send(res, 400, { error: "File harus video (.mp4, .mov, .m4v, .webm, .mkv)" });
      const dir = path.join(root, "public", "media", slug);
      fs.mkdirSync(dir, { recursive: true });
      const sb0 = readSb(slug);
      if (sb0.video && name === path.basename(sb0.video)) return send(res, 400, { error: `Nama "${name}" dipakai untuk video final. Ganti nama file.` });
      const tmp = path.join(dir, `.${name}.unggah`);
      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(tmp);
        req.pipe(ws);
        ws.on("finish", resolve);
        ws.on("error", reject);
        req.on("aborted", () => reject(new Error("Unggah dibatalkan")));
      });
      fs.renameSync(tmp, path.join(dir, name));
      // Rekaman baru → analisis ulang otomatis (dijalankan oleh tools/dev.mjs).
      const sb = readSb(slug);
      sb.potong = { aktif: true, jedaMaks: 0.4, buangEee: true, takeTerakhir: true, zoomPotongan: true, ...sb.potong, sumber: `media/${slug}/${name}`, status: "menunggu", pesan: "", analisisUlang: false, segmen: [] };
      if (sb.post && STATUS.indexOf(sb.post.status) < STATUS.indexOf("produksi")) sb.post.status = "produksi";
      writeSb(slug, sb);
      return send(res, 200, { ok: true, sumber: sb.potong.sumber });
    }

    if (action === "render" && m === "POST") {
      startRender(slug);
      return send(res, 202, { ok: true });
    }
  }

  if (parts[1] === "kalender" && m === "POST") {
    const out = await new Promise((resolve) => execFile("node", ["--no-warnings", path.join(root, "tools", "calendar.mjs")], { cwd: root }, (err, so, se) => resolve({ err, so, se })));
    if (out.err) return send(res, 500, { error: (out.se || out.err.message).slice(-500) });
    const files = fs
      .readdirSync(path.join(root, "plan"))
      .filter((f) => /^kalender-.*\.(md|csv|ics)$/.test(f))
      .map((f) => ({ f, t: fs.statSync(path.join(root, "plan", f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)
      .slice(0, 3)
      .map((x) => ({ file: x.f, url: `/plan/${x.f}` }));
    return send(res, 200, { files, log: out.so.trim() });
  }

  send(res, 404, { error: "Tidak ditemukan" });
};

export const startApp = (port = Number(process.env.APP_PORT ?? 3124), log = console.log) => {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    try {
      await handlers(req, res, url);
    } catch (e) {
      if (!res.headersSent) send(res, e.status ?? 500, { error: e.message });
      else res.end();
    }
  });
  server.listen(port, "0.0.0.0", () => log(`Aplikasi produksi: http://localhost:${port}`));
  return server;
};

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) startApp();
