import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MONTH_NAMES_EN_SHORT, MONTH_NAMES_KN } from "../../../shared/dates";
import { agmarknetVarietyName } from "../services/agmarknetVarieties";
import { defineCopy, type Language } from "../services/language";
import type { MarketPlace } from "../services/markets";
import { monthRange, townHistoryFile, type TownHistory as History } from "../services/townHistory";
import { LazyLineChart } from "./LazyCharts";
import { VarietyTabs } from "./OnThisDay";
import { usePhone } from "./usePhone";

const COPY = defineCopy({
  kn: {
    title: (place: string) => `${place} ಎಪಿಎಂಸಿ: ವರ್ಷವಾರು ಧಾರಣೆ`,
    basis: (from: string, to: string) => `ಪ್ರತಿ ತಿಂಗಳ ಮಾದರಿ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ (AGMARKNET), ${from} – ${to}. ವರದಿ ಇಲ್ಲದ ತಿಂಗಳು ಖಾಲಿ.`,
    varieties: "ತಳಿ",
    chart: (place: string, variety: string) => `${place} ಎಪಿಎಂಸಿ, ${variety}: ಪ್ರತಿ ತಿಂಗಳ ಮಧ್ಯಮ ಮಾದರಿ ದರ`,
    years: "ಪ್ರತಿ ವರ್ಷದ ಮಧ್ಯಮ ದರ",
    soFar: "ಈವರೆಗೆ",
  },
  en: {
    title: (place: string) => `${place} APMC over the years`,
    basis: (from: string, to: string) => `Median of each month's modal prices, per quintal (AGMARKNET), ${from} – ${to}. Months with no report are left blank.`,
    varieties: "Variety",
    chart: (place: string, variety: string) => `${place} APMC, ${variety}: median modal price each month`,
    years: "Median price each year",
    soFar: "so far",
  },
});

const monthLabel = (month: string, language: Language) => `${(language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN_SHORT)[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;

/**
 * A town APMC's prices since 2014: each month's median modal price for the variety chosen, and each year's median below
 * it. Read from the file each build writes for the town (only a deployed build has it; elsewhere nothing is shown).
 */
export function TownHistory({ place, language, today }: { place: MarketPlace; language: Language; today: string }) {
  const copy = COPY[language];
  const phone = usePhone();
  const [picked, setPicked] = useState<string>();
  const query = useQuery({
    queryKey: ["town-history", place.slug],
    enabled: import.meta.env.PROD && Boolean(place.apmc),
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<History | null> => {
      const response = await fetch(townHistoryFile(place.slug));
      if (!response.ok || !response.headers.get("content-type")?.includes("json")) return null;
      return response.json() as Promise<History>;
    },
  });
  const history = query.data;
  if (!history?.varieties.length) return null;
  const variety = history.varieties.find((item) => item.name === picked) ?? history.varieties[0];
  const name = language === "kn" ? place.kn : place.en;
  const label = (value: string) => agmarknetVarietyName(value, language);
  // Every month in the span, so a month without a report breaks the line instead of being skipped over.
  const months = monthRange(history.from, history.to);
  const prices = new Map(variety.months);
  const thisYear = Number(today.slice(0, 4));
  return <section className="rate-card otd town-history" aria-labelledby="town-history-title">
    <header className="otd-head">
      <div><h2 id="town-history-title">{copy.title(name)}</h2>
        <span className="otd-basis">{copy.basis(monthLabel(history.from, language), monthLabel(history.to, language))}</span></div>
    </header>
    {history.varieties.length > 1 && <VarietyTabs label={copy.varieties} selected={variety.name} onSelect={setPicked}
      items={history.varieties.map((item) => ({ name: item.name, label: label(item.name) }))} />}
    <div className="town-history-chart">
      <LazyLineChart categories={months.map((month) => monthLabel(month, language))} series={[{ name: label(variety.name), values: months.map((month) => prices.get(month) ?? null) }]}
        description={copy.chart(name, label(variety.name))} height={phone ? 220 : 280} endLabel />
    </div>
    <h3 className="town-history-years-title">{copy.years}</h3>
    <ol className="town-history-years">{[...variety.years].reverse().map(([year, price]) => <li key={year}>
      <span>{year}{year === thisYear ? ` · ${copy.soFar}` : ""}</span><strong>{rupees(price)}</strong></li>)}</ol>
  </section>;
}
