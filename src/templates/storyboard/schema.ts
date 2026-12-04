import { z } from "zod";
import { zColor } from "@remotion/zod-types";

/**
 * Skema storyboard: satu file `content/<slug>/storyboard.json` = satu konten video.
 * Dipakai oleh: komposisi Remotion (render), tools/storyboard.mjs (dokumen shot list),
 * dan tools/calendar.mjs (jadwal posting).
 */
export const itemSchema = z.object({
  text: z.string(),
  at: z.number().describe("Detik item muncul"),
  color: zColor().optional(),
});

export const layoutEnum = z.enum(["face", "split", "title", "bullets", "stat", "cta", "broll"]);

export const sceneSchema = z.object({
  id: z.string(),
  start: z.number(),
  end: z.number(),
  layout: layoutEnum,
  // --- kolom storyboard (untuk dokumen & kru; tidak dirender)
  beat: z.string().optional().describe("Fungsi adegan: hook, masalah, solusi, payoff, CTA"),
  shot: z.string().optional().describe("Framing kamera, mis. MCU tatap kamera"),
  visual: z.string().optional().describe("Deskripsi visual/motion graphic"),
  notes: z.string().optional(),
  // --- konten yang dirender
  title: z.string().optional(),
  subtitle: z.string().optional(),
  items: z.array(itemSchema).optional(),
  value: z.number().optional().describe("Angka untuk layout stat"),
  valuePrefix: z.string().optional(),
  valueSuffix: z.string().optional(),
  emphasis: z.object({ word: z.string(), at: z.number() }).optional(),
  broll: z.string().optional().describe("Path video b-roll di public/"),
  bg: z.enum(["grid", "dark", "accent"]).optional(),
  caption: z.boolean().optional(),
  captionY: z.number().optional(),
});

export const storyboardSchema = z.object({
  slug: z.string(),
  naskah: z.array(z.object({ beat: z.string().optional(), teks: z.string(), arahan: z.string().optional() })).optional(),
  tempo: z.number().optional().describe("Kata per menit untuk estimasi konsep"),
  title: z.string(),
  template: z.enum(["storyboard", "retensi"]),
  video: z.string().nullable().describe("Footage talking-head di public/ (sumber audio)"),
  duration: z.number().optional(),
  style: z.object({
    accent: zColor(),
    dark: zColor(),
    grid: zColor(),
    text: zColor(),
    flash: z.boolean(),
    faceTop: z.number().describe("Baris sumber (px) yang tampil di atas setengah bawah layar terbagi"),
  }),
  scenes: z.array(sceneSchema),
});

export type Storyboard = z.infer<typeof storyboardSchema>;
export type Scene = z.infer<typeof sceneSchema>;
