import React from "react";
import { Composition, Folder } from "remotion";
import { FPS, H, W, Word } from "./engine/lib";
import { CONTENT } from "./content.generated";
import { RetensiProps, RetensiReel, retensiSchema } from "./templates/retensi/RetensiReel";
import { StoryboardReel, StoryboardReelProps, storyboardReelSchema } from "./templates/storyboard/StoryboardReel";

/** ID komposisi hanya boleh huruf, angka, dan "-". */
const compId = (slug: string) => slug.replace(/^_+/, "").replace(/[^a-zA-Z0-9-]/g, "-");

type Entry = (typeof CONTENT)[number];

const durationFrames = (e: Entry) => {
  const sb = e.storyboard as { duration?: number; scenes: { end: number }[] };
  const secs = sb.duration ?? Math.max(e.transcript.duration ?? 0, ...sb.scenes.map((s) => s.end));
  return Math.max(1, Math.round(secs * FPS));
};

/**
 * Setiap folder content/<slug>/ menjadi satu komposisi.
 * Template ditentukan oleh "template" di storyboard.json.
 */
export const RemotionRoot: React.FC = () => (
  <Folder name="Konten">
    {CONTENT.map((e) => {
      const sb = e.storyboard as unknown as StoryboardReelProps["storyboard"] & { retensi?: Omit<RetensiProps, "video" | "words"> };
      const words = e.transcript.words as Word[];
      if (sb.template === "retensi" && sb.retensi) {
        return (
          <Composition
            key={e.slug}
            id={compId(e.slug)}
            component={RetensiReel}
            schema={retensiSchema}
            defaultProps={{ ...sb.retensi, video: sb.video ?? "", words } as RetensiProps}
            durationInFrames={durationFrames(e)}
            fps={FPS}
            width={W}
            height={H}
          />
        );
      }
      return (
        <Composition
          key={e.slug}
          id={compId(e.slug)}
          component={StoryboardReel}
          schema={storyboardReelSchema}
          defaultProps={{ storyboard: sb, words }}
          durationInFrames={durationFrames(e)}
          fps={FPS}
          width={W}
          height={H}
        />
      );
    })}
  </Folder>
);
