import React from "react";
import { AbsoluteFill, CalculateMetadataFunction, getRemotionEnvironment } from "remotion";
import { FPS } from "../engine/lib";
import { Word, cutActive, effectiveTranscript, keptRanges, prepare } from "../engine/concept";
import { CutContext } from "../engine/parts";
import { RAW_TRANSCRIPTS, TRANSCRIPTS } from "../content.generated";
import { RetensiProps, RetensiReel } from "../templates/retensi/RetensiReel";
import { StoryboardReel, StoryboardReelProps } from "../templates/storyboard/StoryboardReel";
import { StudioProps } from "./schema";

type Transcript = { words: Word[]; duration?: number } | null;
const pick = (m: Record<string, unknown>, slug: string) => (m[slug] ?? null) as Transcript;
const prep = (props: StudioProps) =>
  prepare(props as StudioProps & { scenes: { start: string }[] }, effectiveTranscript(props, pick(TRANSCRIPTS, props.slug), pick(RAW_TRANSCRIPTS, props.slug)));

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

/** Status potong otomatis di Studio (tidak ikut ter-render). */
const CutStatus: React.FC<{ potong: StudioProps["potong"] }> = ({ potong }) => {
  if (!potong?.status || !getRemotionEnvironment().isStudio) return null;
  const look = {
    menunggu: ["#334155", "⏳ Rekaman mentah ditemukan, menunggu analisis…"],
    menganalisis: ["#1d4ed8", "⏳ Menganalisis rekaman mentah (1–5 menit)… Studio akan berubah sendiri."],
    cek: ["#15803d", `✂ Potong otomatis: ${potong.pesan ?? ""} Cek panel kanan → potong → segmen.`],
    gagal: ["#b91c1c", `Analisis gagal: ${potong.pesan ?? ""}`],
  }[potong.status];
  return (
    <AbsoluteFill style={{ padding: 40, pointerEvents: "none" }}>
      <div style={{ background: look[0], color: "white", font: "600 28px Inter, sans-serif", padding: "16px 22px", borderRadius: 16, opacity: 0.92 }}>{look[1]}</div>
    </AbsoluteFill>
  );
};

/** Satu komponen untuk semua konten: props = storyboard mentah (yang diedit di Studio). */
export const StudioReel: React.FC<StudioProps> = (props) => {
  const p = React.useMemo(() => prep(props), [props]);
  const concept = { mode: p.mode, lines: p.lines };
  const sb = p.storyboard as unknown as StudioProps & StoryboardReelProps["storyboard"];
  const pt = props.potong;
  const cut = React.useMemo(
    () => (pt && cutActive(pt) ? { target: props.video ?? "", sumber: pt.sumber, ranges: keptRanges(pt.segmen), zoom: pt.zoomPotongan } : null),
    [pt, props.video],
  );
  return (
    <CutContext.Provider value={cut}>
      {sb.template === "retensi" && sb.retensi ? (
        <RetensiReel {...(sb.retensi as unknown as RetensiProps)} video={sb.video ?? ""} words={p.words} concept={concept} />
      ) : (
        <StoryboardReel storyboard={sb} words={p.words} concept={concept} />
      )}
      <MissingAnchors missing={p.missing} />
      <CutStatus potong={pt} />
    </CutContext.Provider>
  );
};
