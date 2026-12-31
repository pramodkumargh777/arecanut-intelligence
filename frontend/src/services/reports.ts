import { REPORT_PARAMS, REPORT_PATHS, type ReportInput, type ReportPath } from "../../../shared/accounts";
import { DATE_PRESETS, presetRange, type DatePreset } from "./insights";

/**
 * The view on screen as a saved report, or null when its address does not hold the whole view. The APMC versions of
 * Compare, Price trends and Overview keep their choices on the page rather than in the address, so saving them would
 * reopen something else.
 */
export function reportOf(pathname: string, params: URLSearchParams, feed: string): Omit<ReportInput, "name"> | null {
  const path = REPORT_PATHS.find((item) => item === pathname);
  if (!path || (feed === "official" && path !== "/prices")) return null;
  const saved: Record<string, string> = { feed };
  for (const key of REPORT_PARAMS) { const value = params.get(key); if (value && value.length <= 120) saved[key] = value; }
  return { path, params: saved };
}

/** The address that reopens a report. A named period ("last 30 days") counts from today, not from the day it was saved. */
export function reportHref({ path, params }: { path: ReportPath; params: Record<string, string> }, today: string) {
  const next = new URLSearchParams(params);
  const preset = DATE_PRESETS.find((option) => option.value === params.period)?.value as DatePreset | undefined;
  const range = preset ? presetRange(preset, today) : null;
  if (range) { next.set("from", range.from); next.set("to", range.to); }
  return `${path}?${next}`;
}
