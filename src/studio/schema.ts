import { z } from "zod";
import { zColor } from "@remotion/zod-types";

/**
 * Skema FORM di Remotion Studio (panel kanan → Props).
 * Semua waktu diketik sebagai teks: "@kata" (ikut ucapan) atau detik ("4.2").
 * Klik Save → tersimpan ke content/<slug>/storyboard.json.
 */
const T = z.string().describe('Waktu: "@kata" (ikut ucapan, mis. "@begitu-0.1") atau detik, mis. "4.2"');

const lineSchema = z.object({
  beat: z.string().optional().describe("Fungsi kalimat: Hook, Masalah, Solusi, Payoff, CTA"),
  teks: z.string().describe("Kalimat yang diucapkan"),
  arahan: z.string().optional().describe("Arahan gaya/gestur saat rekam"),
});

const itemSchema = z.object({ text: z.string(), at: T, color: zColor().optional() });

const sceneSchema = z.object({
  id: z.string(),
  start: T,
  end: T.optional(),
  layout: z.enum(["face", "split", "title", "bullets", "stat", "cta", "broll"]),
  beat: z.string().optional(),
  shot: z.string().optional().describe("Framing kamera"),
  visual: z.string().optional().describe("Deskripsi visual/motion graphic"),
  notes: z.string().optional(),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  items: z.array(itemSchema).optional(),
  value: z.number().optional().describe("Angka untuk layout stat"),
  valuePrefix: z.string().optional(),
  valueSuffix: z.string().optional(),
  emphasis: z.object({ word: z.string(), at: T }).optional(),
  broll: z.string().optional().describe("Path video b-roll di public/"),
  bg: z.enum(["grid", "dark", "accent"]).optional(),
  caption: z.boolean().optional(),
  captionY: z.number().optional(),
});

const retensiSchema = z.object({
  scenes: z.object({ problem: T, solution: T, payoff: T }),
  beats: z.object({
    morphAt: T.describe("Grafik berubah landai + angka naik"),
    hookCardOut: T,
    emphasisAt: T.describe("Kata penekanan muncul"),
    curiosityEnd: T,
    cliffAt: T.describe("Garis mulai anjlok"),
    problemZoomOut: T,
    payoffTagAt: T,
    payoffZoomOut: T,
  }),
  hook: z.object({ viewsFrom: z.number(), viewsTo: z.number(), emphasisWord: z.string() }),
  colors: z.object({ curve: zColor(), good: zColor(), bad: zColor(), panel: zColor(), grid: zColor(), tag: zColor() }),
  segments: z.array(
    z.object({
      label: z.string().describe("Gunakan \\n untuk dua baris"),
      color: zColor(),
      from: z.number().min(0).max(1),
      to: z.number().min(0).max(1),
      at: T,
    }),
  ),
  rehookArrowAt: T,
  playhead: z.array(z.tuple([T, z.number().min(0).max(1)])).describe("[waktu, posisi 0..1]"),
  cardTitle: z.string(),
  payoffLabel: z.string(),
  captionY: z.object({ hook: z.number(), graph: z.number(), card: z.number(), split: z.number() }),
  flash: z.boolean(),
});

const potongSchema = z.object({
  aktif: z.boolean().describe("Matikan kalau mau memakai video yang Anda edit sendiri (kolom video)"),
  sumber: z.string().describe("Rekaman mentah di public/. Seret file ke panel Assets → folder media/<slug>; terisi otomatis"),
  status: z.enum(["menunggu", "menganalisis", "cek", "gagal"]).optional().describe("Diisi otomatis"),
  pesan: z.string().optional().describe("Ringkasan hasil analisis (otomatis)"),
  jedaMaks: z.number().min(0.1).max(3).step(0.05).describe("Jeda lebih panjang dari ini (detik) dipotong"),
  buangEee: z.boolean().describe('Buang "eee/emm/hmm"'),
  takeTerakhir: z.boolean().describe("Kalimat naskah yang diulang: simpan take terakhir saja"),
  zoomPotongan: z.boolean().describe("Zoom 7% bergantian di tiap potongan supaya lompatan wajah tidak kentara"),
  analisisUlang: z.boolean().describe("Centang untuk menyusun ulang daftar potongan dengan pengaturan di atas (pilihan simpan/buang Anda direset)"),
  segmen: z
    .array(
      z.object({
        dari: z.number().step(0.01).describe("Detik di rekaman mentah"),
        sampai: z.number().step(0.01),
        teks: z.string(),
        simpan: z.boolean().describe("Matikan untuk membuang bagian ini"),
        alasan: z.string(),
      }),
    )
    .describe("Daftar bagian rekaman mentah. simpan = masuk video"),
});

export const studioSchema = z.object({
  slug: z.string().describe("Nama folder content/<slug>. Jangan diubah."),
  title: z.string(),
  template: z.enum(["storyboard", "retensi"]),
  tempo: z.number().optional().describe("Kata per menit (estimasi sebelum rekam)"),
  naskah: z.array(lineSchema).optional(),
  video: z.string().nullable().describe("Footage di public/, mis. media/<slug>/edited.mp4"),
  duration: z.number().optional(),
  style: z.object({
    accent: zColor(),
    dark: zColor(),
    grid: zColor(),
    text: zColor(),
    flash: z.boolean(),
    faceTop: z.number().describe("Baris sumber (px) yang tampil di layar terbagi"),
  }),
  scenes: z.array(sceneSchema),
  potong: potongSchema.optional().describe("Potong otomatis rekaman mentah (take ulang, eee, jeda)"),
  retensi: retensiSchema.optional(),
  rekaman: z
    .object({
      lokasi: z.string().optional(),
      framing: z.string().optional(),
      pakaian: z.string().optional(),
      audio: z.string().optional(),
      catatan: z.string().optional(),
    })
    .optional(),
  post: z
    .object({
      status: z.enum(["ide", "konsep", "siap-rekam", "produksi", "siap-render", "siap-posting", "terposting"]).optional(),
      pillar: z.string().optional(),
      format: z.string().optional(),
      platforms: z.array(z.string()).optional(),
      hook: z.string().optional(),
      caption: z.string().optional(),
      hashtags: z.array(z.string()).optional(),
      cta: z.string().optional(),
      cover: z.string().optional(),
      schedule: z.object({ date: z.string().describe("YYYY-MM-DD"), time: z.string().optional().describe("HH:MM") }).optional(),
    })
    .optional(),
});

export type StudioProps = z.infer<typeof studioSchema>;
