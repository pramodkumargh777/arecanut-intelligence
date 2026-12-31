import type { ReactNode } from "react";
import type { FavouriteMarket } from "../../../../shared/accounts";
import { calendarDateToTime, calendarTodayIST, DAY_MS } from "../../../../shared/dates";
import { useFavouriteRates } from "../../services/favouriteRates";
import { ageText, defineCopy, formatDate, useLanguage } from "../../services/language";
import { MARKET_PLACES, marketBySlug } from "../../services/markets";
import { VARIETIES } from "../../services/varieties";
import { SelectField } from "../SelectPopover";

/** Runs one change at a time and shows its failure on the page. Resolves to whether it was saved. */
export type Run = (action: () => Promise<void>) => Promise<boolean>;
export type ViewProps = { run: Run; busy: boolean; problem: string; adding: boolean; setAdding: (adding: boolean) => void };

const COPY = defineCopy({
  en: { noRate: "No report in the last 45 days", loadingRate: "Loading rate", rateFailed: "The rate could not be loaded", reached: "Reached", town: "Town", variety: "Variety", chooseTown: "Choose a town" },
  kn: { noRate: "ಕಳೆದ 45 ದಿನಗಳಲ್ಲಿ ವರದಿ ಇಲ್ಲ", loadingRate: "ದರ ಲೋಡ್ ಆಗುತ್ತಿದೆ", rateFailed: "ದರ ಲೋಡ್ ಆಗಲಿಲ್ಲ", reached: "ತಲುಪಿದೆ", town: "ಊರು", variety: "ತಳಿ", chooseTown: "ಊರು ಆರಿಸಿ" },
});

export const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;

export function useNames() {
  const { language } = useLanguage();
  const town = (slug: string) => marketBySlug(slug)?.[language] ?? slug;
  const district = (slug: string) => marketBySlug(slug)?.district[language] ?? "";
  const variety = (key: string) => VARIETIES.find((item) => item.key === key)?.[language] ?? key;
  return { town, district, variety, of: (item: FavouriteMarket) => `${town(item.market)} · ${variety(item.variety)}` };
}

/** Reports older than this say how old they are, so last month's rate is never taken for today's. */
const RECENT_DAYS = 2;

/** Each source's latest rate for a town and variety, side by side and never combined. `reaches` marks the ones that meet an alert. */
export function Rates({ item, reaches }: { item: FavouriteMarket; reaches?: (price: number) => boolean }) {
  const place = marketBySlug(item.market), variety = VARIETIES.find((entry) => entry.key === item.variety);
  return place && variety ? <RateColumns place={place} variety={variety} reaches={reaches} /> : null;
}
function RateColumns({ place, variety, reaches }: { place: NonNullable<ReturnType<typeof marketBySlug>>; variety: typeof VARIETIES[number]; reaches?: (price: number) => boolean }) {
  const { language } = useLanguage();
  const copy = COPY[language], today = calendarTodayIST();
  const { rates, waiting, failed } = useFavouriteRates(place, variety, today);
  if (!rates.length) return waiting
    ? <div className="account-rates account-rates-waiting" role="status"><span className="sr-only">{copy.loadingRate}…</span><span className="skeleton-bar" aria-hidden="true" /><span className="skeleton-bar skeleton-bar-thin" aria-hidden="true" /></div>
    : <p className="account-rates account-muted">{failed ? copy.rateFailed : copy.noRate}</p>;
  return <ul className="account-rates">{rates.map((rate) => {
    const age = Math.round((calendarDateToTime(today) - calendarDateToTime(rate.date)) / DAY_MS);
    return <li key={rate.source} data-source={rate.source.toLowerCase()}>
      <span className="account-rate-source">{rate.source}{reaches?.(rate.price) && <em>{copy.reached}</em>}</span>
      <strong>{rupees(rate.price)}</strong>
      <span className="account-rate-date"><time dateTime={rate.date}>{formatDate(rate.date, language)}</time>{age > RECENT_DAYS && <span>{ageText(age, language)}</span>}</span></li>;
  })}</ul>;
}

export function TownAndVariety({ market, variety, anyLabel, onMarket, onVariety }: { market: string; variety: string; anyLabel?: string; onMarket: (value: string) => void; onVariety: (value: string) => void }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  return <>
    <SelectField label={copy.town} value={market} placeholder={copy.chooseTown} onChange={onMarket} options={[...(anyLabel ? [{ value: "", label: anyLabel }] : []),
      ...MARKET_PLACES.map((place) => ({ value: place.slug, label: place[language], hint: place.district[language], keywords: [place.en, place.kn, place.alias ?? ""] }))]} />
    <SelectField label={copy.variety} value={variety} onChange={onVariety} options={VARIETIES.map((item) => ({ value: item.key, label: item[language], keywords: [item.en, item.kn] }))} />
  </>;
}

/** An icon-only button. `label` is read out in full; `tip` is the short name shown on hover and keyboard focus. */
export function Tool({ label, tip, off, danger, onClick, children }: { label: string; tip: string; off?: boolean; danger?: boolean; onClick: () => void; children: ReactNode }) {
  // Unavailable is said, not disabled: a disabled button would drop the keyboard's place as a market reaches the top.
  return <button type="button" className={`account-tool${danger ? " account-tool-danger" : ""}`} aria-label={label} data-tip={tip} aria-disabled={off || undefined} onClick={() => { if (!off) onClick(); }}>{children}</button>;
}

export function Switch({ on, label, text, onChange }: { on: boolean; label: string; text: string; onChange: (on: boolean) => void }) {
  return <button type="button" role="switch" className="account-switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><span aria-hidden="true" />{text}</button>;
}

/** Nothing saved yet: what belongs here, and the first step. */
export function Blank({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return <div className="account-blank"><span className="account-blank-icon" aria-hidden="true">{icon}</span><h2>{title}</h2><div>{children}</div></div>;
}
