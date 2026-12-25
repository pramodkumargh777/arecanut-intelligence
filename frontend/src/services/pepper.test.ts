import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPepperHub, checkOffer, detrended, dryFromGreen, latestQuotes, mergeRows, PEPPER_PLACES, pepperPlaceBySlug, pepperRedirects, referenceMonths, referenceOn, type PepperRow } from "./pepper";
import { pepperTownFaq, seasonSentence } from "./pepperContent";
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

describe("black pepper pages", () => {
  it("are searchable, short enough for a results page, and reachable under older spellings", () => {
    for (const place of PEPPER_PLACES) {
      const page = pepperTownSeo(place);
      expect(searchablePath(page.path), page.path).toBe(true);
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
    for (const place of PEPPER_PLACES) expect(build.towns.get(place.slug)?.months.length, place.slug).toBeGreaterThan(12);
    const html = pepperHubHtml(build);
    for (const place of PEPPER_PLACES) expect(html, place.slug).toContain(`href="/black-pepper/${place.slug}"`);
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
