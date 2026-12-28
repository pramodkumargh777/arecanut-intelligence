import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUIDE_FAQ, historyFaq, waitFaq } from "./cropFaq";
import { CARDAMOM_GUIDE_DATA, gradeOf, guidePhotoPath, guidePhotos, LICENCE_URLS, PEPPER_GUIDE_DATA } from "./cropGuides";
import { cardamomFiles, cardamomHubHtml, cardamomLead, cardamomPricesHtml, loadCardamom } from "../../cardamom-build";
import { pepperPagesHtml, loadPepper } from "../../pepper-build";
import { searchablePath } from "../components/AppShell";
import { auctioneerName, auctioneerRecords, cardamomChange, cardamomMonths, checkCardamomOffer, mergeAuctions, monthsBesideLastYear, weekTo, type Auction } from "./cardamom";
import { addressForCommodity, cropByKey, cropOfPath, CROPS, pageKindOf, samePageFor } from "./crops";
import { SEO_PAGES } from "./seo-pages";

let next = 1;
const auction = (date: string, average: number, extra: Partial<Auction> = {}): Auction => ({ id: next++, date, auctioneer: "RNS SPICES", lots: 100, arrived: 10_000, sold: 10_000, minimum: average - 500, average, maximum: average + 500, ...extra });

describe("cardamom averages", () => {
  it("weigh each auction by the kilos it sold", () => {
    expect(weekTo([auction("2026-12-26", 3000, { sold: 30_000 }), auction("2026-12-24", 2000), auction("2026-12-10", 9000)], "2026-12-26")).toMatchObject({ average: 2750, sold: 40_000, auctions: 2, minimum: 1500, maximum: 3500 });
  });

  it("compare whole weeks, and say nothing where there was no auction", () => {
    const list = [auction("2026-12-26", 3300), auction("2026-11-24", 3000)];
    expect(cardamomChange(list, "2026-12-26", 30)).toBeCloseTo(0.1);
    expect(cardamomChange(list, "2026-12-26", 365)).toBeNull();
  });

  it("begin in May 2015, when the record becomes continuous", () => {
    const months = cardamomMonths([auction("2014-11-07", 766), auction("2015-05-04", 660), auction("2025-12-02", 2400), auction("2026-12-01", 2700)]);
    expect(months.map(([month]) => month)).toEqual(["2015-05", "2025-12", "2026-12"]);
    expect(monthsBesideLastYear(months, "2026-12-28")).toEqual([["2026-12", 2400, 2700]]);
    expect(monthsBesideLastYear(months, "2026-12-02")).toEqual([]);
  });

  it("do not credit an auctioneer for selling in a dearer week", () => {
    const list = [auction("2026-11-02", 2000, { auctioneer: "Early" }), auction("2026-11-03", 2000), auction("2026-12-21", 3000, { auctioneer: "Late" }), auction("2026-12-22", 3000)];
    const records = auctioneerRecords(list, "2026-10-01", "2026-12-28");
    expect(records.map((item) => [item.auctioneer, item.average, item.gap])).toEqual([["Late", 3000, 0], ["RNS SPICES", 2500, 0], ["Early", 2000, 0]]);
    expect([auctioneerName("RNS SPICES"), auctioneerName("NEW HILL CARDAMOM PRIVATE LIMITED")]).toEqual(["RNS Spices", "New Hill Cardamom"]);
  });
});

describe("cardamom prices on the page", () => {
  it("drop an auction the source withdrew after the build, but keep the build's when nothing live arrives", () => {
    const built = [auction("2026-12-26", 2800, { id: 11 }), auction("2026-12-24", 2700, { id: 10 }), auction("2026-10-01", 2600, { id: 1 })];
    expect(mergeAuctions(built, [{ ...built[0], average: 2810 }], "2026-12-01").map((item) => [item.id, item.average])).toEqual([[11, 2810], [1, 2600]]);
    expect(mergeAuctions(built, [], "2026-12-01")).toHaveLength(3);
  });

  it("judge an offer against the week's average and its cheapest lot", () => {
    const verdict = (offer: number) => checkCardamomOffer(offer, 50, { average: 2800, minimum: 2300 })?.verdict;
    expect([3000, 2800, 2500, 2200].map(verdict)).toEqual(["above", "about", "below", "under_lowest"]);
    expect(checkCardamomOffer(2500, 0, { average: 2800, minimum: 2300 })).toBeNull();
  });
});

describe("each crop's own pages", () => {
  it("are all searchable and written for search", () => {
    for (const crop of CROPS) for (const path of Object.values(crop.pages)) {
      expect(searchablePath(path), path).toBe(true);
      expect(cropOfPath(path).key, path).toBe(crop.key);
      if (crop.key !== "arecanut") expect(SEO_PAGES.some((page) => page.path === path), path).toBe(true);
    }
    for (const page of SEO_PAGES.filter((item) => cropOfPath(item.path).key !== "arecanut")) {
      expect(page.kn.title.length, page.path).toBeLessThanOrEqual(70);
      expect(page.kn.description.length, page.path).toBeLessThanOrEqual(165);
    }
  });

  it("keep the reader on the same kind of page, or on the crop's prices when it has no such page", () => {
    const [arecanut, pepper, cardamom] = (["arecanut", "pepper", "cardamom"] as const).map(cropByKey);
    expect(samePageFor(pepper, "/compare")).toBe("/black-pepper/compare");
    expect(samePageFor(cardamom, "/black-pepper/sell-or-wait")).toBe("/cardamom/sell-or-wait");
    expect(samePageFor(arecanut, "/cardamom/prices")).toBe("/prices");
    expect(samePageFor(cardamom, "/market/sirsi")).toBe("/cardamom");
    expect(samePageFor(cardamom, "/black-pepper/towns")).toBe("/cardamom");
    expect([samePageFor(pepper, "/market/sirsi"), samePageFor(arecanut, "/black-pepper/sirsi")]).toEqual(["/black-pepper/sirsi", "/market/sirsi"]);
    expect([samePageFor(pepper, "/market/tumakuru"), samePageFor(arecanut, "/black-pepper/belur")]).toEqual(["/black-pepper/towns", "/market"]);
    expect(samePageFor(pepper, "/variety/rashi")).toBe("/black-pepper");
    expect(pageKindOf("/black-pepper/sirsi")).toBeNull();
  });

  it("answer older addresses that named the crop in a parameter", () => {
    const old = (path: string, code = "black_pepper") => addressForCommodity(code, path);
    expect([old("/market"), old("/prices"), old("/sell-or-hold"), old("/analytics"), old("/overview"), old("/market/sirsi")]).toEqual(
      ["/black-pepper/towns", "/black-pepper/prices", "/black-pepper/sell-or-wait", "/black-pepper", "/black-pepper", "/black-pepper/sirsi"]);
    expect([old("/prices", "cardamom"), old("/prices", "arecanut"), old("/prices", "coffee"), old("/assistant"), old("/cardamom")]).toEqual(["/cardamom/prices", undefined, undefined, undefined, undefined]);
  });
});

const ARCHIVE = "data-platform/forecasting/daily_archive_cardamom";
describe.skipIf(!existsSync(ARCHIVE))("the committed cardamom archive", () => {
  it("builds the pages' files and their written HTML", async () => {
    const build = (await loadCardamom(ARCHIVE))!, files = cardamomFiles(build);
    expect(build.auctions.length).toBeGreaterThan(5_900);
    expect(build.hub.months.length).toBeGreaterThan(130);
    // One a year from 2015, and none of the few records left out: docs/CARDAMOM.md lists them.
    expect([...files.keys()].filter((path) => path.includes("year-"))).toHaveLength(build.hub.years[1] - 2014);
    expect(build.auctions.some((item) => [1619, 2692, 4575, 5843].includes(item.id))).toBe(false);
    const html = cardamomHubHtml(build);
    expect(html).toContain("ಇಂದಿನ ಏಲಕ್ಕಿ ಧಾರಣೆ");
    expect(html).not.toMatch(/NaN|undefined|null/);
    // Today's price on every page is the newest auction's, with no API to put the archive in order.
    const newest = build.auctions.reduce((latest, item) => item.date > latest ? item.date : latest, "");
    for (const written of [html, cardamomPricesHtml(build)]) expect(written.match(/<time datetime="([^"]+)"/)![1]).toBe(newest);
    expect(cardamomLead({ ...build, today: newest })).toMatch(new RegExp(`^${Number(newest.slice(8))} .+₹`));
  });
});

describe("black pepper's compare, explore and sell pages", () => {
  it("are written from the archive for every address the search list has", async () => {
    const pages = pepperPagesHtml((await loadPepper("data-platform/forecasting/daily_archive_black_pepper"))!);
    for (const page of SEO_PAGES.filter((item) => item.path.startsWith("/black-pepper/"))) expect(pages.get(page.path), page.path).toMatch(/^<main class="static-page"><h1>(?!.*(?:NaN|undefined)).+<\/main>$/s);
  });
});

describe("the harvest guides", () => {
  it("grade by the stricter of the two limits, and say what the next grade needs", () => {
    const limits = PEPPER_GUIDE_DATA.grades.limits[0].limits;
    expect(limits).toEqual({ special: { moisture: 11, litre: 500 }, standard: { moisture: 12, litre: 490 } });
    expect(gradeOf(limits, 11, 500)).toEqual({ grade: "special", held: [], next: null });
    expect(gradeOf(limits, 11, 495)).toMatchObject({ grade: "standard", held: ["litre"], next: { litre: 500 } });
    expect(gradeOf(limits, 12.5, 520)).toMatchObject({ grade: "below", held: ["moisture"], next: { moisture: 12 } });
    expect(CARDAMOM_GUIDE_DATA.grades.limits[0].limits).toEqual({ special: { moisture: 11, litre: 435 }, standard: { moisture: 13, litre: 385 } });
  });

  it("have every photo they name, with the credit its licence asks for", () => {
    for (const guide of [PEPPER_GUIDE_DATA, CARDAMOM_GUIDE_DATA]) {
      for (const photo of guidePhotos(guide)) {
        expect(existsSync(`frontend/public${guidePhotoPath(photo.file)}`), photo.file).toBe(true);
        expect(photo.author && LICENCE_URLS[photo.licence]).toBeTruthy();
      }
      for (const extension of [".jpg", "-800.webp"]) expect(existsSync(`frontend/public${guidePhotoPath(guide.hero.file, extension)}`)).toBe(true);
    }
  });
});

describe("the questions written for search", () => {
  const months = Array.from({ length: 144 }, (_, index): [string, number] => [`${2015 + Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`, 1000 + index * 10]);
  const prices = { key: "cardamom" as const, months, today: "2026-12-28", format: (price: number) => `₹${Math.round(price)}` };

  it("give the yearly averages of ten years ago, five, last year and this one", () => {
    const [change, record] = historyFaq(prices);
    expect(change.a.en).toContain("2016 ₹1175, 2021 ₹1775, 2025 ₹2255, 2026 (so far) ₹2375");
    expect(record.a.en).toContain("December 2026, at ₹2430");
    expect(historyFaq({ ...prices, months: months.slice(-14) })).toEqual([]);
  });

  it("count past years for a wait, leave out the running month, and promise nothing", () => {
    const [wait] = waitFaq(prices);
    // Eleven Decembers, 2015 to 2025, each followed by a dearer March and June; December 2026 is still running.
    expect(wait.a.en).toContain("higher 3 months later in 11 of 11 years, and 6 months later in 11 of 11 years");
    expect(wait.a.en).toContain("gives no forecast");
  });

  it("answer in both languages on every guide", () => {
    for (const [path, items] of Object.entries(GUIDE_FAQ)) for (const item of items) expect([item.q.kn, item.q.en, item.a.kn, item.a.en].every((text) => text.length > 8), path).toBe(true);
  });
});
