/**
 * Black pepper at build time (docs/BLACK_PEPPER.md): reads the committed AGMARKNET archive (2002 onward) and the months
 * after it from the API, and gives vite.config.ts the data files the pages load and the plain HTML search engines read.
 * The numbers come from the same functions the app uses (src/services/pepper.ts), so both always agree.
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { formatCalendarDate, formatPeriodKannada, MONTH_NAMES_KN } from "../shared/dates";
import {
  buildPepperHub, buildPepperTown, coopPepperFrom, coopPepperOn, coopPepperRates, coopPepperTown, latestQuotes, mergeRows, PEPPER_COMMODITY_CODE, PEPPER_COOPERATIVES, PEPPER_GUIDE_PATH, PEPPER_LISTED, PEPPER_PATH, PEPPER_PLACES, pepperMarketName,
  pepperPlaceOf, pepperTownFile, pepperTownPath, pepperYearFile, PEPPER_FILE, PEPPER_TOWNS_PATH, toTuple, referenceChange, referenceOn, type CoopPepperRate, type LatestQuote, type PepperHub, type PepperPlace, type PepperRow, type PepperTownData,
} from "./src/services/pepper";
import { PEPPER_GRADES, PEPPER_GUIDE, PEPPER_PRODUCTION, PEPPER_SOURCES, pepperFaq, pepperTownFaq, recordSentence, seasonSentence, COOP_PEPPER_NOTES } from "./src/services/pepperContent";
import { sellHtml, yearTable } from "./cardamom-build";
import type { FaqItem } from "./src/services/faq";
import { guideFigure, guidePhotos, PEPPER_GUIDE_DATA } from "./src/services/cropGuides";
import { linkableUrl } from "./src/services/sourceLinks";

export type PepperBuild = { rows: PepperRow[]; hub: PepperHub; towns: Map<string, PepperTownData>; today: string };

/** Every clean row in the archive and its last month; null when the archive is not in the checkout. */
function readArchive(dir: string): { rows: PepperRow[]; last: string } | null {
  let files: string[];
  try { files = readdirSync(dir).filter((name) => /^\d{4}-\d{2}\.csv\.gz$/.test(name)).sort(); } catch { return null; }
  if (!files.length) return null;
  const rows: PepperRow[] = [];
  for (const file of files) {
    const [header, ...lines] = gunzipSync(readFileSync(resolve(dir, file))).toString("utf8").trimEnd().split("\n");
    const columns = header.split(",");
    const at = Object.fromEntries(columns.map((name, index) => [name, index]));
    for (const line of lines) {
      // The archive quotes nothing; a line that does not split into its columns is left out rather than misread.
      const cells = line.split(",");
      if (cells.length !== columns.length || cells[at.status] !== "validated") continue;
      rows.push({ date: cells[at.reporting_date], market: cells[at.market], variety: cells[at.variety], grade: cells[at.grade],
        minimum: Number(cells[at.minimum_price]), modal: Number(cells[at.modal_price]), maximum: Number(cells[at.maximum_price]) });
    }
  }
  return { rows, last: files.at(-1)!.slice(0, 7) };
}

/** Published pepper prices from `from` on. */
async function readApi(apiUrl: string, from: string): Promise<PepperRow[]> {
  const rows: PepperRow[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 10; page += 1) {
    const params = new URLSearchParams({ commodity: PEPPER_COMMODITY_CODE, from, limit: "1000", include_count: "false", ...(cursor ? { cursor } : {}) });
    const response = await fetch(`${apiUrl}/prices?${params}`, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`black pepper prices: HTTP ${response.status}`);
    const body = await response.json() as { data: { reporting_date: string; market_name: string; variety_name: string; grade: string | null; minimum_price: number; modal_price: number; maximum_price: number }[]; next_cursor?: string | null };
    rows.push(...body.data.map((row) => ({ date: row.reporting_date, market: row.market_name, variety: row.variety_name, grade: row.grade ?? "",
      minimum: row.minimum_price, modal: row.modal_price, maximum: row.maximum_price })));
    if (!body.next_cursor) break;
    cursor = body.next_cursor;
  }
  return rows;
}

/** Every cooperative's latest pepper averages. One that cannot be read is left out; the page asks again live. */
async function readCooperatives(apiUrl: string, today: string): Promise<CoopPepperRate[]> {
  return (await Promise.all(PEPPER_COOPERATIVES.map(async (item) => {
    try {
      const params = new URLSearchParams({ source: item.source, variety: item.variety, commodity: PEPPER_COMMODITY_CODE, from: coopPepperFrom(today) });
      const response = await fetch(`${apiUrl}/cooperative/prices?${params}`, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return coopPepperRates(item, (await response.json() as { data: Parameters<typeof coopPepperRates>[1] }).data);
    } catch (error) {
      console.warn(`${item.source} ${item.variety} rates were not read: ${error instanceof Error ? error.message : error}`);
      return [];
    }
  }))).flat();
}

/**
 * The pepper data for one build. The archive alone is enough for a page: if the API cannot be read, the page is built
 * on the archive's last day and says so by its dates.
 */
export async function loadPepper(archiveDir: string, apiUrl?: string): Promise<PepperBuild | null> {
  const archive = readArchive(archiveDir);
  if (!archive) return null;
  let rows = archive.rows;
  if (apiUrl) {
    try { rows = mergeRows(rows, await readApi(apiUrl, `${archive.last}-01`)); }
    catch (error) { console.warn(`Recent black pepper prices were not read; its pages carry the archive only: ${error instanceof Error ? error.message : error}`); }
  }
  // India's date, as every page counts days.
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const hub: PepperHub = { ...buildPepperHub(rows, today), coop: apiUrl ? await readCooperatives(apiUrl, today) : [] };
  const towns = new Map(PEPPER_PLACES.flatMap((place): [string, PepperTownData][] => {
    const town = buildPepperTown(place.market, rows, hub);
    return town ? [[place.slug, town]] : [];
  }));
  return { rows, hub, towns, today };
}

/** Every data file the pages read, by address: the main page's, one a town, and one a year for "Explore prices". */
export function pepperFiles({ rows, hub, towns }: PepperBuild): Map<string, unknown> {
  const files = new Map<string, unknown>([[PEPPER_FILE, hub], ...[...towns].map(([slug, town]): [string, unknown] => [pepperTownFile(slug), town])]);
  const years = new Map<string, PepperRow[]>();
  for (const row of rows) years.set(row.date.slice(0, 4), [...(years.get(row.date.slice(0, 4)) ?? []), row]);
  for (const [year, list] of years) files.set(pepperYearFile(Number(year)), list.map(toTuple));
  return files;
}

/* ---------- HTML ---------- */

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const both = (text: { kn: string; en: string }) => `<p lang="kn">${escapeHtml(text.kn)}</p><p lang="en">${escapeHtml(text.en)}</p>`;
const kg = (perQuintal: number) => `₹${Math.round(perQuintal / 100).toLocaleString("en-IN")}`;
const quintal = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const dated = (date: string) => `<time datetime="${date}">${formatPeriodKannada(date)} · ${formatCalendarDate(date)}</time>`;
const signed = (fraction: number) => { const percent = Math.round(fraction * 100); return percent === 0 ? "0%" : `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`; };
const sources = (items: { label: string; url: string }[]) => `<p>ಮೂಲ · Source: ${items.map((source) => { const url = linkableUrl(source.url); return url ? `<a href="${url}" rel="noopener">${escapeHtml(source.label)}</a>` : escapeHtml(source.label); }).join(", ")}</p>`;

function quotesTable(quotes: LatestQuote[]) {
  const body = quotes.map((quote) => {
    const name = pepperMarketName(quote.market), place = pepperPlaceOf(quote.market), label = `${escapeHtml(name.kn)} · ${escapeHtml(name.en)}`;
    return `<tr><td>${place ? `<a href="${pepperTownPath(place.slug)}">${label}</a>` : label}</td><td>${dated(quote.date)}</td><td>${kg(quote.modal)}</td><td>${kg(quote.minimum)} – ${kg(quote.maximum)}</td><td>${quote.gap === null ? "" : signed(quote.gap)}</td></tr>`;
  }).join("");
  return `<table><thead><tr><th>ಎಪಿಎಂಸಿ · APMC</th><th>ದಿನಾಂಕ · Date</th><th>₹/ಕೆ.ಜಿ. · ₹/kg</th><th>ಕನಿಷ್ಠ – ಗರಿಷ್ಠ · Range</th><th>ಉಲ್ಲೇಖ ದರಕ್ಕೆ · vs reference</th></tr></thead><tbody>${body}</tbody></table>`;
}

/** The cooperatives' own rates; one town's when `town` is given. */
function coopHtml(build: PepperBuild, town?: string) {
  const rates = coopPepperOn(build.hub.coop ?? [], build.today, town);
  if (!rates.length) return "";
  return `<h2>ಸಹಕಾರಿ ಸಂಘಗಳ ಕಾಳುಮೆಣಸು ದರ · Cooperative black pepper rates</h2><table><thead><tr><th>ಸಂಘ · Cooperative</th><th>ದಿನಾಂಕ · Date</th><th>₹/ಕೆ.ಜಿ. · ₹/kg</th><th>ಕನಿಷ್ಠ – ಗರಿಷ್ಠ · Range</th></tr></thead><tbody>${rates.map((rate) => {
    const place = coopPepperTown(rate);
    return `<tr><td>${rate.source.toUpperCase()} ${escapeHtml(place.kn)} · ${escapeHtml(place.en)}${rate.raw ? " (ಹಸಿ ಕಾಳುಮೆಣಸು · raw pepper)" : ""}</td><td>${dated(rate.date)}</td><td>${kg(rate.average)}</td><td>${kg(rate.minimum)} – ${kg(rate.maximum)}</td></tr>`;
  }).join("")}</tbody></table>${rates.some((rate) => rate.raw) ? both(COOP_PEPPER_NOTES.raw) : ""}${both(COOP_PEPPER_NOTES.source)}`;
}

const yearly = (months: [string, number][]) => {
  const years = new Map<string, number[]>();
  for (const [month, price] of months) years.set(month.slice(0, 4), [...(years.get(month.slice(0, 4)) ?? []), price]);
  return [...years].reverse().map(([year, prices]) => ({ year, average: prices.reduce((sum, price) => sum + price, 0) / prices.length, low: Math.min(...prices), high: Math.max(...prices) }));
};

/** The crop's other pages, linked from each of them. */
const links = () => `<ul>${[[PEPPER_PATH, "ಇಂದಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ · Black pepper price today"], [PEPPER_TOWNS_PATH, "ಊರಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ · Black pepper rates by town"], [`${PEPPER_PATH}/compare`, "ಊರುಗಳ ಹೋಲಿಕೆ · Compare black pepper prices"],
  [`${PEPPER_PATH}/sell-or-wait`, "ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ · Sell black pepper now or wait"], [`${PEPPER_PATH}/prices`, "ಎಲ್ಲ ದರಗಳು · Black pepper price history since 2002"], [PEPPER_GUIDE_PATH, `${escapeHtml(PEPPER_GUIDE.title.kn)} · ${escapeHtml(PEPPER_GUIDE.title.en)}`]]
  .map(([path, label]) => `<li><a href="${path}">${label}</a></li>`).join("")}</ul>`;

/** The town list, the comparison, the full record and sell-or-wait, by address. */
export function pepperPagesHtml({ rows, hub, today }: PepperBuild): Map<string, string> {
  const quotes = latestQuotes(rows, today), inLine = quotes.filter((quote) => quote.standing === "in_line"), page = (title: string, body: string) => `<main class="static-page"><h1>${title}</h1>${body}${links()}${sources([PEPPER_SOURCES.agmarknet])}</main>`;
  const districts = [...new Map(PEPPER_LISTED.map((place) => [place.district.en, place.district])).values()];
  const newest = [...rows].sort((a, b) => b.date.localeCompare(a.date) || b.modal - a.modal).slice(0, 40);
  return new Map([
    [PEPPER_TOWNS_PATH, page("ಊರಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ · Black pepper rates by town", districts.map((district) => `<h2>${escapeHtml(district.kn)} · ${escapeHtml(district.en)}</h2><ul>${PEPPER_LISTED.filter((place) => place.district.en === district.en).map((place) => {
      const own = quotes.filter((quote) => quote.market === place.market);
      return `<li><a href="${pepperTownPath(place.slug)}">${escapeHtml(place.kn)} · ${escapeHtml(place.en)}</a>${own.length ? `: ${own.map((quote) => kg(quote.modal)).join(" / ")}, ${dated(own[0].date)}` : ""}</li>`;
    }).join("")}</ul>`).join(""))],
    [`${PEPPER_PATH}/compare`, page("ಕಾಳುಮೆಣಸು ಧಾರಣೆ ಹೋಲಿಕೆ · Compare black pepper prices", both({ kn: "ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೊಂದುವ ಎಪಿಎಂಸಿಗಳ ಇತ್ತೀಚಿನ ದರ, ಹೆಚ್ಚಿನದು ಮೊದಲು.", en: "The latest price at each APMC in line with the reference price, dearest first." }) + `<h2>ಊರಿನ ಪ್ರಕಾರ ದರ · Price by town</h2>${quotesTable(inLine)}`)],
    [`${PEPPER_PATH}/prices`, page("ಕಾಳುಮೆಣಸು ದರ ಇತಿಹಾಸ, 2002 ರಿಂದ · Black pepper price history since 2002", both({ kn: `${hub.first} ರಿಂದ ಕರ್ನಾಟಕದ ಎಪಿಎಂಸಿಗಳ ${rows.length.toLocaleString("en-IN")} ವರದಿಗಳು, ಕೆ.ಜಿ.ಗೆ. ವರ್ಷದ ದರಗಳು ಶಿರಸಿ, ಸಿದ್ದಾಪುರ, ಯಲ್ಲಾಪುರ ಮತ್ತು ಸಾಗರ ಎಪಿಎಂಸಿಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ.`, en: `${rows.length.toLocaleString("en-IN")} reports from Karnataka's APMCs since ${hub.first}, per kg. The yearly figures are the median of Sirsi, Siddapur, Yellapur and Sagara APMCs.` })
      + `<h2>ವರ್ಷವಾರು ಕಾಳುಮೆಣಸು ದರ · Black pepper price by year</h2>${yearTable(hub.months, kg)}<h2>ಇತ್ತೀಚಿನ ವರದಿಗಳು · Latest reports</h2><table><thead><tr><th>ದಿನಾಂಕ · Date</th><th>ಎಪಿಎಂಸಿ · APMC</th><th>₹/ಕೆ.ಜಿ. · ₹/kg</th><th>ಕನಿಷ್ಠ – ಗರಿಷ್ಠ · Range</th></tr></thead><tbody>${newest.map((row) => { const name = pepperMarketName(row.market); return `<tr><td>${dated(row.date)}</td><td>${escapeHtml(name.kn)} · ${escapeHtml(name.en)}</td><td>${kg(row.modal)}</td><td>${kg(row.minimum)} – ${kg(row.maximum)}</td></tr>`; }).join("")}</tbody></table>`)],
    [`${PEPPER_PATH}/sell-or-wait`, `<main class="static-page">${sellHtml({ months: hub.months, today, format: kg, title: "ಕಾಳುಮೆಣಸು: ಈಗ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ? · Black pepper: sell now or wait?", note: { kn: "2002 ರಿಂದ ಶಿರಸಿ, ಸಿದ್ದಾಪುರ, ಯಲ್ಲಾಪುರ ಮತ್ತು ಸಾಗರ ಎಪಿಎಂಸಿಗಳ ತಿಂಗಳ ಮಧ್ಯಮ ದರದ ಆಧಾರದಲ್ಲಿ, ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ.", en: "From the monthly median of Sirsi, Siddapur, Yellapur and Sagara APMCs since 2002, per kg." } })}${links()}${sources([PEPPER_SOURCES.agmarknet])}</main>`],
  ]);
}

export function pepperHubHtml(build: PepperBuild) {
  const { rows, hub, today } = build;
  const reference = referenceOn(rows, today), quotes = latestQuotes(rows, today);
  const month = referenceChange(rows, today, 30), year = referenceChange(rows, today, 365);
  const inLine = quotes.filter((quote) => quote.standing === "in_line"), apart = quotes.filter((quote) => quote.standing !== "in_line");
  const change = (value: number | null, kn: string, en: string) => value === null ? "" : `<li>${kn} · ${en}: ${signed(value)}</li>`;
  return `<main class="static-page"><h1>ಇಂದಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ · Black pepper price today in Karnataka</h1>`
    + (reference ? `<p><strong>${kg(reference.price)}</strong> ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ (ಕ್ವಿಂಟಾಲ್‌ಗೆ ${quintal(reference.price)}) · per kg (${quintal(reference.price)} a quintal). ${dated(reference.newest)}.</p>`
      + both({ kn: "ಉಲ್ಲೇಖ ದರ: ಶಿರಸಿ, ಸಿದ್ದಾಪುರ, ಯಲ್ಲಾಪುರ ಮತ್ತು ಸಾಗರ ಎಪಿಎಂಸಿಗಳ ಇತ್ತೀಚಿನ ಮಾದರಿ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ.",
        en: "The reference price is the median of the latest modal prices at Sirsi, Siddapur, Yellapur and Sagara APMCs." })
      + `<ul>${change(month, "30 ದಿನಗಳಲ್ಲಿ", "over 30 days")}${change(year, "ಒಂದು ವರ್ಷದಲ್ಲಿ", "over a year")}</ul>` : "")
    + coopHtml(build)
    + (inLine.length ? `<h2>ಊರಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ · Black pepper rates by town</h2>${quotesTable(inLine)}` : "")
    + (apart.length ? `<h2>ಉಲ್ಲೇಖ ದರದಿಂದ ದೂರವಿರುವ ವರದಿಗಳು · Reports far from the reference price</h2>`
      + both({ kn: "ಈ ಎಪಿಎಂಸಿ ವರದಿಗಳು ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ 20% ಕ್ಕೂ ಹೆಚ್ಚು ಬೇರೆಯಾಗಿವೆ. ಇದನ್ನು ನಿಮ್ಮ ಮಾಲಿನ ಬೆಲೆ ಎಂದು ಭಾವಿಸಬೇಡಿ.",
        en: "These APMC reports are more than 20% away from the reference price. Do not take these as the price of your pepper." }) + quotesTable(apart) : "")
    + `<h2>ವರ್ಷವಾರು ಕಾಳುಮೆಣಸು ದರ · Black pepper price by year, per kg</h2><table><thead><tr><th>ವರ್ಷ · Year</th><th>ಸರಾಸರಿ · Average</th><th>ಕಡಿಮೆ ತಿಂಗಳು · Lowest month</th><th>ಹೆಚ್ಚು ತಿಂಗಳು · Highest month</th></tr></thead><tbody>`
    + yearly(hub.months).map((item) => `<tr><td>${item.year}</td><td>${kg(item.average)}</td><td>${kg(item.low)}</td><td>${kg(item.high)}</td></tr>`).join("") + `</tbody></table>`
    // Every town page, so one whose APMC has not reported this month is still linked from here.
    + `<h2>ಎಲ್ಲ ಊರುಗಳ ಕಾಳುಮೆಣಸು ಪುಟಗಳು · Black pepper pages for every town</h2><ul>${PEPPER_LISTED.map((place) => `<li><a href="${pepperTownPath(place.slug)}">${escapeHtml(place.kn)} · ${escapeHtml(place.en)}</a></li>`).join("")}</ul>`
    + links()
    + `${sources([PEPPER_SOURCES.agmarknet])}</main>`;
}

export function pepperTownHtml(build: PepperBuild, place: PepperPlace) {
  const town = build.towns.get(place.slug);
  const own = latestQuotes(build.rows, build.today).filter((quote) => quote.market === place.market);
  const reference = referenceOn(build.rows, build.today), record = town && recordSentence(place, town.record);
  const nearby = PEPPER_PLACES.filter((other) => other.district.en === place.district.en && other.slug !== place.slug);
  return `<main class="static-page"><h1>${escapeHtml(place.kn)} ಕಾಳುಮೆಣಸು ಧಾರಣೆ · ${escapeHtml(place.en)}${place.alias ? ` (${escapeHtml(place.alias)})` : ""} black pepper price</h1>`
    + `<p>${escapeHtml(place.district.kn)} ಜಿಲ್ಲೆ · ${escapeHtml(place.district.en)} district.</p>`
    + (own.length ? quotesTable(own) : both({ kn: "ಕಳೆದ 30 ದಿನಗಳಲ್ಲಿ ಈ ಎಪಿಎಂಸಿಯಿಂದ ಕಾಳುಮೆಣಸು ದರ ವರದಿಯಾಗಿಲ್ಲ.", en: "This APMC reported no black pepper price in the last 30 days." }))
    + (reference ? `<p>ಉಲ್ಲೇಖ ದರ · Reference price: <a href="${PEPPER_PATH}">${kg(reference.price)}/ಕೆ.ಜಿ. · kg</a>, ${dated(reference.newest)}.</p>` : "")
    + (record ? both(record) : "")
    + coopHtml(build, place.slug)
    + (town ? `<h2>${escapeHtml(place.kn)}: ವರ್ಷವಾರು ಕಾಳುಮೆಣಸು ದರ · ${escapeHtml(place.en)}: black pepper price by year, per kg</h2><table><thead><tr><th>ವರ್ಷ · Year</th><th>${escapeHtml(place.kn)} · ${escapeHtml(place.en)}</th><th>ಉಲ್ಲೇಖ ದರ · Reference</th></tr></thead><tbody>`
      + [...town.years].reverse().map(([year, price, ref]) => `<tr><td>${year}</td><td>${kg(price)}</td><td>${ref === null ? "—" : kg(ref)}</td></tr>`).join("") + `</tbody></table>` : "")
    + (nearby.length ? `<h2>ಹತ್ತಿರದ ಎಪಿಎಂಸಿಗಳು · Nearby APMCs</h2><ul>${nearby.map((other) => `<li><a href="${pepperTownPath(other.slug)}">${escapeHtml(other.kn)} · ${escapeHtml(other.en)}</a></li>`).join("")}</ul>` : "")
    + `${sources([PEPPER_SOURCES.agmarknet])}</main>`;
}

export function pepperGuideHtml() {
  const guide = PEPPER_GUIDE, table = guide.grades, production = guide.production;
  return `<main class="static-page"><h1>${escapeHtml(guide.title.kn)} · ${escapeHtml(guide.title.en)}</h1>${both(guide.intro)}${guideFigure(PEPPER_GUIDE_DATA.hero)}`
    + guide.sections.map((section, index) => `<h2>${escapeHtml(section.heading.kn)} · ${escapeHtml(section.heading.en)}</h2>${index === 1 ? guidePhotos(PEPPER_GUIDE_DATA).slice(1).map(guideFigure).join("") : ""}${section.points.map(both).join("")}${sources(section.sources)}`).join("")
    + `<h2>${escapeHtml(table.heading.kn)} · ${escapeHtml(table.heading.en)}</h2>${both(table.intro)}<table><thead><tr><th>${table.tiers.kn} · ${table.tiers.en}</th><th>${table.columns.cleaned.kn} · ${table.columns.cleaned.en}</th><th>${table.columns.uncleaned.kn} · ${table.columns.uncleaned.en}</th></tr></thead><tbody>`
    + PEPPER_GRADES.map((row) => `<tr><th scope="row">${escapeHtml(row.label.kn)} · ${escapeHtml(row.label.en)}</th><td>${row.cleaned.join(" / ")}</td><td>${row.uncleaned.join(" / ")}</td></tr>`).join("") + `</tbody></table>${both(table.note)}${sources([PEPPER_SOURCES.agmark])}`
    + `<h2>${escapeHtml(production.heading.kn)} · ${escapeHtml(production.heading.en)}</h2>${both(production.text)}<table><thead><tr>${Object.values(production.columns).map((column) => `<th>${column.kn} · ${column.en}</th>`).join("")}</tr></thead><tbody>`
    + PEPPER_PRODUCTION.rows.map((row) => `<tr><th scope="row">${row.state.kn} · ${row.state.en}</th><td>${row.hectares.toLocaleString("en-IN")}</td><td>${row.tonnes.toLocaleString("en-IN")}</td></tr>`).join("") + `</tbody></table>${sources([PEPPER_SOURCES.dasd])}`
    + `${links()}</main>`;
}

export const pepperQuestions = (build: PepperBuild): FaqItem[] => pepperFaq(build.rows, build.today, seasonSentence(build.hub.months), build.hub.coop);
export const pepperTownQuestions = (build: PepperBuild, place: PepperPlace): FaqItem[] => {
  const town = build.towns.get(place.slug);
  return town ? pepperTownFaq(place, build.rows, town, build.today) : [];
};

/** "24 ಡಿಸೆಂಬರ್: ಕೆ.ಜಿ.ಗೆ ₹691." in front of a page's Kannada description, when its newest report is recent. */
export function pepperLead(date: string, price: number, today: string) {
  const age = (Date.parse(today) - Date.parse(date)) / 86_400_000;
  return age > 4 ? "" : `${Number(date.slice(8))} ${MONTH_NAMES_KN[Number(date.slice(5, 7)) - 1]}: ಕೆ.ಜಿ.ಗೆ ${kg(price)}. `;
}
