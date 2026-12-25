import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { PalmMark } from "./BrandIntro";
import { FIGURES, type PepperKey } from "./data/shorts/pepperFilm";
import { Captions, clamp, DISPLAY, ease, Grain, Icon, Kinetic, LightLeak, phrases, rise, shadow, T, useFloat, usePop } from "./HarvestReel";
import { Chip, cue, Dim, Ring, SiteCard, TopBar } from "./PromoFilm";

/**
 * "Black pepper is here": the launch film for the site's black pepper pages. Peppercorns pour into a brass bowl (made in
 * Blender: scripts/blender/pepper/pour.py), a trader's offer is put in doubt, and the site's own cards answer it.
 * Script and figures: src/data/shorts/pepperFilm.ts. Render: scripts/pepper-film.sh. Same frame as PromoFilm.
 */
type Lang = "kn" | "en";
type Entry = { key: PepperKey; frames: number; delay: number; voice: string; voiceFrom?: number; voiceTo?: number; voiceFrames: number; words: { text: string; from: number; to: number; brk: boolean }[] };
export type PepperFilmProps = { timeline?: Entry[]; transition?: number; music?: string; lang?: Lang };

const pic = (name: string) => staticFile(`shorts/pepper/${name}`);
const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const AMBER = "#f2b04b", IVORY = "#f8f6ee", DARK = "#10251a";

const S = {
  kn: {
    brand: ["ಅಡಿಕೆ", "ನಾಡಿ"], trader: "ವ್ಯಾಪಾರಿ ಹೇಳಿದ ಬೆಲೆ", kg: "/ಕೆ.ಜಿ.", hook: "ಸರಿಯಾದ ಬೆಲೆಯೇ?", isNew: "ಹೊಸದು", pepper: "ಕಾಳುಮೆಣಸು ಧಾರಣೆ",
    yards: ["ಶಿರಸಿ", "ಸಿದ್ದಾಪುರ", "ಯಲ್ಲಾಪುರ", "ಸಾಗರ"], half: "ವರದಿಗಳು ಒಂದೇ ಅಲ್ಲ", halfSub: "23–24 ಡಿಸೆಂಬರ್ 2026 · ₹/ಕೆ.ಜಿ.", ref: "ಉಲ್ಲೇಖ ದರ", notYours: "ನಿಮ್ಮ ಬೆಲೆ ಎಂದು ಭಾವಿಸಬೇಡಿ",
    on100: "100 ಕೆ.ಜಿ.ಗೆ", less: "ಕಡಿಮೆ", green: "ಹಸಿ ಕಾಳು", dry: "ಒಣ ಕಾಳುಮೆಣಸು", kgWord: "ಕೆ.ಜಿ.", iisr: "ಅಂದಾಜು: ICAR-IISR", since: "2002 ರಿಂದ", towns: "ಊರುಗಳ ಪುಟ", langs: "ಕನ್ನಡ · English",
    before: "ಮೆಣಸು ಮಾರುವ ಮುನ್ನ", share: "ಬೆಳೆಗಾರರಿಗೂ ಶೇರ್ ಮಾಡಿ", source: "ಮೂಲ: AGMARKNET", disclaimer: "ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ ಮಾತ್ರ, ಹಣಕಾಸು ಸಲಹೆ ಅಲ್ಲ.",
    cues: { ask: "ಸರಿಯಾದ", brand: "ನಾಡಿ", now: "ಕಾಳುಮೆಣಸು", four: "ನಾಲ್ಕು", one: "ಒಂದು", date: "24", half: "ಅರ್ಧದಷ್ಟೇ", flag: "ಬೇರೆಯಾಗಿ", type: "ಬೆಲೆ", dried: "ಒಣಗಿದ್ರೆ", towns: "22", langs: "ಎಲ್ಲವೂ", share: "ಬೆಳೆಗಾರ" },
  },
  en: {
    brand: ["Areca", "Pulse"], trader: "The trader's offer", kg: "/kg", hook: "Is that fair?", isNew: "New", pepper: "Black pepper prices",
    yards: ["Sirsi", "Siddapur", "Yellapur", "Sagara"], half: "Reports don't agree", halfSub: "23–24 Dec 2026 · ₹/kg", ref: "Reference price", notYours: "Do not take these as your price",
    on100: "On 100 kg", less: "less", green: "Green berries", dry: "Dry black pepper", kgWord: "kg", iisr: "Estimate: ICAR-IISR", since: "Since 2002", towns: "town pages", langs: "ಕನ್ನಡ · English",
    before: "Before you sell your pepper", share: "Share with a grower", source: "Source: AGMARKNET", disclaimer: "Market information only, not financial advice.",
    cues: { ask: "that", brand: "Pulse", now: "black", four: "Four", one: "one", date: "24", half: "half", flag: "apart", type: "offer", dried: "gives", towns: "22", langs: "Kannada", share: "share" },
  },
};
type Copy = (typeof S)["kn"];
type SceneProps = { e: Entry; s: Copy; lang: Lang };

/* ---------- footage ---------- */

const LAST = 170;
/** The Blender take, played from `from` at `rate`; between two of its frames they are blended, so slow motion stays smooth. */
const Pour: React.FC<{ take?: "black" | "green"; from?: number; rate?: number; zoom?: [number, number]; dur: number; y?: number; blur?: number }> = ({ take = "black", from = 1, rate = 1, zoom = [1.02, 1.08], dur, y = 0, blur = 0 }) => {
  const f = useCurrentFrame();
  const t = Math.min(LAST, from + f * rate), a = Math.floor(t), mix = t - a;
  const src = (n: number) => pic(`${take}/f_${String(Math.min(LAST, n)).padStart(4, "0")}.jpg`);
  const style: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" };
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#030805" }}>
      <AbsoluteFill style={{ transform: `translateY(${y}px) scale(${interpolate(f, [0, dur], zoom, clamp)})`, filter: `brightness(1.22) contrast(1.05) saturate(1.1)${blur ? ` blur(${blur}px)` : ""}` }}>
        <Img src={src(a)} style={style} />
        {mix > 0.02 && a < LAST && <Img src={src(a + 1)} style={{ ...style, opacity: mix }} />}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(4,12,8,.55) 0%, rgba(4,12,8,0) 26%, rgba(4,12,8,0) 62%, rgba(4,12,8,.78) 100%)" }} />
    </AbsoluteFill>
  );
};
const Backdrop: React.FC<{ e: Entry; take?: "black" | "green"; y?: number }> = ({ e, take, y = 0 }) => <><Pour take={take} from={135} rate={0.12} zoom={[1.5, 1.7]} dur={e.frames} blur={9} y={y} /><Dim o={0.52} /></>;

/* ---------- scenes ---------- */

const Hook: React.FC<SceneProps> = ({ e, s }) => {
  const f = useCurrentFrame();
  const tPrice = cue(e, "₹620", 60), tAsk = cue(e, s.cues.ask, 120);
  const p = usePop(tPrice - 3, 12, 0.8), up = interpolate(f, [tAsk - 8, tAsk + 8], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill>
      <Pour from={1} rate={Math.min(1, 168 / e.frames)} dur={e.frames} zoom={[1.02, 1.14]} />
      <div style={{ position: "absolute", top: 330 - 90 * up, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ display: "grid", justifyItems: "center", padding: "26px 64px 34px", borderRadius: 40, background: IVORY, color: DARK, boxShadow: "0 40px 100px rgba(0,0,0,.7)", opacity: Math.min(1, p * 1.6), transform: `scale(${(0.6 + 0.4 * p) * (1 - 0.14 * up)}) rotate(${(1 - p) * -8 - 2}deg)` }}>
          <span style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.35, color: "#4d6256" }}>{s.trader}</span>
          <span style={{ fontSize: 190, fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.03em" }}>{rs(FIGURES.offer)}<span style={{ fontSize: 64, fontWeight: 700, letterSpacing: 0, color: "#4d6256" }}>{s.kg}</span></span>
        </div>
      </div>
      {f >= tAsk - 4 && <div style={{ position: "absolute", top: 590, left: 50, right: 50 }}><Kinetic text={s.hook} at={tAsk - 2} size={124} align="center" hl={s.hook.split(" ").slice(-1)} hlColor={AMBER} /></div>}
    </AbsoluteFill>
  );
};

const Logo: React.FC<SceneProps> = ({ e, s, lang }) => {
  const f = useCurrentFrame();
  const tBrand = cue(e, s.cues.brand, 60), tNow = cue(e, s.cues.now, 110);
  const name = usePop(Math.max(4, tBrand - 10), 15, 0.8), tag = usePop(tNow - 6, 12, 0.7), tap = interpolate(f, [tNow + 20, tNow + 26, tNow + 34], [1, 0.965, 1], clamp);
  return (
    <AbsoluteFill>
      <Pour from={120} rate={0.25} dur={e.frames} zoom={[1.18, 1.06]} y={120} />
      <Dim o={0.34} />
      <div style={{ position: "absolute", top: 230, left: 0, right: 0, display: "grid", justifyItems: "center", gap: 6 }}>
        <PalmMark size={190} progress={interpolate(f, [0, 30], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) })} />
        <div style={{ fontSize: 124, fontWeight: 800, lineHeight: 1.3, color: T.word, textShadow: shadow, ...rise(name, 50) }}>{s.brand[0]} <span style={{ color: T.sap }}>{s.brand[1]}</span></div>
        <div style={{ marginTop: 44, display: "flex", alignItems: "center", gap: 24, ...rise(tag, 40) }}>
          <span style={{ padding: "8px 30px", borderRadius: 999, background: AMBER, color: "#2b1a02", fontSize: 44, fontWeight: 800, lineHeight: 1.5 }}>{s.isNew}</span>
          <span style={{ fontSize: lang === "kn" ? 78 : 74, fontWeight: 800, lineHeight: 1.4, color: T.word, textShadow: shadow }}>{s.pepper}</span>
        </div>
        {/* The site's own crop switch, as it stands at the top of the home page. */}
        <div style={{ marginTop: 30, width: 940, opacity: Math.min(1, tag * 1.5), transform: `translateY(${(1 - tag) * 90}px) scale(${tap})`, boxShadow: "0 40px 100px rgba(0,0,0,.6)", borderRadius: 34, overflow: "hidden" }}>
          <Img src={pic(`switch-${lang}.png`)} style={{ display: "block", width: "100%" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Latest: React.FC<SceneProps> = ({ e, s, lang }) => {
  const f = useCurrentFrame();
  const tFour = cue(e, s.cues.four, 6), tOne = cue(e, s.cues.one, 44), tDate = cue(e, s.cues.date, 100), tPrice = cue(e, "₹691", 140);
  const up = interpolate(f, [tOne - 6, tOne + 14], [0, 1], { ...clamp, easing: ease });
  return (
    <AbsoluteFill>
      <Backdrop e={e} />
      <div style={{ position: "absolute", left: 40, right: 40, top: 620 - 390 * up, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 20, transform: `scale(${1.15 - 0.2 * up})` }}>
        {s.yards.map((n, i) => <Chip key={n} label={n} p={spring({ frame: f - tFour + 2 - i * 5, fps: 30, config: { damping: 13, mass: 0.6 } })} />)}
      </div>
      {f >= tOne - 6 && <SiteCard src={pic(`hero-${lang}.png`)} at={tOne - 4} top={440} width={880} crop={{ ratio: 609 / 398, keep: 0.655 }}>
        <Ring at={tPrice - 2} x={2.4} y={10.4} w={45.5} h={14.4} />
        <Ring at={tDate - 2} x={2.4} y={33.5} w={56} h={8.4} />
      </SiteCard>}
    </AbsoluteFill>
  );
};

/** Four real reports against the reference line: two agree with it, two show half of it. */
const Compare: React.FC<SceneProps> = ({ e, s, lang }) => {
  const f = useCurrentFrame();
  const tHalf = cue(e, s.cues.half, 50), tFlag = cue(e, s.cues.flag, 120);
  const box = usePop(2), flag = usePop(tFlag - 4, 12), W = 860, MAX = 760;
  const x = (v: number) => (v / MAX) * W;
  const line = interpolate(f, [14, 34], [0, 1], { ...clamp, easing: ease });
  const row = (r: { kn: string; en: string; price: number }, i: number, apart: boolean) => {
    const at = apart ? tHalf - 8 + i * 6 : 12 + i * 6, g = interpolate(f, [at, at + 20], [0, 1], { ...clamp, easing: ease });
    return <div key={r.en} style={{ height: 160, opacity: Math.min(1, g * 3) }}>
      <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.4, color: T.word }}>{r[lang]}</div>
      <div style={{ position: "relative", width: x(r.price) * g, minWidth: 170, height: 72, borderRadius: 16, background: apart ? AMBER : T.sap, color: DARK }}><span style={{ position: "absolute", left: 24, top: 4, fontSize: 54, fontWeight: 800, lineHeight: "72px" }}>{rs(r.price)}</span></div>
    </div>;
  };
  return (
    <AbsoluteFill>
      <Backdrop e={e} y={-120} />
      <div style={{ position: "absolute", top: 215, left: 60, right: 60, ...rise(box, 40) }}>
        <div style={{ fontSize: 88, fontWeight: 800, lineHeight: 1.3, color: T.word, textShadow: shadow }}>{s.half}</div>
        <div style={{ fontSize: 42, fontWeight: 700, lineHeight: 1.4, color: T.ink2, textShadow: shadow }}>{s.halfSub}</div>
      </div>
      <div style={{ position: "absolute", top: 440, left: 50, width: 980, height: 890, borderRadius: 40, background: "rgba(12,24,18,.86)", border: `3px solid ${T.line}`, boxShadow: "0 50px 120px rgba(0,0,0,.6)", ...rise(box, 70) }}>
        <div style={{ position: "absolute", left: 60, top: 96, width: W }}>
          {FIGURES.inLine.map((r, i) => row(r, i, false))}
          <div style={{ height: 106, display: "flex", alignItems: "center", gap: 16, color: AMBER, fontSize: lang === "kn" ? 46 : 44, fontWeight: 800, ...rise(flag, 20) }}><Icon name="alert" size={52} width={2.6} color={AMBER} />{s.notYours}</div>
          {FIGURES.apart.map((r, i) => row(r, i, true))}
          <div style={{ position: "absolute", left: x(FIGURES.reference), top: -24, height: 800 * line, borderLeft: `5px dashed ${IVORY}`, opacity: 0.85 }} />
          <div style={{ position: "absolute", right: W - x(FIGURES.reference) - 60, top: -84, fontSize: 40, fontWeight: 800, lineHeight: 1.4, color: IVORY, whiteSpace: "nowrap", opacity: line }}>{s.ref} {rs(FIGURES.reference)}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Offer: React.FC<SceneProps> = ({ e, s, lang }) => {
  const tType = cue(e, s.cues.type, 40), tGap = cue(e, "₹71", 90), tTotal = cue(e, "₹7,109", 210);
  const p = usePop(tTotal - 6, 12);
  return (
    <AbsoluteFill>
      <Backdrop e={e} take="green" />
      <SiteCard src={pic(`offer-${lang}.png`)} at={3} top={230} width={920} crop={{ ratio: 421 / 398, keep: lang === "kn" ? 0.835 : 0.782 }}>
        <Ring at={tType - 2} x={2} y={lang === "kn" ? 28.5 : 30.5} w={96} h={lang === "kn" ? 16.5 : 17.5} />
        <Ring at={tGap - 2} x={2} y={lang === "kn" ? 70 : 74.5} w={96} h={lang === "kn" ? 29 : 24} />
      </SiteCard>
      <div style={{ position: "absolute", top: 1095, left: 80, right: 80, display: "flex", justifyContent: "center", alignItems: "baseline", gap: 26, padding: "22px 30px", borderRadius: 36, background: "rgba(12,24,18,.9)", border: `3px solid ${AMBER}`, boxShadow: "0 30px 80px rgba(0,0,0,.6)", ...rise(p, 60) }}>
        <span style={{ fontSize: 48, fontWeight: 700, color: T.word }}>{s.on100}</span>
        <span style={{ fontSize: 132, fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.02em", color: AMBER, fontVariantNumeric: "tabular-nums" }}>{rs(FIGURES.on100)}</span>
        <span style={{ fontSize: 48, fontWeight: 700, color: T.word }}>{s.less}</span>
      </div>
    </AbsoluteFill>
  );
};

/** The same bowl twice, berry for berry: the drying wipe turns fresh green pepper into black. */
const Dry: React.FC<SceneProps> = ({ e, s }) => {
  const f = useCurrentFrame();
  const t100 = cue(e, "ನೂರು", cue(e, "hundred", 90)), tDry = cue(e, s.cues.dried, 150), tOut = cue(e, "33–37", 175);
  const w = interpolate(f, [tDry - 6, tDry + 40], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const a = usePop(t100 - 4), b = usePop(tOut - 4, 12);
  const shot = { from: 118, rate: 0.2, dur: e.frames, zoom: [1.03, 1.12] as [number, number], y: 110 };
  const label = (big: string, small: string, p: number, color: string, side: "left" | "right") => (
    <div style={{ position: "absolute", top: 260, [side]: 60, width: 460, display: "grid", justifyItems: side === "left" ? "start" : "end", textAlign: side, ...rise(p, 40) }}>
      <span style={{ fontSize: 128, fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.02em", color, textShadow: shadow, whiteSpace: "nowrap" }}>{big}<span style={{ fontSize: 50, letterSpacing: 0 }}> {s.kgWord}</span></span>
      <span style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.4, color: T.word, textShadow: shadow }}>{small}</span>
    </div>
  );
  return (
    <AbsoluteFill>
      <Pour take="green" {...shot} />
      {w > 0 && <AbsoluteFill style={{ clipPath: `inset(0 ${(1 - w) * 100}% 0 0)` }}><Pour {...shot} /></AbsoluteFill>}
      {w > 0 && w < 1 && <div style={{ position: "absolute", top: 0, bottom: 0, left: `${w * 100}%`, width: 8, marginLeft: -4, background: "#ffd58a", boxShadow: "0 0 60px 20px rgba(255,190,90,.65)" }} />}
      {label("100", s.green, a, T.sap, "left")}
      <span style={{ position: "absolute", top: 300, left: 0, right: 100, textAlign: "center", fontSize: 90, fontWeight: 800, color: T.word, textShadow: shadow, opacity: b }}>→</span>
      {label("33–37", s.dry, b, AMBER, "right")}
      <span style={{ position: "absolute", top: 500, right: 60, fontSize: 32, fontWeight: 700, color: T.ink2, textShadow: shadow, opacity: b }}>{s.iisr}</span>
    </AbsoluteFill>
  );
};

const History: React.FC<SceneProps> = ({ e, s, lang }) => {
  const f = useCurrentFrame();
  const tTowns = cue(e, s.cues.towns, 110), tLangs = cue(e, s.cues.langs, 180);
  const reveal = interpolate(f, [8, 62], [0.1, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const a = usePop(tTowns - 4, 12), b = usePop(tLangs - 4, 12), fl = useFloat("chips", 3);
  const tile = (p: number, node: React.ReactNode): React.ReactNode => <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, minHeight: 124, borderRadius: 32, background: "rgba(12,24,18,.9)", border: `3px solid ${T.lineStrong}`, color: T.word, fontSize: 48, fontWeight: 800, whiteSpace: "nowrap", ...rise(p, 50) }}>{node}</div>;
  return (
    <AbsoluteFill>
      <Backdrop e={e} />
      <SiteCard src={pic(`history-${lang}.png`)} at={2} top={230} width={940} reveal={reveal} crop={{ ratio: 482 / 398, keep: 0.782 }} />
      <div style={{ position: "absolute", top: 1165, left: 60, right: 60, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, ...fl }}>
        {tile(a, <><span style={{ fontSize: 92, color: T.sap }}>22</span>{s.towns}</>)}
        {tile(b, s.langs)}
      </div>
    </AbsoluteFill>
  );
};

const Cta: React.FC<SceneProps> = ({ e, s }) => {
  const f = useCurrentFrame();
  const tUrl = cue(e, "adikenaadi", 50), tShare = cue(e, s.cues.share, 130), out = e.frames - 78;
  const head = usePop(6), url = usePop(tUrl - 4, 12), share = usePop(tShare - 4);
  const brand = interpolate(f, [out, out + 14], [0, 1], { ...clamp, easing: ease });
  const glow = 0.5 + 0.5 * Math.sin(f / 9);
  return (
    <AbsoluteFill>
      <Pour from={110} rate={0.22} dur={e.frames} zoom={[1.16, 1.02]} y={140} />
      <Dim o={0.2} />
      <div style={{ position: "absolute", top: 250, left: 0, right: 0, display: "grid", justifyItems: "center", gap: 40, opacity: 1 - brand }}>
        <span style={{ fontSize: s.before.length > 22 ? 74 : 92, fontWeight: 800, lineHeight: 1.35, color: T.word, textShadow: shadow, ...rise(head, 40) }}>{s.before}</span>
        <span style={{ padding: "26px 56px", borderRadius: 999, background: T.sap, color: DARK, fontSize: 84, fontWeight: 800, lineHeight: 1.2, boxShadow: `0 0 ${40 + 30 * glow}px rgba(182,210,121,${0.45 + 0.25 * glow}), 0 24px 60px rgba(0,0,0,.5)`, opacity: Math.min(1, url * 1.5), transform: `scale(${0.7 + 0.3 * url})` }}>adikenaadi.com</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 16, padding: "14px 36px", borderRadius: 999, background: "rgba(16,27,23,.88)", border: `3px solid ${T.lineStrong}`, color: T.word, fontSize: 50, fontWeight: 800, lineHeight: 1.4, ...rise(share, 30) }}><Icon name="share" size={48} color={T.sap} />{s.share}</span>
      </div>
      <AbsoluteFill style={{ background: "rgba(8,17,13,.86)", opacity: brand }} />
      <div style={{ position: "absolute", top: 520, left: 0, right: 0, display: "grid", justifyItems: "center", gap: 16, opacity: brand, transform: `translateY(${(1 - brand) * 40}px)` }}>
        <PalmMark size={200} progress={interpolate(f, [out + 4, out + 32], [0, 1], clamp)} />
        <span style={{ fontSize: 120, fontWeight: 800, lineHeight: 1.3, color: T.word }}>{s.brand[0]} <span style={{ color: T.sap }}>{s.brand[1]}</span></span>
        <span style={{ fontSize: 60, fontWeight: 800, color: T.ink2 }}>adikenaadi.com</span>
        <span style={{ marginTop: 40, fontSize: 36, fontWeight: 700, color: T.muted }}>{s.source} · {FIGURES.date[s === S.kn ? "kn" : "en"]}</span>
        <span style={{ fontSize: 36, fontWeight: 700, color: T.muted }}>{s.disclaimer}</span>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- composition ---------- */

const SCENES: Record<PepperKey, React.FC<SceneProps>> = { hook: Hook, logo: Logo, latest: Latest, compare: Compare, sellwait: Offer, advanced: Dry, trust: History, cta: Cta };
const PRESENTATIONS = [() => wipe({ direction: "from-left" }), () => slide({ direction: "from-bottom" }), () => slide({ direction: "from-right" }), () => wipe({ direction: "from-right" })];

export const pepperFilmFrames = ({ timeline: tl = [], transition = 16 }: PepperFilmProps) => tl.length ? tl.reduce((a, s) => a + s.frames, 0) - transition * (tl.length - 1) : 300;

export const PepperFilm: React.FC<PepperFilmProps> = ({ timeline = [], transition = 16, music, lang = "kn" }) => {
  const f = useCurrentFrame();
  const s = S[lang], total = pepperFilmFrames({ timeline, transition });
  const starts = timeline.reduce<number[]>((acc, _, i) => [...acc, i === 0 ? 0 : acc[i - 1] + timeline[i - 1].frames - transition], []);
  // The hook's question is already the headline, so it is not captioned a second time.
  const caps = React.useMemo(() => { const ask = timeline.length ? cue(timeline[0], S[lang].cues.ask, 1e6) : 1e6; return phrases(timeline as never, starts).filter((p) => p.scene > 0 || p.end <= ask + 12); }, [timeline, lang]);

  // Music under the voice, up in the breaths between lines and over the end card.
  const spans = timeline.map((e, i) => [starts[i] + e.delay + (e.words[0]?.from ?? 0), starts[i] + e.delay + (e.words[e.words.length - 1]?.to ?? e.voiceFrames)] as const);
  const musicLevel = (fr: number) => {
    const gap = Math.min(...spans.map(([a, b]) => (fr < a ? a - fr : fr > b ? fr - b : 0)));
    return (0.13 + 0.15 * Math.min(1, gap / 14)) * interpolate(fr, [0, 8, total - 40, total], [0, 1, 1, 0], clamp);
  };
  const at = (key: PepperKey, text: string) => { const i = timeline.findIndex((e) => e.key === key); return i < 0 ? -1 : starts[i] + cue(timeline[i], text, 0); };
  const sfx = timeline.length ? [
    ...starts.slice(1).map((st) => ({ at: st - 2, src: "sfx/whoosh.wav", vol: 0.5 })),
    { at: at("hook", "₹620") - 3, src: "sfx/pop.wav", vol: 0.9 }, { at: at("logo", s.cues.now) + 20, src: "sfx/tick.wav", vol: 0.9 },
    { at: at("latest", "₹691"), src: "sfx/chime.wav", vol: 0.5 }, { at: at("sellwait", "₹7,109"), src: "sfx/pop.wav", vol: 0.8 }, { at: total - 70, src: "sfx/chime.wav", vol: 0.6 },
  ] : [];

  return (
    <AbsoluteFill style={{ fontFamily: DISPLAY, color: T.ink, background: T.bg }}>
      <TransitionSeries>
        {timeline.flatMap((e, i) => {
          const Scene = SCENES[e.key];
          const items = [<TransitionSeries.Sequence key={e.key} durationInFrames={e.frames}><Scene e={e} s={s} lang={lang} /></TransitionSeries.Sequence>];
          if (i < timeline.length - 1) items.push(<TransitionSeries.Transition key={`${e.key}-t`} presentation={PRESENTATIONS[i % PRESENTATIONS.length]() as never}
            timing={linearTiming({ durationInFrames: transition, easing: Easing.inOut(Easing.cubic) })} />);
          return items;
        })}
      </TransitionSeries>
      {starts.slice(1).map((st, i) => <Sequence key={`leak-${i}`} from={st - 8} durationInFrames={30}><LightLeak seed={i + 1} /></Sequence>)}
      <Grain />
      <TopBar progress={total ? f / total : 0} s={s} />
      <Captions list={caps} />
      {music && <Audio src={staticFile(music)} volume={musicLevel} />}
      {timeline.map((e, i) => <Sequence key={`v-${e.key}`} from={starts[i] + e.delay} durationInFrames={e.voiceFrames}><Audio src={staticFile(e.voice)} trimBefore={e.voiceFrom} trimAfter={e.voiceTo} /></Sequence>)}
      {sfx.map((x, k) => <Sequence key={`s-${k}`} from={Math.max(0, x.at)} durationInFrames={45}><Audio src={staticFile(x.src)} volume={(fr) => x.vol * 0.18 * interpolate(fr, [0, 2, 22, 45], [0, 1, 1, 0], clamp)} /></Sequence>)}
    </AbsoluteFill>
  );
};
