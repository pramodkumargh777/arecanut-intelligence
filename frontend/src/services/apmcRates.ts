import type { PriceObservation } from "../types";

/** One row of GET /supply/arrival-days: a day's arrivals at an APMC for one variety and grade, with the APMC's own prices. */
export type ArrivalDayRow = {
  observation_date: string; district: string; market: string | null; source_market_name: string; mapping_status: string;
  variety: string; grade: string | null; quantity_tonnes: number | null;
  minimum_price: number | null; maximum_price: number | null; modal_price: number | null; price_unit: string | null; source_key: string;
};
export type ArrivalDays = { rows: ArrivalDayRow[] };

/** An APMC rate as a town card shows it: AGMARKNET's report, or KRAMA's (`via`) when that is the newer one. */
export type ApmcRate = Pick<PriceObservation, "id" | "market_name" | "variety_name" | "grade" | "reporting_date" | "modal_price"> & {
  minimum_price: number | null; maximum_price: number | null; via?: "krama";
};

/** How far back a town card looks for a KRAMA report newer than AGMARKNET's. */
export const KRAMA_FRESH_DAYS = 14;
export const KRAMA_SOURCE = "krama_arrivals";

/**
 * A town's APMC rates, one report per variety and grade, each from whichever source reported that variety last.
 * KRAMA (the state's APMC reporting system) and AGMARKNET carry the same APMC's modal price, and KRAMA often has it a
 * day or three earlier; so where KRAMA's newest report of a variety is newer than AGMARKNET's, KRAMA's rows for that
 * day stand in, marked as KRAMA's. Nothing is averaged or mixed within a variety.
 */
export function freshestApmcRates(agmarknet: ApmcRate[], krama: ArrivalDayRow[], market: string): ApmcRate[] {
  const newestOf = (pairs: [string, string][]) => {
    const newest = new Map<string, string>();
    for (const [variety, date] of pairs) if (date > (newest.get(variety) ?? "")) newest.set(variety, date);
    return newest;
  };
  const agmarknetNewest = newestOf(agmarknet.map((row) => [row.variety_name, row.reporting_date]));
  const usable = krama.filter((row) => row.market === market && row.source_key === KRAMA_SOURCE && row.price_unit === "INR/quintal" && (row.modal_price ?? 0) > 0);
  const kramaNewest = newestOf(usable.map((row) => [row.variety, row.observation_date]));
  const fresher = new Set([...kramaNewest].filter(([variety, date]) => date > (agmarknetNewest.get(variety) ?? "")).map(([variety]) => variety));
  if (!fresher.size) return agmarknet;
  const seen = new Set<string>();
  const kramaRates = usable.filter((row) => {
    const key = `${row.variety}|${row.grade ?? ""}`;
    if (!fresher.has(row.variety) || row.observation_date !== kramaNewest.get(row.variety) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((row): ApmcRate => ({
    id: `krama|${row.observation_date}|${row.variety}|${row.grade ?? ""}`, market_name: market, variety_name: row.variety, grade: row.grade,
    reporting_date: row.observation_date, modal_price: row.modal_price!, minimum_price: row.minimum_price, maximum_price: row.maximum_price, via: "krama",
  }));
  return [...agmarknet.filter((row) => !fresher.has(row.variety_name)), ...kramaRates];
}
