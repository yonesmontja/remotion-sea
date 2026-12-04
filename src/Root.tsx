import React from "react";
import { Composition, Folder } from "remotion";
import { FPS, H, W } from "./engine/lib";
import { Word, prepare } from "./engine/concept";
import { CONTENT } from "./content.generated";
import { RetensiProps, RetensiReel, retensiSchema } from "./templates/retensi/RetensiReel";
import { StoryboardReel, StoryboardReelProps, storyboardReelSchema } from "./templates/storyboard/StoryboardReel";

/** ID komposisi hanya boleh huruf, angka, dan "-". */
const compId = (slug: string) => slug.replace(/^_+/, "").replace(/[^a-zA-Z0-9-]/g, "-");

type RawStoryboard = StoryboardReelProps["storyboard"] & { retensi?: Omit<RetensiProps, "video" | "words" | "concept"> };

/**
 * Setiap folder content/<slug>/ menjadi satu komposisi.
 * - Belum ada transcript.json → mode KONSEP: waktu diperkirakan dari naskah, footage diganti animatik.
 * - Sudah ada transcript.json (hasil tools/transcribe.py) → mode FINAL: jangkar "@kata" mengikuti ucapan asli.
 */
export const RemotionRoot: React.FC = () => (
  <Folder name="Konten">
    {CONTENT.map((e) => {
      const p = prepare(e.storyboard as unknown as RawStoryboard & { scenes: { start: number | string }[] }, e.transcript as { words: Word[]; duration?: number } | null);
      const sb = p.storyboard as unknown as RawStoryboard;
      const concept = { mode: p.mode, lines: p.lines };
      const common = { key: e.slug, id: compId(e.slug), durationInFrames: Math.max(1, Math.round(p.duration * FPS)), fps: FPS, width: W, height: H };
      if (sb.template === "retensi" && sb.retensi) {
        return (
          <Composition
            {...common}
            component={RetensiReel}
            schema={retensiSchema}
            defaultProps={{ ...sb.retensi, video: sb.video ?? "", words: p.words, concept } as RetensiProps}
          />
        );
      }
      return <Composition {...common} component={StoryboardReel} schema={storyboardReelSchema} defaultProps={{ storyboard: sb, words: p.words, concept }} />;
    })}
  </Folder>
);
