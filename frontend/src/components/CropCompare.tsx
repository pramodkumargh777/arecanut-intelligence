/**
 * "Compare" for a crop with its own pages: up to four chosen places side by side with one chart, then every place
 * ranked against one of them, with the difference written for the reader's own lot. Black pepper compares towns and
 * cardamom auctioneers; the caller says what a place is and where its monthly prices are.
 */
import { Tinted } from "./Tinted";
import { useQueries } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { defineCopy, type Language } from "../services/language";
import type { DatedValue } from "../services/rateTrend";
import { HistoryPanel, SECOND_LINE, type HistoryLine, type Months } from "./CropParts";
import { UnitField } from "./PepperTools";
import { RateInsight } from "./RateInsight";
import { SelectField } from "./SelectPopover";
import "../crop-pages.css";

const COPY = defineCopy({
  en: {
    remove: (name: string) => `Remove ${name}`, year: "Over a year", none: "No recent report", chart: "Price history", chartNone: "No monthly history for this choice.",
    rank: "What the difference is worth", quantity: "Your quantity", kg: "kg", against: "Compared with", same: "Same", base: "Compared with this",
    more: (money: string) => `${money} more`, less: (money: string) => `${money} less`, mine: "Your town", showAll: (count: number) => `Show all ${count}`, showFewer: "Show fewer",
  },
  kn: {
    remove: (name: string) => `${name} ತೆಗೆಯಿರಿ`, year: "ಒಂದು ವರ್ಷದಲ್ಲಿ", none: "ಇತ್ತೀಚಿನ ವರದಿ ಇಲ್ಲ", chart: "ದರದ ಇತಿಹಾಸ", chartNone: "ಈ ಆಯ್ಕೆಗೆ ತಿಂಗಳುವಾರು ಇತಿಹಾಸ ಇಲ್ಲ.",
    rank: "ವ್ಯತ್ಯಾಸದ ಮೌಲ್ಯ ಎಷ್ಟು", quantity: "ನಿಮ್ಮ ಪ್ರಮಾಣ", kg: "ಕೆ.ಜಿ.", against: "ಹೋಲಿಕೆಗೆ", same: "ಅಷ್ಟೇ", base: "ಇದಕ್ಕೆ ಹೋಲಿಸಲಾಗಿದೆ",
    more: (money: string) => `${money} ಹೆಚ್ಚು`, less: (money: string) => `${money} ಕಡಿಮೆ`, mine: "ನಿಮ್ಮ ಊರು", showAll: (count: number) => `ಎಲ್ಲ ${count} ತೋರಿಸಿ`, showFewer: "ಕಡಿಮೆ ತೋರಿಸಿ",
  },
});

/** Prices are ₹ a kg. `price` is null for a place with a history but no recent report. */
export type ComparePlace = {
  key: string; name: string; detail?: string; note?: string; to?: string; mine?: boolean; price: number | null; minimum: number | null; maximum: number | null; trend?: DatedValue[] | null;
  /** Left out of the ranking: a report that is not the price of an ordinary lot there. */
  apart?: boolean;
};

const MAX_CHOSEN = 4;
/** Told apart by colour and by the dash, so the chart reads without colour vision too. */
const LINES: Pick<HistoryLine, "color" | "dashed">[] = [{}, { color: SECOND_LINE }, { color: "#3f7fbf", dashed: true }, { color: "#a2567f", dashed: true }];
const FOLDED = 8;
const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;

export function CropCompare({ places, reference, first, loadMonths, queryKey, words, language }: {
  places: ComparePlace[]; reference: { name: string; price: number } | null; first: string[]; loadMonths: (key: string) => Promise<Months | null>; queryKey: string; language: Language;
  words: { add: string; chosen: string; chartHint: string; chartLabel: (names: string) => string; rankHint: string };
}) {
  const copy = COPY[language];
  const [picked, setPicked] = useState<string[] | null>(null);
  const [kilos, setKilos] = useState("100");
  const [against, setAgainst] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const known = (keys: string[]) => keys.filter((key) => places.some((place) => place.key === key));
  const chosen = known(picked ?? first).slice(0, MAX_CHOSEN).map((key) => places.find((place) => place.key === key)!);
  const keys = chosen.map((place) => place.key);
  const histories = useQueries({ queries: chosen.map((place) => ({ queryKey: [queryKey, place.key], queryFn: () => loadMonths(place.key), staleTime: Infinity, retry: 1 })) });
  const monthsOf = (index: number) => histories[index]?.data ?? [];
  const change = (index: number) => {
    const months = monthsOf(index), last = months.at(-1);
    const then = last && months.find(([month]) => month === `${Number(last[0].slice(0, 4)) - 1}${last[0].slice(4)}`);
    return last && then ? Math.round((last[1] / then[1] - 1) * 100) : null;
  };
  const lines = chosen.map((place, index) => ({ name: place.name, months: monthsOf(index), ...LINES[index] })).filter((line) => line.months.length > 1);

  const ranked = places.filter((place) => place.price !== null && !place.apart).sort((a, b) => b.price! - a.price!);
  const options = [...(reference ? [{ value: "", label: reference.name }] : []), ...ranked.map((place) => ({ value: place.key, label: place.name }))];
  // The reader's own town is the natural thing to compare with; without one, the crop's own reference price is.
  const mine = ranked.find((place) => place.mine)?.key ?? "";
  const baseKey = options.some((option) => option.value === (against ?? mine)) ? against ?? mine : options[0]?.value ?? "";
  const base = baseKey ? ranked.find((place) => place.key === baseKey)!.price! : reference?.price ?? null;
  const high = Math.max(...ranked.map((place) => place.price!)), low = Math.min(...ranked.map((place) => place.price!));
  const lot = Number(kilos) > 0 ? Number(kilos) : 0;
  const shown = open ? ranked : ranked.slice(0, FOLDED);

  return <>
    <section className="rate-card crop-side" aria-label={words.chosen}>
      <ul data-count={chosen.length}>{chosen.map((place, index) => { const year = change(index); return <li key={place.key}>
        <header><i className="crop-key" data-line={index} aria-hidden="true" /><strong>{place.to ? <Link to={place.to}>{place.name}</Link> : place.name}</strong>
          {chosen.length > 1 && <button type="button" className="icon-button" aria-label={copy.remove(place.name)} onClick={() => setPicked(keys.filter((key) => key !== place.key))}><X size={16} aria-hidden="true" /></button>}</header>
        {place.price === null ? <p className="crop-side-none">{copy.none}</p> : <>
          <p className="crop-side-price"><strong>{rupees(place.price)}</strong><span>{language === "kn" ? "/ಕೆ.ಜಿ." : "/kg"}</span></p>
          {place.detail && <p className="crop-side-detail"><Tinted text={place.detail} /></p>}
          {place.note && <p className="crop-side-note">{place.note}</p>}
          <RateInsight trend={place.trend ?? null} minimum={place.minimum} price={place.price} maximum={place.maximum} /></>}
        {year !== null && <p className="crop-side-year"><span>{copy.year}</span><b className={year > 0 ? "hold-up" : year < 0 ? "hold-down" : undefined}>{year === 0 ? "0%" : `${year > 0 ? "↑" : "↓"} ${Math.abs(year)}%`}</b></p>}
      </li>; })}
        {chosen.length < MAX_CHOSEN && places.length > chosen.length && <li className="crop-side-add"><Plus size={18} aria-hidden="true" />
          <SelectField label={words.add} value="" placeholder={words.add} onChange={(key) => setPicked([...keys, key])}
            options={places.filter((place) => !keys.includes(place.key)).map((place) => ({ value: place.key, label: place.name }))} /></li>}
      </ul>
      {lines.length ? <HistoryPanel id="crop-compare-history" title={copy.chart} hint={words.chartHint} description={words.chartLabel(lines.map((line) => line.name).join(", "))} series={lines} value={(price) => price} language={language} unnamed />
        : !histories.some((query) => query.isPending) && <p className="crop-side-none">{copy.chartNone}</p>}
    </section>

    {ranked.length > 1 && base !== null && <section className="rate-card crop-rank" aria-labelledby="crop-rank">
      <header><div><h2 id="crop-rank">{copy.rank}</h2><p className="rate-caption">{words.rankHint}</p></div></header>
      <div className="pepper-fields crop-rank-fields">
        <UnitField label={copy.quantity} unit={copy.kg} value={kilos} onChange={setKilos} max={100000} />
        <SelectField label={copy.against} value={baseKey} onChange={setAgainst} options={options} />
      </div>
      <ol>{shown.map((place) => {
        const gap = Math.round(place.price!) - Math.round(base), isBase = place.key === baseKey;
        return <li key={place.key} className={isBase ? "is-base" : undefined}>
          <span className="crop-rank-name"><strong>{place.to ? <Link to={place.to}>{place.name}</Link> : place.name}</strong>{place.mine && <em>{copy.mine}</em>}{place.detail && <small><Tinted text={place.detail} /></small>}</span>
          <span className="crop-rank-bar" aria-hidden="true"><i style={{ width: `${high === low ? 100 : 24 + ((place.price! - low) / (high - low)) * 76}%` }} /></span>
          <strong className="crop-rank-price">{rupees(place.price!)}</strong>
          <span className={`crop-rank-gap${gap > 0 ? " hold-up" : gap < 0 ? " hold-down" : ""}`}>{isBase ? copy.base : gap === 0 ? copy.same : (gap > 0 ? copy.more : copy.less)(rupees(Math.abs(gap) * lot))}</span></li>;
      })}</ol>
      {ranked.length > FOLDED && <button type="button" className="rate-more-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? copy.showFewer : copy.showAll(ranked.length)}</button>}
    </section>}
  </>;
}
