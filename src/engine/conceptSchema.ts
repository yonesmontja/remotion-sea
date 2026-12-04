import { z } from "zod";

/** Prop bersama semua template: mode konsep/final + naskah berwaktu (untuk animatik). */
export const conceptSchema = z.object({
  mode: z.enum(["konsep", "final"]),
  lines: z.array(z.object({ beat: z.string().optional(), teks: z.string(), arahan: z.string().optional(), start: z.number(), end: z.number() })),
});
