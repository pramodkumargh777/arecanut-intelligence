import { useId } from "react";
import { curve } from "../services/curve";
import { defineCopy, useCopy } from "../services/language";
import { TREND_BOX, trendShape, type DatedValue } from "../services/rateTrend";
import "../rate-insight.css";

const COPY = defineCopy({
  en: { days: "30 days", trend: (from: string, to: string, percent: string) => `Over 30 days: from ${from} to ${to}, ${percent}.`, one: "One price", low: "Lowest", high: "Highest" },
  kn: { days: "30 ದಿನ", trend: (from: string, to: string, percent: string) => `30 ದಿನಗಳಲ್ಲಿ: ${from} ರಿಂದ ${to}, ${percent}.`, one: "ಒಂದೇ ದರ", low: "ಕನಿಷ್ಠ", high: "ಗರಿಷ್ಠ" },
});

const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;

/**
 * Under a rate: where it has been for 30 days, and how the day's lowest and highest lots sit around it. The line takes
 * its source's colour and not red or green, because the change beside the price is since the last report and can point
 * the other way; only the 30-day percentage beside it is green (rise) or red (fall). The bar runs from the lowest to the highest price with a mark at the rate itself.
 */
export function RateInsight({ trend, minimum, price, maximum, format = rupees }: {
  trend: DatedValue[] | null; minimum: number | null; price: number | null; maximum: number | null; format?: (value: number) => string;
}) {
  const t = useCopy(COPY);
  const id = useId();
  const ranged = minimum !== null && maximum !== null && price !== null && minimum > 0 && maximum >= minimum;
  if (!trend && !ranged) return null;
  const points = trend && trendShape(trend), end = points?.at(-1), line = points && curve(points);
  const moved = trend ? Math.round((trend.at(-1)!.price / trend[0].price - 1) * 1000) / 10 : 0;
  const percent = `${moved > 0 ? "+" : moved < 0 ? "−" : ""}${Math.abs(moved)}%`;
  return <div className="rate-insight">
    {trend && points && <div className="rate-trend">
      <div className="rate-trend-plot" aria-hidden="true">
        <svg viewBox={`0 0 ${TREND_BOX.width} ${TREND_BOX.height}`} preserveAspectRatio="none">
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".22" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          <path d={`${line}L${end!.x},${TREND_BOX.height}L${points[0].x},${TREND_BOX.height}Z`} fill={`url(#${id})`} />
          <path className="rate-trend-line" d={line!} />
        </svg>
        <i style={{ left: `${end!.x}%`, top: `${(end!.y / TREND_BOX.height) * 100}%` }} />
      </div>
      <p aria-hidden="true"><span>{t.days}</span><span className={`rate-trend-change${moved > 0 ? " hold-up" : moved < 0 ? " hold-down" : ""}`}>{percent}</span></p>
      <span className="sr-only">{t.trend(format(trend[0].price), format(trend.at(-1)!.price), percent)}</span>
    </div>}
    {ranged && (maximum === minimum ? <p className="rate-span is-one"><i aria-hidden="true" />{t.one}</p> : <div className="rate-span">
      <div className="rate-span-bar" aria-hidden="true"><i style={{ left: `${Math.max(0, Math.min(1, (price - minimum) / (maximum - minimum))) * 100}%` }} /></div>
      <p><span><span className="sr-only">{t.low} </span>{format(minimum)}</span><span><span className="sr-only">{t.high} </span>{format(maximum)}</span></p>
    </div>)}
  </div>;
}
