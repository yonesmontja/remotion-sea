// Riset kompetitor niche: membandingkan akun Anda dengan akun kompetitor dari data per posting.
// Pakai: npm run research                         -> pakai research/data/posts.csv
//        npm run research -- --data research/data/posts.contoh.csv --saya @contoh_saya --out research/contoh-laporan.md
// Hasil: research/laporan-<tanggal>.md (Realita → Gap → Probstat → WWW → Rekomendasi → ide konten)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const argv = process.argv.slice(2);
const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
const cfg = JSON.parse(fs.readFileSync(path.join(root, "research/kompetitor.json"), "utf8"));
const dataPath = path.resolve(root, arg("--data") ?? "research/data/posts.csv");
if (!fs.existsSync(dataPath)) {
  console.error(`Data belum ada: ${path.relative(root, dataPath)}\nSalin research/data/posts.contoh.csv menjadi posts.csv lalu isi dengan data asli.`);
  process.exit(1);
}

// ---------------------------------------------------------------- CSV
const parseCsv = (txt) => {
  const rows = [];
  let row = [], cur = "", q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) {
      if (ch === '"' && txt[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && txt[i + 1] === "\n") i++;
      row.push(cur); cur = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...rest] = rows;
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h.trim().replace(/^﻿/, ""), (r[i] ?? "").trim()])));
};
const num = (v) => (v === "" || v == null ? NaN : Number(String(v).replace(/[^\d.]/g, "")));
const posts = parseCsv(fs.readFileSync(dataPath, "utf8")).map((p) => {
  const views = num(p.views), likes = num(p.likes) || 0, comments = num(p.comments) || 0, shares = num(p.shares) || 0, saves = num(p.saves) || 0;
  const inter = likes + comments + shares + saves;
  return {
    ...p,
    handle: p.handle.toLowerCase(),
    views, likes, comments, shares, saves,
    followers: num(p.followers),
    durasi: num(p.durasi_dtk),
    er: views > 0 ? inter / views : NaN, // engagement per tayangan
    erF: num(p.followers) > 0 ? inter / num(p.followers) : NaN, // engagement per pengikut
    ssr: views > 0 ? (shares + saves) / views : NaN, // share+save per tayangan: sinyal "berharga"
  };
});

// ---------------------------------------------------------------- statistik
const valid = (a) => a.filter((x) => Number.isFinite(x));
const median = (a) => { const v = valid(a).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : NaN; };
const mean = (a) => { const v = valid(a); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN; };
const pct = (x, d = 1) => (Number.isFinite(x) ? (x * 100).toFixed(d).replace(".", ",") + "%" : "-");
const n0 = (x) => (Number.isFinite(x) ? Math.round(x).toLocaleString("id-ID") : "-");
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const mine = new Set((arg("--saya") ? arg("--saya").split(",") : cfg.akunSaya.map((a) => a.handle)).map((h) => h.toLowerCase()));
const isMine = (p) => mine.has(p.handle);
const handles = [...new Set(posts.map((p) => p.handle))];

const profile = (h) => {
  const ps = posts.filter((p) => p.handle === h);
  const dates = ps.map((p) => new Date(p.tanggal)).filter((d) => !isNaN(d));
  const spanDays = dates.length > 1 ? (Math.max(...dates) - Math.min(...dates)) / 864e5 + 1 : 7;
  const fmt = {};
  for (const p of ps) fmt[p.format || "?"] = (fmt[p.format || "?"] ?? 0) + 1;
  const byDay = {};
  for (const p of ps) { const d = new Date(p.tanggal); if (!isNaN(d)) (byDay[HARI[d.getDay()]] ??= []).push(p.er); }
  const bestDay = Object.entries(byDay).sort((a, b) => mean(b[1]) - mean(a[1]))[0]?.[0] ?? "-";
  return {
    h, ps, mine: ps.some(isMine), platform: ps[0]?.platform,
    perMinggu: (ps.length / spanDays) * 7,
    views: median(ps.map((p) => p.views)),
    er: median(ps.map((p) => p.er)),
    erF: median(ps.map((p) => p.erF)),
    ssr: median(ps.map((p) => p.ssr)),
    durasi: median(ps.map((p) => p.durasi)),
    followers: Math.max(...valid(ps.map((p) => p.followers)), 0),
    fmt, bestDay,
  };
};
const profs = handles.map(profile);
const me = profs.filter((p) => p.mine);
const comp = profs.filter((p) => !p.mine);
const meP = posts.filter(isMine), compP = posts.filter((p) => !isMine(p));

// Pola hook (heuristik bahasa Indonesia)
const PATTERNS = [
  ["Pertanyaan", (s) => /\?|^(kenapa|mengapa|apa|gimana|bagaimana)\b/i.test(s)],
  ["Angka / daftar", (s) => /\d/.test(s)],
  ["Larangan / kesalahan", (s) => /\b(jangan|stop|salah|kesalahan|berhenti)\b/i.test(s)],
  ["Kondisional (kalau…)", (s) => /^(kalau|jika|kalo)\b/i.test(s)],
  ["Cara / tutorial", (s) => /\b(cara|tips|tutorial)\b/i.test(s)],
  ["POV / cerita pribadi", (s) => /\b(pov|aku|saya)\b/i.test(s)],
  ["Pembukaan lambat", (s) => /^(hari ini|halo|hai|oke|jadi)\b/i.test(s)],
];
const patternRows = PATTERNS.map(([name, fn]) => {
  const c = compP.filter((p) => fn(p.hook ?? "")), m = meP.filter((p) => fn(p.hook ?? ""));
  return { name, nc: c.length, erc: median(c.map((p) => p.er)), nm: m.length, erm: median(m.map((p) => p.er)) };
}).filter((r) => r.nc + r.nm > 0).sort((a, b) => (b.erc || 0) - (a.erc || 0));

// Topik
const topics = [...new Set(posts.map((p) => (p.topik || "lain").toLowerCase()))];
const topicRows = topics.map((t) => {
  const c = compP.filter((p) => (p.topik || "lain").toLowerCase() === t), m = meP.filter((p) => (p.topik || "lain").toLowerCase() === t);
  return { t, nc: c.length, vc: median(c.map((p) => p.views)), erc: median(c.map((p) => p.er)), nm: m.length, erm: median(m.map((p) => p.er)) };
}).sort((a, b) => (b.erc || 0) * Math.log(1 + (b.vc || 0)) - (a.erc || 0) * Math.log(1 + (a.vc || 0)));
const gapTopics = topicRows.filter((r) => r.nc > 0 && r.nm === 0).slice(0, 5);

const avg = (arr, k) => mean(arr.map((p) => p[k]));
const M = { perMinggu: avg(me, "perMinggu"), er: median(meP.map((p) => p.er)), ssr: median(meP.map((p) => p.ssr)), durasi: median(meP.map((p) => p.durasi)), views: median(meP.map((p) => p.views)) };
const C = { perMinggu: avg(comp, "perMinggu"), er: median(compP.map((p) => p.er)), ssr: median(compP.map((p) => p.ssr)), durasi: median(compP.map((p) => p.durasi)), views: median(compP.map((p) => p.views)) };
const topComp = [...compP].sort((a, b) => b.views * b.er - a.views * a.er).slice(0, 5);
const topMine = [...meP].sort((a, b) => b.er - a.er)[0];

// ---------------------------------------------------------------- laporan
const today = new Date().toISOString().slice(0, 10);
const outPath = path.resolve(root, arg("--out") ?? `research/laporan-${today}.md`);
let md = `# Riset kompetitor: ${cfg.niche}\n\n`;
if (/contoh/.test(path.basename(dataPath))) md += `> ⚠️ **CONTOH dengan data fiktif**, hanya untuk menunjukkan format laporan. Jangan dipakai untuk keputusan.\n\n`;
md += `Data: \`${path.relative(root, dataPath)}\` · ${posts.length} posting · ${me.length} akun Anda · ${comp.length} kompetitor · dibuat ${today}\n\n`;
md += `> **Definisi.** ER = (suka + komentar + bagikan + simpan) ÷ tayangan. SSR = (bagikan + simpan) ÷ tayangan: sinyal paling kuat bahwa konten dianggap berharga. Semua angka median per posting.\n\n`;

md += `## 1. Realita: profil akun\n\n| Akun | Platform | Pengikut | Posting/minggu | Median tayangan | ER | SSR | Durasi | Format | Hari terbaik |\n|---|---|---|---|---|---|---|---|---|---|\n`;
for (const p of [...me, ...comp]) {
  md += `| ${p.mine ? "**" + p.h + " (Anda)**" : p.h} | ${p.platform} | ${n0(p.followers)} | ${p.perMinggu.toFixed(1).replace(".", ",")} | ${n0(p.views)} | ${pct(p.er)} | ${pct(p.ssr, 2)} | ${Number.isFinite(p.durasi) ? Math.round(p.durasi) + " dtk" : "-"} | ${Object.entries(p.fmt).map(([k, v]) => `${k} ${v}`).join(", ")} | ${p.bestDay} |\n`;
}

md += `\n## 2. Gap analysis: Anda vs median kompetitor\n\n| Indikator | Anda | Kompetitor | Gap |\n|---|---|---|---|\n`;
const gapRow = (label, a, b, f, higherBetter = true) => {
  const ok = Number.isFinite(a) && Number.isFinite(b);
  const ratio = ok && b ? a / b : NaN;
  const flag = !ok ? "-" : (higherBetter ? ratio >= 1 : ratio <= 1) ? "✅ unggul" : `⚠️ ${Math.round(Math.abs(1 - ratio) * 100)}% ${higherBetter ? "di bawah" : "lebih panjang"}`;
  md += `| ${label} | ${f(a)} | ${f(b)} | ${flag} |\n`;
};
gapRow("Frekuensi posting / minggu", M.perMinggu, C.perMinggu, (x) => (Number.isFinite(x) ? x.toFixed(1).replace(".", ",") : "-"));
gapRow("Median tayangan", M.views, C.views, n0);
gapRow("Engagement rate (ER)", M.er, C.er, (x) => pct(x));
gapRow("Share + save rate (SSR)", M.ssr, C.ssr, (x) => pct(x, 2));
gapRow("Durasi video (dtk)", M.durasi, C.durasi, (x) => (Number.isFinite(x) ? Math.round(x) + "" : "-"), false);

md += `\n### Pola hook\n\n| Pola | Posting kompetitor | ER kompetitor | Posting Anda | ER Anda |\n|---|---|---|---|---|\n`;
for (const r of patternRows) md += `| ${r.name} | ${r.nc} | ${pct(r.erc)} | ${r.nm} | ${pct(r.erm)} |\n`;
md += `\n### Topik (diurutkan dari daya tarik kompetitor)\n\n| Topik | Posting kompetitor | Median tayangan | ER kompetitor | Posting Anda | ER Anda |\n|---|---|---|---|---|---|\n`;
for (const r of topicRows) md += `| ${r.t} | ${r.nc} | ${n0(r.vc)} | ${pct(r.erc)} | ${r.nm} | ${pct(r.erm)} |\n`;
md += `\n### 5 posting kompetitor terkuat (tayangan × ER)\n\n| Akun | Tanggal | Format | Hook | Topik | Tayangan | ER |\n|---|---|---|---|---|---|---|\n`;
for (const p of topComp) md += `| ${p.handle} | ${p.tanggal} | ${p.format} | ${p.hook} | ${p.topik} | ${n0(p.views)} | ${pct(p.er)} |\n`;

// ---- probstat, WWW, rekomendasi (diturunkan dari angka di atas)
const issues = [];
if (M.perMinggu < C.perMinggu * 0.8) issues.push(`frekuensi posting ${M.perMinggu.toFixed(1).replace(".", ",")}×/minggu, sedangkan kompetitor ${C.perMinggu.toFixed(1).replace(".", ",")}×`);
if (M.ssr < C.ssr * 0.8) issues.push(`konten belum cukup "layak disimpan/dibagikan" (SSR ${pct(M.ssr, 2)} vs ${pct(C.ssr, 2)})`);
if (M.durasi > C.durasi * 1.2) issues.push(`video lebih panjang (${Math.round(M.durasi)} vs ${Math.round(C.durasi)} dtk)`);
const slow = patternRows.find((r) => r.name === "Pembukaan lambat" && r.nm > 0);
if (slow) issues.push(`${slow.nm} hook Anda dibuka lambat ("hari ini…", "halo…")`);
if (gapTopics.length) issues.push(`topik yang terbukti menarik di niche belum Anda sentuh: ${gapTopics.map((g) => g.t).join(", ")}`);

md += `\n## 3. Problem statement\n\n`;
md += issues.length ? `Dalam data ini, akun Anda tertinggal karena ${issues.join("; ")}.\n` : `Tidak ada gap besar terdeteksi. Fokus pada konsistensi dan uji hook baru.\n`;

const target = (x, y, k = 0.8) => (Number.isFinite(x) && Number.isFinite(y) ? Math.max(x, y * k) : NaN);
md += `\n## 4. WWW (What We Want): target 30 hari\n\n`;
md += `- Posting **${Math.ceil(target(M.perMinggu, C.perMinggu)) || 3}×/minggu** secara konsisten (pakai \`npm run calendar\`).\n`;
md += `- SSR naik ke **${pct(target(M.ssr, C.ssr), 2)}**: setiap video punya satu hal yang layak disimpan (daftar, template, angka).\n`;
md += `- ER naik ke **${pct(target(M.er, C.er))}**.\n`;
if (Number.isFinite(C.durasi)) md += `- Durasi reel di kisaran **${Math.round(C.durasi * 0.8)}–${Math.round(C.durasi * 1.1)} dtk**.\n`;

md += `\n## 5. Rekomendasi\n\n`;
const bestPat = patternRows.filter((r) => r.nc > 0)[0];
md += `1. **Hook:** pakai pola "${bestPat?.name ?? "Pertanyaan"}" (ER kompetitor ${pct(bestPat?.erc)}). Buka langsung dengan masalah dalam ≤ 3 dtk, tanpa salam.\n`;
md += `2. **Struktur:** Hook → Pertanyaan → Rehook → Payoff di akhir (template \`retensi\`/\`storyboard\`).\n`;
if (topMine) md += `3. **Gandakan yang sudah berhasil:** posting terbaik Anda "${topMine.hook}" (ER ${pct(topMine.er)}). Buat 2–3 lanjutan dari sudut berbeda.\n`;
md += `4. **TDU (Test dan Ukur):** uji 2 hook berbeda untuk topik yang sama dalam 2 minggu, lalu bandingkan ER & SSR di laporan berikutnya.\n`;

md += `\n## 6. Ide konten dari gap\n\n| Ide | Dasar | Pola hook | Layout |\n|---|---|---|---|\n`;
const ideas = (gapTopics.length ? gapTopics : topicRows.slice(0, 3)).map((g) => {
  const ex = compP.filter((p) => (p.topik || "").toLowerCase() === g.t).sort((a, b) => b.er - a.er)[0];
  return `| Versi Anda untuk topik "${g.t}" | ${ex ? `${ex.handle}: "${ex.hook}" (${n0(ex.views)} tayangan)` : "-"} | ${bestPat?.name ?? "-"} | bullets / split |`;
});
md += ideas.join("\n") + "\n";
md += `\nBuat konten: \`npm run new -- <slug> "Judul"\`, isi storyboard, lalu jadwalkan dengan \`npm run calendar\`.\n`;

fs.writeFileSync(outPath, md);
console.log(`riset: ${path.relative(root, outPath)} (${posts.length} posting, ${handles.length} akun)`);
