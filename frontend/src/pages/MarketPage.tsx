import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, ChevronDown, ExternalLink, MapPin, Search } from "lucide-react";
import { type CSSProperties, Fragment, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { calendarDateToTime, calendarTodayIST, DAY_MS, formatCalendarDate, formatPeriodKannada } from "../../../shared/dates";
import { DEFAULT_COMMODITY } from "../../../shared/commodities";
import { AboutData } from "../components/AboutData";
import { TownArrivals } from "../components/MarketArrivals";
import { OnThisDay } from "../components/OnThisDay";
import { TownHistory } from "../components/TownHistory";
import { PageFaq } from "../components/PageFaq";
import { PageAbout } from "../components/PageAbout";
import { FollowTown } from "../components/account/SaveControls";
import { ShareButton } from "../components/ShareButton";
import { ErrorState, SkeletonRows } from "../components/State";
import { api } from "../services/api";
import type { CooperativeQuote, CooperativeSource } from "../services/cooperative";
import { ageText, defineCopy, type Language, useLanguage } from "../services/language";
import { CARD_VARIETIES, COOPERATIVE_NAMES, COOPERATIVE_ORDER, MARKET_PLACES, MARKETS_PATH, marketBySlug, marketPath, sortByCatalogue, townSearch, varietyForLabel, type MarketPlace } from "../services/markets";
import { varietyPath } from "../services/seo-pages";
import { freshestApmcRates, KRAMA_FRESH_DAYS, KRAMA_SOURCE } from "../services/apmcRates";
import { setMyTown, useMyTown } from "../services/myTown";
import { VARIETIES } from "../services/varieties";
import { agmarknetVarietyName, apmcCatalogueOrder, apmcLabelMatches } from "../services/agmarknetVarieties";
import { shareMessage } from "../services/share";
import { pepperPlaceOf, pepperTownPath } from "../services/pepper";
import { NotFoundPage } from "./NotFoundPage";
import { linkableUrl } from "../services/sourceLinks";
import { RateInsight } from "../components/RateInsight";
import { placeName } from "../services/places";
import { apmcTrend, trendOf, type DatedValue } from "../services/rateTrend";
import { FRESH_SOURCES, FRESH_VARIETY, freshTownText, isFreshRate, isFreshSearchTown } from "../services/freshArecanut";

/** APMC rows are looked for over the same window as the cooperative branch rates. */
const WINDOW_DAYS = 45;

const COPY = defineCopy({
  kn: {
    title: (place: string) => `${place} ಅಡಿಕೆ ಧಾರಣೆ`,
    intro: (district: string) => `${district} ಜಿಲ್ಲೆ. ಪ್ರತಿ ಮೂಲದ ಇತ್ತೀಚಿನ ದರ, ತಳಿವಾರು, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ. ಪ್ರತಿ ದರಕ್ಕೂ ಅದರದೇ ವರದಿ ದಿನಾಂಕ ಇದೆ.`,
    branch: (source: string, place: string) => `${source} · ${place} ಶಾಖೆ`,
    coopBasis: "ಶಾಖೆಯ ಸರಾಸರಿ ದರ, ₹/ಕ್ವಿಂಟಾಲ್ · ಕನಿಷ್ಠ – ಗರಿಷ್ಠ",
    tssBasis: "ಟೆಂಡರ್ ಸರಾಸರಿ ದರ, ₹/ಕ್ವಿಂಟಾಲ್ · ಕನಿಷ್ಠ – ಗರಿಷ್ಠ",
    tumcosBasis: "ಸರಾಸರಿ ದರ, ₹/ಕ್ವಿಂಟಾಲ್ · ತಳಿ ತಿಳಿಸಿಲ್ಲ",
    apmc: (name: string) => `ಎಪಿಎಂಸಿ · ${name}`,
    apmcBasis: "AGMARKNET · ಮಾದರಿ ದರ, ₹/ಕ್ವಿಂಟಾಲ್ · ಕನಿಷ್ಠ – ಗರಿಷ್ಠ",
    apmcBasisKrama: "AGMARKNET ಮತ್ತು KRAMA · ಮಾದರಿ ದರ, ₹/ಕ್ವಿಂಟಾಲ್ · ಕನಿಷ್ಠ – ಗರಿಷ್ಠ",
    kramaRow: "KRAMA ವರದಿ",
    noRates: (days: number) => `ಕಳೆದ ${days} ದಿನಗಳಲ್ಲಿ ಪ್ರಕಟಿತ ದರ ಇಲ್ಲ.`,
    unstated: "ಅಡಿಕೆ (ತಳಿ ತಿಳಿಸಿಲ್ಲ)",
    grade: "ದರ್ಜೆ",
    loading: "ದರಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ", failed: "ದರಗಳು ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
    source: "ಮೂಲ", allRates: "ಎಲ್ಲ ದರಗಳು",
    nearby: (district: string) => `${district} ಜಿಲ್ಲೆಯ ಇತರ ಊರುಗಳು`, allTowns: "ಎಲ್ಲ ಊರುಗಳು",
    share: "ಹಂಚಿಕೊಳ್ಳಿ", shareOpening: "ತೆರೆಯುತ್ತಿದೆ…", shareDone: "ಹಂಚಿಕೊಳ್ಳಲಾಗಿದೆ", shareWhatsapp: "ವಾಟ್ಸಾಪ್ ತೆರೆಯಿತು",
    shareAria: (place: string) => `${place} ಅಡಿಕೆ ಧಾರಣೆ ಹಂಚಿಕೊಳ್ಳಿ`,
    shareMore: (count: number) => `…ಇನ್ನೂ ${count} ದರಗಳು`,
    shareNote: "ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್ ದರ, ಮೂಲ ಪ್ರಕಟಿಸಿದಂತೆ. ನಿಮ್ಮ ಮಾಲಿನ ದರ ಬೇರೆ ಇರಬಹುದು.",
    about: "ಈ ದರಗಳ ಬಗ್ಗೆ",
    aboutText: "ಸಹಕಾರಿ ಸಂಘದ ಶಾಖೆಯ ಸರಾಸರಿ, ಟಿಎಸ್‌ಎಸ್ ಟೆಂಡರ್ ಸರಾಸರಿ ಮತ್ತು ಎಪಿಎಂಸಿ ಮಾದರಿ ದರ ಬೇರೆ ಬೇರೆ ದರಗಳು. ಅವುಗಳನ್ನು ಪಕ್ಕಪಕ್ಕ ತೋರಿಸಲಾಗಿದೆ, ಒಟ್ಟುಗೂಡಿಸಿಲ್ಲ. ಎಪಿಎಂಸಿ ದರವನ್ನು AGMARKNET ಮತ್ತು ರಾಜ್ಯ ಕೃಷಿ ಮಾರಾಟ ಇಲಾಖೆಯ KRAMA ಎರಡೂ ಪ್ರಕಟಿಸುತ್ತವೆ; ಯಾವ ತಳಿಗೆ KRAMA ವರದಿ ಹೊಸದೋ ಅಲ್ಲಿ ಅದನ್ನು \"KRAMA ವರದಿ\" ಎಂದು ತೋರಿಸಲಾಗಿದೆ.",
    indexTitle: "ಊರಿನ ಅಡಿಕೆ ಧಾರಣೆ",
    indexIntro: "ನಿಮ್ಮ ಊರನ್ನು ಆರಿಸಿ. ಪ್ರತಿ ಪುಟದಲ್ಲಿ ಅಲ್ಲಿನ ಸಹಕಾರಿ ಸಂಘ ಮತ್ತು ಎಪಿಎಂಸಿ ದರಗಳು ಇವೆ.",
    mine: "ನಿಮ್ಮ ಊರು",
    townCount: (count: number) => `${count} ಊರು${count === 1 ? "" : "ಗಳು"}`,
    district: (name: string) => `${name} ಜಿಲ್ಲೆ`,
    findLabel: "ಊರು ಹುಡುಕಿ",
    findPlaceholder: "ಊರು ಅಥವಾ ಜಿಲ್ಲೆ, ಉದಾ: ತುಮಕೂರು",
    noTown: (text: string) => `"${text}" ಹೆಸರಿನ ಊರು ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ.`,
    showAll: (count: number) => `ಎಲ್ಲ ${count} ತಳಿಗಳನ್ನು ತೋರಿಸಿ`, showFewer: "ಕಡಿಮೆ ತೋರಿಸಿ",
    saveTown: "ಇದು ನನ್ನ ಊರು", savedTown: "ನನ್ನ ಊರು", savedTownHint: "ಮುಖಪುಟದಲ್ಲಿ ಈ ಊರಿನ ದರ ಮೊದಲು ಕಾಣುತ್ತದೆ. ಮತ್ತೆ ಒತ್ತಿದರೆ ತೆಗೆಯುತ್ತದೆ.",
    latestReport: "ಇತ್ತೀಚಿನ ವರದಿ",
    freshMore: "ಹಸಿ ಅಡಿಕೆ ಧಾರಣೆ, ಶಾಖೆವಾರು",
    pepper: (place: string) => `${place} ಕಾಳುಮೆಣಸು ಧಾರಣೆ`, pepperHint: "ಇದೇ ಎಪಿಎಂಸಿಯ ಇಂದಿನ ಕಾಳುಮೆಣಸು ಬೆಲೆ",
  },
  en: {
    title: (place: string) => `${place} arecanut rates`,
    intro: (district: string) => `${district} district. The latest rate from each source, by variety, per quintal. Every rate shows its own report date.`,
    branch: (source: string, place: string) => `${source} · ${place} branch`,
    coopBasis: "Branch average, ₹/quintal · minimum – maximum",
    tssBasis: "Tender average, ₹/quintal · minimum – maximum",
    tumcosBasis: "Average, ₹/quintal · variety not stated",
    apmc: (name: string) => `APMC · ${name}`,
    apmcBasis: "AGMARKNET · modal price, ₹/quintal · minimum – maximum",
    apmcBasisKrama: "AGMARKNET and KRAMA · modal price, ₹/quintal · minimum – maximum",
    kramaRow: "KRAMA report",
    noRates: (days: number) => `No published rate in the last ${days} days.`,
    unstated: "Arecanut (variety not stated)",
    grade: "Grade",
    loading: "Loading rates", failed: "Rates could not be loaded.", retry: "Try again",
    source: "Source", allRates: "All rates",
    nearby: (district: string) => `Other towns in ${district}`, allTowns: "All towns",
    share: "Share", shareOpening: "Opening…", shareDone: "Shared", shareWhatsapp: "WhatsApp opened",
    shareAria: (place: string) => `Share ${place} arecanut rates`,
    shareMore: (count: number) => `…and ${count} more rate${count === 1 ? "" : "s"}`,
    shareNote: "Per quintal, as each source publishes it. The rate for your lot can differ.",
    about: "About these rates",
    aboutText: "A cooperative branch average, a TSS tender average and an APMC modal price are different prices. They are shown side by side, never combined. The APMC's rate is published by both AGMARKNET and KRAMA (Karnataka's agricultural marketing department); where KRAMA's report of a variety is the newer one, it is shown and marked \"KRAMA report\".",
    indexTitle: "Arecanut rates by town",
    indexIntro: "Choose your town. Each page has that town's cooperative and APMC rates.",
    mine: "Your town",
    townCount: (count: number) => `${count} town${count === 1 ? "" : "s"}`,
    district: (name: string) => `${name} district`,
    findLabel: "Find a town",
    findPlaceholder: "Town or district, e.g. Tumkur",
    noTown: (text: string) => `No town in the list matches "${text}".`,
    showAll: (count: number) => `Show all ${count} varieties`, showFewer: "Show fewer",
    saveTown: "Set as my town", savedTown: "My town", savedTownHint: "The home page shows this town's rate first. Tap again to remove.",
    latestReport: "Latest report",
    freshMore: "Hasi adike rate by branch",
    pepper: (place: string) => `${place} black pepper price`, pepperHint: "Today's pepper price at the same APMC",
  },
});

const rupees = (value: number | null) => value === null ? "—" : `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const dateText = (date: string, language: Language) => language === "kn" ? formatPeriodKannada(date) : formatCalendarDate(date);
const ageDays = (date: string, today: string) => Math.round((calendarDateToTime(today) - calendarDateToTime(date)) / DAY_MS);
const placeLabel = (place: MarketPlace, language: Language) => language === "kn" ? place.kn : place.en;

/** One row per variety and grade: the market's latest report of each. Rows arrive newest first. */
function latestApmcRows<T extends { variety_name: string; grade?: string | null; market_name: string }>(rows: T[], market: string) {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = `${row.variety_name}|${row.grade ?? ""}`;
    if (row.market_name !== market || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

type Line = { key: string; name: string; to?: string; label?: string; labelLang?: string; date: string; price: number | null; minimum: number | null; maximum: number | null; trend?: DatedValue[] | null };

/** Matches the `rate-row-out` animation in styles.css. */
const COLLAPSE_MS = 150;
type CardState = "open" | "closing";

function useCardStates(resetKey?: string) {
  const [cards, setCards] = useState<Record<string, CardState>>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    setCards({});
  }, [resetKey]);
  useEffect(() => { const pending = timers.current; return () => pending.forEach(clearTimeout); }, []);
  const set = (key: string, state: CardState | undefined) => setCards(({ [key]: _, ...rest }) => state ? { ...rest, [key]: state } : rest);
  function toggle(key: string) {
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    if (cards[key] !== "open") return set(key, "open");
    set(key, "closing");
    timers.current.set(key, setTimeout(() => { timers.current.delete(key); set(key, undefined); }, COLLAPSE_MS));
  }
  return { cards, toggle };
}

/**
 * A source's rates: the first three varieties in catalogue order (Rashi, Chali, Sippe gotu, …), the rest one tap away
 * under "Show all", so every card opens the same short height whichever source it is.
 */
function RateLines({ lines, today, language, state, onToggle }: {
  lines: Line[]; today: string; language: Language; state?: CardState; onToggle: () => void;
}) {
  const copy = COPY[language];
  const expanded = Boolean(state);
  const shown = expanded ? lines : lines.slice(0, CARD_VARIETIES);
  return <>{rateList(shown, today, language, state)}
    {lines.length > CARD_VARIETIES && <button type="button" className="rate-more-toggle" aria-expanded={state === "open"} onClick={onToggle}>
      {state === "open" ? copy.showFewer : copy.showAll(lines.length)}<ChevronDown size={16} aria-hidden="true" /></button>}</>;
}

function rateList(lines: Line[], today: string, language: Language, state?: CardState) {
  return <ul className="rate-list">{lines.map((line, index) => {
    const age = ageDays(line.date, today);
    const reveal = index < CARD_VARIETIES ? undefined : state === "closing" ? "out" : "in";
    return <li className={`rate-row${reveal ? ` rate-row-${reveal}` : ""}`} key={line.key}>
      <div className="rate-place">
        <strong>{line.to ? <Link to={line.to} className="market-variety-link">{line.name}</Link> : line.name}</strong>
        <span className="rate-meta"><span className={`rate-date${age > 2 ? " rate-date-old" : ""}`}>{dateText(line.date, language)} <span className="rate-age">{ageText(age, language)}</span></span>
          {line.label && <span className="rate-label" lang={line.labelLang}>{line.label}</span>}</span>
      </div>
      <div className="rate-price"><strong>{rupees(line.price)}</strong></div>
      <RateInsight trend={line.trend ?? null} minimum={line.minimum} price={line.price} maximum={line.maximum} />
    </li>;
  })}</ul>;
}

function coopLines(source: CooperativeSource, rows: CooperativeQuote[], language: Language, unstated: string, trend: { variety: string; reporting_date: string; average_price: number | null }[] = []): Line[] {
  return sortByCatalogue(source, rows).map((row) => {
    const variety = varietyForLabel(source, row.variety);
    const name = source === "tumcos" ? unstated : variety ? (language === "kn" ? variety.kn : variety.en) : row.variety;
    return { key: row.id, name, to: variety ? varietyPath(variety.key) : undefined, label: source === "tumcos" ? undefined : row.variety, labelLang: "en",
      date: row.reporting_date, price: row.average_price, minimum: row.minimum_price, maximum: row.maximum_price,
      trend: trendOf(trend.filter((item) => item.variety === row.variety).map((item) => ({ date: item.reporting_date, price: item.average_price }))) };
  });
}

/** Fresh (undried) nuts, for a town people search them in: says no rate is published there and shows the nearest that is. */
function FreshRates({ place, today, language }: { place: MarketPlace; today: string; language: Language }) {
  const copy = COPY[language], text = freshTownText(place);
  const oldest = new Date(calendarDateToTime(today) - (WINDOW_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const queries = useQueries({ queries: FRESH_SOURCES.flatMap((source) => (FRESH_VARIETY.labels[source] ?? []).map((label) => ({
    queryKey: ["cooperative", source, label, "fresh-town"], queryFn: () => api.cooperativePrices(source, label, "arecanut", {}, 10), refetchInterval: 300_000,
  }))) });
  const lines: Line[] = queries.flatMap((query) => (query.data?.latest_by_branch ?? []).filter((row) => row.average_price !== null && row.reporting_date >= oldest).map((row) => ({
    key: row.id, name: `${COOPERATIVE_NAMES[query.data!.source][language]} · ${placeName(row.branch, language)}`,
    date: row.reporting_date, price: row.average_price, minimum: row.minimum_price, maximum: row.maximum_price })));
  return <div className="rate-grid"><section className="rate-card rate-card-wide" aria-labelledby="market-fresh">
    <header className="rate-card-head"><div><h2 id="market-fresh" className="market-card-title">{text.title[language]}</h2><span className="rate-card-basis">{copy.tssBasis}</span></div></header>
    <p className="rate-card-note-top">{text.lead[language]}</p>
    {lines.length ? rateList(lines, today, language) : queries.some((query) => query.isPending) ? <SkeletonRows label={copy.loading} rows={3} /> : <p className="rate-empty">{copy.noRates(WINDOW_DAYS)}</p>}
    <p className="rate-card-note-top">{text.note[language]}</p>
    <footer className="rate-card-foot"><Link to={varietyPath(FRESH_VARIETY.key)}>{copy.freshMore}</Link></footer>
  </section></div>;
}

export function MarketPage() {
  const { slug } = useParams();
  const place = marketBySlug(slug);
  const { cards, toggle } = useCardStates(place?.slug);
  const myTown = useMyTown();
  // Counts saves made on this visit: a save pulses once (and its tick draws itself); a town saved earlier just shows saved.
  const [pulse, setPulse] = useState({ slug: "", count: 0 });
  const savedPulse = pulse.slug === place?.slug ? pulse.count : 0;
  const { language } = useLanguage();
  const copy = COPY[language];
  const today = calendarTodayIST();
  const from = new Date(calendarDateToTime(today) - (WINDOW_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const sources = place ? COOPERATIVE_ORDER.filter((source) => place.branches[source]) : [];
  const coop = useQueries({ queries: sources.map((source) => ({
    queryKey: ["branch-latest", source, place?.branches[source]],
    queryFn: () => api.branchLatest(source, place!.branches[source]!, true),
    refetchInterval: 300_000,
  })) });
  const apmc = useQuery({
    queryKey: ["market-apmc", place?.apmc, from],
    queryFn: () => api.prices({ commodity: DEFAULT_COMMODITY, q: place!.apmc, from, limit: "200", sort: "reporting_date", order: "desc", include_count: "false" }),
    enabled: Boolean(place?.apmc),
    refetchInterval: 300_000,
  });
  // KRAMA's reports of the same APMC, which often arrive a day or three before AGMARKNET's. A failure leaves AGMARKNET's.
  const kramaFrom = new Date(calendarDateToTime(today) - (KRAMA_FRESH_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const krama = useQuery({
    queryKey: ["market-krama", place?.apmc, kramaFrom],
    queryFn: () => api.arrivalDays({ market: place!.apmc, from: kramaFrom, to: today, source: KRAMA_SOURCE }),
    enabled: Boolean(place?.apmc),
    refetchInterval: 300_000,
    retry: false,
  });
  if (!place) return <NotFoundPage />;
  if (place.slug !== slug) return <Navigate replace to={marketPath(place.slug)} />;

  const name = placeLabel(place, language);
  const district = language === "kn" ? place.district.kn : place.district.en;
  const neighbours = MARKET_PLACES.filter((other) => other.district.en === place.district.en && other.slug !== place.slug);
  const shareLabels = { share: copy.share, opening: copy.shareOpening, shared: copy.shareDone, whatsapp: copy.shareWhatsapp };
  const apmcRates = place.apmc ? apmcCatalogueOrder(freshestApmcRates(latestApmcRows(apmc.data?.data ?? [], place.apmc), krama.data?.rows ?? [], place.apmc)) : [];
  const withKrama = apmcRates.some((row) => row.via === "krama");
  const apmcLines: Line[] = apmcRates.map((row) => {
    const displayName = agmarknetVarietyName(row.variety_name, language);
    return {
      key: row.id, name: displayName,
      label: [language === "kn" && displayName !== row.variety_name ? row.variety_name : "", row.via === "krama" ? copy.kramaRow : "", row.grade ? `${copy.grade}: ${row.grade}` : ""].filter(Boolean).join(" · ") || undefined,
      date: row.reporting_date, price: row.modal_price, minimum: row.minimum_price, maximum: row.maximum_price,
      // A KRAMA report has no history here, so only AGMARKNET's rows carry a line.
      trend: row.via === "krama" ? null : apmcTrend(row, apmc.data?.data ?? []),
    };
  });
  const allLines = [
    ...sources.flatMap((source, index) => coopLines(source, coop[index]?.data?.data ?? [], language, copy.unstated).map((line) => ({ ...line, source: COOPERATIVE_NAMES[source][language] }))),
    ...apmcLines.map((line) => ({ ...line, source: "APMC" })),
  ];
  /** The varieties any of this town's sources reports, for following it in one of them. */
  const reported = VARIETIES.filter((item) => apmcRates.some((row) => apmcLabelMatches(item.key, row.variety_name))
    || sources.some((source, index) => (coop[index]?.data?.data ?? []).some((row) => varietyForLabel(source, row.variety)?.key === item.key))).map((item) => item.key);
  const newest = allLines.reduce<string | null>((latest, line) => !latest || line.date > latest ? line.date : latest, null);
  const newestAge = newest ? ageDays(newest, today) : null;
  const waiting = coop.some((query) => query.isPending) || (Boolean(place.apmc) && apmc.isPending);

  return <div className="page-stack home market-page" lang={language}>
    <section className="home-heading">
      {/* The way back to the town list, where the eyebrow sat; the district is in the line under the title. */}
      <Link className="market-back" to={MARKETS_PATH}><ArrowLeft size={16} aria-hidden="true" />{copy.allTowns}</Link>
      <h1>{copy.title(name)}</h1>
      <p className="phone-hide">{copy.intro(district)}</p>
      {!newest && waiting && <p className="home-date-pill market-date-pill" style={{ visibility: "hidden" }} aria-hidden="true"><span>&nbsp;</span></p>}
      {newest && <p className={`home-date-pill market-date-pill${newestAge !== null && newestAge > 2 ? " home-date-pill-old" : ""}`}>
        <span className="home-date-dot" aria-hidden="true" />
        <span>{copy.latestReport}: <time dateTime={newest}><strong>{dateText(newest, language)}</strong></time> · {ageText(newestAge ?? 0, language)}</span>
      </p>}
      <div className="market-actions" data-nosnippet="">
      <button type="button" className={`my-town-save${myTown?.slug === place.slug ? " is-saved" : ""}${savedPulse ? " is-toggled" : ""}`} aria-pressed={myTown?.slug === place.slug}
        title={copy.savedTownHint} onClick={() => { const saving = myTown?.slug !== place.slug; setMyTown(saving ? place.slug : null); if (saving) setPulse({ slug: place.slug, count: savedPulse + 1 }); }}>
        {savedPulse > 0 && myTown?.slug === place.slug && <span key={savedPulse} className="save-pulse" aria-hidden="true" />}
        {myTown?.slug === place.slug ? <Check size={16} aria-hidden="true" /> : <MapPin size={16} aria-hidden="true" />}
        {myTown?.slug === place.slug ? copy.savedTown : copy.saveTown}</button>
      <FollowTown place={place} varieties={reported} />
      {(allLines.length > 0 || waiting) && <div className="market-share" style={allLines.length ? undefined : { visibility: "hidden" }}><ShareButton labels={shareLabels} ariaLabel={copy.shareAria(name)} title={copy.title(name)} message={() => shareMessage({
        title: copy.title(name), date: newest ? dateText(newest, language) : undefined,
        lines: allLines.map((line) => ({ place: `${line.source} · ${line.name}`, price: rupees(line.price), date: line.date !== newest ? dateText(line.date, language) : undefined })),
        more: copy.shareMore, note: copy.shareNote, url: `${window.location.origin}${marketPath(place.slug)}`,
      })} /></div>}
      </div>
    </section>

    {/* How busy the town's APMC is: the latest day's arrivals, before the rates a grower checks next. */}
    <TownArrivals place={place} />

    {/* Collapsed cards stretch to one height so their "All rates" footers sit level. Expanding a card breaks it out
        to full width in a 2/3-column variety grid while the remaining compact cards pair up without blank side space;
        a single-source town (or the lone remaining unexpanded card) also uses the multi-column layout across its row. */}
    {(() => {
      const cardKeys = [...sources, ...(place.apmc ? ["apmc" as const] : [])];
      const hasExpanded = cardKeys.some((key) => Boolean(cards[key]));
      const unexpandedCount = cardKeys.filter((key) => !cards[key]).length;
      const isWideCard = (key: string) => Boolean(cards[key]) || unexpandedCount === 1;
      return <div
        className={`rate-grid rate-grid-even${hasExpanded ? " rate-grid-expanded" : ""}`}
        style={hasExpanded ? ({ "--rate-others": Math.max(1, unexpandedCount) } as CSSProperties) : undefined}
      >
        {sources.map((source, index) => {
          const query = coop[index];
          const names = COOPERATIVE_NAMES[source];
          const rows = query?.data?.data ?? [];
          const basis = source === "tss" || source === "tms" ? copy.tssBasis : source === "tumcos" ? copy.tumcosBasis : copy.coopBasis;
          // Not .rate-card-coop: that hides the card header on phones, where home-page rows name their source instead.
          // Rows here do not, so the header ("MAMCOS · Sagara branch") is the source and must show on every screen.
          return <section className={`rate-card${isWideCard(source) ? " rate-card-wide" : ""}`} data-source={source} key={source} aria-labelledby={`market-${source}`}>
            <header className="rate-card-head">
              <div><h2 id={`market-${source}`} className="market-card-title">{copy.branch(language === "kn" ? names.kn : names.en, name)}</h2><span className="rate-card-basis">{basis}</span></div>
              {linkableUrl(rows[0]?.source_url) && <a className="rate-source" href={linkableUrl(rows[0].source_url)} target="_blank" rel="noreferrer">{copy.source}<ExternalLink size={14} aria-hidden="true" /></a>}
            </header>
            {query?.isPending ? <SkeletonRows label={copy.loading} rows={3} /> : query?.isError ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={() => void query.refetch()} />
              : rows.length ? <RateLines lines={coopLines(source, rows, language, copy.unstated, query?.data?.trend)} today={today} language={language} state={cards[source]} onToggle={() => toggle(source)} /> : <p className="rate-empty">{copy.noRates(WINDOW_DAYS)}</p>}
            <footer className="rate-card-foot"><Link to={`/prices?feed=${source}`}>{copy.allRates}</Link></footer>
          </section>;
        })}
        {place.apmc && <section className={`rate-card${isWideCard("apmc") ? " rate-card-wide" : ""}`} data-source="apmc" aria-labelledby="market-apmc">
          <header className="rate-card-head"><div><h2 id="market-apmc" className="market-card-title">{copy.apmc(name)}</h2><span className="rate-card-basis">{withKrama ? copy.apmcBasisKrama : copy.apmcBasis}</span></div></header>
          {apmc.isPending ? <SkeletonRows label={copy.loading} rows={2} /> : apmc.isError ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={() => void apmc.refetch()} />
            : apmcLines.length ? <RateLines lines={apmcLines} today={today} language={language} state={cards.apmc} onToggle={() => toggle("apmc")} /> : <p className="rate-empty">{copy.noRates(WINDOW_DAYS)}</p>}
          <footer className="rate-card-foot"><Link to="/prices?feed=official">{copy.allRates}</Link></footer>
        </section>}
      </div>;
    })()}

    {isFreshSearchTown(place) && !apmcRates.some((row) => isFreshRate({ name: row.variety_name })) && <FreshRates place={place} today={today} language={language} />}

    {/* The same date in past years, for the APMC varieties shown above (a grower asked for it, Dec 2026). */}
    {place.apmc && apmcLines.length > 0 && (() => {
      // One entry per variety: its latest report here (the first row of each variety, newest first) is "this year".
      const latestRows = [...new Map(apmcRates.map((row) => [row.variety_name, row])).values()];
      // Past years are matched on AGMARKNET's grade name; a KRAMA report's own ("Average") is not one of them.
      const agmarknetGrades = new Map<string, string | null | undefined>();
      for (const row of latestApmcRows(apmc.data?.data ?? [], place.apmc)) if (!agmarknetGrades.has(row.variety_name)) agmarknetGrades.set(row.variety_name, row.grade);
      return <OnThisDay place={place} today={today} language={language}
        varieties={latestRows.map((row) => ({ name: row.variety_name, grade: row.via === "krama" ? agmarknetGrades.get(row.variety_name) : row.grade }))}
        latest={Object.fromEntries(latestRows.map((row) => [row.variety_name, { date: row.reporting_date, price: row.modal_price }]))} />;
    })()}

    {/* The town APMC's prices since 2014, month by month and year by year (from the archive each build reads). */}
    {place.apmc && <TownHistory place={place} language={language} today={today} />}

    {(() => {
      const pepper = place.apmc ? pepperPlaceOf(place.apmc) : undefined;
      return pepper && <nav className="home-actions" aria-label={copy.pepper(name)}>
        <Link to={pepperTownPath(pepper.slug)}><strong>{copy.pepper(name)}</strong><span>{copy.pepperHint}</span><ArrowRight size={18} aria-hidden="true" /></Link></nav>;
    })()}

    {/* Nearby towns: the heading carries "All towns" at its right, so the chips stay one row (scrolling sideways on phones). */}
    <nav className="home-price-section market-nearby" aria-labelledby="market-nearby">
      <div className="market-nearby-head">
        <h2 id="market-nearby">{neighbours.length ? copy.nearby(district) : copy.allTowns}</h2>
        <Link to={MARKETS_PATH} className="market-nearby-all">{copy.allTowns} <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
      {neighbours.length > 0 && <ul className="market-chips">
        {neighbours.map((other) => <li key={other.slug}><Link to={marketPath(other.slug)}>{placeLabel(other, language)}</Link></li>)}
      </ul>}
    </nav>

    <AboutData title={copy.about}><p>{copy.aboutText}</p></AboutData>
    <PageAbout path={marketPath(place.slug)} />
    <PageFaq path={marketPath(place.slug)} />
  </div>;
}

/**
 * Every town, grouped by district, as a compact directory: one card per district, one row per town naming its sources,
 * the cards set in columns so the whole list fits in about one screen on a computer. The saved town leads, beside the
 * heading, and is marked in its district.
 */
/**
 * Groups split into two columns of as near equal height as possible (a group is its heading plus one row per item),
 * each keeping the catalogue's order. Used by the variety hub; the town list flows its districts with CSS columns.
 */
export function balancedColumns<T>(items: T[], size: (item: T) => number): [T[], T[]] {
  let best: [T[], T[]] = [items, []];
  let bestGap = Infinity, bestOrder = Infinity;
  for (let mask = 0; mask < 1 << items.length; mask += 1) {
    const left = items.filter((_, index) => !(mask & (1 << index)));
    const right = items.filter((_, index) => mask & (1 << index));
    if (!left.length || !right.length) continue;
    const gap = Math.abs(left.reduce((sum, item) => sum + size(item), 0) - right.reduce((sum, item) => sum + size(item), 0));
    // The first district always leads the left column; between equally even splits, the one keeping more of the
    // catalogue's order on the left wins, so the columns read top to bottom as the list does.
    const order = left.reduce((sum, item) => sum + items.indexOf(item), 0);
    if (items.indexOf(left[0]) === 0 && (gap < bestGap - 1e-9 || (Math.abs(gap - bestGap) < 1e-9 && order < bestOrder))) { best = [left, right]; bestGap = gap; bestOrder = order; }
  }
  return best;
}

export function MarketIndexPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const myTown = useMyTown();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const { towns, best } = townSearch(query);
  const typed = query.trim();
  const districts = [...new Map(towns.map((place) => [place.district.en, place.district])).values()];
  return <div className="page-stack home market-page" lang={language}>
    <section className="home-heading market-directory-head">
      <div><h1>{copy.indexTitle}</h1><p className="phone-hide">{copy.indexIntro}</p></div>
      {myTown && <Link className="market-mine" to={marketPath(myTown.slug)}>
        <MapPin size={16} aria-hidden="true" /><span>{copy.mine}</span><strong>{placeLabel(myTown, language)}</strong><ArrowRight size={16} aria-hidden="true" />
      </Link>}
    </section>
    {/* Narrows the list as the reader types, under any spelling ("tumkur"); Enter opens the best match. */}
    <form className="market-find" data-nosnippet="" role="search" onSubmit={(event) => { event.preventDefault(); if (best) navigate(marketPath(best.slug)); }}>
      <label className="market-find-field"><Search size={18} aria-hidden="true" /><span className="sr-only">{copy.findLabel}</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.findPlaceholder} autoComplete="off" enterKeyHint="go" /></label>
      <p className="market-find-status" aria-live="polite">{typed ? (towns.length ? copy.townCount(towns.length) : copy.noTown(typed)) : ""}</p>
    </form>
    {districts.length > 0 && <div className="market-districts market-districts-flow">
      {districts.map((district) => {
        const places = towns.filter((place) => place.district.en === district.en);
        const id = `district-${district.en.toLowerCase().replace(/\s+/g, "-")}`;
        return <section className="market-district" key={district.en} aria-labelledby={id}>
          <header className="market-district-head">
            <h2 id={id}>{copy.district(language === "kn" ? district.kn : district.en)}</h2>
            <span className="market-district-count">{copy.townCount(places.length)}</span>
          </header>
          <ul className="market-rows">{places.map((place) => {
            const sources = [...COOPERATIVE_ORDER.filter((source) => place.branches[source]).map((source) => COOPERATIVE_NAMES[source].en), ...(place.apmc ? ["APMC"] : [])];
            const mine = myTown?.slug === place.slug;
            return <li key={place.slug}><Link to={marketPath(place.slug)} className={mine ? "is-mine" : undefined} aria-current={mine ? "true" : undefined}>
              <span className="market-row-name"><strong>{placeLabel(place, language)}</strong>{mine && <span className="market-row-mine">{copy.mine}</span>}</span>
              <span className="market-row-sources" lang="en">{sources.map((source, idx) => <Fragment key={source}>{idx > 0 ? " " : ""}<span data-source={source.toLowerCase()}>{source}</span></Fragment>)}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link></li>;
          })}</ul>
        </section>;
      })}
    </div>}
  </div>;
}
