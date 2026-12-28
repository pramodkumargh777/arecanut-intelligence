import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPepperHub, checkOffer, coopPepperOn, coopPepperRates, detrended, dryFromGreen, latestQuotes, mergeRows, PEPPER_COOPERATIVES, PEPPER_LISTED, PEPPER_PLACES, pepperAddress, pepperPlaceBySlug, pepperPlaceOf, pepperSources, pepperRedirects, referenceMonths, referenceOn, turningYears, type PepperRow } from "./pepper";
import { pepperFaq, pepperTownFaq, seasonSentence } from "./pepperContent";
import { searchPlaces } from "./markets";
import { pepperTownSeo, seoPage } from "./seo-pages";
import { searchablePath } from "../components/AppShell";
import { loadPepper, pepperHubHtml, pepperLead } from "../../pepper-build";

const row = (market: string, date: string, modal: number, extra: Partial<PepperRow> = {}): PepperRow =>
  ({ market, date, modal, minimum: modal - 1000, maximum: modal + 1000, variety: "Black Pepper", grade: "Local", ...extra });
const YARDS = [row("Sirsi APMC", "2026-12-24", 72000), row("Siddapur APMC", "2026-12-22", 70000), row("Yellapur APMC", "2026-12-24", 67000), row("Sagar APMC", "2026-12-21", 68000)];

describe("black pepper reference price", () => {
  it("is the median of the reference APMCs' latest reports, whatever other APMCs say", () => {
    const rows = [...YARDS, row("Sirsi APMC", "2026-12-20", 10000), ...["Belur APMC", "Koppa APMC", "Madikeri APMC"].map((market) => row(market, "2026-12-24", 35000))];
    expect(referenceOn(rows, "2026-12-25")).toMatchObject({ price: 69000, newest: "2026-12-24" });
  });

  it("is withheld when fewer than two of them reported in two weeks", () => {
    expect(referenceOn([YARDS[0], row("Sagar APMC", "2026-12-01", 68000)], "2026-12-25")).toBeNull();
    expect(referenceMonths([YARDS[0]])).toEqual([]);
  });

  it("marks far-off reports and keeps two labels from one day apart instead of averaging them", () => {
    const rows = [...YARDS, row("Koppa APMC", "2026-12-23", 73000), row("Koppa APMC", "2026-12-23", 30000, { variety: "Other" }), row("Koppa APMC", "2026-12-10", 90000, { variety: "Old" }), row("Belur APMC", "2026-10-01", 35000)];
    expect(latestQuotes(rows, "2026-12-25").filter((quote) => !YARDS.some((yard) => yard.market === quote.market)).map((quote) => [quote.market, quote.modal, quote.standing]))
      .toEqual([["Koppa APMC", 73000, "in_line"], ["Koppa APMC", 30000, "below"]]);
  });

  it("takes a corrected report over the build's copy", () => {
    expect(mergeRows([YARDS[0]], [{ ...YARDS[0], modal: 71000 }]).map((item) => item.modal)).toEqual([71000]);
  });

  it("does not mistake a steady climb for a season", () => {
    const months = Array.from({ length: 120 }, (_, index): [string, number] => [`${2010 + Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`, 10000 * 1.02 ** index]);
    expect(detrended(months)).toHaveLength(108);
    expect(seasonSentence(months)?.en).toMatch(/^No month is dependably better/);
  });
});

describe("a town over the years", () => {
  const years = (prices: number[]) => prices.map((price, index): [number, number, number | null] => [2002 + index, price, null]);

  it("names the newest, highest and lowest years, then the larger turns, and ignores small wobbles", () => {
    const siddapur = years([87, 72, 68, 54, 84, 124, 132, 131, 141, 241, 351, 322, 621, 567, 600, 459, 347, 311, 309, 378, 476, 486, 588, 629, 676]);
    expect(turningYears(siddapur)).toEqual([{ year: 2026, kind: "highest" }, { year: 2005, kind: "lowest" }, { year: 2014, kind: "peak" }, { year: 2020, kind: "dip" }]);
    expect(turningYears(years([100, 200, 90, 150]))).toEqual([{ year: 2005, kind: "latest" }, { year: 2003, kind: "highest" }, { year: 2004, kind: "lowest" }]);
  });
});

describe("cooperative pepper rates", () => {
  const quote = (branch: string, reporting_date: string, average_price: number | null) => ({ branch, variety: "x", reporting_date, minimum_price: average_price, average_price, maximum_price: average_price });
  const [tss, tms, tumcos, raw] = PEPPER_COOPERATIVES;
  const rates = [...coopPepperRates(raw, [quote("Sirsi", "2026-12-26", 9199), quote("Sirsi", "2026-12-22", 9599)]),
    ...coopPepperRates(tumcos, [quote("Channagiri", "2026-12-08", 55629), quote("Channagiri", "2026-12-07", 55629)]),
    ...coopPepperRates(tms, [quote("Sirsi", "2026-12-24", 66878), quote("Sirsi", "2026-10-15", 70000)]),
    ...coopPepperRates(tss, [quote("Sirsi", "2026-12-25", 71294), quote("Sirsi", "2026-12-26", 74019), quote("Yellapur", "2026-10-01", 67119), quote("Siddapur", "2026-12-22", null)])];

  it("show each branch's newest rate, dry before raw, and drop old and missing ones", () => {
    expect(coopPepperOn(rates, "2026-12-27").map((rate) => [rate.source, rate.raw, rate.branch, rate.average]))
      .toEqual([["tss", false, "Sirsi", 74019], ["tms", false, "Sirsi", 66878], ["tumcos", false, "Channagiri", 55629], ["tss", true, "Sirsi", 9199]]);
    expect(coopPepperOn(rates, "2026-12-27", "sirsi").map((rate) => rate.source)).toEqual(["tss", "tms", "tss"]);
  });

  it("compare a branch only with its own recent report, never a re-dated TUMCOS record", () => {
    expect(coopPepperOn(rates, "2026-12-27").map((rate) => rate.change?.amount ?? null)).toEqual([2725, null, null, -400]);
  });

  it("answer their own questions without moving the reference price", () => {
    const answers = pepperFaq(YARDS, "2026-12-27", null, rates).map((item) => item.a.en);
    expect(answers[0]).toContain("₹690 a kg");
    expect(answers.filter((text) => text.includes("TSS Sirsi ₹740") && text.includes("TMS Sirsi ₹669") && !text.includes("₹92"))).toHaveLength(1);
    expect(answers.filter((text) => text.includes("TSS Sirsi ₹92"))).toHaveLength(1);
  });
});

describe("black pepper calculators", () => {
  it("compares an offer with the reference and lowers the bar for wetter pepper", () => {
    expect(checkOffer(620, 100, 12, 70000)).toMatchObject({ fair: 700, difference: -80, total: -8000, verdict: "well_below" });
    expect(checkOffer(700, 50, 12, 70000)?.verdict).toBe("same");
    expect(checkOffer(668, 100, 16, 70000)).toMatchObject({ verdict: "same" });
    expect(checkOffer(0, 100, 12, 70000)).toBeNull();
    expect(checkOffer(700, 100, 95, 70000)).toBeNull();
  });

  it("turns green berries into dry pepper at IISR's recovery", () => {
    const dried = dryFromGreen(200, 70000)!;
    expect([dried.low.dry, dried.high.dry, dried.low.value, Math.round(dried.high.green_price)]).toEqual([66, 74, 46200, 259]);
  });
});

describe("choosing black pepper in the top bar", () => {
  it("leads each arecanut page to the pepper page that answers the same question", () => {
    expect(pepperAddress("/")).toBe("/black-pepper");
    expect(pepperAddress("/market/sirsi")).toBe("/black-pepper/sirsi");
    expect(pepperAddress("/market/tumakuru")).toBe("/market?commodity=black_pepper");
    expect(pepperAddress("/sell-or-hold")).toBe("/black-pepper#pepper-at-wait");
    for (const path of ["/market", "/compare", "/prices", "/analytics", "/overview", "/forecasts"]) expect(pepperAddress(path), path).toBeUndefined();
  });

  it("finds a pepper town by name, older spelling, district or cooperative", () => {
    const find = (text: string) => searchPlaces(PEPPER_PLACES, text, (place) => pepperSources(place.slug));
    expect(find("bangalore").best?.slug).toBe("bengaluru");
    expect(find("kodagu").towns.map((place) => place.slug)).toEqual(["madikeri", "gonikoppal", "somwarpet", "kushalnagar"]);
    expect(find("tss").towns.map((place) => place.slug)).toEqual(["sirsi", "siddapur", "yellapur"]);
  });
});

describe("black pepper pages", () => {
  it("are searchable, short enough for a results page, and reachable under older spellings", () => {
    for (const place of PEPPER_PLACES) {
      const page = pepperTownSeo(place);
      expect(searchablePath(page.path), page.path).toBe(place.history !== "few");
      // Dated in front at build time ("23 ಡಿಸೆಂಬರ್: ಕೆ.ಜಿ.ಗೆ ₹698. "), and still whole in a results page.
      expect(page.kn.description.length + pepperLead("2026-12-23", 69800, "2026-12-25").length, page.path).toBeLessThanOrEqual(130);
      expect(page.kn.title.length, page.path).toBeLessThanOrEqual(76);
    }
    expect(searchablePath("/black-pepper/atlantis")).toBe(false);
    expect(seoPage("/black-pepper")?.kn.title).toContain("ಕಾಳುಮೆಣಸು");
    expect(pepperPlaceBySlug("sakaleshpura")?.slug).toBe("sakleshpur");
    const from = pepperRedirects().map((line) => line.split(" ")[0]);
    expect(new Set(from).size).toBe(from.length);
  });

  it("have real history behind every town, and never offer a far-off report without saying so", async () => {
    const dir = "data-platform/forecasting/daily_archive_black_pepper";
    const build = (await loadPepper(dir))!;
    expect(build.hub.months.length).toBeGreaterThan(280);
    // Every APMC of the last year has a page, so no row of the town list is left without a link.
    expect(Object.keys(build.hub.records).filter((market) => !pepperPlaceOf(market) && market !== "Bangalore APMC")).toEqual([]);
    for (const place of PEPPER_PLACES) expect(build.towns.get(place.slug)?.months.length, place.slug).toBeGreaterThan(place.history ? 0 : 12);
    const html = pepperHubHtml(build);
    for (const place of PEPPER_LISTED) expect(html, place.slug).toContain(`href="/black-pepper/${place.slug}"`);
    const last = readdirSync(dir).filter((name) => name.endsWith(".gz")).sort().at(-1)!.slice(0, 7);
    expect(build.hub.months.at(-1)![0] <= last).toBe(true);
    const rows = [...YARDS, row("Belur APMC", "2026-12-23", 35000)];
    const town = { market: "Belur APMC", months: [], years: [], record: { reports: 80, in_line: 20, typical_gap: -0.46 } };
    const answers = pepperTownFaq(pepperPlaceBySlug("belur")!, rows, town as never, "2026-12-25").map((item) => item.a.en).join(" ");
    expect(answers).toMatch(/49% below the reference price/);
    expect(answers).toMatch(/Do not take Belur APMC's report as the price of your pepper/);
    expect(buildPepperHub(rows, "2026-12-25").records["Belur APMC"]).toEqual({ reports: 1, in_line: 0, typical_gap: -0.49 });
  });
});
