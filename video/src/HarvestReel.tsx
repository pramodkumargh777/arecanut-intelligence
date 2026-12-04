import React from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, Easing, Img, interpolate, random, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { noise2D } from "@remotion/noise";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { FONT } from "./brand";
import { PalmMark } from "./BrandIntro";
import { RANGE_FIG, type HarvestKey } from "./data/shorts/harvestTips";

/**
 * "Harvest and drying mistakes that can cut your price": a premium Kannada short told as a story of two growers
 * (Ramesh rushes, Suresh takes care), 1080×1920 at 30 fps, in the website's dark theme. Scene lengths, the voice and every caption word's timing come from voice/explainer_tts.py, and
 * the pictures are cued to the spoken words (a card lands as its word is said).
 * Layers: scenes (photos with 2.5D parallax, graphics, one focal point per beat) → light leaks at cuts → grain and
 * vignette → brand bar → kinetic captions; sound: music bed under the voice, rain on the cloud beat, effects on cues. Content stays between y 60 and 1620, clear of Shorts overlays.
 */
type Word = { text: string; from: number; to: number; brk: boolean };
type Entry = { key: HarvestKey; frames: number; delay: number; voice: string; voiceFrom?: number; voiceTo?: number; voiceFrames: number; words: Word[] };
export type HarvestProps = { timeline?: Entry[]; transition?: number; music?: string };

export const T = {
  bg: "#0b1511", surface: "#192722", surface2: "#22332b", tint: "#293e30", ink: "#f2f1e8", ink2: "#d3ddd2", muted: "#b3c2b5",
  line: "#3b5144", lineStrong: "#526a5b", brand: "#b6d59d", sap: "#b6d279", word: "#f8f6ee", leaf: "#9fbe88",
  warnBg: "#403522", warnInk: "#f2d198", warnLine: "#806541", badBg: "#432b2b", badInk: "#f2b9ae", badLine: "#81504c", red: "#ef7b6b",
} as const;
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Anek Kannada (Ek Type, OFL): a contemporary editorial Kannada face with true heavy weights, for type and figures. */
export const DISPLAY = `"Anek Kannada", ${FONT}`;
const anekHandle = delayRender("Loading Anek Kannada");
Promise.all([
  new FontFace("Anek Kannada", `url(${staticFile("fonts/anek-kannada-kn.woff2")}) format("woff2")`, { weight: "100 800", stretch: "75% 125%", unicodeRange: "U+0951-0952,U+0964-0965,U+0C80-0CF3,U+1CD0-1CF4,U+200C-200D,U+20B9,U+25CC" }).load(),
  new FontFace("Anek Kannada", `url(${staticFile("fonts/anek-kannada-latin.woff2")}) format("woff2")`, { weight: "100 800", stretch: "75% 125%", unicodeRange: "U+0000-00FF,U+2000-206F,U+2190-2193,U+2212,U+2713,U+2717" }).load(),
]).then((faces) => { faces.forEach((face) => (document.fonts as unknown as Set<FontFace>).add(face)); continueRender(anekHandle); }).catch((err) => cancelRender(err));
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
const img = (name: string) => staticFile(`shorts/harvest/${name}`);

/* ---------- cues and motion ---------- */

/** Frame (from the scene's start) where the n-th word containing `text` begins; `fallback` if it is not spoken. */
const cue = (e: Entry, text: string, fallback = 0, nth = 0) => {
  const hits = e.words.filter((w) => w.text.includes(text));
  return hits[nth] ? e.delay + hits[nth].from : fallback;
};
export const usePop = (at: number, damping = 15, mass = 0.7) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - at, fps, config: { damping, mass } });
};
export const rise = (p: number, by = 50): React.CSSProperties => ({ opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * by}px)` });

/** One earthy, filmic grade for every photo: warm highlights, deep greens, gently lifted blacks. */
export const GRADE = "sepia(.12) saturate(1.14) contrast(1.07) brightness(1.04)";
/** Warm light from the top left and cool green-black from the bottom right, laid over a graded photo. */
export const Wash: React.FC = () => (
  <>
    <AbsoluteFill style={{ background: "linear-gradient(155deg, rgba(255,190,120,.16) 0%, transparent 42%, rgba(6,28,20,.32) 100%)", mixBlendMode: "soft-light" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 30% 18%, rgba(255,214,150,.10), transparent 55%)", mixBlendMode: "screen" }} />
  </>
);
/** Darkens only the top (brand) and bottom (captions) bands, so the middle of a picture keeps its natural light. */
export const Bands: React.FC<{ dim?: number }> = ({ dim = 0.3 }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(8,17,13,${0.45 + dim * 0.4}) 0%, rgba(8,17,13,0) 22%, rgba(8,17,13,${dim * 0.25}) 55%, rgba(8,17,13,${0.62 + dim * 0.3}) 100%)` }} />
);

/**
 * A photo filling the frame with a slow push-in and drift (Ken Burns). `dof` adds a shallow-focus look: a blurred copy
 * of the picture shows only towards the edges, so the eye settles on the middle like a macro lens.
 */
export const Photo: React.FC<{ src: string; dur: number; from?: number; to?: number; x?: number; y?: number; dim?: number; dof?: boolean; style?: React.CSSProperties }> = ({ src, dur, from = 1.06, to = 1.16, x = 0, y = 0, dim = 0.3, dof = false, style }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, dur], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const s = from + (to - from) * p;
  const pic = (extra: React.CSSProperties) => <Img src={src} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `${50 + x}% ${50 + y}%`, transform: `scale(${s}) translate(${x * p * -0.6}px, ${y * p * -0.6}px)`, filter: GRADE, ...extra }} />;
  return (
    <AbsoluteFill style={{ overflow: "hidden", ...style }}>
      {pic({})}
      {dof && pic({ filter: `${GRADE} blur(14px)`, WebkitMaskImage: "radial-gradient(ellipse 58% 46% at 50% 50%, transparent 55%, #000 100%)", maskImage: "radial-gradient(ellipse 58% 46% at 50% 50%, transparent 55%, #000 100%)" })}
      <Wash />
      <Bands dim={dim} />
    </AbsoluteFill>
  );
};

/** A photo as two depth layers (ml/parallax_layers.py): the far layer slightly soft (shallow focus), the near one sharp and drifting further. */
export const Parallax: React.FC<{ name: string; dur: number; dim?: number; dir?: 1 | -1; push?: number }> = ({ name, dur, dim = 0.3, dir = 1, push = 0.08 }) => {
  const f = useCurrentFrame();
  const e = Easing.inOut(Easing.sin)(interpolate(f, [0, dur], [0, 1], clamp));
  const layer = (t: string, blur = 0): React.CSSProperties => ({ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: t, filter: blur ? `${GRADE} blur(${blur}px)` : GRADE });
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Img src={img(`px/${name}-bg.jpg`)} style={layer(`scale(${1.08 + push * 0.4 * e}) translateX(${dir * (-12 + 24 * e)}px)`, 2.5)} />
      <Img src={img(`px/${name}-fg.png`)} style={layer(`scale(${1.1 + push * e}) translate(${dir * (-40 + 80 * e)}px, ${14 - 28 * e}px)`)} />
      <Wash />
      <Bands dim={dim} />
    </AbsoluteFill>
  );
};

/** Where the current scene starts in the whole reel, so cuts inside it can land on the music's beat. */
export const SceneStart = React.createContext(0);
const BEAT = 18; // 100 BPM at 30 fps
/** A cut at scene frame `at`, moved onto the nearest beat when one is within 6 frames (else left on the word). */
export const useSnap = () => {
  const start = React.useContext(SceneStart);
  return (at: number) => { const g = start + at, b = Math.round(g / BEAT) * BEAT; return Math.abs(b - g) <= 6 ? b - start : at; };
};

/** Cross-fades between pictures at given frames (each picture its own element). */
export const Cuts: React.FC<{ at: number[]; children: React.ReactNode[]; fadeFor?: number }> = ({ at, children, fadeFor = 4 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      {children.map((child, i) => {
        const start = at[i], end = at[i + 1] ?? Infinity;
        if (f < start - fadeFor || f > end + fadeFor) return null;
        const o = i === 0 ? 1 : interpolate(f, [start - fadeFor, start], [0, 1], clamp);
        return <AbsoluteFill key={i} style={{ opacity: o }}><Sequence from={Math.max(0, start - fadeFor)} layout="none">{child}</Sequence></AbsoluteFill>;
      })}
    </AbsoluteFill>
  );
};

/** Rain: falling streaks over the frame, heavier as `amount` rises, with an occasional lightning flash. */
const Rain: React.FC<{ amount: number; flashAt?: number }> = ({ amount, flashAt = -100 }) => {
  const f = useCurrentFrame();
  const drops = Array.from({ length: Math.round(140 * amount) }, (_, i) => {
    const speed = 38 + random(`s${i}`) * 30, len = 50 + random(`l${i}`) * 80;
    const x = random(`x${i}`) * 1240 - 80, y0 = random(`y${i}`) * 2200;
    const y = ((y0 + f * speed) % 2300) - 200;
    return <line key={i} x1={x} y1={y} x2={x - len * 0.18} y2={y + len * 1.4} stroke={`rgba(225,236,245,${0.12 + random(`o${i}`) * 0.14})`} strokeWidth={1 + random(`w${i}`) * 1.2} strokeLinecap="round" />;
  });
  const flash = interpolate(f, [flashAt, flashAt + 2, flashAt + 5, flashAt + 7, flashAt + 16], [0, 0.55, 0.12, 0.35, 0], clamp);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: `rgba(14,24,34,${0.35 * amount})` }} />
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, filter: "blur(0.8px)" }}>{drops}</svg>
      <AbsoluteFill style={{ background: "rgba(225,235,255,1)", opacity: flash, mixBlendMode: "screen" }} />
    </AbsoluteFill>
  );
};

/** A warm light sweep across a cut. */
export const LightLeak: React.FC<{ seed: number }> = ({ seed }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, 30], [0, 1], clamp);
  const o = interpolate(f, [0, 8, 18, 30], [0, 0.5, 0.35, 0], clamp);
  const x = -300 + 1700 * p + noise2D("lx", seed, 0) * 120;
  const y = 700 + noise2D("ly", seed, 1) * 500;
  const hue = seed % 2 ? "255,176,96" : "255,138,84";
  return (
    <AbsoluteFill style={{ opacity: o, mixBlendMode: "screen", pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: x - 700, top: y - 900, width: 1400, height: 1800, background: `radial-gradient(ellipse, rgba(${hue},.85), rgba(${hue},.22) 40%, transparent 70%)`, filter: "blur(30px)" }} />
    </AbsoluteFill>
  );
};

/** Film grain and a soft vignette over the whole frame. */
export const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, opacity: 0.07, mixBlendMode: "overlay" }}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={Math.floor(f / 2) % 50} /></filter>
        <rect width="1080" height="1920" filter="url(#grain)" />
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, transparent 62%, rgba(0,0,0,.34) 100%)" }} />
    </AbsoluteFill>
  );
};

/* ---------- graphic pieces ---------- */

export const glass: React.CSSProperties = { background: "rgba(25,39,34,.78)", border: `3px solid rgba(182,213,157,.22)`, borderRadius: 34, backdropFilter: "blur(18px)", boxShadow: "0 30px 80px rgba(0,0,0,.45)" };

const Kicker: React.FC<{ children: React.ReactNode; tone?: "warn" | "good" | "bad"; p: number }> = ({ children, tone = "warn", p }) => {
  const c = tone === "warn" ? [T.warnBg, T.warnInk, T.warnLine] : tone === "bad" ? [T.badBg, T.badInk, T.badLine] : [T.tint, T.brand, T.lineStrong];
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 14, padding: "12px 28px", borderRadius: 999, background: c[0], color: c[1], border: `3px solid ${c[2]}`, fontSize: 40, fontWeight: 800, ...rise(p, 30) }}>{children}</span>;
};

/** Simple line icons (24-unit grid, like the site's lucide icons). */
const ICON: Record<string, string> = {
  alert: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  scale: "M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0L5 7Zm14 0-3 7a3 3 0 0 0 6 0l-3-7Z",
  drop: "M12 2.7s-6 6.4-6 11.3a6 6 0 0 0 12 0c0-4.9-6-11.3-6-11.3Z",
  palette: "M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.5 3.3A2 2 0 0 1 12 22ZM7.5 10.5h.01M12 7.5h.01M16.5 10.5h.01",
  bug: "M8 6a4 4 0 0 1 8 0M7 10h10v5a5 5 0 0 1-10 0v-5ZM3 13h4M17 13h4M4 7l3 3M20 7l-3 3M4 19l3-2M20 19l-3-2",
  check: "M20 6 9 17l-5-5",
  x: "M18 6 6 18M6 6l12 12",
  spread: "M3 12h18M3 6h18M3 18h18",
  turn: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
  sack: "M8 4h8l-1 3a7 7 0 0 1 5 7v3a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-3a7 7 0 0 1 5-7L8 4Z",
  chat: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z",
  share: "M4 12v8h16v-8M16 6l-4-4-4 4M12 2v14",
  sort: "M3 6h7M3 12h11M3 18h15M18 3v12l3-3m-3 3-3-3",
  cloud: "M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9ZM8 22l1-2M12 22l1-2M16 22l1-2",
  sun: "M12 4V2M12 22v-2M4.9 4.9 3.5 3.5M20.5 20.5l-1.4-1.4M4 12H2M22 12h-2M4.9 19.1l-1.4 1.4M20.5 3.5l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
};
export const Icon: React.FC<{ name: keyof typeof ICON | string; size?: number; color?: string; width?: number }> = ({ name, size = 44, color = "currentColor", width = 2.2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><path d={ICON[name]} /></svg>
);

/* ---------- editorial graphics ---------- */

type SceneProps = { e: Entry };

/** Gentle continuous float, so a graphic that has landed keeps breathing while the voice finishes. */
export const useFloat = (seed: string, amp = 6) => {
  const f = useCurrentFrame();
  return { transform: `translate(${noise2D(seed, f / 90, 0) * amp * 0.6}px, ${noise2D(seed, 0, f / 80) * amp}px)` };
};
export const shadow = "0 4px 0 rgba(0,0,0,.35), 0 0 34px rgba(0,0,0,.7), 0 0 10px rgba(0,0,0,.6)";

/** Bold kinetic type: each word rises out of a mask, a few frames apart; words in `hl` take the accent colour. */
export const Kinetic: React.FC<{ text: string; at: number; size: number; color?: string; hl?: string[]; hlColor?: string; stagger?: number; align?: "left" | "center"; times?: number[]; underline?: { word: string; at: number } }> = ({ text, at, size, color = T.word, hl = [], hlColor = T.sap, stagger = 3, align = "left", times, underline }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: align === "center" ? "center" : "flex-start", gap: `0 ${size * 0.28}px`, lineHeight: 1.16 }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: f - (times?.[i] ?? at + i * stagger), fps: 30, config: { damping: 16, mass: 0.6 } });
        return (
          // Masked below only: Kannada vowel signs reach well above the line, so the top is never clipped.
          <span key={i} style={{ display: "inline-block", clipPath: "inset(-70% -20% -22% -20%)", paddingBottom: size * 0.12 }}>
            <span style={{ position: "relative", display: "inline-block", fontSize: size, fontWeight: 800, letterSpacing: "-0.01em", color: hl.includes(w) ? hlColor : color, textShadow: shadow, transform: `translateY(${(1 - p) * 110}%)`, opacity: Math.min(1, p * 2) }}>{w}
              {underline?.word === w && <span style={{ position: "absolute", left: 0, right: 0, bottom: -size * 0.02, height: size * 0.08, borderRadius: size, background: hl.includes(w) ? hlColor : T.sap, transformOrigin: "left", transform: `scaleX(${interpolate(f, [underline.at, underline.at + 12], [0, 1], { ...clamp, easing: ease })})`, boxShadow: "0 0 20px rgba(239,123,107,.6)" }} />}
            </span>
          </span>
        );
      })}
    </div>
  );
};

/** Documentary lower third: a thin accent bar, the name in bold, a short note under it. */
const LowerThird: React.FC<{ name: string; note: string; color: string; at?: number }> = ({ name, note, color, at = 4 }) => {
  const f = useCurrentFrame();
  const bar = interpolate(f, [at, at + 10], [0, 1], { ...clamp, easing: ease });
  const txt = spring({ frame: f - at - 5, fps: 30, config: { damping: 16, mass: 0.6 } });
  return (
    <div style={{ position: "absolute", left: 70, top: 1130, display: "flex", gap: 22, alignItems: "stretch" }}>
      <div style={{ width: 8, borderRadius: 4, background: color, transform: `scaleY(${bar})`, transformOrigin: "top" }} />
      <div style={{ display: "grid", overflow: "hidden" }}>
        <span style={{ fontSize: 76, fontWeight: 900, color: T.word, textShadow: shadow, transform: `translateX(${(1 - txt) * -60}px)`, opacity: txt }}>{name}</span>
        <span style={{ fontSize: 40, fontWeight: 800, color, textShadow: shadow, transform: `translateX(${(1 - txt) * -40}px)`, opacity: txt }}>{note}</span>
      </div>
    </div>
  );
};

/** A callout drawn onto the photo: a ring round the thing, a leader line, and a short label. */
export const Callout: React.FC<{ at: number; x: number; y: number; r?: number; lx: number; ly: number; label: string; color?: string }> = ({ at, x, y, r = 70, lx, ly, label, color = T.sap }) => {
  const f = useCurrentFrame();
  const ring = interpolate(f, [at, at + 14], [0, 1], { ...clamp, easing: ease });
  const line = interpolate(f, [at + 8, at + 20], [0, 1], { ...clamp, easing: ease });
  const txt = spring({ frame: f - at - 16, fps: 30, config: { damping: 15, mass: 0.6 } });
  const ang = Math.atan2(ly - y, lx - x), sx = x + Math.cos(ang) * r, sy = y + Math.sin(ang) * r;
  const left = lx < x;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }}>
        <circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={5} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ring} transform={`rotate(-90 ${x} ${y})`} />
        <line x1={sx} y1={sy} x2={sx + (lx - sx) * line} y2={sy + (ly - sy) * line} stroke={color} strokeWidth={4} strokeLinecap="round" />
        <circle cx={lx} cy={ly} r={7 * line} fill={color} />
      </svg>
      <span style={{ position: "absolute", top: ly - 52, ...(left ? { right: 1080 - lx + 18 } : { left: lx + 18 }), fontSize: 64, fontWeight: 900, color: T.word, textShadow: shadow, whiteSpace: "nowrap", opacity: txt, transform: `translateY(${(1 - txt) * 20}px)` }}>{label}</span>
    </AbsoluteFill>
  );
};

/** Dryness from ಹಸಿ (wet) to ಒಣ (dry) as a thin line, no box and no numbers: it shows the idea, not a standard. */
const DryLine: React.FC<{ value: number; p: number; status: string; good: boolean }> = ({ value, p, status, good }) => (
  <div style={{ position: "absolute", left: 90, right: 90, top: 1080, ...rise(p, 30) }}>
    <div style={{ fontSize: 58, fontWeight: 900, color: good ? T.sap : T.red, textShadow: shadow, marginBottom: 22 }}>{status}</div>
    <div style={{ position: "relative", height: 8, borderRadius: 4, background: "rgba(248,246,238,.28)" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${value * 100}%`, borderRadius: 4, background: good ? T.sap : T.red, boxShadow: `0 0 18px ${good ? "rgba(182,210,121,.7)" : "rgba(239,123,107,.7)"}` }} />
      <div style={{ position: "absolute", left: `${value * 100}%`, top: -11, width: 30, height: 30, marginLeft: -15, borderRadius: 15, background: T.word, boxShadow: "0 0 14px rgba(0,0,0,.6)" }} />
    </div>
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16, fontSize: 38, fontWeight: 800, color: T.ink2, textShadow: shadow }}><span>ಹಸಿ</span><span>ಒಣ</span></div>
  </div>
);

/** A shot list: each picture from its cue (snapped to the beat) to the next, with a 3-frame dissolve between. */
export type Shot = { at: number; node: (dur: number) => React.ReactNode };
export const Shots: React.FC<{ shots: Shot[]; total: number }> = ({ shots, total }) => {
  const snap = useSnap();
  const at = shots.map((s, i) => (i === 0 ? 0 : snap(s.at)));
  return <Cuts at={at} fadeFor={3}>{shots.map((s, i) => <React.Fragment key={i}>{s.node((at[i + 1] ?? total) - at[i] + 6)}</React.Fragment>)}</Cuts>;
};

/** The two growers of the story: portrait and colour (Ramesh warning red, Suresh brand lime). */
const WHO = { ramesh: { name: "ರಮೇಶ", photo: "av-ramesh.jpg", ring: T.red }, suresh: { name: "ಸುರೇಶ", photo: "av-suresh.jpg", ring: T.sap } } as const;

/* ---------- scenes ---------- */

/** Hook: a white snap and a fast punch-in on spoiled nuts in a grower's hand; the claim, large and central, word by word with the voice. */
const Hook: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  const tPrice = cue(e, "ಬೆಲೆ", 50), tFall = cue(e, "ಕುಸಿ", 70);
  const punch = interpolate(f, [0, 18], [1.4, 1.08], { ...clamp, easing: Easing.out(Easing.exp) });
  const snap = interpolate(f, [0, 5], [0.85, 0], clamp);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${punch})` }}>
        <Photo src={img("p38.jpg")} dur={e.frames} from={1} to={1.12} y={-10} dof dim={0.35} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, transparent 30%, rgba(8,17,13,.55) 55%, rgba(8,17,13,.25) 80%)" }} />
      <div style={{ position: "absolute", top: 640, left: 60, right: 60 }}>
        {/* Each word rises as the voice says it, so picture and voice never run apart. */}
        <Kinetic text="ಅರ್ಧ ಒಣಗಿದ ಅಡಿಕೆ" at={1} size={150} times={[cue(e, "ಅರ್ಧ", 1) - 2, cue(e, "ಒಣಗಿದ", 10) - 2, cue(e, "ಅಡಿಕೆ", 22) - 2]} />
        <div style={{ height: 20 }} />
        <Kinetic text="ಬೆಲೆ ಕುಸಿತ!" at={tPrice - 3} size={170} times={[tPrice - 3, tFall - 2]} hl={["ಕುಸಿತ!"]} hlColor={T.red} underline={{ word: "ಕುಸಿತ!", at: tFall + 4 }} />
      </div>
      <AbsoluteFill style={{ background: "#fff", opacity: snap }} />
    </AbsoluteFill>
  );
};

/** Setup: a sunrise garden; then Ramesh above, Suresh below, as they are named; then the healthy crop. */
const Setup: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  const tR = cue(e, "ರಮೇಶ", 60), tS = cue(e, "ಸುರೇಶ", 80), tCrop = cue(e, "ಇಬ್ಬರಿಗೂ", 120);
  const snap = useSnap();
  const split = interpolate(f, [snap(tR) - 2, snap(tR) + 10], [0, 1], { ...clamp, easing: ease });
  const second = interpolate(f, [Math.min(tS - 4, snap(tR) + 6), Math.min(tS + 8, snap(tR) + 18)], [0, 1], { ...clamp, easing: ease });
  const half = (top: boolean, src: string, x: number, name: string, color: string, p: number): React.ReactNode => (
    <div style={{ position: "absolute", left: 0, right: 0, top: top ? 0 : 960, height: 960, overflow: "hidden", clipPath: top ? `inset(0 ${100 - p * 100}% 0 0)` : `inset(0 0 0 ${100 - p * 100}%)` }}>
      <Photo src={img(src)} dur={e.frames} from={1.25} to={1.32} x={x} y={-30} dim={0.15} />
      <div style={{ position: "absolute", left: 70, [top ? "bottom" : "top"]: top ? 60 : 200, display: "flex", gap: 18, alignItems: "center" }}>
        <div style={{ width: 8, height: 80, borderRadius: 4, background: color }} />
        <span style={{ fontSize: 96, fontWeight: 900, color: T.word, textShadow: shadow }}>{name}</span>
      </div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: T.bg }}>
      <Shots total={e.frames} shots={[
        { at: 0, node: (d) => <Parallax name="sunrise" dur={d} dim={0.2} push={0.12} /> },
        { at: tR - 2, node: () => <AbsoluteFill style={{ background: T.bg }}>{half(true, "p39.jpg", 22, "ರಮೇಶ", T.red, split)}{half(false, "p40.jpg", 2, "ಸುರೇಶ", T.sap, second)}
          <div style={{ position: "absolute", left: 0, right: 0, top: 956, height: 8, background: T.sap, transform: `scaleX(${split})` }} /></AbsoluteFill> },
        { at: tCrop - 2, node: (d) => <Photo src={img("yield.jpg")} dur={d} from={1.02} to={1.12} x={-6} dim={0.15} /> },
      ]} />
      {f < tR && <div style={{ position: "absolute", top: 640, left: 50, right: 50 }}>
        <Kinetic text="ಒಂದೇ ಊರು." at={cue(e, "ಒಂದೇ", 4) - 2} size={128} align="center" />
        <Kinetic text="ಒಂದೇ ಸೀಸನ್." at={cue(e, "ಸೀಸನ್", 24) - 8} size={128} align="center" hl={["ಸೀಸನ್."]} />
        <div style={{ marginTop: 30, textAlign: "center", fontSize: 32, fontWeight: 700, color: T.ink2, textShadow: shadow }}>ಉದಾಹರಣೆಯ ಕಥೆ</div>
      </div>}
      {f >= tCrop && <div style={{ position: "absolute", top: 300, left: 64, right: 64 }}><Kinetic text="ಇಬ್ಬರಿಗೂ ಒಳ್ಳೆಯ ಫಸಲು" at={tCrop + 2} size={116} hl={["ಫಸಲು"]} /></div>}
    </AbsoluteFill>
  );
};

/** Rush: Ramesh in a hurry; a tender bunch, a ripe nut and an in-between one, then all of them in one heap. */
const Rush: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  const tT = cue(e, "ಎಳೆ", 40), tR = cue(e, "ಬಲಿತ", 55), tM = cue(e, "ಮಧ್ಯಂತರ", 70), tAll = cue(e, "ಎಲ್ಲಾ", 90), tDry = cue(e, "ಒಣಗಿಸಿದ", 160);
  return (
    <AbsoluteFill>
      <Shots total={e.frames} shots={[
        { at: 0, node: (d) => <Photo src={img("px/yard.jpg")} dur={d} from={1.04} to={1.12} x={4} dim={0.2} /> },
        { at: tT - 2, node: (d) => <Photo src={img("green-bunch.jpg")} dur={d} from={1.3} to={1.4} x={4} y={6} dof dim={0.15} /> },
        { at: tR - 2, node: (d) => <Photo src={img("ripe-macro.jpg")} dur={d} from={1.15} to={1.25} x={-14} dof dim={0.15} /> },
        { at: tM - 2, node: (d) => <Photo src={img("mixed-stages.jpg")} dur={d} from={1.6} to={1.7} x={-4} y={-6} dof dim={0.15} /> },
        { at: tAll - 2, node: (d) => <Photo src={img("mixed-stages.jpg")} dur={d} from={1.05} to={1.12} dim={0.2} /> },
        { at: tDry - 2, node: (d) => <Photo src={img("tin-drying.jpg")} dur={d} from={1.1} to={1.2} x={8} dim={0.2} /> },
      ]} />
      {f < tT && <LowerThird name="ರಮೇಶ" note="ಅವಸರ" color={T.red} />}
      {f >= tT && f < tR && <Callout at={tT + 2} x={560} y={900} r={150} lx={300} ly={1200} label="ಎಳೆ" />}
      {f >= tR && f < tM && <Callout at={tR + 2} x={540} y={930} r={210} lx={760} ly={1260} label="ಬಲಿತ" />}
      {f >= tM && f < tAll && <Callout at={tM + 2} x={540} y={960} r={140} lx={300} ly={1240} label="ಮಧ್ಯಂತರ" color={T.warnInk} />}
      {f >= tAll && <div style={{ position: "absolute", top: 300, left: 64, right: 64 }}><Kinetic text="ಎಲ್ಲಾ ಒಟ್ಟಿಗೆ ✗" at={tAll + 2} size={130} hl={["✗"]} hlColor={T.red} /></div>}
    </AbsoluteFill>
  );
};

/** Cloud: mist over the gardens; Ramesh bags it half-dry; inside the sack, the colour goes and mould sets in. */
const Cloud: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  const tBag = cue(e, "ಚೀಲ", 60), tEarly = cue(e, "ಮುಂಚೆನೇ", 40), tColour = cue(e, "ಬಣ್ಣ", 120), tMould = cue(e, "ಬೂಷ್ಟು", 160);
  const rain = interpolate(f, [0, 30], [0.25, 0.8], clamp) * interpolate(f, [tColour - 6, tColour], [1, 0], clamp);
  const dry = interpolate(f, [tEarly - 30, tEarly], [0.2, 0.48], clamp);
  return (
    <AbsoluteFill>
      <Shots total={e.frames} shots={[
        { at: 0, node: (d) => <Parallax name="mist" dur={d} dim={0.3} push={0.14} /> },
        { at: tEarly - 4, node: (d) => <Photo src={img("px/yard.jpg")} dur={d} from={1.04} to={1.12} x={-4} dim={0.35} /> },
        { at: tColour - 2, node: (d) => <Photo src={img("p42.jpg")} dur={d} from={1.3} to={1.42} dof dim={0.15} style={{ filter: "saturate(.85)" }} /> },
      ]} />
      <Rain amount={rain} flashAt={tBag + 2} />
      {f < tEarly - 4 && <div style={{ position: "absolute", top: 300, left: 64, right: 64 }}><Kinetic text="ಮೋಡ ಕಟ್ಟಿತು…" at={4} size={130} /></div>}
      {f >= tEarly - 4 && f < tColour - 2 && <DryLine value={dry} p={interpolate(f, [tEarly - 4, tEarly + 8], [0, 1], clamp)} status={f >= tBag ? "ಅರ್ಧ ಒಣಗಿದಾಗಲೇ ಚೀಲಕ್ಕೆ!" : "ಇನ್ನೂ ಹಸಿ…"} good={false} />}
      {f >= tColour - 2 && <Callout at={tColour + 2} x={330} y={760} r={130} lx={620} ly={560} label="ಬಣ್ಣ ಕೆಟ್ಟಿತು" color={T.red} />}
      {f >= tMould - 4 && <Callout at={tMould} x={760} y={1080} r={120} lx={420} ly={1250} label="ಬೂಷ್ಟು" color={T.red} />}
    </AbsoluteFill>
  );
};

/** Careful: Suresh in his tunnel; one step at a time, each with its own shot; the line fills to dry. */
const Careful: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  const tSort = cue(e, "ವಿಂಗಡಣೆ", 20), tSpread = cue(e, "ಸಮವಾಗಿ", 60), tTurn = cue(e, "ತಿರುವಿ", 90), tDone = cue(e, "ಪೂರ್ತಿ", 120);
  const steps: [number, string][] = [[tSort, "ವಿಂಗಡಣೆ"], [tSpread, "ಸಮವಾಗಿ ಹರಡಿ"], [tTurn, "ಆಗಾಗ ತಿರುವಿ"]];
  const now = steps.reduce((k, s, i) => (f >= s[0] - 2 ? i : k), -1);
  const dry = interpolate(f, [tDone - 4, tDone + 30], [0.5, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  return (
    <AbsoluteFill>
      <Shots total={e.frames} shots={[
        { at: 0, node: (d) => <Photo src={img("px/tunnel.jpg")} dur={d} from={1.04} to={1.12} x={4} y={-22} dim={0.2} /> },
        { at: tSort - 2, node: (d) => <Photo src={img("p43.jpg")} dur={d} from={1.15} to={1.25} y={-4} dof dim={0.15} /> },
        { at: tSpread - 2, node: (d) => <Photo src={img("even-spread.jpg")} dur={d} from={1.12} to={1.2} x={-6} dim={0.2} /> },
        { at: tTurn - 2, node: (d) => <Photo src={img("px/tunnel.jpg")} dur={d} from={1.04} to={1.12} x={-4} y={-22} dim={0.2} /> },
        { at: tDone - 2, node: (d) => <Photo src={img("p43.jpg")} dur={d} from={1.35} to={1.45} x={6} y={-12} dof dim={0.2} /> },
      ]} />
      {f < tSort && <LowerThird name="ಸುರೇಶ" note="ತಾಳ್ಮೆ" color={T.sap} />}
      {now >= 0 && f < tDone - 2 && <div key={now} style={{ position: "absolute", top: 300, left: 64, right: 64 }}>
        <div style={{ fontSize: 56, fontWeight: 900, color: T.sap, textShadow: shadow, opacity: interpolate(f, [steps[now][0], steps[now][0] + 6], [0, 1], clamp) }}>0{now + 1}</div>
        <Kinetic text={steps[now][1]} at={steps[now][0]} size={124} />
      </div>}
      {f >= tDone - 2 && <DryLine value={dry} p={interpolate(f, [tDone - 2, tDone + 10], [0, 1], clamp)} status={dry > 0.97 ? "ಪೂರ್ತಿ ಒಣಗಿದೆ ✓" : "ಒಣಗುತ್ತಿದೆ…"} good />}
    </AbsoluteFill>
  );
};

/** Market: two lots, two bids, as type over a macro of nuts; then the real min–max of one branch on one day. */
const Market: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  const tS = cue(e, "ಸುರೇಶನ", 10), tR = cue(e, "ರಮೇಶನ", 60), tReal = cue(e, "ಶಿವಮೊಗ್ಗದಲ್ಲಿ", 110), tGap = cue(e, "ಹತ್ತು", 170);
  const lift = interpolate(f, [tReal - 8, tReal + 10], [0, 1], { ...clamp, easing: ease });
  const grow = interpolate(f, [tReal + 4, tReal + 34], [0, 1], { ...clamp, easing: ease });
  const real = interpolate(f, [tReal - 4, tReal + 8], [0, 1], clamp);
  const title = spring({ frame: f - 2, fps: 30, config: { damping: 15, mass: 0.7 } });
  const gap = spring({ frame: f - tGap + 2, fps: 30, config: { damping: 14, mass: 0.7 } });
  const minV = Math.round(RANGE_FIG.min + (RANGE_FIG.avg - RANGE_FIG.min) * (1 - grow)), maxV = Math.round(RANGE_FIG.avg + (RANGE_FIG.max - RANGE_FIG.avg) * grow);
  const row = (who: keyof typeof WHO, at: number, good: boolean) => {
    const p = spring({ frame: f - at + 2, fps: 30, config: { damping: 15, mass: 0.7 } });
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 28, opacity: Math.min(1, p * 1.5), transform: `translateX(${(1 - p) * -80}px)` }}>
        <div style={{ width: 190, height: 190, borderRadius: 95, overflow: "hidden", border: `7px solid ${WHO[who].ring}`, flex: "none" }}><Img src={img(WHO[who].photo)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
        <div style={{ display: "grid" }}>
          <span style={{ fontSize: 86, fontWeight: 900, color: T.word, textShadow: shadow }}>{WHO[who].name}</span>
          <span style={{ fontSize: 72, fontWeight: 900, color: good ? T.sap : T.red, textShadow: shadow }}>{good ? "↑ ಒಳ್ಳೆ ಬಿಡ್" : "↓ ಕಡಿಮೆ ಬಿಡ್"}</span>
        </div>
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ background: T.bg }}>
      <Photo src={img("nut-carpet.jpg")} dur={e.frames} from={1.1} to={1.25} dim={0.6} style={{ filter: "blur(3px) brightness(.55)" }} />
      <div style={{ position: "absolute", top: 230, left: 70, right: 70, opacity: Math.min(1, title * 1.5) * (1 - lift), transform: `translateY(${(1 - title) * 30}px)` }}>
        <span style={{ fontSize: 104, fontWeight: 900, color: T.word, textShadow: shadow }}>ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ…</span>
      </div>
      {/* The example story stops where the real quotation starts: the avatars leave so they are never shown beside a real rate. */}
      <div style={{ position: "absolute", top: 420, left: 70, right: 70, display: "grid", gap: 70, transformOrigin: "0 0", transform: `translateY(${-230 * lift}px) scale(${1 - 0.5 * lift})`, opacity: 1 - lift }}>
        {row("suresh", tS, true)}
        {row("ramesh", tR, false)}
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, top: 560, opacity: real, transform: `translateY(${(1 - real) * 40}px)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34, fontWeight: 800, color: T.ink2, textShadow: shadow }}>
          <span style={{ padding: "2px 14px", borderRadius: 8, border: "3px solid #8db6f0", color: "#8db6f0", fontSize: 28, fontWeight: 900 }}>{RANGE_FIG.source}</span>
          {RANGE_FIG.branch} · {RANGE_FIG.variety} · {RANGE_FIG.date}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 34, fontSize: 108, fontWeight: 900, fontVariantNumeric: "tabular-nums", textShadow: shadow }}>
          <span style={{ color: T.badInk }}>₹{minV.toLocaleString("en-IN")}</span><span style={{ color: T.sap }}>₹{maxV.toLocaleString("en-IN")}</span>
        </div>
        <div style={{ position: "relative", marginTop: 20, height: 8, borderRadius: 4, background: "rgba(248,246,238,.25)" }}>
          <div style={{ position: "absolute", left: `${50 - 50 * grow}%`, right: `${50 - 50 * grow}%`, top: 0, bottom: 0, borderRadius: 4, background: `linear-gradient(90deg, ${T.red}, ${T.warnInk}, ${T.sap})` }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, fontSize: 36, fontWeight: 800, color: T.ink2, textShadow: shadow }}><span>ಕನಿಷ್ಠ</span><span>ಗರಿಷ್ಠ</span></div>
        <div style={{ marginTop: 56, textAlign: "center", opacity: Math.min(1, gap * 1.4), transform: `scale(${0.8 + 0.2 * gap})` }}>
          <div style={{ fontSize: 170, fontWeight: 900, color: T.warnInk, textShadow: shadow, fontVariantNumeric: "tabular-nums" }}>₹{(RANGE_FIG.max - RANGE_FIG.min).toLocaleString("en-IN")}</div>
          <div style={{ fontSize: 56, fontWeight: 800, color: T.word, textShadow: shadow }}>ಒಂದೇ ಶಾಖೆ, ಒಂದೇ ದಿನದ ವ್ಯತ್ಯಾಸ</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Lesson: two numbered lines with thin rules over the garden, each ticked as it is said. */
const Lesson: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  const rows: [string, string, number][] = [["01", "ಕಾಯಿ ವಿಂಗಡಿಸಿ", cue(e, "ವಿಂಗಡಿಸಿ", 30)], ["02", "ಪೂರ್ತಿ ಒಣಗಿದ ಮೇಲೆಯೇ ಚೀಲ ತುಂಬಿ", cue(e, "ಪೂರ್ತಿ", 70)]];
  const note = interpolate(f, [rows[1][2] + 30, rows[1][2] + 42], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: T.bg }}>
      <Parallax name="garden" dur={e.frames} dim={0.75} push={0.1} />
      <AbsoluteFill style={{ background: "rgba(8,17,13,.45)" }} />
      <div style={{ position: "absolute", top: 400, left: 60, right: 60 }}>
        <Kinetic text="ಪಾಠ ಎರಡೇ" at={2} size={140} hl={["ಎರಡೇ"]} />
        <div style={{ marginTop: 80, display: "grid", gap: 80 }}>
          {rows.map(([n, title, at]) => {
            const rule = interpolate(f, [at - 4, at + 12], [0, 1], { ...clamp, easing: ease });
            const tick = interpolate(f, [at + 10, at + 22], [0, 1], { ...clamp, easing: ease });
            return (
              <div key={n}>
                <div style={{ height: 4, background: T.sap, transform: `scaleX(${rule})`, transformOrigin: "left", marginBottom: 24, opacity: 0.8 }} />
                <div style={{ display: "flex", alignItems: "flex-start", gap: 30 }}>
                  <span style={{ fontSize: 64, fontWeight: 900, color: T.sap, textShadow: shadow, opacity: rule, minWidth: 100 }}>{n}</span>
                  <div style={{ flex: 1 }}><Kinetic text={title} at={at - 2} size={96} /></div>
                  <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke={T.sap} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", marginTop: 10 }}><path d="M20 6 9 17l-5-5" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tick} /></svg>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ position: "absolute", top: 1310, left: 0, right: 0, textAlign: "center", fontSize: 34, fontWeight: 700, color: T.ink2, textShadow: shadow, opacity: note }}>ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ ಮಾತ್ರ · ಮಾರಾಟದ ಸಲಹೆ ಅಲ್ಲ</div>
    </AbsoluteFill>
  );
};

/** Product: the live site on a phone, then one real rate card full size with its min–max ringed (readable on a phone). */
const Product: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  // One callout only: the caption carries the address here, and the end card shows it again.
  const tRange = cue(e, "ಕನಿಷ್ಠ", 40);
  const pIn = usePop(0, 16, 0.9);
  const zoom = interpolate(f, [tRange - 10, tRange + 8], [0, 1], { ...clamp, easing: ease });
  const scroll = interpolate(f, [4, tRange - 6], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const ring = interpolate(f, [tRange + 6, tRange + 20], [0, 1], { ...clamp, easing: ease });
  const tilt = interpolate(f, [0, tRange], [10, 2], clamp);
  return (
    <AbsoluteFill style={{ background: T.bg }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%, rgba(182,210,121,.18), transparent 60%)" }} />
      <div style={{ position: "absolute", left: "50%", top: 300, width: 600, height: 1060, marginLeft: -300, borderRadius: 72, padding: 18, background: "linear-gradient(160deg,#2b3a34,#0e1814)", boxShadow: "0 60px 120px rgba(0,0,0,.6), inset 0 0 0 3px rgba(255,255,255,.08)", opacity: Math.min(1, pIn * 1.4) * (1 - zoom), transform: `perspective(1600px) rotateY(${tilt}deg) translateY(${(1 - pIn) * 120}px) scale(${1 + 0.5 * zoom})` }}>
        <div style={{ width: "100%", height: "100%", borderRadius: 56, overflow: "hidden", position: "relative", background: T.bg }}>
          {/* Scrolls down to the Shivamogga card (at 1905 px of the 5980 px screenshot) before the zoom takes over. */}
          <Img src={img("site-home.png")} style={{ position: "absolute", left: 0, top: 0, width: "100%", transform: `translateY(${-scroll * 27}%)` }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: 45, right: 45, top: 700, opacity: zoom, transform: `scale(${(0.55 + 0.45 * zoom) * interpolate(f, [tRange + 8, e.frames], [1, 1.05], clamp)})` }}>
        <div style={{ position: "relative", borderRadius: 28, overflow: "hidden", boxShadow: "0 50px 120px rgba(0,0,0,.65)" }}>
          <Img src={img("site-card.png")} style={{ display: "block", width: "100%" }} />
          {/* The card's min–max line: x 600–970, y 178–224 of the 990×270 crop. */}
          <div style={{ position: "absolute", left: `${(592 / 990) * 100}%`, width: `${(386 / 990) * 100}%`, top: `${(170 / 270) * 100}%`, height: `${(62 / 270) * 100}%`, borderRadius: 14, border: `5px solid ${T.sap}`, boxShadow: `0 0 ${30 * ring}px rgba(182,210,121,.8)`, opacity: ring, transform: `scale(${1.2 - 0.2 * ring})` }} />
        </div>
        <div style={{ marginTop: 28, display: "flex", justifyContent: "flex-end", paddingRight: 30, opacity: ring }}>
          <span style={{ fontSize: 48, fontWeight: 900, color: T.sap, textShadow: "0 4px 20px rgba(0,0,0,.6)" }}>↑ ಕನಿಷ್ಠ – ಗರಿಷ್ಠ</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** End: a two-choice question (one tap to answer) and "your town?", kept small so the grower behind stays in view. */
const Cta: React.FC<SceneProps> = ({ e }) => {
  const f = useCurrentFrame();
  const pQ = usePop(cue(e, "ದೊಡ್ಡ", 8) - 6), pA = usePop(cue(e, "ಮಳೆ", 40) - 4), pB = usePop(cue(e, "ಜಾಗನಾ", 70) - 6), pTown = usePop(cue(e, "ಊರಿನ", 120) - 6);
  const brand = usePop(e.frames - 62, 16, 0.9);
  const dots = [0, 1, 2].map((i) => 0.35 + 0.65 * Math.abs(Math.sin((f - i * 5) / 7)));
  const fl = useFloat("opts", 5);
  const opt = (icon: string, title: string, p: number, letter: string) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 20, padding: "18px 44px 18px 18px", borderRadius: 999, background: "rgba(16,27,23,.78)", border: `3px solid ${T.lineStrong}`, opacity: Math.min(1, p * 1.4), transform: `scale(${0.75 + 0.25 * p})` }}>
      <span style={{ display: "grid", placeItems: "center", width: 90, height: 90, borderRadius: 45, background: T.tint, color: T.sap, fontSize: 42, fontWeight: 900 }}>{letter}</span>
      <Icon name={icon} size={62} color={T.sap} /><span style={{ fontSize: 62, fontWeight: 900, color: T.word }}>{title}</span>
    </span>
  );
  return (
    <AbsoluteFill>
      <Photo src={img("px/farmer.jpg")} dur={e.frames} from={1.1} to={1.03} dim={0.22} />
      <div style={{ position: "absolute", top: 250, left: 0, right: 0, textAlign: "center", fontSize: 86, fontWeight: 900, color: T.word, textShadow: "0 6px 30px rgba(0,0,0,.8)", ...rise(pQ, 40), opacity: Math.min(1, pQ * 1.5) * (1 - brand) }}>ನಿಮ್ಮ ಕಡೆ ದೊಡ್ಡ ತೊಂದರೆ?</div>
      <div style={{ position: "absolute", top: 400, left: 40, right: 40, display: "grid", justifyItems: "center", gap: 24, ...fl, opacity: 1 - brand }}>
        {opt("cloud", "ಮಳೆ · ಮೋಡ", pA, "A")}
        {opt("sun", "ಒಣಗಿಸೋ ಜಾಗ", pB, "B")}
      </div>
      <div style={{ position: "absolute", top: 1170, left: 0, right: 0, display: "flex", justifyContent: "center", ...rise(pTown, 30), opacity: Math.min(1, pTown * 1.5) * (1 - brand) }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 16, padding: "16px 34px", borderRadius: "40px 40px 40px 10px", background: T.sap, color: "#10251a", fontSize: 46, fontWeight: 900 }}>
          <Icon name="pin" size={44} width={2.6} />ನಿಮ್ಮ ಊರು? ಕಾಮೆಂಟ್ ಮಾಡಿ
          <span style={{ display: "flex", gap: 8, marginLeft: 4 }}>{dots.map((o, i) => <span key={i} style={{ width: 12, height: 12, borderRadius: 6, background: "#10251a", opacity: o }} />)}</span>
        </span>
      </div>
      <AbsoluteFill style={{ background: "rgba(11,21,17,.78)", opacity: brand }} />
      <div style={{ position: "absolute", top: 700, left: 0, right: 0, display: "grid", justifyItems: "center", gap: 16, opacity: brand, transform: `translateY(${(1 - brand) * 40}px)` }}>
        <span style={{ display: "flex", alignItems: "center", gap: 20 }}><PalmMark size={120} progress={1} /><span style={{ fontSize: 90, fontWeight: 900, color: T.word }}>ಅಡಿಕೆ <span style={{ color: T.sap }}>ನಾಡಿ</span></span></span>
        <span style={{ fontSize: 48, fontWeight: 800, color: T.ink2 }}>adikenaadi.com</span>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- chrome: brand bar and captions ---------- */

/** The brand and a thin progress line: nothing else up top, so each beat has one thing to look at. */
const TopBar: React.FC<{ progress: number }> = ({ progress }) => (
  <div style={{ position: "absolute", top: 70, left: 60, right: 60 }}>
    <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <PalmMark size={56} progress={1} />
      <span style={{ fontSize: 40, fontWeight: 800, color: T.word, textShadow: "0 2px 16px rgba(0,0,0,.6)" }}>ಅಡಿಕೆ <span style={{ color: T.sap }}>ನಾಡಿ</span></span>
    </span>
    <div style={{ marginTop: 16, height: 6, borderRadius: 3, background: "rgba(59,81,68,.7)", overflow: "hidden" }}>
      <div style={{ width: `${progress * 100}%`, height: "100%", background: T.sap, borderRadius: 3 }} />
    </div>
  </div>
);

/** Kinetic captions: two or three words at a time, no box, a strong shadow; the word being said is lit. */
export type Phrase = { words: { text: string; from: number; to: number }[]; start: number; end: number; scene: number };
export function phrases(timeline: Entry[], starts: number[]): Phrase[] {
  const out: Phrase[] = [];
  timeline.forEach((e, i) => {
    let cur: Phrase["words"] = [];
    const flush = () => { if (cur.length) out.push({ words: cur, start: cur[0].from, end: cur[cur.length - 1].to + 8, scene: i }); cur = []; };
    for (const w of e.words) {
      const abs = { text: w.text, from: starts[i] + e.delay + w.from, to: starts[i] + e.delay + w.to };
      const len = cur.reduce((a, x) => a + x.text.length + 1, 0) + w.text.length;
      if (cur.length && (len > 22 || cur.length >= 3)) flush();
      cur.push(abs);
      if (w.brk) flush();
    }
    flush();
  });
  // A lone word joins the phrase before it (same scene, still short), else the one after; never across a scene cut.
  const chars = (p: Phrase) => p.words.reduce((a, w) => a + w.text.length + 1, 0);
  for (let k = 0; k < out.length; k++) {
    if (out[k].words.length !== 1) continue;
    const prev = out[k - 1], next = out[k + 1];
    if (prev && prev.scene === out[k].scene && prev.words.length <= 3 && chars(prev) + chars(out[k]) <= 30 && out[k].start - prev.end < 20) {
      prev.words.push(...out[k].words); prev.end = out[k].end; out.splice(k, 1); k--;
    } else if (next && next.scene === out[k].scene && next.words.length <= 3 && chars(next) + chars(out[k]) <= 30 && next.start - out[k].end < 20) {
      next.words.unshift(...out[k].words); next.start = out[k].start; out.splice(k, 1); k--;
    }
  }
  for (let k = 0; k < out.length - 1; k++) out[k].end = Math.min(out[k].end + 10, out[k + 1].start);
  return out;
}
export const Captions: React.FC<{ list: Phrase[] }> = ({ list }) => {
  const f = useCurrentFrame();
  const ph = list.find((p) => f >= p.start - 2 && f < p.end);
  if (!ph) return null;
  const inP = spring({ frame: f - (ph.start - 2), fps: 30, config: { damping: 14, mass: 0.6 } });
  return (
    <div style={{ position: "absolute", top: 1400, left: 40, right: 40, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 22px", opacity: Math.min(1, inP * 1.5), transform: `translateY(${(1 - inP) * 24}px) scale(${0.92 + 0.08 * inP})` }}>
      {ph.words.map((w, k) => {
        const active = f >= w.from && f < w.to + 2;
        const said = f >= w.from;
        return <span key={k} style={{ fontSize: 78, fontWeight: 900, lineHeight: 1.25, color: active ? T.sap : said ? T.word : "rgba(248,246,238,.55)", textShadow: "0 4px 0 rgba(0,0,0,.55), 0 0 30px rgba(0,0,0,.85), 0 0 8px rgba(0,0,0,.9)", transform: `scale(${active ? 1.06 : 1})` }}>{w.text}</span>;
      })}
    </div>
  );
};

/* ---------- composition ---------- */

// Slides and wipes, not cross-fades: two photos never sit on top of each other for half a second.
const PRESENTATIONS = [() => slide({ direction: "from-right" }), () => wipe({ direction: "from-left" }), () => slide({ direction: "from-bottom" }), () => wipe({ direction: "from-right" }), () => slide({ direction: "from-right" }), () => wipe({ direction: "from-bottom" }), () => slide({ direction: "from-bottom" }), () => wipe({ direction: "from-left" })];

export const harvestFrames = (p: HarvestProps) => {
  const tl = p.timeline ?? [];
  if (!tl.length) return 300;
  return tl.reduce((a, s) => a + s.frames, 0) - (p.transition ?? 16) * (tl.length - 1);
};
const startsOf = (tl: Entry[], tr: number) => tl.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + tl[i - 1].frames - tr], []);

export const HarvestReel: React.FC<HarvestProps> = ({ timeline = [], transition = 16, music }) => {
  const f = useCurrentFrame();
  const starts = startsOf(timeline, transition);
  const caps = React.useMemo(() => phrases(timeline, starts), [timeline]);
  const total = harvestFrames({ timeline, transition });

  // Music sits under the voice and comes up in the breaths between lines and over the end card.
  const spans = timeline.map((e, i) => [starts[i] + e.delay + (e.words[0]?.from ?? 0), starts[i] + e.delay + (e.words[e.words.length - 1]?.to ?? e.voiceFrames)] as const);
  const musicLevel = (fr: number) => {
    const gap = Math.min(...spans.map(([a, b]) => (fr < a ? a - fr : fr > b ? fr - b : 0)));
    return (0.13 + 0.15 * Math.min(1, gap / 14)) * interpolate(fr, [0, 8, total - 40, total], [0, 1, 1, 0], clamp);
  };

  // Effects: only a soft whoosh on each scene change and a chime as each lesson line is ticked, well under the voice.
  const sfx: { at: number; src: string; vol: number }[] = [];
  timeline.forEach((e, i) => {
    const s = starts[i];
    if (i > 0) sfx.push({ at: s - 2, src: "sfx/whoosh.wav", vol: 0.5 });
    const add = (text: string, src: string, vol: number, shift = 0) => { const t = cue(e, text, -1); if (t >= 0) sfx.push({ at: s + t + shift, src, vol }); };
    if (e.key === "lesson") { add("ವಿಂಗಡಿಸಿ", "sfx/chime.wav", 0.6, 10); add("ಪೂರ್ತಿ", "sfx/chime.wav", 0.6, 10); }
    if (e.key === "cta") sfx.push({ at: s + e.frames - 60, src: "sfx/chime.wav", vol: 0.6 });
  });
  // Rain under the cloud scene: in with the clouds, out as the story turns to Suresh.
  const ci = timeline.findIndex((e) => e.key === "cloud");
  const rainFrom = ci >= 0 ? starts[ci] + cue(timeline[ci], "ಮೋಡ", 0) - 10 : -1;
  const rainLen = ci >= 0 ? 105 : 0; // about 3.5 s: the clouds, not the whole scene

  const body = (e: Entry) => {
    const p = { e };
    switch (e.key) {
      case "hook": return <Hook {...p} />;
      case "setup": return <Setup {...p} />;
      case "rush": return <Rush {...p} />;
      case "cloud": return <Cloud {...p} />;
      case "careful": return <Careful {...p} />;
      case "market": return <Market {...p} />;
      case "lesson": return <Lesson {...p} />;
      case "product": return <Product {...p} />;
      case "cta": return <Cta {...p} />;
    }
  };

  return (
    <AbsoluteFill style={{ fontFamily: DISPLAY, color: T.ink, background: T.bg }}>
      <TransitionSeries>
        {timeline.flatMap((e, i) => {
          const items = [<TransitionSeries.Sequence key={e.key} durationInFrames={e.frames}><SceneStart.Provider value={starts[i]}>{body(e)}</SceneStart.Provider></TransitionSeries.Sequence>];
          if (i < timeline.length - 1) {
            items.push(<TransitionSeries.Transition key={`${e.key}-t`} presentation={PRESENTATIONS[i % PRESENTATIONS.length]() as never}
              timing={linearTiming({ durationInFrames: transition, easing: Easing.inOut(Easing.cubic) })} />);
          }
          return items;
        })}
      </TransitionSeries>
      {starts.slice(1).map((s, i) => <Sequence key={`leak-${i}`} from={s - 8} durationInFrames={30}><LightLeak seed={i + 1} /></Sequence>)}
      <Grain />
      <TopBar progress={total ? f / total : 0} />
      <Captions list={caps} />
      {music && <Audio src={staticFile(music)} volume={(fr) => musicLevel(fr)} />}
      {rainFrom >= 0 && <Sequence from={rainFrom} durationInFrames={rainLen}><Audio src={staticFile("sfx/rain.wav")} volume={(fr) => 0.08 * interpolate(fr, [0, 20, rainLen - 40, rainLen], [0, 1, 1, 0], clamp)} /></Sequence>}
      {timeline.map((e, i) => (
        <Sequence key={`v-${e.key}`} from={starts[i] + e.delay} durationInFrames={e.voiceFrames}>
          <Audio src={staticFile(e.voice)} trimBefore={e.voiceFrom} trimAfter={e.voiceTo} />
        </Sequence>
      ))}
      {/* Effects sit well under the voice: about a third of their old level, faded in over 4 frames and out over 20, and
          no hard hits (a hit becomes a soft whoosh). */}
      {sfx.map((s, k) => <Sequence key={`s-${k}`} from={Math.max(0, s.at)} durationInFrames={45}><Audio src={staticFile(s.src.replace("hit.wav", "whoosh.wav"))} volume={(fr) => s.vol * 0.18 * interpolate(fr, [0, 6, 22, 45], [0, 1, 1, 0], clamp)} /></Sequence>)}
    </AbsoluteFill>
  );
};
