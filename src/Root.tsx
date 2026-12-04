import React from "react";
import { Compositions } from "./studio/compositions.generated";

/**
 * Setiap folder content/<slug>/ menjadi satu komposisi (dibuat oleh tools/studio-sync.mjs).
 * - Belum ada transcript.json → mode KONSEP: waktu diperkirakan dari naskah, footage diganti animatik.
 * - Sudah ada transcript.json (hasil tools/transcribe.py) → mode FINAL: jangkar "@kata" mengikuti ucapan asli.
 * Semua isi bisa diedit & disimpan dari Studio (panel Props → Save).
 */
export const RemotionRoot: React.FC = () => <Compositions />;
