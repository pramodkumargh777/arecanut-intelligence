import type { Language } from "./formatting";

/** Kannada names for cooperative branches and the towns APMC markets are named after, keyed by the English name in capitals. */
export const PLACE_NAMES_KN: Record<string, string> = {
  BHADRAVATHI: "ಭದ್ರಾವತಿ", BIRUR: "ಬೀರೂರು", CHANNAGIRI: "ಚನ್ನಗಿರಿ", HOSANAGARA: "ಹೊಸನಗರ", JAYAPURA: "ಜಯಪುರ", KOPPA: "ಕೊಪ್ಪ", SAGARA: "ಸಾಗರ",
  SHIKARIPURA: "ಶಿಕಾರಿಪುರ", SHIVAMOGGA: "ಶಿವಮೊಗ್ಗ", SIDDAPUR: "ಸಿದ್ದಾಪುರ", SIRSI: "ಶಿರಸಿ", SORABA: "ಸೊರಬ", SRINGERI: "ಶೃಂಗೇರಿ",
  TARIKERE: "ತರೀಕೆರೆ", THIRTHAHALLI: "ತೀರ್ಥಹಳ್ಳಿ", TUMAKURU: "ತುಮಕೂರು", YELLAPUR: "ಯಲ್ಲಾಪುರ",
  TIPTUR: "ತಿಪಟೂರು", GUBBI: "ಗುಬ್ಬಿ", HULIYAR: "ಹುಳಿಯಾರು", SIRA: "ಶಿರಾ", TURUVEKERE: "ತುರುವೇಕೆರೆ", MADHUGIRI: "ಮಧುಗಿರಿ", DAVANAGERE: "ದಾವಣಗೆರೆ",
  HONNALI: "ಹೊನ್ನಾಳಿ", KADUR: "ಕಡೂರು", CHIKKAMAGALURU: "ಚಿಕ್ಕಮಗಳೂರು", MUDIGERE: "ಮೂಡಿಗೆರೆ", CHITRADURGA: "ಚಿತ್ರದುರ್ಗ", HOSADURGA: "ಹೊಸದುರ್ಗ", HOLALKERE: "ಹೊಳಲ್ಕೆರೆ",
  HIRIYUR: "ಹಿರಿಯೂರು", ARASIKERE: "ಅರಸೀಕೆರೆ", ARAKALGUD: "ಅರಕಲಗೂಡು", HOLENARASIPURA: "ಹೊಳೆನರಸೀಪುರ", KUNDAPURA: "ಕುಂದಾಪುರ", KARKALA: "ಕಾರ್ಕಳ", MADIKERI: "ಮಡಿಕೇರಿ",
  GONIKOPPAL: "ಗೋಣಿಕೊಪ್ಪಲು", SOMWARPET: "ಸೋಮವಾರಪೇಟೆ", MYSURU: "ಮೈಸೂರು", PIRIYAPATNA: "ಪಿರಿಯಾಪಟ್ಟಣ", "K.R. NAGAR": "ಕೆ.ಆರ್. ನಗರ", HUNSUR: "ಹುಣಸೂರು",
  "K.R. PETE": "ಕೆ.ಆರ್. ಪೇಟೆ", CHAMARAJANAGAR: "ಚಾಮರಾಜನಗರ", HAVERI: "ಹಾವೇರಿ", HANAGAL: "ಹಾನಗಲ್", BYADAGI: "ಬ್ಯಾಡಗಿ",
};

/**
 * Other spellings of the same place: older English names (Shimoga is Shivamogga, Tumkur is Tumakuru), AGMARKNET's
 * spellings (Sorabha, Sulya) and common typing. Each finds the place and opens its one town page; sources' own labels
 * are never merged through it.
 */
const PLACE_ALIASES: Record<string, string[]> = {
  SHIVAMOGGA: ["shimoga", "shivamoga"], THIRTHAHALLI: ["tirthahalli", "theerthahalli", "thirthahali"], SAGARA: ["sagar"],
  SORABA: ["sorab", "sorabha"], SIDDAPUR: ["siddapura"], YELLAPUR: ["yellapura"], BHADRAVATHI: ["bhadravati"], SHIKARIPURA: ["shikaripur"],
  HOSANAGARA: ["hosanagar"], SRINGERI: ["shringeri"], TARIKERE: ["tarikere"], CHANNAGIRI: ["chennagiri"], TUMAKURU: ["tumkur", "tumakur"],
  MANGALURU: ["mangalore"], BANTWAL: ["bantwala"], BELTHANGADY: ["belthangadi", "belthangdi"], SULLIA: ["sulya"],
  TIPTUR: ["tipatur"], HULIYAR: ["huliyaru"], SIRA: ["shira"], TURUVEKERE: ["turvekere"], DAVANAGERE: ["davangere"],
  CHIKKAMAGALURU: ["chikmagalur", "chikkamagalur"], MUDIGERE: ["moodigere"], ARASIKERE: ["arsikere"], HOLENARASIPURA: ["holenarsipura", "holenarasipur"],
  KUNDAPURA: ["kundapur"], KARKALA: ["karkal"], MADIKERI: ["mercara"], GONIKOPPAL: ["gonikappal", "gonikoppalu", "gonikoppa"],
  SOMWARPET: ["somvarpet", "somavarapete"], MYSURU: ["mysore"], PIRIYAPATNA: ["periyapatna", "piriyapattana"], "K.R. NAGAR": ["k.r.nagar", "krishnarajanagara"],
  "K.R. PETE": ["kr pet", "krishnarajapete"], CHAMARAJANAGAR: ["chamrajnagar", "chamarajanagara"], HANAGAL: ["hangal"], BYADAGI: ["byadgi"],
};

/** Each other spelling's standard name: SHIMOGA → SHIVAMOGGA, TUMKUR → TUMAKURU. */
const STANDARD_NAMES = new Map(Object.entries(PLACE_ALIASES).flatMap(([standard, spellings]) => spellings.map((spelling) => [spelling.toUpperCase(), standard] as const)));
const standardName = (name: string) => STANDARD_NAMES.get(name.toUpperCase()) ?? name.toUpperCase();

/** The place a market or branch is named after, under its standard spelling: SHIVAMOGGA for "Shimoga APMC". */
const placeKey = (name: string) => standardName(name.trim().split(/\s+/).find((word) => word.toUpperCase() !== "APMC") ?? "");

/** A place's other spellings, in lower case: ["tumkur", "tumakur"] for Tumakuru (or for Tumkur). */
export const placeSpellings = (name: string) => PLACE_ALIASES[standardName(name)] ?? [];

/** Words that stay in capitals when a name is title-cased: market bodies and sources. */
const KEEP_CAPS = new Set(["APMC", "TSS", "TMS", "MAMCOS", "TUMCOS", "KRAMA", "AGMARKNET", "RMC", "PACS"]);

/**
 * "SHIVAMOGGA" as "Shivamogga": some sources publish names in capitals, others not, and they sit side by side.
 * "SAGARA" → "Sagara", "SHIVAMOGGA (NEW)" → "Shivamogga (New)", "APMC THIRTHAHALLI" → "APMC Thirthahalli",
 * "H.D.KOTE" → "H.D.Kote". Names already in mixed case are left as the source wrote them.
 */
export const titleCase = (name: string) => name !== name.toUpperCase() ? name
  : name.toLowerCase().replace(/(^|[\s(\-./])(\p{L}+)/gu, (_, start: string, word: string) =>
    start + (KEEP_CAPS.has(word.toUpperCase()) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)));

export function placeName(name: string, language: Language) {
  return language === "kn" ? PLACE_NAMES_KN[standardName(name)] ?? name : titleCase(name);
}

/** Every text a reader might type to find this place: the source's own name, its standard and Kannada names and other spellings. */
export function placeSearchTerms(name: string) {
  const key = placeKey(name);
  return [name, key, ...(PLACE_NAMES_KN[key] ? [PLACE_NAMES_KN[key]] : []), ...(PLACE_ALIASES[key] ?? [])];
}
