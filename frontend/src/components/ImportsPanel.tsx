import { useQuery } from "@tanstack/react-query";
import { TrendingDown, TrendingUp } from "lucide-react";
import { api } from "../services/api";
import { defineCopy, useCopy, useLanguage } from "../services/language";
import type { Trade } from "../services/modules";
import { linkableUrl } from "../services/sourceLinks";
import { Flag, hasFlag } from "./Flag";
import { Tinted } from "./Tinted";

const COPY = defineCopy({
  en: {
    title: "Arecanut imports into India",
    context: "Imported nut competes with Indian arecanut, so yearly import totals help explain price moves.",
    tonnes: "tonnes", inYear: (year: string) => `in ${year}`,
    against: (year: string) => `on ${year}`,
    yoy: (percent: string) => `${percent} YoY`, peak: "Peak", others: "Others",
    top: "Largest sources", years: "Imports by financial year", shares: "Share of imports",
    source: "Source: DASD and Department of Commerce, financial years (April–March). Published once a year.",
  },
  kn: {
    title: "ಭಾರತಕ್ಕೆ ಅಡಿಕೆ ಆಮದು",
    context: "ಆಮದಾದ ಅಡಿಕೆ ದೇಶೀಯ ಅಡಿಕೆಯೊಂದಿಗೆ ಸ್ಪರ್ಧಿಸುತ್ತದೆ, ಹಾಗಾಗಿ ವಾರ್ಷಿಕ ಆಮದು ದರ ಬದಲಾವಣೆ ಅರಿಯಲು ನೆರವಾಗುತ್ತದೆ.",
    tonnes: "ಟನ್", inYear: (year: string) => `${year}ರಲ್ಲಿ`,
    against: (year: string) => `${year}ಕ್ಕಿಂತ`,
    yoy: (percent: string) => percent, peak: "ಗರಿಷ್ಠ", others: "ಇತರೆ",
    top: "ಪ್ರಮುಖ ಮೂಲ ದೇಶಗಳು", years: "ಆರ್ಥಿಕ ವರ್ಷವಾರು ಆಮದು", shares: "ಆಮದಿನ ಪಾಲು",
    source: "ಮೂಲ: DASD ಮತ್ತು ವಾಣಿಜ್ಯ ಇಲಾಖೆ, ಆರ್ಥಿಕ ವರ್ಷ (ಏಪ್ರಿಲ್–ಮಾರ್ಚ್). ವರ್ಷಕ್ಕೊಮ್ಮೆ ಪ್ರಕಟ.",
  },
});

const COUNTRIES: Record<string, string> = { Bangladesh: "ಬಾಂಗ್ಲಾದೇಶ", Bhutan: "ಭೂತಾನ್", Indonesia: "ಇಂಡೋನೇಷ್ಯಾ", Myanmar: "ಮ್ಯಾನ್ಮಾರ್", "Sri Lanka": "ಶ್ರೀಲಂಕಾ", UAE: "ಯುಎಇ" };
const TOTAL = "All partners (including others)";

const tonnes = (value: number) => Math.round(value).toLocaleString("en-IN");
/** "74k", or "4.2k" under ten thousand, so small years still say something. */
const thousands = (value: number) => `${value >= 10_000 ? Math.round(value / 1000) : (value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
const signed = (percent: number) => `${percent >= 0 ? "+" : "−"}${Math.abs(percent).toFixed(0)}%`;
/** A round top for the axis: the peak rounded up to a step that gives four or five gridlines. */
function axisTop(peak: number) {
  const step = [5_000, 10_000, 20_000, 25_000, 50_000, 100_000].find((candidate) => peak / candidate <= 4) ?? 100_000;
  return { top: Math.max(step, Math.ceil(peak / step) * step), step };
}

/** Yearly import totals with the change on the year before and the largest partners: context for prices, not a forecast. */
export function ImportsPanel() {
  const t = useCopy(COPY);
  const { language } = useLanguage();
  const query = useQuery({ queryKey: ["intelligence", "trade"], queryFn: () => api.intelligence<Trade>("trade"), staleTime: 3_600_000 });
  const imports = (query.data?.data ?? []).filter((row) => row.direction === "Import");
  const totals = [...new Map(imports.filter((row) => row.partner === TOTAL && row.quantity_tonnes !== null).map((row) => [row.period, row])).values()]
    .sort((a, b) => a.period.localeCompare(b.period));
  const latest = totals.at(-1), previous = totals.at(-2);
  // Without a published total there is nothing honest to summarise, so the panel stays out of the way.
  if (!latest) return null;
  const total = latest.quantity_tonnes!;
  const change = previous?.quantity_tonnes ? (total - previous.quantity_tonnes) / previous.quantity_tonnes * 100 : null;
  const peak = Math.max(...totals.map((row) => row.quantity_tonnes!));
  const { top: axisMax, step } = axisTop(peak);
  const ticks = Array.from({ length: Math.round(axisMax / step) + 1 }, (_, index) => index * step);
  const years = totals.map((row, index) => {
    const before = totals[index - 1]?.quantity_tonnes;
    return { row, value: row.quantity_tonnes!, yoy: before ? (row.quantity_tonnes! - before) / before * 100 : null };
  });
  const top = imports.filter((row) => row.period === latest.period && row.partner !== TOTAL && row.quantity_tonnes)
    .sort((a, b) => b.quantity_tonnes! - a.quantity_tonnes!).filter((row, index, all) => all.findIndex((other) => other.partner === row.partner) === index).slice(0, 3);
  const others = Math.max(0, total - top.reduce((sum, row) => sum + row.quantity_tonnes!, 0));
  const share = (value: number) => value / total * 100;
  const country = (name: string) => language === "kn" ? COUNTRIES[name] ?? name : name;
  const sourceUrl = linkableUrl(latest.source_url);
  const Trend = change !== null && change < 0 ? TrendingDown : TrendingUp;

  return <section className="panel imports-panel" aria-labelledby="imports-title">
    <div className="imports-head">
      <div>
        <h2 id="imports-title">{t.title}</h2>
        <p className="imports-context">{t.context}</p>
      </div>
      <div className="imports-figure">
        <strong>{tonnes(total)} <small>{t.tonnes}</small></strong>
        <span className="imports-figure-year">{t.inYear(latest.period)}</span>
        {change !== null && previous && <span className={`imports-change${change > 0 ? " hold-up" : change < 0 ? " hold-down" : ""}`}><Trend size={14} aria-hidden="true" /><b>{signed(change)}</b> <span>{t.against(previous.period)}</span></span>}
      </div>
    </div>

    <div className="imports-chart">
      <p className="imports-chart-title">{t.years}</p>
      <div className="imports-plot" role="img" aria-label={`${t.years}: ${totals.map((row) => `${row.period} ${tonnes(row.quantity_tonnes!)} ${t.tonnes}`).join(", ")}`}>
        <div className="imports-axis" aria-hidden="true">
          {ticks.map((tick) => <span key={tick} style={{ bottom: `${tick / axisMax * 100}%` }}>{tick ? thousands(tick) : "0"}</span>)}
        </div>
        <div className="imports-grid" aria-hidden="true">{ticks.map((tick) => <i key={tick} style={{ bottom: `${tick / axisMax * 100}%` }} />)}</div>
        <ol className="imports-bars" aria-hidden="true">
          {years.map(({ row, value, yoy }) => {
            const isLatest = row === latest, isPeak = value === peak && !isLatest;
            return <li key={row.period} className={`imports-bar${isLatest ? " is-latest" : ""}${isPeak ? " is-peak" : ""}`}>
              <span className="imports-bar-column">
                <span className="imports-bar-label" style={{ bottom: `${value / axisMax * 100}%` }}>
                  {isPeak && <em>{t.peak}</em>}
                  <b>{thousands(value)}</b>
                  <small>{tonnes(value)} {t.tonnes}</small>
                  {isLatest && yoy !== null && <span className="imports-label-yoy"><Tinted text={t.yoy(signed(yoy))} /></span>}
                </span>
                <span className="imports-bar-fill" style={{ height: `${Math.max(2, value / axisMax * 100)}%` }}>
                  {yoy !== null && value / axisMax >= 0.16 && <span className="imports-yoy"><Tinted text={t.yoy(signed(yoy))} /></span>}
                </span>
              </span>
              <span className="imports-bar-year">{row.period}</span>
            </li>;
          })}
        </ol>
      </div>
    </div>

    {top.length > 0 && <div className="imports-sources">
      <p className="imports-sources-title">{t.top} ({latest.period})</p>
      <ul className="imports-partners">
        {top.map((row, index) => <li key={row.partner} className={`imports-tone-${index + 1}`}>
          <span className={`imports-partner-name${hasFlag(row.partner) ? " has-flag" : ""}`}><Flag country={row.partner} />{country(row.partner)}</span>
          <strong>{tonnes(row.quantity_tonnes!)} {t.tonnes}</strong>
          <small>{share(row.quantity_tonnes!).toFixed(0)}%</small>
        </li>)}
      </ul>
      <div className="imports-share" role="img" aria-label={`${t.shares}: ${[...top.map((row) => `${country(row.partner)} ${share(row.quantity_tonnes!).toFixed(0)}%`), ...(others ? [`${t.others} ${share(others).toFixed(0)}%`] : [])].join(", ")}`}>
        <div className="imports-share-bar" aria-hidden="true">
          {top.map((row, index) => <i key={row.partner} className={`imports-tone-${index + 1}`} style={{ flexGrow: row.quantity_tonnes! }} />)}
          {others > 0 && <i className="imports-tone-other" style={{ flexGrow: others }} />}
        </div>
        <ul className="imports-share-key" aria-hidden="true">
          {top.map((row, index) => <li key={row.partner} className={`imports-tone-${index + 1}`}><span>{country(row.partner)}</span><b>{share(row.quantity_tonnes!).toFixed(0)}%</b></li>)}
          {others > 0 && <li className="imports-tone-other"><span>{t.others}</span><b>{share(others).toFixed(0)}%</b></li>}
        </ul>
      </div>
    </div>}

    <p className="imports-source">{sourceUrl ? <a href={sourceUrl} target="_blank" rel="noreferrer">{t.source}</a> : t.source}</p>
  </section>;
}
