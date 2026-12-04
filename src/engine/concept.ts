// Mesin konsep: naskah → estimasi waktu kata, dan jangkar kata ("@frasa") → detik.
// File ini tanpa import supaya bisa dipakai oleh Remotion (src/) dan tools Node (tools/*.mjs).

export type Word = { w: string; start: number; end: number };
export type ScriptLine = { beat?: string; teks: string; arahan?: string };
export type TimedLine = ScriptLine & { start: number; end: number };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");

/**
 * Perkiraan waktu tiap kata dari naskah, sebelum ada rekaman.
 * tempo = kata per menit. Jeda ditambahkan setelah koma, titik, dan antar baris naskah.
 */
export const estimateWords = (naskah: ScriptLine[], tempo = 150, startAt = 0.3): Word[] => {
  const base = 60 / tempo;
  const words: Word[] = [];
  let t = startAt;
  for (const line of naskah) {
    const toks = line.teks.split(/\s+/).filter(Boolean);
    for (const w of toks) {
      const len = norm(w).length;
      const d = base * (0.55 + 0.075 * len);
      words.push({ w, start: +t.toFixed(2), end: +(t + d).toFixed(2) });
      t += d + base * 0.08;
      if (/[,;:]$/.test(w)) t += 0.15;
      if (/[.!?…]$/.test(w)) t += 0.35;
    }
    t += 0.4;
  }
  // Kalibrasi: total durasi (termasuk jeda) = jumlah kata ÷ tempo.
  const target = (words.length * 60) / tempo;
  const raw = t - 0.4 - startAt;
  const k = raw > 0 ? target / raw : 1;
  return words.map((w) => ({ ...w, start: +(startAt + (w.start - startAt) * k).toFixed(2), end: +(startAt + (w.end - startAt) * k).toFixed(2) }));
};

/**
 * Cari frasa di daftar kata. Format jangkar:
 *   "@begitu dijawab"       awal frasa (kemunculan pertama)
 *   "@kayak gini#2"         kemunculan ke-2
 *   "@pergi>"               akhir frasa (saat kata terakhir selesai diucapkan)
 *   "@payoff-nya+0.3"       dengan geser detik (+/-)
 * Mengembalikan null kalau frasa tidak ditemukan.
 */
export const resolveAnchor = (anchor: string, words: Word[]): number | null => {
  const m = anchor.match(/^@(.+?)(>)?(?:#(\d+))?\s*([+-]\d*\.?\d+)?$/);
  if (!m) return null;
  const [, phrase, atEnd, nth, offset] = m;
  const toks = phrase.split(/\s+/).map(norm).filter(Boolean);
  const nw = words.map((w) => norm(w.w));
  let seen = 0;
  for (let i = 0; i + toks.length <= nw.length; i++) {
    if (toks.every((tk, j) => nw[i + j] === tk)) {
      seen++;
      if (seen === Number(nth ?? 1)) {
        const t = atEnd ? words[i + toks.length - 1].end : words[i].start;
        return +(t + Number(offset ?? 0)).toFixed(3);
      }
    }
  }
  return null;
};

export const isAnchor = (v: unknown): v is string => typeof v === "string" && v.startsWith("@");

/** Kunci yang berisi waktu: nilainya boleh jangkar "@frasa" atau detik dalam teks ("4.2"). */
export const TIME_KEYS = new Set([
  "start", "end", "at",
  "problem", "solution", "payoff",
  "morphAt", "hookCardOut", "emphasisAt", "curiosityEnd", "cliffAt", "problemZoomOut", "payoffTagAt", "payoffZoomOut",
  "rehookArrowAt", "playhead",
]);
const NUMERIC = /^\s*-?\d+(?:[.,]\d+)?\s*$/;

/**
 * Ganti semua nilai waktu di dalam objek (rekursif) menjadi detik:
 * - "@frasa" di mana pun → detik dari daftar kata
 * - "4.2" / "4,2" pada kunci waktu (TIME_KEYS) → 4.2
 * Jangkar yang tidak ditemukan dicatat di `missing` dan diberi nilai `fallback`.
 */
export const resolveDeep = <T>(obj: T, words: Word[], missing: string[] = [], fallback = 0): T => {
  const walk = (v: unknown, key: string): unknown => {
    if (isAnchor(v)) {
      const r = resolveAnchor(v, words);
      if (r === null) missing.push(v);
      return r ?? fallback;
    }
    if (typeof v === "string" && TIME_KEYS.has(key) && NUMERIC.test(v)) return Number(v.replace(",", "."));
    if (Array.isArray(v)) return v.map((x) => walk(x, key));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return walk(obj, "") as T;
};

/** Waktu tiap baris naskah, dicocokkan ke daftar kata (estimasi atau transkrip asli). */
export const timeLines = (naskah: ScriptLine[], words: Word[]): TimedLine[] => {
  const out: TimedLine[] = [];
  let i = 0;
  for (const line of naskah) {
    const n = line.teks.split(/\s+/).filter(Boolean).length;
    const first = words[Math.min(i, words.length - 1)];
    const last = words[Math.min(i + n - 1, words.length - 1)];
    out.push({ ...line, start: first?.start ?? 0, end: last?.end ?? 0 });
    i += n;
  }
  return out;
};

type SceneLike = { start: number | string; end?: number | string | null };

/**
 * Siapkan storyboard untuk dirender:
 * - kata = transkrip asli kalau ada, kalau belum: estimasi dari naskah (mode konsep)
 * - semua jangkar "@…" diganti detik
 * - `end` adegan yang kosong = awal adegan berikutnya
 */
export const prepare = <S extends { naskah?: ScriptLine[]; tempo?: number; duration?: number; scenes: SceneLike[] }>(
  sb: S,
  transcript: { words: Word[]; duration?: number; estimate?: boolean } | null,
) => {
  const real = !!transcript && !transcript.estimate && transcript.words.length > 0;
  const words = real ? transcript!.words : estimateWords(sb.naskah ?? [], sb.tempo ?? 150);
  const lastEnd = words.length ? words[words.length - 1].end : 0;
  const duration = real ? (transcript!.duration ?? lastEnd + 0.5) : sb.duration && !sb.naskah ? sb.duration : +(lastEnd + 0.8).toFixed(2);
  const missing: string[] = [];
  const resolved = resolveDeep(sb, words, missing);
  const scenes = (resolved.scenes as { start: number; end?: number }[]).map((s, i, arr) => ({
    ...s,
    start: i === 0 ? 0 : s.start,
    end: typeof s.end === "number" && s.end > 0 ? s.end : (arr[i + 1]?.start ?? duration),
  }));
  return {
    mode: (real ? "final" : "konsep") as "final" | "konsep",
    words,
    duration,
    lines: timeLines(sb.naskah ?? [], words),
    storyboard: { ...resolved, duration, scenes } as S & { duration: number; scenes: (S["scenes"][number] & { start: number; end: number })[] },
    missing,
  };
};

// ------------------------------------------------------------------ potong otomatis (rekaman mentah → video rapi)

export type Segmen = { dari: number; sampai: number; teks: string; simpan: boolean; alasan: string };
export type PotongOpsi = { jedaMaks?: number; buangEee?: boolean; takeTerakhir?: boolean };
type PotongLike = { aktif?: boolean; sumber?: string; segmen?: Segmen[] } | undefined;

/** Kemiripan dua kata (sudah dinormalisasi): sama persis, atau beda ejaan kecil. */
const lev = (a: string, b: string) => {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
};
const similar = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 3 && 1 - lev(a, b) / Math.max(a.length, b.length) >= 0.5);

const FILLER = /^(e+|eh+|em+|ehm+|m+|mm+|hm+|hmm+|ah+|uh+|um+|umm+|anu)$/;
const CUT_FPS = 30;

/**
 * Susun daftar potongan dari transkrip rekaman mentah:
 * - "eee/emm/hmm" dibuang (kalau buangEee)
 * - kalimat naskah yang diulang: hanya take TERAKHIR yang disimpan (kalau takeTerakhir)
 * - jeda lebih dari jedaMaks detik dipotong
 * Ucapan di luar naskah tetap disimpan, diberi tanda supaya dicek.
 */
export const buildCuts = (raw: Word[], naskah: ScriptLine[] = [], o: PotongOpsi = {}, hening: [number, number][] = []) => {
  const jedaMaks = o.jedaMaks ?? 0.4;
  const toks = raw.map((w) => norm(w.w));
  const tag: { simpan: boolean; alasan: string }[] = raw.map(() => ({ simpan: true, alasan: naskah.length ? "di luar naskah" : "ucapan" }));
  toks.forEach((t, i) => {
    if ((o.buangEee ?? true) && FILLER.test(t)) tag[i] = { simpan: false, alasan: "eee" };
  });

  // Penjajaran ke naskah (hanya kata non-filler). Ejaan Whisper boleh beda sedikit ("kalo" ≈ "kalau").
  const idx = toks.map((_, i) => i).filter((i) => tag[i].alasan !== "eee" && toks[i]);
  const S = idx.map((i) => toks[i]);
  const missingLines: number[] = [];
  const fixes: (string | null)[] = raw.map(() => null);
  /** Cocokkan baris L mulai dari posisi c (boleh ada kata terlewat). */
  const match = (L: string[], c: number) => {
    let k = c;
    const pairs: [number, number][] = [];
    L.forEach((tk, j) => {
      for (let d = 0; d <= 2 && k + d < S.length; d++)
        if (similar(S[k + d], tk)) {
          pairs.push([k + d, j]);
          k = k + d + 1;
          return;
        }
    });
    return { c, score: pairs.length / L.length, end: pairs.length ? pairs[pairs.length - 1][0] : c, pairs };
  };
  if ((o.takeTerakhir ?? true) && naskah.length) {
    let cur = 0;
    naskah.forEach((line, li) => {
      const orig = line.teks.split(/\s+/).filter(Boolean);
      const L = orig.map(norm);
      if (!L.length) return;
      const first: ReturnType<typeof match>[] = [];
      const alt: ReturnType<typeof match>[] = [];
      for (let p = cur; p < S.length; p++) {
        const isFirst = similar(S[p], L[0]);
        const isAlt = !isFirst && L.length > 2 && similar(S[p], L[1]) && similar(S[p + 1] ?? "", L[2]) && !similar(S[p - 1] ?? "", L[0]);
        if (!isFirst && !isAlt) continue;
        const m = match(L, p);
        if (m.score >= 0.5) (isFirst ? first : alt).push(m);
      }
      let take = first[0] ?? alt[0];
      if (!take) return missingLines.push(li + 1);
      if (alt[0] && alt[0].c < take.c) take = alt[0];
      // Take ulang = mulai lagi dari kata pertama kalimat, sebelum/sesaat setelah take sebelumnya selesai.
      for (const c2 of first) {
        if (c2.c <= take.c + 1) continue;
        if (c2.c > take.end + 4) break;
        if (c2.score >= 0.6 && c2.score >= take.score * 0.8) {
          for (let p = take.c; p < c2.c; p++) tag[idx[p]] = { simpan: false, alasan: "take ulang" };
          take = c2;
        }
      }
      for (let p = take.c; p <= take.end; p++) tag[idx[p]] = { simpan: true, alasan: `naskah #${li + 1}` };
      for (const [sp, j] of take.pairs) fixes[idx[sp]] = orig[j];
      cur = take.end + 1;
    });
  }

  // Kelompokkan kata berurutan dengan status sama; jeda > jedaMaks memisahkan bagian.
  const segmen: Segmen[] = [];
  raw.forEach((w, i) => {
    const last = segmen[segmen.length - 1];
    const prev = raw[i - 1];
    const sameGroup = last && last.simpan === tag[i].simpan && last.alasan === tag[i].alasan && prev && w.start - prev.end <= jedaMaks;
    if (sameGroup) {
      last.sampai = w.end;
      last.teks += " " + (fixes[i] ?? w.w);
    } else segmen.push({ dari: w.start, sampai: w.end, teks: fixes[i] ?? w.w, ...tag[i] });
  });
  // Beri napas sedikit di tepi potongan tanpa menabrak bagian lain.
  segmen.forEach((s, i) => {
    const prevEnd = i ? segmen[i - 1].sampai : 0;
    s.dari = +Math.max(prevEnd, s.dari - 0.08, 0).toFixed(2);
    s.sampai = +(s.sampai + Math.min(0.12, ((segmen[i + 1]?.dari ?? Infinity) - s.sampai) / 2)).toFixed(2);
  });
  // Hening (dari kerasnya suara) di dalam bagian yang disimpan: potong juga, sisakan 0,1 dtk di tiap sisi.
  const PAD = 0.1;
  const gaps = hening.filter(([a, b]) => b - a > jedaMaks).map(([a, b]) => [a + PAD, b - PAD] as const);
  const wordsIn = (lo: number, hi: number) =>
    raw
      .map((w, i) => ({ ...w, w: fixes[i] ?? w.w }))
      .filter((w) => w.end - 0.05 > lo && w.end - 0.05 <= hi)
      .map((w) => w.w)
      .join(" ");
  const split: Segmen[] = [];
  for (const s of segmen) {
    if (!s.simpan) {
      split.push(s);
      continue;
    }
    let lo = s.dari;
    for (const [a, b] of gaps) {
      if (b <= lo || a >= s.sampai) continue;
      if (a > lo + 0.05) split.push({ ...s, dari: +lo.toFixed(2), sampai: +a.toFixed(2), teks: wordsIn(lo, a) || "…" });
      lo = Math.max(lo, b);
    }
    if (s.sampai > lo + 0.05) split.push({ ...s, dari: +lo.toFixed(2), sampai: s.sampai, teks: wordsIn(lo, s.sampai) || "…" });
  }
  segmen.splice(0, segmen.length, ...split);
  const kept = segmen.filter((s) => s.simpan);
  const durasi = kept.reduce((n, s) => n + (s.sampai - s.dari), 0);
  const total = raw.length ? raw[raw.length - 1].end : 0;
  const count = (a: string) => segmen.filter((s) => !s.simpan && s.alasan === a).length;
  let pesan = `${total.toFixed(0)} dtk → ${durasi.toFixed(0)} dtk. Dibuang: ${count("take ulang")} take ulang, ${count("eee")} "eee", jeda > ${jedaMaks} dtk.`;
  const luar = segmen.filter((s) => s.alasan === "di luar naskah").length;
  if (luar) pesan += ` ${luar} bagian di luar naskah tetap disimpan (cek).`;
  if (missingLines.length) pesan += ` Kalimat naskah tidak ditemukan: #${missingLines.join(", #")}.`;
  return { segmen, pesan, fixes };
};

/** Bagian yang disimpan, dibulatkan ke frame, beserta posisinya di video hasil potong. */
export const keptRanges = (segmen: Segmen[], fps = CUT_FPS) => {
  let at = 0;
  return segmen
    .filter((s) => s.simpan && s.sampai > s.dari)
    .map((s) => {
      const from = Math.round(s.dari * fps);
      const len = Math.max(1, Math.round(s.sampai * fps) - from);
      const r = { from, len, at };
      at += len;
      return r;
    });
};

export const cutActive = (potong: PotongLike) => !!potong && potong.aktif !== false && !!potong.sumber && !!potong.segmen?.some((s) => s.simpan);

/**
 * Transkrip yang dipakai render:
 * - potong otomatis aktif → kata dari rekaman mentah, digeser ke waktu video hasil potong
 * - selain itu → transcript.json biasa (atau null = mode konsep)
 */
export const effectiveTranscript = (
  sb: { potong?: PotongLike },
  transcript: { words: Word[]; duration?: number } | null,
  rawTranscript: { words: Word[]; duration?: number } | null,
) => {
  if (!cutActive(sb.potong) || !rawTranscript) return transcript;
  const ranges = keptRanges(sb.potong!.segmen!);
  const words: Word[] = [];
  for (const w of rawTranscript.words) {
    const mid = ((w.start + w.end) / 2) * CUT_FPS;
    const r = ranges.find((x) => mid >= x.from && mid < x.from + x.len);
    if (!r) continue;
    const shift = (r.at - r.from) / CUT_FPS;
    const lo = r.at / CUT_FPS, hi = (r.at + r.len) / CUT_FPS;
    words.push({ w: (w as Word & { n?: string }).n ?? w.w, start: +Math.max(lo, w.start + shift).toFixed(3), end: +Math.min(hi, w.end + shift).toFixed(3) });
  }
  const last = ranges[ranges.length - 1];
  return { words: words.filter((w) => !FILLER.test(norm(w.w))), duration: +((last.at + last.len) / CUT_FPS).toFixed(3) };
};
