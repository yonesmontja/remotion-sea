// Utilitas bersama: ukuran kanvas, easing, dan pengolahan transkrip.
export const W = 1080;
export const H = 1920;
export const FPS = 30;

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Progres 0..1 dari detik a ke detik b. */
export const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** ease-out cubic: untuk elemen yang masuk. */
export const eo = (t: number) => 1 - Math.pow(1 - t, 3);
/** ease-in-out cubic: untuk perpindahan. */
export const eio = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** back-overshoot: untuk efek pop. */
export const back = (t: number) => {
  const s = 1.7;
  const u = t - 1;
  return u * u * ((s + 1) * u + s) + 1;
};

export type Word = { w: string; start: number; end: number };
export type Transcript = { source?: string; duration: number; words: Word[] };
/** [mulai tampil, selesai tampil, teks] */
export type CaptionWord = [number, number, string];

/**
 * Ubah transkrip kata-per-kata menjadi jadwal tampil teks.
 * Tiap kata bertahan sampai kata berikutnya mulai, maksimal `hold` detik setelah selesai diucapkan.
 */
export const toCaptionWords = (words: Word[], hold = 0.6): CaptionWord[] =>
  words.map((wd, i) => {
    const next = words[i + 1];
    const end = next ? Math.min(next.start, wd.end + hold) : wd.end + 0.4;
    return [wd.start, end, wd.w];
  });

/** Kata-kata yang diucapkan di antara detik a dan b (untuk storyboard/VO). */
export const wordsBetween = (words: Word[], a: number, b: number) =>
  words
    .filter((w) => w.start >= a - 0.01 && w.start < b)
    .map((w) => w.w)
    .join(" ");
