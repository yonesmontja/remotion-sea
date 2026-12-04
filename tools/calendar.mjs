// Membuat kalender posting manual dari plan/kalender.json + semua content/*/storyboard.json.
// Pakai: npm run calendar [-- --mulai 2027-01-04 --minggu 8]
// Hasil: plan/kalender-<mulai>.md (checklist), .csv (spreadsheet), .ics (impor ke Google Calendar sebagai pengingat)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const cfg = JSON.parse(fs.readFileSync(path.join(root, "plan/kalender.json"), "utf8"));
const argv = process.argv.slice(2);
const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
const mulai = arg("--mulai") ?? cfg.mulai;
const minggu = Number(arg("--minggu") ?? cfg.minggu);

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const PRIORITAS = { "siap-posting": 0, "siap-render": 1, produksi: 2, "siap-rekam": 3, konsep: 4, ide: 5 };

// --- konten yang tersedia
const contents = fs
  .readdirSync(path.join(root, "content"))
  .filter((s) => !s.startsWith("_") && fs.existsSync(path.join(root, "content", s, "storyboard.json")))
  .map((s) => JSON.parse(fs.readFileSync(path.join(root, "content", s, "storyboard.json"), "utf8")))
  .filter((c) => c.post && c.post.status !== "terposting")
  .sort((a, b) => (PRIORITAS[a.post.status] ?? 9) - (PRIORITAS[b.post.status] ?? 9));

// --- daftar slot dalam periode
const [y, m, d] = mulai.split("-").map(Number);
const start = new Date(Date.UTC(y, m - 1, d));
const slots = [];
for (let i = 0; i < minggu * 7; i++) {
  const day = new Date(start.getTime() + i * 864e5);
  const nama = HARI[day.getUTCDay()];
  for (const s of cfg.slot.filter((x) => x.hari === nama)) {
    slots.push({ tanggal: day.toISOString().slice(0, 10), hari: nama, ...s });
  }
}
slots.sort((a, b) => (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam));

// --- isi slot: jadwal tetap dulu, lalu cocokkan pilar, lalu konten apa pun
const used = new Set();
for (const c of contents.filter((c) => c.post.schedule?.date)) {
  const s = slots.find((x) => x.tanggal === c.post.schedule.date && !x.konten) ;
  if (s) {
    s.konten = c;
    if (c.post.schedule.time) s.jam = c.post.schedule.time;
    used.add(c.slug);
  }
}
for (const s of slots) {
  if (s.konten) continue;
  const c = contents.find((c) => !used.has(c.slug) && !c.post.schedule && c.post.pillar === s.pilar) ?? contents.find((c) => !used.has(c.slug) && !c.post.schedule);
  if (c) {
    s.konten = c;
    used.add(c.slug);
  }
}

// --- keluaran
const base = path.join(root, "plan", `kalender-${mulai}`);
const kosong = slots.filter((s) => !s.konten).length;
let md = `# Kalender posting ${mulai} (${minggu} minggu)\n\nZona waktu: ${cfg.zonaLabel} (${cfg.offset}). ${slots.length} slot · ${slots.length - kosong} terisi · ${kosong} kosong.\n\n`;
md += `Posting dilakukan manual. Centang kotak setelah tayang, lalu ubah \`post.status\` konten menjadi \`terposting\`.\n\n`;
md += `| ✓ | Tanggal | Jam | Platform | Pilar | Konten | Status | Hook |\n|---|---|---|---|---|---|---|---|\n`;
for (const s of slots) {
  const c = s.konten;
  md += `| [ ] | ${s.hari}, ${s.tanggal} | ${s.jam} | ${s.platform.join(", ")} | ${s.pilar} | ${c ? `\`${c.slug}\`: ${c.title}` : `**KOSONG**: buat konten pilar "${s.pilar}"`} | ${c?.post.status ?? "-"} | ${c?.post.hook ?? ""} |\n`;
}
const perPilar = {};
for (const s of slots) perPilar[s.pilar] = (perPilar[s.pilar] ?? 0) + 1;
md += `\n## Porsi pilar (rencana vs slot)\n\n| Pilar | Target | Slot | Contoh topik |\n|---|---|---|---|\n`;
for (const p of cfg.pilar) md += `| ${p.nama} | ${p.porsi}% | ${Math.round(((perPilar[p.nama] ?? 0) / slots.length) * 100)}% | ${p.contoh ?? ""} |\n`;
md += `\n## Detail posting\n`;
for (const s of slots.filter((s) => s.konten)) {
  const p = s.konten.post;
  md += `\n### ${s.hari}, ${s.tanggal} ${s.jam}: ${s.konten.title}\n\n- File: \`out/${s.konten.slug}.mp4\` · Cover: ${p.cover ?? "-"}\n- Platform: ${s.platform.join(", ")}\n\n\`\`\`\n${p.caption ?? ""}\n\n${(p.hashtags ?? []).join(" ")}\n\`\`\`\n`;
}
fs.writeFileSync(base + ".md", md);

const csvq = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const csv = [["tanggal", "hari", "jam", "platform", "pilar", "slug", "judul", "status", "hook", "caption", "hashtag", "selesai"].join(",")];
for (const s of slots) {
  const c = s.konten;
  csv.push([s.tanggal, s.hari, s.jam, s.platform.join(" "), s.pilar, c?.slug, c?.title, c?.post.status, c?.post.hook, c?.post.caption, (c?.post.hashtags ?? []).join(" "), ""].map(csvq).join(","));
}
fs.writeFileSync(base + ".csv", "\uFEFF" + csv.join("\n") + "\n");

const esc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const toUtc = (date, jam) => {
  const [hh, mm] = jam.split(":").map(Number);
  const sign = cfg.offset.startsWith("-") ? -1 : 1;
  const [oh, om] = cfg.offset.slice(1).split(":").map(Number);
  const t = Date.UTC(...date.split("-").map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))), hh, mm) - sign * (oh * 60 + om) * 6e4;
  return new Date(t).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
};
const fold = (line) => line.match(/.{1,73}/g).join("\r\n ");
const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
let ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//remotion-sea//kalender//ID\r\nCALSCALE:GREGORIAN\r\n";
for (const s of slots) {
  const c = s.konten;
  const summary = c ? `Posting: ${c.title} (${s.platform.join(", ")})` : `Slot kosong: ${s.pilar}`;
  const desc = c ? `${c.post.caption ?? ""}\n\n${(c.post.hashtags ?? []).join(" ")}\n\nFile: out/${c.slug}.mp4\nCover: ${c.post.cover ?? "-"}` : `Belum ada konten. Buat: npm run new -- <slug>`;
  ics += "BEGIN:VEVENT\r\n";
  ics += `UID:${s.tanggal}-${s.jam.replace(":", "")}-${(c?.slug ?? "kosong")}@remotion-sea\r\nDTSTAMP:${stamp}\r\n`;
  ics += `DTSTART:${toUtc(s.tanggal, s.jam)}\r\nDURATION:PT15M\r\n`;
  ics += fold(`SUMMARY:${esc(summary)}`) + "\r\n" + fold(`DESCRIPTION:${esc(desc)}`) + "\r\n";
  ics += `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${esc(summary)}\r\nTRIGGER:-PT${cfg.pengingatMenit ?? 30}M\r\nEND:VALARM\r\n`;
  ics += "END:VEVENT\r\n";
}
ics += "END:VCALENDAR\r\n";
fs.writeFileSync(base + ".ics", ics);
console.log(`kalender: ${path.relative(root, base)}.{md,csv,ics} · ${slots.length} slot, ${kosong} kosong`);
