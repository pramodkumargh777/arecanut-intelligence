/**
 * The account contract shared by the API (api/src/accounts) and the site. Accounts are optional: every public page
 * works without one, and nothing here is needed to read a price.
 */
export type AccountUser = { id: string; name: string; email: string; picture_url: string | null; created_at: string; last_login_at: string };

/** A followed market: a town's slug (MARKET_PLACES) and a variety's key (VARIETIES). */
export type FavouriteMarket = { market: string; variety: string };
export const sameFavourite = (a: FavouriteMarket, b: FavouriteMarket) => a.market === b.market && a.variety === b.variety;

export const ALERT_TYPES = ["at_or_above", "at_or_below"] as const;
export type AlertType = typeof ALERT_TYPES[number];
/** Where the person wants to be told. "email" records the wish only: delivery is not built (docs/ACCOUNTS.md). */
export const ALERT_CHANNELS = ["site", "email"] as const;
export type AlertChannel = typeof ALERT_CHANNELS[number];
/** `market` null: the best cooperative rate in any town, as the on-device price watch works. */
export type AlertInput = { market: string | null; variety: string; type: AlertType; price: number };
export type AccountAlert = AlertInput & { id: string; channel: AlertChannel; active: boolean; created_at: string };
/** The same range as the on-device price watch (services/priceWatch.ts); a test keeps them equal. */
export const ALERT_PRICE_MIN = 1_000;
export const ALERT_PRICE_MAX = 200_000;

/** Pages whose view is fully described by their address, so a saved report reopens exactly as it was. */
export const REPORT_PATHS = ["/prices", "/analytics", "/compare", "/overview"] as const;
export type ReportPath = typeof REPORT_PATHS[number];
export const REPORT_PARAMS = ["commodity", "feed", "variety", "search", "branch", "market", "district", "grade", "from", "to", "period", "sort", "dir", "date"] as const;
export const REPORT_NAME_MAX = 80;
export type ReportInput = { name: string; path: ReportPath; params: Record<string, string> };
export type SavedReport = ReportInput & { id: string; created_at: string; updated_at: string };

export type AccountData = { markets: FavouriteMarket[]; alerts: AccountAlert[]; reports: SavedReport[] };
/** Most of each kind one account can keep. */
export const ACCOUNT_LIMIT = 50;

/** How a sign-in ended, carried back to the site in ?signin=. */
export const SIGNIN_RESULTS = ["ok", "cancelled", "failed", "busy", "unavailable"] as const;
export type SigninResult = typeof SIGNIN_RESULTS[number];
