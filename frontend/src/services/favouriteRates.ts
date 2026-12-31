import { useQueries, useQuery } from "@tanstack/react-query";
import { calendarDateToTime, DAY_MS } from "../../../shared/dates";
import { DEFAULT_COMMODITY } from "../../../shared/commodities";
import { apmcLabelMatches } from "./agmarknetVarieties";
import { api } from "./api";
import { freshestApmcRates, KRAMA_FRESH_DAYS, KRAMA_SOURCE, type ApmcRate, type ArrivalDayRow } from "./apmcRates";
import type { CooperativeQuote } from "./cooperative";
import { COOPERATIVE_ORDER, type MarketPlace } from "./markets";
import type { GrowerVariety } from "./varieties";

/** As far back as the town page looks. */
const WINDOW_DAYS = 45;
const daysBefore = (today: string, days: number) => new Date(calendarDateToTime(today) - (days - 1) * DAY_MS).toISOString().slice(0, 10);

export type FavouriteRate = { source: string; date: string; price: number };

/** Newest report of the variety from each source, side by side and never combined, as on the town's own page. */
export function favouriteRates(place: MarketPlace, variety: GrowerVariety, coop: { source: string; rows: CooperativeQuote[] }[], apmc: ApmcRate[], krama: ArrivalDayRow[]): FavouriteRate[] {
  const newest = <T extends { reporting_date: string }>(rows: T[]) => rows.reduce<T | undefined>((best, row) => !best || row.reporting_date > best.reporting_date ? row : best, undefined);
  const rates = coop.flatMap(({ source, rows }) => {
    const row = newest(rows.filter((item) => item.average_price !== null && variety.labels[source as keyof typeof variety.labels]?.includes(item.variety)));
    return row ? [{ source: source.toUpperCase(), date: row.reporting_date, price: row.average_price! }] : [];
  });
  const matches = (label: string) => apmcLabelMatches(variety.key, label);
  const row = place.apmc ? newest(freshestApmcRates(apmc.filter((item) => item.market_name === place.apmc && matches(item.variety_name)), krama.filter((item) => matches(item.variety)), place.apmc)) : undefined;
  return row ? [...rates, { source: "APMC", date: row.reporting_date, price: row.modal_price }] : rates;
}

/** A followed market's latest rates. Several varieties of one town share its requests. */
export function useFavouriteRates(place: MarketPlace, variety: GrowerVariety, today: string) {
  const sources = COOPERATIVE_ORDER.filter((source) => place.branches[source] && variety.labels[source]);
  const coop = useQueries({ queries: sources.map((source) => ({
    queryKey: ["branch-latest", source, place.branches[source]], queryFn: () => api.branchLatest(source, place.branches[source]!, true),
  })) });
  // By market id, which the database answers from an index; a search by name reads far more rows.
  const markets = useQuery({ queryKey: ["markets", DEFAULT_COMMODITY], queryFn: () => api.markets(DEFAULT_COMMODITY), staleTime: 600_000, enabled: Boolean(place.apmc) });
  const id = markets.data?.find((market) => market.name === place.apmc)?.id;
  const from = daysBefore(today, WINDOW_DAYS), kramaFrom = daysBefore(today, KRAMA_FRESH_DAYS);
  const apmc = useQuery({ queryKey: ["account-apmc", id, from], enabled: Boolean(id),
    queryFn: () => api.prices({ commodity: DEFAULT_COMMODITY, market_id: id, from, limit: "200", sort: "reporting_date", order: "desc", include_count: "false" }) });
  const krama = useQuery({ queryKey: ["market-krama", place.apmc, kramaFrom], enabled: Boolean(place.apmc), retry: false,
    queryFn: () => api.arrivalDays({ market: place.apmc, from: kramaFrom, to: today, source: KRAMA_SOURCE }) });
  const failed = coop.some((query) => query.isError) || markets.isError || apmc.isError;
  return {
    rates: favouriteRates(place, variety, sources.map((source, index) => ({ source, rows: coop[index]?.data?.data ?? [] })), apmc.data?.data ?? [], krama.data?.rows ?? []),
    waiting: !failed && (coop.some((query) => query.isPending) || Boolean(place.apmc && (markets.isPending || (id && apmc.isPending)))),
    failed,
  };
}
