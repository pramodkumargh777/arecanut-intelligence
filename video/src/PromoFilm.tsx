import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { PalmMark } from "./BrandIntro";
import {
  Captions, clamp, DISPLAY, ease, Grain, Icon, Kinetic, LightLeak, Parallax, Photo, phrases, rise, SceneStart, shadow, Shots, T, useFloat, usePop,
} from "./HarvestReel";
import type { RatesData } from "./data/rates";
import type { FilmKey } from "./data/shorts/promoFilm";

/**
 * The brand promo as a short documentary film (1080×1920, 30 fps), in Kannada or English, in the harvest short's
 * look: graded Malnad photos with slow push-ins, the live website's own cards lifted out at full size, real rates of
 * the day, kinetic type and word-timed captions. Scene lengths, the voice and every caption word come from the voice
 * step (voice/sarvam_explainer.py for Kannada, voice/explainer_tts.py for English; scripts/promo-film.sh).
 * Website cards: public/shorts/promo/card-<name>-<lang>.png, phone screens: site-<page>-<lang>.png (live captures).
 * Content stays between y 60 and 1620, clear of the Shorts and Reels overlays.
 */
type Word = { text: string; from: number; to: number; brk: boolean };
type Entry = { key: FilmKey; frames: number; delay: number; voice: string; voiceFrom?: number; voiceTo?: number; voiceFrames: number; words: Word[] };
type Lang = "kn" | "en";
export type PromoFilmProps = { timeline?: Entry[]; transition?: number; music?: string; lang?: Lang; data?: RatesData };

const pic = (name: string) => staticFile(`shorts/harvest/${name}`);
const site = (name: string, lang: Lang) => staticFile(`shorts/promo/${name}-${lang}.png`);

/** Frame (from the scene's start) where the n-th word containing `text` begins; `fallback` if it is not spoken. */
const cue = (e: Entry, text: string | string[], fallback = 0) => {
  for (const t of Array.isArray(text) ? text : [text]) {
    const hit = e.words.find((w) => w.text.toLowerCase().includes(t.toLowerCase()));
    if (hit) return e.delay + hit.from;
  }
  return fallback;
};

const MONTHS = {
  kn: ["ಜನವರಿ", "ಫೆಬ್ರವರಿ", "ಮಾರ್ಚ್", "ಏಪ್ರಿಲ್", "ಮೇ", "ಜೂನ್", "ಜುಲೈ", "ಆಗಸ್ಟ್", "ಸೆಪ್ಟೆಂಬರ್", "ಅಕ್ಟೋಬರ್", "ನವೆಂಬರ್", "ಡಿಸೆಂಬರ್"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
const date = (iso: string, l: Lang) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[l][m - 1]} ${y}`; };
const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const S = {
  kn: {
    brand: ["ಅಡಿಕೆ", "ನಾಡಿ"], hook: "ಇಂದಿನ ಧಾರಣೆ ಎಷ್ಟು?", calls: "10 ಕರೆ", groups: "ವಾಟ್ಸಾಪ್ ಗುಂಪುಗಳು", noMore: "ಇನ್ನು ಬೇಡ.",
    bubbles: ["ರಾಶಿ ಎಷ್ಟು?", "ಶಿರಸಿ ರೇಟ್?", "ಚಾಲಿ ಏನಾಯ್ತು?", "ಸಾಗರದಲ್ಲಿ?", "ಇವತ್ತಿನ ದರ?", "ಯಾರಾದ್ರೂ ಹೇಳಿ"],
    tagline: ["ಬೆಳೆಗಾರರಿಗಾಗಿ", "·", "ಕನ್ನಡದಲ್ಲೇ"], tagSub: "ಅಡಿಕೆ ಮಾರುಕಟ್ಟೆಯ ಪೂರ್ತಿ ಚಿತ್ರಣ",
    oneplace: "ಒಂದೇ ಕಡೆ", withDate: "ದಿನಾಂಕ ಸಮೇತ", yourTown: "ನಿಮ್ಮ ಊರು", townName: "ಶಿರಸಿ",
    arrivals: "ಎಷ್ಟು ಅಡಿಕೆ ಬಂತು", trendHead: "ಏರಿಳಿತ", trendSub: "ಒಂದೇ ನೋಟಕ್ಕೆ", compareHead: "ಪಕ್ಕಪಕ್ಕ ಹೋಲಿಸಿ",
    sell: "ಮಾರಬೇಕಾ?", wait: "ಕಾಯಬೇಕಾ?", decide: "ನಿರ್ಧಾರ ನಿಮ್ಮದು", past: "ಹಿಂದಿನ ವರ್ಷಗಳ ದತ್ತಾಂಶ",
    askHead: "ಕನ್ನಡದಲ್ಲೇ ಕೇಳಿ", question: "ಶಿರಸಿಯಲ್ಲಿ ರಾಶಿ ಎಷ್ಟು ನಡೀತಿದೆ?", answer: (v: string, d: string) => `TSS ಶಿರಸಿ ರಾಶಿ: ಸರಾಸರಿ ${v}, ${d} ವರದಿ.`,
    source: "ಮೂಲ", example: "ಉದಾಹರಣೆ", placeholder: "ದರ, ಬೆಳೆ ಅಥವಾ ಹವಾಮಾನದ ಬಗ್ಗೆ ಕೇಳಿ…",
    trust: [["ಮೂಲ", "ಪ್ರತಿ ದರಕ್ಕೂ"], ["ದಿನಾಂಕ", "ಪ್ರತಿ ದರಕ್ಕೂ"]] as [string, string][], trustFoot: "ಪ್ರಕಟಿತ ದರಗಳು ಮಾತ್ರ · ಯಾವುದೂ ಊಹೆ ಅಲ್ಲ",
    before: "ಮಾರುವ ಮುನ್ನ", share: "ಬೆಳೆಗಾರರಿಗೂ ಶೇರ್ ಮಾಡಿ", disclaimer: "ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ ಮಾತ್ರ, ಹಣಕಾಸು ಸಲಹೆ ಅಲ್ಲ.",
    cues: { phone: "ಫೋನ್", groups: "ವಾಟ್ಸಾಪ್", noMore: ["ಇನ್ನು", "ಬೇಡ"], brand: "ನಾಡಿ", tag: "ಬೆಳೆಗಾರರಿಗಾಗಿ", whole: "ಪೂರ್ತಿ", every: "ಎಲ್ಲಾ", date: "ದಿನಾಂಕ", one: "ಒಂದೇ",
      town: "ಊರಿನ", arrivals: ["ಎಷ್ಟು", "ಅಡಿಕೆ"], chart: "ಚಾರ್ಟ್", up: "ಏರಿದೆಯಾ", down: "ಇಳಿದಿದೆಯಾ", side: "ಪಕ್ಕಪಕ್ಕ", sell: "ಮಾರಬೇಕಾ", wait: "ಕಾಯಬೇಕಾ", past: "ಹಿಂದಿನ", decide: "ನಿರ್ಧರಿಸಿ",
      ask: "ಕೇಳಿ", answer: "ಉತ್ತರ", src: "ಮೂಲ", trust1: "ಮೂಲ", trust2: "ದಿನಾಂಕ", trust3: "ನಂಬಬಹುದು", url: "adikenaadi", share: "ಶೇರ್" },
  },
  en: {
    brand: ["Areca", "Pulse"], hook: "Today's rate?", calls: "10 calls", groups: "WhatsApp groups", noMore: "Not anymore.",
    bubbles: ["Rashi rate?", "Sirsi today?", "Chali price?", "What about Sagar?", "Any update?", "Someone tell me"],
    tagline: ["For", "growers", "·", "made", "simple"], tagSub: "The whole arecanut market",
    oneplace: "In one place", withDate: "With its date", yourTown: "Your town", townName: "Sirsi",
    arrivals: "How much arrived", trendHead: "Rising or falling?", trendSub: "At a glance", compareHead: "Side by side",
    sell: "Sell now?", wait: "Or wait?", decide: "You decide", past: "Data from past years",
    askHead: "Just ask", question: "What's Rashi at Sirsi today?", answer: (v: string, d: string) => `TSS Sirsi Rashi: average ${v}, report of ${d}.`,
    source: "Source", example: "Example", placeholder: "Ask about rates, crops or weather…",
    trust: [["Source", "on every rate"], ["Date", "on every rate"]] as [string, string][], trustFoot: "Published rates only · nothing guessed",
    before: "Before you sell", share: "Share with growers", disclaimer: "Market information only, not financial advice.",
    cues: { phone: "phone", groups: "WhatsApp", noMore: ["Not", "anymore"], brand: "Pulse", tag: "whole", whole: "growers", every: "Every", date: "date", one: "one",
      town: "town", arrivals: ["much", "arecanut"], chart: "chart", up: "rising", down: "falling", side: "side", sell: "Sell", wait: "wait", past: "past", decide: "decide",
      ask: "Ask", answer: "answer", src: "source", trust1: "source", trust2: "date", trust3: "trust", url: "adikenaadi", share: "share" },
  },
};
type Copy = (typeof S)["kn"];
type SceneProps = { e: Entry; s: Copy; lang: Lang; data?: RatesData };

/* ---------- shared pieces ---------- */

/**
 * One of the website's own cards, lifted off the page: it rises and settles out of a slight 3D tilt, then keeps a slow
 * drift. `reveal` (0–1) wipes it in from the left behind a glowing edge, like a chart being drawn.
 */
const SiteCard: React.FC<{ src: string; at: number; width?: number; top: number; reveal?: number; children?: React.ReactNode; out?: number; crop?: { ratio: number; keep: number } }> = ({ src, at, width = 960, top, reveal = 1, children, out = 0, crop }) => {
  const f = useCurrentFrame();
  const p = spring({ frame: f - at, fps: 30, config: { damping: 18, mass: 0.9 } });
  const drift = interpolate(f, [at, at + 240], [1, 1.035], clamp);
  const fl = useFloat(src, 4);
  return (
    <div style={{ position: "absolute", left: (1080 - width) / 2, top, width, opacity: Math.min(1, p * 1.6) * (1 - out), ...fl }}>
      <div style={{ transform: `perspective(1800px) rotateX(${(1 - p) * 16}deg) translateY(${(1 - p) * 140 - out * 60}px) scale(${(0.9 + 0.1 * p) * drift})`, transformOrigin: "50% 0%" }}>
        <div style={{ position: "relative", borderRadius: 34, overflow: "hidden", boxShadow: "0 50px 120px rgba(0,0,0,.65), 0 0 0 3px rgba(182,213,157,.16)", clipPath: reveal < 1 ? `inset(0 ${(1 - reveal) * 100}% 0 0)` : undefined, ...(crop ? { height: width * crop.ratio * crop.keep } : {}) }}>
          <Img src={src} style={{ display: "block", width: "100%" }} />
          {/* A soft sheen passes over the card once it lands. */}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(105deg, transparent 35%, rgba(255,255,255,.10) 50%, transparent 65%)", transform: `translateX(${interpolate(f, [at + 10, at + 40], [-120, 120], clamp)}%)` }} />
          {children}
        </div>
        {reveal > 0 && reveal < 1 && <div style={{ position: "absolute", top: 0, bottom: 0, left: `${reveal * 100}%`, width: 6, marginLeft: -3, background: T.sap, boxShadow: `0 0 30px 8px rgba(182,210,121,.6)` }} />}
      </div>
    </div>
  );
};

/** A glowing ring drawn round part of a card (box in % of the card). */
const Ring: React.FC<{ at: number; x: number; y: number; w: number; h: number }> = ({ at, x, y, w, h }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [at, at + 12], [0, 1], { ...clamp, easing: ease });
  return <div style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, borderRadius: 18, border: `5px solid ${T.sap}`, boxShadow: `0 0 ${34 * p}px rgba(182,210,121,.8), inset 0 0 ${20 * p}px rgba(182,210,121,.25)`, opacity: p, transform: `scale(${1.25 - 0.25 * p})` }} />;
};

/** A phone showing a live page of the site, scrolling slowly. */
const Phone: React.FC<{ src: string; at: number; scrollTo?: number; dur: number; out?: number; tilt?: number }> = ({ src, at, scrollTo = 0, dur, out = 0, tilt = 8 }) => {
  const f = useCurrentFrame();
  const p = spring({ frame: f - at, fps: 30, config: { damping: 17, mass: 0.9 } });
  const scroll = interpolate(f, [at + 14, dur], [0, scrollTo], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const t = interpolate(f, [at, dur], [tilt, tilt * 0.2], clamp);
  return (
    <div style={{ position: "absolute", left: "50%", top: 300, width: 600, height: 1060, marginLeft: -300, borderRadius: 72, padding: 18, background: "linear-gradient(160deg,#2b3a34,#0e1814)", boxShadow: "0 60px 120px rgba(0,0,0,.6), inset 0 0 0 3px rgba(255,255,255,.08)", opacity: Math.min(1, p * 1.4) * (1 - out), transform: `perspective(1600px) rotateY(${t}deg) translateY(${(1 - p) * 160}px) scale(${1 + 0.35 * out})` }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 56, overflow: "hidden", position: "relative", background: T.bg }}>
        <Img src={src} style={{ position: "absolute", left: 0, top: 0, width: "100%", transform: `translateY(${-scroll}px)` }} />
      </div>
    </div>
  );
};

/** A small pill naming a source (co-operative or market data). */
const Chip: React.FC<{ label: string; p: number; color?: string }> = ({ label, p, color = T.sap }) => (
  <span style={{ display: "inline-flex", alignItems: "center", padding: "12px 28px", borderRadius: 999, background: "rgba(16,27,23,.82)", border: `3px solid ${color}`, color, fontSize: 44, fontWeight: 800, letterSpacing: "0.02em", opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 30}px) scale(${0.8 + 0.2 * p})`, boxShadow: "0 14px 40px rgba(0,0,0,.45)" }}>{label}</span>
);

const Dim: React.FC<{ o?: number }> = ({ o = 0.45 }) => <AbsoluteFill style={{ background: `rgba(8,17,13,${o})` }} />;

/* ---------- scenes ---------- */

/** Hook: a grower on the drying yard; questions pile up round him as calls and group messages, then sweep away. */
const Hook: React.FC<SceneProps> = ({ e, s }) => {
  const f = useCurrentFrame();
  const tPhone = cue(e, s.cues.phone, 40), tGroups = cue(e, s.cues.groups, 60), tNo = cue(e, s.cues.noMore[0], 100), tNo2 = cue(e, s.cues.noMore[1], tNo + 20);
  const sweep = interpolate(f, [tNo - 4, tNo + 10], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const punch = interpolate(f, [0, 18], [1.3, 1.06], { ...clamp, easing: Easing.out(Easing.exp) });
  const snap = interpolate(f, [0, 5], [0.8, 0], clamp);
  const spots = [[70, 670, -4], [560, 740, 3], [110, 870, 2], [560, 960, -3], [80, 1080, -2], [520, 1170, 4]];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${punch})` }}><Photo src={pic("px/farmer.jpg")} dur={e.frames} from={1} to={1.1} y={-8} dof dim={0.35} /></AbsoluteFill>
      <AbsoluteFill style={{ background: "rgba(8,17,13,.25)" }} />
      <div style={{ position: "absolute", top: 290, left: 60, right: 60 }}>
        <Kinetic text={s.hook} at={2} size={132} hl={[s.hook.split(" ").slice(-1)[0]]} />
      </div>
      {/* The questions: each bubble pops on as the calls and groups are named, and all fly off on "not anymore". */}
      {s.bubbles.map((b, i) => {
        const at = (i < 3 ? tPhone : tGroups) + (i % 3) * 5;
        const p = spring({ frame: f - at, fps: 30, config: { damping: 13, mass: 0.6 } });
        const [x, y, r] = spots[i];
        const dir = x < 400 ? -1 : 1;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, display: "inline-flex", alignItems: "center", gap: 14, padding: "18px 30px", borderRadius: i < 3 ? 999 : "34px 34px 34px 8px", background: i < 3 ? "rgba(22,36,30,.88)" : "rgba(28,48,38,.9)", border: `3px solid ${i < 3 ? "rgba(239,123,107,.55)" : "rgba(182,213,157,.35)"}`, color: T.word, fontSize: 46, fontWeight: 800, whiteSpace: "nowrap", boxShadow: "0 18px 50px rgba(0,0,0,.5)", opacity: Math.min(1, p * 1.5) * (1 - sweep), transform: `translate(${dir * sweep * 700}px, ${-sweep * 120}px) rotate(${r + dir * sweep * 20}deg) scale(${0.6 + 0.4 * p})`, filter: `blur(${sweep * 8}px)` }}>
            <Icon name={i < 3 ? "phone" : "chat"} size={44} color={i < 3 ? T.red : T.sap} />{b}
          </div>
        );
      })}
      {f >= tNo - 2 && <div style={{ position: "absolute", top: 760, left: 60, right: 60 }}><Kinetic text={s.noMore} at={tNo} size={150} align="center" color={T.sap} times={[tNo - 2, tNo2 - 2]} underline={{ word: s.noMore.split(" ").slice(-1)[0], at: tNo2 + 6 }} /></div>}
      <AbsoluteFill style={{ background: "#fff", opacity: snap }} />
    </AbsoluteFill>
  );
};

/** Logo: palms in the morning mist; the palm mark draws, the name lands, a pulse line runs under it. */
const Logo: React.FC<SceneProps> = ({ e, s }) => {
  const f = useCurrentFrame();
  const tName = cue(e, s.cues.brand, 12), tTag = cue(e, s.cues.tag, 50), tWhole = cue(e, s.cues.whole, 80);
  const draw = interpolate(f, [0, 30], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const name = usePop(Math.max(4, tName - 8), 15, 0.8);
  const pulse = interpolate(f, [tName, tName + 26], [0, 1], { ...clamp, easing: ease });
  const flash = interpolate(f, [0, 3, 14], [0, 0.35, 0], clamp);
  const sub = usePop(tWhole - 4);
  return (
    <AbsoluteFill>
      <Parallax name="mist" dur={e.frames} dim={0.55} push={0.12} />
      <Dim o={0.35} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(182,210,121,.22), transparent 55%)" }} />
      <div style={{ position: "absolute", top: 420, left: 0, right: 0, display: "grid", justifyItems: "center", gap: 18 }}>
        <PalmMark size={260} progress={draw} />
        <div style={{ fontSize: 150, fontWeight: 800, color: T.word, letterSpacing: "-0.01em", textShadow: shadow, ...rise(name, 50) }}>{s.brand[0]} <span style={{ color: T.sap }}>{s.brand[1]}</span></div>
        <svg width={760} height={90} viewBox="0 0 900 120" fill="none" style={{ filter: "drop-shadow(0 0 12px rgba(182,210,121,.8))" }}>
          <path d="M0 60 L330 60 L360 60 L385 14 L420 106 L450 30 L472 60 L900 60" stroke={T.sap} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pulse} />
        </svg>
        <div style={{ marginTop: 10 }}><Kinetic text={s.tagline.join(" ")} at={tTag - 2} size={70} align="center" color={T.ink2} hl={["·"]} /></div>
        <div style={{ fontSize: 52, fontWeight: 700, color: T.word, textShadow: shadow, ...rise(sub, 24) }}>{s.tagSub}</div>
      </div>
      <AbsoluteFill style={{ background: "rgba(255,240,210,1)", opacity: flash, mixBlendMode: "screen" }} />
    </AbsoluteFill>
  );
};

/** Latest: the sources are named one by one; then the home page's own "at a glance" card, dated, lifts out. */
const Latest: React.FC<SceneProps> = ({ e, s, lang }) => {
  const f = useCurrentFrame();
  const names = ["MAMCOS", "TSS", "TUMCOS", lang === "kn" ? "ಎಪಿಎಂಸಿ" : "APMC"];
  const times = names.map((n, i) => cue(e, n, 6 + i * 14) - 2);
  const tEvery = cue(e, s.cues.every, 80), tDate = cue(e, s.cues.date, 110), tOne = cue(e, s.cues.one, 140);
  const card = tEvery - 6;
  const chipsUp = interpolate(f, [card - 4, card + 14], [0, 1], { ...clamp, easing: ease });
  const colors = ["#8db6f0", "#f2c46b", "#7fd6c2", T.sap];
  const oneP = usePop(tOne - 4);
  const chipsOut = interpolate(f, [tOne - 6, tOne + 2], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: T.bg }}>
      <Photo src={pic("nut-carpet.jpg")} dur={e.frames} from={1.08} to={1.2} dim={0.6} style={{ filter: "blur(4px) brightness(.5)" }} />
      <div style={{ position: "absolute", left: 60, right: 60, top: 640 - 380 * chipsUp, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 22, opacity: chipsOut, transform: `scale(${1 - 0.25 * chipsUp})` }}>
        {names.map((n, i) => <Chip key={n} label={n} p={spring({ frame: f - times[i], fps: 30, config: { damping: 13, mass: 0.6 } })} color={colors[i]} />)}
      </div>
      {f >= card - 2 && (
        <SiteCard src={site("card-glance", lang)} at={card} top={400} width={900}>
          {/* The date on each source's line. */}
          {/* Measured on the captures: the date text spans x 60.9–94.2% (kn) / 57.3–93.9% (en), y 19.9–23.5% / 19.8–22.7%. */}
          {lang === "kn" ? <Ring at={tDate} x={59.2} y={17.9} w={36.7} h={7.6} /> : <Ring at={tDate} x={55.6} y={17.6} w={40} h={7.3} />}
        </SiteCard>
      )}
      {f >= tOne - 4 && <div style={{ position: "absolute", top: 248, left: 0, right: 0, display: "flex", justifyContent: "center", ...rise(oneP, 30) }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 14, padding: "14px 34px", borderRadius: 999, background: T.sap, color: "#10251a", fontSize: 50, fontWeight: 800 }}><Icon name="check" size={46} width={3} />{s.oneplace}</span>
      </div>}
    </AbsoluteFill>
  );
};

/** Town: the drying yard; "your town" pinned; the town page's arrivals card, its tonnage ringed as it is said. */
const Town: React.FC<SceneProps> = ({ e, s, lang }) => {
  const f = useCurrentFrame();
  const tTown = cue(e, s.cues.town, 4), tArr = cue(e, s.cues.arrivals, 70);
  const pin = usePop(tTown - 2);
  const card = Math.max(tTown + 14, cue(e, lang === "kn" ? "ದರದ" : "rate", 30) - 6);
  return (
    <AbsoluteFill>
      <Photo src={pic("px/yard.jpg")} dur={e.frames} from={1.04} to={1.14} x={4} dim={0.5} />
      <Dim o={0.4} />
      <div style={{ position: "absolute", top: 250, left: 70, display: "flex", gap: 22, alignItems: "center", ...rise(pin, 30) }}>
        <span style={{ display: "grid", placeItems: "center", width: 96, height: 96, borderRadius: 48, background: T.sap, color: "#10251a" }}><Icon name="pin" size={56} width={2.6} /></span>
        <span style={{ display: "grid", gap: 12 }}>
          <span style={{ fontSize: 40, fontWeight: 800, color: T.sap, textShadow: shadow, lineHeight: 1.3 }}>{s.yourTown}</span>
          <span style={{ fontSize: 88, fontWeight: 800, color: T.word, textShadow: shadow, lineHeight: 1.2 }}>{s.townName}</span>
        </span>
      </div>
      {f >= card - 2 && (
        <SiteCard src={site("card-arrivals", lang)} at={card} top={520} width={960}>
          {/* The day's tonnage, top left under the heading. */}
          {/* Measured on the captures: "462 + unit" spans x 19.8–48.3%, y 17.9–25.8% (kn) / 17.0–23.9% (en). */}
          {lang === "kn" ? <Ring at={tArr} x={17.6} y={15.4} w={33} h={13} /> : <Ring at={tArr} x={17.6} y={14.6} w={32.8} h={11.8} />}
        </SiteCard>
      )}
    </AbsoluteFill>
  );
};

/** Trends: the analytics chart, drawn in from the left as the voice reaches "chart"; up and down arrows on the questions. */
const Trends: React.FC<SceneProps> = ({ e, s, lang }) => {
  const f = useCurrentFrame();
  const tUp = cue(e, s.cues.up, 4), tDown = cue(e, s.cues.down, 24), tChart = cue(e, s.cues.chart, 50);
  const reveal = interpolate(f, [tChart - 8, tChart + 34], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const a = usePop(tUp - 2), b = usePop(tDown - 2), g = usePop(tChart + 6);
  return (
    <AbsoluteFill>
      <Parallax name="garden" dur={e.frames} dim={0.8} push={0.1} />
      <Dim o={0.5} />
      <div style={{ position: "absolute", top: 240, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 30 }}>
        <span style={{ fontSize: 110, fontWeight: 800, color: T.sap, textShadow: shadow, ...rise(a, 40) }}>↑</span>
        <span style={{ fontSize: 110, fontWeight: 800, color: T.red, textShadow: shadow, ...rise(b, 40) }}>↓</span>
        <span style={{ fontSize: 76, fontWeight: 800, color: T.word, textShadow: shadow, marginLeft: 10, ...rise(g, 24) }}>{s.trendSub}</span>
      </div>
      <SiteCard src={site("card-trend", lang)} at={tChart - 14} top={430} width={940} reveal={Math.max(0.12, reveal)} crop={{ ratio: 1167 / 1019, keep: 0.83 }} />
    </AbsoluteFill>
  );
};

/** Compare: palms in mist; the branch-range card, the two branches ringed as "side by side" is said. */
const Compare: React.FC<SceneProps> = ({ e, s, lang }) => {
  const tSide = cue(e, s.cues.side, 40);
  const h = usePop(tSide - 4);
  return (
    <AbsoluteFill>
      <Photo src={pic("palm-mist.jpg")} dur={e.frames} from={1.06} to={1.16} dim={0.55} />
      <Dim o={0.45} />
      <SiteCard src={site("card-range", lang)} at={4} top={420} width={960}>
        <Ring at={tSide + 4} x={2} y={lang === "kn" ? 25 : 27} w={96} h={lang === "kn" ? 37 : 39} />
      </SiteCard>
      <div style={{ position: "absolute", top: 250, left: 0, right: 0, display: "flex", justifyContent: "center", ...rise(h, 30) }}>
        <span style={{ fontSize: 84, fontWeight: 800, color: T.word, textShadow: shadow }}>{s.compareHead.split(" ").map((w, i) => <span key={i} style={{ color: i === 0 ? T.sap : T.word }}>{w} </span>)}</span>
      </div>
    </AbsoluteFill>
  );
};

/** Sell or wait: the two questions face each other over the harvest; then the past years' chart rises between them. */
const SellWait: React.FC<SceneProps> = ({ e, s, lang }) => {
  const f = useCurrentFrame();
  const tSell = cue(e, s.cues.sell, 2), tWait = cue(e, s.cues.wait, 20), tPast = cue(e, s.cues.past, 50), tDecide = cue(e, s.cues.decide, 100);
  const a = usePop(tSell - 2), b = usePop(tWait - 2), d = usePop(tDecide - 2);
  const up = interpolate(f, [tPast - 6, tPast + 12], [0, 1], { ...clamp, easing: ease });
  const pill = (label: string, p: number, good: boolean): React.ReactNode => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 14, padding: "16px 36px", borderRadius: 999, background: "rgba(16,27,23,.85)", border: `3px solid ${good ? T.sap : T.warnInk}`, color: T.word, fontSize: 64, fontWeight: 800, opacity: Math.min(1, p * 1.5), transform: `scale(${0.7 + 0.3 * p})`, boxShadow: "0 18px 50px rgba(0,0,0,.5)" }}>{label}</span>
  );
  return (
    <AbsoluteFill>
      <Photo src={pic("px/climb.jpg")} dur={e.frames} from={1.06} to={1.16} x={-4} dim={0.45} />
      <Dim o={0.35 + 0.25 * up} />
      <div style={{ position: "absolute", top: 620 - 360 * up, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 30, transform: `scale(${1 - 0.15 * up})`, opacity: 1 - d }}>
        {pill(s.sell, a, true)}{pill(s.wait, b, false)}
      </div>
      {f >= tPast - 8 && <SiteCard src={site("card-sell", lang)} at={tPast - 6} top={400} width={820} />}
      {f >= tDecide - 4 && <div style={{ position: "absolute", top: 268, left: 0, right: 0, display: "flex", justifyContent: "center", ...rise(d, 24) }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 14, padding: "12px 32px", borderRadius: 999, background: T.sap, color: "#10251a", fontSize: 48, fontWeight: 800 }}><Icon name="check" size={42} width={3} />{s.decide}</span>
      </div>}
    </AbsoluteFill>
  );
};

/** Ask: a chat on glass. The question types itself; the answer carries a real rate and its source. */
const Ask: React.FC<SceneProps> = ({ e, s, lang, data }) => {
  const f = useCurrentFrame();
  const tAsk = cue(e, s.cues.ask, 20), tAns = cue(e, s.cues.answer, 60), tSrc = cue(e, s.cues.src, 80);
  const tss = data?.coop.find((b) => b.source === "tss" && b.variety === "RASHI")?.latest.find((q) => /sirsi/i.test(q.branch));
  const answer = tss ? s.answer(rs(tss.avg), date(tss.date, lang)) : s.answer("₹—", "—");
  const typed = Math.round(interpolate(f, [4, Math.max(20, tAsk + 4)], [0, s.question.length], clamp));
  const sent = usePop(tAsk + 6);
  const dots = f >= tAsk + 10 && f < tAns - 2;
  const ans = usePop(tAns - 2);
  const src = usePop(tSrc);
  const fl = useFloat("chat", 4);
  const typing = [0, 1, 2].map((i) => 0.35 + 0.65 * Math.abs(Math.sin((f - i * 5) / 6)));
  return (
    <AbsoluteFill style={{ background: T.bg }}>
      <Photo src={pic("p37.jpg")} dur={e.frames} from={1.1} to={1.2} dim={0.6} style={{ filter: "blur(10px) brightness(.45)" }} />
      <div style={{ position: "absolute", top: 250, left: 70, right: 70, display: "flex", alignItems: "center", gap: 20 }}>
        <span style={{ display: "grid", placeItems: "center", width: 92, height: 92, borderRadius: 26, background: T.tint, border: `3px solid ${T.lineStrong}` }}><PalmMark size={64} progress={1} /></span>
        <Kinetic text={s.askHead} at={tAsk - 4} size={92} />
      </div>
      <div style={{ position: "absolute", top: 440, left: 60, right: 60, display: "grid", gap: 34, ...fl }}>
        {sent > 0.01 && <div style={{ justifySelf: "end", maxWidth: 820, padding: "26px 36px", borderRadius: "40px 40px 10px 40px", background: T.sap, color: "#10251a", fontSize: 54, fontWeight: 800, lineHeight: 1.3, ...rise(sent, 30) }}>{s.question}</div>}
        {dots && <div style={{ justifySelf: "start", display: "flex", gap: 12, padding: "26px 34px", borderRadius: "40px 40px 40px 10px", background: "rgba(34,51,43,.92)" }}>{typing.map((o, i) => <span key={i} style={{ width: 18, height: 18, borderRadius: 9, background: T.sap, opacity: o }} />)}</div>}
        {f >= tAns - 2 && <div style={{ justifySelf: "start", maxWidth: 880, padding: "28px 36px", borderRadius: "40px 40px 40px 10px", background: "rgba(34,51,43,.94)", border: `3px solid ${T.line}`, ...rise(ans, 30) }}>
          <div style={{ fontSize: 52, fontWeight: 700, color: T.word, lineHeight: 1.35 }}>{answer}</div>
          <div style={{ marginTop: 22, display: "inline-flex", alignItems: "center", gap: 12, padding: "8px 22px", borderRadius: 999, border: "3px solid #8db6f0", color: "#8db6f0", fontSize: 38, fontWeight: 800, opacity: Math.min(1, src * 1.5), transform: `scale(${0.8 + 0.2 * src})` }}>{s.source}: TSS</div>
        </div>}
      </div>
      {/* The input bar: the question types here first, then goes up as a sent message. */}
      <div style={{ position: "absolute", top: 1170, left: 60, right: 60, display: "flex", alignItems: "center", gap: 20, padding: "22px 22px 22px 36px", borderRadius: 30, background: "rgba(25,39,34,.92)", border: `3px solid ${T.lineStrong}` }}>
        <span style={{ flex: 1, fontSize: 44, fontWeight: 600, color: sent > 0.5 ? T.muted : T.word, whiteSpace: "nowrap", overflow: "hidden" }}>{sent > 0.5 ? s.placeholder : s.question.slice(0, typed)}{sent <= 0.5 && f % 20 < 10 ? "|" : ""}</span>
        <span style={{ display: "grid", placeItems: "center", width: 76, height: 76, borderRadius: 22, background: T.sap, color: "#10251a", fontSize: 44, fontWeight: 800 }}>↑</span>
      </div>
      <div style={{ position: "absolute", top: 1290, left: 0, right: 0, textAlign: "center", fontSize: 32, fontWeight: 700, color: T.ink2, textShadow: shadow }}>{s.example}</div>
    </AbsoluteFill>
  );
};

/** Trust: a macro of a ripe nut; "source" and "date" ticked in turn; the sources the site reads, in a row. */
const Trust: React.FC<SceneProps> = ({ e, s }) => {
  const f = useCurrentFrame();
  const t = [cue(e, s.cues.trust1, 6), cue(e, s.cues.trust2, 40)];
  const tTrust = cue(e, s.cues.trust3, 80);
  const row = usePop(tTrust - 6);
  return (
    <AbsoluteFill>
      <Photo src={pic("ripe-macro.jpg")} dur={e.frames} from={1.12} to={1.24} x={-8} dof dim={0.4} />
      <Dim o={0.5} />
      <div style={{ position: "absolute", top: 330, left: 80, right: 80, display: "grid", gap: 60 }}>
        {s.trust.map(([big, small], i) => {
          const rule = interpolate(f, [t[i] - 4, t[i] + 12], [0, 1], { ...clamp, easing: ease });
          const tick = interpolate(f, [t[i] + 8, t[i] + 20], [0, 1], { ...clamp, easing: ease });
          return (
            <div key={big}>
              <div style={{ height: 4, background: T.sap, transform: `scaleX(${rule})`, transformOrigin: "left", marginBottom: 22, opacity: 0.8 }} />
              <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
                <svg width="96" height="96" viewBox="0 0 24 24" fill="none" stroke={T.sap} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}><path d="M20 6 9 17l-5-5" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tick} /></svg>
                <div style={{ display: "grid" }}>
                  <Kinetic text={big} at={t[i] - 2} size={124} />
                  <span style={{ fontSize: 48, fontWeight: 700, color: T.ink2, textShadow: shadow, opacity: rule }}>{small}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 1080, left: 50, right: 50, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 16, ...rise(row, 30) }}>
        {["MAMCOS", "TSS", "TUMCOS", "AGMARKNET", "KRAMA"].map((n) => <span key={n} style={{ padding: "8px 22px", borderRadius: 12, border: `3px solid ${T.lineStrong}`, background: "rgba(16,27,23,.8)", color: T.ink2, fontSize: 36, fontWeight: 800 }}>{n}</span>)}
        <div style={{ width: "100%", textAlign: "center", marginTop: 14, fontSize: 36, fontWeight: 700, color: T.ink2, textShadow: shadow }}>{s.trustFoot}</div>
      </div>
    </AbsoluteFill>
  );
};

/** End: sunrise over the gardens; "before you sell", the address as a button, share; then the brand lock-up. */
const Cta: React.FC<SceneProps> = ({ e, s }) => {
  const f = useCurrentFrame();
  const tUrl = cue(e, s.cues.url, 20), tShare = cue(e, s.cues.share, 70);
  const head = usePop(2), url = usePop(tUrl - 4), share = usePop(tShare - 4);
  const brand = usePop(e.frames - 66, 16, 0.9);
  const glow = 0.5 + 0.5 * Math.sin(f / 9);
  return (
    <AbsoluteFill>
      <Parallax name="sunrise" dur={e.frames} dim={0.4} push={0.1} />
      <Dim o={0.3} />
      <div style={{ position: "absolute", top: 330, left: 0, right: 0, display: "grid", justifyItems: "center", gap: 46, opacity: 1 - brand }}>
        <span style={{ fontSize: 96, fontWeight: 800, color: T.word, textShadow: shadow, ...rise(head, 40) }}>{s.before}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 22, padding: "28px 52px", borderRadius: 999, background: T.sap, color: "#10251a", fontSize: 76, fontWeight: 800, boxShadow: `0 0 ${40 + 30 * glow}px rgba(182,210,121,${0.45 + 0.25 * glow}), 0 24px 60px rgba(0,0,0,.5)`, opacity: Math.min(1, url * 1.5), transform: `scale(${0.7 + 0.3 * url})` }}>
          adikenaadi.com <span style={{ fontSize: 64 }}>→</span>
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 16, padding: "16px 36px", borderRadius: 999, background: "rgba(16,27,23,.85)", border: `3px solid ${T.lineStrong}`, color: T.word, fontSize: 50, fontWeight: 800, ...rise(share, 30) }}>
          <Icon name="share" size={48} color={T.sap} />{s.share}
        </span>
      </div>
      <AbsoluteFill style={{ background: "rgba(11,21,17,.8)", opacity: brand }} />
      <div style={{ position: "absolute", top: 560, left: 0, right: 0, display: "grid", justifyItems: "center", gap: 20, opacity: brand, transform: `translateY(${(1 - brand) * 40}px)` }}>
        <PalmMark size={200} progress={interpolate(f, [e.frames - 66, e.frames - 36], [0, 1], clamp)} />
        <span style={{ fontSize: 120, fontWeight: 800, color: T.word }}>{s.brand[0]} <span style={{ color: T.sap }}>{s.brand[1]}</span></span>
        <span style={{ fontSize: 56, fontWeight: 800, color: T.ink2 }}>adikenaadi.com</span>
        <span style={{ marginTop: 30, fontSize: 34, fontWeight: 700, color: T.muted }}>{s.disclaimer}</span>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- chrome and composition ---------- */

const TopBar: React.FC<{ progress: number; s: Copy }> = ({ progress, s }) => (
  <div style={{ position: "absolute", top: 70, left: 60, right: 60 }}>
    <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <PalmMark size={56} progress={1} />
      <span style={{ fontSize: 40, fontWeight: 800, color: T.word, textShadow: "0 2px 16px rgba(0,0,0,.6)" }}>{s.brand[0]} <span style={{ color: T.sap }}>{s.brand[1]}</span></span>
    </span>
    <div style={{ marginTop: 16, height: 6, borderRadius: 3, background: "rgba(59,81,68,.7)", overflow: "hidden" }}>
      <div style={{ width: `${progress * 100}%`, height: "100%", background: T.sap, borderRadius: 3 }} />
    </div>
  </div>
);

const PRESENTATIONS = [() => slide({ direction: "from-right" }), () => wipe({ direction: "from-left" }), () => slide({ direction: "from-bottom" }), () => wipe({ direction: "from-right" }), () => slide({ direction: "from-right" }), () => wipe({ direction: "from-bottom" }), () => slide({ direction: "from-bottom" }), () => wipe({ direction: "from-left" })];

export const promoFilmFrames = (p: PromoFilmProps) => {
  const tl = p.timeline ?? [];
  if (!tl.length) return 300;
  return tl.reduce((a, s) => a + s.frames, 0) - (p.transition ?? 16) * (tl.length - 1);
};
const startsOf = (tl: Entry[], tr: number) => tl.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + tl[i - 1].frames - tr], []);

export const PromoFilm: React.FC<PromoFilmProps> = ({ timeline = [], transition = 16, music, lang = "kn", data }) => {
  const f = useCurrentFrame();
  const s = S[lang];
  const starts = startsOf(timeline, transition);
  const caps = React.useMemo(() => phrases(timeline as never, starts), [timeline]);
  const total = promoFilmFrames({ timeline, transition });

  // Music under the voice, up in the breaths between lines and over the end card.
  const spans = timeline.map((e, i) => [starts[i] + e.delay + (e.words[0]?.from ?? 0), starts[i] + e.delay + (e.words[e.words.length - 1]?.to ?? e.voiceFrames)] as const);
  const musicLevel = (fr: number) => {
    const gap = Math.min(...spans.map(([a, b]) => (fr < a ? a - fr : fr > b ? fr - b : 0)));
    return (0.13 + 0.15 * Math.min(1, gap / 14)) * interpolate(fr, [0, 8, total - 40, total], [0, 1, 1, 0], clamp);
  };
  // Effects: a soft whoosh on each cut and one chime on the end card, well under the voice.
  const sfx = [...starts.slice(1).map((st) => ({ at: st - 2, src: "sfx/whoosh.wav", vol: 0.5 })), ...(timeline.length ? [{ at: total - 66, src: "sfx/chime.wav", vol: 0.6 }] : [])];

  const body = (e: Entry) => {
    const p = { e, s, lang, data };
    switch (e.key) {
      case "hook": return <Hook {...p} />;
      case "logo": return <Logo {...p} />;
      case "latest": return <Latest {...p} />;
      case "town": return <Town {...p} />;
      case "trends": return <Trends {...p} />;
      case "compare": return <Compare {...p} />;
      case "sellwait": return <SellWait {...p} />;
      case "ask": return <Ask {...p} />;
      case "trust": return <Trust {...p} />;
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
      {starts.slice(1).map((st, i) => <Sequence key={`leak-${i}`} from={st - 8} durationInFrames={30}><LightLeak seed={i + 1} /></Sequence>)}
      <Grain />
      <TopBar progress={total ? f / total : 0} s={s} />
      <Captions list={caps} />
      {music && <Audio src={staticFile(music)} volume={(fr) => musicLevel(fr)} />}
      {timeline.map((e, i) => (
        <Sequence key={`v-${e.key}`} from={starts[i] + e.delay} durationInFrames={e.voiceFrames}>
          <Audio src={staticFile(e.voice)} trimBefore={e.voiceFrom} trimAfter={e.voiceTo} />
        </Sequence>
      ))}
      {sfx.map((x, k) => <Sequence key={`s-${k}`} from={Math.max(0, x.at)} durationInFrames={45}><Audio src={staticFile(x.src)} volume={(fr) => x.vol * 0.18 * interpolate(fr, [0, 6, 22, 45], [0, 1, 1, 0], clamp)} /></Sequence>)}
    </AbsoluteFill>
  );
};
