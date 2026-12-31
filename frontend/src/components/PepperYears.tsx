import { ChartLine, Table2 } from "lucide-react";
import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { curve, type Point } from "../services/curve";
import { defineCopy, useCopy, useLanguage } from "../services/language";
import { turningYears, type PepperTownData, type YearTurn } from "../services/pepper";
import { useSlidingPill } from "./useSlidingPill";
import { Tinted } from "./Tinted";

const COPY = defineCopy({
  en: {
    title: (place: string) => `${place} over the years`, hint: (from: number, to: number, unit: string) => `The middle price of each year beside the reference price, ${from}\u2060–\u2060${to} · ${unit}`,
    highest: "Highest year", lowest: "Lowest year", gapNow: (year: string) => `Gap in ${year}`, view: "View", chart: "Chart", table: "Table",
    apmc: (place: string) => `${place} APMC`, reference: "Reference price", refShort: "Ref.", soFar: "so far", year: "Year", gap: "Gap", gaps: "Bars: how far above or below the reference price each year, in percent",
    turn: { highest: "highest", lowest: "lowest", peak: "peak", dip: "dip", latest: "" }, none: "no reference",
    slider: (place: string) => `${place} price by year. Use the arrow keys to read each year.`,
  },
  kn: {
    title: (place: string) => `${place}: ವರ್ಷಗಳ ದರ`, hint: (from: number, to: number, unit: string) => `ಪ್ರತಿ ವರ್ಷದ ಮಧ್ಯಮ ದರ, ಉಲ್ಲೇಖ ದರದ ಪಕ್ಕದಲ್ಲಿ, ${from}\u2060–\u2060${to} · ${unit}`,
    highest: "ಅತಿ ಹೆಚ್ಚಿನ ವರ್ಷ", lowest: "ಅತಿ ಕಡಿಮೆ ವರ್ಷ", gapNow: (year: string) => `${year} ರ ವ್ಯತ್ಯಾಸ`, view: "ನೋಟ", chart: "ಚಾರ್ಟ್", table: "ಪಟ್ಟಿ",
    apmc: (place: string) => `${place} ಎಪಿಎಂಸಿ`, reference: "ಉಲ್ಲೇಖ ದರ", refShort: "ಉಲ್ಲೇಖ", soFar: "ಈವರೆಗೆ", year: "ವರ್ಷ", gap: "ವ್ಯತ್ಯಾಸ", gaps: "ಕಂಬಗಳು: ಪ್ರತಿ ವರ್ಷ ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ಎಷ್ಟು ಶೇಕಡಾ ಹೆಚ್ಚು ಅಥವಾ ಕಡಿಮೆ",
    turn: { highest: "ಅತಿ ಹೆಚ್ಚು", lowest: "ಅತಿ ಕಡಿಮೆ", peak: "ಏರಿಕೆ", dip: "ಇಳಿಕೆ", latest: "" }, none: "ಉಲ್ಲೇಖ ದರ ಇಲ್ಲ",
    slider: (place: string) => `${place}: ವರ್ಷವಾರು ದರ. ಪ್ರತಿ ವರ್ಷ ಓದಲು ಬಾಣದ ಕೀಲಿ ಬಳಸಿ.`,
  },
});

type Box = { left: number; top: number; width: number; height: number };
type Callout = Box & { turn: YearTurn; title: string; sub: string; at: Point };

const PAD = { top: 14, left: 14 };
const CALLOUT_HEIGHT = 42;
const GAP_HEIGHT = 54;

/** A round step giving four to eight gridlines, with room for a label above the highest price. */
function axis(highest: number, height: number) {
  const top = highest / (1 - (CALLOUT_HEIGHT + 20) / height), power = 10 ** Math.floor(Math.log10(top / 5));
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((unit) => top / unit <= 8)!;
  const count = Math.ceil(top / step);
  return { max: count * step, ticks: Array.from({ length: count + 1 }, (_, index) => index * step) };
}

const overlaps = (a: Box, b: Box, room: number) => a.left < b.left + b.width + room && b.left < a.left + a.width + room && a.top < b.top + b.height + room && b.top < a.top + a.height + room;

function Chart({ years, name, today, format }: { years: PepperTownData["years"]; name: string; today: string; format: (price: number) => string }) {
  const t = useCopy(COPY);
  const { language } = useLanguage();
  const id = useId();
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const phone = width < 560;
  const height = phone ? 260 : 330;
  const yearName = (year: number) => String(year) === today.slice(0, 4) ? `${year} ${t.soFar}` : String(year);
  const drawn = useMemo(() => {
    if (!width) return null;
    const first = years[0][0], last = years.at(-1)![0];
    const { max, ticks } = axis(Math.max(...years.flatMap(([, price, reference]) => [price, reference ?? 0])), height - PAD.top);
    const context = document.createElement("canvas").getContext("2d");
    const family = frame.current ? getComputedStyle(frame.current).fontFamily : "sans-serif";
    const measured = (text: string, font: string) => { if (!context) return text.length * 7; context.font = `${font} ${family}`; return context.measureText(text).width; };
    // Wide enough for the longest axis figure: ₹800 a kg, ₹1,00,000 a quintal.
    const right = Math.max(50, Math.ceil(measured(format(max), "400 12px")) + 14);
    const x = (year: number) => PAD.left + 10 + ((year - first) / Math.max(1, last - first)) * (width - PAD.left - right - 20);
    const y = (price: number) => PAD.top + (1 - price / max) * (height - PAD.top - 2);
    // A year without reports breaks the line; it is never bridged.
    const runs = (value: (year: PepperTownData["years"][number]) => number | null) => {
      const out: Point[][] = [];
      years.forEach((entry, index) => {
        const price = value(entry);
        if (price === null) return;
        const joined = index > 0 && years[index - 1][0] === entry[0] - 1 && value(years[index - 1]) !== null;
        if (!joined) out.push([]);
        out.at(-1)!.push({ x: x(entry[0]), y: y(price) });
      });
      return out;
    };
    const own = runs(([, price]) => price), reference = runs(([, , price]) => price);

    // Both lines sampled finely enough that a label can be kept off them.
    const line = [...own, ...reference].flatMap((run) => run.slice(1).flatMap((point, index) => Array.from({ length: 9 }, (_, part) => {
      const share = part / 8, from = run[index];
      return { x: from.x + (point.x - from.x) * share, y: from.y + (point.y - from.y) * share };
    })));
    const callouts: Callout[] = [];
    for (const turn of turningYears(years).slice(0, phone ? 4 : 6)) {
      const [year, price, ref] = years.find(([value]) => value === turn.year)!;
      // "2026 so far" is a phrase already, so what it was goes on the second line.
      const current = String(year) === today.slice(0, 4), kind = t.turn[turn.kind];
      const title = `${yearName(year)}${kind && !current ? ` ${kind}` : ""}: ${format(price)}`;
      const sub = `${kind && current ? `${kind} · ` : ""}${ref === null ? t.none : `${t.refShort} ${format(ref)}`}`;
      const at = { x: x(year), y: y(price) };
      const box = Math.ceil(Math.max(measured(title, "650 12.5px"), measured(sub, "400 12px"))) + 24;
      const options = [1, -1].flatMap((side) => [14, 26, 42, 62, 86, 114].flatMap((away) => (side > 0 ? [at.y - away - CALLOUT_HEIGHT] : [at.y + away]).flatMap((top) =>
        [0, -.2, .2, -.32, .32, -.43, .43].map((shift): Box => ({ left: at.x - box / 2 + shift * box, top, width: box, height: CALLOUT_HEIGHT })))));
      const place = options.find((option) => option.left >= 2 && option.left + box <= width - right + 4 && option.top >= 2 && option.top + CALLOUT_HEIGHT <= height - 6
        && !callouts.some((other) => overlaps(option, other, 8)) && !line.some((point) => overlaps(option, { left: point.x, top: point.y, width: 0, height: 0 }, 6))
        // Its stem must not run through another label.
        && !callouts.some((other) => overlaps({ left: at.x, top: Math.min(at.y, option.top), width: 0, height: Math.abs(at.y - option.top) }, other, 2)));
      if (place) callouts.push({ ...place, turn, title, sub, at });
    }
    const gaps = years.map(([year, price, ref]) => ({ year, share: ref ? price / ref - 1 : null }));
    const up = Math.max(.05, ...gaps.map((gap) => gap.share ?? 0)), down = Math.max(.05, ...gaps.map((gap) => -(gap.share ?? 0)));
    const slot = (width - PAD.left - right - 20) / Math.max(1, last - first);
    return { first, last, ticks, right, x, y, own, reference, callouts, gaps, slot, zero: (up / (up + down)) * GAP_HEIGHT, scale: GAP_HEIGHT / (up + down) };
    // yearName, t and format follow the language and the unit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [years, width, height, phone, language, format]);

  const latest = years.length - 1, shown = active === null ? null : years[active];
  const signed = (share: number) => `${share > 0 ? "+" : share < 0 ? "−" : ""}${Math.abs(Math.round(share * 100))}%`;
  const readout = ([year, price, reference]: PepperTownData["years"][number]) =>
    `${yearName(year)}: ${format(price)}, ${reference === null ? t.none : `${t.reference} ${format(reference)}, ${signed(price / reference - 1)}`}`;
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (!drawn) return;
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left;
    setActive(years.reduce((best, [year], index) => Math.abs(drawn.x(year) - at) < Math.abs(drawn.x(years[best][0]) - at) ? index : best, 0));
  };
  const step = (event: KeyboardEvent) => {
    const from = active ?? latest;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: latest }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.max(0, Math.min(latest, next)));
  };
  const every = drawn ? [1, 2, 5, 10].find((count) => drawn.slot * count >= 40) ?? 10 : 1;
  // The newest year is always written; a round year too close to it gives way.
  const labelled = (year: number) => !drawn || year === drawn.last || (every === 1 || year % every === 0) && (drawn.last - year) * drawn.slot >= 38;

  return <div ref={frame} className="pepper-years-chart" style={{ height: height + GAP_HEIGHT + 62 }} tabIndex={0} role="slider" aria-label={t.slider(name)}
    aria-valuemin={years[0][0]} aria-valuemax={years[latest][0]} aria-valuenow={(shown ?? years[latest])[0]} aria-valuetext={readout(shown ?? years[latest])}
    onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onKeyDown={step}>
    {drawn && <>
      <svg width={width} height={height + GAP_HEIGHT + 62} aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--brand-leaf)" stopOpacity=".34" /><stop offset="1" stopColor="var(--brand-leaf)" stopOpacity=".02" /></linearGradient>
          {/* Gap bars lit like the arrivals bars: bright at the tip, fading to the zero line. */}
          <linearGradient id={`${id}-up`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--brand-leaf)" stopOpacity="1" /><stop offset="1" stopColor="var(--brand-leaf)" stopOpacity=".28" /></linearGradient>
          <linearGradient id={`${id}-down`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="var(--years-reference)" stopOpacity="1" /><stop offset="1" stopColor="var(--years-reference)" stopOpacity=".28" /></linearGradient>
          {/* Side light across each bar (lighter left edge, deeper right edge) so it reads as a rounded column. */}
          <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".38" stopColor="#fff" stopOpacity="0" /><stop offset=".7" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".18" /></linearGradient>
          <clipPath id={`${id}-reveal`}><rect className="pepper-years-reveal" x="0" y="-10" width={width} height={height + 20} /></clipPath>
        </defs>
        {drawn.ticks.map((tick) => <g key={tick}><line className="pepper-years-grid" x1={PAD.left} x2={width - drawn.right} y1={drawn.y(tick)} y2={drawn.y(tick)} /><text x={width - drawn.right + 8} y={drawn.y(tick) + 4}>{format(tick)}</text></g>)}
        <g clipPath={`url(#${id}-reveal)`}>
          {drawn.own.filter((run) => run.length > 1).map((run) => <path key={run[0].x} fill={`url(#${id}-fill)`} d={`${curve(run)}L${run.at(-1)!.x},${height - 2}L${run[0].x},${height - 2}Z`} />)}
          {drawn.reference.map((run) => <path key={run[0].x} className="pepper-years-reference" d={curve(run)} />)}
          {drawn.own.map((run) => run.length > 1 ? <path key={run[0].x} className="pepper-years-own" d={curve(run)} /> : <circle key={run[0].x} className="pepper-years-lone" cx={run[0].x} cy={run[0].y} r="3.5" />)}
        </g>
        <g className={shown ? "is-quiet" : undefined}>{drawn.callouts.map(({ turn, at, top }) => <g key={turn.year}>
          <line className="pepper-years-stem" x1={at.x} x2={at.x} y1={at.y} y2={top < at.y ? top + CALLOUT_HEIGHT : top} /><circle className="pepper-years-dot" cx={at.x} cy={at.y} r="5" /></g>)}</g>
        <g transform={`translate(0 ${height + 24})`}>
          <line className="pepper-years-zero" x1={PAD.left} x2={width - drawn.right} y1={drawn.zero} y2={drawn.zero} />
          {drawn.gaps.map(({ year, share }) => {
            const size = share === null ? 0 : Math.max(1.5, Math.abs(share) * drawn.scale), wide = Math.min(24, drawn.slot * .62);
            if (share === null) return null;
            const below = share < 0, left = drawn.x(year) - wide / 2, tip = below ? drawn.zero + size : drawn.zero - size;
            const state = `${below ? " is-below" : ""}${year === drawn.last ? " is-latest" : ""}${shown?.[0] === year ? " is-active" : ""}${shown && shown[0] !== year ? " is-quiet" : ""}`;
            return <g key={year} className={`pepper-years-gap${state}`}>
              <path fill={`url(#${id}-${below ? "down" : "up"})`} d={gapBar(left, wide, drawn.zero, tip)} />
              <path className="pepper-years-gap-shade" fill={`url(#${id}-shade)`} d={gapBar(left, wide, drawn.zero, tip)} />
              {size > 3 && <rect className="pepper-years-gap-cap" x={left + 1} width={wide - 2} y={below ? tip - 2 : tip} height="1.5" rx=".75" />}
            </g>;
          })}
          {Array.from({ length: drawn.last - drawn.first + 1 }, (_, index) => drawn.first + index).filter(labelled).map((year) => <text key={year} textAnchor="middle" className={shown?.[0] === year ? "is-active" : undefined} x={drawn.x(year)} y={GAP_HEIGHT + 22}>{year}</text>)}
        </g>
        {shown && <g><line className="pepper-years-cursor" x1={drawn.x(shown[0])} x2={drawn.x(shown[0])} y1={PAD.top} y2={height + 24 + GAP_HEIGHT} />
          {shown[2] !== null && <circle className="pepper-years-dot is-reference" cx={drawn.x(shown[0])} cy={drawn.y(shown[2])} r="4" />}<circle className="pepper-years-dot" cx={drawn.x(shown[0])} cy={drawn.y(shown[1])} r="5.5" /></g>}
      </svg>
      <div aria-hidden="true">
        {drawn.callouts.map(({ turn, left, top, width: box, title, sub }) => <p key={turn.year} className={`pepper-years-callout${shown ? " is-quiet" : ""}`} style={{ left, top, width: box, height: CALLOUT_HEIGHT }}><strong>{title}</strong><span>{sub}</span></p>)}
        {shown && <p className="pepper-years-callout is-tip" style={{ top: 4, left: Math.max(2, Math.min(width - 172, drawn.x(shown[0]) + (drawn.x(shown[0]) > width / 2 ? -182 : 12))) }}>
          <strong>{yearName(shown[0])}</strong><span><i className="is-own" />{format(shown[1])}</span>
          <span><i />{shown[2] === null ? t.none : `${t.refShort} ${format(shown[2])}`}</span>{shown[2] !== null && <span>{t.gap} <Tinted text={signed(shown[1] / shown[2] - 1)} /></span>}</p>}
      </div>
    </>}
  </div>;
}

/** Every year's middle price at one APMC against the reference price, as a chart with its turning points named, or a table. */
/** A bar from the zero line to its tip, rounded only at the tip (3px), square where it meets the line. */
function gapBar(left: number, wide: number, zero: number, tip: number) {
  const r = Math.min(3, wide / 2, Math.abs(zero - tip)), right = left + wide;
  if (tip <= zero) return `M${left},${zero}V${tip + r}Q${left},${tip} ${left + r},${tip}H${right - r}Q${right},${tip} ${right},${tip + r}V${zero}Z`;
  return `M${left},${zero}V${tip - r}Q${left},${tip} ${left + r},${tip}H${right - r}Q${right},${tip} ${right},${tip - r}V${zero}Z`;
}

export function PepperYears({ years, name, unit, unitLabel, today, format }: {
  years: PepperTownData["years"]; name: string; unit: string; unitLabel: string; today: string; format: (price: number) => string;
}) {
  const t = useCopy(COPY);
  const [view, setView] = useState<"chart" | "table">("chart");
  const pill = useSlidingPill<HTMLDivElement>(`${view}|${t.chart}`);
  const high = years.reduce((best, year) => year[1] > best[1] ? year : best), low = years.reduce((best, year) => year[1] < best[1] ? year : best);
  const last = years.at(-1)!, gap = last[2] === null ? null : last[1] - last[2];
  const label = (year: number) => String(year) === today.slice(0, 4) ? `${year} ${t.soFar}` : String(year);
  // A new formatter for each render would redraw the chart; the unit is all it depends on.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const steady = useMemo(() => format, [unit]);
  return <section className="rate-card pepper-town-years" aria-labelledby="pepper-town-years">
    <header><div><h2 id="pepper-town-years">{t.title(name)}</h2><p className="rate-caption">{t.hint(years[0][0], last[0], unitLabel)}</p></div>
      <div className="pepper-years-side"><dl>
        <div><dt>{t.highest}</dt><dd>{format(high[1])} <span>{high[0]}</span></dd></div>
        <div><dt>{t.lowest}</dt><dd>{format(low[1])} <span>{low[0]}</span></dd></div>
        {gap !== null && <div><dt>{t.gapNow(String(last[0]))}</dt><dd className={gap < 0 ? "is-below" : "is-above"}>{gap > 0 ? "+" : gap < 0 ? "−" : ""}{format(Math.abs(gap))}</dd></div>}
      </dl>
        <div ref={pill} className="fx-segmented" role="group" aria-label={t.view}>
          <button type="button" aria-pressed={view === "chart"} onClick={() => setView("chart")}><ChartLine size={16} aria-hidden="true" />{t.chart}</button>
          <button type="button" aria-pressed={view === "table"} onClick={() => setView("table")}><Table2 size={16} aria-hidden="true" />{t.table}</button></div></div></header>
    {view === "chart" ? <><ul className="pepper-years-legend" aria-hidden="true"><li><i className="is-own" />{t.apmc(name)}</li><li><i />{t.reference}</li></ul>
      <Chart years={years} name={name} today={today} format={steady} /><p className="pepper-years-foot">{t.gaps}</p></>
      : <div className="table-scroll pepper-years-table" tabIndex={0} role="region" aria-label={t.title(name)}><table className="pepper-years"><thead><tr><th scope="col">{t.year}</th><th scope="col">{t.apmc(name)}</th><th scope="col">{t.reference}</th><th scope="col">{t.gap}</th></tr></thead>
        <tbody>{[...years].reverse().map(([year, price, reference]) => <tr key={year}><th scope="row">{label(year)}</th><td>{format(price)}</td><td>{reference === null ? "—" : format(reference)}</td>
          <td className={reference === null ? undefined : price < reference ? "is-below" : "is-above"}>{reference === null ? "—" : `${price > reference ? "+" : price < reference ? "−" : ""}${Math.abs(Math.round((price / reference - 1) * 100))}%`}</td></tr>)}</tbody></table></div>}
  </section>;
}
