import { describe, expect, it } from "vitest";
import { isValidWatchPrice, readPriceWatch, setPriceWatch, suggestWatchPrice } from "./priceWatch";

describe("price watch", () => {
  it("suggests the next ₹500 step above the best rate", () => {
    expect(suggestWatchPrice(41_941)).toBe(42_000);
    expect(suggestWatchPrice(42_000)).toBe(42_500);
    expect(suggestWatchPrice(null)).toBeNull();
    expect(suggestWatchPrice(0)).toBeNull();
  });

  it("accepts only whole rupee prices in a sensible range", () => {
    expect(isValidWatchPrice(45_000)).toBe(true);
    expect(isValidWatchPrice(999)).toBe(false);
    expect(isValidWatchPrice(200_001)).toBe(false);
    expect(isValidWatchPrice(45_000.5)).toBe(false);
    expect(isValidWatchPrice(Number.NaN)).toBe(false);
  });

  it("keeps one watch per variety and clears it", () => {
    setPriceWatch("rashi", 45_000, "2026-12-25");
    setPriceWatch("chali", 38_000, "2026-12-25");
    expect(readPriceWatch("rashi")).toEqual({ price: 45_000, setOn: "2026-12-25" });
    setPriceWatch("rashi", 46_000, "2026-12-26");
    expect(readPriceWatch("rashi")?.price).toBe(46_000);
    setPriceWatch("rashi", 10, "2026-12-26"); // out of range: ignored
    expect(readPriceWatch("rashi")?.price).toBe(46_000);
    setPriceWatch("rashi", null, "2026-12-26");
    expect(readPriceWatch("rashi")).toBeNull();
    expect(readPriceWatch("chali")?.price).toBe(38_000);
  });
});
