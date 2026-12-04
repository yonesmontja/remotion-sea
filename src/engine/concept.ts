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
