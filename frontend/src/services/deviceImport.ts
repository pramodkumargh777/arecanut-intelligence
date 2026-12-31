import type { AccountData, AlertInput, FavouriteMarket } from "../../../shared/accounts";
import { readDeviceTowns } from "./myTown";
import { readPriceWatches } from "./priceWatch";
import { VARIETIES } from "./varieties";

/**
 * What this device had saved before sign-in, offered to the account once. My Town itself is never moved or changed: it
 * stays a setting of the device, and following a town in the account is a separate choice.
 */
export type DeviceOffer = {
  towns: { market: string; mine: boolean }[];
  alerts: AlertInput[];
  /** Price watches whose variety already has a different alert in the account. The account's price stays. */
  kept: { variety: string; device: number; account: number }[];
};

export function deviceOffer(data: AccountData, towns = readDeviceTowns(), watches = readPriceWatches()): DeviceOffer {
  // A town the account follows in any variety is already covered.
  const followed = new Set(data.markets.map((item) => item.market));
  const offer: DeviceOffer = {
    towns: [...(towns.mine ? [{ market: towns.mine, mine: true }] : []), ...towns.recent.map((market) => ({ market, mine: false }))].filter((town) => !followed.has(town.market)),
    alerts: [], kept: [],
  };
  for (const [variety, { price }] of Object.entries(watches)) {
    if (!VARIETIES.some((item) => item.key === variety)) continue;
    const existing = data.alerts.find((alert) => alert.market === null && alert.variety === variety && alert.type === "at_or_above");
    if (!existing) offer.alerts.push({ market: null, variety, type: "at_or_above", price });
    else if (existing.price !== price) offer.kept.push({ variety, device: price, account: existing.price });
  }
  return offer;
}

/** Recent towns alone are browsing, not a preference, so they do not raise the question by themselves. */
export const worthOffering = (offer: DeviceOffer) => offer.alerts.length > 0 || offer.towns.some((town) => town.mine);

export const offeredMarkets = (towns: string[], variety: string): FavouriteMarket[] => towns.map((market) => ({ market, variety }));

const answeredKey = (userId: string) => `ani-import-answered:${userId}`;
/** Asked once per account on each device, whatever the answer; Account settings can ask again. */
export function importAnswered(userId: string) { try { return localStorage.getItem(answeredKey(userId)) === "1"; } catch { return true; } }
export function rememberImportAnswer(userId: string) { try { localStorage.setItem(answeredKey(userId), "1"); } catch { /* Blocked storage holds nothing to import either. */ } }
