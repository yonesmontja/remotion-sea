import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { H, W, back, clamp, eio, eo, lerp, prog, toCaptionWords } from "../../engine/lib";
import { Caption, ConceptBadge, ConceptContext, Flash, GridBg, MediaVideo, Thumb, full } from "../../engine/parts";
import { conceptSchema } from "../../engine/conceptSchema";
import { Scene, storyboardSchema } from "./schema";

export const storyboardReelSchema = z.object({
  storyboard: storyboardSchema,
  words: z.array(z.object({ w: z.string(), start: z.number(), end: z.number() })),
  concept: conceptSchema,
});
export type StoryboardReelProps = z.infer<typeof storyboardReelSchema>;
type Style = StoryboardReelProps["storyboard"]["style"];

const font = (size: number, weight = 800): React.CSSProperties => ({ fontFamily: "Inter", fontWeight: weight, fontSize: size, lineHeight: 1.08 });

/** Latar adegan grafis. */
const Bg: React.FC<{ t: number; kind: Scene["bg"]; st: Style; height?: number }> = ({ t, kind = "grid", st, height }) =>
  kind === "grid" ? <GridBg t={t} color={st.grid} height={height} /> : <div style={{ ...full, height: height ?? H, background: kind === "accent" ? st.accent : st.dark }} />;

const inkFor = (kind: Scene["bg"]) => (kind === "dark" ? "#fff" : "#18181b");

/** Judul yang masuk dari bawah. */
const Title: React.FC<{ t: number; sc: Scene; y: number; ink: string; size?: number }> = ({ t, sc, y, ink, size = 92 }) => {
  if (!sc.title) return null;
  const e = eo(prog(t, sc.start + 0.05, sc.start + 0.45));
  return (
    <div style={{ position: "absolute", left: 80, right: 80, top: y, textAlign: "center", opacity: e, translate: `0 ${(1 - e) * 50}px` }}>
      <div style={{ ...font(size, 900), color: ink, letterSpacing: -1 }}>{sc.title}</div>
      {sc.subtitle ? <div style={{ ...font(size * 0.42, 600), color: ink, opacity: 0.7, marginTop: 22 }}>{sc.subtitle}</div> : null}
    </div>
  );
};

/** Daftar item yang muncul satu per satu sesuai detik `at` (disinkronkan ke ucapan). */
const Items: React.FC<{ t: number; sc: Scene; y: number; st: Style; compact?: boolean }> = ({ t, sc, y, st, compact }) => (
  <div style={{ position: "absolute", left: 90, right: 90, top: y, display: "flex", flexDirection: "column", gap: compact ? 18 : 28 }}>
    {(sc.items ?? []).map((it, i) => {
      const p = back(prog(t, it.at, it.at + 0.35));
      if (p <= 0) return null;
      return (
        <div
          key={i}
          style={{
            display: "flex", alignItems: "center", gap: 26, padding: compact ? "18px 30px" : "26px 34px", borderRadius: 30,
            background: it.color ?? st.accent, border: "6px solid #18181b", boxShadow: "0 14px 0 rgba(0,0,0,.18)",
            scale: String(lerp(0.85, 1, p)), opacity: clamp(p * 2),
          }}
        >
          <div style={{ ...font(compact ? 34 : 42, 900), width: compact ? 50 : 60, height: compact ? 50 : 60, borderRadius: 99, background: "#18181b", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {i + 1}
          </div>
          <div style={{ ...font(compact ? 40 : 50, 800), color: "#18181b" }}>{it.text}</div>
        </div>
      );
    })}
  </div>
);

/** Kata penekanan besar (serif miring) yang pop di atas wajah. */
const Emphasis: React.FC<{ t: number; sc: Scene }> = ({ t, sc }) => {
  if (!sc.emphasis) return null;
  const sp = back(prog(t, sc.emphasis.at, sc.emphasis.at + 0.35));
  const so = 1 - prog(t, sc.end - 0.3, sc.end);
  if (sp <= 0 || so <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 0, width: W, top: 140, height: 320, display: "flex", justifyContent: "center", alignItems: "center", opacity: so }}>
      <span style={{ fontFamily: "DejaVu Serif, Georgia, serif", fontStyle: "italic", fontSize: 220, color: "#fff", textShadow: "0 0 50px rgba(0,0,0,.75)", scale: String(sp), display: "inline-block" }}>
        {sc.emphasis.word}
      </span>
    </div>
  );
};

const SceneView: React.FC<{ t: number; sc: Scene; sb: StoryboardReelProps["storyboard"] }> = ({ t, sc, sb }) => {
  const st = sb.style;
  const bg = sc.bg ?? (sc.layout === "cta" ? "accent" : "grid");
  const ink = inkFor(bg);
  switch (sc.layout) {
    case "face":
      return (
        <>
          {sc.title ? (
            <div style={{ position: "absolute", top: 150, left: 0, width: W, display: "flex", justifyContent: "center", opacity: eo(prog(t, sc.start, sc.start + 0.3)) }}>
              <div style={{ ...font(46, 900), background: st.accent, color: "#18181b", padding: "18px 34px", borderRadius: 24, border: "5px solid #18181b" }}>{sc.title}</div>
            </div>
          ) : null}
          <Emphasis t={t} sc={sc} />
        </>
      );
    case "broll":
      return sc.broll ? <MediaVideo src={sc.broll} muted /> : null;
    case "split":
      return (
        <>
          <div style={{ ...full, height: 960, overflow: "hidden" }}>
            <Bg t={t} kind={bg} st={st} height={960} />
            <Title t={t} sc={sc} y={110} ink={ink} size={70} />
            <Items t={t} sc={sc} y={sc.title ? 330 : 140} st={st} compact />
          </div>
          <div style={{ position: "absolute", left: 0, top: 956, width: W, height: 8, background: "rgba(0,0,0,.18)" }} />
        </>
      );
    case "title":
      return (
        <>
          <Bg t={t} kind={bg} st={st} />
          {sb.video ? <Thumb src={sb.video} X={380} Y={260} w={320} h={400} /> : null}
          <Title t={t} sc={sc} y={sb.video ? 760 : 640} ink={ink} size={104} />
        </>
      );
    case "bullets":
      return (
        <>
          <Bg t={t} kind={bg} st={st} />
          <Title t={t} sc={sc} y={180} ink={ink} size={80} />
          <Items t={t} sc={sc} y={sc.title ? 430 : 220} st={st} />
        </>
      );
    case "stat": {
      const v = sc.value ?? 0;
      const m = eio(prog(t, sc.start + 0.2, sc.start + 1.6));
      const shown = v * m;
      const txt = (sc.valuePrefix ?? "") + (Number.isInteger(v) ? Math.round(shown).toLocaleString("id-ID") : shown.toFixed(1).replace(".", ",")) + (sc.valueSuffix ?? "");
      return (
        <>
          <Bg t={t} kind={bg} st={st} />
          <div style={{ position: "absolute", left: 0, width: W, top: 560, textAlign: "center" }}>
            <div style={{ ...font(220, 900), color: ink, letterSpacing: -6, fontVariantNumeric: "tabular-nums" }}>{txt}</div>
            {sc.title ? <div style={{ ...font(58, 800), color: ink, opacity: 0.8, marginTop: 30, padding: "0 90px" }}>{sc.title}</div> : null}
          </div>
        </>
      );
    }
    case "cta": {
      const pulse = 1 + Math.sin(t * 6) * 0.03;
      return (
        <>
          <Bg t={t} kind={bg} st={st} />
          {sb.video ? <Thumb src={sb.video} X={330} Y={230} w={420} h={520} /> : null}
          <Title t={t} sc={{ ...sc, subtitle: undefined }} y={860} ink={ink} size={96} />
          <div style={{ position: "absolute", left: 0, width: W, top: 1240, display: "flex", justifyContent: "center", scale: String(pulse) }}>
            <div style={{ ...font(64, 900), color: "#fff", background: "#18181b", padding: "28px 54px", borderRadius: 999 }}>↓ {sc.subtitle ?? "Simpan & ikuti"}</div>
          </div>
        </>
      );
    }
  }
};

/** Posisi teks per kata bawaan untuk tiap layout. */
const defaultCaptionY: Record<Scene["layout"], number> = { face: 1450, broll: 1450, split: 960, title: 1560, bullets: 1640, stat: 1560, cta: 1640 };

export const StoryboardReel: React.FC<StoryboardReelProps> = ({ storyboard: sb, words, concept }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cw = React.useMemo(() => toCaptionWords(words), [words]);
  const sc = sb.scenes.find((s) => t >= s.start && t < s.end) ?? sb.scenes[sb.scenes.length - 1];
  const faceVisible = sc && (sc.layout === "face" || sc.layout === "split");
  const split = sc?.layout === "split";
  return (
    <ConceptContext.Provider value={concept}>
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* Footage selalu terpasang (sumber audio); hanya terlihat di layout face/split. */}
      {sb.video ? (
        <div style={{ ...full, overflow: "hidden", opacity: faceVisible ? 1 : 0, clipPath: split ? "inset(960px 0 0 0)" : undefined }}>
          <MediaVideo src={sb.video} style={{ transform: split ? `translateY(${960 - sb.style.faceTop}px)` : undefined }} />
        </div>
      ) : null}
      {sc ? <SceneView t={t} sc={sc} sb={sb} /> : null}
      {sc && sc.caption !== false ? <Caption t={t} words={cw} y={sc.captionY ?? defaultCaptionY[sc.layout]} dark /> : null}
      {sb.style.flash ? <Flash t={t} cuts={sb.scenes.slice(1).map((s) => s.start)} /> : null}
      <ConceptBadge />
    </AbsoluteFill>
    </ConceptContext.Provider>
  );
};
