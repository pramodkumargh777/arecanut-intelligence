/**
 * The crops the site covers and the pages each one has. The menu, the phone tab bar, the footer, the crop menu and old
 * `?commodity=` links all read this list, so a crop shows exactly the pages it has and nothing that would be empty.
 * A new crop is one more entry here once its pages exist.
 */
import { CARDAMOM_GUIDE_PATH, CARDAMOM_PATH } from "./cardamom";
import { GUIDE_PATH } from "./guides";
import { MARKETS_PATH, marketFromPath, marketPath, MARKET_PLACES } from "./markets";
import { PEPPER_COMMODITY_CODE, PEPPER_GUIDE_PATH, PEPPER_PATH, PEPPER_TOWNS_PATH, pepperPlaceBySlug, pepperPlaceFromPath, pepperPlaceOf, pepperTownPath } from "./pepper";

export type CropKey = "arecanut" | "pepper" | "cardamom";
export type PageKind = "rates" | "towns" | "compare" | "sell" | "prices" | "trends" | "guide";
export type Crop = { key: CropKey; code: string; name: { en: string; kn: string }; hint: { en: string; kn: string }; pages: Partial<Record<PageKind, string>> & { rates: string } };

export const CROPS: Crop[] = [
  { key: "arecanut", code: "arecanut", name: { en: "Arecanut", kn: "ಅಡಿಕೆ" }, hint: { en: "Cooperative and APMC rates", kn: "ಸಹಕಾರಿ ಮತ್ತು ಎಪಿಎಂಸಿ ದರಗಳು" },
    pages: { rates: "/", towns: MARKETS_PATH, compare: "/compare", sell: "/sell-or-hold", prices: "/prices", trends: "/analytics", guide: GUIDE_PATH } },
  { key: "pepper", code: PEPPER_COMMODITY_CODE, name: { en: "Black pepper", kn: "ಕಾಳುಮೆಣಸು" }, hint: { en: "Price by town, and an offer check", kn: "ಊರುವಾರು ದರ, ಬೆಲೆ ಸರಿಯೇ ಎಂಬ ಲೆಕ್ಕ" },
    pages: { rates: PEPPER_PATH, towns: PEPPER_TOWNS_PATH, compare: `${PEPPER_PATH}/compare`, sell: `${PEPPER_PATH}/sell-or-wait`, prices: `${PEPPER_PATH}/prices`, guide: PEPPER_GUIDE_PATH } },
  // Small cardamom is sold at auction, not in Karnataka's APMC yards, so it has no towns.
  { key: "cardamom", code: "cardamom", name: { en: "Cardamom", kn: "ಏಲಕ್ಕಿ" }, hint: { en: "Every auction since 2015", kn: "2015 ರಿಂದ ಪ್ರತಿ ಹರಾಜಿನ ದರ" },
    pages: { rates: CARDAMOM_PATH, compare: `${CARDAMOM_PATH}/compare`, sell: `${CARDAMOM_PATH}/sell-or-wait`, prices: `${CARDAMOM_PATH}/prices`, guide: CARDAMOM_GUIDE_PATH } },
];
export const cropByKey = (key: CropKey) => CROPS.find((crop) => crop.key === key)!;
export const cropByCode = (code: string) => CROPS.find((crop) => crop.code === code);

/** The crop an address belongs to; everything outside pepper's and cardamom's own pages is arecanut's. */
export const cropOfPath = (pathname: string): Crop =>
  CROPS.find((crop) => crop.key !== "arecanut" && (pathname === crop.pages.guide || pathname === crop.pages.rates || pathname.startsWith(`${crop.pages.rates}/`))) ?? CROPS[0];

/** What a page is for ("compare", "sell"…), when that is one of the kinds a crop can have. A variety page is arecanut's rates. */
export function pageKindOf(pathname: string): PageKind | null {
  if (pathname.startsWith("/variety/")) return "rates";
  for (const crop of CROPS) for (const [kind, path] of Object.entries(crop.pages)) if (path === pathname) return kind as PageKind;
  return null;
}

/** The town a page is about, in any crop's spelling of its address. */
function townOf(pathname: string) {
  const pepper = pepperPlaceFromPath(pathname);
  return pepper ? { slug: pepper.slug, apmc: pepper.market } : marketFromPath(pathname);
}

/** The same page for another crop: compare stays on compare, Sirsi on Sirsi. A crop without that page opens on its rates. */
export function samePageFor(crop: Crop, pathname: string): string {
  const town = townOf(pathname);
  if (town && crop.key === "pepper") {
    const place = pepperPlaceBySlug(town.slug) ?? (town.apmc ? pepperPlaceOf(town.apmc) : undefined);
    return place ? pepperTownPath(place.slug) : PEPPER_TOWNS_PATH;
  }
  if (town && crop.key === "arecanut") return MARKET_PLACES.some((place) => place.slug === town.slug) ? marketPath(town.slug) : MARKETS_PATH;
  const kind = pageKindOf(pathname);
  return (kind && crop.pages[kind]) ?? crop.pages.rates;
}

/** Pages about arecanut's own data that another crop has nothing like, so the crop's rates open instead. */
const ARECANUT_ONLY = /^\/(overview|monthly-trends|history|forecasts|supply|decision-tools|intelligence)(\/|$)/;
/** Older addresses written with `?commodity=` (/prices?commodity=black_pepper): where they lead now. Undefined to stay. */
export function addressForCommodity(code: string, pathname: string): string | undefined {
  const crop = cropByCode(code);
  if (!crop || crop.key === "arecanut" || cropOfPath(pathname).key !== "arecanut") return undefined;
  return pageKindOf(pathname) || townOf(pathname) || pathname.startsWith(`${MARKETS_PATH}/`) || ARECANUT_ONLY.test(pathname) ? samePageFor(crop, pathname) : undefined;
}
