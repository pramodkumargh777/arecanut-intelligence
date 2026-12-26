/**
 * "ದಾವಣಗೆರೆ ಹಸಿ ಅಡಿಕೆ ರೇಟ್ today": fresh, undried arecanut in the towns people search it for. No source this site reads
 * publishes a fresh rate in these towns, so their pages say that plainly and show the nearest rates that are published:
 * the TSS and TMS tenders around Sirsi. The build (vite.config.ts) and the app (MarketPage) use this same text.
 */
import type { MarketPlace } from "./markets";
import { VARIETIES } from "./varieties";

/** Towns Google suggests with "ಹಸಿ ಅಡಿಕೆ ರೇಟ್" / "hasi adike rate" (checked 26 Dec 2026). Add one only when people search it. */
export const FRESH_SEARCH_TOWNS: readonly string[] = ["davanagere", "shivamogga", "channagiri"];
export const isFreshSearchTown = (place: MarketPlace) => FRESH_SEARCH_TOWNS.includes(place.slug);

/** The grade shown: "FRESH GREEN ARECANUT" at TSS, "HASI ADIKE" at TMS. */
export const FRESH_VARIETY = VARIETIES.find((variety) => variety.key === "fresh-green")!;
export const FRESH_SOURCES = ["tss", "tms"] as const;

/** Whether a rate is itself for undried nuts, in which case the town has its own fresh rate and needs no stand-in. */
export const isFreshRate = (row: { key?: string; name: string }) =>
  VARIETIES.find((variety) => variety.key === row.key)?.group === "fresh" || /^(Raw|Hannadike|Neeradike)\b/i.test(row.name);

export const freshTownText = (place: MarketPlace) => ({
  title: { kn: `${place.kn} ಹಸಿ ಅಡಿಕೆ ರೇಟ್`, en: `${place.en} hasi adike (fresh arecanut) rate` },
  lead: {
    kn: `${place.kn} ಹಸಿ ಅಡಿಕೆಗೆ ಈ ಪುಟದ ಮೂಲಗಳು ಪ್ರತ್ಯೇಕ ದರ ಪ್ರಕಟಿಸುವುದಿಲ್ಲ; ಮೇಲಿನವು ಒಣ ಅಡಿಕೆ ದರಗಳು. ಹೋಲಿಕೆಗೆ, ಶಿರಸಿ ಭಾಗದ ಸಹಕಾರಿ ಸಂಘಗಳ ಇತ್ತೀಚಿನ ಹಸಿ ಅಡಿಕೆ ಟೆಂಡರ್ ದರಗಳು ಇಲ್ಲಿವೆ.`,
    en: `The sources on this page publish no separate rate for fresh arecanut in ${place.en}; the rates above are for dried nuts. For comparison, these are the latest fresh-nut tender rates from the cooperatives around Sirsi.`,
  },
  note: {
    kn: `ಹಸಿ ತೂಕದ ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್ ದರ, ಆದ್ದರಿಂದ ಒಣ ರಾಶಿಗಿಂತ ತುಂಬಾ ಕಡಿಮೆ. ${place.kn} ವ್ಯಾಪಾರಿಗಳು ಹೇಳುವ ದರ ಬೇರೆ ಇರಬಹುದು.`,
    en: `Per quintal of fresh weight, so far below dried Rashi. What traders offer in ${place.en} can differ.`,
  },
});
