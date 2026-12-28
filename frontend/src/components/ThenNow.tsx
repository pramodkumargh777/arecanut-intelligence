import { ArrowDown, ArrowUp, ChevronDown, Minus } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { calendarTodayIST, MONTH_NAMES_EN, MONTH_NAMES_KN } from "../../../shared/dates";
import { defineCopy, useLanguage } from "../services/language";
import type { ThenNowData } from "../services/rateTrend";
import "../rate-insight.css";

const COPY = defineCopy({
  en: {
    title: "This year and last year", hint: (crop: string, month: string, then: string, now: string, unit: string) => `${crop}: each APMC's middle price in ${month} ${then} and ${month} ${now}, ${unit}`,
    then: "Last year", now: "This year", all: (count: number) => `Show all ${count} towns`, fewer: "Show fewer", mine: "Your town", same: "No change", up: "up", down: "down",
  },
  kn: {
    title: "ಈ ವರ್ಷ ಮತ್ತು ಕಳೆದ ವರ್ಷ", hint: (crop: string, month: string, then: string, now: string, unit: string) => `${crop}: ಪ್ರತಿ ಎಪಿಎಂಸಿಯ ಮಧ್ಯಮ ದರ, ${month} ${then} ಮತ್ತು ${month} ${now}, ${unit}`,
    then: "ಕಳೆದ ವರ್ಷ", now: "ಈ ವರ್ಷ", all: (count: number) => `ಎಲ್ಲ ${count} ಊರುಗಳನ್ನು ತೋರಿಸಿ`, fewer: "ಕಡಿಮೆ ತೋರಿಸಿ", mine: "ನಿಮ್ಮ ಊರು", same: "ಬದಲಾವಣೆ ಇಲ್ಲ", up: "ಏರಿಕೆ", down: "ಇಳಿಕೆ",
  },
});

/** Rows before "Show all". The reader's own town always leads, so it is never behind it. */
const FIRST_ROWS = 6;

/**
 * Each town's price a year ago joined to this year's, all on one scale, with the difference written in rupees. A hollow
 * dot is last year and a solid one this year; the figures are written too, so nothing depends on reading the dots.
 */
export function ThenNow({ data, crop = "", unitLabel = "", title, hint, labels, format, nameOf, linkOf, mine, note }: {
  data: ThenNowData; crop?: string; unitLabel?: string; format: (price: number) => string; nameOf: (slug: string) => string; linkOf?: (slug: string) => string; mine?: string; note: string;
  /** For rows that are not APMCs in one month: cardamom's are months, which open nothing. */
  title?: string; hint?: string; labels?: { then: string; now: string };
}) {
  const { language } = useLanguage();
  const words = COPY[language];
  const [open, setOpen] = useState(false);
  const rows = [...data.towns.filter(([slug]) => slug === mine), ...data.towns.filter(([slug]) => slug !== mine)];
  const prices = data.towns.flatMap(([, then, now]) => [then, now]), low = Math.min(...prices), high = Math.max(...prices);
  const at = (price: number) => high === low ? 0.5 : (price - low) / (high - low);
  const month = (language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN)[Number(data.month.slice(5, 7)) - 1], year = Number(data.month.slice(0, 4));
  // In the first weeks of January the newest month is still December: its years are written, since neither is "this year".
  const past = !calendarTodayIST().startsWith(`${year}`);
  const t = { ...words, ...(past ? { title: `${year - 1} → ${year}`, then: String(year - 1), now: String(year) } : {}), ...labels };
  return <section className="rate-card then-now" aria-labelledby="then-now">
    <header><div><h2 id="then-now">{title ?? t.title}</h2><p>{hint ?? t.hint(crop, month, String(year - 1), String(year), unitLabel)}</p></div>
      <ul aria-hidden="true"><li><i />{t.then}</li><li><i className="is-now" />{t.now}</li></ul></header>
    <ol>{(open ? rows : rows.slice(0, FIRST_ROWS)).map(([slug, then, now], index) => {
      const change = now - then, percent = Math.abs(Math.round((change / then) * 100)), tone = change > 0 ? "hold-up" : change < 0 ? "hold-down" : "";
      return <li key={slug} className={tone} style={{ "--from": at(then), "--to": at(now), "--order": index % FIRST_ROWS } as CSSProperties}>
        <div className="then-now-town">{linkOf ? <Link to={linkOf(slug)}>{nameOf(slug)}</Link> : <strong>{nameOf(slug)}</strong>}{slug === mine && <em>{t.mine}</em>}
          <span><span className="sr-only">{t.then} </span>{format(then)} <span aria-hidden="true">→</span> <span className="sr-only">{t.now} </span><b>{format(now)}</b></span></div>
        <div className="then-now-track" aria-hidden="true"><i /><i /><i /></div>
        <p>{change === 0 ? <><Minus size={14} aria-hidden="true" />{t.same}</> : <>{change > 0 ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />}
          <span><strong>{format(Math.abs(change))}</strong> <span className="sr-only">{change > 0 ? t.up : t.down}</span><small>{percent}%</small></span></>}</p>
      </li>;
    })}</ol>
    {rows.length > FIRST_ROWS && <button type="button" className="rate-more-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t.fewer : t.all(rows.length)}<ChevronDown size={16} aria-hidden="true" /></button>}
    <p className="then-now-note">{note}</p>
  </section>;
}
