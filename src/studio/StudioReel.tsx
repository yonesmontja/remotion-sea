import React from "react";
import { AbsoluteFill, CalculateMetadataFunction, getRemotionEnvironment } from "remotion";
import { FPS } from "../engine/lib";
import { Word, prepare } from "../engine/concept";
import { TRANSCRIPTS } from "../content.generated";
import { RetensiProps, RetensiReel } from "../templates/retensi/RetensiReel";
import { StoryboardReel, StoryboardReelProps } from "../templates/storyboard/StoryboardReel";
import { StudioProps } from "./schema";

type Transcript = { words: Word[]; duration?: number } | null;
const transcriptOf = (slug: string) => ((TRANSCRIPTS as Record<string, unknown>)[slug] ?? null) as Transcript;
const prep = (props: StudioProps) => prepare(props as StudioProps & { scenes: { start: string }[] }, transcriptOf(props.slug));

/** Durasi video dihitung dari naskah (konsep) atau transkrip (final). */
export const studioMetadata: CalculateMetadataFunction<StudioProps> = ({ props }) => ({
  durationInFrames: Math.max(1, Math.round(prep(props).duration * FPS)),
});

/** Peringatan di Studio (tidak ikut ter-render) kalau ada jangkar "@kata" yang tidak ditemukan. */
const MissingAnchors: React.FC<{ missing: string[] }> = ({ missing }) =>
  missing.length && getRemotionEnvironment().isStudio ? (
    <AbsoluteFill style={{ justifyContent: "flex-end", padding: 40, pointerEvents: "none" }}>
      <div style={{ background: "#b91c1c", color: "white", font: "600 30px Inter, sans-serif", padding: "18px 24px", borderRadius: 16 }}>
        Jangkar tidak ditemukan di naskah/ucapan: {[...new Set(missing)].join(", ")}
      </div>
    </AbsoluteFill>
  ) : null;

/** Satu komponen untuk semua konten: props = storyboard mentah (yang diedit di Studio). */
export const StudioReel: React.FC<StudioProps> = (props) => {
  const p = React.useMemo(() => prep(props), [props]);
  const concept = { mode: p.mode, lines: p.lines };
  const sb = p.storyboard as unknown as StudioProps & StoryboardReelProps["storyboard"];
  return (
    <>
      {sb.template === "retensi" && sb.retensi ? (
        <RetensiReel {...(sb.retensi as unknown as RetensiProps)} video={sb.video ?? ""} words={p.words} concept={concept} />
      ) : (
        <StoryboardReel storyboard={sb} words={p.words} concept={concept} />
      )}
      <MissingAnchors missing={p.missing} />
    </>
  );
};
