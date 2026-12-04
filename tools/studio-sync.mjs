// Sinkronisasi dua arah antara Remotion Studio dan content/<slug>/storyboard.json.
//
//   storyboard.json  ──(generate)──▶  src/studio/compositions.generated.tsx  (defaultProps literal → bisa di-Save di Studio)
//   storyboard.json  ◀──(pull)──────  Studio: panel Props → Save
//
// Sumber kebenaran tetap storyboard.json (dibaca brief, storyboard, kalender, render).
// File yang lebih baru menang. "Duplicate" komposisi di Studio = konten baru.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { TIME_KEYS, effectiveTranscript, prepare } from "../src/engine/concept.ts";

const require = createRequire(import.meta.url);
export const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const contentDir = path.join(root, "content");
export const STUDIO_FILE = path.join(root, "src", "studio", "compositions.generated.tsx");
const GEN_FILE = path.join(root, "src", "content.generated.ts");
// ID komposisi yang terakhir ditulis ke file Studio: untuk membedakan "baru dibuat di Studio" dari "foldernya sudah dihapus".
const STATE_FILE = path.join(root, ".studio-sync.json");
const readState = () => (fs.existsSync(STATE_FILE) ? readJson(STATE_FILE).ids ?? [] : null);

/** Kolom storyboard yang bisa diedit di Studio (urutan = urutan di form). */
const STUDIO_KEYS = ["slug", "title", "template", "tempo", "naskah", "video", "duration", "style", "scenes", "potong", "retensi", "rekaman", "post"];

export const compId = (slug) => slug.replace(/^_+/, "").replace(/[^a-zA-Z0-9-]/g, "-");
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const mtime = (f) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0);
const sbPath = (slug) => path.join(contentDir, slug, "storyboard.json");
const writeIfChanged = (f, text) => {
  if (fs.existsSync(f) && fs.readFileSync(f, "utf8") === text) return false;
  fs.writeFileSync(f, text);
  return true;
};

export const listSlugs = () =>
  fs
    .readdirSync(contentDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(sbPath(d.name)))
    .map((d) => d.name)
    .sort();

/** Transkrip efektif (memperhitungkan potong otomatis) untuk tools Node. */
export const loadTranscript = (slug, sb = readJson(sbPath(slug))) => {
  const f = (n) => path.join(contentDir, slug, n);
  const tr = fs.existsSync(f("transcript.json")) ? readJson(f("transcript.json")) : null;
  const raw = fs.existsSync(f("transcript-mentah.json")) ? readJson(f("transcript-mentah.json")) : null;
  return effectiveTranscript(sb, tr, raw);
};

/** Bentuk yang tampil di Studio: hanya kolom STUDIO_KEYS, semua waktu sebagai teks. */
export const toStudio = (sb) => {
  const walk = (v, key) => {
    if (key === "playhead" && Array.isArray(v)) return v.map(([t, pos]) => [typeof t === "number" ? String(t) : t, pos]);
    if (typeof v === "number" && TIME_KEYS.has(key)) return String(v);
    if (Array.isArray(v)) return v.map((x) => walk(x, key));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  const out = {};
  for (const k of STUDIO_KEYS) if (sb[k] !== undefined) out[k] = walk(sb[k], k);
  if (out.video === undefined) out.video = null;
  return out;
};

const canon = (v) =>
  Array.isArray(v)
    ? v.map(canon)
    : v && typeof v === "object"
      ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, canon(v[k])]))
      : v;
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/** Nilai literal dari node AST (objek, array, teks, angka, boolean, null; abaikan `as const` / `satisfies`). */
const literal = (n) => {
  switch (n?.type) {
    case "ObjectExpression":
      return Object.fromEntries(
        n.properties.map((p) => {
          if (p.type !== "ObjectProperty" || p.computed) throw new Error("properti tidak didukung");
          return [p.key.type === "Identifier" ? p.key.name : String(p.key.value), literal(p.value)];
        }),
      );
    case "ArrayExpression":
      return n.elements.map(literal);
    case "StringLiteral":
    case "NumericLiteral":
    case "BooleanLiteral":
      return n.value;
    case "NullLiteral":
      return null;
    case "TemplateLiteral":
      if (n.expressions.length) throw new Error("template dengan ${} tidak didukung");
      return n.quasis.map((q) => q.value.cooked).join("");
    case "UnaryExpression":
      if (n.operator === "-") return -literal(n.argument);
      if (n.operator === "+") return +literal(n.argument);
      break;
    case "Identifier":
      if (n.name === "undefined") return undefined;
      break;
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "TSTypeAssertion":
    case "TSNonNullExpression":
    case "ParenthesizedExpression":
      return literal(n.expression);
  }
  throw new Error(`nilai tidak didukung: ${n?.type}`);
};

/**
 * Baca semua <Composition id=… defaultProps={…}> dari file Studio (setelah di-Save oleh Studio).
 * Mengembalikan null kalau file tidak bisa dibaca utuh (file itu lalu TIDAK ditimpa).
 */
export const readStudioFile = () => {
  if (!fs.existsSync(STUDIO_FILE)) return [];
  const src = fs.readFileSync(STUDIO_FILE, "utf8");
  const { parse } = require("@babel/parser");
  const found = [];
  try {
    const ast = parse(src, { sourceType: "module", plugins: ["jsx", "typescript"] });
    const visit = (n) => {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) return n.forEach(visit);
      if (n.type === "JSXOpeningElement" && (n.name?.name === "Composition" || n.name?.name === "Still")) {
        const attr = (name) => n.attributes.find((a) => a.type === "JSXAttribute" && a.name?.name === name)?.value;
        const idA = attr("id");
        const id = idA?.type === "StringLiteral" ? idA.value : literal(idA?.expression);
        const dp = attr("defaultProps")?.expression;
        if (typeof id === "string" && dp) found.push({ id, props: literal(dp) });
      }
      for (const k of Object.keys(n)) if (k !== "loc" && typeof n[k] === "object") visit(n[k]);
    };
    visit(ast.program);
  } catch (e) {
    console.warn(`studio-sync: ${path.relative(root, STUDIO_FILE)} tidak bisa dibaca (${e.message}); tidak disentuh.`);
    return null;
  }
  return found;
};

/** Ambil hasil Save dari Studio → storyboard.json. Mengembalikan daftar slug yang berubah. */
export const pull = ({ log = console.log } = {}) => {
  const comps = readStudioFile();
  if (!comps) return [];
  const studioTime = mtime(STUDIO_FILE);
  const slugs = listSlugs();
  const bySlug = new Map(slugs.map((s) => [compId(s), s]));
  const known = readState();
  const changed = [];

  // Komposisi yang hilang dari file Studio (Delete / Rename di Studio).
  const ids = new Set(comps.map((c) => c.id));
  const studioNewer = studioTime > Math.max(0, ...slugs.map((s) => mtime(sbPath(s))));
  const gone = known && studioNewer ? slugs.filter((s) => !ids.has(compId(s)) && known.includes(compId(s)) && !s.startsWith("_")) : [];
  const added = known ? comps.filter((c) => !bySlug.has(c.id) && !known.includes(c.id)) : [];
  if (gone.length === 1 && added.length === 1) {
    // Rename di Studio → ganti nama folder (transkrip & file lain ikut).
    const from = gone[0];
    const to = added[0].id.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+/, "");
    if (to && !fs.existsSync(path.join(contentDir, to))) {
      fs.renameSync(path.join(contentDir, from), path.join(contentDir, to));
      const sb = { ...readJson(sbPath(to)), ...added[0].props, slug: to };
      fs.writeFileSync(sbPath(to), JSON.stringify(sb, null, 2) + "\n");
      log(`studio-sync: "${from}" diganti nama di Studio → content/${to}/`);
      return [to];
    }
  }
  for (const s of gone) {
    // Delete di Studio → konten dipindah ke content/_arsip/ (bisa dikembalikan).
    const dest = path.join(contentDir, "_arsip", `${s}-${new Date().toISOString().slice(0, 10)}`);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.renameSync(path.join(contentDir, s), dest);
    log(`studio-sync: "${s}" dihapus di Studio → dipindah ke ${path.relative(root, dest)}`);
  }

  for (const { id, props } of comps) {
    let slug = bySlug.get(id);
    if (!slug) {
      if (!known || known.includes(id)) continue; // folder kontennya sudah dihapus → jangan dibuat ulang
      // Komposisi baru (mis. hasil "Duplicate" di Studio) → konten baru.
      slug = id.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+/, "");
      if (!slug || fs.existsSync(sbPath(slug))) continue;
      fs.mkdirSync(path.join(contentDir, slug), { recursive: true });
      fs.mkdirSync(path.join(root, "public", "media", slug), { recursive: true });
      const sb = { ...props, slug, video: `media/${slug}/edited.mp4`, post: { ...(props.post ?? {}), status: "konsep" } };
      delete sb.post.schedule;
      fs.writeFileSync(sbPath(slug), JSON.stringify(sb, null, 2) + "\n");
      log(`studio-sync: konten baru dari Studio → content/${slug}/storyboard.json`);
      changed.push(slug);
      continue;
    }
    const file = sbPath(slug);
    const json = readJson(file);
    if (studioTime <= mtime(file) || same(toStudio(json), props)) continue;
    // Pertahankan kolom yang tidak ada di Studio (mis. "replace"), ganti sisanya dengan hasil Studio.
    const merged = {};
    for (const [k, v] of Object.entries(json)) if (!STUDIO_KEYS.includes(k)) merged[k] = v;
    Object.assign(merged, props, { slug });
    const ordered = Object.fromEntries([...Object.keys(json), ...Object.keys(merged)].filter((k, i, a) => a.indexOf(k) === i && k in merged).map((k) => [k, merged[k]]));
    fs.writeFileSync(file, JSON.stringify(ordered, null, 2) + "\n");
    log(`studio-sync: Save dari Studio → content/${slug}/storyboard.json`);
    changed.push(slug);
  }
  return changed;
};

const studioFileText = (entries) => {
  let out = `// FILE INI DIBUAT OTOMATIS dari content/<slug>/storyboard.json (tools/studio-sync.mjs).
// Edit lewat Remotion Studio: pilih komposisi → panel Props → ubah → Save.
// Setiap Save otomatis disalin balik ke content/<slug>/storyboard.json.
import React from "react";
import { Composition, Folder } from "remotion";
import { FPS, H, W } from "../engine/lib";
import { StudioReel, studioMetadata } from "./StudioReel";
import { studioSchema } from "./schema";

export const Compositions: React.FC = () => (
  <Folder name="Konten">
`;
  for (const { id, props, frames } of entries) {
    const literal = JSON.stringify(props, null, 2).replace(/\n/g, "\n      ");
    out += `    <Composition
      id=${JSON.stringify(id)}
      component={StudioReel}
      schema={studioSchema}
      calculateMetadata={studioMetadata}
      durationInFrames={${frames}}
      fps={FPS}
      width={W}
      height={H}
      defaultProps={${literal}}
    />
`;
  }
  return out + "  </Folder>\n);\n";
};

/** Tulis ulang file Studio + daftar transkrip dari storyboard.json (hanya kalau isinya berubah). */
export const generate = () => {
  const slugs = listSlugs();
  // Folder rekaman tiap konten harus berisi file supaya muncul di panel Assets Studio (tempat unggah rekaman).
  for (const s of slugs) {
    if (s.startsWith("_")) continue;
    const dir = path.join(root, "public", "media", s);
    fs.mkdirSync(dir, { recursive: true });
    const note = path.join(dir, "TARUH-REKAMAN-DI-SINI.txt");
    if (!fs.existsSync(note)) fs.writeFileSync(note, `Unggah rekaman HP untuk konten "${s}" ke folder ini (Studio → Assets → folder ini → ⋯ → Upload...).\nNama file bebas. Studio akan memotong take ulang, "eee", dan jeda secara otomatis.\n`);
  }
  const entries = slugs.map((s) => {
    const sb = readJson(sbPath(s));
    let frames = 300;
    try {
      frames = Math.max(1, Math.round(prepare(sb, loadTranscript(s, sb)).duration * 30));
    } catch {
      /* durasi sebenarnya tetap dihitung ulang oleh calculateMetadata di Studio */
    }
    return { id: compId(s), props: toStudio(sb), frames };
  });

  // Jangan tulis ulang file Studio kalau datanya sama (hindari reload & menimpa format hasil Save).
  const current = readStudioFile();
  if (current === null) return slugs; // file Studio rusak/tidak terbaca: jangan ditimpa, biar bisa diperbaiki/di-undo
  const unchanged = current.length === entries.length && entries.every((e, i) => current[i].id === e.id && same(current[i].props, e.props));
  if (!unchanged) writeIfChanged(STUDIO_FILE, studioFileText(entries));
  writeIfChanged(STATE_FILE, JSON.stringify({ ids: entries.map((e) => e.id) }) + "\n");

  const ident = (s) => "t_" + s.replace(/[^a-zA-Z0-9]/g, "_");
  const has = (f) => slugs.filter((s) => fs.existsSync(path.join(contentDir, s, f)));
  const withTr = has("transcript.json");
  const withRaw = has("transcript-mentah.json");
  let gen = "// FILE INI DIBUAT OTOMATIS oleh tools/studio-sync.mjs. Jangan diedit manual.\n";
  for (const s of withTr) gen += `import ${ident(s)} from "../content/${s}/transcript.json";\n`;
  for (const s of withRaw) gen += `import ${ident(s)}_mentah from "../content/${s}/transcript-mentah.json";\n`;
  gen += `\n/** Transkrip kata per kata (hasil tools/transcribe.py). Konten tanpa transkrip = mode KONSEP. */\nexport const TRANSCRIPTS: Record<string, unknown> = {\n`;
  for (const s of withTr) gen += `  ${JSON.stringify(s)}: ${ident(s)},\n`;
  gen += "};\n\n/** Transkrip rekaman mentah (untuk potong otomatis). */\nexport const RAW_TRANSCRIPTS: Record<string, unknown> = {\n";
  for (const s of withRaw) gen += `  ${JSON.stringify(s)}: ${ident(s)}_mentah,\n`;
  gen += "};\n";
  writeIfChanged(GEN_FILE, gen);
  return slugs;
};

/** pull lalu generate. */
export const sync = (opts) => {
  const changed = pull(opts);
  const slugs = generate();
  return { slugs, changed };
};
