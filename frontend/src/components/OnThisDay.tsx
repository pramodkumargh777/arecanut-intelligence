import { useQueries, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MONTH_NAMES_KN } from "../../../shared/dates";
import { DEFAULT_COMMODITY } from "../../../shared/commodities";
import { api } from "../services/api";
import { agmarknetVarietyName } from "../services/agmarknetVarieties";
import { defineCopy, type Language } from "../services/language";
import type { MarketPlace } from "../services/markets";
import { barLengths, differenceFrom, pastYears, yearFigure, type DayQuote, type YearFigure } from "../services/onThisDay";
import { ErrorState, SkeletonRows } from "./State";

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const COPY = defineCopy({
  en: {
    title: "On this day in past years",
    basis: (market: string, variety: string) => `${market} APMC · ${variety} · modal price, AGMARKNET`,
    variety: "Variety",
    now: "This year", nowAria: (day: string, price: string) => `This year, ${day}: ${price}`,
    marker: "This year's rate",
    weekTag: (reports: number) => `Week average · ${reports} reports`, weekMeta: (reports: number, range: string) => `${range} · ${reports} reports`,
    near: (day: string) => `Reported ${day}`,
    none: "No report that week",
    above: (amount: string) => `${amount} above this year`, below: (amount: string) => `${amount} below this year`, same: "Same as this year",
    rowAria: (year: number, price: string, when: string, difference: string) => `${year}: ${price}, ${when}${difference ? `, ${difference}` : ""}`,
    empty: "No past-year rates for this variety at this APMC.",
    note: "Modal price per quintal. Where a year has no report on the day, the average of that week (3 days either side) is shown. A past rate is not a sign of the next one.",
    grades: (grades: string) => `AGMARKNET's grade name in earlier years: ${grades}.`,
    loading: "Loading past years", failed: "Past years could not be loaded.", retry: "Try again",
  },
  kn: {
    title: "ಇದೇ ದಿನ, ಹಿಂದಿನ ವರ್ಷಗಳು",
    basis: (market: string, variety: string) => `${market} ಎಪಿಎಂಸಿ · ${variety} · ಮಾದರಿ ದರ, AGMARKNET`,
    variety: "ತಳಿ",
    now: "ಈ ವರ್ಷ", nowAria: (day: string, price: string) => `ಈ ವರ್ಷ, ${day}: ${price}`,
    marker: "ಈ ವರ್ಷದ ದರ",
    weekTag: (reports: number) => `ವಾರದ ಸರಾಸರಿ · ${reports} ವರದಿ`, weekMeta: (reports: number, range: string) => `${range} · ${reports} ವರದಿ`,
    near: (day: string) => `${day} ವರದಿ`,
    none: "ಆ ವಾರ ವರದಿ ಇಲ್ಲ",
    above: (amount: string) => `ಈ ವರ್ಷಕ್ಕಿಂತ ${amount} ಹೆಚ್ಚು`, below: (amount: string) => `ಈ ವರ್ಷಕ್ಕಿಂತ ${amount} ಕಡಿಮೆ`, same: "ಈ ವರ್ಷದಷ್ಟೇ",
    rowAria: (year: number, price: string, when: string, difference: string) => `${year}: ${price}, ${when}${difference ? `, ${difference}` : ""}`,
    empty: "ಈ ಎಪಿಎಂಸಿಯಲ್ಲಿ ಈ ತಳಿಯ ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಸಿಗಲಿಲ್ಲ.",
    note: "ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ ಮಾದರಿ ದರ. ಆ ದಿನ ವರದಿ ಇಲ್ಲದ ವರ್ಷಕ್ಕೆ ಆ ವಾರದ (ಹಿಂದೆ-ಮುಂದೆ 3 ದಿನ) ಸರಾಸರಿ. ಹಿಂದಿನ ದರ ಮುಂದಿನ ದರದ ಸೂಚನೆ ಅಲ್ಲ.",
    grades: (grades: string) => `ಹಿಂದಿನ ವರ್ಷಗಳಲ್ಲಿ AGMARKNET ದರ್ಜೆ ಹೆಸರು: ${grades}.`,
    loading: "ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಲೋಡ್ ಆಗುತ್ತಿದೆ", failed: "ಹಿಂದಿನ ವರ್ಷಗಳ ದರ ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
  },
});

/** "4 ಡಿಸೆಂಬರ್" / "4 Dec": the year is in the row's own column. */
const dayMonth = (date: string, language: Language) => {
  const [, month, day] = date.split("-").map(Number);
  return `${day} ${(language === "kn" ? MONTH_NAMES_KN : MONTHS_EN)[month - 1]}`;
};
/** "1–7 ಡಿಸೆಂಬರ್", or "29 ನವೆಂಬರ್–5 ಡಿಸೆಂಬರ್" across a month end. */
const weekRange = (from: string, to: string, language: Language) => from.slice(5, 7) === to.slice(5, 7)
  ? `${Number(from.slice(8, 10))}–${dayMonth(to, language)}` : `${dayMonth(from, language)}–${dayMonth(to, language)}`;
const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;

function when(figure: YearFigure, language: Language) {
  const copy = COPY[language];
  if (figure.kind === "day") return dayMonth(figure.target, language);
  if (figure.kind === "near") return copy.near(dayMonth(figure.date!, language));
  if (figure.kind === "week") return copy.weekMeta(figure.reports, weekRange(figure.from, figure.to, language));
  return copy.none;
}

function differenceText(difference: number | null, language: Language) {
  const copy = COPY[language];
  if (difference === null) return "";
  if (Math.round(difference) === 0) return copy.same;
  return difference > 0 ? copy.above(rupees(difference)) : copy.below(rupees(-difference));
}

/**
 * The town's APMC price on today's date in each of the last five years, against this year's latest report: this year
 * as the headline, then one row per past year with a bar from ₹0 and a thin marker where this year's price falls.
 * `varieties` are the APMC varieties the town page shows (catalogue order) with the grade shown for each; `latest` is
 * each one's latest report at this APMC. APMC only: cooperative history is not stored back that far, and sources are
 * never combined.
 */
export function OnThisDay({ place, varieties, latest, today, language }: {
  place: MarketPlace; varieties: { name: string; grade?: string | null }[];
  latest: Record<string, { date: string; price: number | null } | undefined>; today: string; language: Language;
}) {
  const copy = COPY[language];
  const [selected, setSelected] = useState<string | null>(null);
  const variety = varieties.find((item) => item.name === selected) ?? varieties[0];
  // Look-ups go by market id, which the database answers from its (market, date) index (see vite.config.ts marketId).
  const markets = useQuery({ queryKey: ["markets", DEFAULT_COMMODITY], queryFn: () => api.markets(DEFAULT_COMMODITY), staleTime: 3_600_000 });
  const marketId = Array.isArray(markets.data) ? markets.data.find((market) => market.name === place.apmc)?.id : undefined;
  const years = pastYears(today);
  const results = useQueries({ queries: years.map((year) => ({
    queryKey: ["on-this-day", marketId, variety?.name, year.from, year.to],
    queryFn: () => api.prices({ commodity: DEFAULT_COMMODITY, market_id: marketId, variety: variety!.name, from: year.from, to: year.to, limit: "50", include_count: "false" }),
    enabled: Boolean(marketId && variety),
    // Past years' reports do not change.
    staleTime: 12 * 3_600_000,
  })) });
  if (!place.apmc || !variety || (!marketId && !markets.isPending)) return null;

  const pending = markets.isPending || results.some((result) => result?.isPending);
  const failed = markets.isError || results.some((result) => result?.isError);
  const figures = years.map((year, index) => {
    const rows = results[index]?.data?.data;
    return yearFigure(year, Array.isArray(rows) ? rows as DayQuote[] : [], variety.name, variety.grade);
  });
  const now = latest[variety.name];
  const nowPrice = now?.price != null && now.price > 0 ? now.price : null;
  const { bars, marker } = barLengths(figures.map((figure) => figure.price), nowPrice);
  const oldGrades = [...new Set(figures.map((figure) => figure.grade).filter((grade): grade is string => !!grade && grade !== variety.grade))];
  const name = (label: string) => agmarknetVarietyName(label, language);
  const percent = (share: number) => `${Math.round(share * 1000) / 10}%`;

  return <section className="rate-card otd" aria-labelledby="otd-title">
    <header className="otd-head">
      <div><h2 id="otd-title">{copy.title}</h2><span className="otd-basis">{copy.basis(language === "kn" ? place.kn : place.en, name(variety.name))}</span></div>
      <span className="otd-date">{dayMonth(today, language)}</span>
    </header>
    {varieties.length > 1 && <div className="otd-chips" role="group" aria-label={copy.variety}>
      {varieties.map((item) => <button type="button" key={item.name} aria-pressed={item.name === variety.name} onClick={() => setSelected(item.name)}>{name(item.name)}</button>)}
    </div>}
    {nowPrice !== null && now && <div className="otd-now" aria-label={copy.nowAria(dayMonth(now.date, language), rupees(nowPrice))}>
      <span className="otd-now-label">{copy.now} · {dayMonth(now.date, language)} {now.date.slice(0, 4)}</span>
      <strong className="otd-now-price">{rupees(nowPrice)}</strong>
      <span className="otd-legend" aria-hidden="true"><span className="otd-legend-mark" />{copy.marker}</span>
    </div>}
    {pending ? <SkeletonRows label={copy.loading} rows={5} />
      : failed ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={() => { void markets.refetch(); results.forEach((result) => void result?.refetch()); }} />
      : figures.every((figure) => figure.kind === "none") ? <p className="rate-empty">{copy.empty}</p>
      : <ol className="otd-list">{figures.map((figure, index) => {
        const difference = differenceText(differenceFrom(figure.price, nowPrice), language);
        return <li className={`otd-row${figure.price === null ? " is-empty" : ""}`} key={figure.year}
          aria-label={copy.rowAria(figure.year, figure.price !== null ? rupees(figure.price) : "—", when(figure, language), difference)}>
          <div className="otd-top" aria-hidden="true"><span className="otd-year">{figure.year}</span>
            <span className="otd-price">{figure.price !== null ? rupees(figure.price) : "—"}</span></div>
          <div className="otd-track" aria-hidden="true">
            {figure.price !== null && <span className="otd-bar" style={{ width: percent(bars[index]), animationDelay: `${index * 60}ms` }} />}
            {marker !== null && <span className="otd-marker" style={{ left: percent(marker) }} />}
          </div>
          <div className="otd-bottom" aria-hidden="true">
            {/* The week's dates are in the row's spoken label and the footnote; the tag keeps every row to one line. */}
            <span className="otd-when">{figure.kind === "week" ? <span className="otd-tag">{copy.weekTag(figure.reports)}</span> : when(figure, language)}</span>
            {difference && <span className="otd-diff">{difference}</span>}
          </div>
        </li>;
      })}</ol>}
    <p className="otd-note">{copy.note}{oldGrades.length > 0 && <> {copy.grades(oldGrades.join(", "))}</>}</p>
  </section>;
}
