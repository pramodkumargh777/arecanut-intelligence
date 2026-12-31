import type { CooperativeQuote, CooperativeSource } from "./cooperative";
import { placeSpellings } from "./places";
import { VARIETIES, type GrowerVariety } from "./varieties";

/**
 * A town with an arecanut market, and the exact name each source publishes it under. A page per town answers searches
 * such as "Sirsi adike rate". Sources are listed side by side on the page and never combined: a MAMCOS branch average,
 * a TSS tender average and an APMC modal price are different prices.
 */
export type MarketPlace = {
  slug: string; en: string; kn: string;
  district: { en: string; kn: string };
  /** Branch names exactly as each cooperative publishes them (case matters). */
  branches: Partial<Record<CooperativeSource, string>>;
  /** The AGMARKNET market name exactly as /markets returns it. */
  apmc?: string;
  /** An older English spelling people still search by (Shimoga, Mangalore), added to the page title. */
  alias?: string;
};

const SHIVAMOGGA = { en: "Shivamogga", kn: "ಶಿವಮೊಗ್ಗ" };
const DAVANAGERE = { en: "Davanagere", kn: "ದಾವಣಗೆರೆ" };
const CHIKKAMAGALURU = { en: "Chikkamagaluru", kn: "ಚಿಕ್ಕಮಗಳೂರು" };
const UTTARA_KANNADA = { en: "Uttara Kannada", kn: "ಉತ್ತರ ಕನ್ನಡ" };
const DAKSHINA_KANNADA = { en: "Dakshina Kannada", kn: "ದಕ್ಷಿಣ ಕನ್ನಡ" };
const TUMAKURU = { en: "Tumakuru", kn: "ತುಮಕೂರು" };
const CHITRADURGA = { en: "Chitradurga", kn: "ಚಿತ್ರದುರ್ಗ" };
const HASSAN = { en: "Hassan", kn: "ಹಾಸನ" };
const UDUPI = { en: "Udupi", kn: "ಉಡುಪಿ" };
const KODAGU = { en: "Kodagu", kn: "ಕೊಡಗು" };
const MYSURU = { en: "Mysuru", kn: "ಮೈಸೂರು" };
const MANDYA = { en: "Mandya", kn: "ಮಂಡ್ಯ" };
const CHAMARAJANAGAR = { en: "Chamarajanagar", kn: "ಚಾಮರಾಜನಗರ" };
const HAVERI = { en: "Haveri", kn: "ಹಾವೇರಿ" };

export const MARKET_PLACES: MarketPlace[] = [
  { slug: "shivamogga", en: "Shivamogga", kn: "ಶಿವಮೊಗ್ಗ", alias: "Shimoga", district: SHIVAMOGGA, branches: { mamcos: "SHIVAMOGGA" }, apmc: "Shimoga APMC" },
  { slug: "sirsi", en: "Sirsi", kn: "ಶಿರಸಿ", district: UTTARA_KANNADA, branches: { tss: "Sirsi", tms: "Sirsi" }, apmc: "Sirsi APMC" },
  { slug: "sagara", en: "Sagara", kn: "ಸಾಗರ", alias: "Sagar", district: SHIVAMOGGA, branches: { mamcos: "SAGARA" }, apmc: "Sagar APMC" },
  { slug: "thirthahalli", en: "Thirthahalli", kn: "ತೀರ್ಥಹಳ್ಳಿ", district: SHIVAMOGGA, branches: { mamcos: "THIRTHAHALLI" }, apmc: "APMC THIRTHAHALLI" },
  { slug: "channagiri", en: "Channagiri", kn: "ಚನ್ನಗಿರಿ", district: DAVANAGERE, branches: { mamcos: "CHANNAGIRI", tumcos: "Channagiri" }, apmc: "Channagiri APMC" },
  { slug: "siddapur", en: "Siddapur", kn: "ಸಿದ್ದಾಪುರ", district: UTTARA_KANNADA, branches: { tss: "Siddapur" }, apmc: "Siddapur APMC" },
  { slug: "yellapur", en: "Yellapur", kn: "ಯಲ್ಲಾಪುರ", district: UTTARA_KANNADA, branches: { tss: "Yellapur" }, apmc: "Yellapur APMC" },
  { slug: "puttur", en: "Puttur", kn: "ಪುತ್ತೂರು", district: DAKSHINA_KANNADA, branches: {}, apmc: "Puttur APMC" },
  { slug: "mangaluru", en: "Mangaluru", kn: "ಮಂಗಳೂರು", alias: "Mangalore", district: DAKSHINA_KANNADA, branches: {}, apmc: "Mangaluru APMC" },
  { slug: "bantwal", en: "Bantwal", kn: "ಬಂಟ್ವಾಳ", district: DAKSHINA_KANNADA, branches: {}, apmc: "Bantwala APMC" },
  { slug: "belthangady", en: "Belthangady", kn: "ಬೆಳ್ತಂಗಡಿ", district: DAKSHINA_KANNADA, branches: {}, apmc: "Belthangdi APMC" },
  { slug: "sullia", en: "Sullia", kn: "ಸುಳ್ಯ", district: DAKSHINA_KANNADA, branches: {}, apmc: "Sulya APMC" },
  { slug: "shikaripura", en: "Shikaripura", kn: "ಶಿಕಾರಿಪುರ", district: SHIVAMOGGA, branches: { mamcos: "SHIKARIPURA" }, apmc: "Shikaripura APMC" },
  { slug: "soraba", en: "Soraba", kn: "ಸೊರಬ", district: SHIVAMOGGA, branches: { mamcos: "SORABA" }, apmc: "Sorabha APMC" },
  { slug: "hosanagara", en: "Hosanagara", kn: "ಹೊಸನಗರ", district: SHIVAMOGGA, branches: { mamcos: "Hosanagara" }, apmc: "Hosanagara APMC" },
  { slug: "bhadravathi", en: "Bhadravathi", kn: "ಭದ್ರಾವತಿ", district: SHIVAMOGGA, branches: { mamcos: "BHADRAVATHI" }, apmc: "Bhadravathi APMC" },
  { slug: "koppa", en: "Koppa", kn: "ಕೊಪ್ಪ", district: CHIKKAMAGALURU, branches: { mamcos: "KOPPA" }, apmc: "Koppa APMC" },
  { slug: "sringeri", en: "Sringeri", kn: "ಶೃಂಗೇರಿ", district: CHIKKAMAGALURU, branches: { mamcos: "SRINGERI" } },
  { slug: "jayapura", en: "Jayapura", kn: "ಜಯಪುರ", district: CHIKKAMAGALURU, branches: { mamcos: "JAYAPURA" } },
  { slug: "tarikere", en: "Tarikere", kn: "ತರೀಕೆರೆ", district: CHIKKAMAGALURU, branches: { mamcos: "Tarikere" }, apmc: "Tarikere APMC" },
  { slug: "kumta", en: "Kumta", kn: "ಕುಮಟಾ", district: UTTARA_KANNADA, branches: {}, apmc: "Kumta APMC" },
  { slug: "honnavar", en: "Honnavar", kn: "ಹೊನ್ನಾವರ", district: UTTARA_KANNADA, branches: {}, apmc: "Honnavar APMC" },
  { slug: "tumakuru", en: "Tumakuru", kn: "ತುಮಕೂರು", alias: "Tumkur", district: TUMAKURU, branches: {}, apmc: "Tumakuru APMC" },
  { slug: "tiptur", en: "Tiptur", kn: "ತಿಪಟೂರು", district: TUMAKURU, branches: {}, apmc: "Tiptur APMC" },
  { slug: "gubbi", en: "Gubbi", kn: "ಗುಬ್ಬಿ", district: TUMAKURU, branches: {}, apmc: "Gubbi APMC" },
  { slug: "huliyar", en: "Huliyar", kn: "ಹುಳಿಯಾರು", district: TUMAKURU, branches: {}, apmc: "Huliyar APMC" },
  { slug: "sira", en: "Sira", kn: "ಶಿರಾ", district: TUMAKURU, branches: {}, apmc: "Sira APMC" },
  { slug: "turuvekere", en: "Turuvekere", kn: "ತುರುವೇಕೆರೆ", district: TUMAKURU, branches: {}, apmc: "Turvekere APMC" },
  { slug: "madhugiri", en: "Madhugiri", kn: "ಮಧುಗಿರಿ", district: TUMAKURU, branches: {}, apmc: "Madhugiri APMC" },
  { slug: "davanagere", en: "Davanagere", kn: "ದಾವಣಗೆರೆ", alias: "Davangere", district: DAVANAGERE, branches: {}, apmc: "Davangere APMC" },
  { slug: "honnali", en: "Honnali", kn: "ಹೊನ್ನಾಳಿ", district: DAVANAGERE, branches: {}, apmc: "Honnali APMC" },
  { slug: "kadur", en: "Kadur", kn: "ಕಡೂರು", district: CHIKKAMAGALURU, branches: {}, apmc: "Kadur APMC" },
  { slug: "birur", en: "Birur", kn: "ಬೀರೂರು", district: CHIKKAMAGALURU, branches: { mamcos: "BIRUR" } },
  { slug: "chikkamagaluru", en: "Chikkamagaluru", kn: "ಚಿಕ್ಕಮಗಳೂರು", alias: "Chikmagalur", district: CHIKKAMAGALURU, branches: {}, apmc: "Chikkamagaluru APMC" },
  { slug: "mudigere", en: "Mudigere", kn: "ಮೂಡಿಗೆರೆ", district: CHIKKAMAGALURU, branches: {}, apmc: "Mudigere APMC" },
  { slug: "chitradurga", en: "Chitradurga", kn: "ಚಿತ್ರದುರ್ಗ", district: CHITRADURGA, branches: {}, apmc: "Chitradurga APMC" },
  { slug: "hosadurga", en: "Hosadurga", kn: "ಹೊಸದುರ್ಗ", district: CHITRADURGA, branches: {}, apmc: "Hosadurga APMC" },
  { slug: "holalkere", en: "Holalkere", kn: "ಹೊಳಲ್ಕೆರೆ", district: CHITRADURGA, branches: {}, apmc: "Holalkere APMC" },
  { slug: "hiriyur", en: "Hiriyur", kn: "ಹಿರಿಯೂರು", district: CHITRADURGA, branches: {}, apmc: "Hiriyur APMC" },
  // Beside Chitradurga, not Mandya: districts flow down the town list in this order, and here its columns end level.
  { slug: "chamarajanagar", en: "Chamarajanagar", kn: "ಚಾಮರಾಜನಗರ", district: CHAMARAJANAGAR, branches: {}, apmc: "Chamarajanagar APMC" },
  { slug: "arasikere", en: "Arasikere", kn: "ಅರಸೀಕೆರೆ", alias: "Arsikere", district: HASSAN, branches: {}, apmc: "Arasikere APMC" },
  { slug: "arakalgud", en: "Arakalgud", kn: "ಅರಕಲಗೂಡು", district: HASSAN, branches: {}, apmc: "Arakalgud APMC" },
  { slug: "holenarasipura", en: "Holenarasipura", kn: "ಹೊಳೆನರಸೀಪುರ", district: HASSAN, branches: {}, apmc: "Holenarsipura APMC" },
  { slug: "kundapura", en: "Kundapura", kn: "ಕುಂದಾಪುರ", alias: "Kundapur", district: UDUPI, branches: {}, apmc: "Kundapura APMC" },
  { slug: "karkala", en: "Karkala", kn: "ಕಾರ್ಕಳ", district: UDUPI, branches: {}, apmc: "Karkala APMC" },
  { slug: "madikeri", en: "Madikeri", kn: "ಮಡಿಕೇರಿ", alias: "Mercara", district: KODAGU, branches: {}, apmc: "Madikeri APMC" },
  { slug: "gonikoppal", en: "Gonikoppal", kn: "ಗೋಣಿಕೊಪ್ಪಲು", district: KODAGU, branches: {}, apmc: "Gonikappal APMC" },
  { slug: "somwarpet", en: "Somwarpet", kn: "ಸೋಮವಾರಪೇಟೆ", district: KODAGU, branches: {}, apmc: "Somvarpet APMC" },
  { slug: "mysuru", en: "Mysuru", kn: "ಮೈಸೂರು", alias: "Mysore", district: MYSURU, branches: {}, apmc: "Mysuru APMC" },
  { slug: "piriyapatna", en: "Piriyapatna", kn: "ಪಿರಿಯಾಪಟ್ಟಣ", alias: "Periyapatna", district: MYSURU, branches: {}, apmc: "Periyapatna APMC" },
  { slug: "kr-nagar", en: "K.R. Nagar", kn: "ಕೆ.ಆರ್. ನಗರ", district: MYSURU, branches: {}, apmc: "K.R.Nagar APMC" },
  { slug: "hunsur", en: "Hunsur", kn: "ಹುಣಸೂರು", district: MYSURU, branches: {}, apmc: "Hunsur APMC" },
  { slug: "kr-pete", en: "K.R. Pete", kn: "ಕೆ.ಆರ್. ಪೇಟೆ", district: MANDYA, branches: {}, apmc: "K.R. Pet APMC" },
  { slug: "haveri", en: "Haveri", kn: "ಹಾವೇರಿ", district: HAVERI, branches: {}, apmc: "Haveri APMC" },
  { slug: "hanagal", en: "Hanagal", kn: "ಹಾನಗಲ್", alias: "Hangal", district: HAVERI, branches: {}, apmc: "Hanagal APMC" },
  { slug: "byadagi", en: "Byadagi", kn: "ಬ್ಯಾಡಗಿ", alias: "Byadgi", district: HAVERI, branches: {}, apmc: "Byadagi APMC" },
];

/** Varieties a source's card lists before "Show all": the three most growers sell come first in catalogue order. */
export const CARD_VARIETIES = 3;

export const MARKETS_PATH = "/market";
export const marketPath = (slug: string) => `${MARKETS_PATH}/${slug}`;
export const marketFromPath = (path: string) => path.startsWith(`${MARKETS_PATH}/`) ? MARKET_PLACES.find((place) => marketPath(place.slug) === path) : undefined;

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** A town's other spellings as addresses: shimoga and shivamoga for Shivamogga, tumkur and tumakur for Tumakuru. */
export const marketSlugAliases = (place: MarketPlace) =>
  [...new Set([...(place.alias ? [place.alias] : []), ...placeSpellings(place.en)].map(slugOf))].filter((slug) => slug !== place.slug);

/** The town an address names, under any of its spellings: "tumkur" and "tumakur" are Tumakuru. */
export function marketBySlug(slug: string | undefined) {
  const key = slug?.toLowerCase();
  if (!key) return undefined;
  return MARKET_PLACES.find((place) => place.slug === key) ?? MARKET_PLACES.find((place) => marketSlugAliases(place).includes(key));
}

/** Cloudflare Pages redirect rules: each other spelling's address (/market/tumkur) goes to the town's one page. */
export const marketRedirects = () =>
  MARKET_PLACES.flatMap((place) => marketSlugAliases(place).map((alias) => `${marketPath(alias)} ${marketPath(place.slug)} 301`));

const searchText = (text: string) => text.toLocaleLowerCase("en-IN").normalize("NFC").replace(/[\s.\-_/()]+/g, " ").trim();
/** A town's own names: English, Kannada, its address and every other spelling (Tumkur, Tumakur). */
type NamedPlace = Pick<MarketPlace, "slug" | "en" | "kn" | "alias" | "district">;
const ownNames = (place: NamedPlace) => [place.en, place.kn, place.slug, ...(place.alias ? [place.alias] : []), ...placeSpellings(place.en)].map(searchText);
/** What else finds a town: its district, and the cooperatives that publish there (typing "TSS" lists TSS towns). */
const otherTerms = (place: NamedPlace, sources: CooperativeSource[]) => [place.district.en, place.district.kn,
  ...sources.flatMap((source) => [COOPERATIVE_NAMES[source].en, COOPERATIVE_NAMES[source].kn])].map(searchText);

/**
 * The towns the town list shows for typed text, in list order, and the one Enter opens: a town whose own name starts
 * with the text, else one whose name contains it, else the first listed ("Chikkamagaluru" opens the town, not Koppa).
 */
export function searchPlaces<T extends NamedPlace>(places: T[], query: string, sourcesOf: (place: T) => CooperativeSource[]): { towns: T[]; best?: T } {
  const text = searchText(query);
  if (!text) return { towns: places };
  const towns = places.filter((place) => [...ownNames(place), ...otherTerms(place, sourcesOf(place))].some((term) => term.includes(text)));
  const best = towns.find((place) => ownNames(place).some((name) => name.startsWith(text)))
    ?? towns.find((place) => ownNames(place).some((name) => name.includes(text))) ?? towns[0];
  return { towns, best };
}

export const townSearch = (query: string) => searchPlaces(MARKET_PLACES, query, (place) => COOPERATIVE_ORDER.filter((source) => place.branches[source]));

/** Cooperatives in the order the page shows them. */
export const COOPERATIVE_ORDER: CooperativeSource[] = ["mamcos", "tss", "tms", "tumcos"];
export const COOPERATIVE_NAMES: Record<CooperativeSource, { en: string; kn: string }> = {
  mamcos: { en: "MAMCOS", kn: "ಮ್ಯಾಮ್ಕೋಸ್" }, tss: { en: "TSS", kn: "ಟಿಎಸ್‌ಎಸ್" }, tms: { en: "TMS", kn: "ಟಿಎಂಎಸ್" }, tumcos: { en: "TUMCOS", kn: "ಟಮ್ಕೋಸ್" },
};

/** The grower's name for a source label, through the variety catalogue; labels outside it keep the source's spelling. */
export function varietyForLabel(source: CooperativeSource, label: string): GrowerVariety | undefined {
  return VARIETIES.find((variety) => variety.labels[source]?.includes(label));
}

/** Rows in catalogue order (Rashi, Chali, Sippe gotu, …), then anything the catalogue does not know, alphabetically. */
export function sortByCatalogue(source: CooperativeSource, rows: CooperativeQuote[]) {
  const rank = (row: CooperativeQuote) => { const index = VARIETIES.findIndex((variety) => variety.labels[source]?.includes(row.variety)); return index < 0 ? VARIETIES.length : index; };
  return [...rows].sort((a, b) => rank(a) - rank(b) || a.variety.localeCompare(b.variety));
}
