import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { z } from "zod";
import { zColor } from "@remotion/zod-types";
import { H, W, back, clamp, eio, eo, lerp, prog, toCaptionWords } from "../../engine/lib";
import { Caption, Chart, ConceptBadge, ConceptContext, Curve, Eye, Flash, GridBg, MediaVideo, Svg, Tag, Thumb, chartEnd, full } from "../../engine/parts";
import { conceptSchema } from "../../engine/conceptSchema";

/**
 * Template "Retensi": talking-head + motion graphic grafik retensi.
 * 4 adegan: Hook (wajah + kartu grafik) → Masalah (grafik anjlok) → Solusi (layar terbagi + timeline) → Payoff.
 * Semua props di bawah bisa diubah dari panel kanan Remotion Studio.
 */
export const retensiSchema = z.object({
  video: z.string().describe("Path footage di folder public/"),
  words: z.array(z.object({ w: z.string(), start: z.number(), end: z.number() })),
  scenes: z.object({
    problem: z.number().describe("Mulai adegan Masalah (dtk)"),
    solution: z.number().describe("Mulai adegan Solusi (dtk)"),
    payoff: z.number().describe("Mulai adegan Payoff (dtk)"),
  }),
  beats: z.object({
    morphAt: z.number().describe("Grafik berubah landai + angka naik"),
    hookCardOut: z.number(),
    emphasisAt: z.number().describe("Kata penekanan muncul"),
    curiosityEnd: z.number().describe("Garis selesai naik pelan"),
    cliffAt: z.number().describe("Garis mulai anjlok"),
    problemZoomOut: z.number(),
    payoffTagAt: z.number(),
    payoffZoomOut: z.number(),
  }),
  hook: z.object({
    viewsFrom: z.number(),
    viewsTo: z.number(),
    emphasisWord: z.string(),
  }),
  colors: z.object({
    curve: zColor(),
    good: zColor(),
    bad: zColor(),
    panel: zColor(),
    grid: zColor(),
    tag: zColor(),
  }),
  segments: z.array(
    z.object({
      label: z.string().describe("Gunakan \\n untuk dua baris"),
      color: zColor(),
      from: z.number().min(0).max(1),
      to: z.number().min(0).max(1),
      at: z.number().describe("Detik segmen muncul"),
    }),
  ),
  rehookArrowAt: z.number(),
  playhead: z.array(z.tuple([z.number(), z.number()])).describe("[detik, posisi 0..1]"),
  cardTitle: z.string(),
  payoffLabel: z.string(),
  captionY: z.object({ hook: z.number(), graph: z.number(), card: z.number(), split: z.number() }),
  flash: z.boolean(),
  concept: conceptSchema,
});

export type RetensiProps = z.infer<typeof retensiSchema>;

// Kurva retensi (p 0..1 → retensi 0..1)
const steep: Curve = (p) => 0.06 + 0.94 * Math.exp(-p * 9);
const flat: Curve = (p) => 0.66 + 0.34 * Math.exp(-p * 5);
const cliff: Curve = (p) => {
  if (p < 0.5) return 1 - p * 0.5;
  const d = eio(clamp((p - 0.5) / 0.12));
  return lerp(0.75, 0.3, d) - Math.max(0, p - 0.62) * 0.25;
};
const payoffCurve: Curve = (p) => 1 - p * 0.22;

const viewsLabel = (v: number) =>
  v >= 1e6 ? (v / 1e6).toFixed(1).replace(".", ",") + " jt" : v >= 1e3 ? Math.round(v / 1e3) + " rb" : Math.round(v) + "";

const zoomGroup = (ty: number, s: number, oy: number): React.CSSProperties => ({
  ...full,
  transformOrigin: "0 0",
  transform: `translate(${W / 2}px, ${ty}px) scale(${s}) translate(${-W / 2}px, ${-oy}px)`,
});

type SceneProps = { t: number; p: RetensiProps; cw: ReturnType<typeof toCaptionWords> };

// ------------------------------------------------------------------ Hook
const HookScene: React.FC<SceneProps> = ({ t, p, cw }) => {
  const { beats, hook, colors } = p;
  const cardIn = eo(prog(t, 0.05, 0.45));
  const cardOut = eio(prog(t, beats.hookCardOut, beats.hookCardOut + 0.4));
  const X = 110, Y = 150, w = 860, h = 600;
  const m = eio(prog(t, beats.morphAt, beats.morphAt + 1.5));
  const views = m <= 0 ? hook.viewsFrom : Math.exp(lerp(Math.log(hook.viewsFrom), Math.log(hook.viewsTo), m));
  const fn: Curve = (q) => lerp(steep(q), flat(q), m);
  const sp = back(prog(t, beats.emphasisAt, beats.emphasisAt + 0.35));
  const so = 1 - prog(t, p.scenes.problem - 0.3, p.scenes.problem);
  return (
    <>
      {cardIn > 0 && cardOut < 1 ? (
        <div style={{ ...zoomGroup(60 + (1 - cardIn) * -120 - cardOut * 80, 0.72, 150), opacity: cardIn * (1 - cardOut) }}>
          <div
            style={{
              position: "absolute", left: X, top: Y, width: w, height: h, borderRadius: 36,
              background: "rgba(14,14,18,.92)", border: "3px solid rgba(255,255,255,.14)", boxSizing: "border-box", boxShadow: "0 0 50px rgba(0,0,0,.5)",
            }}
          />
          <div style={{ position: "absolute", left: 0, width: W, top: Y + 44, height: 56, display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
            <Eye s={20} />
            <span style={{ fontFamily: "Inter", fontWeight: 800, fontSize: 44, color: "#fff", fontVariantNumeric: "tabular-nums" }}>{viewsLabel(views)}</span>
          </div>
          <Svg>
            <Chart X={X + 120} Y={Y + 140} w={w - 190} h={360} fn={fn} color={colors.curve} draw={eo(prog(t, 0.4, 1.6))} dot={t > 0.4 ? (m > 0.5 ? colors.good : colors.bad) : null} />
          </Svg>
        </div>
      ) : null}
      {sp > 0 && so > 0 ? (
        <div style={{ position: "absolute", left: 0, width: W, top: 140, height: 320, display: "flex", justifyContent: "center", alignItems: "center", opacity: so }}>
          <span
            style={{
              fontFamily: "DejaVu Serif, Georgia, serif", fontStyle: "italic", fontWeight: 400, fontSize: 240, lineHeight: 1,
              color: "#fff", textShadow: "0 0 50px rgba(0,0,0,.75)", transform: `scale(${sp})`, display: "inline-block",
            }}
          >
            {hook.emphasisWord}
          </span>
        </div>
      ) : null}
      <Caption t={t} words={cw} y={p.captionY.hook} dark />
    </>
  );
};

// ------------------------------------------------------------------ panel grafik layar penuh
const GraphPanel: React.FC<{ zo: number; pan: number; p: RetensiProps; children: React.ReactNode }> = ({ zo, pan, p, children }) => (
  <div style={{ ...zoomGroup(lerp(H / 2, 980, zo), lerp(1, 0.42, zo), H / 2), opacity: 1 - zo }}>
    <div style={{ ...full, background: p.colors.panel, borderRadius: 60 * zo + 1, overflow: "hidden" }}>
      <Thumb src={p.video} X={380} Y={140} w={320} h={400} />
      <Svg>
        <g transform={`translate(${pan} 0)`}>{children}</g>
      </Svg>
    </div>
  </div>
);

const ReelCard: React.FC<{ p: RetensiProps; fn: Curve; end: string; dot: string; zone?: [number, number, number]; tag?: boolean }> = ({ p, fn, end, dot, zone, tag }) => {
  const X = 170, Y = 520, w = 740, h = 920;
  const cx = X + 110, cy = Y + 540, cwid = w - 170, ch = 280;
  return (
    <div style={full}>
      <div style={{ position: "absolute", left: X, top: Y, width: w, height: h, borderRadius: 34, background: "#121216", boxShadow: "0 25px 60px rgba(0,0,0,.35)" }} />
      <div style={{ position: "absolute", left: X + 40, top: Y + 40, fontFamily: "Inter", fontWeight: 700, fontSize: 30, color: "#fff", lineHeight: "40px" }}>{p.cardTitle}</div>
      <Thumb src={p.video} X={X + 250} Y={Y + 120} w={240} h={340} />
      <Svg>
        <Chart X={cx} Y={cy} w={cwid} h={ch} fn={fn} color={p.colors.curve} end={end} dot={dot} zone={zone} scale={0.9} />
        {tag ? <Tag px={cx + cwid * 0.97} py={cy + ch - fn(1) * ch} s={0.7} label={p.payoffLabel} color={p.colors.tag} /> : null}
      </Svg>
    </div>
  );
};

// ------------------------------------------------------------------ Masalah
const ProblemScene: React.FC<SceneProps> = ({ t, p, cw }) => {
  const { beats, colors, scenes } = p;
  const zo = eio(prog(t, beats.problemZoomOut, beats.problemZoomOut + 0.7));
  const d = Math.max(eo(prog(t, scenes.problem + 0.1, beats.curiosityEnd)) * 0.5 + eio(prog(t, beats.cliffAt, beats.cliffAt + 1.2)) * 0.5, 0.02);
  const zone = prog(t, beats.curiosityEnd, beats.cliffAt);
  const pan = Math.min(0, 760 - (150 + 1300 * d));
  return (
    <>
      {zo > 0 ? <GridBg t={t} color={colors.grid} /> : null}
      {zo < 1 ? (
        <GraphPanel zo={zo} pan={pan} p={p}>
          <Chart X={150} Y={820} w={1300} h={700} fn={cliff} color={colors.curve} draw={d} dot={t > beats.cliffAt + 0.5 ? colors.bad : colors.good} zone={[0.5, 0.62, zone]} scale={1.6} end="0:31" />
        </GraphPanel>
      ) : null}
      {zo > 0 ? (
        <div style={{ ...full, opacity: zo }}>
          <ReelCard p={p} fn={cliff} end="0:31" dot={colors.bad} zone={[0.5, 0.62, 1]} />
        </div>
      ) : null}
      <Caption t={t} words={cw} y={zo > 0.5 ? p.captionY.card : p.captionY.graph} dark={zo > 0.5} />
    </>
  );
};

// ------------------------------------------------------------------ Solusi (timeline)
const Timeline: React.FC<{ t: number; p: RetensiProps }> = ({ t, p }) => {
  const X = 90, Y = 400, w = 900, h = 120;
  const enter = eo(prog(t, p.scenes.solution + 0.05, p.scenes.solution + 0.4));
  const ph = p.playhead;
  let pp = ph[0]?.[1] ?? 0;
  for (let i = 0; i < ph.length - 1; i++) if (t > ph[i][0]) pp = lerp(ph[i][1], ph[i + 1][1], eio(prog(t, ph[i][0], ph[i + 1][0])));
  const showPlayhead = ph.length > 0 && t > ph[0][0] - 0.1 && t < p.scenes.payoff - 0.15;
  const ap = back(prog(t, p.rehookArrowAt, p.rehookArrowAt + 0.4));
  const rehook = p.segments.find((s) => s.label.toLowerCase().includes("rehook"));
  const hatch: React.ReactNode[] = [];
  for (let i = -h; i < w; i += 22) hatch.push(<line key={i} x1={X + i} y1={Y + h} x2={X + i + h} y2={Y} stroke="rgba(255,255,255,.06)" strokeWidth={6} />);
  return (
    <Svg>
      <defs>
        <clipPath id="tlclip">
          <rect x={X} y={Y} width={w} height={h} rx={30} />
        </clipPath>
      </defs>
      <g transform={`translate(0 ${(1 - enter) * 60})`} opacity={enter}>
        <rect x={X} y={Y} width={w} height={h} rx={30} fill="#18181b" style={{ filter: "drop-shadow(0 18px 20px rgba(0,0,0,.25))" }} />
        <g clipPath="url(#tlclip)">
          {hatch}
          {p.segments.map(({ label, color, from, to, at }) => {
            const q = eo(prog(t, at, at + 0.45));
            if (q <= 0) return null;
            const sx = X + from * w;
            const ls = label.split("\\n").flatMap((l) => l.split("\n"));
            return (
              <g key={label}>
                <rect x={sx} y={Y} width={(to - from) * w * q} height={h} fill={color} stroke="#18181b" strokeWidth={6} />
                <g opacity={clamp(q * 1.6 - 0.5)}>
                  {ls.map((l, i) => (
                    <text key={i} x={sx + ((to - from) * w) / 2} y={Y + h / 2 + (i - (ls.length - 1) / 2) * 30} fill="#18181b" fontFamily="Inter" fontWeight={800} fontSize={ls.length > 1 ? 25 : 31} textAnchor="middle" dominantBaseline="central">
                      {l}
                    </text>
                  ))}
                </g>
              </g>
            );
          })}
          {showPlayhead ? <rect x={X + pp * w - 3} y={Y - 6} width={6} height={h + 12} fill="#fff" /> : null}
        </g>
        <rect x={X} y={Y} width={w} height={h} rx={30} fill="none" stroke="#0a0a0a" strokeWidth={8} />
        <text x={X} y={Y + h + 26} fill="#9a9a9a" fontFamily="JetBrains Mono, monospace" fontWeight={500} fontSize={26} dominantBaseline="hanging">
          0:00
        </text>
        <text x={X + w} y={Y + h + 26} fill="#9a9a9a" fontFamily="JetBrains Mono, monospace" fontWeight={500} fontSize={26} textAnchor="end" dominantBaseline="hanging">
          0:30
        </text>
        {ap > 0 && rehook ? (
          <g transform={`translate(${X + ((rehook.from + rehook.to) / 2) * w} ${Y - 90 + Math.sin(t * 6) * 5}) scale(${ap})`}>
            <circle r={40} fill={rehook.color} stroke="#18181b" strokeWidth={5} />
            <path d="M0 -18 L0 18 M-14 5 L0 18 L14 5" fill="none" stroke="#18181b" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : null}
      </g>
    </Svg>
  );
};

const SolutionScene: React.FC<SceneProps> = ({ t, p, cw }) => (
  <>
    <div style={{ ...full, height: 960, overflow: "hidden" }}>
      <GridBg t={t} height={960} color={p.colors.grid} />
      <Timeline t={t} p={p} />
    </div>
    <div style={{ position: "absolute", left: 0, top: 956, width: W, height: 8, background: "rgba(0,0,0,.18)" }} />
    <Caption t={t} words={cw} y={p.captionY.split} dark />
  </>
);

// ------------------------------------------------------------------ Payoff
const PayoffScene: React.FC<SceneProps> = ({ t, p, cw }) => {
  const { beats, colors, scenes } = p;
  const zo = eio(prog(t, beats.payoffZoomOut, beats.payoffZoomOut + 0.7));
  const d = Math.max(eo(prog(t, scenes.payoff + 0.1, beats.payoffTagAt)), 0.02);
  // Grafik payoff muat satu layar (tanpa digeser) supaya label sumbu tetap terlihat.
  const pan = 0;
  const CX = 150, CW = 780;
  const [lx, ly] = chartEnd(CX, 820, CW, 700, payoffCurve, d);
  const tp = back(prog(t, beats.payoffTagAt, beats.payoffTagAt + 0.35));
  return (
    <>
      {zo > 0 ? <GridBg t={t} color={colors.grid} /> : null}
      {zo < 1 ? (
        <GraphPanel zo={zo} pan={pan} p={p}>
          <Chart X={CX} Y={820} w={CW} h={700} fn={payoffCurve} color={colors.curve} draw={d} dot={colors.good} scale={1.6} end="0:28" />
          {tp > 0 ? <Tag px={lx} py={ly} s={tp} label={p.payoffLabel} color={colors.tag} /> : null}
        </GraphPanel>
      ) : null}
      {zo > 0 ? (
        <div style={{ ...full, opacity: zo }}>
          <ReelCard p={p} fn={payoffCurve} end="0:28" dot={colors.good} tag />
        </div>
      ) : null}
      <Caption t={t} words={cw} y={zo > 0.5 ? p.captionY.card : p.captionY.graph} dark={zo > 0.5} />
    </>
  );
};

// ------------------------------------------------------------------ komposisi utama
export const RetensiReel: React.FC<RetensiProps> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cw = React.useMemo(() => toCaptionWords(p.words), [p.words]);
  const { scenes } = p;
  const split = t >= scenes.solution && t < scenes.payoff;
  const sp: SceneProps = { t, p, cw };
  return (
    <ConceptContext.Provider value={p.concept}>
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* Footage = lapisan dasar + sumber audio. Di adegan Solusi: potong 1080×960 dari y=420 ke setengah bawah. */}
      <div style={{ ...full, overflow: "hidden", clipPath: split ? "inset(960px 0 0 0)" : undefined }}>
        <MediaVideo src={p.video} style={{ transform: split ? "translateY(540px)" : undefined }} />
      </div>
      {t < scenes.problem ? <HookScene {...sp} /> : t < scenes.solution ? <ProblemScene {...sp} /> : t < scenes.payoff ? <SolutionScene {...sp} /> : <PayoffScene {...sp} />}
      {p.flash ? <Flash t={t} cuts={[scenes.problem, scenes.solution, scenes.payoff]} /> : null}
      <ConceptBadge />
    </AbsoluteFill>
    </ConceptContext.Provider>
  );
};
