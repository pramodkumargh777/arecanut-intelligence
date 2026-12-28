/** Black pepper's compare, explore and sell-or-wait pages, on the shared pages every crop uses. */
import { useMemo } from "react";
import { calendarTodayIST } from "../../../shared/dates";
import { AboutData } from "../components/AboutData";
import { CropCompare, type ComparePlace } from "../components/CropCompare";
import { ageDays, readJson, shortDate, signedShare, Sources, YearAverages } from "../components/CropParts";
import { CropPrices, type PriceRecord } from "../components/CropPrices";
import { PageFaq } from "../components/PageFaq";
import { ErrorState, SkeletonRows } from "../components/State";
import { usePepper } from "../components/useCropPrices";
import { ageText, defineCopy, type Language, useLanguage } from "../services/language";
import { useMyTown } from "../services/myTown";
import {
  detrended, fromTuple, latestQuotes, mergeRows, PEPPER_LISTED, PEPPER_PATH, PEPPER_PLACES, pepperMarketName, pepperPlaceOf, pepperTownFile, pepperTownPath, pepperYearFile, standing, type LatestQuote, type PepperTownData, type PepperTuple,
} from "../services/pepper";
import { PEPPER_SOURCES } from "../services/pepperContent";
import { trendOf } from "../services/rateTrend";
import { SellOrHoldPage } from "./SellOrHoldPage";

const COPY = defineCopy({
  en: {
    compareTitle: "Compare black pepper prices", compareIntro: "Put up to four towns side by side, and see what the difference is worth on your own quantity.",
    reference: "Reference price", add: "Add a town", chosen: "Chosen towns", chartHint: "Each APMC's middle price by month, ₹/kg", chartLabel: (names: string) => `${names}: black pepper price by month`, rankHint: "Each APMC's latest report that agrees with the reference price. Transport is not counted.",
    far: (percent: string) => `${percent} from the reference: not your price`,
    pricesTitle: "Explore black pepper prices", pricesIntro: "Every report from Karnataka's APMCs since 2002. Choose a year, a month or a town.", town: "Town", allTowns: "All towns", yearCaption: "Reference price, ₹/kg", price: "Modal price", label: "Variety", chart: "Black pepper prices in the chosen period", farNote: "In orange: more than 20% from the reference price that month. Do not take it as your price.",
    loading: "Loading prices", failed: "Prices could not be loaded.", retry: "Try again", about: "About these prices",
    aboutText: ["Source: AGMARKNET, the modal price (the one most lots sold at) reported by APMCs in Karnataka, shown here per kg. No price is changed, hidden or estimated.", "Not every APMC reports every day, so compare the dates as well as the prices."],
    crop: "Black pepper", sellNote: "The monthly reference price: the median of Sirsi, Siddapur, Yellapur and Sagara APMCs, since 2002. Your town's price can differ.", sellLatest: (price: string, month: string) => `Latest reference price: ${price}/kg (${month})`, sellSource: "Source: AGMARKNET daily APMC prices (data.gov.in)",
  },
  kn: {
    compareTitle: "ಕಾಳುಮೆಣಸು ಧಾರಣೆ ಹೋಲಿಕೆ", compareIntro: "ನಾಲ್ಕು ಊರುಗಳವರೆಗೆ ಪಕ್ಕಪಕ್ಕದಲ್ಲಿ ನೋಡಿ, ನಿಮ್ಮ ಪ್ರಮಾಣಕ್ಕೆ ವ್ಯತ್ಯಾಸ ಎಷ್ಟು ಹಣ ಎಂದು ತಿಳಿಯಿರಿ.",
    reference: "ಉಲ್ಲೇಖ ದರ", add: "ಊರು ಸೇರಿಸಿ", chosen: "ಆಯ್ದ ಊರುಗಳು", chartHint: "ಪ್ರತಿ ಎಪಿಎಂಸಿಯ ತಿಂಗಳ ಮಧ್ಯಮ ದರ, ₹/ಕೆ.ಜಿ.", chartLabel: (names: string) => `${names}: ತಿಂಗಳುವಾರು ಕಾಳುಮೆಣಸು ದರ`, rankHint: "ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೊಂದುವ ಎಪಿಎಂಸಿಗಳ ಇತ್ತೀಚಿನ ವರದಿ. ಸಾಗಣೆ ಖರ್ಚು ಸೇರಿಲ್ಲ.",
    far: (percent: string) => `ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ${percent}: ನಿಮ್ಮ ಬೆಲೆ ಅಲ್ಲ`,
    pricesTitle: "ಎಲ್ಲ ಕಾಳುಮೆಣಸು ದರಗಳು", pricesIntro: "2002 ರಿಂದ ಕರ್ನಾಟಕದ ಎಪಿಎಂಸಿಗಳ ಪ್ರತಿ ವರದಿ. ವರ್ಷ, ತಿಂಗಳು ಅಥವಾ ಊರನ್ನು ಆರಿಸಿ.", town: "ಊರು", allTowns: "ಎಲ್ಲ ಊರುಗಳು", yearCaption: "ಉಲ್ಲೇಖ ದರ, ₹/ಕೆ.ಜಿ.", price: "ಮಾದರಿ ದರ", label: "ತಳಿ", chart: "ಆಯ್ದ ಅವಧಿಯ ಕಾಳುಮೆಣಸು ದರ", farNote: "ಕಿತ್ತಳೆ ಬಣ್ಣ: ಆ ತಿಂಗಳ ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ 20% ಕ್ಕೂ ಹೆಚ್ಚು ಬೇರೆ. ಇದನ್ನು ನಿಮ್ಮ ಬೆಲೆ ಎಂದು ಭಾವಿಸಬೇಡಿ.",
    loading: "ದರಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ", failed: "ದರಗಳು ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ", about: "ಈ ದರಗಳ ಬಗ್ಗೆ",
    aboutText: ["ಮೂಲ: AGMARKNET, ಕರ್ನಾಟಕದ ಎಪಿಎಂಸಿಗಳು ವರದಿ ಮಾಡಿದ ಮಾದರಿ ದರ (ಅತಿ ಹೆಚ್ಚು ಮಾಲು ಮಾರಾಟವಾದ ದರ), ಇಲ್ಲಿ ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ. ಯಾವ ದರವನ್ನೂ ಬದಲಿಸಿಲ್ಲ, ಅಡಗಿಸಿಲ್ಲ, ಅಂದಾಜಿಸಿಲ್ಲ.", "ಎಲ್ಲ ಎಪಿಎಂಸಿಗಳೂ ಪ್ರತಿದಿನ ವರದಿ ಮಾಡುವುದಿಲ್ಲ; ದರದ ಜೊತೆ ದಿನಾಂಕವನ್ನೂ ಹೋಲಿಸಿ."],
    crop: "ಕಾಳುಮೆಣಸು", sellNote: "ತಿಂಗಳ ಉಲ್ಲೇಖ ದರ: ಶಿರಸಿ, ಸಿದ್ದಾಪುರ, ಯಲ್ಲಾಪುರ ಮತ್ತು ಸಾಗರ ಎಪಿಎಂಸಿಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ, 2002 ರಿಂದ. ನಿಮ್ಮ ಊರಿನ ದರ ಬೇರೆ ಇರಬಹುದು.", sellLatest: (price: string, month: string) => `ಇತ್ತೀಚಿನ ಉಲ್ಲೇಖ ದರ: ಕೆ.ಜಿ.ಗೆ ${price} (${month})`, sellSource: "ಮೂಲ: AGMARKNET ದೈನಂದಿನ ಎಪಿಎಂಸಿ ದರಗಳು (data.gov.in)",
  },
});

function AboutPrices({ language }: { language: Language }) {
  const copy = COPY[language];
  return <AboutData title={copy.about}>{copy.aboutText.map((text) => <p key={text}>{text}</p>)}<Sources items={[PEPPER_SOURCES.agmarknet]} language={language} /></AboutData>;
}
function PageState({ pending, retry, language }: { pending: boolean; retry: () => void; language: Language }) {
  const copy = COPY[language];
  return pending ? <section className="rate-card is-waiting"><SkeletonRows label={copy.loading} rows={8} /></section> : <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={retry} />;
}

/** The report a town is compared by: the one in line with the reference when an APMC gave two labels that day. */
const best = (quotes: LatestQuote[]) => [...quotes].sort((a, b) => Number(b.standing === "in_line") - Number(a.standing === "in_line") || b.modal - a.modal)[0];

export function PepperComparePage() {
  const { language } = useLanguage();
  const copy = COPY[language], today = calendarTodayIST(), mine = useMyTown()?.slug;
  const { rows, reference, pending, failed, retry } = usePepper(today);
  const places = useMemo(() => {
    const quotes = latestQuotes(rows, today);
    return PEPPER_LISTED.map((place): ComparePlace => {
      const quote = best(quotes.filter((item) => item.market === place.market)), apart = Boolean(quote && quote.standing !== null && quote.standing !== "in_line");
      return { key: place.slug, name: place[language], to: pepperTownPath(place.slug), mine: place.slug === mine, price: quote ? quote.modal / 100 : null, minimum: quote ? quote.minimum / 100 : null, maximum: quote ? quote.maximum / 100 : null, apart,
        detail: quote && `${shortDate(quote.date, language)} · ${ageText(ageDays(quote.date, today), language)}`, note: apart && quote.gap !== null ? copy.far(signedShare(quote.gap)) : undefined,
        trend: quote && trendOf(rows.filter((row) => row.market === quote.market && row.variety === quote.variety && row.grade === quote.grade).map((row) => ({ date: row.date, price: row.modal / 100 }))) };
    });
  }, [rows, today, language, mine, copy]);
  // The reader's own town first, then the two busiest of the towns whose reports can be relied on.
  const first = [...new Set([...(mine && PEPPER_PLACES.some((place) => place.slug === mine) ? [mine] : []), "sirsi", "sagara"])].slice(0, 2);
  return <div className="page-stack home pepper crop-page" lang={language}>
    <section className="home-heading"><h1>{copy.compareTitle}</h1><p>{copy.compareIntro}</p></section>
    {pending || failed ? <PageState pending={pending} retry={retry} language={language} />
      : <CropCompare places={places} reference={reference && { name: copy.reference, price: reference.price / 100 }} first={first} queryKey="pepper-compare" language={language}
        loadMonths={async (slug) => (await readJson<PepperTownData>(pepperTownFile(slug)))?.months.map(([month, price]): [string, number] => [month, price / 100]) ?? null}
        words={{ add: copy.add, chosen: copy.chosen, chartHint: copy.chartHint, chartLabel: copy.chartLabel, rankHint: copy.rankHint }} />}
    <AboutPrices language={language} />
  </div>;
}

export function PepperPricesPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { hub, hubPending, recent, pending, failed, retry } = usePepper(calendarTodayIST());
  const newest = recent.reduce((latest, row) => row.date > latest ? row.date : latest, "");
  const years: [number, number] | null = hub ? [Number(hub.first), Math.max(Number(hub.months.at(-1)![0].slice(0, 4)), Number(newest.slice(0, 4)))] : null;
  const load = async (year: number): Promise<PriceRecord[] | null> => {
    const file = await readJson<PepperTuple[]>(pepperYearFile(year)), live = recent.filter((row) => row.date.startsWith(`${year}`));
    if (!file && !live.length) return null;
    // A month just begun has no reference of its own yet, so its reports are measured against the month before.
    const usualIn = (month: string) => hub!.months.filter(([known]) => known <= month).at(-1)?.[1];
    return mergeRows((file ?? []).map(fromTuple), live).map((row) => {
      const place = pepperPlaceOf(row.market), usual = usualIn(row.date.slice(0, 7));
      return { key: `${row.date}|${row.market}|${row.variety}|${row.grade}`, date: row.date, place: row.market, name: pepperMarketName(row.market)[language], to: place && pepperTownPath(place.slug),
        detail: [row.variety, row.grade].filter(Boolean).join(" · "), minimum: row.minimum / 100, price: row.modal / 100, maximum: row.maximum / 100, far: usual !== undefined && standing(row.modal, usual) !== "in_line" };
    });
  };
  return <div className="page-stack home pepper crop-page" lang={language}>
    <section className="home-heading"><h1>{copy.pricesTitle}</h1><p>{copy.pricesIntro}</p></section>
    {pending || failed || !years ? <PageState pending={pending || hubPending} retry={retry} language={language} />
      : <CropPrices years={years} loadYear={load} queryKey={`pepper-year-${language}-${newest}`} csvName="black-pepper-prices" weekly language={language} farNote={copy.farNote}
        words={{ place: copy.town, allPlaces: copy.allTowns, price: copy.price, detail: copy.label, chart: copy.chart }} />}
    {hub && <YearAverages id="pepper-prices-years" months={hub.months} caption={copy.yearCaption} format={(price) => `₹${Math.round(price / 100).toLocaleString("en-IN")}`} language={language} today={calendarTodayIST()} />}
    <AboutPrices language={language} />
    <PageFaq path={`${PEPPER_PATH}/prices`} />
  </div>;
}

export function PepperSellPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { hub, hubPending, retry } = usePepper(calendarTodayIST());
  return <SellOrHoldPage crop={{ path: `${PEPPER_PATH}/sell-or-wait`, name: copy.crop, months: hub?.months ?? null, seasonPoints: hub ? detrended(hub.months) : [], pending: hubPending, retry, format: (price) => `₹${Math.round(price / 100).toLocaleString("en-IN")}`,
    latest: (price, month) => copy.sellLatest(price, month), note: copy.sellNote, source: copy.sellSource }} />;
}
