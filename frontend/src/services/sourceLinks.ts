/**
 * Which source websites readers may be sent to. The cooperatives (MAMCOS, TSS, TMS, TUMCOS) and KRAMA are named as
 * sources, but the site never links to their websites: their prices and arrivals stay, with no way to click through.
 * AGMARKNET, data.gov.in and every other publisher keep their links.
 *
 * Every link drawn from a source address (the API's source_url fields, assistant citations, guide and FAQ sources,
 * and the pages written at build time by vite.config.ts) goes through linkableUrl, so one list decides it everywhere.
 */
const UNLINKED_HOSTS = ["mamcos.info", "tssindia.in", "tumcos.com", "tmssirsi.com", "krama.karnataka.gov.in"] as const;

/** The address if the site may link to it; undefined for an unlinked source or a missing or malformed address. */
export function linkableUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  let host: string;
  try {
    // A relative address is resolved against the site itself, so it stays linkable.
    host = new URL(url, "https://adikenaadi.com").hostname.toLowerCase();
  } catch {
    return undefined;
  }
  return UNLINKED_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`)) ? undefined : url;
}

/** The same address for a CSV export: an unlinked source's address is left out of the file as well. */
export function exportableUrl(url: string | null | undefined): string {
  return linkableUrl(url) ?? "";
}
