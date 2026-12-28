/**
 * Words for the cardamom pages that the site build and the app both show: the guide and the common questions, answered
 * from the same auctions as the page. Every statement of fact in the guide comes from the published source linked beside
 * it (read on 28 Dec 2026). Plain data only, so the build can import it.
 */
import { formatCalendarDate, formatPeriodKannada, MONTH_NAMES_EN, MONTH_NAMES_KN } from "../../../shared/dates";
import { CARDAMOM_SOURCE_URL } from "../../../shared/cardamom";
import { seasonalPattern } from "../../../shared/hold-history";
import type { FaqItem } from "./faq";
import type { Bilingual, SourceLink } from "./guides";
import { auctionDays, CURED_RECOVERY, weekTo, type Auction, type CardamomMonth } from "./cardamom";
import { detrended } from "./pepper";

export const CARDAMOM_SOURCES = {
  auctions: { label: "Spices Board · Daily auction price of small cardamom", url: CARDAMOM_SOURCE_URL },
  eauction: { label: "Spices Board · e-Auction", url: "https://www.indianspices.com/marketing/e-auction.html" },
  iisr: { label: "ICAR-IISR · Good Agricultural Practices for Cardamom, 2026", url: "https://www.aicrps.res.in/GAPs/Cardamom_2026.pdf" },
  agmark: { label: "AGMARK · Spices Grading and Marking Rules, 2012", url: "https://www.dmi.gov.in/Documents/SpicesGMRules2012.pdf" },
  dasd: { label: "DASD · Spices, 2025-26 third advance estimates", url: "https://dasd.kerala.gov.in/storage/2025/03/Spices-Statewise-and-Cropwise-2025-26-AE3.pdf" },
} satisfies Record<string, SourceLink>;

/** DASD's third advance estimates for 2025-26. Its one cardamom column holds small (southern) and large (north-eastern) alike. */
export const CARDAMOM_PRODUCTION = [
  { state: { kn: "ಕೇರಳ", en: "Kerala" }, hectares: 40345, tonnes: 22869 },
  { state: { kn: "ಸಿಕ್ಕಿಂ", en: "Sikkim" }, hectares: 22227, tonnes: 5741 },
  { state: { kn: "ಅರುಣಾಚಲ ಪ್ರದೇಶ", en: "Arunachal Pradesh" }, hectares: 6138, tonnes: 2946 },
  { state: { kn: "ನಾಗಾಲ್ಯಾಂಡ್", en: "Nagaland" }, hectares: 2996, tonnes: 2231 },
  { state: { kn: "ತಮಿಳುನಾಡು", en: "Tamil Nadu" }, hectares: 4848, tonnes: 891 },
  { state: { kn: "ಪಶ್ಚಿಮ ಬಂಗಾಳ", en: "West Bengal" }, hectares: 4389, tonnes: 725 },
  { state: { kn: "ಕರ್ನಾಟಕ", en: "Karnataka" }, hectares: 883, tonnes: 121 },
  { state: { kn: "ಭಾರತ (ಒಟ್ಟು)", en: "India (total)" }, hectares: 82135, tonnes: 35612 },
] as const;

/** Sieve holes an Alleppey Green or Coorg Green capsule must stay on (AGMARK 2012, whole capsules, note 7). */
export const CARDAMOM_SIZES: { label: Bilingual; alleppey: string; coorg: string }[] = [
  { label: { kn: "ಎಕ್ಸ್‌ಟ್ರಾ ಬೋಲ್ಡ್ (AGEB / CGEB)", en: "Extra Bold (AGEB / CGEB)" }, alleppey: "7 mm", coorg: "8 mm" },
  { label: { kn: "ಬೋಲ್ಡ್ (AGB / CGB)", en: "Bold (AGB / CGB)" }, alleppey: "6 mm", coorg: "7.5 mm" },
  { label: { kn: "ಸುಪೀರಿಯರ್ (AGS / CGS)", en: "Superior (AGS / CGS)" }, alleppey: "5 mm", coorg: "6 mm" },
];
/** AGMARK limits for whole capsules: Special, then Standard. */
export const CARDAMOM_GRADES: { label: Bilingual; special: string; standard: string }[] = [
  { label: { kn: "ತೇವಾಂಶ (ಗರಿಷ್ಠ)", en: "Moisture (maximum)" }, special: "11%", standard: "13%" },
  { label: { kn: "ಲೀಟರ್ ತೂಕ (ಕನಿಷ್ಠ)", en: "Litre weight (minimum)" }, special: "435 g", standard: "385 g" },
  { label: { kn: "ಖಾಲಿ, ವಿಕಾರ ಕಾಯಿ (ಗರಿಷ್ಠ, ಎಣಿಕೆಯಲ್ಲಿ)", en: "Empty and malformed (maximum, by count)" }, special: "2%", standard: "3%" },
  { label: { kn: "ಬಲಿಯದ, ಸುಕ್ಕುಗಟ್ಟಿದ ಕಾಯಿ (ಗರಿಷ್ಠ)", en: "Immature and shrivelled (maximum)" }, special: "2%", standard: "3%" },
  { label: { kn: "ಕೀಟ ಹಾನಿ (ಗರಿಷ್ಠ)", en: "Insect damage (maximum)" }, special: "0.2%", standard: "0.5%" },
];

type GuideSection = { heading: Bilingual; points: Bilingual[]; sources: SourceLink[] };
export const CARDAMOM_GUIDE = {
  title: { kn: "ಏಲಕ್ಕಿ: ಕೊಯ್ಲಿನಿಂದ ಹರಾಜಿನವರೆಗೆ", en: "Cardamom: from harvest to auction" },
  intro: {
    kn: "ಯಾವಾಗ ಕೊಯ್ಯಬೇಕು, ಹಸಿರು ಬಣ್ಣ ಉಳಿಯುವಂತೆ ಹೇಗೆ ಒಣಗಿಸಬೇಕು, ಗಾತ್ರ ಮತ್ತು ದರ್ಜೆ ಎಂದರೇನು. ಪ್ರತಿ ಮಾಹಿತಿಗೂ ಮೂಲ ಕೊಟ್ಟಿದೆ.",
    en: "When to pick, how to cure so the green colour stays, and what the sizes and grades mean. Every fact is given with its source.",
  },
  sections: [
    { heading: { kn: "ಯಾವಾಗ ಕೊಯ್ಯಬೇಕು", en: "When to harvest" }, sources: [CARDAMOM_SOURCES.iisr], points: [
      { kn: "ಕರ್ನಾಟಕದಲ್ಲಿ ಆಗಸ್ಟ್–ಜನವರಿ, ಕೇರಳ ಮತ್ತು ತಮಿಳುನಾಡಿನಲ್ಲಿ ಜೂನ್–ಫೆಬ್ರವರಿ ಕೊಯ್ಲಿನ ಕಾಲ. 15–30 ದಿನಗಳಿಗೊಮ್ಮೆ ಕೊಯ್ಯಲಾಗುತ್ತದೆ.", en: "August–January in Karnataka, June–February in Kerala and Tamil Nadu, in rounds 15–30 days apart." },
      { kn: "ಕಾಯಿ ಕಟ್ಟಿದ 120–135 ದಿನಗಳಲ್ಲಿ ಬಲಿಯುತ್ತದೆ. ಸಿಪ್ಪೆ ಕಡು ಹಸಿರಾಗಿ, ಒಳಗಿನ ಬೀಜ ಕಪ್ಪಾಗಿರಬೇಕು.", en: "Capsules mature 120–135 days after fruit set: the rind is dark green and the seeds inside are black." },
      { kn: "ಹೆಚ್ಚು ಬಲಿತರೆ ಒಣಗಿಸುವಾಗ ಹಸಿರು ಬಣ್ಣ ಹೋಗಿ ಕಾಯಿ ಒಡೆಯುತ್ತದೆ; ಬಲಿಯದೆ ಕೊಯ್ದರೆ ತೂಕ ಮತ್ತು ಬೆಲೆ ಕಡಿಮೆ.", en: "Picked too late, they lose their green and split in curing; too early, they lose weight and price." },
    ] },
    { heading: { kn: "ಒಣಗಿಸುವುದು (ಕ್ಯೂರಿಂಗ್)", en: "Curing" }, sources: [CARDAMOM_SOURCES.iisr], points: [
      { kn: "ಕೊಯ್ಲಿನಲ್ಲಿ ತೇವಾಂಶ ಸುಮಾರು 80% ಇರುತ್ತದೆ; 10–12% ಕ್ಕೆ ಇಳಿಸಬೇಕು.", en: "Fresh capsules hold about 80% moisture, to be brought down to 10–12%." },
      { kn: "ಡ್ರೈಯರ್‌ನಲ್ಲಿ 40–45°C ನಿಂದ ಆರಂಭಿಸಿ ನಿಧಾನವಾಗಿ 50–55°C ಗೆ ಏರಿಸಿ. ಸೌದೆಯ ಗೂಡಿನಲ್ಲಿ 24–30 ಗಂಟೆ, ಎಲ್‌ಪಿಜಿ ಅಥವಾ ಡೀಸೆಲ್ ಡ್ರೈಯರ್‌ನಲ್ಲಿ 16–18 ಗಂಟೆ. ಇದಕ್ಕಿಂತ ಬಿಸಿಯಾದರೆ ಕಾಯಿ ಕಂದಾಗಿ ಎಣ್ಣೆ ಅಂಶ ಹೋಗುತ್ತದೆ.", en: "Start at 40–45°C and rise slowly to 50–55°C: 24–30 hours in a flue-heated chamber, 16–18 in an LPG or diesel dryer. Hotter than that browns the capsules and drives off their oil." },
      { kn: "ಬಿಸಿಲಿನಲ್ಲಿ 5–6 ದಿನ ಬೇಕು, ಆದರೆ ಬಣ್ಣ ಮಾಸಿ ಕಾಯಿ ಒಡೆಯುವುದರಿಂದ ಬೆಲೆ ಕಡಿಮೆ.", en: "Sun drying takes 5–6 days but fades the colour and splits the capsules, so it earns less." },
    ] },
    { heading: { kn: "ಶುಚಿಗೊಳಿಸುವುದು ಮತ್ತು ಸಂಗ್ರಹ", en: "Cleaning and storing" }, sources: [CARDAMOM_SOURCES.iisr], points: [
      { kn: "ಒಣಗಿದ ಕಾಯಿ ಇನ್ನೂ ಬೆಚ್ಚಗಿರುವಾಗಲೇ ಉಜ್ಜಿ ಪಾಲಿಶ್ ಮಾಡಿ, ಗಾತ್ರದ ಪ್ರಕಾರ ವಿಂಗಡಿಸಿ.", en: "Rub the capsules clean while they are still warm from the dryer, then grade them by size." },
      { kn: "ಒಳಗೆ ಕಪ್ಪು ಪಾಲಿಥೀನ್ (300 ಗೇಜ್) ಇರುವ ಗೋಣಿಚೀಲದಲ್ಲಿ ತುಂಬಿ, ತಂಪಾದ, ಒಣ, ಗಾಳಿಯಾಡುವ ಜಾಗದಲ್ಲಿ ಮರದ ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಇಡಿ.", en: "Pack in gunny bags lined with 300-gauge black polythene, and keep them in wooden boxes somewhere cool, dry and airy." },
    ] },
    { heading: { kn: "ಹರಾಜು ಹೇಗೆ ನಡೆಯುತ್ತದೆ", en: "How the auctions work" }, sources: [CARDAMOM_SOURCES.eauction, CARDAMOM_SOURCES.auctions], points: [
      { kn: "ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್‌ನ ಇ-ಹರಾಜು ಕೇಂದ್ರಗಳು ಎರಡು: ಕೇರಳದ ಪುಟ್ಟಡಿ ಮತ್ತು ತಮಿಳುನಾಡಿನ ಬೋಡಿನಾಯಕನೂರು. 2021 ರಿಂದ ಎರಡೂ ಕಡೆಯಿಂದ ಒಂದೇ ಸಮಯದಲ್ಲಿ ಬಿಡ್ ಮಾಡಬಹುದು.", en: "The Spices Board has two e-auction centres: Puttady in Kerala and Bodinayakanur in Tamil Nadu. Since 2021 one auction runs in both at the same time." },
      { kn: "ಪರವಾನಗಿ ಪಡೆದ ಹರಾಜುದಾರರು ಸರದಿಯಲ್ಲಿ ಹರಾಜು ನಡೆಸುತ್ತಾರೆ. ಪ್ರತಿ ಹರಾಜಿನ ಲಾಟ್, ಪ್ರಮಾಣ, ಕನಿಷ್ಠ, ಗರಿಷ್ಠ ಮತ್ತು ಸರಾಸರಿ ದರವನ್ನು ಮಂಡಳಿ ಪ್ರಕಟಿಸುತ್ತದೆ.", en: "Licensed auctioneers take turns. The Board publishes each auction's lots, quantity, and lowest, highest and average price." },
    ] },
  ] satisfies GuideSection[] as GuideSection[],
  sizes: {
    heading: { kn: "ಗಾತ್ರ: AGEB, AGB, AGS ಎಂದರೇನು", en: "Sizes: what AGEB, AGB and AGS mean" },
    intro: { kn: "ಕಾಯಿ ಯಾವ ಜರಡಿಯಲ್ಲಿ ಉಳಿಯುತ್ತದೆ ಎಂಬುದರ ಮೇಲೆ ಗಾತ್ರ. ‘ಅಲೆಪ್ಪಿ ಗ್ರೀನ್’ ಮತ್ತು ‘ಕೂರ್ಗ್ ಗ್ರೀನ್’ ಗುರುತುಗಳಿಗೆ ಜರಡಿ ಬೇರೆ ಬೇರೆ.", en: "The size is the sieve a capsule stays on. Alleppey Green and Coorg Green use different sieves for the same word." },
    columns: { size: { kn: "ಗಾತ್ರ", en: "Size" }, alleppey: { kn: "ಅಲೆಪ್ಪಿ ಗ್ರೀನ್", en: "Alleppey Green" }, coorg: { kn: "ಕೂರ್ಗ್ ಗ್ರೀನ್", en: "Coorg Green" } },
  },
  grades: {
    heading: { kn: "ಅಗ್‌ಮಾರ್ಕ್ ದರ್ಜೆಯ ಮಿತಿಗಳು", en: "AGMARK grade limits" },
    intro: { kn: "ಲೀಟರ್ ತೂಕ ಎಂದರೆ ಒಂದು ಲೀಟರ್ ಅಳತೆಯ ಕಾಯಿಯ ತೂಕ; ಬೀಜ ತುಂಬಿದ ಕಾಯಿ ಹೆಚ್ಚು ತೂಗುತ್ತದೆ.", en: "Litre weight is the weight of one litre of capsules; well-filled ones weigh more." },
    columns: { limit: { kn: "ಮಿತಿ", en: "Limit" }, special: { kn: "ವಿಶೇಷ", en: "Special" }, standard: { kn: "ಸಾಮಾನ್ಯ", en: "Standard" } },
  },
  production: {
    heading: { kn: "ಎಲ್ಲಿ ಎಷ್ಟು ಬೆಳೆಯುತ್ತದೆ", en: "Who grows it" },
    text: { kn: "ದಕ್ಷಿಣದ ರಾಜ್ಯಗಳಲ್ಲಿ ಸಣ್ಣ ಏಲಕ್ಕಿ, ಈಶಾನ್ಯದಲ್ಲಿ ದೊಡ್ಡ ಏಲಕ್ಕಿ ಬೆಳೆಯುತ್ತದೆ; ಈ ಅಂಕಿಅಂಶ ಎರಡನ್ನೂ ಒಟ್ಟಿಗೆ ಕೊಡುತ್ತದೆ (ಮೂರನೇ ಮುಂಗಡ ಅಂದಾಜು, 2025-26).", en: "The southern states grow small cardamom and the north-east large; these figures count both together (third advance estimates, 2025-26)." },
    columns: { state: { kn: "ರಾಜ್ಯ", en: "State" }, area: { kn: "ಹೆಕ್ಟೇರ್", en: "Hectares" }, tonnes: { kn: "ಟನ್", en: "Tonnes" } },
  },
} as const;

const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const day = (date: string) => ({ kn: formatPeriodKannada(date), en: formatCalendarDate(date) });

/** What past years say about the dearest and cheapest months, with the long climb taken out (services/pepper.ts, `detrended`). */
export function cardamomSeason(months: CardamomMonth[]): Bilingual | null {
  const season = months.length ? seasonalPattern(detrended(months.map(([month, price]) => [month, price]))) : null;
  if (!season) return null;
  if (!season.high || !season.low) return {
    kn: `ಯಾವ ತಿಂಗಳೂ ಖಚಿತವಾಗಿ ಹೆಚ್ಚು ಬೆಲೆ ಕೊಡುವುದಿಲ್ಲ (${season.first_year}–${season.last_year}).`, en: `No month is dependably better (${season.first_year}–${season.last_year}).` };
  const names = (list: string[], pair: [number, number]) => `${list[pair[0] - 1]}–${list[pair[1] - 1]}`;
  return {
    kn: `${names(MONTH_NAMES_KN, season.high)} ತಿಂಗಳಲ್ಲಿ ದರ ಸಾಮಾನ್ಯವಾಗಿ ${names(MONTH_NAMES_KN, season.low)} ತಿಂಗಳಿಗಿಂತ ಸುಮಾರು ${season.spread_percent}% ಹೆಚ್ಚು; ${season.years} ವರ್ಷಗಳಲ್ಲಿ ${season.consistent_years} ವರ್ಷ ಹೀಗಾಗಿದೆ (${season.first_year}–${season.last_year}). ಪ್ರತಿ ವರ್ಷ ಹೀಗೇ ಆಗುತ್ತದೆ ಎಂದಲ್ಲ.`,
    en: `Prices in ${names(MONTH_NAMES_EN, season.high)} have usually been about ${season.spread_percent}% above ${names(MONTH_NAMES_EN, season.low)}, in ${season.consistent_years} of ${season.years} years (${season.first_year}–${season.last_year}). It did not happen every year.`,
  };
}

/** The main page's questions, answered from the auctions it shows. */
export function cardamomFaq(auctions: Auction[], months: CardamomMonth[]): FaqItem[] {
  const latest = auctionDays(auctions)[0], week = latest && weekTo(auctions, latest.date), season = cardamomSeason(months);
  if (!latest || !week) return [];
  const date = day(latest.date);
  return [
    { q: { kn: "ಇಂದು ಏಲಕ್ಕಿ ಬೆಲೆ ಎಷ್ಟು?", en: "What is the cardamom price today?" },
      a: { kn: `${date.kn} ರ ಹರಾಜಿನಲ್ಲಿ ಸಣ್ಣ ಏಲಕ್ಕಿಯ ಸರಾಸರಿ ದರ ಕೆ.ಜಿ.ಗೆ ${rupees(latest.average)}${latest.minimum === null ? "" : `; ಕನಿಷ್ಠ ${rupees(latest.minimum)}`}, ಗರಿಷ್ಠ ${rupees(latest.maximum)}. ಆ ವಾರದ ಎಲ್ಲ ಹರಾಜುಗಳ ಸರಾಸರಿ ${rupees(week.average)}.`,
        en: `Small cardamom (elakki, yelakki or elaichi) averaged ${rupees(latest.average)} a kg at auction on ${date.en}${latest.minimum === null ? "" : `, from ${rupees(latest.minimum)}`} to ${rupees(latest.maximum)}. That week's auctions together averaged ${rupees(week.average)}.` } },
    { q: { kn: "ಕರ್ನಾಟಕದಲ್ಲಿ (ಸಕಲೇಶಪುರ, ಕೊಡಗು) ಏಲಕ್ಕಿ ಬೆಲೆ ಎಷ್ಟು?", en: "What is the cardamom price in Karnataka (Sakleshpur, Kodagu)?" },
      a: { kn: "ಕರ್ನಾಟಕದ ಊರುಗಳ ದಿನದ ಅಧಿಕೃತ ದರ ನಮಗೆ ತಿಳಿದಂತೆ ಪ್ರಕಟವಾಗುವುದಿಲ್ಲ. ಇಲ್ಲಿರುವುದು ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಇ-ಹರಾಜಿನ ದರ; ಹರಾಜು ಕೇಂದ್ರಗಳು ಕೇರಳದ ಪುಟ್ಟಡಿ ಮತ್ತು ತಮಿಳುನಾಡಿನ ಬೋಡಿನಾಯಕನೂರಿನಲ್ಲಿವೆ. ಊರಿನ ವ್ಯಾಪಾರಿ ಹೇಳುವ ಬೆಲೆಯನ್ನು ಇದರೊಂದಿಗೆ ಹೋಲಿಸಿ; ಸಾಗಣೆ ಮತ್ತು ಕಮಿಷನ್ ಸೇರಿಲ್ಲ.",
        en: "We know of no daily official price for Karnataka's towns. This is the price at the Spices Board's e-auctions, held at Puttady in Kerala and Bodinayakanur in Tamil Nadu. Compare a local trader's offer with it; transport and commission are not counted." } },
    ...(season ? [{ q: { kn: "ಏಲಕ್ಕಿಗೆ ಯಾವ ತಿಂಗಳಲ್ಲಿ ಹೆಚ್ಚು ಬೆಲೆ ಸಿಗುತ್ತದೆ?", en: "Which month has the best cardamom price?" }, a: season }] : []),
    { q: { kn: "ಒಂದೇ ಹರಾಜಿನಲ್ಲಿ ದರ ಏಕೆ ಇಷ್ಟು ಬೇರೆ ಬೇರೆ?", en: "Why do prices differ so much within one auction?" },
      a: { kn: "ಪ್ರತಿ ಲಾಟ್ ಬೇರೆ ಬೆಳೆಗಾರರದ್ದು. ಕಾಯಿಯ ಗಾತ್ರ, ಹಸಿರು ಬಣ್ಣ ಮತ್ತು ತೂಕದ ಮೇಲೆ ಬಿಡ್ ಬದಲಾಗುತ್ತದೆ. ಸಾಮಾನ್ಯವಾಗಿ ಕನಿಷ್ಠ ಮತ್ತು ಗರಿಷ್ಠ ದರ ಸರಾಸರಿಯಿಂದ ಸುಮಾರು 20% ಆಚೀಚೆ ಇರುತ್ತವೆ.",
        en: "Each lot is a different grower's, and buyers bid by size, green colour and weight. The lowest and highest lots usually sit about 20% either side of the average." } },
    { q: { kn: "ಹಸಿ ಏಲಕ್ಕಿಯಿಂದ ಎಷ್ಟು ಒಣ ಏಲಕ್ಕಿ ಸಿಗುತ್ತದೆ?", en: "How much dry cardamom comes from fresh?" },
      a: { kn: `100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಯಿಯಿಂದ ಸುಮಾರು ${CURED_RECOVERY.low}–${CURED_RECOVERY.high} ಕೆ.ಜಿ. (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್). ಆ ವಾರದ ಸರಾಸರಿಯಲ್ಲಿ ಹಸಿ ಕಾಯಿಗೆ ಕೆ.ಜಿ.ಗೆ ${rupees(week.average * CURED_RECOVERY.low / 100)}–${rupees(week.average * CURED_RECOVERY.high / 100)} ಸಿಕ್ಕರೆ ಒಣಗಿಸಿ ಮಾರಿದಷ್ಟೇ ಆಗುತ್ತದೆ; ಒಣಗಿಸುವ ಖರ್ಚು ಸೇರಿಲ್ಲ.`,
        en: `About ${CURED_RECOVERY.low}–${CURED_RECOVERY.high} kg from 100 kg of fresh capsules (ICAR-IISR). At that week's average, fresh capsules at ${rupees(week.average * CURED_RECOVERY.low / 100)}–${rupees(week.average * CURED_RECOVERY.high / 100)} a kg bring the same as curing and selling, before curing costs.` } },
    { q: { kn: "ಏಲಕ್ಕಿ ದರ ಎಷ್ಟು ಬಾರಿ ನವೀಕರಣವಾಗುತ್ತದೆ?", en: "How often is the cardamom price updated?" },
      a: { kn: "ಹರಾಜು ನಡೆದ ದಿನ ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಪ್ರಕಟಿಸಿದ ನಂತರ. ದಿನಕ್ಕೆ ಎರಡು ಬಾರಿ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ; ಭಾನುವಾರ ಮತ್ತು ರಜಾದಿನಗಳಲ್ಲಿ ಹರಾಜು ಇಲ್ಲ.",
        en: "On auction days, after the Spices Board publishes them. They are collected twice a day; there are no auctions on Sundays and holidays." } },
  ];
}
