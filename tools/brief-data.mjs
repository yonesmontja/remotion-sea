// Data brief rekaman (dipakai tools/brief.mjs dan aplikasi web).
import { prepare } from "../src/engine/concept.ts";

const ON_CAMERA = new Set(["face", "split"]);
export const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

export const CHECKLIST = (tempo) => [
  "HP tegak (vertikal), resolusi 1080×1920, 30 fps",
  "Kamera setinggi mata, mata di ±1/3 atas layar, sisakan ruang kepala",
  "Cahaya dari depan/samping (jendela), bukan dari belakang",
  "Mode pesawat / notifikasi mati",
  "Rekam 2 dtk hening di awal",
  "Rekam naskah utuh sekali jalan; kalau salah, ulangi kalimat itu DARI AWAL KALIMAT (take terakhir dipakai otomatis)",
  `Bicara di tempo ±${tempo} kata/menit (sedikit lebih cepat dari ngobrol biasa)`,
  "Ucapkan kata-kata naskah persis; animasi menempel pada kata pemicu",
];

/** Kata pemicu animasi ("@kata" di storyboard), tanpa offset. */
export const anchorWords = (sb) => {
  const set = new Set();
  JSON.stringify(sb, (k, v) => {
    if (typeof v === "string" && v.startsWith("@")) set.add(v.replace(/^@/, "").replace(/[>#].*$|\s*[+-][\d.]+$/, "").trim());
    return v;
  });
  return [...set];
};

export const buildBrief = (sb) => {
  const p = prepare(sb, null); // brief = rencana dari naskah, bukan dari rekaman
  const scenes = p.storyboard.scenes;
  const sceneAt = (t) => scenes.find((s) => t >= s.start && t < s.end) ?? scenes[scenes.length - 1];
  const tempo = sb.tempo ?? 150;
  const takes = p.lines.map((l, i) => {
    const sc = sceneAt((l.start + l.end) / 2);
    const tampil = !sc ? "Wajah tampil" : ON_CAMERA.has(sc.layout) ? (sc.layout === "split" ? "Wajah tampil (setengah bawah)" : "Wajah tampil") : "Suara saja";
    return { no: i + 1, beat: l.beat ?? "", teks: l.teks, arahan: l.arahan ?? "", tampil, wajah: tampil !== "Suara saja", dari: l.start, sampai: l.end, durasi: +(l.end - l.start).toFixed(1) };
  });
  return {
    judul: sb.title,
    durasi: +p.duration.toFixed(1),
    kata: (sb.naskah ?? []).reduce((n, l) => n + l.teks.split(/\s+/).filter(Boolean).length, 0),
    tempo,
    rekaman: sb.rekaman ?? {},
    takes,
    pemicu: anchorWords(sb),
    teksLayar: [...scenes.filter((s) => s.emphasis).map((s) => s.emphasis.word), ...scenes.flatMap((s) => (s.items ?? []).map((it) => it.text))],
    checklist: CHECKLIST(tempo),
    missing: p.missing,
  };
};
