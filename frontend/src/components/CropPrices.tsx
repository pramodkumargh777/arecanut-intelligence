/**
 * "Explore prices" for a crop with its own pages: every record of a year, filtered by month and place, with a chart, a
 * sortable table (cards on a phone) and a CSV. A year is one small file written by the build, read only when chosen, so
 * eleven or twenty-four years are a tap away without loading them. The choices live in the address, so they can be shared.
 */
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Download, RotateCcw } from "lucide-react";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MONTH_NAMES_EN, MONTH_NAMES_KN } from "../../../shared/dates";
import { downloadCsv } from "../services/csvDownload";
import { defineCopy, type Language } from "../services/language";
import { dateText, shortDate } from "./CropParts";
import { LazyLineChart } from "./LazyCharts";
import { SelectField } from "./SelectPopover";
import { EmptyState, ErrorState, SkeletonRows } from "./State";
import { usePhone } from "./usePhone";
import "../crop-pages.css";

const COPY = defineCopy({
  en: {
    filters: "Filters", year: "Year", month: "Month", allMonths: "Whole year", sort: "Sort by", reset: "Reset", csv: "Download CSV", records: "Records", middle: "Middle price", lowest: "Lowest", highest: "Highest",
    date: "Date", min: "Lowest", max: "Highest", loading: "Loading prices", failed: "Prices could not be loaded.", retry: "Try again", noneTitle: "No records for this choice", none: "Choose another month or show every place.",
    showing: (from: number, to: number, of: number) => `${from}–${to} of ${of}`, previous: "Previous", next: "Next", chartNote: "One point a day: the middle of that day's prices.", weekNote: "One point a week: the middle of that week's prices.", leftOut: (count: number) => `${count.toLocaleString("en-IN")} far-off reports are in the table but not in these figures.`, swipe: "Scroll sideways for every column",
    sorts: { "date-desc": "Newest first", "date-asc": "Oldest first", "price-desc": "Highest price", "price-asc": "Lowest price" } as Record<Sort, string>,
  },
  kn: {
    filters: "ಆಯ್ಕೆಗಳು", year: "ವರ್ಷ", month: "ತಿಂಗಳು", allMonths: "ಇಡೀ ವರ್ಷ", sort: "ಕ್ರಮ", reset: "ಮೊದಲಿನಂತೆ", csv: "CSV ಡೌನ್‌ಲೋಡ್", records: "ದಾಖಲೆಗಳು", middle: "ಮಧ್ಯಮ ದರ", lowest: "ಕನಿಷ್ಠ", highest: "ಗರಿಷ್ಠ",
    date: "ದಿನಾಂಕ", min: "ಕನಿಷ್ಠ", max: "ಗರಿಷ್ಠ", loading: "ದರಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ", failed: "ದರಗಳು ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ", noneTitle: "ಈ ಆಯ್ಕೆಗೆ ದಾಖಲೆ ಇಲ್ಲ", none: "ಬೇರೆ ತಿಂಗಳು ಆರಿಸಿ ಅಥವಾ ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ.",
    showing: (from: number, to: number, of: number) => `${of} ರಲ್ಲಿ ${from}–${to}`, previous: "ಹಿಂದಿನದು", next: "ಮುಂದಿನದು", chartNote: "ದಿನಕ್ಕೆ ಒಂದು ಬಿಂದು: ಆ ದಿನದ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ.", weekNote: "ವಾರಕ್ಕೆ ಒಂದು ಬಿಂದು: ಆ ವಾರದ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ.", leftOut: (count: number) => `ತುಂಬಾ ಬೇರೆಯಾದ ${count.toLocaleString("en-IN")} ವರದಿಗಳು ಪಟ್ಟಿಯಲ್ಲಿವೆ, ಈ ಅಂಕಿಗಳಲ್ಲಿ ಇಲ್ಲ.`, swipe: "ಎಲ್ಲ ಕಾಲಮ್ ನೋಡಲು ಅಡ್ಡಲಾಗಿ ಸರಿಸಿ",
    sorts: { "date-desc": "ಹೊಸದು ಮೊದಲು", "date-asc": "ಹಳೆಯದು ಮೊದಲು", "price-desc": "ಹೆಚ್ಚಿನ ದರ", "price-asc": "ಕಡಿಮೆ ದರ" } as Record<Sort, string>,
  },
});

const SORTS = ["date-desc", "date-asc", "price-desc", "price-asc"] as const;
type Sort = (typeof SORTS)[number];

/** Prices are ₹ a kg. */
export type PriceRecord = { key: string; date: string; place: string; name: string; to?: string; detail?: string; detailValue?: number; minimum: number | null; price: number; maximum: number; quantity?: number; far?: boolean };

const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
/** The Monday of a date's week. */
const weekStart = (date: string) => { const day = new Date(`${date}T00:00:00Z`); day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7); return day.toISOString().slice(0, 10); };
const middleOf = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b), at = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[at] : (sorted[at - 1] + sorted[at]) / 2; };

/** `weekly` draws a whole year by the week, for a crop whose places report on different days: a daily line would jump with whoever reported. */
export function CropPrices({ years, loadYear, queryKey, words, csvName, language, farNote, weekly = false }: {
  years: [first: number, last: number]; loadYear: (year: number) => Promise<PriceRecord[] | null>; queryKey: string; csvName: string; language: Language; farNote?: string; weekly?: boolean;
  words: { place: string; allPlaces: string; price: string; detail: string; quantity?: string; chart: string };
}) {
  const copy = COPY[language], phone = usePhone(), pageSize = phone ? 25 : 50;
  const [params, setParams] = useSearchParams();
  const asked = Number(params.get("year")), year = asked >= years[0] && asked <= years[1] ? asked : years[1];
  const month = /^(0[1-9]|1[0-2])$/.test(params.get("month") ?? "") ? params.get("month")! : "";
  const sort = SORTS.find((item) => item === params.get("sort")) ?? "date-desc";
  const file = useQuery({ queryKey: [queryKey, year], queryFn: () => loadYear(year), staleTime: 30 * 60_000, retry: 1 });
  const all = file.data ?? [];
  const names = useMemo(() => [...new Map(all.map((row) => [row.place, row.name]))].sort((a, b) => a[1].localeCompare(b[1], language)), [all, language]);
  const place = names.some(([key]) => key === params.get("place")) ? params.get("place")! : "";
  const rows = useMemo(() => all.filter((row) => (!month || row.date.slice(5, 7) === month) && (!place || row.place === place))
    .sort((a, b) => sort === "date-desc" ? b.date.localeCompare(a.date) || b.price - a.price : sort === "date-asc" ? a.date.localeCompare(b.date) || b.price - a.price : sort === "price-desc" ? b.price - a.price || b.date.localeCompare(a.date) : a.price - b.price || b.date.localeCompare(a.date)), [all, month, place, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize)), page = Math.min(Math.max(1, Number(params.get("page")) || 1), pages);
  const set = (changes: Record<string, string>) => setParams((old) => {
    const next = new URLSearchParams(old);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });
  // A town that only ever reports far-off prices still shows them; anywhere else they would bend the year's figures.
  const sound = useMemo(() => rows.some((row) => !row.far) ? rows.filter((row) => !row.far) : rows, [rows]);
  const byWeek = weekly && !month;
  const daily = useMemo(() => {
    const days = new Map<string, number[]>();
    for (const row of sound) { const day = byWeek ? weekStart(row.date) : row.date; days.set(day, [...(days.get(day) ?? []), row.price]); }
    return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, prices]) => [date, middleOf(prices)] as const);
  }, [sound, byWeek]);
  // The year's lowest and highest are of the same price its middle is. One odd lot (a ₹7,070 lot in a sale averaging
  // ₹3,230) stays in its own row instead of standing for the year.
  const prices = sound.map((row) => row.price);
  const months = language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN;
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);
  const exportCsv = () => downloadCsv([[copy.date, words.place, words.detail, copy.min, words.price, copy.max, ...(words.quantity ? [words.quantity] : [])],
    ...rows.map((row) => [row.date, row.name, row.detailValue ?? row.detail ?? "", row.minimum ?? "", row.price, row.maximum, ...(words.quantity ? [row.quantity ?? ""] : [])])], `${csvName}-${year}${month ? `-${month}` : ""}.csv`);

  return <>
    <section className="rate-card crop-filters" aria-label={copy.filters}>
      <SelectField label={copy.year} value={String(year)} onChange={(value) => set({ year: value === String(years[1]) ? "" : value })} options={Array.from({ length: years[1] - years[0] + 1 }, (_, index) => String(years[1] - index)).map((value) => ({ value, label: value }))} />
      <SelectField label={copy.month} value={month} searchable={false} onChange={(value) => set({ month: value })} options={[{ value: "", label: copy.allMonths }, ...months.map((name, index) => ({ value: String(index + 1).padStart(2, "0"), label: name }))]} />
      <SelectField label={words.place} value={place} onChange={(value) => set({ place: value })} options={[{ value: "", label: words.allPlaces }, ...names.map(([value, label]) => ({ value, label }))]} />
      <SelectField label={copy.sort} value={sort} searchable={false} onChange={(value) => set({ sort: value === "date-desc" ? "" : value })} options={SORTS.map((value) => ({ value, label: copy.sorts[value] }))} />
      <div className="crop-filter-actions">
        <button type="button" className="button-secondary" disabled={![...params.keys()].some((key) => ["year", "month", "place", "sort"].includes(key))} onClick={() => set({ year: "", month: "", place: "", sort: "" })}><RotateCcw size={16} aria-hidden="true" />{copy.reset}</button>
        <button type="button" className="button-secondary" disabled={!rows.length} onClick={exportCsv}><Download size={16} aria-hidden="true" />{copy.csv}</button></div>
    </section>
    {file.isPending ? <section className="rate-card"><SkeletonRows label={copy.loading} rows={8} /></section>
      : file.isError || !file.data ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={() => void file.refetch()} />
      : !rows.length ? <section className="rate-card"><EmptyState title={copy.noneTitle}>{copy.none}</EmptyState></section> : <>
      <section className="rate-card crop-year" aria-label={words.chart}>
        <dl><div><dt>{copy.middle}</dt><dd>{rupees(middleOf(prices))}</dd></div><div><dt>{copy.lowest}</dt><dd>{rupees(Math.min(...prices))}</dd></div>
          <div><dt>{copy.highest}</dt><dd>{rupees(Math.max(...prices))}</dd></div><div><dt>{copy.records}</dt><dd>{rows.length.toLocaleString("en-IN")}</dd></div></dl>
        {daily.length > 3 && <><LazyLineChart dated categories={daily.map(([date]) => shortDate(date, language))} height={phone ? 180 : 240} description={words.chart} series={[{ name: words.price, values: daily.map(([, price]) => Math.round(price)) }]} /><p className="rate-caption">{byWeek ? copy.weekNote : copy.chartNote}{sound.length < rows.length && ` ${copy.leftOut(rows.length - sound.length)}`}</p></>}
      </section>
      <section className="rate-card crop-records" aria-label={copy.records}>
        <div className="table-scroll" tabIndex={0} role="region" aria-label={copy.swipe}><table>
          <thead><tr><th scope="col" aria-sort={sort === "date-desc" ? "descending" : sort === "date-asc" ? "ascending" : "none"}><button type="button" className="sort-button" onClick={() => set({ sort: sort === "date-desc" ? "date-asc" : "" })}>{copy.date}{sort === "date-desc" ? <ArrowDown size={14} aria-hidden="true" /> : sort === "date-asc" && <ArrowUp size={14} aria-hidden="true" />}</button></th>
            <th scope="col">{words.place}</th><th scope="col">{words.detail}</th><th scope="col" className="numeric">{copy.min}</th>
            <th scope="col" className="numeric" aria-sort={sort === "price-desc" ? "descending" : sort === "price-asc" ? "ascending" : "none"}><button type="button" className="sort-button" onClick={() => set({ sort: sort === "price-desc" ? "price-asc" : "price-desc" })}>{words.price}{sort === "price-desc" ? <ArrowDown size={14} aria-hidden="true" /> : sort === "price-asc" && <ArrowUp size={14} aria-hidden="true" />}</button></th>
            <th scope="col" className="numeric">{copy.max}</th>{words.quantity && <th scope="col" className="numeric">{words.quantity}</th>}</tr></thead>
          <tbody>{visible.map((row) => <tr key={row.key} className={row.far ? "is-far" : undefined}>
            <td data-cell="date"><time dateTime={row.date}>{dateText(row.date, language)}</time></td>
            <th scope="row" data-cell="place">{row.to ? <Link to={row.to}>{row.name}</Link> : row.name}</th>
            <td data-cell="detail">{row.detail}</td>
            <td data-cell="min" className="numeric" data-label={copy.min}>{row.minimum === null ? "—" : rupees(row.minimum)}</td>
            <td data-cell="price" className="numeric"><strong>{rupees(row.price)}</strong></td>
            <td data-cell="max" className="numeric" data-label={copy.max}>{rupees(row.maximum)}</td>
            {words.quantity && <td data-cell="quantity" className="numeric" data-label={words.quantity}>{row.quantity === undefined ? "—" : Math.round(row.quantity).toLocaleString("en-IN")}</td>}</tr>)}</tbody></table></div>
        {farNote && visible.some((row) => row.far) && <p className="rate-caption crop-far-note"><i aria-hidden="true" />{farNote}</p>}
        {pages > 1 && <nav className="pagination" aria-label={copy.records}><span>{copy.showing((page - 1) * pageSize + 1, Math.min(page * pageSize, rows.length), rows.length)}</span>
          <div><button type="button" className="button-secondary" disabled={page === 1} onClick={() => setParams((old) => { const next = new URLSearchParams(old); next.set("page", String(page - 1)); return next; }, { replace: true })}>{copy.previous}</button>
            <button type="button" className="button-secondary" disabled={page === pages} onClick={() => setParams((old) => { const next = new URLSearchParams(old); next.set("page", String(page + 1)); return next; }, { replace: true })}>{copy.next}</button></div></nav>}
      </section></>}
  </>;
}
