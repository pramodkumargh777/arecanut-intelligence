/**
 * Questions growers type into search about a crop's history, waiting to sell, and harvest, answered on the page each
 * belongs to. Figures come from the crop's own monthly prices when the site is built; guide answers repeat facts the
 * guide gives with their sources (pepperContent.ts, cardamomContent.ts, guides.ts). Written into /faq.json and each
 * page's HTML by vite.config.ts, and shown by components/PageFaq.tsx. No answer forecasts a price.
 */
import { MONTH_NAMES_EN, MONTH_NAMES_KN } from "../../../shared/dates";
import { holdHistory } from "../../../shared/hold-history";
import { CARDAMOM_GUIDE_PATH, CARDAMOM_PATH, CURED_RECOVERY } from "./cardamom";
import type { FaqItem } from "./faq";
import { GUIDE_PATH } from "./guides";
import { DRY_RECOVERY, PEPPER_GUIDE_PATH, PEPPER_PATH } from "./pepper";

type Months = readonly (readonly [month: string, price: number, ...rest: number[]])[];
export type CropPrices = { key: "pepper" | "cardamom"; months: Months; today: string; /** A month's price as written, ₹ a kg. */ format: (price: number) => string };

const WORDS = {
  pepper: { kn: "ಕಾಳುಮೆಣಸಿನ", at: "ಕಾಳುಮೆಣಸು", en: "black pepper", basisKn: "ಶಿರಸಿ, ಸಿದ್ದಾಪುರ, ಯಲ್ಲಾಪುರ ಮತ್ತು ಸಾಗರ ಎಪಿಎಂಸಿಗಳ ತಿಂಗಳ ಮಧ್ಯಮ ದರ", basisEn: "the monthly median of Sirsi, Siddapur, Yellapur and Sagara APMCs" },
  cardamom: { kn: "ಏಲಕ್ಕಿ", at: "ಏಲಕ್ಕಿ", en: "cardamom", basisKn: "ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಹರಾಜುಗಳ ತಿಂಗಳ ಸರಾಸರಿ ದರ", basisEn: "the monthly average of the Spices Board's auctions" },
} as const;
const monthText = (month: string) => ({ kn: `${MONTH_NAMES_KN[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`, en: `${MONTH_NAMES_EN[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}` });

export function yearAverages(months: Months): [year: string, average: number][] {
  const years = new Map<string, number[]>();
  for (const [month, price] of months) years.set(month.slice(0, 4), [...(years.get(month.slice(0, 4)) ?? []), price]);
  return [...years].map(([year, prices]) => [year, prices.reduce((sum, price) => sum + price, 0) / prices.length]);
}

/** "Price chart, last 10 years": each figure is a year's average, the running year marked as so far. */
export function historyFaq({ key, months, today, format }: CropPrices): FaqItem[] {
  const word = WORDS[key], years = new Map(yearAverages(months)), now = today.slice(0, 4);
  const shown = [10, 5, 1, 0].map((back) => String(Number(now) - back)).filter((year) => years.has(year));
  if (shown.length < 3) return [];
  const high = months.reduce((best, item) => item[1] > best[1] ? item : best), low = months.reduce((best, item) => item[1] < best[1] ? item : best), first = months[0][0].slice(0, 4);
  return [
    { q: { kn: `ಕಳೆದ 10 ವರ್ಷಗಳಲ್ಲಿ ${word.kn} ದರ ಹೇಗೆ ಬದಲಾಗಿದೆ?`, en: `How has the ${word.en} price changed in the last 10 years?` },
      a: { kn: `ವರ್ಷದ ಸರಾಸರಿ ದರ ಕೆ.ಜಿ.ಗೆ: ${shown.map((year) => `${year}${year === now ? " (ಈವರೆಗೆ)" : ""} ${format(years.get(year)!)}`).join(", ")}. ಆಧಾರ: ${word.basisKn}.`,
        en: `Average price a kg by year: ${shown.map((year) => `${year}${year === now ? " (so far)" : ""} ${format(years.get(year)!)}`).join(", ")}. From ${word.basisEn}.` } },
    { q: { kn: `${word.kn} ಅತಿ ಹೆಚ್ಚು ದರ ಯಾವಾಗ ಇತ್ತು?`, en: `When was the ${word.en} price highest?` },
      a: { kn: `${first} ರಿಂದ ಅತಿ ಹೆಚ್ಚು ತಿಂಗಳ ದರ ${monthText(high[0]).kn} ರಲ್ಲಿ, ಕೆ.ಜಿ.ಗೆ ${format(high[1])}. ಅತಿ ಕಡಿಮೆ ${monthText(low[0]).kn} ರಲ್ಲಿ, ${format(low[1])}.`,
        en: `Since ${first}, the highest month was ${monthText(high[0]).en}, at ${format(high[1])} a kg. The lowest was ${monthText(low[0]).en}, at ${format(low[1])}.` } },
  ];
}

const WAITS = [3, 6] as const;
/** "Will the price go up?": what followed this month in past years, and that nobody knows about this one. */
export function waitFaq({ key, months, today }: CropPrices): FaqItem[] {
  const word = WORDS[key], start = Number(today.slice(5, 7)), running = today.slice(0, 7);
  const { summaries } = holdHistory(months.filter(([month]) => month < running).map(([reporting_month, weighted_price]) => ({ reporting_month, weighted_price })), start, WAITS);
  const known = summaries.filter((item) => item.years >= 5);
  if (!known.length) return [];
  return [{ q: { kn: `${word.kn} ದರ ಮುಂದೆ ಏರುತ್ತದೆಯೇ?`, en: `Will the ${word.en} price increase?` },
    a: { kn: `ಖಚಿತವಾಗಿ ಯಾರಿಗೂ ಹೇಳಲಾಗದು; ಇಲ್ಲಿ ಮುನ್ಸೂಚನೆ ಕೊಡುವುದಿಲ್ಲ. ಹಿಂದಿನ ದಾಖಲೆ: ${MONTH_NAMES_KN[start - 1]} ತಿಂಗಳ ದರಕ್ಕೆ ಹೋಲಿಸಿದರೆ, ${known.map((item) => `${item.months} ತಿಂಗಳ ನಂತರ ${item.years} ರಲ್ಲಿ ${item.rose} ವರ್ಷ ದರ ಹೆಚ್ಚಿತ್ತು`).join("; ")}.`,
      en: `Nobody can say for certain, and this site gives no forecast. The record: against ${MONTH_NAMES_EN[start - 1]}'s price, it was higher ${known.map((item) => `${item.months} months later in ${item.rose} of ${item.years} years`).join(", and ")}.` } }];
}

const PEPPER_GUIDE_FAQ: FaqItem[] = [
  { q: { kn: "ಕಾಳುಮೆಣಸು ಒಣಗಲು ಎಷ್ಟು ದಿನ ಬೇಕು?", en: "How many days does black pepper take to dry?" },
    a: { kn: "ಬಿಸಿಲಿನಲ್ಲಿ 5–6 ದಿನ. ಒಂದು ನಿಮಿಷ ಕುದಿಯುವ ನೀರಿನಲ್ಲಿ ಅದ್ದಿ ತೆಗೆದರೆ 3–4 ದಿನ ಸಾಕು, ಬಣ್ಣವೂ ಒಂದೇ ರೀತಿ ಕಪ್ಪಾಗುತ್ತದೆ (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್).", en: "5–6 days in the sun. Dipped in boiling water for one minute first, 3–4 days, with a more even black colour (ICAR-IISR)." } },
  { q: { kn: "ಒಣಗಿದ ಕಾಳುಮೆಣಸಿನಲ್ಲಿ ತೇವಾಂಶ ಎಷ್ಟಿರಬೇಕು?", en: "What moisture should dried black pepper have?" },
    a: { kn: "10% ಕ್ಕೆ ಇಳಿಸಬೇಕು. 12% ಕ್ಕಿಂತ ಹೆಚ್ಚಿದ್ದರೆ ಶಿಲೀಂಧ್ರ ಬೆಳೆಯಬಹುದು. ಅಗ್‌ಮಾರ್ಕ್ ವಿಶೇಷ ದರ್ಜೆಗೆ ಶುಚಿಗೊಳಿಸಿದ ಕಾಳಿನಲ್ಲಿ ಗರಿಷ್ಠ 11%.", en: "Bring it down to 10%. Above 12%, fungus can grow. AGMARK's Special grade allows at most 11% in cleaned pepper." } },
  { q: { kn: "ಕಾಳುಮೆಣಸಿನ ಲೀಟರ್ ತೂಕ ಎಂದರೇನು?", en: "What is the litre weight of black pepper?" },
    a: { kn: "ಒಂದು ಲೀಟರ್ ಅಳತೆಯ ಕಾಳಿನ ತೂಕ; ತುಂಬಿದ ಕಾಳು ಹೆಚ್ಚು ತೂಗುತ್ತದೆ. ಅಗ್‌ಮಾರ್ಕ್ ವಿಶೇಷ ದರ್ಜೆಗೆ ಕನಿಷ್ಠ 500 ಗ್ರಾಂ, ಸಾಮಾನ್ಯ ದರ್ಜೆಗೆ 490 ಗ್ರಾಂ, ‘ಮಲಬಾರ್’ ಗುರುತಿಗೆ 550 ಗ್ರಾಂ.", en: "The weight of one litre of berries; well-filled ones weigh more. AGMARK asks for at least 500 g for Special, 490 g for Standard, and 550 g for the “Malabar” mark." } },
  { q: { kn: "ಗಾರ್ಬಲ್ಡ್ ಮತ್ತು ಅನ್‌ಗಾರ್ಬಲ್ಡ್ ಕಾಳುಮೆಣಸು ಎಂದರೇನು?", en: "What do garbled and ungarbled black pepper mean?" },
    a: { kn: "ಕಡ್ಡಿ, ಜೊಳ್ಳು, ಸಣ್ಣ ಕಾಳು ಮತ್ತು ದೂಳು ತೆಗೆದು ಶುಚಿಗೊಳಿಸಿದ್ದು ‘ಗಾರ್ಬಲ್ಡ್’. ಶುಚಿಗೊಳಿಸದೆ ಮಾರುವುದು ‘ಅನ್‌ಗಾರ್ಬಲ್ಡ್’.", en: "Garbled pepper has been winnowed and sieved free of stems, light berries, pinheads and dust. Ungarbled pepper is sold as it is, not cleaned." } },
  { q: { kn: "ಕಾಳುಮೆಣಸು ಯಾವ ತಿಂಗಳಲ್ಲಿ ಕೊಯ್ಯಬೇಕು?", en: "Which month is black pepper harvested?" },
    a: { kn: "ಬಯಲು ಪ್ರದೇಶದಲ್ಲಿ ಡಿಸೆಂಬರ್–ಜನವರಿ, ಪಶ್ಚಿಮ ಘಟ್ಟದ ಎತ್ತರದ ಭಾಗದಲ್ಲಿ ಜನವರಿ–ಏಪ್ರಿಲ್. ಗೊಂಚಲಿನಲ್ಲಿ ಒಂದೆರಡು ಕಾಳು ಹಳದಿಯಾದಾಗ ಕೊಯ್ಯಿರಿ.", en: "December–January in the plains and January–April in the high ranges of the Western Ghats. Pick when one or two berries on the spike turn yellow." } },
  { q: { kn: "100 ಕೆ.ಜಿ. ಹಸಿ ಕಾಳುಮೆಣಸಿನಿಂದ ಎಷ್ಟು ಒಣ ಕಾಳು ಸಿಗುತ್ತದೆ?", en: "How much dry pepper comes from 100 kg of green pepper?" },
    a: { kn: `${DRY_RECOVERY.low}–${DRY_RECOVERY.high} ಕೆ.ಜಿ., ತಳಿಯ ಮೇಲೆ ಅವಲಂಬಿಸಿದೆ (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್).`, en: `${DRY_RECOVERY.low}–${DRY_RECOVERY.high} kg, depending on the variety (ICAR-IISR).` } },
];

const CARDAMOM_GUIDE_FAQ: FaqItem[] = [
  { q: { kn: "ಏಲಕ್ಕಿ ಎಷ್ಟು ಬಿಸಿಯಲ್ಲಿ ಒಣಗಿಸಬೇಕು?", en: "What temperature is cardamom dried at?" },
    a: { kn: "40–45°C ನಿಂದ ಆರಂಭಿಸಿ ನಿಧಾನವಾಗಿ 50–55°C ಗೆ ಏರಿಸಿ. ಇದಕ್ಕಿಂತ ಬಿಸಿಯಾದರೆ ಕಾಯಿ ಕಂದಾಗಿ ಎಣ್ಣೆ ಅಂಶ ಹೋಗುತ್ತದೆ (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್).", en: "Start at 40–45°C and rise slowly to 50–55°C. Hotter than that browns the capsules and drives off their oil (ICAR-IISR)." } },
  { q: { kn: "ಏಲಕ್ಕಿ ಒಣಗಲು ಎಷ್ಟು ಸಮಯ ಬೇಕು?", en: "How long does cardamom take to dry?" },
    a: { kn: "ಎಲ್‌ಪಿಜಿ ಅಥವಾ ಡೀಸೆಲ್ ಡ್ರೈಯರ್‌ನಲ್ಲಿ 16–18 ಗಂಟೆ, ಸೌದೆಯ ಗೂಡಿನಲ್ಲಿ 24–30 ಗಂಟೆ, ಬಿಸಿಲಿನಲ್ಲಿ 5–6 ದಿನ. ಬಿಸಿಲಿನಲ್ಲಿ ಹಸಿರು ಬಣ್ಣ ಮಾಸುತ್ತದೆ.", en: "16–18 hours in an LPG or diesel dryer, 24–30 in a flue-heated chamber, and 5–6 days in the sun, which fades the green." } },
  { q: { kn: "AGEB, AGB, AGS ಏಲಕ್ಕಿ ಎಂದರೇನು?", en: "What do AGEB, AGB and AGS cardamom mean?" },
    a: { kn: "ಅಲೆಪ್ಪಿ ಗ್ರೀನ್ ಏಲಕ್ಕಿಯ ಗಾತ್ರಗಳು: AGEB (ಎಕ್ಸ್‌ಟ್ರಾ ಬೋಲ್ಡ್) 7 ಮಿ.ಮೀ., AGB (ಬೋಲ್ಡ್) 6 ಮಿ.ಮೀ., AGS (ಸುಪೀರಿಯರ್) 5 ಮಿ.ಮೀ. ಜರಡಿಯಲ್ಲಿ ಉಳಿಯುವ ಕಾಯಿ (ಅಗ್‌ಮಾರ್ಕ್).", en: "Sizes of Alleppey Green cardamom: AGEB (Extra Bold) stays on a 7 mm sieve, AGB (Bold) on 6 mm and AGS (Superior) on 5 mm (AGMARK)." } },
  { q: { kn: "ಕರ್ನಾಟಕದಲ್ಲಿ ಏಲಕ್ಕಿ ಯಾವಾಗ ಕೊಯ್ಯುತ್ತಾರೆ?", en: "When is cardamom harvested in Karnataka?" },
    a: { kn: "ಆಗಸ್ಟ್‌ನಿಂದ ಜನವರಿವರೆಗೆ, 15–30 ದಿನಗಳಿಗೊಮ್ಮೆ. ಸಿಪ್ಪೆ ಕಡು ಹಸಿರಾಗಿ, ಒಳಗಿನ ಬೀಜ ಕಪ್ಪಾದಾಗ ಕಾಯಿ ಬಲಿತಿದೆ.", en: "From August to January, in rounds 15–30 days apart. A capsule is ready when its rind is dark green and its seeds are black." } },
  { q: { kn: "100 ಕೆ.ಜಿ. ಹಸಿ ಏಲಕ್ಕಿಯಿಂದ ಎಷ್ಟು ಒಣ ಏಲಕ್ಕಿ ಸಿಗುತ್ತದೆ?", en: "How much dry cardamom comes from 100 kg of fresh?" },
    a: { kn: `${CURED_RECOVERY.low}–${CURED_RECOVERY.high} ಕೆ.ಜಿ. (ಐಸಿಎಆರ್-ಐಐಎಸ್‌ಆರ್).`, en: `${CURED_RECOVERY.low}–${CURED_RECOVERY.high} kg (ICAR-IISR).` } },
];

const RASHI_CHALI_FAQ: FaqItem[] = [
  { q: { kn: "ರಾಶಿ ಮತ್ತು ಚಾಲಿ ಅಡಿಕೆಗೆ ಏನು ವ್ಯತ್ಯಾಸ?", en: "What is the difference between Rashi and Chali arecanut?" },
    a: { kn: "ಎರಡೂ ಒಂದೇ ಮರದ ಕಾಯಿ. ಎಳೆ ಹಸಿರು ಕಾಯಿಯನ್ನು ಸುಲಿದು, ಬೇಯಿಸಿ ಒಣಗಿಸಿದ್ದು ರಾಶಿ (ಕೆಂಪು ಅಡಿಕೆ). ಪೂರ್ತಿ ಹಣ್ಣಾದ ಕಾಯಿಯನ್ನು ಸಿಪ್ಪೆ ಸಮೇತ ಒಣಗಿಸಿ ಸುಲಿದದ್ದು ಚಾಲಿ (ಬಿಳಿ ಅಡಿಕೆ).", en: "Both come from the same palm. Rashi (red arecanut) is tender green nuts peeled, boiled and dried. Chali (white arecanut) is ripe nuts dried in the husk, then dehusked." } },
  { q: { kn: "ಚಾಲಿ ಅಡಿಕೆ ಒಣಗಲು ಎಷ್ಟು ದಿನ ಬೇಕು?", en: "How many days does Chali arecanut take to dry?" },
    a: { kn: "ಸಿಪ್ಪೆ ಸಮೇತ ಬಿಸಿಲಿನಲ್ಲಿ ಸುಮಾರು 40–45 ದಿನ, 10–15 ದಿನಕ್ಕೊಮ್ಮೆ ಮಗುಚಿ. ರಾಶಿಗೆ 7–10 ದಿನ ಸಾಕು.", en: "About 40–45 days in the sun, in its husk, turned every 10–15 days. Rashi takes 7–10 days." } },
  { q: { kn: "ಸಿಪ್ಪೆಗೋಟು ಎಂದರೇನು?", en: "What is Sippegotu arecanut?" },
    a: { kn: "ಸಿಪ್ಪೆ ಸಮೇತ ಒಣಗಿಸಲು ಇಟ್ಟ ಹಣ್ಣಡಿಕೆ. ಒಣಗಿ ಸಿಪ್ಪೆ ತೆಗೆದ ಮೇಲೆ ಅದೇ ಚಾಲಿ.", en: "Ripe arecanut still in its husk, before it is dried. Once dried and dehusked, it is Chali." } },
];

/** The fixed answers, by page. */
export const GUIDE_FAQ: Record<string, FaqItem[]> = { [PEPPER_GUIDE_PATH]: PEPPER_GUIDE_FAQ, [CARDAMOM_GUIDE_PATH]: CARDAMOM_GUIDE_FAQ, [GUIDE_PATH]: RASHI_CHALI_FAQ };
/** The answers worked out from a crop's prices, by page. */
export function cropPagesFaq(prices: CropPrices): Record<string, FaqItem[]> {
  const base = prices.key === "pepper" ? PEPPER_PATH : CARDAMOM_PATH;
  return { [`${base}/prices`]: historyFaq(prices), [`${base}/sell-or-wait`]: waitFaq(prices) };
}
