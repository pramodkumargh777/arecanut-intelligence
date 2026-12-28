/**
 * What the harvest guides draw (components/CropGuide.tsx): each figure's numbers and labels, beside the sources in
 * pepperContent.ts and cardamomContent.ts that state them. The written HTML keeps the same facts as sentences
 * (`PEPPER_GUIDE`, `CARDAMOM_GUIDE`). Plain data, so the build can import it for the photos.
 */
import { CARDAMOM_GUIDE_PATH, CARDAMOM_PATH, CURED_RECOVERY } from "./cardamom";
import { CARDAMOM_GRADES, CARDAMOM_GUIDE, CARDAMOM_PRODUCTION, CARDAMOM_SIZES, CARDAMOM_SOURCES } from "./cardamomContent";
import type { Bilingual, SourceLink } from "./guides";
import { DRY_RECOVERY, PEPPER_GUIDE_PATH, PEPPER_PATH } from "./pepper";
import { PEPPER_GRADES, PEPPER_GUIDE, PEPPER_PRODUCTION, PEPPER_SOURCES } from "./pepperContent";

/** A photo from Wikimedia Commons, cropped and resized; its licence asks for the author, the licence and a link. */
export type GuidePhoto = { file: string; width: number; height: number; alt: Bilingual; author: string; licence: string; page: string };
const BY_SA_4 = "CC BY-SA 4.0";
const commons = (name: string) => `https://commons.wikimedia.org/wiki/File:${name}`;
export const LICENCE_URLS: Record<string, string> = { [BY_SA_4]: "https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/" };

export type Range = [low: number, high: number];
type Step = { icon: "sieve" | "dry" | "bag" | "stack" | "rub" | "size" | "lot" | "turn" | "bid" | "publish" | "tax" | "import"; title: Bilingual; text: Bilingual };
export type GradeLimits = { special: { moisture: number; litre: number }; standard: { moisture: number; litre: number } };

export type CropGuideData = {
  crop: "pepper" | "cardamom"; hub: string; path: string; title: Bilingual; intro: Bilingual; hero: GuidePhoto;
  facts: { value: Bilingual; label: Bilingual }[];
  harvest: { seasons: { label: Bilingual; months: number[] }[]; note: Bilingual; stages: [early: StageText, right: StageText, late: StageText]; sources: SourceLink[] };
  drying: {
    fresh: GuidePhoto; dried: GuidePhoto; yard?: GuidePhoto; recovery: Range; recoveryNote?: Bilingual; moisture: { fresh: Bilingual; freshPercent: number; dried: Bilingual; driedPercent: number };
    /** Hours, so that a dryer's and the sun's fit one scale. */
    times: { label: Bilingual; hours: Range; text: Bilingual; best?: boolean }[]; timesTitle: Bilingual; timesNote: Bilingual;
    heat: { zones: { from: number; to: number; tone: "start" | "good" | "bad"; label: Bilingual; text: Bilingual }[]; note?: Bilingual };
    sources: SourceLink[];
  };
  grades: {
    limits: { label: Bilingual | null; limits: GradeLimits }[]; litreScale: Range; start: { moisture: number; litre: number };
    sieves: { label: Bilingual; holes: { name: Bilingual; mm: number }[] }[]; sievesNote: Bilingual;
    table: { head: Bilingual[]; rows: { label: Bilingual; cells: string[] }[]; note?: Bilingual }; intro: Bilingual; sources: SourceLink[];
  };
  storing: { steps: Step[]; note?: Bilingual; sources: SourceLink[] };
  selling: { title: Bilingual; numbered: boolean; steps: Step[]; sources: SourceLink[] };
  production: { title: Bilingual; text: Bilingual; rows: { state: Bilingual; tonnes: number; hectares: number }[]; total: number; sources: SourceLink[] };
};
type StageText = { title: Bilingual; text: Bilingual };

const number = (text: string) => Number.parseFloat(text);
/** The first two rows of both crops' AGMARK tables are moisture (at most) and litre weight (at least). */
const limitsOf = (moisture: readonly string[], litre: readonly string[]): GradeLimits =>
  ({ special: { moisture: number(moisture[0]), litre: number(litre[0]) }, standard: { moisture: number(moisture[1]), litre: number(litre[1]) } });

export type GradeResult = { grade: "special" | "standard" | "below"; /** What keeps it from the next grade up. */ held: ("moisture" | "litre")[]; next: { moisture: number; litre: number } | null };
export function gradeOf(limits: GradeLimits, moisture: number, litre: number): GradeResult {
  const failing = (limit: GradeLimits["special"]) => [...(moisture > limit.moisture ? ["moisture" as const] : []), ...(litre < limit.litre ? ["litre" as const] : [])];
  const special = failing(limits.special), standard = failing(limits.standard);
  if (!special.length) return { grade: "special", held: [], next: null };
  return standard.length ? { grade: "below", held: standard, next: limits.standard } : { grade: "standard", held: special, next: limits.special };
}

const withoutTotal = (rows: readonly { state: Bilingual; hectares: number; tonnes: number }[]) => ({ rows: rows.slice(0, -1), total: rows.at(-1)!.tonnes });

export const PEPPER_GUIDE_DATA: CropGuideData = {
  crop: "pepper", hub: PEPPER_PATH, path: PEPPER_GUIDE_PATH, title: PEPPER_GUIDE.title, intro: PEPPER_GUIDE.intro,
  hero: { file: "black-pepper-vine", width: 1440, height: 810, alt: { kn: "ಬಳ್ಳಿಯಲ್ಲಿ ಹಸಿರು ಕಾಳುಮೆಣಸಿನ ಗೊಂಚಲು", en: "A spike of green pepper berries on the vine" }, author: "Schlawensko", licence: BY_SA_4, page: commons("Green_pepper_drupe.jpg") },
  facts: [
    { value: { kn: "7–8 ತಿಂಗಳು", en: "7–8 months" }, label: { kn: "ಹೂವಿನಿಂದ ಕೊಯ್ಲಿಗೆ", en: "flower to harvest" } },
    { value: { kn: "1 ನಿಮಿಷ", en: "1 minute" }, label: { kn: "ಕುದಿಯುವ ನೀರಿನಲ್ಲಿ ಅದ್ದುವುದು", en: "dip in boiling water" } },
    { value: { kn: "10%", en: "10%" }, label: { kn: "ಒಣಗಿದಾಗ ತೇವಾಂಶ", en: "moisture when dry" } },
    { value: { kn: `${DRY_RECOVERY.low}–${DRY_RECOVERY.high} ಕೆ.ಜಿ.`, en: `${DRY_RECOVERY.low}–${DRY_RECOVERY.high} kg` }, label: { kn: "100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಳಿನಿಂದ", en: "dry, from 100 kg green" } },
  ],
  harvest: {
    seasons: [
      { label: { kn: "ಬಯಲು ಪ್ರದೇಶ", en: "Plains" }, months: [12, 1] },
      { label: { kn: "ಪಶ್ಚಿಮ ಘಟ್ಟದ ಎತ್ತರ", en: "High ranges" }, months: [1, 2, 3, 4] },
    ],
    note: { kn: "ಹೂ ಬಿಟ್ಟ 7–8 ತಿಂಗಳಲ್ಲಿ ಕಾಳು ಬಲಿಯುತ್ತದೆ.", en: "Berries mature 7–8 months after flowering." },
    stages: [
      { title: { kn: "ಇನ್ನೂ ಬೇಡ", en: "Not yet" }, text: { kn: "ಎಲ್ಲ ಕಾಳು ಹಸಿರು. ಹಳದಿ ಕಾಣುವವರೆಗೆ ಕಾಯಿರಿ.", en: "Every berry is still green. Wait for the first yellow." } },
      { title: { kn: "ಈಗ ಕೊಯ್ಯಿರಿ", en: "Pick now" }, text: { kn: "ಗೊಂಚಲಿನಲ್ಲಿ ಒಂದೆರಡು ಕಾಳು ಹಳದಿಯಾಗಿವೆ.", en: "One or two berries on the spike have turned yellow." } },
      { title: { kn: "ತಡವಾಯಿತು", en: "Too late" }, text: { kn: "ಹೆಚ್ಚು ಹಣ್ಣಾದರೆ ಕಾಳು ಉದುರುತ್ತದೆ, ಹಕ್ಕಿಗಳೂ ತಿನ್ನುತ್ತವೆ.", en: "Over-ripe berries drop, and birds take them." } },
    ],
    sources: [PEPPER_SOURCES.iisr],
  },
  drying: {
    fresh: { file: "black-pepper-harvest", width: 880, height: 587, alt: { kn: "ಬುಟ್ಟಿಯಲ್ಲಿ ಕೊಯ್ದ ಹಸಿ ಕಾಳುಮೆಣಸು", en: "Freshly picked pepper spikes in baskets" }, author: "Tonbi ko", licence: BY_SA_4, page: commons("Cropped_pepper_seed.JPG") },
    dried: { file: "black-pepper-dried", width: 880, height: 586, alt: { kn: "ಒಣಗಿದ ಕಪ್ಪು ಕಾಳುಮೆಣಸು", en: "Dried black peppercorns" }, author: "Xitop753", licence: BY_SA_4, page: commons("Black_Peppercorns.jpg") },
    yard: { file: "black-pepper-drying-yard", width: 880, height: 587, alt: { kn: "ಮುನ್ನಾರ್ ಬೆಟ್ಟದಲ್ಲಿ ಮನೆಯ ತಾರಸಿಯ ಮೇಲೆ ಹಾಳೆಗಳಲ್ಲಿ ಒಣಗುತ್ತಿರುವ ಕಾಳುಮೆಣಸು", en: "Pepper drying on sheets on a flat roof in the Munnar hills, Kerala" }, author: "Rainer Halama", licence: BY_SA_4, page: commons("Pepper_drying_in_Munnar_Hills-WUS07148.jpg") },
    recovery: [DRY_RECOVERY.low, DRY_RECOVERY.high], recoveryNote: { kn: "ಎಷ್ಟು ಒಣ ಕಾಳು ಸಿಗುತ್ತದೆ ಎಂಬುದು ತಳಿಯ ಮೇಲೆ ಅವಲಂಬಿಸಿದೆ.", en: "How much dry pepper is left depends on the variety." },
    moisture: { fresh: { kn: "65–70%", en: "65–70%" }, freshPercent: 67.5, dried: { kn: "10%", en: "10%" }, driedPercent: 10 },
    timesTitle: { kn: "ಒಂದು ನಿಮಿಷದ ಅದ್ದುವಿಕೆ ಎರಡು ದಿನ ಉಳಿಸುತ್ತದೆ", en: "A one-minute dip saves about two days" },
    times: [
      { label: { kn: "ಕುದಿಯುವ ನೀರಿನಲ್ಲಿ ಅದ್ದಿದರೆ", en: "Dipped in boiling water" }, hours: [72, 96], text: { kn: "3–4 ದಿನ", en: "3–4 days" }, best: true },
      { label: { kn: "ಅದ್ದದಿದ್ದರೆ", en: "Not dipped" }, hours: [120, 144], text: { kn: "5–6 ದಿನ", en: "5–6 days" } },
    ],
    timesNote: { kn: "ರಂಧ್ರವಿರುವ ಪಾತ್ರೆಯಲ್ಲಿ ಅದ್ದಿ ತೆಗೆಯಿರಿ. ಬಣ್ಣ ಒಂದೇ ರೀತಿ ಕಪ್ಪಾಗುತ್ತದೆ; ದೂಳು, ಸೂಕ್ಷ್ಮಜೀವಿಗಳೂ ಕಡಿಮೆಯಾಗುತ್ತವೆ. ಸ್ವಚ್ಛ ಕಾಂಕ್ರೀಟ್ ಅಂಗಳ, ಬಿದಿರಿನ ಚಾಪೆ ಅಥವಾ ಪಿವಿಸಿ ಹಾಳೆಯ ಮೇಲೆ ಒಣಗಿಸಿ.", en: "Use a perforated vessel. The colour comes out an even black, with less dust and fewer microbes. Dry on clean concrete, bamboo mats or PVC sheets." },
    heat: {
      zones: [
        { from: 30, to: 55, tone: "good", label: { kn: "55°C ಒಳಗೆ", en: "Below 55°C" }, text: { kn: "ಯಂತ್ರದಲ್ಲಿ ಒಣಗಿಸಲು ಸರಿ", en: "Right for a mechanical dryer" } },
        { from: 55, to: 70, tone: "bad", label: { kn: "55°C ಮೇಲೆ", en: "55°C and above" }, text: { kn: "ಇಷ್ಟು ಬಿಸಿ ಬೇಡ", en: "Too hot" } },
      ],
      note: { kn: "ತೇವಾಂಶ 12% ಕ್ಕಿಂತ ಹೆಚ್ಚು ಉಳಿದರೆ ಶಿಲೀಂಧ್ರ ಬೆಳೆದು ಕಾಳು ತಿನ್ನಲು ಅಯೋಗ್ಯವಾಗಬಹುದು.", en: "Left above 12% moisture, fungus can grow and make the pepper unfit to eat." },
    },
    sources: [PEPPER_SOURCES.iisr],
  },
  grades: {
    limits: [
      { label: PEPPER_GUIDE.grades.columns.cleaned, limits: limitsOf(PEPPER_GRADES[0].cleaned, PEPPER_GRADES[1].cleaned) },
      { label: PEPPER_GUIDE.grades.columns.uncleaned, limits: limitsOf(PEPPER_GRADES[0].uncleaned, PEPPER_GRADES[1].uncleaned) },
    ],
    litreScale: [460, 550], start: { moisture: 12, litre: 495 },
    sieves: [{ label: { kn: "ದಪ್ಪ ಕಾಳು", en: "Bold grades" }, holes: [{ name: { kn: "TGEB", en: "TGEB" }, mm: 4.25 }, { name: { kn: "TGSEB", en: "TGSEB" }, mm: 4.75 }] }],
    sievesNote: { kn: "ಈ ಜರಡಿಯಲ್ಲಿ ಉಳಿಯುವ ಕಾಳು ದಪ್ಪ ದರ್ಜೆಗೆ ಸೇರುತ್ತದೆ. ‘ಮಲಬಾರ್’ ಗುರುತಿಗೆ ಲೀಟರ್ ತೂಕ 550 ಗ್ರಾಂ ಬೇಕು.", en: "Berries that stay on this sieve count as bold. The “Malabar” mark needs 550 g a litre." },
    table: { head: [PEPPER_GUIDE.grades.tiers, PEPPER_GUIDE.grades.columns.cleaned, PEPPER_GUIDE.grades.columns.uncleaned], rows: PEPPER_GRADES.map((row) => ({ label: row.label, cells: [row.cleaned.join(" / "), row.uncleaned.join(" / ")] })) },
    intro: { kn: "ಖರೀದಿದಾರರು ಕೇಳುವ ‘ಲೀಟರ್ ತೂಕ’ ಎಂದರೆ ಒಂದು ಲೀಟರ್ ಅಳತೆಯ ಕಾಳಿನ ತೂಕ; ತುಂಬಿದ ಕಾಳು ಹೆಚ್ಚು ತೂಗುತ್ತದೆ.", en: "The “litre weight” buyers ask for is the weight of one litre of berries; well-filled berries weigh more." },
    sources: [PEPPER_SOURCES.agmark],
  },
  storing: {
    steps: [
      { icon: "sieve", title: { kn: "ತೂರಿ, ಜರಡಿ ಹಿಡಿಯಿರಿ", en: "Winnow and sieve" }, text: { kn: "ಕಡ್ಡಿ, ಜೊಳ್ಳು, ಸಣ್ಣ ಕಾಳು, ದೂಳು ತೆಗೆಯಿರಿ.", en: "Take out stems, light berries, pinheads and dust." } },
      { icon: "dry", title: { kn: "10% ಕ್ಕಿಂತ ಕಡಿಮೆ ತೇವ", en: "Below 10% moisture" }, text: { kn: "ಮಳೆಗಾಲದಲ್ಲಿ ಕಾಳು ಗಾಳಿಯ ತೇವ ಹೀರುತ್ತದೆ.", en: "Pepper draws moisture from the air in the rains." } },
      { icon: "bag", title: { kn: "ಒಳಪದರವಿರುವ ಚೀಲ", en: "Lined bags" }, text: { kn: "ಒಳಪದರವಿರುವ ಚೀಲಗಳಲ್ಲಿ ತುಂಬಿ.", en: "Pack it in bags with an inner lining." } },
      { icon: "stack", title: { kn: "ನೆಲದಿಂದ ಎತ್ತರದಲ್ಲಿ", en: "Off the floor" }, text: { kn: "ಮರದ ಹಲಗೆಗಳ ಮೇಲೆ ಪೇರಿಸಿ.", en: "Stack the bags on wooden pallets." } },
    ],
    note: { kn: "ಹೀಗೆ ಶುಚಿಗೊಳಿಸಿದ್ದು ‘ಗಾರ್ಬಲ್ಡ್’, ಹಾಗೆಯೇ ಮಾರುವುದು ‘ಅನ್‌ಗಾರ್ಬಲ್ಡ್’. ಶುಚಿಗೊಳಿಸಿ ವಿಂಗಡಿಸಿದರೆ ಹೆಚ್ಚು ಆದಾಯ ಸಿಗುತ್ತದೆ ಎನ್ನುತ್ತದೆ ಐಐಎಸ್‌ಆರ್.", en: "Cleaned like this it is “garbled”; sold as it is, “ungarbled”. IISR says cleaning and grading help growers get higher returns." },
    sources: [PEPPER_SOURCES.iisr],
  },
  selling: {
    title: { kn: "ಮಾರುವ ಮೊದಲು ತಿಳಿದಿರಲಿ", en: "Before you sell" }, numbered: false,
    steps: [
      { icon: "tax", title: { kn: "ತಮ್ಮ ತೋಟದ ಬೆಳೆಗೆ ಜಿಎಸ್‌ಟಿ ಇಲ್ಲ", en: "No GST on your own crop" }, text: PEPPER_GUIDE.sections[3].points[0] },
      { icon: "import", title: { kn: "ಆಮದಿಗೆ ₹500 ಕನಿಷ್ಠ", en: "A ₹500 floor on imports" }, text: PEPPER_GUIDE.sections[3].points[1] },
    ],
    sources: [PEPPER_SOURCES.gst, PEPPER_SOURCES.parliament],
  },
  production: { title: PEPPER_GUIDE.production.heading, text: PEPPER_GUIDE.production.text, ...withoutTotal(PEPPER_PRODUCTION.rows), sources: [PEPPER_SOURCES.dasd] },
};

export const CARDAMOM_GUIDE_DATA: CropGuideData = {
  crop: "cardamom", hub: CARDAMOM_PATH, path: CARDAMOM_GUIDE_PATH, title: CARDAMOM_GUIDE.title, intro: CARDAMOM_GUIDE.intro,
  hero: { file: "cardamom-plant", width: 1440, height: 810, alt: { kn: "ಏಲಕ್ಕಿ ಗಿಡದ ಬುಡದಲ್ಲಿ ಹೂ ಮತ್ತು ಹಸಿರು ಕಾಯಿ", en: "A cardamom flower and green capsule at the foot of the plant" }, author: "T. R. Shankar Raman", licence: "CC BY-SA 3.0", page: commons("Cardamom_inflorescence_and_fruit_IMG20170901151108.jpg") },
  facts: [
    { value: { kn: "120–135 ದಿನ", en: "120–135 days" }, label: { kn: "ಕಾಯಿ ಕಟ್ಟಿದ ನಂತರ ಬಲಿಯಲು", en: "fruit set to maturity" } },
    { value: { kn: "50–55°C", en: "50–55°C" }, label: { kn: "ಒಣಗಿಸುವ ಕೊನೆಯ ಬಿಸಿ", en: "to finish curing" } },
    { value: { kn: "10–12%", en: "10–12%" }, label: { kn: "ಒಣಗಿದಾಗ ತೇವಾಂಶ", en: "moisture when dry" } },
    { value: { kn: `${CURED_RECOVERY.low}–${CURED_RECOVERY.high} ಕೆ.ಜಿ.`, en: `${CURED_RECOVERY.low}–${CURED_RECOVERY.high} kg` }, label: { kn: "100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಯಿಯಿಂದ", en: "dry, from 100 kg fresh" } },
  ],
  harvest: {
    seasons: [
      { label: { kn: "ಕರ್ನಾಟಕ", en: "Karnataka" }, months: [8, 9, 10, 11, 12, 1] },
      { label: { kn: "ಕೇರಳ, ತಮಿಳುನಾಡು", en: "Kerala, Tamil Nadu" }, months: [6, 7, 8, 9, 10, 11, 12, 1, 2] },
    ],
    note: { kn: "15–30 ದಿನಗಳಿಗೊಮ್ಮೆ ಕೊಯ್ಯಲಾಗುತ್ತದೆ.", en: "Picked in rounds, 15–30 days apart." },
    stages: [
      { title: { kn: "ಇನ್ನೂ ಬೇಡ", en: "Not yet" }, text: { kn: "ಬಲಿಯದೆ ಕೊಯ್ದರೆ ತೂಕ ಮತ್ತು ಬೆಲೆ ಕಡಿಮೆ.", en: "Picked too early, it loses weight and price." } },
      { title: { kn: "ಈಗ ಕೊಯ್ಯಿರಿ", en: "Pick now" }, text: { kn: "ಸಿಪ್ಪೆ ಕಡು ಹಸಿರು, ಒಳಗಿನ ಬೀಜ ಕಪ್ಪು.", en: "The rind is dark green and the seeds inside are black." } },
      { title: { kn: "ತಡವಾಯಿತು", en: "Too late" }, text: { kn: "ಒಣಗಿಸುವಾಗ ಹಸಿರು ಬಣ್ಣ ಹೋಗಿ ಕಾಯಿ ಒಡೆಯುತ್ತದೆ.", en: "It loses its green and splits in curing." } },
    ],
    sources: [CARDAMOM_SOURCES.iisr],
  },
  drying: {
    fresh: { file: "cardamom-fresh", width: 880, height: 586, alt: { kn: "ಚೀಲದಲ್ಲಿ ಕೊಯ್ದ ಹಸಿ ಏಲಕ್ಕಿ", en: "Freshly picked cardamom capsules in a sack" }, author: "Athulvis", licence: BY_SA_4, page: commons("Cardamom_raw.jpg") },
    dried: { file: "cardamom-cured", width: 880, height: 587, alt: { kn: "ಒಣಗಿಸಿದ ಹಸಿರು ಏಲಕ್ಕಿ", en: "Cured green cardamom" }, author: "Karikkan", licence: BY_SA_4, page: commons("Cardamom_dry.jpg") },
    recovery: [CURED_RECOVERY.low, CURED_RECOVERY.high],
    moisture: { fresh: { kn: "ಸುಮಾರು 80%", en: "About 80%" }, freshPercent: 80, dried: { kn: "10–12%", en: "10–12%" }, driedPercent: 11 },
    timesTitle: { kn: "ಯಾವ ವಿಧಾನಕ್ಕೆ ಎಷ್ಟು ಸಮಯ", en: "How long each way takes" },
    times: [
      { label: { kn: "ಎಲ್‌ಪಿಜಿ ಅಥವಾ ಡೀಸೆಲ್ ಡ್ರೈಯರ್", en: "LPG or diesel dryer" }, hours: [16, 18], text: { kn: "16–18 ಗಂಟೆ", en: "16–18 hours" }, best: true },
      { label: { kn: "ಸೌದೆಯ ಗೂಡು", en: "Flue-heated chamber" }, hours: [24, 30], text: { kn: "24–30 ಗಂಟೆ", en: "24–30 hours" } },
      { label: { kn: "ಬಿಸಿಲು", en: "Sun" }, hours: [120, 144], text: { kn: "5–6 ದಿನ", en: "5–6 days" } },
    ],
    timesNote: { kn: "ಬಿಸಿಲಿನಲ್ಲಿ ಬಣ್ಣ ಮಾಸಿ ಕಾಯಿ ಒಡೆಯುವುದರಿಂದ ಬೆಲೆ ಕಡಿಮೆ.", en: "The sun fades the colour and splits the capsules, so they earn less." },
    heat: {
      zones: [
        { from: 40, to: 45, tone: "start", label: { kn: "40–45°C", en: "40–45°C" }, text: { kn: "ಇಲ್ಲಿಂದ ಆರಂಭಿಸಿ", en: "Start here" } },
        { from: 50, to: 55, tone: "good", label: { kn: "50–55°C", en: "50–55°C" }, text: { kn: "ನಿಧಾನವಾಗಿ ಇಲ್ಲಿಗೆ ಏರಿಸಿ", en: "Rise slowly to here" } },
        { from: 55, to: 70, tone: "bad", label: { kn: "55°C ಮೇಲೆ", en: "Above 55°C" }, text: { kn: "ಕಾಯಿ ಕಂದಾಗಿ ಎಣ್ಣೆ ಅಂಶ ಹೋಗುತ್ತದೆ", en: "Capsules brown and lose their oil" } },
      ],
    },
    sources: [CARDAMOM_SOURCES.iisr],
  },
  grades: {
    limits: [{ label: null, limits: limitsOf([CARDAMOM_GRADES[0].special, CARDAMOM_GRADES[0].standard], [CARDAMOM_GRADES[1].special, CARDAMOM_GRADES[1].standard]) }],
    litreScale: [330, 480], start: { moisture: 12, litre: 410 },
    sieves: [["alleppey", CARDAMOM_GUIDE.sizes.columns.alleppey], ["coorg", CARDAMOM_GUIDE.sizes.columns.coorg]].map(([key, label]) => ({
      label: label as Bilingual, holes: CARDAMOM_SIZES.map((row) => { const [kn, en] = [row.label.kn, row.label.en].map((text) => text.replace(/ \(.*/, "")), code = row.label.en.match(/\((\w+) \/ (\w+)\)/)!; const mark = key === "alleppey" ? code[1] : code[2];
        return { name: { kn: `${mark} · ${kn}`, en: `${mark} · ${en}` }, mm: number(key === "alleppey" ? row.alleppey : row.coorg) }; }) })),
    sievesNote: CARDAMOM_GUIDE.sizes.intro,
    table: { head: [CARDAMOM_GUIDE.grades.columns.limit, CARDAMOM_GUIDE.grades.columns.special, CARDAMOM_GUIDE.grades.columns.standard], rows: CARDAMOM_GRADES.map((row) => ({ label: row.label, cells: [row.special, row.standard] })) },
    intro: CARDAMOM_GUIDE.grades.intro, sources: [CARDAMOM_SOURCES.agmark],
  },
  storing: {
    steps: [
      { icon: "rub", title: { kn: "ಬೆಚ್ಚಗಿರುವಾಗಲೇ ಉಜ್ಜಿ", en: "Rub while warm" }, text: { kn: "ಡ್ರೈಯರ್‌ನಿಂದ ತೆಗೆದ ಕೂಡಲೇ ಉಜ್ಜಿ ಪಾಲಿಶ್ ಮಾಡಿ.", en: "Rub the capsules clean straight from the dryer." } },
      { icon: "size", title: { kn: "ಗಾತ್ರದ ಪ್ರಕಾರ ವಿಂಗಡಿಸಿ", en: "Grade by size" }, text: { kn: "ಜರಡಿಯಿಂದ ದಪ್ಪ, ಸಣ್ಣ ಕಾಯಿ ಬೇರೆ ಮಾಡಿ.", en: "Separate large and small capsules on sieves." } },
      { icon: "bag", title: { kn: "ಒಳಪದರವಿರುವ ಗೋಣಿಚೀಲ", en: "Lined gunny bags" }, text: { kn: "ಒಳಗೆ 300 ಗೇಜ್ ಕಪ್ಪು ಪಾಲಿಥೀನ್ ಇರಲಿ.", en: "With 300-gauge black polythene inside." } },
      { icon: "stack", title: { kn: "ಮರದ ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಇಡಿ", en: "Keep in wooden boxes" }, text: { kn: "ತಂಪಾದ, ಒಣ, ಗಾಳಿಯಾಡುವ ಜಾಗದಲ್ಲಿ.", en: "Somewhere cool, dry and airy." } },
    ],
    sources: [CARDAMOM_SOURCES.iisr],
  },
  selling: {
    title: { kn: "ಹರಾಜು ಹೇಗೆ ನಡೆಯುತ್ತದೆ", en: "How the auctions work" }, numbered: true,
    steps: [
      { icon: "lot", title: { kn: "ಬೆಳೆಗಾರರ ಲಾಟ್", en: "A grower's lot" }, text: { kn: "ಪ್ರತಿ ಲಾಟ್‌ಗೂ ಬೇರೆ ಬಿಡ್, ಬೇರೆ ಬೆಲೆ.", en: "Each lot is bid for, and priced, on its own." } },
      { icon: "turn", title: { kn: "ಸರದಿಯ ಹರಾಜುದಾರ", en: "The day's auctioneer" }, text: { kn: "ಪರವಾನಗಿ ಪಡೆದ ಹರಾಜುದಾರರು ಸರದಿಯಲ್ಲಿ ನಡೆಸುತ್ತಾರೆ.", en: "Licensed auctioneers take turns." } },
      { icon: "bid", title: { kn: "ಎರಡೂ ಕೇಂದ್ರದಿಂದ ಬಿಡ್", en: "Bids from two centres" }, text: { kn: "ಪುಟ್ಟಡಿ (ಕೇರಳ) ಮತ್ತು ಬೋಡಿನಾಯಕನೂರು (ತಮಿಳುನಾಡು), 2021 ರಿಂದ ಒಂದೇ ಸಮಯದಲ್ಲಿ.", en: "Puttady (Kerala) and Bodinayakanur (Tamil Nadu), at the same time since 2021." } },
      { icon: "publish", title: { kn: "ದರ ಪ್ರಕಟಣೆ", en: "Prices published" }, text: { kn: "ಲಾಟ್, ಪ್ರಮಾಣ, ಕನಿಷ್ಠ, ಗರಿಷ್ಠ, ಸರಾಸರಿ ದರವನ್ನು ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಪ್ರಕಟಿಸುತ್ತದೆ.", en: "The Spices Board gives lots, quantity, and lowest, highest and average price." } },
    ],
    sources: [CARDAMOM_SOURCES.eauction, CARDAMOM_SOURCES.auctions],
  },
  production: { title: CARDAMOM_GUIDE.production.heading, text: CARDAMOM_GUIDE.production.text, ...withoutTotal(CARDAMOM_PRODUCTION), sources: [CARDAMOM_SOURCES.dasd] },
};

export const guidePhotoPath = (file: string, extension = ".webp") => `/guide-photos/${file}${extension}`;
/** A guide's photos as written HTML, which image search reads. */
export const guideFigure = (photo: GuidePhoto) => `<figure><img src="${guidePhotoPath(photo.file)}" width="${photo.width}" height="${photo.height}" style="max-width:100%;height:auto" loading="lazy" alt="${photo.alt.kn} · ${photo.alt.en}"><figcaption>${photo.alt.kn} · ${photo.alt.en}. ${photo.author}, ${photo.licence}</figcaption></figure>`;
export const guidePhotos = (guide: CropGuideData) => [guide.hero, guide.drying.fresh, ...(guide.drying.yard ? [guide.drying.yard] : []), guide.drying.dried];
