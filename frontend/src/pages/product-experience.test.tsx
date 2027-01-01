import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_CATALOG } from "../../../shared/commodities";
import { HomePage } from "./HomePage";
import { MarketDataPage } from "./CooperativeMarketPage";
import { ComparePage } from "./ComparePage";
import { AppShell, searchablePath } from "../components/AppShell";
import { PricesPage } from "./PricesPage";
import { readPage, readPreset, readSort, withoutFilters, withParams } from "../services/priceFilters";
import { NotFoundPage } from "./NotFoundPage";
import { LanguageContext } from "../services/language";
import { SourceSlot } from "../components/SourceSlot";
import { VARIETIES } from "../services/varieties";
import { ForecastShowcase } from "../components/ForecastShowcase";
import { PriceOutlook } from "../components/PriceOutlook";
import { HoldOutcomeChart } from "../components/HoldOutcomeChart";
import { RollingNumber } from "../components/RollingNumber";
import { matchesSelectOption, SelectField, SelectPopover } from "../components/SelectPopover";
import { filterTownPlaces, TownPicker, townSearchHint } from "../components/TownPicker";
import { buildVarietySections, matchesVarietyQuery, VarietyPicker, varietySecondaryHint } from "../components/VarietyPicker";
import { resetMyTownMemory, setMyTown } from "../services/myTown";
import type { ModelEvaluation } from "../services/forecasting";
import { TSS_VARIETIES } from "../../../shared/tss-varieties";
import { Answer, AssistantPage, followUps, PriceDates, rateLabel } from "./AssistantPage";
import type { AssistantAnswer } from "../services/assistant";
import { AnalyticsPage } from "./AnalyticsPage";
import { OverviewPage } from "./OverviewPage";
import { HistoricalAnalyticsPage } from "./HistoricalAnalyticsPage";
import { DecisionToolsPage } from "./DecisionToolsPage";
import { IntelligencePage } from "./IntelligencePage";
import { IntelligenceSourceDetails } from "../components/IntelligenceSourceHealth";
import { QualityInspectionsPage } from "./QualityInspectionsPage";
import { SupplyPage } from "./SupplyPage";
import { ForecastsPage } from "./ForecastsPage";
import { ForecastEvaluationPage } from "./ForecastEvaluationPage";
import { WorkspacePage } from "./WorkspacePage";
import { DataQualityPage } from "./DataQualityPage";
import { SellOrHoldPage } from "./SellOrHoldPage";
import { chartPalette } from "../components/chartPalette";
import { shareMessage } from "../services/share";
import { marketSuggestion, matchSuggestions } from "../services/marketSuggestions";
import { readdirSync, readFileSync } from "node:fs";
import { fromFirstCapture, shortPeriod } from "./HistoricalAnalyticsPage";
import { MonthlySnapshot } from "./MonthlyTrendsPage";
import { anomalyEvents } from "../services/anomalies";
import { MONTH_NAMES_EN, MONTH_NAMES_KN } from "../../../shared/dates";
import { stagedSelling } from "../../../shared/hold-history";
import { runInNewContext } from "node:vm";
import { ImportsPanel } from "../components/ImportsPanel";
import { eventsBetween, MARKET_EVENTS } from "../services/market-events";
import { balancedColumns, MarketIndexPage, MarketPage } from "./MarketPage";
import { MARKET_PLACES, marketBySlug, marketRedirects, marketSlugAliases, townSearch } from "../services/markets";
import { freshestApmcRates } from "../services/apmcRates";
import { addPrice, buildTownHistory, monthRange, type DailyPrices } from "../services/townHistory";
import { datasetJsonLd, isWrittenForPath, marketSeo, seoPage, snippetFrom, varietyBySlug, varietyRedirects, webPageJsonLd, withSnippet } from "../services/seo-pages";

const state = vi.hoisted(() => ({
  cooperative: [] as object[],
  official: {} as object,
  comparison: [] as object[],
  cooperativePage: {} as object,
  intelligence: {} as object,
  supplyArrivals: undefined as object | undefined,
  language: "en" as "en" | "kn",
  branch: [] as object[],
  monthly: {} as Record<string, object>,
  sellOrHold: undefined as object | undefined,
  markets: { data: undefined } as object,
  townApmc: { data: undefined } as object,
  onThisDay: undefined as object[] | undefined,
  onThisDayKrama: undefined as object[] | undefined,
  krama: { data: undefined } as object,
}));

vi.mock("@tanstack/react-query", () => ({
  keepPreviousData: (previous: unknown) => previous,
  useMutation: () => ({ mutate: vi.fn(), reset: vi.fn(), isPending: false, data: undefined, error: null }),
  useQueryClient: () => ({ invalidateQueries: vi.fn(), removeQueries: vi.fn() }),
  // Market search suggestions load only after a search box is focused, which a static render never does.
  useQueries: ({ queries }: { queries: { queryKey: string[] }[] }) => queries[0]?.queryKey[0] === "market-suggestions" ? queries.map(() => ({ data: undefined }))
    : queries[0]?.queryKey[0] === "branch-latest" ? state.branch
    : queries[0]?.queryKey[0] === "on-this-day" ? state.onThisDay ?? queries.map(() => ({ data: undefined, isPending: true }))
    : queries[0]?.queryKey[0] === "on-this-day-krama" ? state.onThisDayKrama ?? queries.map(() => ({ data: undefined }))
    : state.cooperative,
  useQuery: ({ queryKey }: { queryKey: string[] }) => {
    if (queryKey[0] === "home-official-prices" || queryKey[0] === "market-apmc") return state.official;
    if (queryKey[0] === "market-krama") return state.krama;
    if (queryKey[0] === "varieties") return { data: ["Rashi"], isLoading: false };
    if (queryKey[0] === "markets") return state.markets;
    if (queryKey[0] === "home-town-apmc") return state.townApmc;
    if (queryKey[0] === "market-comparison") return { data: { data: state.comparison }, isLoading: false };
    if (queryKey[0] === "cooperative") return state.cooperativePage;
    if (queryKey[0] === "intelligence") return state.intelligence;
    if (queryKey[0] === "supply-arrivals" && state.supplyArrivals) return state.supplyArrivals;
    if (queryKey[0] === "sell-or-hold" && state.sellOrHold) return state.sellOrHold;
    if (queryKey[0] === "monthly-prices") return state.monthly[queryKey[1]] ?? { data: undefined, isLoading: false };
    // A real query is still loading until it has data, so pages never see "finished with no data" for these.
    if (queryKey[0] === "history") return { data: undefined, isLoading: true, isPending: true };
    return { data: undefined, isLoading: false };
  },
}));
vi.mock("../services/commodity", async (importOriginal) => ({
  ...await importOriginal<typeof import("../services/commodity")>(),
  useCommodity: () => ({ code: "arecanut", commodity: FALLBACK_CATALOG.commodities[0], catalog: FALLBACK_CATALOG, unit: "INR / QUINTAL" }),
}));
vi.mock("../components/LazyCharts", () => ({ LazyRangeChart: ({ rows }: { rows: { label: string }[] }) => <div>Same-date chart: {rows.map((row) => row.label).join(", ")}</div>,
  LazyTrackChart: ({ periods }: { periods: string[] }) => <div>Track chart: {periods.length} months</div>,
  LazyOutlookChart: ({ periods }: { periods: string[] }) => <div>Outlook chart: {periods.length} months</div> }));

const quote = {
  id: "official-1", market_id: "one", market_name: "Market One", district: "District",
  variety_name: "Rashi", grade: "Grade A", reporting_date: "2026-10-01",
  source_name: "AGMARKNET", modal_price: 51000, minimum_price: 50000, maximum_price: 52000,
};
const siddapur = { ...quote, market_name: "Siddapur APMC", district: "Uttara Kannada" };
const ready = (data: object) => ({ data, isPending: false, isError: false, refetch: vi.fn() });
const failed = { isPending: false, isError: true, error: new Error("offline"), refetch: vi.fn() };
const cooperativeQuote = (source: string, branch: string, variety: string) => ({
  id: source, source_key: source, branch, variety, reporting_date: "2026-10-01",
  average_price: 48000, minimum_price: 47000, maximum_price: 49000,
  source_url: "https://example.test/", unit_status: "source_confirmed", fetched_at: "2026-10-01T10:00:00Z",
});
const render = (node: React.ReactNode, path = "/") => renderToStaticMarkup(
  <LanguageContext.Provider value={{ language: state.language, setLanguage: () => undefined }}><MemoryRouter initialEntries={[path]}>{node}</MemoryRouter></LanguageContext.Provider>);

beforeEach(() => {
  state.cooperative = [failed, ready({ latest_by_branch: [], data: [] }), ready({ latest_by_branch: [], data: [] })];
  state.official = ready({ data: [siddapur] });
  state.krama = { data: undefined };
  state.onThisDayKrama = undefined;
  state.comparison = [];
  state.language = "en";
  state.branch = [];
  state.intelligence = { data: undefined, isLoading: true };
  state.supplyArrivals = undefined;
  state.sellOrHold = undefined;
  state.cooperativePage = ready({
    data: [], latest_by_branch: [], branches: [], varieties: [], series: [], counts: [], recent_fetches: [],
    publication: { awaiting_review_count: 2, blocked_reason: null, latest_archived_reporting_date: "2026-09-30" },
    last_fetch: { status: "succeeded", started_at: "2026-10-01T10:00:00Z" },
  });
});

describe("market experience", () => {
  it("starts in light on every device unless the reader has chosen dark", () => {
    const script = readFileSync("frontend/public/theme-init.js", "utf8");
    const initial = (saved: string | null, dark: boolean) => {
      const document = { documentElement: { dataset: { theme: "" } } };
      runInNewContext(script, { document, localStorage: { getItem: () => saved }, window: { matchMedia: () => ({ matches: dark }) }, console });
      return document.documentElement.dataset.theme;
    };
    expect(initial(null, true)).toBe("light");
    expect(initial(null, false)).toBe("light");
    expect(initial("light", true)).toBe("light");
    expect(initial("dark", false)).toBe("dark");
    expect(initial("invalid", true)).toBe("light");
    // The same early script marks that scripts run, which hides the plain copy written for search engines.
    const marked = { documentElement: { dataset: {} as Record<string, string> } };
    runInNewContext(script, { document: marked, localStorage: { getItem: () => null }, window: { matchMedia: () => ({ matches: false }) }, console });
    expect(marked.documentElement.dataset.js).toBe("on");
  });

  it("keeps chart series readable in both themes and escapes tooltip content", () => {
    const light = chartPalette("light"), dark = chartPalette("dark");
    expect(light.BRAND).toBe("#0b3d2e");
    expect(dark.BRAND).not.toBe(light.BRAND);
    const luminance = (hex: string) => {
      const channels = hex.match(/[a-f\d]{2}/gi)!.map((channel) => parseInt(channel, 16) / 255)
        .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const contrastOnWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);
    expect([...light.SERIES_COLORS, ...light.orderedRamp(10)].every((color) => contrastOnWhite(color) >= 3)).toBe(true);
    expect(dark.TOOLTIP.backgroundColor).toBe(dark.INK.surface);
    expect(dark.AXIS_LABEL.color).toBe(dark.INK[500]);
    expect(dark.tooltipHtml("<source>", [{ value: "<rate>" }])).toContain("&#60;source&#62;");
    expect(dark.tooltipHtml("<source>", [{ value: "<rate>" }])).not.toContain("<source>");
  });

  it.each(["production", "trade", "weather", "policy", "news"])("keeps operational controls off the %s customer page", (domain) => {
    state.intelligence = ready({ data: [], attempts: [{ id: "attempt", source_key: "test-source", status: "failed", started_at: "2026-10-01T10:00:00Z", error_message: "capture failed" }] });
    const html = render(<Routes><Route path="/intelligence/:domain" element={<IntelligencePage />} /></Routes>, `/intelligence/${domain}`);
    expect(html).toContain('<span class="label-full">Latest platform fetch</span><span class="label-short" aria-hidden="true">Latest fetch</span>');
    expect(html).toContain("No source records are available yet");
    expect(html).not.toContain("Recent capture attempts");
    expect(html).not.toContain("npm run refresh:intelligence");
    expect(html).not.toContain("reviewer token");
    expect(html).not.toContain("capture failed");
  });

  it.each(["production", "trade", "weather", "policy", "news"] as const)("retains %s capture history and refresh options in data quality", (domain) => {
    state.intelligence = ready({ data: [], attempts: [{ id: "attempt", source_key: "test-source", status: "failed", started_at: "2026-10-01T10:00:00Z", error_message: "capture failed" }] });
    const html = render(<IntelligenceSourceDetails domain={domain} />);
    expect(html).toContain("Recent capture attempts");
    expect(html).toContain("test-source");
    expect(html).toContain("capture failed");
    if (domain === "production" || domain === "trade") expect(html).toContain("npm run refresh:intelligence");
    else {
      expect(html).toContain("Source refresh reviewer token");
      expect(html).toContain(domain === "weather" ? "Refresh Sirsi weather" : "Refresh official releases");
    }
    expect(render(<DataQualityPage />)).toContain("Intelligence source health");
  });

  it("shows customer and operator copy in Kannada", () => {
    state.language = "kn";
    state.intelligence = ready({ data: [], attempts: [] });
    const customer = render(<Routes><Route path="/intelligence/:domain" element={<IntelligencePage />} /></Routes>, "/intelligence/weather");
    expect(customer).toContain("ಇನ್ನೂ ಯಾವುದೇ ಮೂಲ ದಾಖಲೆಗಳು ಲಭ್ಯವಿಲ್ಲ");
    expect(customer).not.toContain("ಮೂಲ ನವೀಕರಣ ಪರಿಶೀಲಕರ ಟೋಕನ್");
    expect(render(<DataQualityPage />)).toContain("ಮಾಹಿತಿ ಮೂಲಗಳ ಸ್ಥಿತಿ");
    expect(render(<IntelligenceSourceDetails domain="weather" />)).toContain("ಶಿರಸಿ ಹವಾಮಾನ ನವೀಕರಿಸಿ");
  });

  it("does not mistake an unavailable source history for an empty history", () => {
    state.intelligence = { data: undefined, isLoading: false, error: new Error("Source history unavailable"), refetch: vi.fn() };
    const html = render(<IntelligenceSourceDetails domain="weather" />);
    expect(html).toContain("Source history unavailable");
    expect(html).not.toContain("No attempts recorded.");
  });

  it.each([
    ["weather", ["Maximum (°C)", "Minimum (°C)", "Rain (mm)"]],
    ["production", ["Area (&#x27;000 ha)", "Production (&#x27;000 tonnes)", "Yield (kg/ha)"]],
    ["trade", ["Quantity (tonnes)", "Value (INR lakh)"]],
  ])("aligns numeric %s record headers with numeric data", (domain, numericHeaders) => {
    state.intelligence = ready({ data: [{ capture_id: "one", source_key: "test", source_url: "https://example.test", fetched_at: "2026-10-01T10:00:00Z", publication_period: null, content_hash: "hash", ...(domain === "weather"
      ? { date: "2026-10-01", kind: "recent_model", temperature_max_c: 30, temperature_min_c: 19, precipitation_mm: 0, grid_latitude: 14, grid_longitude: 74, elevation_m: 500 }
      : domain === "production"
        ? { geography: "Karnataka", period: "2026", estimate_status: "final", area_thousand_hectares: 1, production_thousand_tonnes: 2, yield_kg_hectare: 3 }
        : { partner: "India", period: "2026", direction: "Import", quantity_tonnes: 1, value_inr_lakh: 2 }) }], attempts: [] });
    const html = render(<Routes><Route path="/intelligence/:domain" element={<IntelligencePage />} /></Routes>, `/intelligence/${domain}`);
    for (const header of numericHeaders) expect(html).toContain(`class="numeric">${header}</th>`);
    expect(html).toContain('class="evidence-column"');
  });

  it("allows bulletin titles and source evidence to wrap independently", () => {
    state.intelligence = ready({ data: [{ capture_id: "one", source_key: "pib", source_url: "https://example.test", fetched_at: "2026-10-01T10:00:00Z", publication_period: "2026-10-01", content_hash: "hash", release_id: "1", title: "A lengthy official policy release", published_on: "2026-10-01", is_policy: 1 }], attempts: [] });
    const html = render(<Routes><Route path="/intelligence/:domain" element={<IntelligencePage />} /></Routes>, "/intelligence/policy");
    expect(html).toContain('class="bulletin-table"');
    expect(html).toContain('class="bulletin-title"');
    expect(html).toContain('class="evidence-column"');
    expect(html).toContain("A lengthy official policy release");
  });

  it("reports a failed cooperative separately while showing dated official modal prices", () => {
    const html = render(<HomePage />);
    expect(html).toContain("Could not load the rates");
    expect(html).toContain("Siddapur APMC");
    expect(html).toContain("Grade A");
    expect(html).toContain("AGMARKNET");
    expect(html).toContain("modal price, ₹/quintal");
    expect(html).toContain('href="/prices?feed=official"');
    expect(html).toContain('href="/prices?feed=mamcos&amp;variety=RASHI%20EDI"');
    expect(html).toContain('href="/prices?feed=tss&amp;variety=RASHI"');
    expect(html).toContain('href="/prices?feed=tumcos"');
  });

  it("shows all successful feeds separately with their own dates and price bases", () => {
    state.cooperative = [
      ready({ latest_by_branch: [cooperativeQuote("mamcos", "Sagara", "RASHI EDI")], data: [] }),
      ready({ latest_by_branch: [cooperativeQuote("tss", "Sirsi", "RASHI")], data: [] }),
      ready({ latest_by_branch: [cooperativeQuote("tumcos", "Channagiri", "areca")], data: [] }),
    ];
    const html = render(<HomePage />);
    expect(html).toContain("Sagara");
    expect(html).toContain("Sirsi");
    expect(html).toContain("Channagiri");
    expect(html).toContain("Siddapur APMC");
    expect(html).toContain("average per quintal");
    expect(html).toContain("modal price, ₹/quintal");
    expect(html).toContain("1 Oct 2026");
    expect(html).not.toContain("Could not load the rates");
  });

  it("offers a share button on each card that has rates, and none on an empty one", () => {
    state.cooperative = [
      ready({ latest_by_branch: [cooperativeQuote("mamcos", "Sagara", "RASHI EDI")], data: [] }),
      ready({ latest_by_branch: [], data: [] }),
      ready({ latest_by_branch: [cooperativeQuote("tumcos", "Channagiri", "areca")], data: [] }),
    ];
    state.official = ready({ data: [] });
    const html = render(<HomePage />);
    expect(html).toContain('aria-label="Share MAMCOS rates"');
    expect(html).toContain('aria-label="Share TUMCOS rates"');
    expect(html).not.toContain('aria-label="Share TSS rates"');
    expect(html).not.toContain('aria-label="Share APMC rates"');
  });

  it("builds a short chat message with the report date, basis and a link back", () => {
    const lines = Array.from({ length: 10 }, (_, index) => ({ place: `Branch ${index + 1}`, price: `₹${48000 + index}` }));
    const text = shareMessage({ title: "Rashi arecanut rates · MAMCOS", date: "Report: 1 Oct 2026", lines, more: (count) => `…and ${count} more`, note: "Average rate per quintal.", url: "https://example.test/?v=rashi" });
    expect(text.split("\n")[0]).toBe("*Rashi arecanut rates · MAMCOS*");
    expect(text).toContain("Report: 1 Oct 2026");
    expect(text).toContain("• Branch 8: ₹48007");
    expect(text).not.toContain("Branch 9:");
    expect(text).toContain("…and 2 more");
    expect(text.split("\n").at(-1)).toBe("ಅಡಿಕೆ ನಾಡಿಯಲ್ಲಿ ದಿನದ ಅಡಿಕೆ ಧಾರಣೆ ನೋಡಿ: https://example.test/?v=rashi");
    expect(shareMessage({ title: "APMC", lines: [{ place: "Market One", price: "₹100", date: "2 Oct 2026" }], more: String, note: "", url: "u" })).toContain("• Market One: ₹100 (2 Oct 2026)");
  });

  it("distinguishes an empty official feed from a failed feed", () => {
    state.official = ready({ data: [] });
    expect(render(<HomePage />)).toContain("No verified APMC prices are available yet.");
    state.official = failed;
    expect(render(<HomePage />)).not.toContain("No verified APMC prices are available yet.");
  });

  it("does not describe a paused initial request as an empty feed", () => {
    state.official = { isPending: true, isError: false };
    const html = render(<HomePage />);
    expect(html).toContain("Loading rates");
    expect(html).toContain('class="skeleton-rows"');
    expect(html).not.toContain("No verified APMC prices are available yet.");
  });

  it("keeps the official feed selectable even when it has no published prices", () => {
    const html = render(<MarketDataPage official={<><SourceSlot /><p>Official empty state</p></>} />, "/prices?feed=official");
    expect(html).toContain("Official empty state");
    expect(html).toContain('value="official"');
  });

  it.each(["official", "mamcos", "tss", "tumcos"])("clears search without losing %s feed or URL context", (feed) => {
    const original = new URLSearchParams(`feed=${feed}&commodity=arecanut&variety=RASHI&search=Sirsi&view=table`);
    const result = withParams(original, { search: null });
    expect(result.toString()).toBe(`feed=${feed}&commodity=arecanut&variety=RASHI&view=table`);
    expect(original.get("search")).toBe("Sirsi");
  });

  it("keeps the essential official filters visible and places advanced filters in a disclosure", () => {
    const html = render(<PricesPage />, "/prices?feed=official");
    expect(html).toContain("Variety (exact)");
    expect(html).toContain("More filters");
    expect(html).toContain("Reporting period");
    expect(html).toContain("Export all matching");
  });

  it("shows links to each independent price section on the homepage", () => {
    const html = render(<HomePage />);
    for (const source of ["mamcos", "tss", "tumcos", "official"]) {
      expect(html).toContain(`href="#rates-${source}"`);
      expect(html).toContain(`id="rates-${source}"`);
    }
  });

  it("organizes source quotations by price type and keeps exact cooperative labels visible in Kannada", () => {
    state.language = "kn";
    state.cooperative = [
      ready({ latest_by_branch: [cooperativeQuote("mamcos", "Sagara", "RASHI EDI")], data: [] }),
      ready({ latest_by_branch: [cooperativeQuote("tss", "Sirsi", "RASHI")], data: [] }),
      ready({ latest_by_branch: [cooperativeQuote("tumcos", "Channagiri", "areca")], data: [] }),
    ];
    const html = render(<HomePage />);
    expect(html).toContain("ಸಹಕಾರಿ ಶಾಖೆಗಳ ದರಗಳು");
    expect(html).toContain("ಇತರ ಮಾರುಕಟ್ಟೆ ದರಗಳು");
    expect(html).toContain("ಇತ್ತೀಚಿನ ಸಹಕಾರಿ ವರದಿ");
    expect(html).toContain("RASHI EDI");
    // Units are not caveated: TSS and TUMCOS rates are shown per quintal like every other source.
    expect(html).not.toContain("ಘಟಕ ಊಹಿಸಲಾಗಿದೆ");
    expect(html).toContain("AGMARKNET");
    expect(html.indexOf('id="rates-tumcos"')).toBeGreaterThan(html.indexOf('id="other-prices-heading"'));
    expect(html.indexOf('id="rates-official"')).toBeGreaterThan(html.indexOf('id="other-prices-heading"'));
  });

  it("distinguishes retrieved data awaiting review from published observations", () => {
    const html = render(<MarketDataPage official={<p>Official</p>} />, "/prices?feed=tss");
    expect(html).toContain("Source supported");
    expect(html).toContain("Last retrieval: succeeded");
    expect(html).toContain("2 awaiting review across this source and commodity");
    expect(html).toContain("No published observations in this selection");
    expect(html).toContain("Latest archived reporting date: 30 Sep 2026");
  });

  it("does not rank or draw cross-date bars in latest quotations", () => {
    state.comparison = [quote, { ...quote, id: "official-2", market_id: "two", market_name: "Market Two", reporting_date: "2026-09-30", modal_price: 53000 }];
    const html = render(<ComparePage />, "/compare?feed=official");
    expect(html).toContain("Reporting dates vary by market");
    expect(html).toContain("Market One");
    expect(html).toContain("Market Two");
    expect(html).not.toContain("comparison-bar-track");
    expect(html).not.toContain('class="rank"');
    expect(html).not.toContain("Sort by price");
    expect(html).toContain("Modal price · INR / quintal");
    expect(html).toContain("Same-date chart: Market One");
    expect(html).not.toContain("Same-date chart: Market One, Market Two");
  });

  it("suggests markets by start of name first, and finds Kannada names and other spellings", () => {
    const items = [
      marketSuggestion("mamcos", "SHIVAMOGGA"), marketSuggestion("mamcos", "SAGARA"), marketSuggestion("tss", "SIRSI"),
      marketSuggestion("mamcos", "THIRTHAHALLI"), marketSuggestion("official", "Siddapur APMC", { marketId: "m1", district: "Uttara Kannada" }),
      marketSuggestion("mamcos", "KOPPA"),
    ];
    const names = (query: string) => matchSuggestions(items, query).map((item) => item.name);
    expect(names("s")).toEqual(["SAGARA", "SHIVAMOGGA", "Siddapur APMC", "SIRSI"]);
    expect(names("shimoga")).toEqual(["SHIVAMOGGA"]);
    expect(names("ಶಿವ")).toEqual(["SHIVAMOGGA"]);
    expect(names("tirtha")).toEqual(["THIRTHAHALLI"]);
    expect(names("apmc")).toEqual(["Siddapur APMC"]);
    expect(names("uttara")).toEqual(["Siddapur APMC"]);
    expect(names("  ")).toEqual([]);
    const tumakuru = [marketSuggestion("official", "Tumakuru APMC", { marketId: "m2", district: "Tumakuru" }), marketSuggestion("official", "Shimoga APMC", { marketId: "m3" })];
    const spelt = (query: string) => matchSuggestions(tumakuru, query).map((item) => item.name);
    expect(spelt("tumkur")).toEqual(["Tumakuru APMC"]);
    expect(spelt("tumakur")).toEqual(["Tumakuru APMC"]);
    expect(spelt("ತುಮಕೂರು")).toEqual(["Tumakuru APMC"]);
    // AGMARKNET still says Shimoga; the town is Shivamogga in any spelling.
    expect(spelt("shivamogga")).toEqual(["Shimoga APMC"]);
    expect(spelt("ಶಿವಮೊಗ್ಗ")).toEqual(["Shimoga APMC"]);
    expect(matchSuggestions(Array.from({ length: 20 }, (_, i) => marketSuggestion("official", `Sa ${i}`, { marketId: String(i) })), "sa")).toHaveLength(8);
  });

  it("links every page's footer to WhatsApp for reporting a wrong price, with the page address in the message", () => {
    const html = render(<AppShell />);
    expect(html).toContain("Spotted a wrong price or a missing market?");
    expect(html).toContain('href="https://wa.me/918660862841?text=');
    expect(html).toContain(encodeURIComponent("Page: /"));
  });

  it("gives the contact email in every page's footer, for reports and in the contact block", () => {
    const html = render(<AppShell />);
    expect(html).toContain(`href="mailto:contact@adikenaadi.com?subject=${encodeURIComponent("Wrong price or missing market")}&amp;body=`);
    expect(html).toContain('href="mailto:contact@adikenaadi.com"');
    expect(html).toContain(">contact@adikenaadi.com</span>");
    expect(html).toContain("All rights reserved.");
  });

  it("offers Rashi, Chali and Sippe gotu as picture pills and a custom combobox popover for More varieties", () => {
    const html = render(<HomePage />);
    const cards = html.slice(html.indexOf('class="variety-cards"'), html.indexOf('class="variety-phone"'));
    expect(cards).toContain('aria-labelledby="home-variety-label"');
    expect([...cards.matchAll(/class="variety-card-name">([^<]+)</g)].map((match) => match[1])).toEqual(["Rashi", "Chali", "Sippe gotu"]);
    expect(cards).toMatch(/aria-pressed="true"><span class="variety-card-photo"><img src="[^"]*rashi[^"]*\.webp"/);
    expect(cards).not.toContain("<select");
    expect(cards).toContain('class="variety-more-face" aria-label="More varieties" aria-haspopup="dialog" aria-expanded="false"');

    const openHtml = render(<VarietyPicker mode="more" selected={VARIETIES[0]} onSelect={() => undefined} moreLabel="More varieties" labelledBy="home-variety-label" defaultOpen />);
    expect(openHtml).toContain('role="combobox"');
    expect(openHtml).toContain('role="listbox"');
    expect([...openHtml.matchAll(/class="variety-section-head"[^>]*><span>([^<]+)<\/span>/g)].map((m) => m[1]))
      .toEqual(["Rashi types", "Chali types", "Bette and gotu", "Other grades", "Fresh (undried)"]);
    expect(openHtml).toContain('<span class="variety-option-name">New Rashi</span>');
    expect(openHtml).toContain('<span class="variety-option-name">Bette</span>');
    expect(openHtml).toContain('<span data-source="mamcos">MAMCOS</span>');
  });

  it("gives phones one custom variety picker that starts on Rashi and pins everyday varieties first", () => {
    const html = render(<HomePage />);
    const phone = html.slice(html.indexOf('class="variety-phone"'), html.indexOf('class="home-variety home-town"'));
    expect(phone).toContain('aria-labelledby="home-variety-label');
    expect(phone).toContain('<span id=');
    expect(phone).toContain('class="variety-phone-name">Rashi</span>');
    expect(phone).not.toContain("<select");

    const openPhone = render(<VarietyPicker mode="all" selected={VARIETIES[0]} onSelect={() => undefined} moreLabel="More varieties" labelledBy="home-variety-label" defaultOpen />);
    expect(openPhone).toContain("Everyday varieties");
    expect(openPhone).toMatch(/role="option"[^>]*aria-selected="true"[^>]*>[\s\S]*?<span class="variety-option-name">Rashi<\/span>/);
  });

  it("filters varieties across Kannada, English, cooperative trade codes and category buckets", () => {
    const kempuGotu = VARIETIES.find((item) => item.key === "kempu-gotu")!;
    const secondChali = VARIETIES.find((item) => item.key === "second-chali")!;
    const gorabalu = VARIETIES.find((item) => item.key === "gorabalu")!;
    expect(matchesVarietyQuery(kempuGotu, "kg")).toBe(true);
    expect(matchesVarietyQuery(kempuGotu, "ಕೆಂ")).toBe(true);
    expect(matchesVarietyQuery(secondChali, "11 chali")).toBe(true);
    expect(matchesVarietyQuery(gorabalu, "mamcos")).toBe(true);
    expect(varietySecondaryHint(kempuGotu, "kn", "")).toBe("K.G.");
    expect(varietySecondaryHint(gorabalu, "kn", "gorabalu")).toBe("Gorabalu");

    const betteOnly = buildVarietySections({ mode: "more", language: "kn", query: "", bucket: "bette" });
    expect(betteOnly.map((section) => section.key)).toEqual(["bette"]);
    // Typing in "more" mode also surfaces matching everyday varieties so search is never incomplete.
    const searched = buildVarietySections({ mode: "more", language: "en", query: "rashi", bucket: "bette" });
    expect(searched.flatMap((section) => section.items.map((item) => item.key))).toContain("rashi");
  });

  it("summarises yearly imports from the published total, with the change and largest sources", () => {
    const trade = (period: string, partner: string, quantity_tonnes: number | null) => ({ period, partner, quantity_tonnes, direction: "Import", value_inr_lakh: null, source_url: "https://dasd.example/imports.pdf" });
    state.intelligence = ready({ data: [
      trade("2023-24", "All partners (including others)", 39443), trade("2024-25", "All partners (including others)", 42174),
      trade("2024-25", "Bangladesh", 12155), trade("2024-25", "Indonesia", 11590), trade("2024-25", "Sri Lanka", 8354), trade("2024-25", "UAE", 390), trade("2024-25", "Bhutan", null),
    ], attempts: [] });
    const html = render(<ImportsPanel />);
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toContain("42,174 tonnes in 2024-25 +7% on 2023-24");
    // Each year on one axis, with its change on the year before (the first year has none).
    expect(text).toContain("39k 39,443 tonnes");
    expect(text).toContain("42k 42,174 tonnes");
    expect(html).toContain('class="imports-yoy"><span class="hold-up">+7%</span> YoY');
    // The three largest sources in order, with their share of the total; the rest are "Others".
    expect(text).toContain("Largest sources (2024-25) Bangladesh 12,155 tonnes 29% Indonesia 11,590 tonnes 27% Sri Lanka 8,354 tonnes 20%");
    expect(text).toContain("Others 24%");
    expect(html).toContain('href="https://dasd.example/imports.pdf"');
  });

  it("shows nothing about imports when no total is published", () => {
    state.intelligence = ready({ data: [], attempts: [] });
    expect(render(<ImportsPanel />)).toBe("");
  });

  it("keeps market events dated, sourced and in order, and picks only those inside a chart's range", () => {
    expect(MARKET_EVENTS.every((event, index) => /^\d{4}-\d{2}-\d{2}$/.test(event.date) && event.source.url.startsWith("https://") && event.en && event.kn
      && (index === 0 || MARKET_EVENTS[index - 1].date < event.date))).toBe(true);
    expect(eventsBetween("2025-01-01", "2025-12-31").map((event) => event.date)).toEqual(["2025-10-15"]);
  });

  it("lets Monthly trends pick a year from a themed popover instead of the browser's month input", () => {
    const html = render(<HistoricalAnalyticsPage />, "/monthly-trends");
    expect(html).not.toContain('type="month"');
    expect(html).not.toContain("<select");
    const from = html.slice(html.indexOf('aria-label="From month"'));
    expect(from).toMatch(/aria-label="From month: year"[^>]*aria-haspopup="dialog"/);
    expect(from).toContain('<span id=');
    expect(from).toContain('class="select-trigger-text">2021</span>');

    // Options < 8 omit the search box; options >= 8 automatically include a combobox search box.
    const compactOpen = render(
      <SelectField
        label="Source"
        value="mamcos"
        onChange={() => undefined}
        defaultOpen
        options={[
          { value: "mamcos", label: "Cooperative branch averages", sourceBadge: { key: "mamcos", text: "MAMCOS" } },
          { value: "tss", label: "Tender averages", sourceBadge: { key: "tss", text: "TSS" } },
        ]}
      />,
    );
    expect(compactOpen).not.toContain('role="combobox"');
    expect(compactOpen).toContain('<span data-source="mamcos">MAMCOS</span>');

    const searchableOpen = render(
      <SelectPopover
        ariaLabel="From month: year"
        value="2021"
        onChange={() => undefined}
        defaultOpen
        options={Array.from({ length: 17 }, (_, idx) => ({ value: String(2026 - idx), label: String(2026 - idx) }))}
      />,
    );
    expect(searchableOpen).toContain('role="combobox"');
    expect(searchableOpen).toMatch(/role="option"[^>]*aria-selected="true"[^>]*>[\s\S]*?<span class="variety-option-name">2021<\/span>/);
    expect(searchableOpen).toContain('<span class="variety-option-name">2010</span>');
    expect(matchesSelectOption({ value: "sagara", label: "Sagar APMC", keywords: ["Shivamogga"] }, "Markets", "shivamogga sagar")).toBe(true);
  });

  it("offers a menu collapse button that starts expanded", () => {
    const html = render(<AppShell />);
    expect(html).toMatch(/class="app-shell( app-shell-tabs)?"/);
    expect(html).toContain('class="icon-button sidebar-collapse"');
    expect(html).toContain('aria-label="Collapse menu"');
    expect(html).toContain('class="brand-collapsed-icon"');
  });

  it("keeps advanced routes in a disclosure and displays both navigation languages", () => {
    const english = render(<AppShell />);
    expect(english).toContain('aria-label="Areca Pulse · Market Intelligence"');
    expect(english).toContain('class="brand-icon"');
    expect(english).toContain("Market Intelligence");
    expect(english).toContain("Areca Pulse · Market Intelligence");
    expect(english).not.toContain("Arecanut Intelligence");
    expect(english).toContain("Explore prices");
    expect(english).toContain("More tools");
    expect(english).toContain('href="/monthly-trends"');
    // Internal pages stay reachable by address but are out of the menu, and Historical analytics is part of Monthly trends.
    for (const hidden of ['href="/data-quality"', 'href="/workspace"', 'href="/history"']) expect(english).not.toContain(hidden);
    expect(english).toContain("<details");
    state.language = "kn";
    const kannada = render(<AppShell />);
    expect(kannada).toContain("ಮಾರುಕಟ್ಟೆ ದರಗಳು");
    expect(kannada).toContain("ಹೆಚ್ಚಿನ ಸಾಧನಗಳು");
    expect(render(<HomePage />)).toContain("ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆ ದರಗಳು");
  });

  it("keeps price filters in the URL and resets them without losing feed, commodity or context", () => {
    const params = new URLSearchParams("feed=official&commodity=arecanut&variety=Rashi&search=Sirsi&district=Shivamogga&from=2026-01-01&period=custom&sort=modal_price&dir=asc&page=3");
    expect(withoutFilters(params).toString()).toBe("feed=official&commodity=arecanut&variety=Rashi");
    expect(withoutFilters(params, ["variety"]).toString()).toBe("feed=official&commodity=arecanut");
    expect(withParams(params, { page: null, district: "", grade: "A" }).get("page")).toBeNull();
    expect(withParams(params, { district: "" }).has("district")).toBe(false);
    expect(withParams(params, { grade: "A" }).get("grade")).toBe("A");
    expect(readPage(params)).toBe(2);
    expect(readPage(new URLSearchParams("page=-4"))).toBe(0);
    expect(readPage(new URLSearchParams("page=abc"))).toBe(0);
    const fallback = { key: "reporting_date", direction: "desc" } as const;
    expect(readSort(params, ["reporting_date", "modal_price"] as const, fallback)).toEqual({ key: "modal_price", direction: "asc" });
    expect(readSort(new URLSearchParams("sort=injected"), ["reporting_date"] as const, fallback)).toEqual(fallback);
    expect(readPreset(params)).toBe("custom");
    expect(readPreset(new URLSearchParams("period=30d"))).toBe("30d");
    expect(readPreset(new URLSearchParams("period=bogus"))).toBe("all");
  });

  it("restores official price filters from a shared link and has its own search box", () => {
    const html = render(<PricesPage />, "/prices?feed=official&search=Sirsi&district=Shivamogga");
    expect(html).toContain("Search market, district or variety");
    expect(html).toContain('value="Sirsi"');
    expect(html).toContain("More filters · active");
    expect(html).toContain("Clear all filters");
  });

  it("restores cooperative branch filters from the URL", () => {
    state.cooperativePage = ready({
      data: [cooperativeQuote("mamcos", "Sagara", "RASHI EDI"), { ...cooperativeQuote("mamcos", "Sirsi", "RASHI EDI"), id: "two" }],
      latest_by_branch: [], branches: ["Sagara", "Sirsi"], varieties: ["RASHI EDI"], variety: "RASHI EDI", series: [], counts: [], recent_fetches: [],
      publication: { awaiting_review_count: 0, blocked_reason: null, latest_archived_reporting_date: null },
      last_fetch: null, latest_reporting_date: "2026-10-01",
    });
    const html = render(<MarketDataPage official={<p>Official</p>} />, "/prices?feed=mamcos&branch=Sirsi");
    expect(html).toContain("1 matching observation");
    expect(html).toContain('<td class="table-market">Sirsi</td>');
    expect(html).not.toContain('<td class="table-market">Sagara</td>');
  });

  it("shows a not-found page for unknown addresses instead of silently going home", () => {
    const shell = render(<AppShell />, "/no-such-page");
    expect(shell).toContain("Page not found");
    expect(render(<NotFoundPage />, "/no-such-page")).toContain("There is no page at /no-such-page");
    state.language = "kn";
    expect(render(<NotFoundPage />, "/no-such-page")).toContain("ಪುಟ ಸಿಗಲಿಲ್ಲ");
  });

  it("shows the shell in Kannada on every page and hides the duplicate search on the prices page", () => {
    state.language = "kn";
    const prices = render(<AppShell />, "/prices");
    expect(prices).not.toContain('lang="en"><div');
    expect(prices).not.toContain('role="search"');
    expect(prices).toContain("ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ");
    expect(render(<AppShell />, "/analytics")).toContain('role="search"');
  });

  it("keeps language and theme preferences together after page-specific header controls", () => {
    for (const language of ["en", "kn"] as const) {
      state.language = language;
      for (const path of ["/", "/prices", "/analytics", "/sell-or-hold"]) {
        const html = render(<AppShell />, path);
        const preferences = html.indexOf('class="topbar-preferences"');
        expect(preferences).toBeGreaterThan(-1);
        expect(html.indexOf('class="language-toggle"', preferences)).toBeGreaterThan(preferences);
        expect(html.indexOf("theme-toggle", preferences)).toBeGreaterThan(preferences);
        if (path === "/prices" || path === "/analytics") {
          expect(html.indexOf('class="topbar-tools"')).toBeLessThan(preferences);
          // The crop is chosen in one place, the crop menu, not in the market tools too.
          expect(html).toContain('class="crop-menu"');
          expect(html).not.toContain('class="commodity-select"');
        } else {
          expect(html).not.toContain('class="topbar-tools"');
        }
      }
    }
  });

  it("answers in the site language by default", () => {
    state.language = "kn";
    expect(render(<AssistantPage />, "/assistant")).toMatch(/<option value="kn"[^>]*selected="">/);
    state.language = "en";
    expect(render(<AssistantPage />, "/assistant")).toMatch(/<option value="en"[^>]*selected="">/);
  });

  it("lays the home price cards out in one grid with the comparison note after it", () => {
    const html = render(<HomePage />);
    expect(html).toContain('class="rate-grid');
    const grid = html.slice(html.indexOf('class="rate-grid'));
    for (const source of ["mamcos", "tss", "tumcos", "official"]) expect(grid).toContain(`id="rates-${source}"`);
    expect(html.indexOf("rates-official")).toBeLessThan(html.indexOf("compare rates directly"));
  });

  it("keeps methodology collapsed and drops repeated banner text on cooperative pages", () => {
    const html = render(<MarketDataPage official={<p>Official</p>} />, "/analytics?feed=tss");
    expect(html).toContain('<details class="about-data">');
    expect(html).toContain("TSS tender averages · ₹/quintal · not APMC modal prices");
    expect(html).not.toContain("unit assumed");
    expect(html).not.toContain('class="eyebrow"');
    expect(html).not.toContain("Supported sources are listed even when no prices are published");
    expect(html).not.toContain("No variety aliases are merged.");
  });

  it("only lists TSS labels the importer captures, and keeps fresh nut apart from dried grades", () => {
    const captured = new Set<string>(TSS_VARIETIES);
    for (const variety of VARIETIES) for (const label of variety.labels.tss ?? []) expect(captured.has(label), label).toBe(true);
    expect(VARIETIES.find((item) => item.key === "new-rashi")?.labels.tss).toEqual(["NEW RASHI"]);
    expect(VARIETIES.filter((item) => item.labels.tss?.includes("FRESH RED ARECANUT")).map((item) => item.key)).toEqual(["fresh-red"]);
    // Every fresh lot is its own variety in the fresh group, so no fresh price is ever read as a dried grade's.
    const fresh = ["FRESH RED ARECANUT", "FRESH GREEN ARECANUT", "GREEN RAW ARECA", "FRESH SIPPE ARECA", "FRESH KOLE RAW"];
    expect(VARIETIES.filter((item) => item.group === "fresh").map((item) => item.labels.tss)).toEqual(fresh.map((label) => [label]));
  });

  it("shows only the cooperatives that publish a variety and names the others in one line", () => {
    // Churu is published by TSS and TMS Sirsi, one query each, in that order.
    state.cooperative = [ready({ latest_by_branch: [cooperativeQuote("tss", "Sirsi", "CHURU")], data: [] }), ready({ latest_by_branch: [], data: [] })];
    const html = render(<HomePage />, "/?v=churu");
    expect(html).toContain('id="rates-tss"');
    expect(html).toContain('id="rates-tms"');
    expect(html).not.toContain('id="rates-mamcos"');
    expect(html).not.toContain('id="rates-tumcos"');
    expect(html).toContain("MAMCOS does not publish this variety.");
    expect(html).toContain('href="/prices?feed=tss&amp;variety=CHURU"');
    expect(html).toContain('class="variety-more variety-more-active"');
  });

  it("explains that fresh red arecanut is undried nut", () => {
    state.cooperative = [ready({ latest_by_branch: [], data: [] }), ready({ latest_by_branch: [], data: [] })];
    expect(render(<HomePage />, "/?v=fresh-red")).toContain("Fresh, undried nuts");
  });

  it.each([
    ["/", () => <HomePage />], ["/sell-or-hold", () => <SellOrHoldPage />], ["/prices", () => <PricesPage />], ["/overview", () => <OverviewPage />],
    ["/analytics", () => <AnalyticsPage />], ["/compare", () => <ComparePage />], ["/prices?feed=mamcos", () => <MarketDataPage official={<p />} />],
    ["/monthly-trends", () => <HistoricalAnalyticsPage />], ["/decision-tools", () => <DecisionToolsPage />],
    ["/intelligence/production", () => <IntelligencePage />], ["/intelligence/quality", () => <QualityInspectionsPage />], ["/supply", () => <SupplyPage />],
    ["/forecasts", () => <ForecastsPage />], ["/forecasts/evaluation", () => <ForecastEvaluationPage />], ["/assistant", () => <AssistantPage />],
    ["/workspace", () => <WorkspacePage />], ["/data-quality", () => <DataQualityPage />], ["/no-such-page", () => <NotFoundPage />],
  ] as [string, () => React.ReactNode][])("renders %s in Kannada", (path, page) => {
    state.language = "kn";
    state.cooperative = [ready({ latest_by_branch: [], data: [] }), ready({ latest_by_branch: [], data: [] }), ready({ latest_by_branch: [], data: [] })];
    const html = render(page(), path);
    const heading = /<h1[^>]*>(.*?)<\/h1>/.exec(html)?.[1] ?? "";
    expect(heading, `${path} heading`).toMatch(/[\u0C80-\u0CFF]/);
  });

  it("shows the traded columns in market arrivals only when a row has a traded quantity", () => {
    const bucket = (measure: "arrival" | "traded", quantity: number) => ({ measure, bucket: "2026-10", first_date: "2026-10-01", last_date: "2026-10-31",
      quantity_tonnes: quantity, records: 10, unknown_unit_records: 0, markets_reporting: 5, reporting_days: 31 });
    const arrivals = (traded: object[]) => ({ data: {
      state: "Karnataka", granularity: "monthly", requested_range: { from: "2026-10-01", to: "2026-10-31" }, reporting_period: { from: "2026-10-01", to: "2026-10-31" },
      unit: "tonnes", measures: { arrival: [bucket("arrival", 36613.8)], traded }, markets: [],
      sources: [{ id: "k", source_key: "krama_arrivals", source_name: "KRAMA daily arrivals", source_url: null, file_name: null, imported_at: "2026-11-18T01:47:38Z", authorization_note: "" }],
      forecast: { status: "suppressed", points: 0, minimum: 104, reason: "Too few weeks." }, message: null, notes: [],
    }, isLoading: false, error: null, refetch: vi.fn() });
    state.supplyArrivals = arrivals([]);
    const arrivalOnly = render(<SupplyPage />, "/supply");
    expect(arrivalOnly).toContain("Arrival markets");
    expect(arrivalOnly).toContain("36,613.8");
    expect(arrivalOnly).not.toContain("Traded markets");
    expect(arrivalOnly).not.toContain("Traded (t)");
    state.supplyArrivals = arrivals([bucket("traded", 1200)]);
    expect(render(<SupplyPage />, "/supply")).toContain("Traded markets");
  });

  it("places the source dropdown in the page heading row instead of a separate row", () => {
    const html = render(<MarketDataPage official={<p />} />, "/prices?feed=mamcos");
    const heading = html.slice(html.indexOf('class="page-heading"'), html.indexOf("</section>", html.indexOf('class="page-heading"')));
    expect(heading).toContain('class="heading-controls"');
    expect(heading).toContain("source-control");
    expect(html).not.toContain("source-bar");
  });

  it("sums up each cooperative's latest report in the at-a-glance strip, separately per source", () => {
    state.cooperative = [
      ready({ latest_by_branch: [
        { ...cooperativeQuote("mamcos", "Sagara", "RASHI EDI"), id: "m1", average_price: 47000 },
        { ...cooperativeQuote("mamcos", "Koppa", "RASHI EDI"), id: "m2", average_price: 48500 },
      ], data: [
        { ...cooperativeQuote("mamcos", "Sagara", "RASHI EDI"), id: "p1", reporting_date: "2026-09-30", average_price: 48000 },
        { ...cooperativeQuote("mamcos", "Koppa", "RASHI EDI"), id: "p2", reporting_date: "2026-09-30", average_price: 49000 },
      ] }),
      ready({ latest_by_branch: [cooperativeQuote("tss", "Sirsi", "RASHI")], data: [] }),
      ready({ latest_by_branch: [], data: [] }),
    ];
    const html = render(<HomePage />);
    const strip = html.slice(html.indexOf('class="glance"'), html.indexOf("</section>", html.indexOf('class="glance"')));
    expect(strip).toContain("Rashi at a glance");
    expect(strip).toContain("₹47,000");
    expect(strip).toContain("₹48,500");
    expect(strip).toContain("/ quintal");
    // In rupees, which growers read at a glance: the middle branch fell ₹750 (Sagara −₹1,000, Koppa −₹500).
    expect(strip).toMatch(/class="glance-trend hold-down">.*Down ₹750/);
    expect(strip).not.toContain("median");
    expect(strip).toContain("2 branches");
    expect(strip).toContain("1 Oct 2026");
    expect(strip).toContain("₹48,000");
    expect(strip).toContain("1 branch<");
    expect(strip).toContain('title="No earlier report to show a change against">No prior report<');
    expect(strip).toMatch(/class="glance-share"><button[^>]*aria-label="Share this summary"/);
  });

  it("shows one APMC Siddapur row for the chosen variety from its latest day, with a link to the other markets", () => {
    state.official = ready({ data: [
      { ...siddapur, id: "s-chali", variety_name: "Chali", modal_price: 41899 },
      { ...siddapur, id: "s-rashi", variety_name: "Rashi", modal_price: 45699 },
      { ...siddapur, id: "s-old", variety_name: "Rashi", reporting_date: "2026-09-30", modal_price: 40000 },
    ] });
    const html = render(<HomePage />);
    const card = html.slice(html.indexOf('id="rates-official"'));
    expect((card.match(/class="rate-row/g) ?? []).length).toBe(1);
    expect(card).toContain("₹45,699");
    expect(card).not.toContain("₹40,000");
    expect(card).toContain("See rates from more APMC markets");
  });

  it("shows one branch per card, the featured one first, with a toggle for the rest", () => {
    const branches = ["Koppa", "Sagara", "Birur", "Shivamogga", "Soraba", "Tarikere", "Thirthahalli", "Jayapura"];
    state.cooperative = [
      ready({ latest_by_branch: branches.map((branch, index) => ({ ...cooperativeQuote("mamcos", branch, "RASHI EDI"), id: `m${index}`, average_price: 48000 - index })), data: [] }),
      ready({ latest_by_branch: [], data: [] }), ready({ latest_by_branch: [], data: [] }),
    ];
    const html = render(<HomePage />);
    expect((html.match(/class="rate-row/g) ?? []).length).toBe(1 + 1);
    const card = html.slice(html.indexOf('id="rates-mamcos"'), html.indexOf("rate-more-toggle"));
    expect(card).toContain("Shivamogga");
    expect(card).not.toContain("Sagara");
    expect(card).not.toContain("Koppa");
    expect(html).toContain("Show all 8 branches");
    expect(html).toContain('class="home-date-pill');
    expect(html).toContain("Latest report");
  });
});

/** The text a screen reader would read: aria-hidden subtrees (such as rolling digits) removed, tags stripped. */
function spoken(html: string): string {
  let out = "", hiddenDepth = 0;
  for (const token of html.match(/<[^>]+>|[^<]+/g) ?? []) {
    if (token.startsWith("</")) { if (hiddenDepth) hiddenDepth--; continue; }
    if (token.startsWith("<")) {
      const selfClosing = token.endsWith("/>");
      if (hiddenDepth) { if (!selfClosing) hiddenDepth++; continue; }
      if (token.includes('aria-hidden="true"') && !selfClosing) hiddenDepth = 1;
      continue;
    }
    if (!hiddenDepth) out += token;
  }
  return out.replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
}

describe("forecast evaluation summary", () => {
  const evaluation = (model: string, mae: number, status: ModelEvaluation["status"] = "not_better_than_baseline"): ModelEvaluation => ({
    id: mae, series_id: "KA|Rashi", variety: "Rashi", market: "Karnataka", grade: null, horizon: 1, model, model_version: "1",
    baseline_model: "last_value", status: model === "last_value" ? "reference" : status, reasons: [], n: 34, mae, rmse: null,
    wape: mae / 48000, mase: null, directional_accuracy: null, interval_coverage: 0.88, interval_width: null, dm_statistic: null,
    p_value: null, p_value_holm: null, mae_skill_vs_baseline: null, coverage_status: "consistent_with_nominal",
  });
  const show = (rows: ModelEvaluation[]) => render(<ForecastShowcase evaluations={rows} track={[{ series_id: "KA|Rashi", variety: "Rashi",
    periods: ["2026-01", "2026-02"], actual: [1, 2], baseline: [1, 2], median: [1, 2], lower: [0, 1], upper: [2, 3] }]} trackModel="theta"
    predictions={[]} performance={undefined} />);

  it("says plainly when no model beats last month's price, and names no winner", () => {
    const html = show([evaluation("last_value", 2065), evaluation("chronos2", 2106), evaluation("theta", 2223)]);
    expect(html).toContain("Not yet better than “Last month&#x27;s price”");
    expect(html).toContain("±₹2,065");
    expect(html).toContain("Chronos-2");
    expect(html).toContain("2.0% further off");
    expect(html).not.toContain("Promising");
    expect(html).toContain("Track chart: 2 months");
  });

  it("calls a model promising only when it passed the backtest gate", () => {
    const html = show([evaluation("last_value", 2065), evaluation("ensemble", 1900, "candidate")]);
    expect(html).toContain("Promising");
    expect(html).toContain("Ensemble");
    expect(html).toContain("Passed");
    expect(html).not.toContain("Not yet better");
  });
});

describe("price outlook", () => {
  it("leads with the published range and counts how often past ranges held", () => {
    const points = [{ reporting_month: "2026-09", training_through: "2026-08", actual: 47805, last_value: 50637, seasonal_naive: 1 },
      { reporting_month: "2026-10", training_through: "2026-09", actual: 47175, last_value: 47805, seasonal_naive: 1 }];
    const evaluation = {
      selected_model: "last_value" as const, label: "", selection_rule: "", initial_training_months: 36,
      validation: { points: [], metrics: { last_value: { count: 0, mae: 0, rmse: 0, smape_percent: 0 }, seasonal_naive: { count: 0, mae: 0, rmse: 0, smape_percent: 0 } } },
      calibration: { count: 12, absolute_residual_radius: 2000, nominal_coverage: 0.8, quantile_rank: 10 },
      holdout: { points, selected: { count: 2, mae: 1730, rmse: 0, smape_percent: 0 }, naive: { count: 2, mae: 1730, rmse: 0, smape_percent: 0 }, covered: 1, interval_coverage: 0.5, mae_skill_vs_naive: 0 },
    };
    const html = render(<PriceOutlook variety="Rashi" historyCount={70} evaluation={evaluation} outlook={null}
      forecast={{ reporting_month: "2026-11", model: "last_value", point: 47175, lower: 43048, upper: 51301, nominal_coverage: 0.8, method: "" }}
      prices={[{ reporting_month: "2026-09", weighted_price: 47805 }, { reporting_month: "2026-10", weighted_price: 47175 }]} />);
    expect(spoken(html)).toContain("Likely between ₹43,048 and ₹51,301");
    expect(spoken(html)).toContain("Most likely around ₹47,175 per quintal.");
    expect(html).toContain("1 of 2 months");
    expect(html).toContain("Outside range");
    expect(html).toContain("Outlook chart: 2 months");
  });

  it("says where the range widths come from when they are set from the longer daily-price history", () => {
    const outlook = { experiment_id: "fx", calibrated_at: "2026-11-18", level: 80, last_month: "2026-10", last_price: 47175, volatility_percent: 2.4, point_rule: "",
      horizons: [{ horizon: 1, target_month: "2026-11", model: "last_value", point: 47175, lower: 45706, upper: 48820, chance_higher: 0.5, band: [-1.33, 1.44] as [number, number],
        tested: { coverage: 0.89, months: 199, from: "2025-10", direction_skill: -0.01 } }],
      calibration_history: { price_basis: "MONTHLY_APMC_MODAL_MEDIAN", from: "2017-11", to: "2026-09", series: 11 } };
    const prices = [{ reporting_month: "2026-09", weighted_price: 47805 }, { reporting_month: "2026-10", weighted_price: 47175 }];
    const text = spoken(render(<PriceOutlook variety="Rashi" historyCount={70} evaluation={null} outlook={outlook} forecast={null} prices={prices} />));
    expect(text).toContain("Likely between ₹45,706 and ₹48,820");
    expect(text).toContain("in the APMC daily-price series that goes back to 2014, checked against official prices.");
    const official = spoken(render(<PriceOutlook variety="Rashi" historyCount={70} evaluation={null} outlook={{ ...outlook, calibration_history: null }} forecast={null} prices={prices} />));
    expect(official).not.toContain("goes back to 2014");
    expect(official).toContain("Ranges widen when prices have been swinging");
  });
});

describe("sell or wait chart", () => {
  it("marks a past year as paid off only when it rose at least as much as the cost line, and skips left-out months", () => {
    const year = (start: string, percent: number | null, excluded = false) => ({ start_month: start, start_price: 40000,
      changes: [{ months: 3, target_month: "x", percent, excluded }] });
    const html = renderToStaticMarkup(<HoldOutcomeChart years={[year("2021-11", 6), year("2022-11", 2.5), year("2023-11", -4), year("2024-11", 20, true)]}
      columns={[{ months: 3, label: "3 months", needed: 2.5, covered: "paid off 2 of 3" }]} monthLabel={(m) => m}
      neededLabel={(p) => `needs +${p}%`} paidLabel="covered costs" notPaidLabel="did not cover costs" description="chart"
      legend={{ paid: "paid", notPaid: "not", needed: "needed", zone: "zone" }} />);
    expect(html.match(/hold-chart-dot is-paid/g)).toHaveLength(2);
    expect(html.match(/hold-chart-dot/g)).toHaveLength(3);
    expect(spoken(html)).toContain("needs +2.5%");
    expect(spoken(html)).toContain("paid off 2 of 3");
  });

  it("gives phones short labels while screen readers keep the full wording", () => {
    const year = (start: string, percent: number) => ({ start_month: start, start_price: 40000, changes: [{ months: 1, target_month: "x", percent, excluded: false }] });
    const html = renderToStaticMarkup(<HoldOutcomeChart years={[year("2021-11", 6), year("2022-11", -1)]}
      columns={[{ months: 1, label: "1 month", shortLabel: "1 mo", needed: 0.8, covered: "paid off 1 of 2", coveredShort: "1/2" }]} monthLabel={(m) => m}
      neededLabel={(p) => `needs +${p}%`} neededShort={(p) => `+${p}%`} paidLabel="covered costs" notPaidLabel="did not cover costs" description="chart"
      legend={{ paid: "Year waiting paid off", notPaid: "Year it did not", needed: "Rise needed to cover your costs", zone: "Where waiting pays off" }}
      legendShort={{ paid: "Paid off", notPaid: "Did not", needed: "Cost line" }} />);
    for (const short of ["1 mo", "Paid off", "Cost line"]) expect(html).toContain(`<span class="label-short" aria-hidden="true">${short}</span>`);
    // Legend (3), month, required rise and years paid off: every phone label has a hidden-from-readers short copy.
    expect(html.match(/class="label-short" aria-hidden="true"/g)).toHaveLength(6);
    expect(html).toContain('class="hold-key-zone-item"');
    for (const full of ["1 month", "needs +0.8%", "paid off 1 of 2", "Rise needed to cover your costs"]) expect(spoken(html)).toContain(full);
    expect(spoken(html)).not.toContain("Cost line");
  });
});

describe("rolling price", () => {
  it("gives screen readers the exact price and keeps the moving digits hidden from them", () => {
    const html = renderToStaticMarkup(<RollingNumber text="₹46,789" />);
    expect(html).toContain('<span class="sr-only">₹46,789</span>');
    expect(html).toContain('class="roll-face" aria-hidden="true"');
    expect(html.match(/class="roll-digit"/g)).toHaveLength(5);
    // The resting state is the final digit, so the price is right even if the roll animation never runs.
    expect(html).toContain("translateY(-90%)"); // the 9 in 46,789
    expect(html).toContain("translateY(-40%)"); // the 4
  });
});

describe("my town", () => {
  const dayBefore = (days: number) => new Date(Date.now() + 5.5 * 3_600_000 - days * 86_400_000).toISOString().slice(0, 10);

  const mamcos = (branch: string, days: number, price: number) => ({ ...cooperativeQuote("mamcos", branch, "RASHI EDI"), id: `m-${branch}-${days}`, reporting_date: dayBefore(days), average_price: price });
  const apmcRow = (variety: string, days: number, price: number) => ({ ...quote, id: `a-${variety}-${days}`, market_id: "thir", market_name: "APMC THIRTHAHALLI", variety_name: variety, grade: null, reporting_date: dayBefore(days), modal_price: price });
  const homeAt = (path: string) => render(<Routes><Route path="/" element={<HomePage />} /></Routes>, path);
  const rashiSources = (mamcosLatest: object[], mamcosHistory: object[] = []) => [
    ready({ latest_by_branch: mamcosLatest, data: mamcosHistory }),
    ready({ latest_by_branch: [{ ...cooperativeQuote("tss", "Sirsi", "RASHI"), reporting_date: dayBefore(0) }], data: [] }),
    ready({ latest_by_branch: [], data: [] }), ready({ latest_by_branch: [], data: [] }),
  ];
  beforeEach(() => {
    resetMyTownMemory();
    state.markets = ready([{ id: "thir", name: "APMC THIRTHAHALLI", district: "Shivamogga", state: "Karnataka" }]);
    state.townApmc = ready({ data: [] });
  });

  it("offers a searchable town popover that starts on all towns, leaving the page as it was", () => {
    state.cooperative = rashiSources([mamcos("SHIVAMOGGA", 0, 46000)]);
    state.official = ready({ data: [siddapur] });
    const html = homeAt("/");
    expect(html).toContain('id="home-town"');
    expect(html).toContain('class="town-pill-name">All towns</span>');
    expect(html).not.toContain('<select id="home-town"');
    expect(html).toContain("Rashi at a glance");
    expect(html).toContain('id="rates-tss"');
    expect(html).toContain("Siddapur APMC");
    expect(html).not.toContain("town-pill-active");
    expect(html).not.toContain('class="town-clear"');

    const openHtml = render(
      <TownPicker
        selected={undefined}
        onSelect={() => undefined}
        allTownsLabel="All towns"
        clearAriaLabel={(name) => `Clear ${name}`}
        townStatus={{
          shivamogga: { activeCoops: ["mamcos"], supportedCoops: ["mamcos"], hasApmc: true, noDataForVariety: false },
          sringeri: { activeCoops: [], supportedCoops: [], hasApmc: false, noDataForVariety: true },
        }}
        defaultOpen
      />,
    );
    expect(openHtml).toContain('role="combobox"');
    expect(openHtml).toContain("Uttara Kannada district");
    expect(openHtml).toContain('class="town-live-dot"');
    expect(openHtml).toMatch(/id="[^"]*sringeri"[^>]*class="[^"]*is-quiet"[\s\S]*?<span class="town-no-rate">No rate<\/span>/);
  });

  it("remembers recently selected towns at the top even after clearing back to all towns, and searches aliases", () => {
    setMyTown("sagara");
    setMyTown("sirsi");
    setMyTown(null); // Clearing back to "All towns" keeps recent history intact.
    state.language = "kn";
    const openKn = render(
      <TownPicker
        selected={undefined}
        onSelect={() => undefined}
        allTownsLabel="ಎಲ್ಲ ಊರುಗಳು"
        clearAriaLabel={(name) => `${name} ತೆರವು`}
        defaultOpen
      />,
    );
    expect(openKn).toContain("ಇತ್ತೀಚಿನ / ನಿಮ್ಮ ಊರು");
    const recentSlice = openKn.slice(openKn.indexOf("ಇತ್ತೀಚಿನ / ನಿಮ್ಮ ಊರು"), openKn.indexOf("ಶಿವಮೊಗ್ಗ ಜಿಲ್ಲೆ"));
    expect(recentSlice.indexOf("ಶಿರಸಿ")).toBeGreaterThan(-1);
    expect(recentSlice.indexOf("ಸಾಗರ")).toBeGreaterThan(recentSlice.indexOf("ಶಿರಸಿ"));

    expect(filterTownPlaces("shimoga").bestSlug).toBe("shivamogga");
    expect(filterTownPlaces("tumkur").bestSlug).toBe("tumakuru");
    expect(townSearchHint(marketBySlug("madikeri")!, "kn", "mercara")).toBe("Mercara");
  });

  it("narrows every card to the chosen town: its branch, its APMC under the same variety, and plain-word changes", () => {
    state.cooperative = rashiSources([mamcos("SHIVAMOGGA", 0, 46000), mamcos("THIRTHAHALLI", 0, 48369)], [mamcos("THIRTHAHALLI", 1, 48169)]);
    state.townApmc = ready({ data: [apmcRow("Rashi", 0, 47500), apmcRow("New Variety", 0, 33000), apmcRow("Rashi", 1, 47000)] });
    const html = homeAt("/?town=thirthahalli");
    expect(html).toContain("town-pill-active");
    expect(html).toContain('class="town-pill-name">Thirthahalli</span>');
    expect(html).toContain('aria-label="Clear Thirthahalli and show all towns"');
    const strip = html.slice(html.indexOf('class="glance"'), html.indexOf("</section>", html.indexOf('class="glance"')));
    expect(strip).toContain("Rashi in Thirthahalli");
    expect(strip).toContain("Thirthahalli branch");
    expect(strip).toContain("₹200 more than yesterday");
    expect(strip).toContain("APMC modal price");
    expect(strip).toContain("₹500 more than yesterday");
    // TSS has no branch in Thirthahalli, so its card goes; MAMCOS leads with the Thirthahalli branch.
    expect(html).not.toContain('id="rates-tss"');
    expect(html).toContain("Thirthahalli: cooperative branch rates");
    const card = html.slice(html.indexOf('id="rates-mamcos"'));
    expect(card.indexOf("Thirthahalli")).toBeLessThan(card.indexOf("Shivamogga") < 0 ? Infinity : card.indexOf("Shivamogga"));
    // Its APMC lists the same variety only, not "New Variety".
    const apmc = html.slice(html.indexOf('id="rates-official"'));
    expect(apmc).toContain("Thirthahalli APMC");
    expect(apmc).not.toContain("New Variety");
    expect(html).not.toContain("Siddapur APMC");
  });

  it("calls an old town rate old in words, and lists every APMC variety when none matches by name", () => {
    state.cooperative = rashiSources([mamcos("THIRTHAHALLI", 19, 48369), mamcos("SHIVAMOGGA", 0, 46000)]);
    state.townApmc = ready({ data: [apmcRow("New Variety", 0, 33000)] });
    const html = homeAt("/?town=thirthahalli");
    expect(html).toContain("glance-tile-stale");
    expect(html).toContain("No new rate for 19 days");
    const apmc = html.slice(html.indexOf('id="rates-official"'));
    expect(apmc).toContain("No rate under this variety&#x27;s name · all varieties at this APMC");
    expect(apmc).toContain("New Variety");
  });

  it("says when the town's branch has not reported, and when a town has no cooperative at all", () => {
    state.cooperative = rashiSources([mamcos("SHIVAMOGGA", 0, 46000)]);
    expect(homeAt("/?town=sagara")).toContain("The Sagara branch has not published this variety recently.");
    expect(homeAt("/?town=puttur")).toContain("No cooperative publishes branch rates in Puttur.");
    // A shared link may use the old spelling.
    expect(homeAt("/?town=tumkur")).toContain("No cooperative publishes branch rates in Tumakuru.");
  });

  it("gives phones a bottom bar with rates, my town, compare, and sell or wait, but not on the assistant, and the full menu at the top right", () => {
    const html = render(<AppShell />);
    const bar = html.slice(html.indexOf('class="tab-bar"'));
    expect(bar).toContain('href="/"');
    expect(bar).toContain('href="/market"');
    expect(bar).toContain(">My town<");
    expect(bar).toContain(">Compare<");
    expect(bar).toContain('href="/sell-or-hold"');
    expect(bar).toContain(">Sell or wait<");
    // The menu button sits in the top bar on every page, the assistant included.
    expect(bar).not.toContain('aria-controls="main-navigation"');
    for (const path of ["/", "/assistant"]) expect(render(<AppShell />, path)).toMatch(/<button type="button" class="menu-more" aria-label="Open menu" aria-expanded="false" aria-controls="main-navigation">/);
    expect(render(<AppShell />, "/assistant")).not.toContain('class="tab-bar"');
  });

  it("lists rates by town in the menu, and keeps market intelligence under more tools", () => {
    const html = render(<AppShell />);
    const nav = html.slice(html.indexOf('class="main-nav"'), html.indexOf("</nav>", html.indexOf('class="main-nav"')));
    expect(nav.indexOf("Rates by town")).toBeLessThan(nav.indexOf("Explore prices"));
    expect(nav.indexOf("Market intelligence")).toBeGreaterThan(nav.indexOf("nav-advanced"));
  });
});

describe("town pages", () => {
  const renderTown = (slug: string) => render(<Routes><Route path="/market/:slug" element={<MarketPage />} /></Routes>, `/market/${slug}`);

  it("lists three varieties per source in catalogue order, the rest under show all", () => {
    const labels = ["KOKA", "CHALI", "BETTE", "RASHI", "SIPPE GOTU"];
    state.branch = [ready({ data: labels.map((label) => ({ ...cooperativeQuote(`tss-${label}`, "Sirsi", label), id: `tss-${label}` })) }), ready({ data: [] })];
    state.official = ready({ data: ["Cqca", "Chali", "Rashi", "Bilegotu"].map((variety, index) => ({ ...quote, id: `apmc-${index}`, market_name: "Sirsi APMC", variety_name: variety, grade: null })) });
    const html = render(<Routes><Route path="/market/:slug" element={<MarketPage />} /></Routes>, "/market/sirsi");
    const tss = html.slice(html.indexOf('id="market-tss"'), html.indexOf("</section>", html.indexOf('id="market-tss"')));
    expect(tss.match(/class="rate-row"/g)).toHaveLength(3);
    expect(tss.indexOf(">Rashi<")).toBeLessThan(tss.indexOf(">Chali<"));
    expect(tss.indexOf(">Chali<")).toBeLessThan(tss.indexOf(">Sippe gotu<"));
    expect(tss).not.toContain(">Koka<");
    expect(tss).toContain("Show all 5 varieties");
    const apmc = html.slice(html.indexOf('id="market-apmc"'), html.indexOf("</section>", html.indexOf('id="market-apmc"')));
    expect(apmc.match(/class="rate-row"/g)).toHaveLength(3);
    expect(apmc.indexOf(">Rashi<")).toBeLessThan(apmc.indexOf(">Chali<"));
    expect(apmc).not.toContain(">Cqca<");
    expect(apmc).toContain("Show all 4 varieties");
  });

  it("shows each source at the town in its own card, with the grower's variety names linked to their pages", () => {
    state.branch = [ready({ data: [{ ...cooperativeQuote("tss-chali", "Sirsi", "CHALI"), id: "tss-chali" }, { ...cooperativeQuote("tss-rashi", "Sirsi", "RASHI"), id: "tss-rashi", average_price: 45024 }] })];
    state.official = ready({ data: [{ ...quote, id: "sirsi-apmc", market_name: "Sirsi APMC", modal_price: 44100 }, siddapur] });
    const html = renderTown("sirsi");
    expect(html).toContain("<h1>Sirsi arecanut rates</h1>");
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("Set as my town");
    // The way back to the town list sits above the title, and the top bar names the step in between.
    expect(html).toContain('class="market-back" href="/market"');
    const shell = render(<Routes><Route path="/market/:slug" element={<AppShell />} /></Routes>, "/market/sirsi");
    const crumb = shell.slice(shell.indexOf('class="breadcrumb"'), shell.indexOf("</div>", shell.indexOf('class="breadcrumb"')));
    expect(crumb).toMatch(/<a class="breadcrumb-link" href="\/market"[^>]*>Rates by town<\/a>/);
    expect(crumb).toContain("<strong>Sirsi</strong>");
    expect(html).toContain("TSS · Sirsi branch");
    // The source header must show on phones too: town-page cards never use the phone-hidden cooperative header.
    expect(html).not.toContain("rate-card-coop");
    // Catalogue order (Rashi before Chali), whatever order the API used.
    expect(html.indexOf('href="/variety/rashi"')).toBeLessThan(html.indexOf('href="/variety/chali"'));
    expect(html).toContain("₹45,024");
    expect(html).toContain("APMC · Sirsi");
    expect(html).toContain("₹44,100");
    // Another market's APMC row that matched the search is left out.
    expect(html).not.toContain("₹51,000");
    expect(html).toContain('href="/market/siddapur"');
  });

  it("says when a source has published nothing recently instead of showing an empty card", () => {
    state.branch = [ready({ data: [] })];
    state.official = ready({ data: [] });
    expect(renderTown("sirsi")).toContain("No published rate in the last 45 days.");
  });

  it("uses multi-column wide card layout for single-source towns while keeping multi-source towns compact when collapsed", () => {
    state.branch = [ready({ data: [{ ...cooperativeQuote("mamcos-rashi", "SRINGERI", "RASHI"), id: "sr-rashi" }] })];
    state.official = ready({ data: [{ ...quote, id: "puttur-rashi", market_name: "Puttur APMC" }] });
    // Single-source cooperative town (Sringeri) and single-source APMC town (Puttur) get .rate-card-wide across the full row.
    expect(renderTown("sringeri")).toContain('class="rate-card rate-card-wide" data-source="mamcos"');
    expect(renderTown("puttur")).toContain('class="rate-card rate-card-wide" data-source="apmc"');
    // Multi-source town (Sirsi: TSS + TMS + APMC) stays 3-across compact until a card is expanded.
    state.branch = [ready({ data: [] }), ready({ data: [] })];
    const sirsi = renderTown("sirsi");
    expect(sirsi).not.toContain("rate-card-wide");
    expect(sirsi).not.toContain("rate-grid-expanded");
  });

  it("shows the same date in past years for the town's APMC, one row per year, with the week's average when the day is missing", async () => {
    const { pastYears } = await import("../services/onThisDay");
    const { calendarTodayIST } = await import("../../../shared/dates");
    const years = pastYears(calendarTodayIST());
    state.branch = [ready({ data: [] }), ready({ data: [] })];
    state.official = ready({ data: ["Rashi", "Chali"].map((variety, index) => ({ ...quote, id: `apmc-${index}`, market_name: "Sirsi APMC", variety_name: variety, grade: "Local" })) });
    state.markets = ready([{ id: "m-sirsi", name: "Sirsi APMC", district: "Uttara Kannada", state: "Karnataka" }]);
    const row = (date: string, price: number, variety = "Rashi", grade = "Local") => ({ reporting_date: date, variety_name: variety, grade, modal_price: price });
    state.onThisDay = [
      ready({ data: [row(years[0].target, 58570), row(years[0].target, 41900, "Chali")] }), // exact day
      ready({ data: [row(years[1].from, 50000), row(years[1].to, 52000)] }), // two reports in the week: their average
      ready({ data: [row(years[2].from, 47000, "Rashi", "FAQ")] }), // one report: shown with its own date and grade
      ready({ data: [] }), // nothing that week
      ready({ data: [row(years[4].target, 46839)] }),
    ];
    const html = renderTown("sirsi");
    const card = html.slice(html.indexOf('id="otd-title"'), html.indexOf("</section>", html.indexOf('id="otd-title"')));
    expect(card).toContain("On this day in past years");
    expect(card).toContain("Sirsi APMC · Rashi · modal price, AGMARKNET");
    // Five past years and this year's latest report, oldest first along the axis.
    const axis = [...card.matchAll(/class="otd-year[^"]*"[^>]*>(\d{4})</g)].map((match) => Number(match[1]));
    expect(axis).toEqual([...years].reverse().map((year) => year.year).concat(Number(quote.reporting_date.slice(0, 4))));
    // Idle, the readout shows the latest past year (exact day) beside this year's latest report, and the change.
    expect(card).toContain('<strong class="otd-stat-price">₹58,570</strong>');
    expect(card).toContain(`<strong class="otd-stat-price">₹${quote.modal_price.toLocaleString("en-IN")}</strong>`);
    expect(card).toMatch(/This year [▲▼] ₹[\d,]+ vs \d{4}/);
    expect(card).toContain('class="otd-percent"');
    // This year is below 2025 here, so the change reads as a fall (red); a rise would be green.
    expect(card).toContain('class="otd-delta is-down"');
    expect(card).not.toContain("₹41,900"); // Chali is not mixed into Rashi
    // Every year's figure in the list (rows, not a table): the week average, the lone report, and the missing year.
    expect(card).not.toContain("<table");
    expect(card).toContain("₹51,000");
    expect(card).toContain("Week average · 2 reports");
    expect(card).toContain("Reported ");
    expect(card).toContain("No report that week");
    // The missing year breaks the line: the oldest year stands alone as a dot, the rest are joined.
    expect(card.match(/class="otd-line"/g)).toHaveLength(1);
    expect(card.match(/class="otd-dot"/g)).toHaveLength(4);
    expect(card).toContain('class="otd-beacon"');
    expect(card).toContain('role="slider"');
    // A grade renamed in earlier years is said once, in the footnote.
    expect(card.match(/FAQ/g)).toHaveLength(1);
    expect(card).toContain('aria-pressed="true">Rashi</button>');
    expect(card).toContain("A past rate is not a sign of the next one.");
    state.language = "kn";
    expect(renderTown("sirsi")).toContain("ಇದೇ ದಿನ, ಹಿಂದಿನ ವರ್ಷಗಳು");
    state.language = "en";
    state.onThisDay = undefined;
    state.markets = { data: undefined };
  });

  it("fills a past year AGMARKNET has no report for from KRAMA's report of the same APMC, labelled, and waits for it", async () => {
    const { pastYears } = await import("../services/onThisDay");
    const { calendarTodayIST } = await import("../../../shared/dates");
    const years = pastYears(calendarTodayIST());
    state.branch = [ready({ data: [] }), ready({ data: [] })];
    state.official = ready({ data: [{ ...quote, id: "apmc-0", market_name: "Sirsi APMC", variety_name: "Rashi", grade: "Local" }] });
    // Today's Rashi is KRAMA's (newer than AGMARKNET's), so its grade is KRAMA's "Average"; past years still match "Local".
    state.krama = ready({ rows: [{ observation_date: "2026-10-02", district: "Uttara Kannada", market: "Sirsi APMC", source_market_name: "SIRSI", mapping_status: "mapped",
      variety: "Rashi", grade: "Average", quantity_tonnes: 10, minimum_price: 49000, maximum_price: 53000, modal_price: 51500, price_unit: "INR/quintal", source_key: "krama_arrivals" }] });
    state.markets = ready([{ id: "m-sirsi", name: "Sirsi APMC", district: "Uttara Kannada", state: "Karnataka" }]);
    const row = (date: string, price: number) => ({ reporting_date: date, variety_name: "Rashi", grade: "Local", modal_price: price });
    const kramaRow = (date: string, price: number, extra: object = {}) => ({ observation_date: date, district: "Uttara Kannada", market: "Sirsi APMC",
      source_market_name: "SIRSI", mapping_status: "mapped", variety: "Rashi", grade: "Average", quantity_tonnes: 12, minimum_price: price - 1000,
      maximum_price: price + 1000, modal_price: price, price_unit: "INR/quintal", source_key: "krama_arrivals", ...extra });
    state.onThisDay = [ready({ data: [] }), ...[1, 2, 3, 4].map((index) => ready({ data: [row(years[index].target, 40000 + index)] }))];
    state.onThisDayKrama = [
      ready({ rows: [kramaRow(years[0].target, 55518), kramaRow(years[0].target, 1, { market: "Siddapur APMC" })] }),
      ready({ rows: [kramaRow(years[1].target, 99999)] }), // AGMARKNET has this year: KRAMA is not used
      ...[2, 3, 4].map(() => ({ data: undefined })),
    ];
    const html = renderTown("sirsi");
    const card = html.slice(html.indexOf('id="otd-title"'), html.indexOf("</section>", html.indexOf('id="otd-title"')));
    expect(card).toContain("Sirsi APMC · Rashi · modal price, AGMARKNET and KRAMA");
    expect(card).toContain("₹55,518");
    expect(card).toMatch(/\d+ \w{3} · KRAMA/);
    expect(card).not.toContain("No report that week");
    expect(card).not.toContain("₹99,999");
    expect(card).toContain("Years marked KRAMA are KRAMA&#x27;s report of the same APMC");
    expect(card).not.toContain("grade name in earlier years");
    // Until KRAMA answers, the card stays loading rather than showing the year as missing and then changing it.
    state.onThisDayKrama = [{ data: undefined, isLoading: true }, ...[1, 2, 3, 4].map(() => ({ data: undefined }))];
    const loading = renderTown("sirsi");
    expect(loading).toContain("Loading past years");
    expect(loading).not.toContain('class="otd-list"');
    state.onThisDay = undefined;
    state.onThisDayKrama = undefined;
    state.markets = { data: undefined };
  });

  it("says there is no past-year rate, instead of drawing an empty chart, when no past year has a report", () => {
    state.branch = [ready({ data: [] }), ready({ data: [] })];
    state.official = ready({ data: [{ ...quote, id: "apmc-0", market_name: "Sirsi APMC", variety_name: "Rashi", grade: "Local" }] });
    state.markets = ready([{ id: "m-sirsi", name: "Sirsi APMC", district: "Uttara Kannada", state: "Karnataka" }]);
    state.onThisDay = [0, 1, 2, 3, 4].map(() => ready({ data: [] }));
    const html = renderTown("sirsi");
    expect(html).toContain("No past-year rates for this variety at this APMC.");
    expect(html).not.toContain('class="otd-svg"');
    state.onThisDay = undefined;
    state.markets = { data: undefined };
  });

  it("leaves the past-years card out when the town's APMC is not in the market list", () => {
    state.branch = [ready({ data: [] }), ready({ data: [] })];
    state.official = ready({ data: [{ ...quote, id: "apmc-0", market_name: "Sirsi APMC", variety_name: "Rashi", grade: "Local" }] });
    state.markets = ready([]);
    expect(renderTown("sirsi")).not.toContain("otd-title");
    state.markets = { data: undefined };
  });

  it("treats an unknown town as a missing page", () => {
    expect(renderTown("atlantis")).toContain("Page not found");
  });

  it("splits the guide's groups into two even columns, and flows the town list's districts in catalogue order", () => {
    const [left, right] = balancedColumns([{ n: "Shivamogga", t: 7 }, { n: "Uttara Kannada", t: 5 }, { n: "Dakshina Kannada", t: 5 }, { n: "Chikkamagaluru", t: 4 }, { n: "Davanagere", t: 1 }], (item) => 1.25 + item.t);
    expect(left.map((item) => item.n)).toEqual(["Shivamogga", "Uttara Kannada"]);
    expect(right.map((item) => item.n)).toEqual(["Dakshina Kannada", "Chikkamagaluru", "Davanagere"]);
    const html = render(<MarketIndexPage />, "/market");
    // One flowing list (the stylesheet sets its columns), not fixed column boxes.
    expect(html).toContain('class="market-districts market-districts-flow"');
    expect(html).not.toContain('class="market-column"');
    const order = [...html.matchAll(/id="district-([a-z-]+)"/g)].map((match) => match[1]);
    expect(order).toEqual([...new Set(MARKET_PLACES.map((place) => place.district.en.toLowerCase().replace(/\s+/g, "-")))]);
    expect(html).toContain('<span class="market-district-count">7 towns</span>');
    expect(html).toContain('<span class="market-district-count">1 town</span>');
  });

  it("lists every town under its district, in Kannada too", () => {
    const html = render(<MarketIndexPage />, "/market");
    for (const place of MARKET_PLACES) expect(html).toContain(`href="/market/${place.slug}"`);
    expect(html).toContain("Dakshina Kannada district");
    state.language = "kn";
    expect(render(<MarketIndexPage />, "/market")).toContain("ಶಿರಸಿ");
  });

  it("gives each town its own title naming only the sources it has", () => {
    const sirsi = MARKET_PLACES.find((place) => place.slug === "sirsi")!;
    expect(marketSeo(sirsi).en.title).toBe("Sirsi adike rate today: TSS, TMS, APMC arecanut prices | Areca Pulse");
    expect(seoPage("/market/puttur")?.en.title).toBe("Puttur adike rate today: APMC arecanut prices | Areca Pulse");
    // Older spellings people search by ("today adike rate shimoga") are in the title.
    expect(seoPage("/market/shivamogga")?.kn.title).toContain("Shivamogga (Shimoga) adike rate today");
    expect(seoPage("/market/tumakuru")?.kn.title).toContain("Tumakuru (Tumkur) adike rate today");
    expect(seoPage("/variety/chali")?.kn.title).toContain("Chali adike rate today");
    expect(seoPage("/variety/rashi")?.kn.title).toContain("Rashi (Kempu adike) rate today");
    expect(seoPage("/variety/rashi")?.kn.description).toContain("ಕೆಂಪು ಅಡಿಕೆ");
    expect(seoPage("/variety/fresh-green")?.kn.title).toBe("ಹಸಿರು ಅಡಿಕೆ (ಹಸಿ ಅಡಿಕೆ) ರೇಟ್ ಇಂದು · Hasi adike (Fresh green) rate today");
    expect(seoPage("/variety/fresh-green")?.kn.description).toMatch(/ಟಿಎಸ್‌ಎಸ್ ಶಿರಸಿ, ಟಿಎಂಎಸ್ ಶಿರಸಿ/);
    expect(varietyBySlug("hasi-adike")?.key).toBe("fresh-green");
    expect(varietyBySlug("raw-arecanut")?.key).toBe("fresh-green");
    expect(varietyBySlug("kempu-adike")?.key).toBe("rashi");
    expect(varietyRedirects()).toEqual(expect.arrayContaining([
      "/variety/hasi-adike /variety/fresh-green 301",
      "/variety/raw-arecanut /variety/fresh-green 301",
      "/variety/kempu-adike /variety/rashi 301",
    ]));
    expect(matchesVarietyQuery(VARIETIES.find((item) => item.key === "fresh-green")!, "hasi adike")).toBe(true);
    expect(seoPage("/market")?.path).toBe("/market");
    expect(new Set(MARKET_PLACES.map((place) => place.slug)).size).toBe(MARKET_PLACES.length);
  });

  it("treats every spelling of a town as the one town, with one page", () => {
    for (const [spelling, slug] of [["shimoga", "shivamogga"], ["Shivamoga", "shivamogga"], ["tumkur", "tumakuru"], ["tumakur", "tumakuru"], ["sagar", "sagara"], ["sulya", "sullia"],
      ["davangere", "davanagere"], ["turvekere", "turuvekere"], ["byadgi", "byadagi"], ["hangal", "hanagal"], ["arsikere", "arasikere"], ["mysore", "mysuru"],
      ["mercara", "madikeri"], ["kr-pet", "kr-pete"], ["periyapatna", "piriyapatna"]]) {
      expect(marketBySlug(spelling)?.slug, spelling).toBe(slug);
    }
    expect(marketRedirects()).toEqual(expect.arrayContaining([
      "/market/shimoga /market/shivamogga 301", "/market/tumkur /market/tumakuru 301", "/market/tumakur /market/tumakuru 301",
    ]));
    // No spelling is listed twice or is another town's own address.
    const aliases = MARKET_PLACES.flatMap(marketSlugAliases);
    expect(new Set(aliases).size).toBe(aliases.length);
    expect(aliases.filter((alias) => MARKET_PLACES.some((place) => place.slug === alias))).toEqual([]);
  });

  it("finds towns on the town list by any spelling, Kannada name, district or cooperative, and opens the town itself", () => {
    const slugs = (query: string) => townSearch(query).towns.map((place) => place.slug);
    expect(townSearch("tumkur").best?.slug).toBe("tumakuru");
    expect(townSearch(" Davangere ").best?.slug).toBe("davanagere");
    expect(slugs("ತುಮ")).toContain("tumakuru");
    expect(slugs("tss")).toEqual(["sirsi", "siddapur", "yellapur"]);
    // A district name lists its towns, but Enter opens the town of that name rather than the district's first.
    expect(slugs("chikkamagaluru")).toEqual(expect.arrayContaining(["koppa", "birur", "chikkamagaluru"]));
    expect(townSearch("chikkamagaluru").best?.slug).toBe("chikkamagaluru");
    expect(townSearch("atlantis")).toEqual({ towns: [], best: undefined });
    expect(townSearch("  ").towns).toHaveLength(MARKET_PLACES.length);
    expect(render(<MarketIndexPage />, "/market")).toContain('role="search"');
  });

  it("shows KRAMA's report of an APMC variety where it is newer than AGMARKNET's, marked as KRAMA's", () => {
    const krama = (variety: string, date: string, price: number, extra: object = {}) => ({ observation_date: date, district: "Tumakuru", market: "Tiptur APMC",
      source_market_name: "TIPTUR", mapping_status: "verified", variety, grade: "Average", quantity_tonnes: 0.2, minimum_price: price - 500, maximum_price: price + 500,
      modal_price: price, price_unit: "INR/quintal", source_key: "krama_arrivals", ...extra });
    const agmarknet = { ...quote, id: "ag-1", market_name: "Tiptur APMC", district: "Tumakuru", grade: "Local", reporting_date: "2026-12-02", modal_price: 38772 };
    const apmcCard = () => { const html = renderTown("tiptur"); const at = html.indexOf('id="market-apmc"'); return html.slice(at, html.indexOf("</section>", at)); };
    state.official = ready({ data: [agmarknet] });
    state.krama = ready({ rows: [krama("Rashi", "2026-12-05", 41500)] });
    expect(apmcCard()).toContain("₹41,500");
    expect(apmcCard()).toContain("KRAMA report · Grade: Average");
    expect(apmcCard()).toContain("AGMARKNET and KRAMA");
    expect(apmcCard()).not.toContain("₹38,772");
    // An older KRAMA report leaves AGMARKNET's in place.
    state.krama = ready({ rows: [krama("Rashi", "2026-11-30", 41000)] });
    expect(apmcCard()).toContain("₹38,772");
    expect(apmcCard()).not.toContain("KRAMA");
    // Only this market's priced KRAMA rows count; a variety only KRAMA reports is added beside AGMARKNET's.
    const rates = freshestApmcRates([agmarknet], [krama("Rashi", "2026-12-06", 1, { market: "Gubbi APMC" }), krama("Rashi", "2026-12-06", 1, { price_unit: null }),
      krama("Chali", "2026-12-01", 30000), krama("Chali", "2026-12-01", 30500)], "Tiptur APMC");
    expect(rates.map((row) => [row.variety_name, row.modal_price, row.via])).toEqual([["Rashi", 38772, undefined], ["Chali", 30000, "krama"]]);
  });

  it("summarises a town APMC's years from daily prices: monthly and yearly medians for its most reported recent varieties", () => {
    const prices: DailyPrices = new Map();
    for (const month of ["2023-01", "2023-02", "2023-03", "2023-04", "2023-05", "2023-06"]) addPrice(prices, "Rashi", month, 40000);
    [44000, 46000].forEach((price) => addPrice(prices, "Rashi", "2024-02", price));
    // Reported more often overall, but only years ago: listed after the variety the APMC reports now.
    for (let month = 1; month <= 10; month += 1) [1, 2].forEach(() => addPrice(prices, "Old Label", `2014-${String(month).padStart(2, "0")}`, 20000));
    addPrice(prices, "Rare", "2024-01", 30000);
    addPrice(prices, "Rashi", "2024-02", 0);
    const history = buildTownHistory("Tiptur APMC", prices)!;
    expect(history.varieties.map((variety) => variety.name)).toEqual(["Rashi", "Old Label"]);
    expect(history.varieties[0].months.at(-1)).toEqual(["2024-02", 45000]);
    expect(history.varieties[0].years).toEqual([[2023, 40000], [2024, 45000]]);
    expect([history.from, history.to]).toEqual(["2014-01", "2024-02"]);
    expect(monthRange("2023-11", "2024-02")).toEqual(["2023-11", "2023-12", "2024-01", "2024-02"]);
    expect(buildTownHistory("Tiptur APMC", new Map())).toBeNull();
  });

  it("names only the sources a page shows, keeps town and variety titles short, and sources every grade note", async () => {
    const { varietySeo, marketSeo, SEO_PAGES } = await import("../services/seo-pages");
    const { GRADE_NOTES, GUIDE_PATH, VARIETY_HUB_PATH } = await import("../services/guides");
    const rashi = VARIETIES.find((variety) => variety.key === "rashi")!;
    expect(varietySeo(rashi).kn.description).toMatch(/ಟಿಎಂಎಸ್/);
    expect(varietySeo(rashi, ["mamcos", "tss"]).kn.description).not.toMatch(/ಟಿಎಂಎಸ್/);
    expect(varietySeo(rashi).kn.title).not.toMatch(/ಅಡಿಕೆ ನಾಡಿ/);
    expect(marketSeo(MARKET_PLACES[0]).kn.title).not.toMatch(/ಅಡಿಕೆ ನಾಡಿ/);
    expect(SEO_PAGES.map((page) => page.path)).toEqual(expect.arrayContaining([VARIETY_HUB_PATH, GUIDE_PATH]));
    for (const [key, note] of Object.entries(GRADE_NOTES)) {
      expect(VARIETIES.some((variety) => variety.key === key)).toBe(true);
      expect(note.sources.length).toBeGreaterThan(0);
      expect(note.sources.every((source) => source.url.startsWith("https://"))).toBe(true);
      expect(note.text.kn.length && note.text.en.length).toBeTruthy();
    }
  });

  it("titles say ರೇಟ್, the word most searches use, and a town's description names only grades its page shows", () => {
    const sagara = MARKET_PLACES.find((place) => place.slug === "sagara")!;
    expect(marketSeo(sagara).kn.title).toMatch(/^ಸಾಗರ ಅಡಿಕೆ ರೇಟ್ ಇಂದು · /);
    expect(marketSeo(sagara).kn.description).toContain("ಧಾರಣೆ");
    expect(seoPage("/variety/rashi")?.kn.title).toMatch(/^ರಾಶಿ ಅಡಿಕೆ ರೇಟ್ ಇಂದು · /);
    expect(seoPage("/prices")?.kn.title).toMatch(/^ಅಡಿಕೆ ರೇಟ್ ಇಂದು · /);
    // Without the written page's grades (the app) no grade is named; with them, only those.
    expect(marketSeo(sagara).kn.description).not.toMatch(/ಬೆಟ್ಟೆ|ರಾಶಿ/);
    const shown = marketSeo(sagara, [{ kn: "ರಾಶಿ", en: "Rashi" }, { kn: "ಚಾಲಿ", en: "Chali" }]);
    expect(shown.kn.description).toContain("ರಾಶಿ, ಚಾಲಿ ಮತ್ತು ಇತರ ತಳಿಗಳು");
    expect(shown.kn.description).not.toContain("ಬೆಟ್ಟೆ");
    expect(shown.en.description).toContain("Rashi, Chali and more");
    expect(shown.en.description).not.toContain("Bette");
    // Title stays evergreen so slower crawls never display a stale date; description carries the fresh dated rate.
    const dated = withSnippet(shown, snippetFrom([{ name: "ರಾಶಿ", date: "2026-12-03", price: 40464 }], 2, "2026-12-03"));
    expect(dated.kn.title).toBe(marketSeo(sagara).kn.title);
    expect(dated.kn.description.startsWith("3 ಡಿಸೆಂಬರ್ ಧಾರಣೆ: ರಾಶಿ ₹40,464.")).toBe(true);
    expect(isWrittenForPath({ path: "/market/sagara", canonicalPath: "/market/sagara" }, "/market/sagara")).toBe(true);
    expect(isWrittenForPath({ path: "/market/sagara/", canonicalPath: "/market/sagara" }, "/market/sagara/")).toBe(true);
    expect(isWrittenForPath({ path: "/market/sagara", canonicalPath: "/" }, "/market/sagara")).toBe(false);
    expect(searchablePath("/market/sagara/")).toBe(true);
    expect(searchablePath("/variety/rashi/")).toBe(true);
  });

  it("serves private client-only pages through the noindex shell, and nothing else", () => {
    const rules = readFileSync("frontend/public/_redirects", "utf8").split("\n").filter((line) => line.trim() && !line.startsWith("#"))
      .map((line) => line.trim().split(/\s+/));
    expect(rules.filter(([, , status]) => status === "200").map(([from, to]) => [from, to])).toEqual([["/workspace", "/404"], ["/data-quality", "/404"], ["/account", "/404"]]);
    expect(rules.every(([from]) => !from.includes("*"))).toBe(true);
  });

  it("keeps titles evergreen while dating fresh meta descriptions, emitting WebPage/Dataset JSON-LD, and blocking UI chrome from snippets", () => {
    const home = seoPage("/")!;
    const rows = [
      { name: "ರಾಶಿ", date: "2026-11-19", price: 52400 }, { name: "ರಾಶಿ", date: "2026-11-18", price: 51000 }, // a day older: not quoted under the 19 Nov date
      { name: "ರಾಶಿ", date: "2026-11-01", price: 40000 }, // too old to share the 19 Nov date
      { name: "ಚಾಲಿ", date: "2026-11-19", price: 46000 }, { name: "ಬೆಟ್ಟೆ", date: "2026-11-19", price: 50000 },
    ];
    const dated = withSnippet(home, snippetFrom(rows, 2, "2026-11-19"));
    expect(dated.kn.title).toBe(home.kn.title);
    expect(dated.kn.description).toMatch(/^19 ನವೆಂಬರ್ ಧಾರಣೆ: ರಾಶಿ ₹52,400, ಚಾಲಿ ₹46,000\. ಇಂದಿನ/);
    expect(dated.en).toEqual(home.en);
    // Rates a week old keep the plain description.
    expect(withSnippet(home, snippetFrom(rows, 2, "2026-11-27"))).toBe(home);
    expect(withSnippet(home, snippetFrom([], 2, "2026-11-19"))).toBe(home);
    const rashi = seoPage("/variety/rashi")!;
    const variety = withSnippet(rashi, snippetFrom(rows.slice(0, 2).map((row) => ({ ...row, name: "" })), 1, "2026-11-20"));
    expect(variety.kn.title).toBe(rashi.kn.title);
    expect(variety.kn.description.startsWith("19 ನವೆಂಬರ್ ಧಾರಣೆ: ₹52,400. ")).toBe(true);

    // Structured data: WebPage carries dateModified when verified; Dataset satisfies Google's >=50 char description rule.
    const webPage = webPageJsonLd("https://adikenaadi.com", seoPage("/market/shivamogga")!, "2026-12-11");
    expect(webPage).toMatchObject({ "@type": "WebPage", dateModified: "2026-12-11", url: "https://adikenaadi.com/market/shivamogga" });
    expect(webPageJsonLd("https://adikenaadi.com", seoPage("/analytics")!)).not.toHaveProperty("dateModified");
    const dataset = datasetJsonLd("https://adikenaadi.com", seoPage("/analytics")!, { dateModified: "2026-12-11" });
    expect(dataset["@type"]).toBe("Dataset");
    expect(dataset.description.length).toBeGreaterThanOrEqual(50);
    expect(dataset.dateModified).toBe("2026-12-11");
    expect(dataset.license).toMatchObject({
      "@type": "CreativeWork",
      url: "https://adikenaadi.com/#data-terms",
    });

    // UI jump links and filter bars carry data-nosnippet and whitespace separators so Google never scrapes "MAMCOSTSSTMS".
    const homeHtmlRendered = render(<HomePage />);
    expect(homeHtmlRendered).toContain('<div class="home-filters" data-nosnippet=""');
    expect(homeHtmlRendered).toContain('<nav class="home-sections" data-nosnippet=""');
    const navMatch = /<nav class="home-sections"[^>]*>([\s\S]*?)<\/nav>/.exec(homeHtmlRendered)?.[1] ?? "";
    expect(navMatch.replace(/<[^>]+>/g, "")).toBe("MAMCOS TSS TMS Sirsi TUMCOS APMC");
  });
});


describe("on this day in past years", () => {
  it("finds the same date each year, the week around it, and 28 February for 29 February", async () => {
    const { pastYears, sameDayIn, weekAround } = await import("../services/onThisDay");
    expect(sameDayIn(2025, "2028-02-29")).toBe("2025-02-28");
    expect(sameDayIn(2024, "2028-02-29")).toBe("2024-02-29");
    expect(weekAround("2025-12-01")).toEqual({ from: "2025-11-28", to: "2025-12-04" });
    expect(pastYears("2026-12-04").map((year) => year.target)).toEqual(["2025-12-04", "2024-12-04", "2023-12-04", "2022-12-04", "2021-12-04"]);
  });

  it("uses the exact day, else the one report or the average of the week's reports, never another variety", async () => {
    const { yearFigure, weekAround } = await import("../services/onThisDay");
    // Sagar APMC, AGMARKNET daily history (read from the API on 4 Dec 2026).
    const rows = [
      { reporting_date: "2025-12-04", variety_name: "Rashi", grade: "Local", modal_price: 58570 },
      { reporting_date: "2025-12-04", variety_name: "Chali", grade: "Local", modal_price: 41900 },
      { reporting_date: "2025-12-02", variety_name: "Rashi", grade: "Local", modal_price: 57270 },
      { reporting_date: "2025-12-01", variety_name: "Rashi", grade: "Local", modal_price: 58515 },
    ];
    const at = (target: string) => ({ year: Number(target.slice(0, 4)), target, ...weekAround(target) });
    expect(yearFigure(at("2025-12-04"), rows, "Rashi", "Local")).toMatchObject({ kind: "day", price: 58570, date: "2025-12-04" });
    // 3 Dec 2025 had no report: 1, 2 and 4 Dec fall in its week.
    expect(yearFigure(at("2025-12-03"), rows, "Rashi", "Local")).toMatchObject({ kind: "week", price: Math.round((58570 + 57270 + 58515) / 3), reports: 3 });
    expect(yearFigure(at("2025-12-07"), rows, "Rashi", "Local")).toMatchObject({ kind: "near", price: 58570, date: "2025-12-04" });
    expect(yearFigure(at("2025-12-20"), rows, "Rashi", "Local")).toMatchObject({ kind: "none", price: null });
    expect(yearFigure(at("2025-12-04"), rows, "Bette", "Local").kind).toBe("none");
  });

  it("takes KRAMA's report of the same APMC only for a year AGMARKNET has none that week, and marks it", async () => {
    const { pastYearFigure, kramaQuotes, weekAround } = await import("../services/onThisDay");
    const at = (target: string) => ({ year: Number(target.slice(0, 4)), target, ...weekAround(target) });
    const day = (date: string, modal: number | null, extra: object = {}) => ({ observation_date: date, district: "Uttara Kannada", market: "Sirsi APMC",
      source_market_name: "SIRSI", mapping_status: "mapped", variety: "Rashi", grade: "Average", quantity_tonnes: 9, minimum_price: null, maximum_price: null,
      modal_price: modal, price_unit: "INR/quintal", source_key: "krama_arrivals", ...extra });
    // A week with no AGMARKNET report of Rashi; KRAMA has the APMC's own, and rows for other markets, units or sources are dropped.
    const krama = kramaQuotes([day("2025-12-09", 55518), day("2025-12-09", 1, { market: "Sagar APMC" }), day("2025-12-08", 0),
      day("2025-12-10", 54000, { price_unit: null }), day("2025-12-10", 54000, { source_key: "agmarknet_v2_daily" })], "Sirsi APMC");
    expect(krama).toEqual([{ reporting_date: "2025-12-09", variety_name: "Rashi", grade: "Average", modal_price: 55518 }]);
    expect(pastYearFigure(at("2025-12-09"), [], krama, "Rashi", "Local")).toMatchObject({ kind: "day", price: 55518, via: "krama" });
    const agmarknet = [{ reporting_date: "2025-12-07", variety_name: "Rashi", grade: "Local", modal_price: 54800 }];
    expect(pastYearFigure(at("2025-12-09"), agmarknet, krama, "Rashi", "Local")).toMatchObject({ kind: "near", price: 54800 });
    expect(pastYearFigure(at("2025-12-09"), agmarknet, krama, "Rashi", "Local").via).toBeUndefined();
    expect(pastYearFigure(at("2025-12-09"), [], krama, "Chali", "Local")).toMatchObject({ kind: "none", price: null });
    expect(pastYearFigure(at("2025-12-09"), [], undefined, "Rashi", "Local").via).toBeUndefined();
  });

  it("matches a variety across the source's grade renames, and skips a day whose grades it cannot choose between", async () => {
    const { pricesByDate } = await import("../services/onThisDay");
    // Sagar's Rashi is graded "FAQ" in 2021 and "Local" in 2025: still the same variety at the same market.
    expect(pricesByDate([{ reporting_date: "2021-12-07", variety_name: "Rashi", grade: "FAQ", modal_price: 46839 }], "Rashi", "Local").get("2021-12-07")?.price).toBe(46839);
    const two = [
      { reporting_date: "2024-12-04", variety_name: "Rashi", grade: "Grade Range-1", modal_price: 40000 },
      { reporting_date: "2024-12-04", variety_name: "Rashi", grade: "Grade Range-2", modal_price: 45000 },
    ];
    expect(pricesByDate(two, "Rashi", "Grade Range-2").get("2024-12-04")?.price).toBe(45000);
    expect(pricesByDate(two, "Rashi", "Local").has("2024-12-04")).toBe(false);
  });

  it("draws a smooth curve that passes through every point without overshooting it", async () => {
    const { monotonePath } = await import("../services/onThisDay");
    const points = [{ x: 0, y: 100 }, { x: 50, y: 40 }, { x: 100, y: 60 }, { x: 150, y: 60 }];
    const d = monotonePath(points);
    expect(d.startsWith("M0,100")).toBe(true);
    for (const point of points.slice(1)) expect(d).toContain(`${point.x},${point.y}`);
    // Control points stay within each pair's values (no artificial peaks between years).
    const curves = d.replace(/^M[^C]*/, "").split("C").filter(Boolean).map((segment) => segment.split(",").map(Number));
    curves.forEach((segment, index) => {
      const [low, high] = [Math.min(points[index].y, points[index + 1].y), Math.max(points[index].y, points[index + 1].y)];
      expect(segment[1]).toBeGreaterThanOrEqual(low - 1e-9); expect(segment[1]).toBeLessThanOrEqual(high + 1e-9);
      expect(segment[3]).toBeGreaterThanOrEqual(low - 1e-9); expect(segment[3]).toBeLessThanOrEqual(high + 1e-9);
    });
    expect(monotonePath([])).toBe("");
    expect(monotonePath([{ x: 3, y: 4 }])).toBe("M3,4");
  });

  it("breaks the line at a missing year, pads the price range, and measures this year against a past one", async () => {
    const { segments, chartDomain, changeSince } = await import("../services/onThisDay");
    expect(segments([1, 2, null, 4, null, null, 7])).toEqual([{ start: 0, values: [1, 2] }, { start: 3, values: [4] }, { start: 6, values: [7] }]);
    expect(chartDomain([null, null])).toBeNull();
    expect(chartDomain([40000, 50000])).toEqual({ low: 38800, high: 51200 });
    expect(chartDomain([42000])).toEqual({ low: 39900, high: 44100 });
    // Sagar Rashi: 4 Dec 2025 ₹58,570, latest 2026 report ₹43,389.
    expect(changeSince(58570, 43389)).toEqual({ amount: -15181, percent: -25.9 });
    expect(changeSince(null, 43389)).toBeNull();
  });

});

describe("AGMARKNET variety names", () => {
  it("shows Kannada names where one is established, and the source's own spelling otherwise", async () => {
    const { agmarknetVarietyName } = await import("../services/agmarknetVarieties");
    expect(agmarknetVarietyName("Rashi", "kn")).toBe("ರಾಶಿ");
    expect(agmarknetVarietyName("Sippegotu", "kn")).toBe("ಸಿಪ್ಪೆಗೋಟು");
    expect(agmarknetVarietyName("Kole", "kn")).toBe("ಕೊಳೆ");
    expect(agmarknetVarietyName("Pudi", "kn")).toBe("ಪುಡಿ");
    expect(agmarknetVarietyName("Tattibettee", "kn")).toBe("ತಟ್ಟಿಬೆಟ್ಟೆ");
    expect(agmarknetVarietyName("EDI", "kn")).toBe("ಇಡಿ");
    expect(agmarknetVarietyName("Chippu", "kn")).toBe("ಚಿಪ್ಪು");
    expect(agmarknetVarietyName("Hannadike", "kn")).toBe("ಹಣ್ಣಡಿಕೆ");
    expect(agmarknetVarietyName("Cqca", "kn")).toBe("Cqca");
    expect(agmarknetVarietyName("api", "en")).toBe("Api");
    expect(agmarknetVarietyName("Rashi", "en")).toBe("Rashi");

    // Kannada town pages show the established Kannada name on APMC rows and keep the raw source label underneath.
    state.language = "kn";
    state.official = ready({ data: [{ ...quote, id: "hng-1", market_name: "Hanagal APMC", variety_name: "Tattibettee", grade: "Average" }] });
    const knTown = render(<Routes><Route path="/market/:slug" element={<MarketPage />} /></Routes>, "/market/hanagal");
    expect(knTown).toContain("<strong>ತಟ್ಟಿಬೆಟ್ಟೆ</strong>");
    expect(knTown).toContain('<span class="rate-label">Tattibettee · ದರ್ಜೆ: Average</span>');
  });
});

describe("month axes", () => {
  it("labels Kannada months at January like English ones, and a long axis by the year alone", async () => {
    const { monthAxisInterval, monthAxisYears } = await import("../components/chartPalette");
    const { MONTH_NAMES_EN_SHORT, MONTH_NAMES_KN } = await import("../../../shared/dates");
    const months = (names: string[], count: number) => Array.from({ length: count }, (_, index) => `${names[index % 12]} ${2014 + Math.floor(index / 12)}`);
    for (const names of [MONTH_NAMES_EN_SHORT, MONTH_NAMES_KN]) {
      const long = months(names, 156);
      const keep = monthAxisInterval(long) as (index: number, label: string) => boolean;
      expect(long.filter((label, index) => keep(index, label))).toEqual(Array.from({ length: 13 }, (_, year) => `${names[0]} ${2014 + year}`));
      expect(monthAxisYears(long)?.(`${names[0]} 2026`)).toBe("2026");
      // Four years: January and July, each with its month.
      const short = months(names, 48);
      const half = monthAxisInterval(short) as (index: number, label: string) => boolean;
      expect(short.filter((label, index) => half(index, label))).toHaveLength(8);
      expect(monthAxisYears(short)).toBeUndefined();
    }
    expect(monthAxisInterval(["Week 1", ...months(MONTH_NAMES_KN, 30)])).toBe("auto");
  });
});

describe("assistant conversation", () => {
  const answer = (overrides: Partial<AssistantAnswer> = {}): AssistantAnswer => ({
    language: "en", tools: [{ tool: "get_current_prices", status: "ok", title: "Current prices", summary: "", reporting_period: "2026-11-11", args: {} }],
    facts: [{ label: "TSS Sirsi – CHALI", value: 41430, unit: "INR/quintal", basis: "COOPERATIVE_TENDER_AVERAGE", reporting_period: "2026-11-11", source_key: "t", source_name: "TSS", citation: "S1", tool: "get_current_prices" },
      { label: "CPCRI publication", value: "garbled passage text", unit: null, reporting_period: null, source_key: "d", citation: "D1", tool: "search_agricultural_documents" }],
    interpretation: { text: "The latest TSS Chali average at Sirsi was reported on 11 Nov 2026 [S1].", generated_by: "llm", note: "", data_dates: "Price dates: TSS 11 Nov 2026 (1 day old).",
      grounding: { status: "passed", reasons: [], ungrounded_numbers: [], unknown_citations: [], removed_sentences: 1, attempts: 1 } },
    assumptions: [], uncertainty: [], missing: [], limitations: [], excerpts: [],
    citations: [{ ref: "S1", key: "t", kind: "data", label: "TSS tender rates", publisher: "TSS", url: "https://example.test/tss", reporting_period: "2026-11-11", retrieved_at: null }],
    disclaimer: "Market information only.", llm: { status: "used", provider: "workers_ai", model: "qwen", reason: null }, injection_flags: [], answer_text: "",
    planning: "rules", planning_error: null, interaction_id: "11111111-1111-4111-8111-111111111111", duration_ms: 3200, entities: { variety: "Chali" }, ...overrides,
  });
  const renderAnswer = (value: AssistantAnswer, latest = true) => render(<Answer question="Chali price?" answer={value} fresh={false} latest={latest} onAsk={() => undefined} />, "/assistant");

  it("opens on a welcome with examples in the reader's language", () => {
    state.language = "kn";
    const html = render(<AssistantPage />, "/assistant");
    expect(html).toContain("ಹೀಗೆ ಕೇಳಿ ನೋಡಿ");
    for (const topic of ["ದರಗಳು", "ಬೆಳೆ ಆರೈಕೆ", "ಮಾರುಕಟ್ಟೆ ಮತ್ತು ಹವಾಮಾನ"]) expect(html).toContain(topic);
    expect(html).toContain("ರಾಶಿ ಅಡಿಕೆಯ ಇತ್ತೀಚಿನ ದರ ಎಷ್ಟು?");
    expect(html).toContain("ಬೋರ್ಡೋ ದ್ರಾವಣ ತಯಾರಿಕೆ ಹೇಗೆ?");
    expect(html).not.toContain("What is the latest Rashi price?");
    // The assistant has its own mark beside the title, distinct from the site logo in the top bar.
    expect(html).toMatch(/<img src="[^"]*ask-areca-pulse[^"]*\.png" alt="" width="52" height="52" class="assistant-brand-mark"/);
  });

  it("puts the answer first, with linked citations, a rate card and its source", () => {
    const html = renderAnswer(answer());
    expect(html.indexOf("The latest TSS Chali average")).toBeLessThan(html.indexOf("₹41,430"));
    expect(html).toContain('href="#11111111-1111-4111-8111-111111111111-S1"');
    expect(html).toContain('id="11111111-1111-4111-8111-111111111111-S1"');
    expect(html).toContain('<span class="chat-dates-label">Price dates</span>');
    expect(html).toContain("<li>TSS 11 Nov 2026 <small>1 day old</small></li>");
    // Sources start folded; the citation link unfolds them.
    expect(html).toMatch(/<details class="chat-sources-box"><summary><span>Sources · 1<\/span>/);
    expect(html).toMatch(/<img class="chat-avatar" src="[^"]*ask-areca-pulse/);
    // Document passages are cited as sources, never shown as figures.
    expect(html).not.toContain("garbled passage text");
  });

  it("keeps how the answer was made folded away, and in plain words", () => {
    const html = renderAnswer(answer({ llm: { status: "grounding_failed", provider: "workers_ai", model: "qwen", reason: "x" },
      interpretation: { ...answer().interpretation, generated_by: "rules", grounding: { status: "failed", reasons: ["Numbers not present in verified data: 35."], ungrounded_numbers: [35], unknown_citations: [] } } }));
    const folded = html.slice(html.indexOf('<details class="chat-how">'));
    expect(html.indexOf("Numbers not present")).toBeGreaterThan(html.indexOf('<details class="chat-how">'));
    expect(folded).toContain("could not be verified, so this is written directly from the data");
  });

  it("offers share, copy and feedback, and follow-ups only on the latest answer", () => {
    const html = renderAnswer(answer());
    expect(html).toContain('aria-label="Helpful"');
    expect(html).toContain("Copy");
    expect(html).toContain("Compare Chali prices across markets");
    expect(renderAnswer(answer(), false)).not.toContain("Compare Chali prices across markets");
  });

  it("suggests follow-ups the assistant can answer, in Kannada for Kannada readers", () => {
    expect(followUps(answer(), "kn")[0]).toBe("ಚಾಲಿ ದರವನ್ನು ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಹೋಲಿಸಿ");
    const crop = answer({ tools: [{ tool: "search_agricultural_documents", status: "ok", title: "", summary: "", reporting_period: null, args: {} }] });
    expect(followUps(crop, "en")).toContain("How to manage yellow leaf disease?");
    expect(followUps(answer({ tools: [{ tool: "compare_markets", status: "ok", title: "", summary: "", reporting_period: null, args: {} }] }), "en")).not.toContain("Compare Chali prices across markets");
  });
});

describe("price dates in an answer", () => {
  it("shows one line per feed under a label, with the age set apart", () => {
    const html = render(<PriceDates text="Price dates: AGMARKNET daily 6 Nov 2026 (6 days old); MAMCOS 30 Oct 2026 – 3 Nov 2026 (9 days old); AGMARKNET monthly Oct 2026." />);
    expect(html).toContain('<span class="chat-dates-label">Price dates</span>');
    expect(html.match(/<li>/g)).toHaveLength(3);
    expect(html).toContain("<li>MAMCOS 30 Oct 2026 – 3 Nov 2026 <small>9 days old</small></li>");
    expect(html).toContain("<li>AGMARKNET monthly Oct 2026</li>");
  });

  it("shows any other shape of text as it is", () => {
    expect(render(<PriceDates text="No dates" />)).toContain("<span>No dates</span>");
  });
});

describe("rate tile labels", () => {
  it("keeps the place and variety in the title and moves the source and kind of price below", () => {
    expect(rateLabel("AGMARKNET Yellapur APMC – Chali latest modal price", "AGMARKNET daily", "en")).toEqual({ title: "Yellapur APMC · Chali", measure: "latest modal" });
    expect(rateLabel("Sirsi APMC (Uttara Kannada) – Chali modal price", "AGMARKNET daily", "en")).toEqual({ title: "Sirsi APMC · Chali", measure: "modal" });
    expect(rateLabel("TSS Sirsi – RASHI branch average", "TSS", "en")).toEqual({ title: "Sirsi · RASHI", measure: "branch average" });
    expect(rateLabel("MAMCOS median of branch averages – RASHI EDI", "MAMCOS", "en")).toEqual({ title: "Median of branch averages · RASHI EDI", measure: null });
    expect(rateLabel("Karnataka monthly arrival-weighted modal price – Rashi", "AGMARKNET monthly", "kn")).toEqual({ title: "Karnataka monthly · Rashi", measure: "ಆವಕ ಆಧಾರಿತ ಮಾದರಿ ದರ" });
    expect(rateLabel("Reference index – Rashi", "Areca Pulse reference index", "en")).toEqual({ title: "Reference index · Rashi", measure: null });
  });
});

describe("pages search engines may index", () => {
  it("allows every address in the sitemap, including town and variety pages that are not in the menu", async () => {
    const { SEO_PAGES, MARKETS_SEO, marketSeo, varietySeo } = await import("../services/seo-pages");
    const paths = [...SEO_PAGES.map((page) => page.path), MARKETS_SEO.path, ...MARKET_PLACES.map((place) => marketSeo(place).path), ...VARIETIES.map((variety) => varietySeo(variety).path)];
    const blocked = paths.filter((path) => !searchablePath(path));
    expect(blocked).toEqual([]);
    expect(paths.length).toBeGreaterThan(60);
  });

  it("keeps private pages and unknown addresses out", () => {
    for (const path of ["/workspace", "/data-quality", "/account", "/market/atlantis", "/variety/not-a-variety", "/nothing-here"]) expect(searchablePath(path), path).toBe(false);
  });
});

describe("fresh arecanut in towns that publish no fresh rate", () => {
  it("shows the section only in the towns people search, and never presents Sirsi's rate as the town's own", async () => {
    const { FRESH_SEARCH_TOWNS, freshTownText, isFreshRate } = await import("../services/freshArecanut");
    for (const slug of FRESH_SEARCH_TOWNS) {
      const place = MARKET_PLACES.find((item) => item.slug === slug)!;
      const text = freshTownText(place), page = marketSeo(place, [{ kn: "ರಾಶಿ", en: "Rashi" }]);
      expect(text.lead.kn).toMatch(/ಪ್ರತ್ಯೇಕ ದರ ಪ್ರಕಟಿಸುವುದಿಲ್ಲ.*ಶಿರಸಿ/);
      expect(text.lead.en).toMatch(/publish no separate rate.*around Sirsi/);
      expect(page.kn.title.startsWith(`${place.kn} ಅಡಿಕೆ ರೇಟ್ ಇಂದು, ಹಸಿ ಅಡಿಕೆ ದರ`)).toBe(true);
      expect(page.kn.description).toContain("ಹಸಿ ಅಡಿಕೆಗೆ ಶಿರಸಿ ಭಾಗದ ಟೆಂಡರ್ ದರ");
      const html = render(<Routes><Route path="/market/:slug" element={<MarketPage />} /></Routes>, `/market/${slug}`);
      expect(html).toContain("market-fresh");
      expect(html).toContain('href="/variety/fresh-green"');
    }
    expect(marketSeo(MARKET_PLACES.find((item) => item.slug === "sagara")!).kn.title).not.toContain("ಹಸಿ");
    expect(render(<Routes><Route path="/market/:slug" element={<MarketPage />} /></Routes>, "/market/sirsi")).not.toContain("market-fresh");
    expect(isFreshRate({ key: "fresh-green", name: "" }) && isFreshRate({ name: "Raw (FAQ)" })).toBe(true);
    expect(isFreshRate({ key: "rashi", name: "ರಾಶಿ · Rashi (Local)" })).toBe(false);
  });
});

describe("search result descriptions", () => {
  it("keeps every page's description short enough for a results page (Kannada glyphs are wide)", async () => {
    const { SEO_PAGES, MARKETS_SEO, marketSeo, varietySeo } = await import("../services/seo-pages");
    const pages = [...SEO_PAGES, MARKETS_SEO, ...MARKET_PLACES.map(marketSeo), ...VARIETIES.map((variety) => varietySeo(variety))];
    const tooLong = pages.filter((page) => page.kn.description.length > 130).map((page) => `${page.path} (${page.kn.description.length})`);
    expect(tooLong).toEqual([]);
  });
});

describe("social links", () => {
  it("links the official Instagram and X accounts from every page's footer, opening safely in a new tab", () => {
    const html = render(<AppShell />);
    expect(html).toContain('<a href="https://www.instagram.com/naadiadike/" target="_blank" rel="noopener noreferrer" aria-label="Areca Pulse on Instagram, @naadiadike (opens Instagram)"');
    expect(html).toContain('<a href="https://x.com/adikenaadi" target="_blank" rel="noopener noreferrer" aria-label="Areca Pulse on X, @adikenaadi (opens X)"');
    expect(html).toContain('<a href="https://www.youtube.com/@adikenaadi" target="_blank" rel="noopener noreferrer" aria-label="Areca Pulse on YouTube, @adikenaadi (opens YouTube)"');
    expect(html).toContain('<a href="https://www.facebook.com/adikenaadi" target="_blank" rel="noopener noreferrer" aria-label="Areca Pulse on Facebook, adikenaadi (opens Facebook)"');
  });

  it("names the same accounts in the structured data search engines read", () => {
    expect(readFileSync("frontend/index.html", "utf8")).toContain('"sameAs": ["https://www.instagram.com/naadiadike/", "https://x.com/adikenaadi", "https://www.youtube.com/@adikenaadi", "https://www.facebook.com/adikenaadi", "https://whatsapp.com/channel/0029Vb9PA3A3gvWfbmNc7M0q"]');
  });
});

describe("icon scale", () => {
  it("draws every icon at a size from the brand scale, with the default stroke", () => {
    const files = (readdirSync("frontend/src", { recursive: true }) as string[]).filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"));
    const sizes = new Set<string>();
    for (const file of files) {
      const source = readFileSync(`frontend/src/${file}`, "utf8");
      for (const match of source.matchAll(/\bsize=\{(\d+)\}/g)) sizes.add(match[1]);
      expect(source, file).not.toMatch(/strokeWidth=\{/);
    }
    expect([...sizes].sort()).toEqual(["14", "16", "18", "24"]);
  });
});

describe("daily aggregates", () => {
  it("writes periods compactly for phones", () => {
    expect(shortPeriod("2026-11-02", "2026-11-08", MONTH_NAMES_EN, false)).toBe("2–8 Nov");
    expect(shortPeriod("2026-10-26", "2026-11-01", MONTH_NAMES_EN, false)).toBe("26 Oct – 1 Nov");
    expect(shortPeriod("2026-11-01", "2026-11-30", MONTH_NAMES_EN, true)).toBe("Nov 2026");
    expect(shortPeriod("2026-11-02", "2026-11-08", MONTH_NAMES_KN, false)).toBe("2–8 ನವೆಂಬರ್");
  });

  it("leaves out only the empty periods before the first captured day", () => {
    const rows = [0, 0, 2, 0, 3].map((reporting_days, index) => ({ period: String(index), reporting_days }));
    expect(fromFirstCapture(rows).map((row) => row.period)).toEqual(["2", "3", "4"]);
    expect(fromFirstCapture([{ reporting_days: 0 }])).toEqual([]);
  });
});

describe("historical anomaly events", () => {
  const point = (reporting_month: string, weighted_price: number | null, codes: string[] = []) =>
    ({ reporting_month, weighted_price, review_flags: codes.map((code) => ({ code })), refresh_run_id: `run-${reporting_month}` });

  it("turns Rashi's January 2024 dip, flagged on three months, into one blip", () => {
    const events = anomalyEvents([
      point("2023-11", 46302), point("2023-12", 47410.63, ["large_change_to_next"]),
      point("2024-01", 36367.18, ["large_change_from_previous", "large_change_to_next"]),
      point("2024-02", 47117.44, ["large_change_from_previous"]), point("2024-03", 47500),
    ], 0.2);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ kind: "blip", month: "2024-01", before: 47410.63, value: 36367.18, after: 47117.44, refresh_run_id: "run-2024-01" });
    expect(events[0].around).toEqual([46302, 47410.63, 36367.18, 47117.44, 47500]);
  });

  it("tells a lasting move from one that moved again, and says when it is too early to tell", () => {
    const events = anomalyEvents([
      point("2025-01", 40000), point("2025-02", 50000), point("2025-03", 51000),
      point("2025-06", 50000), point("2025-07", 36000), point("2025-08", 41000),
      point("2025-10", 48000), point("2025-11", 60000),
    ], 0.2);
    expect(events.map((event) => [event.month, event.kind, event.kind === "shift" ? event.held : null]))
      .toEqual([["2025-11", "shift", null], ["2025-07", "shift", false], ["2025-02", "shift", true]]);
  });

  it("lists unit and price problems as data issues, and never bridges a gap", () => {
    const events = anomalyEvents([point("2025-01", 40000), point("2025-02", 400, ["unexpected_unit"]), point("2025-04", 60000)], 0.2);
    expect(events).toEqual([expect.objectContaining({ kind: "data", month: "2025-02", codes: ["unexpected_unit"] })]);
  });
});

describe("historical anomaly moves over several months", () => {
  it("merges back-to-back jumps the same way into one move", () => {
    const point = (reporting_month: string, weighted_price: number) => ({ reporting_month, weighted_price, review_flags: [] });
    const events = anomalyEvents([point("2017-02", 20000), point("2017-03", 25000), point("2017-04", 31800), point("2017-05", 32000)], 0.2);
    expect(events).toEqual([expect.objectContaining({ kind: "shift", month: "2017-03", end: "2017-04", from: 20000, to: 31800, held: true })]);
    expect((events[0] as { change: number }).change).toBeCloseTo(0.59);
  });
});

describe("all varieties in one month", () => {
  const row = (variety_name: string, weighted_price: number | null, reporting_month = "2026-10") =>
    ({ variety_name, weighted_price, reporting_month, fetched_at: "2026-11-04T00:00:00Z", source_url: "https://agmarknet.example/report.csv" });
  beforeEach(() => {
    state.language = "en";
    state.monthly = {
      "": { data: { reporting_month: "2026-10", months: ["2026-10", "2026-09"], data: [row("Arecanut-Husk", 4033.78), row("Rashi", 46842), row("Chali", 34412.83), row("Factory", 16615.68)] }, isLoading: false },
      "2026-09": { data: { reporting_month: "2026-09", months: ["2026-10", "2026-09"], data: [row("Rashi", 47503, "2026-09"), row("Chali", 37039, "2026-09")] }, isLoading: false },
    };
  });

  it("lists one row per variety, main grades first, with the change from the month before", () => {
    const html = render(<MonthlySnapshot />);
    expect(html.indexOf(">Main grades<")).toBeLessThan(html.indexOf(">Other grades and by-products<"));
    expect(html.indexOf(">Rashi<")).toBeLessThan(html.indexOf(">Chali<"));
    expect(html.indexOf(">Chali<")).toBeLessThan(html.indexOf(">Arecanut-Husk<"));
    expect(html).toContain("<span class=\"variety-month-currency\">₹</span>46,842");
    // A fall is a red pill; the month it is measured against is said once, in the group heading.
    expect(html).toContain("<span class=\"variety-month-chip hold-down\">↓ 1.4%</span>");
    expect(html).toContain(">change vs Sept<");
    // One row per variety, not a box each, and a switch to re-order them.
    expect(html).toContain("class=\"variety-month-row\"");
    expect(html).toContain(">Usual order<");
    expect(html).toContain(">Biggest move<");
    expect(html).toContain("No Sept report");
    expect(html).toContain("Main grades</span><span class=\"variety-month-count\">2<");
    // The month and source are said once, not on every row.
    expect(html.match(/AGMARKNET CSV/g)).toHaveLength(1);
    expect(html).not.toContain("<table");
  });

  it("makes each tile a button that charts its variety when the page can", () => {
    const html = render(<MonthlySnapshot onPick={() => undefined} />);
    expect(html).toContain("aria-label=\"Show Rashi price history\"");
    expect(html).toContain("Tap a variety to chart its history above.");
    expect(render(<MonthlySnapshot />)).not.toContain("<button type=\"button\" class=\"variety-month-pick\"");
  });

  it("names the main grades in Kannada", () => {
    state.language = "kn";
    expect(render(<MonthlySnapshot />)).toContain(">ರಾಶಿ<");
  });
});

describe("TSS grade names", () => {
  it("uses the Kannada name TSS publishes for every grade only TSS reports", async () => {
    const { TSS_KANNADA } = await import("../../../shared/tss-varieties");
    // TMS Sirsi also reports many of these grades; the grower's name still comes from TSS unless MAMCOS or TUMCOS names it.
    const tssOnly = VARIETIES.filter((variety) => variety.labels.tss?.length === 1 && Object.keys(variety.labels).every((source) => source === "tss" || source === "tms"));
    expect(tssOnly.length).toBeGreaterThan(15);
    for (const variety of tssOnly) expect(variety.kn, variety.key).toBe(TSS_KANNADA[variety.labels.tss![0] as keyof typeof TSS_KANNADA]);
    expect(VARIETIES.find((variety) => variety.key === "fresh-sippe")?.kn).toBe("ಹಸಿ ಅಡಿಕೆ(ಸಿಪ್ಪೆ ಅಡಿಕೆ)");
  });
});

describe("sell-or-hold: selling in parts", () => {
  // Twelve years of a yearly swing on a gentle rise, reported every month.
  const points = Array.from({ length: 142 }, (_, index) => ({
    reporting_month: `${2015 + Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`,
    weighted_price: Math.round(40000 + 3000 * Math.sin((2 * Math.PI * index) / 12) + 150 * index), review_flags: [],
  }));

  it("compares each way of selling on the same past years, after the reader's default costs", () => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-18T06:00:00Z"));
    try {
      state.sellOrHold = { data: { points, varieties: ["Rashi"], from: "2015-01" }, isLoading: false, error: null, refetch: vi.fn() };
      const staged = stagedSelling(points, 11, { annualInterestPercent: 10, weightLossPercent: 0, storagePerQuintalPerMonth: 0 })!;
      const summary = (plan: string) => staged.summaries.find((item) => item.plan === plan)!;
      const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "\u2212" : ""}${Math.abs(value)}%`;
      expect(summary("parts").years).toBe(11);
      const html = render(<SellOrHoldPage />, "/sell-or-hold");
      expect(html).toContain("If you had sold in parts");
      expect(html).toContain("A quarter now, then a quarter every 2 months");
      expect(html).toContain("Selling everything in November (0%)");
      // The figures are coloured spans inside the sentence: the wording is read without tags, the colour with them.
      expect(html).toMatch(/selling in parts came out <span class="hold-(up|down)">/);
      expect(html.replace(/<\/?span[^>]*>/g, "")).toContain(`In the worst year, selling in parts came out ${signed(summary("parts").lowest_percent!)}; waiting 6 months and selling everything came out ${signed(summary("wait6").lowest_percent!)}.`);
      expect(html).toContain(`Better in ${summary("halves").beat_selling_now} of 11 years`);
      state.language = "kn";
      expect(render(<SellOrHoldPage />, "/sell-or-hold")).toContain("ಹಂತ ಹಂತವಾಗಿ ಮಾರಿದ್ದರೆ");
    } finally {
      vi.useRealTimers();
    }
  });

  it("hides the comparison until three complete years exist", () => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-18T06:00:00Z"));
    try {
      state.sellOrHold = { data: { points: points.slice(-30), varieties: ["Rashi"], from: "2024-05" }, isLoading: false, error: null, refetch: vi.fn() };
      expect(render(<SellOrHoldPage />, "/sell-or-hold")).not.toContain("If you had sold in parts");
    } finally {
      vi.useRealTimers();
    }
  });
});
