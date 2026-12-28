/**
 * Words for the black pepper pages that the site build and the app both show: the harvest-to-sale guide and the
 * "common questions", which are answered from the same rows as the page. Every statement of fact in the guide comes
 * from the published source linked beside it (read on 25 Dec 2026). Plain data only, so the build can import it.
 */
import { formatCalendarDate, formatPeriodKannada, MONTH_NAMES_EN, MONTH_NAMES_KN } from "../../../shared/dates";
import { seasonalPattern } from "../../../shared/hold-history";
import type { FaqItem } from "./faq";
import type { Bilingual, SourceLink } from "./guides";
import { coopPepperOn, coopPepperTown, detrended, DRY_RECOVERY, latestQuotes, pepperMarketName, REFERENCE_MARKETS, referenceOn, type CoopPepperRate, type PepperPlace, type PepperRow, type PepperTownData } from "./pepper";

export const PEPPER_SOURCES = {
  agmarknet: { label: "AGMARKNET · data.gov.in", url: "https://www.data.gov.in/resource/variety-wise-daily-market-prices-data-commodity" },
  iisr: { label: "ICAR-IISR · Black pepper", url: "https://spices.res.in/storage/app/public/pdfs/PEPPER/3ENG.pdf" },
  agmark: { label: "AGMARK · Spices Grading and Marking Rules, 2012", url: "https://www.dmi.gov.in/Documents/SpicesGMRules2012.pdf" },
  dasd: { label: "DASD · Spices, 2025-26 third advance estimates", url: "https://dasd.kerala.gov.in/storage/2025/03/Spices-Statewise-and-Cropwise-2025-26-AE3.pdf" },
  parliament: { label: "Lok Sabha question 2987, 10 March 2026", url: "https://www.ykcwadiyar.in/wp-content/uploads/questions/AU2987_bQIUgd.pdf" },
  gst: { label: "CBIC · Circular 247/04/2025-GST", url: "https://cbic-gst.gov.in/pdf/GST-Circular.pdf" },
} satisfies Record<string, SourceLink>;

type GuideSection = { heading: Bilingual; points: Bilingual[]; sources: SourceLink[] };

/** Area ('000 ha) and production (tonnes), DASD third advance estimates for 2025-26. */
export const PEPPER_PRODUCTION = {
  year: "2025-26",
  rows: [
    { state: { kn: "ಕರ್ನಾಟಕ", en: "Karnataka" }, hectares: 209605, tonnes: 63387 },
    { state: { kn: "ಕೇರಳ", en: "Kerala" }, hectares: 69806, tonnes: 21714 },
    { state: { kn: "ಮೇಘಾಲಯ", en: "Meghalaya" }, hectares: 3288, tonnes: 3803 },
    { state: { kn: "ಅಸ್ಸಾಂ", en: "Assam" }, hectares: 4052, tonnes: 3010 },
    { state: { kn: "ತಮಿಳುನಾಡು", en: "Tamil Nadu" }, hectares: 8189, tonnes: 1935 },
    { state: { kn: "ಭಾರತ (ಒಟ್ಟು)", en: "India (total)" }, hectares: 298399, tonnes: 95431 },
  ],
} as const;

/** AGMARK limits for cleaned ("processed") and uncleaned whole black pepper: Schedules VI and VII of the 2012 rules. */
export const PEPPER_GRADES: { label: Bilingual; cleaned: [string, string]; uncleaned: [string, string] }[] = [
  { label: { kn: "ತೇವಾಂಶ (ಗರಿಷ್ಠ)", en: "Moisture (maximum)" }, cleaned: ["11%", "12%"], uncleaned: ["12%", "13%"] },
  { label: { kn: "ಲೀಟರ್ ತೂಕ (ಕನಿಷ್ಠ)", en: "Litre weight (minimum)" }, cleaned: ["500 g", "490 g"], uncleaned: ["500 g", "490 g"] },
  { label: { kn: "ಜೊಳ್ಳು ಕಾಳು (ಗರಿಷ್ಠ)", en: "Light berries (maximum)" }, cleaned: ["3%", "5%"], uncleaned: ["4%", "5%"] },
  { label: { kn: "ಸಣ್ಣ ಮತ್ತು ಒಡೆದ ಕಾಳು (ಗರಿಷ್ಠ)", en: "Pinheads and broken (maximum)" }, cleaned: ["1%", "2%"], uncleaned: ["3%", "4%"] },
  { label: { kn: "ಕಡ್ಡಿ, ಹೊಟ್ಟು (ಗರಿಷ್ಠ)", en: "Stems and chaff (maximum)" }, cleaned: ["0.50%", "0.75%"], uncleaned: ["0.50%", "0.75%"] },
  { label: { kn: "ಮಣ್ಣು, ಕಲ್ಲು (ಗರಿಷ್ಠ)", en: "Dust and stones (maximum)" }, cleaned: ["0.10%", "0.20%"], uncleaned: ["0.10%", "0.25%"] },
];

export const PEPPER_GUIDE = {
  title: { kn: "ಕಾಳುಮೆಣಸು: ಕೊಯ್ಲಿನಿಂದ ಮಾರಾಟದವರೆಗೆ", en: "Black pepper: from harvest to sale" },
  intro: {
    kn: "ಒಣಗಿಸುವುದು, ಶುಚಿಗೊಳಿಸುವುದು ಮತ್ತು ದರ್ಜೆ: ಕಾಳುಮೆಣಸಿನ ದರವನ್ನು ನಿರ್ಧರಿಸುವ, ಬೆಳೆಗಾರರ ಕೈಯಲ್ಲಿರುವ ವಿಷಯಗಳು. ಪ್ರತಿ ಮಾಹಿತಿಗೂ ಮೂಲ ಕೊಟ್ಟಿದೆ.",
    en: "Drying, cleaning and grade: the parts of a pepper price that are in a grower's hands. Every fact is given with its source.",
  },
  sections: [
    { heading: { kn: "ಯಾವಾಗ ಕೊಯ್ಯಬೇಕು", en: "When to harvest" }, sources: [PEPPER_SOURCES.iisr], points: [
      { kn: "ಹೂ ಬಿಟ್ಟ 7–8 ತಿಂಗಳಲ್ಲಿ ಕಾಳು ಬಲಿಯುತ್ತದೆ. ಬಯಲು ಪ್ರದೇಶದಲ್ಲಿ ಡಿಸೆಂಬರ್–ಜನವರಿ, ಪಶ್ಚಿಮ ಘಟ್ಟದ ಎತ್ತರದ ಭಾಗದಲ್ಲಿ ಜನವರಿ–ಏಪ್ರಿಲ್ ಕೊಯ್ಲಿನ ಕಾಲ.",
        en: "Berries mature 7–8 months after flowering: December–January in the plains, January–April in the high ranges of the Western Ghats." },
      { kn: "ಗೊಂಚಲಿನಲ್ಲಿ ಒಂದೆರಡು ಕಾಳು ಹಳದಿಯಾದಾಗ ಕೊಯ್ಯಿರಿ. ಹೆಚ್ಚು ಹಣ್ಣಾಗಲು ಬಿಟ್ಟರೆ ಕಾಳು ಉದುರಿ, ಹಕ್ಕಿಗಳಿಂದಲೂ ನಷ್ಟವಾಗುತ್ತದೆ.",
        en: "Pick when one or two berries on the spike turn yellow. Left to over-ripen, berries drop and birds take them." },
    ] },
    { heading: { kn: "ಒಣಗಿಸುವುದು", en: "Drying" }, sources: [PEPPER_SOURCES.iisr], points: [
      { kn: "ರಂಧ್ರವಿರುವ ಪಾತ್ರೆಯಲ್ಲಿ ಕಾಳನ್ನು ಕುದಿಯುವ ನೀರಿನಲ್ಲಿ ಒಂದು ನಿಮಿಷ ಅದ್ದಿ ತೆಗೆಯಿರಿ. ಬಣ್ಣ ಒಂದೇ ರೀತಿ ಕಪ್ಪಾಗುತ್ತದೆ, ದೂಳು ಮತ್ತು ಸೂಕ್ಷ್ಮಜೀವಿಗಳು ಕಡಿಮೆಯಾಗುತ್ತವೆ, 5–6 ದಿನದ ಬದಲು 3–4 ದಿನದಲ್ಲಿ ಒಣಗುತ್ತದೆ.",
        en: "Dip the berries in boiling water for one minute, in a perforated vessel. The colour comes out an even black, dust and microbes fall, and drying takes 3–4 days instead of 5–6." },
      { kn: "ಕೊಯ್ಲಿನಲ್ಲಿ ತೇವಾಂಶ 65–70% ಇರುತ್ತದೆ; 10% ಕ್ಕೆ ಇಳಿಸಬೇಕು. 12% ಕ್ಕಿಂತ ಹೆಚ್ಚು ತೇವಾಂಶವಿದ್ದರೆ ಶಿಲೀಂಧ್ರ ಬೆಳೆದು ಕಾಳು ತಿನ್ನಲು ಅಯೋಗ್ಯವಾಗಬಹುದು.",
        en: "Berries hold 65–70% moisture at harvest and should be brought down to 10%. Above 12%, fungus can grow and make the pepper unfit to eat." },
      { kn: "ಸ್ವಚ್ಛ ಕಾಂಕ್ರೀಟ್ ಅಂಗಳ, ಬಿದಿರಿನ ಚಾಪೆ ಅಥವಾ ಪಿವಿಸಿ ಹಾಳೆಯ ಮೇಲೆ ಒಣಗಿಸಿ. ಯಂತ್ರದಲ್ಲಿ ಒಣಗಿಸಿದರೆ ಉಷ್ಣಾಂಶ 55°C ಗಿಂತ ಕಡಿಮೆ ಇರಲಿ.",
        en: "Dry on clean concrete, bamboo mats or PVC sheets. In a mechanical dryer, keep it below 55°C." },
      { kn: `100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಳಿನಿಂದ ${DRY_RECOVERY.low}–${DRY_RECOVERY.high} ಕೆ.ಜಿ. ಒಣ ಕಾಳುಮೆಣಸು ಸಿಗುತ್ತದೆ; ತಳಿಯ ಮೇಲೆ ಅವಲಂಬಿಸಿದೆ.`,
        en: `100 kg of green berries gives ${DRY_RECOVERY.low}–${DRY_RECOVERY.high} kg of dry pepper, depending on the variety.` },
    ] },
    { heading: { kn: "ಶುಚಿಗೊಳಿಸುವುದು ಮತ್ತು ಸಂಗ್ರಹ", en: "Cleaning and storing" }, sources: [PEPPER_SOURCES.iisr], points: [
      { kn: "ತೂರಿ, ಜರಡಿ ಹಿಡಿದು ಕಡ್ಡಿ, ಜೊಳ್ಳು, ಸಣ್ಣ ಕಾಳು ಮತ್ತು ದೂಳು ತೆಗೆದ ಕಾಳು ‘ಗಾರ್ಬಲ್ಡ್’; ಹಾಗೆಯೇ ಮಾರುವುದು ‘ಅನ್‌ಗಾರ್ಬಲ್ಡ್’. ಶುಚಿಗೊಳಿಸಿ ವಿಂಗಡಿಸಿದರೆ ಹೆಚ್ಚು ಆದಾಯ ಸಿಗುತ್ತದೆ ಎನ್ನುತ್ತದೆ ಐಐಎಸ್‌ಆರ್.",
        en: "Pepper winnowed and sieved free of stems, light berries, pinheads and dust is “garbled”; sold as it is, “ungarbled”. IISR says cleaning and grading help growers get higher returns." },
      { kn: "ಮಳೆಗಾಲದಲ್ಲಿ ಕಾಳು ಗಾಳಿಯ ತೇವ ಹೀರುತ್ತದೆ. 10% ಕ್ಕಿಂತ ಕಡಿಮೆ ತೇವಾಂಶಕ್ಕೆ ಒಣಗಿಸಿ, ಒಳಪದರವಿರುವ ಚೀಲಗಳಲ್ಲಿ ತುಂಬಿ, ನೆಲದಿಂದ ಎತ್ತರದಲ್ಲಿ ಮರದ ಹಲಗೆಗಳ ಮೇಲೆ ಇಡಿ.",
        en: "Pepper draws moisture from the air in the rains. Dry it below 10%, pack it in lined bags and stack them on wooden pallets, off the floor." },
    ] },
    { heading: { kn: "ಮಾರುವ ಮೊದಲು ತಿಳಿದಿರಲಿ", en: "Before you sell" }, sources: [PEPPER_SOURCES.gst, PEPPER_SOURCES.parliament], points: [
      { kn: "ತಮ್ಮ ತೋಟದ ಒಣ ಕಾಳುಮೆಣಸನ್ನು ಮಾರುವ ಕೃಷಿಕರು ಜಿಎಸ್‌ಟಿ ನೋಂದಣಿ ಮಾಡಿಸಬೇಕಿಲ್ಲ; ಆ ಮಾರಾಟಕ್ಕೆ ಜಿಎಸ್‌ಟಿ ವಿನಾಯಿತಿ ಇದೆ.",
        en: "A grower selling dried pepper from their own land need not register for GST, and that sale is exempt from it." },
      { kn: "ಆಮದು ಮಾಡುವ ಕಾಳುಮೆಣಸಿನ ಮೌಲ್ಯ (CIF) ಕೆ.ಜಿ.ಗೆ ₹500 ಅಥವಾ ಹೆಚ್ಚಿದ್ದರೆ ಮಾತ್ರ ಆಮದಿಗೆ ಅನುಮತಿ ಇದೆ. ರಫ್ತು ಉತ್ಪಾದನೆಗಾಗಿ ತರಿಸುವುದು ಸೇರಿ ಕೆಲವಕ್ಕೆ ಇದು ಅನ್ವಯಿಸುವುದಿಲ್ಲ (ಮಾರ್ಚ್ 2026 ರಂತೆ).",
        en: "Pepper may be imported only at a landed (CIF) value of ₹500 a kg or more. Imports for export production and a few others are outside the rule (as of March 2026)." },
    ] },
  ] satisfies GuideSection[] as GuideSection[],
  grades: {
    heading: { kn: "ಅಗ್‌ಮಾರ್ಕ್ ದರ್ಜೆಯ ಮಿತಿಗಳು", en: "AGMARK grade limits" },
    intro: {
      kn: "ಖರೀದಿದಾರರು ಕೇಳುವ ‘ಲೀಟರ್ ತೂಕ’ ಎಂದರೆ ಒಂದು ಲೀಟರ್ ಅಳತೆಯ ಕಾಳಿನ ತೂಕ; ತುಂಬಿದ ಕಾಳು ಹೆಚ್ಚು ತೂಗುತ್ತದೆ. ವಿಶೇಷ ಮತ್ತು ಸಾಮಾನ್ಯ ದರ್ಜೆಯ ಮಿತಿಗಳು:",
      en: "The “litre weight” buyers ask for is the weight of one litre of berries; well-filled berries weigh more. Limits for the Special and Standard grades:",
    },
    note: {
      kn: "‘ಮಲಬಾರ್’ ಗುರುತಿಗೆ ಲೀಟರ್ ತೂಕ 550 ಗ್ರಾಂ ಬೇಕು. ದಪ್ಪ ಕಾಳಿನ TGEB 4.25 ಮಿ.ಮೀ., TGSEB 4.75 ಮಿ.ಮೀ. ಜರಡಿಯಲ್ಲಿ ಉಳಿಯಬೇಕು.",
      en: "The “Malabar” mark needs 550 g a litre. The bold grades stay on a 4.25 mm sieve (TGEB) or a 4.75 mm one (TGSEB).",
    },
    columns: { cleaned: { kn: "ಶುಚಿಗೊಳಿಸಿದ", en: "Cleaned" }, uncleaned: { kn: "ಶುಚಿಗೊಳಿಸದ", en: "Not cleaned" } },
    tiers: { kn: "ವಿಶೇಷ / ಸಾಮಾನ್ಯ", en: "Special / Standard" },
  },
  production: {
    heading: { kn: "ಎಲ್ಲಿ ಎಷ್ಟು ಬೆಳೆಯುತ್ತದೆ", en: "Who grows it" },
    text: {
      kn: "ಭಾರತದ ಕಾಳುಮೆಣಸಿನ ಮೂರನೇ ಎರಡರಷ್ಟು ಕರ್ನಾಟಕದ್ದು (ಮೂರನೇ ಮುಂಗಡ ಅಂದಾಜು, 2025-26).",
      en: "Karnataka grows two-thirds of India's black pepper (third advance estimates, 2025-26).",
    },
    columns: { state: { kn: "ರಾಜ್ಯ", en: "State" }, area: { kn: "ಹೆಕ್ಟೇರ್", en: "Hectares" }, tonnes: { kn: "ಟನ್", en: "Tonnes" } },
  },
} as const;

const kg = (perQuintal: number) => `₹${Math.round(perQuintal / 100).toLocaleString("en-IN")}`;
const quintal = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const day = (date: string) => ({ kn: formatPeriodKannada(date), en: formatCalendarDate(date) });
const REFERENCE_NAMES = {
  kn: REFERENCE_MARKETS.map((market) => pepperMarketName(market).kn).join(", "),
  en: REFERENCE_MARKETS.map((market) => pepperMarketName(market).en).join(", ").replace(/, ([^,]+)$/, " and $1"),
};

const LOW_REPORTS: FaqItem = {
  q: { kn: "ಕೆಲವು ಎಪಿಎಂಸಿಗಳಲ್ಲಿ ಕಾಳುಮೆಣಸಿಗೆ ₹350 ಎಂದು ಏಕೆ ತೋರಿಸುತ್ತದೆ?", en: "Why do some APMCs show black pepper at ₹350 a kg?" },
  a: {
    kn: "ಕೊಪ್ಪ, ಬೇಲೂರು, ಸಕಲೇಶಪುರ, ಚಿಕ್ಕಮಗಳೂರು ಸೇರಿ ಹಲವು ಎಪಿಎಂಸಿಗಳು ಅನೇಕ ದಿನ ಕ್ವಿಂಟಾಲ್‌ಗೆ ₹35,000 ರ ಆಸುಪಾಸಿನ ದರ ವರದಿ ಮಾಡುತ್ತವೆ; ಅದೇ ದಿನ ಶಿರಸಿ, ಸಾಗರದಲ್ಲಿ ಸುಮಾರು ಅದರ ಎರಡು ಪಟ್ಟು ದರ ಇರುತ್ತದೆ. ಕಾರಣವನ್ನು AGMARKNET ತಿಳಿಸುವುದಿಲ್ಲ. ಆ ದರವನ್ನು ನಿಮ್ಮ ಮಾಲಿನ ಬೆಲೆ ಎಂದು ಭಾವಿಸಬೇಡಿ; ಉಲ್ಲೇಖ ದರದೊಂದಿಗೆ ಹೋಲಿಸಿ.",
    en: "Koppa, Belur, Sakleshpur, Chikkamagaluru and several other APMCs report about ₹35,000 a quintal on many days when Sirsi and Sagara report about twice that. AGMARKNET does not say why. Do not take it as the price of your pepper; compare any offer with the reference price.",
  },
};

/** What past years say about the best month to sell, from the reference price's monthly history. */
export function seasonSentence(months: [string, number][]): Bilingual | null {
  const season = months.length ? seasonalPattern(detrended(months)) : null;
  if (!season) return null;
  const span = `${season.first_year}–${season.last_year}`;
  if (!season.high || !season.low) return {
    kn: `ಯಾವ ತಿಂಗಳೂ ಖಚಿತವಾಗಿ ಹೆಚ್ಚು ಬೆಲೆ ಕೊಡುವುದಿಲ್ಲ. ${span} ರ ದಾಖಲೆಯಲ್ಲಿ ಅತಿ ಹೆಚ್ಚು ಮತ್ತು ಅತಿ ಕಡಿಮೆ ತಿಂಗಳುಗಳ ಸಾಮಾನ್ಯ ವ್ಯತ್ಯಾಸ ಕೇವಲ ${season.spread_percent}%.`,
    en: `No month is dependably better. Across ${span}, the usual gap between the dearest and cheapest months was only ${season.spread_percent}%.`,
  };
  const names = (list: string[], pair: [number, number]) => `${list[pair[0] - 1]}–${list[pair[1] - 1]}`;
  return {
    kn: `${names(MONTH_NAMES_KN, season.high)} ತಿಂಗಳಲ್ಲಿ ದರ ಸಾಮಾನ್ಯವಾಗಿ ${names(MONTH_NAMES_KN, season.low)} ತಿಂಗಳಿಗಿಂತ ${season.spread_percent}% ಹೆಚ್ಚು; ${season.years} ವರ್ಷಗಳಲ್ಲಿ ${season.consistent_years} ವರ್ಷ ಹೀಗಾಗಿದೆ (${span}). ವ್ಯತ್ಯಾಸ ಚಿಕ್ಕದು: ವರ್ಷದಿಂದ ವರ್ಷಕ್ಕೆ ಆಗುವ ಏರಿಳಿತ ಇದಕ್ಕಿಂತ ಹೆಚ್ಚು.`,
    en: `Prices in ${names(MONTH_NAMES_EN, season.high)} have usually been ${season.spread_percent}% above ${names(MONTH_NAMES_EN, season.low)}, in ${season.consistent_years} of ${season.years} years (${span}). The gap is small: prices move more than that from one year to the next.`,
  };
}

/** What the cooperatives' rates are and are not, shown under them on the page and in the written HTML. */
export const COOP_PEPPER_NOTES = {
  source: {
    kn: "ಪ್ರತಿ ಸಂಘ ಪ್ರಕಟಿಸುವ ಸರಾಸರಿ ದರ; ಉಲ್ಲೇಖ ದರದಲ್ಲಿ ಸೇರಿಲ್ಲ. TMS ವಾರಕ್ಕೆ ಸುಮಾರು ಒಮ್ಮೆ ಮೆಣಸಿನ ಟೆಂಡರ್ ನಡೆಸುತ್ತದೆ. TSS ಅಳತೆ ತಿಳಿಸುವುದಿಲ್ಲ, TUMCOS ಕೆ.ಜಿ. ಎಂದು ಬರೆಯುತ್ತದೆ; ಎರಡನ್ನೂ ಕ್ವಿಂಟಾಲ್ ದರ ಎಂದು ಪರಿಗಣಿಸಿದ್ದೇವೆ.",
    en: "The average each cooperative publishes; not part of the reference price. TMS tenders pepper about once a week. TSS states no unit and TUMCOS writes “kg”; we read both as per quintal.",
  },
  raw: {
    kn: "ಹಸಿ ಕಾಳುಮೆಣಸು: ಕಾಳು ಬಿಡಿಸಿದ್ದೋ, ಗೊಂಚಲಿನಲ್ಲಿದ್ದದ್ದೋ ಎಂದು TSS ತಿಳಿಸುವುದಿಲ್ಲ. ಒಣ ಕಾಳಿನ ದರದೊಂದಿಗೆ ನೇರವಾಗಿ ಹೋಲಿಸಬೇಡಿ.",
    en: "Raw pepper: TSS does not say whether the berries were threshed or still on the spike. Do not compare it directly with the dry price.",
  },
} satisfies Record<string, Bilingual>;

/** Questions about the cooperatives' own rates: the dry ones together, and TSS's raw pepper apart. */
function coopFaq(rates: CoopPepperRate[], today: string): FaqItem[] {
  const shown = coopPepperOn(rates, today), dry = shown.filter((rate) => !rate.raw), raw = shown.filter((rate) => rate.raw);
  const list = (items: CoopPepperRate[], language: "kn" | "en") => items.map((rate) =>
    `${rate.source.toUpperCase()} ${coopPepperTown(rate)[language]} ${kg(rate.average)} (${day(rate.date)[language]})`).join(", ");
  const names = [...new Set(dry.map((rate) => rate.source.toUpperCase()))].join(", ");
  return [
    ...(dry.length ? [{ q: { kn: `${names} ಕಾಳುಮೆಣಸಿನ ದರ ಎಷ್ಟು?`, en: `What are the ${names} black pepper rates?` },
      a: { kn: `ಸಂಘಗಳ ಇತ್ತೀಚಿನ ಸರಾಸರಿ ದರ, ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ: ${list(dry, "kn")}.`, en: `The cooperatives' latest average rates per kg: ${list(dry, "en")}.` } }] : []),
    ...(raw.length ? [{ q: { kn: "ಹಸಿ ಕಾಳುಮೆಣಸಿನ ದರ ಎಷ್ಟು?", en: "What is the raw (green) pepper price?" },
      a: { kn: `ಇತ್ತೀಚಿನ ಸರಾಸರಿ ದರ, ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ: ${list(raw, "kn")}. ${COOP_PEPPER_NOTES.raw.kn}`, en: `The latest average rate per kg: ${list(raw, "en")}. ${COOP_PEPPER_NOTES.raw.en}` } }] : []),
  ];
}

/** The hub page's questions, answered from the rows it shows. */
export function pepperFaq(rows: PepperRow[], today: string, season: { kn: string; en: string } | null, coop: CoopPepperRate[] = []): FaqItem[] {
  const reference = referenceOn(rows, today);
  if (!reference) return [...coopFaq(coop, today), LOW_REPORTS];
  const date = day(reference.newest);
  const sirsi = reference.quotes.find((quote) => quote.market === "Sirsi APMC");
  return [
    { q: { kn: "ಇಂದು ಕಾಳುಮೆಣಸಿನ ಬೆಲೆ ಎಷ್ಟು?", en: "What is the black pepper price today in Karnataka?" },
      a: { kn: `ಕಾಳು ಮೆಣಸಿನ (ಕರಿಮೆಣಸು) ಉಲ್ಲೇಖ ದರ ಕೆ.ಜಿ.ಗೆ ${kg(reference.price)} (ಕ್ವಿಂಟಾಲ್‌ಗೆ ${quintal(reference.price)}), ${date.kn} ರ ವರದಿಯವರೆಗೆ. ಇದು ${REFERENCE_NAMES.kn} ಎಪಿಎಂಸಿಗಳ ಇತ್ತೀಚಿನ ಮಾದರಿ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ.`,
        en: `The reference price of black pepper (kalu menasu) is ${kg(reference.price)} a kg (${quintal(reference.price)} a quintal), with reports up to ${date.en}. It is the median of the latest modal prices at ${REFERENCE_NAMES.en} APMCs.` } },
    ...(sirsi ? [{ q: { kn: "ಶಿರಸಿಯಲ್ಲಿ ಕಾಳುಮೆಣಸಿನ ದರ ಎಷ್ಟು?", en: "What is the black pepper rate in Sirsi?" },
      a: { kn: `ಶಿರಸಿ ಎಪಿಎಂಸಿಯಲ್ಲಿ ${day(sirsi.date).kn} ರಂದು ಮಾದರಿ ದರ ಕೆ.ಜಿ.ಗೆ ${kg(sirsi.modal)}; ಕನಿಷ್ಠ ${kg(sirsi.minimum)}, ಗರಿಷ್ಠ ${kg(sirsi.maximum)}.`,
        en: `Sirsi APMC's modal price on ${day(sirsi.date).en} was ${kg(sirsi.modal)} a kg, from ${kg(sirsi.minimum)} to ${kg(sirsi.maximum)}.` } }] : []),
    ...coopFaq(coop, today),
    LOW_REPORTS,
    ...(season ? [{ q: { kn: "ಕಾಳುಮೆಣಸಿಗೆ ಯಾವ ತಿಂಗಳಲ್ಲಿ ಹೆಚ್ಚು ಬೆಲೆ ಸಿಗುತ್ತದೆ?", en: "Which month has the best black pepper price?" }, a: season }] : []),
    { q: { kn: "ಹಸಿ ಕಾಳುಮೆಣಸಿನಿಂದ ಎಷ್ಟು ಒಣ ಕಾಳು ಸಿಗುತ್ತದೆ?", en: "How much dry pepper comes from green pepper?" },
      a: { kn: `100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಳಿನಿಂದ ${DRY_RECOVERY.low}–${DRY_RECOVERY.high} ಕೆ.ಜಿ. (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್). ಇಂದಿನ ಉಲ್ಲೇಖ ದರದಲ್ಲಿ ಹಸಿ ಕಾಳಿಗೆ ಕೆ.ಜಿ.ಗೆ ${kg(reference.price * DRY_RECOVERY.low / 100)}–${kg(reference.price * DRY_RECOVERY.high / 100)} ಸಿಕ್ಕರೆ ಒಣಗಿಸಿ ಮಾರಿದಷ್ಟೇ ಆಗುತ್ತದೆ; ಒಣಗಿಸುವ ಖರ್ಚು ಸೇರಿಲ್ಲ.`,
        en: `${DRY_RECOVERY.low}–${DRY_RECOVERY.high} kg from 100 kg of green berries (ICAR-IISR). At today's reference price, green berries at ${kg(reference.price * DRY_RECOVERY.low / 100)}–${kg(reference.price * DRY_RECOVERY.high / 100)} a kg bring the same as drying and selling, before drying costs.` } },
    { q: { kn: "ಕಾಳುಮೆಣಸಿನ ದರ ಎಷ್ಟು ಬಾರಿ ನವೀಕರಣವಾಗುತ್ತದೆ?", en: "How often is the pepper price updated?" },
      a: { kn: "AGMARKNET ಪ್ರಕಟಿಸುವ ಎಪಿಎಂಸಿ ವರದಿಗಳನ್ನು ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ. ಪ್ರತಿ ದರಕ್ಕೂ ಅದರ ವರದಿ ದಿನಾಂಕ ಇರುತ್ತದೆ; ಎಲ್ಲ ಎಪಿಎಂಸಿಗಳೂ ಪ್ರತಿದಿನ ವರದಿ ಮಾಡುವುದಿಲ್ಲ.",
        en: "APMC reports are collected from AGMARKNET twice a day. Every price carries its report date; not every APMC reports every day." } },
  ];
}

const gapText = (gap: number) => {
  const percent = Math.round(Math.abs(gap) * 100);
  return percent < 1 ? { kn: "ಉಲ್ಲೇಖ ದರದಷ್ಟೇ", en: "the same as the reference price" }
    : { kn: `ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ${percent}% ${gap < 0 ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು"}`, en: `${percent}% ${gap < 0 ? "below" : "above"} the reference price` };
};

/** One sentence on how far to rely on an APMC's reports, from its own last 12 months. */
export function recordSentence(place: { en: string; kn: string }, record: PepperTownData["record"]): Bilingual | null {
  if (!record || record.reports < 10) return null;
  const share = Math.round((record.in_line / record.reports) * 100);
  return {
    kn: `ಕಳೆದ 12 ತಿಂಗಳ ${record.reports} ವರದಿಗಳಲ್ಲಿ ${share}% ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೊಂದುತ್ತವೆ.${share < 50 ? ` ${place.kn} ಎಪಿಎಂಸಿಯ ವರದಿಯನ್ನು ನಿಮ್ಮ ಮಾಲಿನ ಬೆಲೆ ಎಂದು ಭಾವಿಸಬೇಡಿ.` : ""}`,
    en: `${share}% of its ${record.reports} reports in the last 12 months were in line with the reference price.${share < 50 ? ` Do not take ${place.en} APMC's report as the price of your pepper.` : ""}`,
  };
}

/**
 * A town page's questions: its latest report, and how far to rely on it. The general question about low reports is
 * answered once, on the main page: search engines treat one answer repeated on many pages as duplicate content.
 */
export function pepperTownFaq(place: PepperPlace, rows: PepperRow[], town: PepperTownData, today: string): FaqItem[] {
  const own = latestQuotes(rows, today).filter((quote) => quote.market === place.market).sort((a, b) => b.date.localeCompare(a.date) || b.modal - a.modal);
  const reference = referenceOn(rows, today), record = recordSentence(place, town.record);
  const latest = own[0];
  return [
    ...(latest ? [{ q: { kn: `${place.kn} ಕಾಳುಮೆಣಸಿನ ಬೆಲೆ ಇಂದು ಎಷ್ಟು?`, en: `What is the black pepper price in ${place.en} today?` },
      a: { kn: `${place.kn} ಎಪಿಎಂಸಿಯ ಇತ್ತೀಚಿನ ವರದಿ (${day(latest.date).kn}): ಮಾದರಿ ದರ ಕೆ.ಜಿ.ಗೆ ${kg(latest.modal)}${latest.gap === null ? "" : `, ${gapText(latest.gap).kn}`}.`,
        en: `${place.en} APMC's latest report (${day(latest.date).en}) has a modal price of ${kg(latest.modal)} a kg${latest.gap === null ? "" : `, ${gapText(latest.gap).en}`}.` } }] : []),
    ...(reference && record ? [{ q: { kn: `${place.kn} ಎಪಿಎಂಸಿ ದರವನ್ನು ನಂಬಬಹುದೇ?`, en: `How reliable is ${place.en} APMC's pepper price?` },
      a: { kn: `${record.kn} ಇಂದಿನ ಉಲ್ಲೇಖ ದರ ಕೆ.ಜಿ.ಗೆ ${kg(reference.price)}.`, en: `${record.en} Today's reference price is ${kg(reference.price)} a kg.` } }] : []),
  ];
}
