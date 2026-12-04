import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, getStaticFiles, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionWord, H, W, back, lerp, prog } from "./lib";

export const full: React.CSSProperties = { position: "absolute", left: 0, top: 0, width: W, height: H };

/** Apakah file ada di folder public/ (footage tidak di-commit, jadi bisa saja belum ada). */
export const hasStaticFile = (path: string) => getStaticFiles().some((f) => f.name === path);

/** Naskah berwaktu untuk placeholder animatik (diisi template dari props). */
export type ConceptInfo = { mode: "konsep" | "final"; lines: { beat?: string; teks: string; arahan?: string; start: number; end: number }[] };
export const ConceptContext = React.createContext<ConceptInfo>({ mode: "final", lines: [] });

/** Pengganti footage selama konsep: menampilkan kalimat naskah yang sedang diucapkan + arahan rekam. */
const Animatic: React.FC<{ src: string; style?: React.CSSProperties; minimal?: boolean }> = ({ src, style, minimal }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const { lines } = React.useContext(ConceptContext);
  const line = lines.find((l) => t >= l.start - 0.2 && t < l.end + 0.4) ?? lines.filter((l) => l.start <= t).pop();
  return (
    <div
      style={{
        ...full,
        ...style,
        background: "radial-gradient(ellipse at 50% 42%, #3b4a3b 0%, #1d241d 70%)",
        overflow: "hidden",
        fontFamily: "Inter",
        color: "#e7f2e7",
      }}
    >
      {/* siluet presenter */}
      <div style={{ position: "absolute", left: 340, top: 560, width: 400, height: 480, borderRadius: "50%", background: "rgba(255,255,255,.10)" }} />
      <div style={{ position: "absolute", left: 160, top: 1040, width: 760, height: 900, borderRadius: "380px 380px 0 0", background: "rgba(255,255,255,.08)" }} />
      {minimal ? null : (
        <>
          <div style={{ position: "absolute", left: 60, top: 540, right: 60, textAlign: "center", fontSize: 30, fontWeight: 800, letterSpacing: 4, opacity: 0.75 }}>
            ANIMATIK · FOOTAGE BELUM DIREKAM
          </div>
          {line ? (
            <div style={{ position: "absolute", left: 80, right: 80, top: 600, textAlign: "center", textShadow: "0 2px 12px rgba(0,0,0,.6)" }}>
              {line.beat ? <div style={{ fontSize: 34, fontWeight: 800, color: "#fcd34d", marginBottom: 14 }}>{line.beat.toUpperCase()}</div> : null}
              <div style={{ fontSize: 44, fontWeight: 600, lineHeight: 1.25, opacity: 0.9 }}>“{line.teks}”</div>
              {line.arahan ? <div style={{ fontSize: 32, fontWeight: 500, marginTop: 18, opacity: 0.65 }}>🎬 {line.arahan}</div> : null}
            </div>
          ) : (
            <div style={{ position: "absolute", left: 80, right: 80, top: 600, textAlign: "center", fontSize: 32, opacity: 0.6 }}>public/{src}</div>
          )}
        </>
      )}
    </div>
  );
};

/**
 * Potong otomatis: video utama (`target`) diganti bagian-bagian rekaman mentah (`sumber`) yang disimpan.
 * Tidak merusak file asli; potongan bisa diubah kapan saja di Studio.
 */
export type CutInfo = { target: string; sumber: string; ranges: { from: number; len: number; at: number }[]; zoom: boolean } | null;
export const CutContext = React.createContext<CutInfo>(null);

const CutVideo: React.FC<{ cut: NonNullable<CutInfo>; muted?: boolean; style?: React.CSSProperties }> = ({ cut, muted, style }) => (
  <>
    {cut.ranges.map((r, i) => {
      const scale = cut.zoom && i % 2 === 1 ? 1.07 : 1;
      return (
        <Sequence key={i} from={r.at} durationInFrames={r.len} layout="none">
          <OffthreadVideo
            src={staticFile(cut.sumber)}
            trimBefore={r.from}
            muted={muted}
            // fade 2 frame di tiap sambungan supaya tidak ada bunyi "klik"
            volume={(f) => interpolate(f, [0, 2, r.len - 2, r.len], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
            style={{ ...full, objectFit: "cover", ...style, transform: `${style?.transform ?? ""} scale(${scale})`, transformOrigin: "50% 35%" }}
          />
        </Sequence>
      );
    })}
  </>
);

/**
 * Video dari public/. Kalau file belum ada (tahap konsep), tampilkan animatik naskah.
 */
export const MediaVideo: React.FC<{ src: string; muted?: boolean; style?: React.CSSProperties }> = ({ src, muted, style }) => {
  const cut = React.useContext(CutContext);
  if (cut && src === cut.target && hasStaticFile(cut.sumber)) return <CutVideo cut={cut} muted={muted} style={style} />;
  if (!hasStaticFile(src)) return <Animatic src={src} style={style} minimal={muted} />;
  return <OffthreadVideo src={staticFile(src)} muted={muted} style={{ ...full, ...style }} />;
};

/** SVG selebar kanvas (koordinat 1080×1920). */
export const Svg: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ ...full, overflow: "visible", ...style }}>
    {children}
  </svg>
);

// ---------------------------------------------------------------- latar grid bergelombang
export const GridBg: React.FC<{ t: number; height?: number; color?: string }> = ({ t, height = H, color = "#f4f3ef" }) => {
  const s = 96;
  const wob = (a: number, b: number) => Math.sin(b * 0.004 + t * 0.7) * 10 + Math.cos(a * 0.003) * 6;
  const paths: string[] = [];
  for (let gx = -s; gx < W + s; gx += s) {
    let d = "";
    for (let gy = 0; gy <= H; gy += 40) d += `${gy ? "L" : "M"}${(gx + wob(gx, gy)).toFixed(1)} ${gy} `;
    paths.push(d);
  }
  for (let gy = -s; gy < H + s; gy += s) {
    let d = "";
    for (let gx = 0; gx <= W; gx += 40) d += `${gx ? "L" : "M"}${gx} ${(gy + wob(gy, gx) * 0.8).toFixed(1)} `;
    paths.push(d);
  }
  return (
    <div style={{ ...full, height, overflow: "hidden", background: color }}>
      <Svg>
        {paths.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="rgba(0,0,0,.075)" strokeWidth={2} />
        ))}
      </Svg>
    </div>
  );
};

// ---------------------------------------------------------------- grafik retensi
export type Curve = (p: number) => number;

export const chartEnd = (X: number, Y: number, w: number, h: number, fn: Curve, draw: number) => [X + draw * w, Y + h - fn(draw) * h];

export const Chart: React.FC<{
  X: number;
  Y: number;
  w: number;
  h: number;
  fn: Curve;
  draw?: number;
  color: string;
  scale?: number;
  end?: string;
  dot?: string | null;
  zone?: [number, number, number];
  axis?: string;
}> = ({ X, Y, w, h, fn, draw = 1, color, scale: sc = 1, end = "0:30", dot, zone, axis = "rgba(255,255,255,.55)" }) => {
  const N = 140;
  const pts: string[] = [];
  for (let i = 0; i <= Math.floor(N * draw); i++) {
    const p = i / N;
    pts.push(`${(X + p * w).toFixed(2)} ${(Y + h - fn(p) * h).toFixed(2)}`);
  }
  const [lx, ly] = chartEnd(X, Y, w, h, fn, draw);
  pts.push(`${lx.toFixed(2)} ${ly.toFixed(2)}`);
  const txt = { fill: axis, fontFamily: "Inter", fontWeight: 500, fontSize: 22 * sc, dominantBaseline: "central" as const };
  return (
    <g>
      {([
        [1, "100%"],
        [0.5, "50%"],
        [0, "0"],
      ] as [number, string][]).map(([v, l]) => {
        const yy = Y + h - v * h;
        return (
          <g key={l}>
            <text x={X - 14 * sc} y={yy} textAnchor="end" {...txt}>
              {l}
            </text>
            <line x1={X} y1={yy} x2={X + w} y2={yy} stroke="rgba(255,255,255,.08)" strokeWidth={2} />
          </g>
        );
      })}
      <text x={X} y={Y + h + 30 * sc} {...txt}>
        0:00
      </text>
      <text x={X + w} y={Y + h + 30 * sc} textAnchor="end" {...txt}>
        {end}
      </text>
      {zone && zone[2] > 0 ? <rect x={X + zone[0] * w} y={Y} width={(zone[1] - zone[0]) * w} height={h} fill={`rgba(239,68,68,${0.18 * zone[2]})`} /> : null}
      <path
        d={"M" + pts.join(" L")}
        fill="none"
        stroke={color}
        strokeWidth={5 * sc}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ filter: `drop-shadow(0 0 ${9 * sc}px ${color})` }}
      />
      {dot ? (
        <g>
          <circle cx={lx} cy={ly} r={13 * sc} fill={dot} stroke="rgba(255,255,255,.9)" strokeWidth={4 * sc} />
          <circle cx={lx} cy={ly} r={4 * sc} fill="rgba(255,255,255,.9)" />
        </g>
      ) : null}
    </g>
  );
};

// ---------------------------------------------------------------- thumbnail presenter (potongan video langsung)
export const Thumb: React.FC<{ src: string; X: number; Y: number; w: number; h: number; faceX?: number; faceY?: number; zoom?: number }> = ({
  src,
  X,
  Y,
  w,
  h,
  faceX = 540,
  faceY = 900,
  zoom = 720,
}) => {
  const sh = (zoom * h) / w;
  const k = w / zoom;
  return (
    <div style={{ position: "absolute", left: X, top: Y, width: w, height: h, borderRadius: 26, overflow: "hidden", background: "#222" }}>
      <MediaVideo
        src={src}
        muted
        style={{ left: -(faceX - zoom / 2) * k, top: -(faceY - sh / 2) * k, width: W * k, height: H * k, maxWidth: "none" }}
      />
    </div>
  );
};

// ---------------------------------------------------------------- label penunjuk (mis. "• Payoff")
export const Tag: React.FC<{ px: number; py: number; s: number; label: string; color: string }> = ({ px, py, s, label, color }) => (
  <g transform={`translate(${px} ${py}) scale(${s})`}>
    <line x1={0} y1={-20} x2={0} y2={-110} stroke={color} strokeWidth={4} strokeDasharray="8 8" />
    <rect x={-110} y={-190} width={220} height={80} rx={40} fill={color} />
    <text x={0} y={-150} fill="#18181b" fontFamily="Inter" fontWeight={800} fontSize={38} textAnchor="middle" dominantBaseline="central">
      {label}
    </text>
  </g>
);

export const Eye: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s * 2 + 8} height={s * 1.2 + 8} viewBox={`${-s - 4} ${-s * 0.6 - 4} ${s * 2 + 8} ${s * 1.2 + 8}`}>
    <ellipse cx={0} cy={0} rx={s} ry={s * 0.6} fill="none" stroke="#fff" strokeWidth={3.5} />
    <circle cx={0} cy={0} r={s * 0.32} fill="#fff" />
  </svg>
);

// ---------------------------------------------------------------- teks per kata (pop)
export const Caption: React.FC<{ t: number; words: CaptionWord[]; y: number; dark?: boolean; size?: number; color?: string }> = ({
  t,
  words,
  y,
  dark = true,
  size = 96,
  color = "#fff",
}) => {
  const w = words.find(([a, b]) => t >= a && t < b);
  if (!w) return null;
  const s = lerp(0.82, 1, back(prog(t, w[0], w[0] + 0.12)));
  const common = { x: 0, y: 0, fontFamily: "Inter", fontWeight: 900, fontSize: size, textAnchor: "middle" as const, dominantBaseline: "central" as const };
  return (
    <Svg>
      <g transform={`translate(${W / 2} ${y}) scale(${s})`}>
        <text
          {...common}
          fill="none"
          stroke={dark ? "rgba(0,0,0,.85)" : "rgba(0,0,0,.6)"}
          strokeWidth={size / 6}
          strokeLinejoin="round"
          style={{ filter: "drop-shadow(0 0 10px rgba(0,0,0,.5))" }}
        >
          {w[2]}
        </text>
        <text {...common} fill={color}>
          {w[2]}
        </text>
      </g>
    </Svg>
  );
};

/** Kilatan putih singkat di pergantian adegan. */
export const Flash: React.FC<{ t: number; cuts: number[]; dur?: number; strength?: number }> = ({ t, cuts, dur = 0.12, strength = 0.35 }) => {
  const f = cuts.map((c) => (t >= c ? 1 - prog(t, c, c + dur) : 0)).reduce((a, b) => Math.max(a, b), 0);
  return f > 0 ? <AbsoluteFill style={{ backgroundColor: `rgba(255,255,255,${f * strength})` }} /> : null;
};

/** Lencana di sudut layar selama mode konsep. */
export const ConceptBadge: React.FC = () => {
  const { mode } = React.useContext(ConceptContext);
  if (mode !== "konsep") return null;
  return (
    <div style={{ position: "absolute", right: 36, top: 36, padding: "10px 22px", borderRadius: 99, background: "rgba(252,211,77,.92)", color: "#18181b", fontFamily: "Inter", fontWeight: 900, fontSize: 28, letterSpacing: 2 }}>
      KONSEP
    </div>
  );
};
