/**
 * A crop's harvest guide: photos, a harvest calendar with the dearer months beside it, drawings of when to pick, what
 * drying takes and leaves, a grade finder, and where the crop grows. Black pepper and cardamom share it
 * (services/cropGuides.ts); arecanut's Rashi and Chali guide borrows its parts. Every number comes from a source named
 * under its figure. Figures are drawn in HTML and SVG, so they stay sharp, follow the theme and load with the page.
 */
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Boxes, Check, ChevronDown, ClipboardList, Droplets, Filter, Gavel, Hand, Landmark, MonitorCheck, Package, PackageOpen, Ruler, Ship, ThermometerSun, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { calendarTodayIST, MONTH_NAMES_EN, MONTH_NAMES_EN_SHORT, MONTH_NAMES_KN } from "../../../shared/dates";
import { seasonalPattern } from "../../../shared/hold-history";
import { CARDAMOM_FILE, type CardamomHub } from "../services/cardamom";
import { gradeOf, guidePhotoPath, guidePhotos, LICENCE_URLS, type CropGuideData, type GuidePhoto, type Range } from "../services/cropGuides";
import { defineCopy, type Language, useLanguage } from "../services/language";
import { detrended, PEPPER_FILE, type PepperHub } from "../services/pepper";
import { readJson, SectionBar, sectionId, Sources } from "./CropParts";
import { PageFaq } from "./PageFaq";
import { useSlidingPill } from "./useSlidingPill";
import "../guide.css";

const COPY = defineCopy({
  en: {
    pepperBack: "Black pepper price today", cardamomBack: "Cardamom price today",
    jumpHarvest: "Harvest", jumpDrying: "Drying", jumpGrades: "Grade", jumpStoring: "Storing", jumpSelling: "Selling",
    harvest: "When to harvest", calendar: "Harvest calendar", now: "This month", dearer: "Price usually higher", cheaper: "Price usually lower",
    seasonNote: (percent: number, yes: number, all: number) => `From past prices on this site: about ${percent}% apart, in ${yes} of ${all} years. Not a promise for this year.`,
    ripeness: "Pick at the right stage", drawing: "Drawings, not photos.",
    drying: "Drying", hundred: "What 100 kg becomes", fresh: "Fresh", dry: "Dry", kgOf: (low: number, high: number) => `${low}–${high} kg`, moisture: "Moisture", waffle: (low: number, high: number) => `Of 100 kg fresh, ${low} to ${high} kg is left when dry`,
    heat: "How hot", grades: "Which grade is mine?", gradesHint: "Set what your buyer measured. These are AGMARK's limits.", moistureLabel: "Moisture", litreLabel: "Litre weight", grams: "g", special: "Special grade", standard: "Standard grade", below: "Below Standard",
    specialText: "Meets both limits for the top grade.", need: (parts: string, grade: string) => `Needs ${parts} for ${grade}.`, moistureMost: (value: number) => `moisture of ${value}% or less`, litreLeast: (value: number) => `${value} g a litre or more`, and: " and ",
    others: "The grade also depends on the other limits in the table.", cleaning: "Cleaned or not", allLimits: "All the limits",
    sieves: "Size by sieve", sieveHint: "Holes drawn in proportion, not life size.", mm: "mm", mark: "Mark", storing: "Cleaning and storing",
    share: (percent: number) => `${percent}% of India`, tonnes: (value: string) => `${value} t`, hectares: (value: string) => `${value} ha`,
    price: "Today's price", priceLead: "The latest rate, and a check on an offer", sell: "Sell now or wait?", sellLead: "What waiting did in past years", next: "Next", photos: "Photos", photoNote: "Wikimedia Commons, cropped",
  },
  kn: {
    pepperBack: "ಇಂದಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ", cardamomBack: "ಇಂದಿನ ಏಲಕ್ಕಿ ಧಾರಣೆ",
    jumpHarvest: "ಕೊಯ್ಲು", jumpDrying: "ಒಣಗಿಸುವುದು", jumpGrades: "ದರ್ಜೆ", jumpStoring: "ಸಂಗ್ರಹ", jumpSelling: "ಮಾರಾಟ",
    harvest: "ಯಾವಾಗ ಕೊಯ್ಯಬೇಕು", calendar: "ಕೊಯ್ಲಿನ ಕ್ಯಾಲೆಂಡರ್", now: "ಈ ತಿಂಗಳು", dearer: "ದರ ಸಾಮಾನ್ಯವಾಗಿ ಹೆಚ್ಚು", cheaper: "ದರ ಸಾಮಾನ್ಯವಾಗಿ ಕಡಿಮೆ",
    seasonNote: (percent: number, yes: number, all: number) => `ಈ ತಾಣದ ಹಿಂದಿನ ದರಗಳ ಪ್ರಕಾರ ಸುಮಾರು ${percent}% ಅಂತರ, ${all} ರಲ್ಲಿ ${yes} ವರ್ಷ. ಈ ವರ್ಷವೂ ಹೀಗೇ ಆಗುತ್ತದೆ ಎಂದಲ್ಲ.`,
    ripeness: "ಸರಿಯಾದ ಹಂತದಲ್ಲಿ ಕೊಯ್ಯಿರಿ", drawing: "ಇವು ಚಿತ್ರಗಳು, ಫೋಟೊ ಅಲ್ಲ.",
    drying: "ಒಣಗಿಸುವುದು", hundred: "100 ಕೆ.ಜಿ. ಎಷ್ಟಾಗುತ್ತದೆ", fresh: "ಹಸಿ", dry: "ಒಣ", kgOf: (low: number, high: number) => `${low}–${high} ಕೆ.ಜಿ.`, moisture: "ತೇವಾಂಶ", waffle: (low: number, high: number) => `100 ಕೆ.ಜಿ. ಹಸಿಯಲ್ಲಿ ಒಣಗಿದಾಗ ಉಳಿಯುವುದು ${low} ರಿಂದ ${high} ಕೆ.ಜಿ.`,
    heat: "ಎಷ್ಟು ಬಿಸಿ", grades: "ನನ್ನ ಮಾಲು ಯಾವ ದರ್ಜೆ?", gradesHint: "ಖರೀದಿದಾರರು ಅಳೆದ ಅಂಕಿಯನ್ನು ಇಡಿ. ಇವು ಅಗ್‌ಮಾರ್ಕ್ ಮಿತಿಗಳು.", moistureLabel: "ತೇವಾಂಶ", litreLabel: "ಲೀಟರ್ ತೂಕ", grams: "ಗ್ರಾಂ", special: "ವಿಶೇಷ ದರ್ಜೆ", standard: "ಸಾಮಾನ್ಯ ದರ್ಜೆ", below: "ಸಾಮಾನ್ಯ ದರ್ಜೆಗಿಂತ ಕೆಳಗೆ",
    specialText: "ಮೇಲಿನ ದರ್ಜೆಯ ಎರಡೂ ಮಿತಿಗೆ ಸರಿಹೊಂದುತ್ತದೆ.", need: (parts: string, grade: string) => `${grade}ಗೆ ${parts} ಬೇಕು.`, moistureMost: (value: number) => `ತೇವಾಂಶ ${value}% ಅಥವಾ ಕಡಿಮೆ`, litreLeast: (value: number) => `ಲೀಟರ್‌ಗೆ ${value} ಗ್ರಾಂ ಅಥವಾ ಹೆಚ್ಚು`, and: ", ",
    others: "ಪಟ್ಟಿಯಲ್ಲಿರುವ ಇತರ ಮಿತಿಗಳನ್ನೂ ದರ್ಜೆ ಅವಲಂಬಿಸಿದೆ.", cleaning: "ಶುಚಿಗೊಳಿಸಿದೆಯೇ", allLimits: "ಎಲ್ಲ ಮಿತಿಗಳು",
    sieves: "ಜರಡಿಯಿಂದ ಗಾತ್ರ", sieveHint: "ರಂಧ್ರಗಳು ಪ್ರಮಾಣಕ್ಕೆ ತಕ್ಕಂತೆ, ನಿಜ ಅಳತೆಯಲ್ಲಿ ಅಲ್ಲ.", mm: "ಮಿ.ಮೀ.", mark: "ಗುರುತು", storing: "ಶುಚಿಗೊಳಿಸುವುದು ಮತ್ತು ಸಂಗ್ರಹ",
    share: (percent: number) => `ಭಾರತದ ${percent}%`, tonnes: (value: string) => `${value} ಟನ್`, hectares: (value: string) => `${value} ಹೆಕ್ಟೇರ್`,
    price: "ಇಂದಿನ ದರ", priceLead: "ಇತ್ತೀಚಿನ ದರ, ಬೆಲೆ ಸರಿಯೇ ಎಂಬ ಲೆಕ್ಕ", sell: "ಈಗ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ?", sellLead: "ಹಿಂದಿನ ವರ್ಷಗಳಲ್ಲಿ ಕಾದವರಿಗೆ ಏನಾಯಿತು", next: "ಮುಂದೆ", photos: "ಫೋಟೊಗಳು", photoNote: "ವಿಕಿಮೀಡಿಯ ಕಾಮನ್ಸ್, ಕತ್ತರಿಸಲಾಗಿದೆ",
  },
});

const count = (value: number) => value.toLocaleString("en-IN");
/** Kannada months as their first syllable: twelve full names do not fit across a phone. */
const MONTHS_KN_FIRST = ["ಜ", "ಫೆ", "ಮಾ", "ಏ", "ಮೇ", "ಜೂ", "ಜು", "ಆ", "ಸೆ", "ಅ", "ನ", "ಡಿ"];
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/* ---------- parts other guides use too ---------- */

export function GuideHero({ photo, back, title, intro, facts }: { photo: { src: string; small?: string; alt: string; width: number; height: number }; back?: { to: string; label: string }; title: string; intro: string; facts: { value: string; label: string }[] }) {
  return <section className="guide-hero">
    <img src={photo.src} srcSet={photo.small && `${photo.small} 800w, ${photo.src} ${photo.width}w`} sizes="(max-width: 700px) 100vw, 75vw" width={photo.width} height={photo.height} alt={photo.alt} {...{ fetchpriority: "high" }} decoding="async" />
    <div className="guide-hero-text">{back && <Link className="guide-back" to={back.to}><ArrowLeft size={16} aria-hidden="true" />{back.label}</Link>}
      <h1>{title}</h1><p>{intro}</p></div>
    <dl>{facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
  </section>;
}

export function Chapter({ id, title, hint, children, sources, language }: { id: string; title: string; hint?: string; children: ReactNode; sources?: CropGuideData["harvest"]["sources"]; language: Language }) {
  return <section className="guide-chapter" id={sectionId(id)} aria-labelledby={`guide-${id}`}>
    <header><h2 id={`guide-${id}`}>{title}</h2>{hint && <p>{hint}</p>}</header>{children}{sources && <Sources items={sources} language={language} />}</section>;
}

/** Twelve months across; a bar for each run of months, one that passes December starting again at January. */
export function MonthCalendar({ rows, language, month }: { rows: { label: string; months: number[]; tone?: "high" | "low"; icon?: ReactNode }[]; language: Language; month: number }) {
  const copy = COPY[language], names = language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN;
  const runs = (months: number[]) => MONTHS.filter((item) => months.includes(item)).reduce<Range[]>((list, item) => {
    const last = list.at(-1);
    if (last && last[1] === item - 1) last[1] = item; else list.push([item, item]);
    return list;
  }, []);
  const said = (months: number[]) => `${names[months[0] - 1]}–${names[months.at(-1)! - 1]}`;
  return <div className="guide-calendar">
    <div className="guide-months" aria-hidden="true">{MONTHS.map((item) => <span key={item} className={item === month ? "is-now" : undefined}>{language === "kn" ? MONTHS_KN_FIRST[item - 1] : MONTH_NAMES_EN_SHORT[item - 1]}</span>)}</div>
    <ul>{rows.map((row) => <li key={row.label} data-tone={row.tone}><p>{row.icon}<strong>{row.label}</strong><span>{said(row.months)}</span></p>
      <div aria-hidden="true"><b style={{ "--at": month } as CSSProperties} />{runs(row.months).map(([from, to]) => <i key={from} style={{ "--from": from, "--to": to } as CSSProperties} data-open={from === 1 && row.months.includes(12) ? "start" : to === 12 && row.months.includes(1) ? "end" : undefined} />)}</div></li>)}</ul>
    <p className="guide-now"><i aria-hidden="true" />{copy.now}: {names[month - 1]}</p>
  </div>;
}

/** How long each way takes, on one scale of hours. The paler end is the slower part of the range. */
export function TimeBars({ rows }: { rows: { label: string; hours: Range; text: string; best?: boolean; colour?: string }[] }) {
  const top = Math.max(...rows.map((row) => row.hours[1]));
  return <ul className="guide-times">{rows.map((row) => <li key={row.label} className={row.best ? "is-best" : undefined} style={row.colour ? { "--bar": row.colour } as CSSProperties : undefined}><span>{row.label}</span><strong>{row.text}</strong>
    <div aria-hidden="true"><i style={{ width: `${(row.hours[1] / top) * 100}%` }} /><i style={{ width: `${(row.hours[0] / top) * 100}%` }} /></div></li>)}</ul>;
}

const ICONS: Record<string, LucideIcon> = { sieve: Filter, dry: Droplets, bag: Package, stack: Boxes, rub: Hand, size: Ruler, lot: PackageOpen, turn: Gavel, bid: MonitorCheck, publish: ClipboardList, tax: Landmark, import: Ship };
export function StepCards({ steps, numbered = true }: { steps: { icon?: string; title: string; text: string }[]; numbered?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return <List className={`guide-steps${numbered ? " is-numbered" : ""}`} style={{ "--steps": steps.length } as CSSProperties}>{steps.map((step) => { const Icon = step.icon ? ICONS[step.icon] : null;
    return <li key={step.title}>{Icon && <span className="guide-step-icon" aria-hidden="true"><Icon size={18} /></span>}<div><strong>{step.title}</strong><p>{step.text}</p></div></li>; })}</List>;
}

/* ---------- drawings ---------- */

/** A cardamom capsule, its rind cut away to the seeds: pale and small, dark with black seeds, then yellowed and split. */
function Capsule({ stage }: { stage: number }) {
  const id = useId(), rind = [["#b9d58c", "#86ad57"], ["#5f9440", "#2c5d26"], ["#d9c877", "#a88f3d"]][stage], seed = ["#e6d9b6", "#241a14", "#3a2a1c"][stage], size = stage ? 1 : 0.8;
  return <svg viewBox="0 0 120 130" aria-hidden="true"><defs><linearGradient id={id} x1="0" x2="1" y1="0" y2=".5"><stop stopColor={rind[0]} /><stop offset="1" stopColor={rind[1]} /></linearGradient></defs>
    <g transform={`translate(60 66) scale(${size})`}>
      <path d="M-3 -54 q-5 -7 -11 -8 M-3 -54 q3 -6 9 -7" fill="none" stroke="#8d7a4a" strokeWidth="4" strokeLinecap="round" />
      <path d="M0 -54 C34 -42 40 24 0 56 C-40 24 -34 -42 0 -54Z" fill={`url(#${id})`} />
      {[-20, 20].map((x) => <path key={x} d={`M0 -52 C${x} -30 ${x} 22 0 54`} fill="none" stroke={rind[1]} strokeWidth="1.6" opacity=".75" />)}
      {stage === 2 ? <><path d="M-3 -40 C10 -14 11 20 1 46 C-9 20 -9 -12 -3 -40Z" fill="#54401f" />{[-22, -8, 6, 20].map((y, i) => <ellipse key={y} cx={i % 2 ? 2 : -1} cy={y} rx="5" ry="6" fill={seed} />)}</>
        : <><ellipse cx="0" cy="2" rx="17" ry="29" fill="#f6f0dc" /><path d="M0 -27 V31" stroke="#d8cda8" strokeWidth="1.5" />{[-17, -5, 7, 19].flatMap((y) => [-7.5, 7.5].map((x) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="5.6" ry="5.4" fill={seed} />))}</>}
    </g></svg>;
}

/** A pepper spike: all green, then one or two yellow, then red with berries fallen. */
function Spike({ stage }: { stage: number }) {
  const rows = 9, fallen = new Set([6, 11, 17, 20, 25]), red = new Set([1, 4, 7, 9, 12, 13, 16, 19, 22, 24]);
  const berries = Array.from({ length: rows * 3 }, (_, index) => { const row = Math.floor(index / 3), side = index % 3 - 1; return { index, x: 60 + side * (row === rows - 1 ? 7 : 11) + Math.sin(row * 0.75) * 4, y: 24 + row * 10.6 + (side ? 0 : 5) }; });
  const colour = (index: number) => stage === 1 && (index === 7 || index === 15) ? ["#f7dc6a", "#d9a51f"] : stage === 2 && red.has(index) ? ["#ef7a5a", "#b8321f"] : ["#8fc466", "#3c7a34"];
  const ball = (x: number, y: number, [light, dark]: string[], key: string | number) => <g key={key}><circle cx={x} cy={y} r="6.6" fill={dark} /><circle cx={x - 1.6} cy={y - 1.8} r="3.6" fill={light} opacity=".85" /></g>;
  return <svg viewBox="0 0 120 130" aria-hidden="true"><path d="M60 4 C58 40 66 80 60 118" fill="none" stroke="#7d9a4e" strokeWidth="3" strokeLinecap="round" />
    <path d="M60 8 C40 -2 20 4 10 18 C30 24 48 20 60 8Z" fill="#4d8a45" /><path d="M59 8 C44 10 28 13 13 17" fill="none" stroke="#9cc58a" strokeWidth="1" />
    {berries.filter((item) => stage !== 2 || !fallen.has(item.index)).map((item) => ball(item.x, item.y, colour(item.index), item.index))}
    {stage === 2 && [[24, 122], [38, 108], [92, 123], [99, 104]].map(([x, y], index) => ball(x, y, ["#ef7a5a", "#b8321f"], `f${index}`))}</svg>;
}

/* ---------- drying ---------- */

/** One square a kilo: solid for what always remains, paler for what sometimes does. */
function Waffle({ low, high, label }: { low: number; high: number; label: string }) {
  return <div className="guide-waffle" role="img" aria-label={label}>{Array.from({ length: 100 }, (_, index) => <i key={index} data-left={index < low ? "sure" : index < high ? "maybe" : undefined} />)}</div>;
}

function Photo({ photo, language, caption, value }: { photo: GuidePhoto; language: Language; caption?: string; value?: string }) {
  return <figure className="guide-photo"><img src={guidePhotoPath(photo.file)} width={photo.width} height={photo.height} alt={photo.alt[language]} loading="lazy" decoding="async" />
    {(caption || value) && <figcaption>{caption && <span>{caption}</span>}{value && <strong>{value}</strong>}</figcaption>}</figure>;
}

const HEAT: Range = [30, 70];
const heatAt = (degrees: number) => ((degrees - HEAT[0]) / (HEAT[1] - HEAT[0])) * 100;
function HeatScale({ zones, language }: { zones: CropGuideData["drying"]["heat"]["zones"]; language: Language }) {
  return <div className="guide-heat"><div aria-hidden="true">{zones.map((zone) => <i key={zone.from} data-tone={zone.tone} style={{ left: `${heatAt(zone.from)}%`, width: `${heatAt(zone.to) - heatAt(zone.from)}%` }} />)}
    {[30, 40, 50, 60, 70].map((degrees) => <span key={degrees} style={{ left: `${heatAt(degrees)}%` }}>{degrees}°</span>)}</div>
    <ul>{zones.map((zone) => <li key={zone.from} data-tone={zone.tone}><strong>{zone.label[language]}</strong><span>{zone.text[language]}</span></li>)}</ul></div>;
}

/* ---------- grades ---------- */

function LimitSlider({ label, value, text, scale, cuts, lowIsGood, onChange }: { label: string; value: number; text: string; scale: Range; cuts: { special: number; standard: number }; lowIsGood: boolean; onChange: (value: number) => void }) {
  const id = useId(), at = (point: number) => ((point - scale[0]) / (scale[1] - scale[0])) * 100;
  const good = "var(--grade-special)", fair = "var(--grade-standard)", poor = "var(--grade-below)", first = lowIsGood ? cuts.special : cuts.standard, second = lowIsGood ? cuts.standard : cuts.special;
  const track = `linear-gradient(90deg, ${lowIsGood ? good : poor} ${at(first)}%, ${fair} ${at(first)}% ${at(second)}%, ${lowIsGood ? poor : good} ${at(second)}%)`;
  return <div className="guide-slider"><label htmlFor={id}>{label}</label><output htmlFor={id}>{text}</output>
    <input id={id} type="range" min={scale[0]} max={scale[1]} step={lowIsGood ? 0.5 : 5} value={value} aria-valuetext={text} style={{ "--track": track } as CSSProperties} onChange={(event) => onChange(Number(event.target.value))} />
    <div aria-hidden="true">{[first, second].map((cut, index) => <span key={cut} data-side={index ? "after" : "before"} style={{ left: `${at(cut)}%` }}>{cut}</span>)}</div></div>;
}

const MOISTURE_SCALE: Range = [8, 18];
function GradeFinder({ grades, language }: { grades: CropGuideData["grades"]; language: Language }) {
  const copy = COPY[language];
  const [kind, setKind] = useState(0), [moisture, setMoisture] = useState(grades.start.moisture), [litre, setLitre] = useState(grades.start.litre);
  const pill = useSlidingPill<HTMLDivElement>(`${kind}|${language}`);
  const { limits } = grades.limits[kind], result = gradeOf(limits, moisture, litre);
  const needs = result.next && result.held.map((item) => item === "moisture" ? copy.moistureMost(result.next!.moisture) : copy.litreLeast(result.next!.litre)).join(copy.and);
  return <div className="guide-card guide-finder">
    {grades.limits.length > 1 && <div ref={pill} className="fx-segmented" role="group" aria-label={copy.cleaning}>{grades.limits.map((item, index) => <button key={index} type="button" aria-pressed={kind === index} onClick={() => setKind(index)}>{item.label![language]}</button>)}</div>}
    <LimitSlider label={copy.moistureLabel} value={moisture} text={`${moisture}%`} scale={MOISTURE_SCALE} cuts={{ special: limits.special.moisture, standard: limits.standard.moisture }} lowIsGood onChange={setMoisture} />
    <LimitSlider label={copy.litreLabel} value={litre} text={`${litre} ${copy.grams}`} scale={grades.litreScale} cuts={{ special: limits.special.litre, standard: limits.standard.litre }} lowIsGood={false} onChange={setLitre} />
    <div className="guide-grade" data-grade={result.grade} role="status"><span aria-hidden="true">{result.grade === "special" ? <Check size={18} /> : result.grade === "standard" ? <Check size={18} /> : <TrendingDown size={18} />}</span>
      <div><strong>{copy[result.grade]}</strong><p>{needs ? copy.need(needs, result.grade === "below" ? copy.standard : copy.special) : copy.specialText}</p></div></div>
    <p className="guide-small">{copy.others}</p>
  </div>;
}

/** Sieve holes side by side at one scale, so 5 and 8 mm look as different as they are. */
function Sieves({ grades, language }: { grades: CropGuideData["grades"]; language: Language }) {
  const copy = COPY[language];
  const [mark, setMark] = useState(0), pill = useSlidingPill<HTMLDivElement>(`${mark}|${language}`);
  const largest = Math.max(...grades.sieves.flatMap((item) => item.holes.map((hole) => hole.mm)));
  return <div className="guide-card guide-sieves"><h3>{copy.sieves}</h3><p>{grades.sievesNote[language]}</p>
    {grades.sieves.length > 1 && <div ref={pill} className="fx-segmented" role="group" aria-label={copy.mark}>{grades.sieves.map((item, index) => <button key={index} type="button" aria-pressed={mark === index} onClick={() => setMark(index)}>{item.label[language]}</button>)}</div>}
    <ul>{grades.sieves[mark].holes.map((hole, index) => <li key={index}><span aria-hidden="true"><i style={{ "--size": hole.mm / largest } as CSSProperties} /></span><strong>{hole.mm} {copy.mm}</strong><small>{hole.name[language]}</small></li>)}</ul>
    <p className="guide-small">{copy.sieveHint}</p></div>;
}

/* ---------- the page ---------- */

/** The dearer and cheaper months, when past years agree on them; the same reading the price page writes as a sentence. */
function useSeason(crop: CropGuideData["crop"]) {
  // The same keys as the price pages (useCropPrices.ts), so a reader coming from one downloads nothing again.
  const file = useQuery({ queryKey: [`${crop}-file`], queryFn: () => readJson<PepperHub | CardamomHub>(crop === "pepper" ? PEPPER_FILE : CARDAMOM_FILE), staleTime: Infinity, retry: 1 });
  const season = useMemo(() => file.data?.months.length ? seasonalPattern(detrended(file.data.months.map(([month, price]): [string, number] => [month, price]))) : null, [file.data]);
  return { pending: file.isPending, season: season?.high && season.low ? { ...season, high: season.high, low: season.low } : null };
}

export function CropGuide({ guide }: { guide: CropGuideData }) {
  const { language } = useLanguage();
  const copy = COPY[language], { harvest, drying, grades, storing, selling, production } = guide;
  const month = Number(calendarTodayIST().slice(5, 7)), { season, pending } = useSeason(guide.crop);
  const Drawing = guide.crop === "pepper" ? Spike : Capsule, [low, high] = drying.recovery;
  const steps = (items: typeof storing.steps) => items.map((step) => ({ icon: step.icon, title: step.title[language], text: step.text[language] }));
  const states = [...production.rows].sort((a, b) => b.tonnes - a.tonnes), top = states[0].tonnes;
  return <div className="page-stack home pepper pepper-hub crop-guide" lang={language}>
    <GuideHero photo={{ src: guidePhotoPath(guide.hero.file), small: guidePhotoPath(`${guide.hero.file}-800`), alt: guide.hero.alt[language], width: guide.hero.width, height: guide.hero.height }}
      back={{ to: guide.hub, label: guide.crop === "pepper" ? copy.pepperBack : copy.cardamomBack }} title={guide.title[language]} intro={guide.intro[language]}
      facts={guide.facts.map((fact) => ({ value: fact.value[language], label: fact.label[language] }))} />
    <div className="pepper-flow">
      <SectionBar language={language} sections={[["harvest", copy.jumpHarvest], ["drying", copy.jumpDrying], ["grades", copy.jumpGrades], ["storing", copy.jumpStoring], ["selling", copy.jumpSelling]].map(([key, label]) => ({ key, label }))} />

      <Chapter id="harvest" title={copy.harvest} hint={harvest.note[language]} sources={harvest.sources} language={language}>
        <div className="guide-pair">
          <div className="guide-card"><h3>{copy.calendar}</h3>
            <MonthCalendar language={language} month={month} rows={[...harvest.seasons.map((row) => ({ label: row.label[language], months: row.months })),
              ...(season ? [{ label: copy.dearer, months: [...season.high], tone: "high" as const, icon: <TrendingUp size={16} aria-hidden="true" /> }, { label: copy.cheaper, months: [...season.low], tone: "low" as const, icon: <TrendingDown size={16} aria-hidden="true" /> }] : [])]} />
            {season ? <p className="guide-small">{copy.seasonNote(season.spread_percent, season.consistent_years, season.years)}</p> : pending && <div className="guide-season-wait" aria-hidden="true" />}</div>
          <div className="guide-card"><h3>{copy.ripeness}</h3>
            <ol className="guide-stages">{harvest.stages.map((stage, index) => <li key={index} data-stage={["early", "right", "late"][index]}><Drawing stage={index} /><div><strong>{index === 1 && <Check size={16} aria-hidden="true" />}{stage.title[language]}</strong><p>{stage.text[language]}</p></div></li>)}</ol>
            <p className="guide-small">{copy.drawing}</p></div>
        </div>
      </Chapter>

      <Chapter id="drying" title={copy.drying} sources={drying.sources} language={language}>
        <div className="guide-card guide-hundred"><h3>{copy.hundred}</h3>
          <div><Photo photo={drying.fresh} language={language} caption={copy.fresh} value={copy.kgOf(100, 100).replace("100–", "")} />
            <Waffle low={low} high={high} label={copy.waffle(low, high)} />
            <Photo photo={drying.dried} language={language} caption={copy.dry} value={copy.kgOf(low, high)} /></div>
          <dl><dt>{copy.moisture}</dt>{([["fresh", drying.moisture.fresh, drying.moisture.freshPercent], ["dry", drying.moisture.dried, drying.moisture.driedPercent]] as const).map(([key, text, percent]) => <dd key={key}><span>{copy[key]}</span><i aria-hidden="true"><b style={{ width: `${percent}%` }} /></i><strong>{text[language]}</strong></dd>)}</dl>
          {drying.recoveryNote && <p className="guide-small">{drying.recoveryNote[language]}</p>}</div>
        <div className="guide-pair">
          <div className="guide-card"><h3>{drying.timesTitle[language]}</h3><TimeBars rows={drying.times.map((row) => ({ label: row.label[language], hours: row.hours, text: row.text[language], best: row.best }))} />
            <p>{drying.timesNote[language]}</p></div>
          <div className="guide-card"><h3><ThermometerSun size={18} aria-hidden="true" />{copy.heat}</h3><HeatScale zones={drying.heat.zones} language={language} />
            {drying.heat.note && <p>{drying.heat.note[language]}</p>}</div>
          {drying.yard && <Photo photo={drying.yard} language={language} caption={drying.yard.alt[language]} />}
        </div>
      </Chapter>

      <Chapter id="grades" title={copy.grades} hint={copy.gradesHint} sources={grades.sources} language={language}>
        <div className="guide-pair"><GradeFinder grades={grades} language={language} /><Sieves grades={grades} language={language} /></div>
        <details className="guide-card guide-limits"><summary><span><strong>{copy.allLimits}</strong><small>{grades.intro[language]}</small></span><ChevronDown size={18} aria-hidden="true" /></summary>
          <div className="table-scroll" tabIndex={0} role="region" aria-label={copy.allLimits}><table className="pepper-years"><thead><tr>{grades.table.head.map((cell) => <th scope="col" key={cell.en}>{cell[language]}</th>)}</tr></thead>
            <tbody>{grades.table.rows.map((row) => <tr key={row.label.en}><th scope="row">{row.label[language]}</th>{row.cells.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody></table></div></details>
      </Chapter>

      <Chapter id="storing" title={copy.storing} sources={storing.sources} language={language}><StepCards steps={steps(storing.steps)} />{storing.note && <p className="guide-note">{storing.note[language]}</p>}</Chapter>
      <Chapter id="selling" title={selling.title[language]} sources={selling.sources} language={language}><StepCards steps={steps(selling.steps)} numbered={selling.numbered} /></Chapter>

      <Chapter id="growing" title={production.title[language]} hint={production.text[language]} sources={production.sources} language={language}>
        <ol className="guide-card guide-states">{states.map((row) => <li key={row.state.en} className={row.state.en === "Karnataka" ? "is-home" : undefined} style={{ "--share": row.tonnes / top } as CSSProperties}>
          <strong>{row.state[language]}</strong><span>{copy.share(Math.round((row.tonnes / production.total) * 1000) / 10)}</span><b>{copy.tonnes(count(row.tonnes))}</b><small>{copy.hectares(count(row.hectares))}</small><i aria-hidden="true" /></li>)}</ol>
      </Chapter>

      <nav className="home-actions" aria-label={copy.next}><Link to={guide.hub}><strong>{copy.price}</strong><span>{copy.priceLead}</span><ArrowRight size={18} aria-hidden="true" /></Link>
        <Link to={`${guide.hub}/sell-or-wait`}><strong>{copy.sell}</strong><span>{copy.sellLead}</span><ArrowRight size={18} aria-hidden="true" /></Link></nav>
    </div>
    <PageFaq path={guide.path} />
    <p className="panel-note guide-credits">{copy.photos}: {guidePhotos(guide).map((photo, index) => <span key={photo.file}>{index ? "; " : ""}<a href={photo.page} target="_blank" rel="noopener noreferrer">{photo.author}</a> (<a href={LICENCE_URLS[photo.licence]} target="_blank" rel="noopener noreferrer">{photo.licence}</a>)</span>)}. {copy.photoNote}.</p>
  </div>;
}
