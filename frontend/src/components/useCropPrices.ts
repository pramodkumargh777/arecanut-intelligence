/** The black pepper and cardamom prices a page shows: the build's file with the API's newest reports over it. */
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { calendarDateToTime, DAY_MS } from "../../../shared/dates";
import { api } from "../services/api";
import { CARDAMOM_FILE, fromAuctionTuple, mergeAuctions, type CardamomHub } from "../services/cardamom";
import { coopPepperFrom, coopPepperRates, fromTuple, mergeRows, PEPPER_COMMODITY_CODE, PEPPER_COOPERATIVES, PEPPER_FILE, REFERENCE_WINDOW_DAYS, referenceOn, type CoopPepperRate, type PepperHub, type PepperRow } from "../services/pepper";
import { readJson } from "./CropParts";

/** Both sources are collected twice a day, so an open page asks again every half hour, not every few minutes. */
const LIVE_REFRESH_MS = 30 * 60_000;
const daysBefore = (today: string, days: number) => new Date(calendarDateToTime(today) - days * DAY_MS).toISOString().slice(0, 10);

/**
 * Two weeks of live reports: what the reference price needs on its own, so it is right even without the file, and
 * enough to cover a week of missed rebuilds with it. Either alone is enough to show prices.
 */
export function usePepper(today: string) {
  const file = useQuery({ queryKey: ["pepper-file"], queryFn: () => readJson<PepperHub>(PEPPER_FILE), staleTime: Infinity, retry: 1 });
  const from = daysBefore(today, REFERENCE_WINDOW_DAYS);
  const live = useQuery({
    queryKey: ["pepper-live", from], refetchInterval: LIVE_REFRESH_MS, staleTime: LIVE_REFRESH_MS, retry: 1,
    queryFn: () => api.prices({ commodity: PEPPER_COMMODITY_CODE, from, limit: "1000", include_count: "false" }),
  });
  const recent = useMemo((): PepperRow[] => (live.data?.data ?? []).flatMap((row) =>
    row.modal_price === null || row.minimum_price === null || row.maximum_price === null ? [] : [{ date: row.reporting_date, market: row.market_name, variety: row.variety_name,
      grade: row.grade ?? "", minimum: row.minimum_price, modal: row.modal_price, maximum: row.maximum_price }]), [live.data]);
  const rows = useMemo(() => mergeRows((file.data?.rows ?? []).map(fromTuple), recent), [file.data, recent]);
  const reference = useMemo(() => referenceOn(rows, today), [rows, today]);
  return {
    hub: file.data ?? null, hubPending: file.isPending, rows, recent, reference,
    pending: !rows.length && (file.isPending || live.isPending),
    failed: !rows.length && !file.isPending && !live.isPending,
    retry: () => { void file.refetch(); void live.refetch(); },
  };
}

/** The cooperatives' latest pepper rates: the API's, with the build's for any cooperative that did not answer. */
export function useCoopPepper(hub: PepperHub | null, today: string): CoopPepperRate[] {
  const from = coopPepperFrom(today);
  const live = useQuery({
    queryKey: ["pepper-coop", from], refetchInterval: LIVE_REFRESH_MS, staleTime: LIVE_REFRESH_MS, retry: 1,
    queryFn: () => Promise.all(PEPPER_COOPERATIVES.map((item) => api.cooperativePrices(item.source, item.variety, PEPPER_COMMODITY_CODE, { from })
      .then((body) => coopPepperRates(item, body.data), () => null))),
  });
  return PEPPER_COOPERATIVES.flatMap((item, index) => live.data?.[index] ?? (hub?.coop ?? []).filter((rate) => rate.source === item.source && rate.raw === item.raw));
}

/** Live auctions asked for: enough for the week and month comparisons even if the site has not been rebuilt for weeks. */
const CARDAMOM_LIVE_DAYS = 45;
export function useCardamom(today: string) {
  const file = useQuery({ queryKey: ["cardamom-file"], queryFn: () => readJson<CardamomHub>(CARDAMOM_FILE), staleTime: Infinity, retry: 1 });
  const from = daysBefore(today, CARDAMOM_LIVE_DAYS);
  const live = useQuery({ queryKey: ["cardamom-live", from], refetchInterval: LIVE_REFRESH_MS, staleTime: LIVE_REFRESH_MS, retry: 1, queryFn: () => api.cardamomAuctions(from) });
  const recent = live.data?.data;
  const auctions = useMemo(() => {
    const built = (file.data?.auctions ?? []).map(fromAuctionTuple), newest = built.reduce((latest, item) => item.date > latest ? item.date : latest, "");
    // A database that has fallen behind the build must not take auctions away; one that is up to date may correct them.
    return recent?.length && recent[0].date >= newest || !built.length ? mergeAuctions(built, recent ?? [], from) : mergeAuctions(built, [], from);
  }, [file.data, recent, from]);
  return {
    hub: file.data ?? null, hubPending: file.isPending, auctions, liveFrom: from,
    pending: !auctions.length && (file.isPending || live.isPending),
    failed: !auctions.length && !file.isPending && !live.isPending,
    retry: () => { void file.refetch(); void live.refetch(); },
  };
}
