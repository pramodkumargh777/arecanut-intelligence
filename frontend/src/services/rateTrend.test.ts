import { describe, expect, it } from "vitest";
import { thenAndNow, TREND_BOX, trendOf, trendShape } from "./rateTrend";

const row = (date: string, price: number | null) => ({ date, price });
const days = (...items: [string, number | null][]) => items.map(([day, price]) => row(`2026-12-${day}`, price));

describe("the 30-day line beside a rate", () => {
  it("takes the 30 days to the newest report, oldest first, without empty prices", () => {
    const trend = trendOf([...days(["20", 41_000], ["05", 42_000], ["26", 40_000], ["12", null], ["15", 41_500]), row("2026-11-20", 45_000)]);
    expect(trend?.map((item) => item.date)).toEqual(["2026-12-05", "2026-12-15", "2026-12-20", "2026-12-26"]);
  });

  it("draws nothing from too few reports or a single week", () => {
    expect(trendOf(days(["05", 42_000], ["15", 41_000], ["26", 40_000]))).toBeNull();
    expect(trendOf(days(["22", 42_000], ["23", 41_000], ["24", 40_000], ["26", 40_500]))).toBeNull();
    expect(trendOf([])).toBeNull();
  });

  it("draws nothing where another quality is mixed in, but keeps a real fall", () => {
    expect(trendOf(days(["02", 70_000], ["09", 35_000], ["16", 71_000], ["23", 70_500]))).toBeNull();
    expect(trendOf(days(["02", 50_000], ["09", 46_000], ["16", 43_000], ["23", 40_000]))).not.toBeNull();
  });

  it("keeps a small move small and a large one inside the box", () => {
    const heights = (prices: number[]) => { const y = trendShape(prices.map((price, index) => row(`2026-12-0${index + 1}`, price) as { date: string; price: number })).map((point) => point.y); return Math.max(...y) - Math.min(...y); };
    expect(heights([40_000, 40_050, 40_000])).toBeLessThan(TREND_BOX.height * 0.05);
    expect(heights([40_000, 60_000, 40_000])).toBeLessThanOrEqual(TREND_BOX.height);
  });
});

describe("this year beside last year", () => {
  const town = (slug: string, months: Record<string, number[]>) => ({ slug, months: new Map(Object.entries(months)) });
  const full = (slug: string, now: number) => town(slug, { "2025-11": [500, 510, 520], "2026-11": [now, now, now], "2025-12": [500, 510, 520], "2026-12": [now] });

  it("uses the newest month enough towns can be compared in, dearest first", () => {
    expect(thenAndNow([full("a", 400), full("b", 430), full("c", 410), full("d", 420)])).toEqual({ month: "2026-11", towns: [["b", 510, 430], ["d", 510, 420], ["c", 510, 410], ["a", 510, 400]] });
  });

  it("leaves out a town with too few reports, and shows nothing with too few towns", () => {
    const thin = town("thin", { "2025-11": [500, 510], "2026-11": [400, 400, 400] });
    expect(thenAndNow([full("a", 400), full("b", 430), full("c", 410), full("d", 420), thin])?.towns.map(([slug]) => slug)).not.toContain("thin");
    expect(thenAndNow([full("a", 400), full("b", 430), full("c", 410), thin])).toBeNull();
  });

  const both = (slug: string, now: number) => town(slug, { "2025-11": [500, 510, 520], "2026-11": [now, now, now], "2025-12": [500, 510, 520], "2026-12": [now, now, now] });
  it("goes back a month for a town it must show, and puts those towns first", () => {
    const others = [both("a", 440), both("b", 430), both("c", 420), both("d", 410)];
    expect(thenAndNow(others)?.month).toBe("2026-12");
    const data = thenAndNow([...others, full("sirsi", 400)], { must: ["sirsi"], wanted: ["d", "absent"] });
    expect(data?.month).toBe("2026-11");
    expect(data?.towns.map(([slug]) => slug)).toEqual(["sirsi", "d", "a", "b", "c"]);
  });

  it("leaves out a town where another quality was reported under the same name", () => {
    const lower = both("lower", 220), mixed = town("mixed", { "2025-12": [500, 510, 520], "2026-12": [430, 420, 440, 210] });
    const data = thenAndNow([both("a", 440), both("b", 430), both("c", 420), both("d", 410), lower, mixed], { must: ["lower"], wanted: ["mixed"] });
    expect(data?.towns.map(([slug]) => slug)).toEqual(["a", "b", "c", "d"]);
  });
});
