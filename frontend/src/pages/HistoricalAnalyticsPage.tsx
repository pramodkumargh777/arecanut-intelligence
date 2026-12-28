import { lazy, Suspense, useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import { isLongBasis, LONG_HISTORY_FROM, MONTHLY_REPORT_FROM } from "../services/intelligence";
import { downloadCsv } from "../services/csvDownload";
import { EmptyState, ErrorState, LoadingState } from "../components/State";
import { LazyBarChart } from "../components/LazyCharts";
import { useChartPalette } from "../components/chartPalette";
import { calendarDateToTime, calendarTodayIST, completedMonthIST, DAY_MS, MONTH_NAMES_EN, MONTH_NAMES_KN } from "../../../shared/dates";
import { defineCopy, useCopy, useFormat } from "../services/language";
import { COMMON } from "../services/commonCopy";
import { MonthlyRefresh, MonthlySnapshot } from "./MonthlyTrendsPage";
import { MonthYearPicker } from "../components/MonthYearPicker";
import { SelectField } from "../components/SelectPopover";
import { ExportButton } from "../components/ExportButton";
import { anomalyEvents, type AnomalyEvent } from "../services/anomalies";
import { exportableUrl, linkableUrl } from "../services/sourceLinks";

const PriceChart = lazy(() => import("../components/PriceChart").then((module) => ({ default: module.PriceChart })));
/** A price in whole rupees for reading; the CSV export keeps the exact figure. */
const wholeRupees = (value: number | null) => value === null ? "—" : `₹${Math.round(value).toLocaleString("en-IN")}`;
/** A change as people read it: one decimal, a true minus sign, and a plus for a rise ("−20.7%", "+3.2%"). */
const signedPercent1 = (value: number | null) => value === null ? "—" : `${value > 0 ? "+" : value < 0 ? "\u2212" : ""}${Math.abs(value).toFixed(1)}%`;
const number = (value: number | null) => value === null ? "—" : value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const completed = completedMonthIST;

const COPY = defineCopy({
  en: {
    months: MONTH_NAMES_EN,
    title: "Monthly trends", intro: "Karnataka monthly average price for each variety (AGMARKNET). A missing month means no report, not zero.",
    fromMonth: "From month", throughMonth: "Through month", monthlyVariety: "Exact monthly variety",
    series: "Price series", seriesReport: "Monthly report (from 2021)", seriesLong: "Long history (from 2014)",
    longNote: (gap: string, same: string, months: number) => `Median of Karnataka APMCs' daily modal prices (AGMARKNET daily, data.gov.in), at least 2 markets a month. Not the arrival-weighted monthly report: over ${months} months where both exist, it was typically ${gap}% away and moved the same way in ${same}% of months.`,
    longUnavailable: "This variety stays on the monthly report: its daily-price series does not follow the report closely enough to stand in for it.",
    observedTitleLong: (variety: string) => `${variety} · Monthly APMC median prices`, longSource: "AGMARKNET daily",
    invalid: "Select completed months in ascending order, from 2010 onward.",
    coverage: "PRICE COVERAGE", coverageHint: (n: number) => `${n} report months stored; missing values are not zero`, coverageHintLong: (n: number) => `${n} months with at least 2 markets reporting; missing values are not zero`,
    latestMonth: "LATEST OBSERVED MONTH", none: "None", latestHint: (fetched: string) => `Platform fetched: ${fetched}. Reporting month is a calendar period, not a timestamp.`,
    yoy: "LATEST YEAR-ON-YEAR", yoyHint: "Exact month vs same month last year; never nearest available",
    volatility: "TRAILING VOLATILITY", volatilityHint: "Annualized sample volatility of 12 consecutive monthly log returns",
    observedTitle: (variety: string) => `${variety} · Observed monthly weighted prices`, observedHint: (state: string) => `INR/quintal · State: ${state} · No interpolation`,
    noObserved: "No observed monthly prices in this range", noObservedHint: "Missing reports, absent varieties and missing prices remain distinguished in the calendar table.",
    chartLabel: (variety: string) => `${variety} · Official monthly weighted price`,
    anomaly: "Historical anomaly review", anomalyHint: (flagged: number, threshold: number, method: string) => `${flagged} flagged months · ${threshold}% adjacent-calendar-month threshold · ${method}`,
    flagsNote: "Flags are review signals, not proof that a price is wrong. Every observation remains visible and included in descriptive calculations. No outlier is deleted, replaced or interpolated. Only the same state and exact variety are compared; gaps are not treated as adjacent observations.",
    noFlags: "No observations meet these review rules in the selected range.",
    anomalySummary: (blips: number, shifts: number, issues: number) => [
      blips ? `${blips} one-month blip${blips === 1 ? "" : "s"}` : "", shifts ? `${shifts} sharp move${shifts === 1 ? "" : "s"}` : "", issues ? `${issues} data issue${issues === 1 ? "" : "s"}` : "",
    ].filter(Boolean).join(" · "),
    anomalyRule: (threshold: number) => `Flagged when the price moves ${threshold}% or more from one month to the next.`,
    eventKind: { dip: "One-month dip", spike: "One-month spike", rise: "Lasting rise", fall: "Lasting fall", sharpRise: "Sharp rise", sharpFall: "Sharp fall", data: "Data issue" },
    blipText: (name: string, change: number, value: string, month: string, back: number, before: string, after: string) =>
      `${name} ${change < 0 ? "fell" : "rose"} ${Math.abs(change)}% to ${value} in ${month}, then ${back > 0 ? "recovered" : "fell back"} ${Math.abs(back)}% the next month. The months either side agree (${before} and ${after}), so this is most likely a reporting or arrival-mix blip, not a real price. Sell now or wait? leaves it out.`,
    shiftText: (name: string, change: number, month: string, from: string, to: string, held: boolean | null, next: string) =>
      `${name} ${change < 0 ? "fell" : "rose"} ${Math.abs(change)}% ${month.includes("–") ? "over" : "in"} ${month} (${from} → ${to})${held === null ? ". It is the latest month, so it is too early to tell whether it lasts." : held ? " and stayed near that level the next month, so it reflects a real price change." : `. The next month moved again, to ${next}.`}`,
    trendAria: (month: string) => `Prices for the two months before and after ${month}`,
    flags: null as Record<string, string> | null,
    calendar: "Calendar history and rolling statistics", calendarHint: "Rolling windows are unavailable if any required month is missing. Prices and rolling means: INR/quintal.",
    exportHistory: "Export history CSV", tableAria: "Monthly historical analytics", tableCaption: "One row per calendar month; coverage and source attempt status retained",
    month: "Month", weighted: "Weighted price", weightedShort: "Price", mean3: "3-month mean", mean3Short: "3m mean",
    mean12: "12-month mean", mean12Short: "12m mean", yoyPercent: "YoY %", yoyShort: "YoY %", volPercent: "Volatility %", volShort: "Vol %", sourceFreshness: "Source / freshness",
    sourceOnce: (fetched: string) => `Latest month first · each month's own source report is one tap away under Source · latest fetch ${fetched}`, sourceColumn: "Source",
    status: { observed: "observed", price_missing: "price missing", variety_missing: "variety missing", report_missing: "report missing" } as Record<string, string>,
    flagged: "Flagged for source review; value retained", refreshFailed: (message: string) => `Latest refresh failed: ${message}`, recheckFailed: "A later re-check of this month did not complete; the price shown is from its last successful report.",
    noObservation: "No observation", platformFetched: (time: string) => `Platform fetched: ${time}`, notFetched: "Not fetched for this variety",
    seasonal: "Descriptive seasonal pattern", seasonalHint: (count: number, years: string) => `${count} complete years: ${years}. Requires at least 3. Index 100 = each full year's average. Not a forecast.`,
    seasonalIndex: "Seasonal index", annualMean: "Annual mean", seasonalDescription: (variety: string) => `Seasonal index for ${variety}`,
    seasonalTable: "View seasonal index table", seasonalAria: "Monthly seasonal indices", seasonalCaption: "Average year-normalized month index · Complete years only",
    calendarMonth: "Calendar month", index: "Index", completeYears: "Complete years",
    snapshots: "Source snapshots and revisions", snapshotsHint: (versions: number, changes: number) => `${versions} stored report snapshots; ${changes} consecutive value or presence changes for their month. Identical re-fetches are not price revisions.`,
    inspectVersions: "Inspect all captured versions", versionsAria: "Monthly source versions", versionsCaption: "Historical snapshots are retained even after a source correction or removed variety",
    pricePresence: "Price / presence", fetchedAt: "Fetched at", captured: "Captured report", absent: "Variety absent from this snapshot", archivedCsv: "Download archived CSV", officialCsv: "Official CSV",
    methodology: "Rolling means require every calendar month in the window; rolling statistics and YoY use up to 12 stored months before the selected range as lookback. Volatility: sample standard deviation of 12 consecutive monthly log returns, annualized by sqrt(12). Seasonality: monthly price / full-year mean × 100, averaged across at least 3 complete years within the selected range. Descriptive only, not a forecast. Missing months and varieties are not filled. Monthly state-level arrival-weighted modal prices are not daily quotes.",
    compare: "Compare source and imported value", compareShort: "Check source", flaggedShort: "Flagged",
    fetchedOn: (day: string) => `fetched ${day}`,
    evidenceLine: (state: string, variety: string, month: string) => `${state} · ${variety} · Market reporting month: ${month}`,
    originalValue: "Original captured source value:", rawToken: "Raw imported token:", reparsed: (value: string) => `Reparsed value: ${value} INR/quintal.`, retained: "Retained normalized version:", unitUnavailable: "Unit unavailable",
    capturedRow: "Captured row (variety, primary price, previous-month price, prior-year price, reported changes):",
    evidenceFetched: (time: string) => `Source publication timestamp: not supplied. Platform fetched: ${time}.`,
    evidenceExplanation: null as string | null, downloadCapture: "Download immutable source capture",
    daily: "Weekly / monthly captured daily quotations", dailyHint: "Partial captured history only. Never converts official monthly reports into daily observations.",
    dailySource: "Daily source", dailyVariety: "Daily exact variety", noRecords: "No records", aggregation: "Aggregation", weekly: "Weekly (Monday start)", monthly: "Monthly",
    fromDay: "From day", throughDay: "Through day",
    dailyUnit: (source: string) => `${source} · INR/quintal · Coverage is captured reporting days / calendar days, not complete trading days.`,
    bothDates: "Select both daily aggregation dates.", noCaptured: "No captured quotations for this selection", exportAggregates: "Export aggregates CSV",
    aggregatesAria: "Captured daily aggregates", aggregatesCaption: "Equal-weight average of captured daily branch averages; empty periods remain empty",
    collectedFrom: (date: string) => `Rates from ${date}, when collection began. Earlier periods have no captured rates.`,
    meanShort: "Mean ₹/qtl", minShort: "Min", maxShort: "Max", reportedMissingShort: "Days / missing",
    period: "Period", mean: "Mean · INR/qtl", minDaily: "Min daily average", maxDaily: "Max daily average", reportedMissing: "Reported / missing dates", noCapturedRecord: "No captured record",
    dailyMethodology: `Equal-weight arithmetic mean of captured daily reported averages for one exact variety and branch. Coverage is observed days / calendar days in the selected range, not a claim about trading-day completeness. No interpolation or volume weighting. Not the official monthly arrival-weighted report.`,
    underlying: (n: number) => `Underlying source observations (${n})`,
  },
  kn: {
    months: MONTH_NAMES_KN,
    title: "ತಿಂಗಳ ಪ್ರವೃತ್ತಿ", intro: "ಪ್ರತಿ ತಳಿಯ ಕರ್ನಾಟಕ ತಿಂಗಳ ಸರಾಸರಿ ದರ (AGMARKNET). ಖಾಲಿ ತಿಂಗಳು ಎಂದರೆ ವರದಿ ಇಲ್ಲ, ಸೊನ್ನೆಯಲ್ಲ.",
    fromMonth: "ಇಂದ (ತಿಂಗಳು)", throughMonth: "ವರೆಗೆ (ತಿಂಗಳು)", monthlyVariety: "ನಿಖರ ತಿಂಗಳ ತಳಿ",
    series: "ದರದ ಸರಣಿ", seriesReport: "ತಿಂಗಳ ವರದಿ (2021ರಿಂದ)", seriesLong: "ದೀರ್ಘ ಇತಿಹಾಸ (2014ರಿಂದ)",
    longNote: (gap: string, same: string, months: number) => `ಕರ್ನಾಟಕದ ಎಪಿಎಂಸಿಗಳ ದೈನಂದಿನ ಮಾದರಿ ದರದ ಮಧ್ಯಾಂಕ ಮೌಲ್ಯ (AGMARKNET ದೈನಂದಿನ, data.gov.in), ತಿಂಗಳಿಗೆ ಕನಿಷ್ಠ 2 ಮಾರುಕಟ್ಟೆಗಳು. ಇದು ಆವಕ ಆಧಾರಿತ ತಿಂಗಳ ವರದಿ ಅಲ್ಲ: ಎರಡೂ ಇರುವ ${months} ತಿಂಗಳಲ್ಲಿ ಸಾಮಾನ್ಯವಾಗಿ ${gap}% ಅಂತರ ಇತ್ತು, ${same}% ತಿಂಗಳಲ್ಲಿ ಒಂದೇ ದಿಕ್ಕಿನಲ್ಲಿ ಚಲಿಸಿತು.`,
    longUnavailable: "ಈ ತಳಿ ತಿಂಗಳ ವರದಿಯಲ್ಲೇ ಉಳಿಯುತ್ತದೆ: ಇದರ ದೈನಂದಿನ ದರ ಸರಣಿ ವರದಿಗೆ ಸಾಕಷ್ಟು ಹತ್ತಿರವಿಲ್ಲ.",
    observedTitleLong: (variety: string) => `${variety} · ತಿಂಗಳ ಎಪಿಎಂಸಿ ಮಧ್ಯಾಂಕ ದರಗಳು`, longSource: "AGMARKNET ದೈನಂದಿನ",
    invalid: "2010 ರಿಂದ ಮುಂದಿನ, ಮುಗಿದ ತಿಂಗಳುಗಳನ್ನು ಏರಿಕೆ ಕ್ರಮದಲ್ಲಿ ಆರಿಸಿ.",
    coverage: "ದರದ ವ್ಯಾಪ್ತಿ", coverageHint: (n: number) => `${n} ವರದಿ ತಿಂಗಳುಗಳು ಸಂಗ್ರಹವಾಗಿವೆ; ಇಲ್ಲದ ಮೌಲ್ಯ ಸೊನ್ನೆಯಲ್ಲ`, coverageHintLong: (n: number) => `ಕನಿಷ್ಠ 2 ಮಾರುಕಟ್ಟೆಗಳು ವರದಿ ಮಾಡಿದ ${n} ತಿಂಗಳುಗಳು; ಇಲ್ಲದ ಮೌಲ್ಯ ಸೊನ್ನೆಯಲ್ಲ`,
    latestMonth: "ಇತ್ತೀಚಿನ ದಾಖಲಿತ ತಿಂಗಳು", none: "ಯಾವುದೂ ಇಲ್ಲ", latestHint: (fetched: string) => `ಸಂಗ್ರಹಿಸಿದ ಸಮಯ: ${fetched}. ವರದಿ ತಿಂಗಳು ಒಂದು ಕ್ಯಾಲೆಂಡರ್ ಅವಧಿ, ಸಮಯವಲ್ಲ.`,
    yoy: "ಇತ್ತೀಚಿನ ವರ್ಷದಿಂದ ವರ್ಷದ ಬದಲಾವಣೆ", yoyHint: "ಅದೇ ತಿಂಗಳನ್ನು ಕಳೆದ ವರ್ಷದ ಅದೇ ತಿಂಗಳಿಗೆ ಹೋಲಿಸಲಾಗಿದೆ; ಹತ್ತಿರದ ತಿಂಗಳನ್ನು ಎಂದೂ ಬಳಸುವುದಿಲ್ಲ",
    volatility: "ಇತ್ತೀಚಿನ ಏರಿಳಿತ", volatilityHint: "ಸತತ 12 ತಿಂಗಳ ದರ ಬದಲಾವಣೆಗಳ ವಾರ್ಷಿಕ ಏರಿಳಿತ",
    observedTitle: (variety: string) => `${variety} · ದಾಖಲಿತ ತಿಂಗಳ ತೂಕದ ಸರಾಸರಿ ದರಗಳು`, observedHint: (state: string) => `₹/ಕ್ವಿಂಟಾಲ್ · ರಾಜ್ಯ: ${state} · ಖಾಲಿ ಜಾಗ ತುಂಬುವುದಿಲ್ಲ`,
    noObserved: "ಈ ಅವಧಿಯಲ್ಲಿ ದಾಖಲಿತ ತಿಂಗಳ ದರಗಳಿಲ್ಲ", noObservedHint: "ಇಲ್ಲದ ವರದಿ, ಇಲ್ಲದ ತಳಿ ಮತ್ತು ಇಲ್ಲದ ದರಗಳನ್ನು ಕ್ಯಾಲೆಂಡರ್ ಪಟ್ಟಿಯಲ್ಲಿ ಪ್ರತ್ಯೇಕವಾಗಿ ತೋರಿಸಲಾಗಿದೆ.",
    chartLabel: (variety: string) => `${variety} · ಅಧಿಕೃತ ತಿಂಗಳ ತೂಕದ ಸರಾಸರಿ ದರ`,
    anomaly: "ಅಸಾಮಾನ್ಯ ದರಗಳ ಪರಿಶೀಲನೆ", anomalyHint: (flagged: number, threshold: number, method: string) => `${flagged} ಗುರುತಿಸಿದ ತಿಂಗಳುಗಳು · ಪಕ್ಕದ ತಿಂಗಳಿಗೆ ${threshold}% ಮಿತಿ · ${method}`,
    flagsNote: "ಗುರುತುಗಳು ಪರಿಶೀಲನೆಯ ಸೂಚನೆಗಳು ಮಾತ್ರ, ದರ ತಪ್ಪು ಎಂಬುದಕ್ಕೆ ಸಾಕ್ಷಿಯಲ್ಲ. ಪ್ರತಿ ದಾಖಲೆಯೂ ಕಾಣಿಸುತ್ತದೆ ಮತ್ತು ಲೆಕ್ಕದಲ್ಲಿ ಸೇರಿರುತ್ತದೆ. ಯಾವುದನ್ನೂ ಅಳಿಸುವುದಿಲ್ಲ, ಬದಲಿಸುವುದಿಲ್ಲ. ಅದೇ ರಾಜ್ಯ ಮತ್ತು ನಿಖರ ತಳಿಯನ್ನು ಮಾತ್ರ ಹೋಲಿಸಲಾಗುತ್ತದೆ; ಖಾಲಿ ತಿಂಗಳುಗಳನ್ನು ಪಕ್ಕದ ತಿಂಗಳು ಎಂದು ಪರಿಗಣಿಸುವುದಿಲ್ಲ.",
    noFlags: "ಆಯ್ದ ಅವಧಿಯಲ್ಲಿ ಯಾವ ದಾಖಲೆಯೂ ಈ ಪರಿಶೀಲನಾ ನಿಯಮಗಳಿಗೆ ಒಳಪಟ್ಟಿಲ್ಲ.",
    anomalySummary: (blips: number, shifts: number, issues: number) => [
      blips ? `${blips} ಒಂದು ತಿಂಗಳ ಏರುಪೇರು` : "", shifts ? `${shifts} ತೀವ್ರ ಬದಲಾವಣೆ` : "", issues ? `${issues} ದತ್ತಾಂಶ ದೋಷ` : "",
    ].filter(Boolean).join(" · "),
    anomalyRule: (threshold: number) => `ಒಂದು ತಿಂಗಳಿಂದ ಮುಂದಿನ ತಿಂಗಳಿಗೆ ದರ ${threshold}% ಅಥವಾ ಹೆಚ್ಚು ಬದಲಾದಾಗ ಗುರುತಿಸಲಾಗುತ್ತದೆ.`,
    eventKind: { dip: "ಒಂದು ತಿಂಗಳ ಕುಸಿತ", spike: "ಒಂದು ತಿಂಗಳ ಜಿಗಿತ", rise: "ಸ್ಥಿರ ಏರಿಕೆ", fall: "ಸ್ಥಿರ ಇಳಿಕೆ", sharpRise: "ತೀವ್ರ ಏರಿಕೆ", sharpFall: "ತೀವ್ರ ಇಳಿಕೆ", data: "ದತ್ತಾಂಶ ದೋಷ" },
    blipText: (name: string, change: number, value: string, month: string, back: number, before: string, after: string) =>
      `${month} ತಿಂಗಳಲ್ಲಿ ${name} ದರ ${Math.abs(change)}% ${change < 0 ? "ಇಳಿದು" : "ಏರಿ"} ${value} ಆಯಿತು, ಮುಂದಿನ ತಿಂಗಳು ${Math.abs(back)}% ${back > 0 ? "ಮರಳಿ ಏರಿತು" : "ಮರಳಿ ಇಳಿಯಿತು"}. ಹಿಂದಿನ ಮತ್ತು ಮುಂದಿನ ತಿಂಗಳ ದರಗಳು (${before}, ${after}) ಒಂದಕ್ಕೊಂದು ಹೊಂದುತ್ತವೆ; ಇದು ಬಹುಶಃ ವರದಿ ಅಥವಾ ಆವಕದ ಏರುಪೇರು, ನಿಜವಾದ ದರವಲ್ಲ. "ಈಗ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ?" ಇದನ್ನು ಬಿಟ್ಟು ಲೆಕ್ಕ ಹಾಕುತ್ತದೆ.`,
    shiftText: (name: string, change: number, month: string, from: string, to: string, held: boolean | null, next: string) =>
      `${month} ತಿಂಗಳಲ್ಲಿ ${name} ದರ ${Math.abs(change)}% ${change < 0 ? "ಇಳಿಯಿತು" : "ಏರಿತು"} (${from} → ${to})${held === null ? ". ಇದು ಇತ್ತೀಚಿನ ತಿಂಗಳು; ಈ ಮಟ್ಟ ಉಳಿಯುತ್ತದೆಯೇ ಎಂದು ಈಗಲೇ ಹೇಳಲಾಗದು." : held ? ". ಮುಂದಿನ ತಿಂಗಳೂ ಅದೇ ಮಟ್ಟದಲ್ಲಿ ಉಳಿಯಿತು; ಇದು ನಿಜವಾದ ದರ ಬದಲಾವಣೆ." : `. ಮುಂದಿನ ತಿಂಗಳು ಮತ್ತೆ ಬದಲಾಗಿ ${next} ಆಯಿತು.`}`,
    trendAria: (month: string) => `${month} ರ ಹಿಂದಿನ ಮತ್ತು ಮುಂದಿನ ಎರಡು ತಿಂಗಳ ದರಗಳು`,
    flags: {
      large_change_from_previous: "ಹಿಂದಿನ ತಿಂಗಳಿಗಿಂತ 20% ಕ್ಕಿಂತ ಹೆಚ್ಚು ಬದಲಾವಣೆ. ಬಳಸುವ ಮೊದಲು ಮೂಲ ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
      large_change_to_next: "ಮುಂದಿನ ತಿಂಗಳಿಗೆ 20% ಕ್ಕಿಂತ ಹೆಚ್ಚು ಬದಲಾವಣೆ. ಬಳಸುವ ಮೊದಲು ಮೂಲ ವರದಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
      unexpected_unit: "ಸಂಗ್ರಹಿಸಿದ ಘಟಕ ₹/ಕ್ವಿಂಟಾಲ್ ಅಲ್ಲ. ಬಳಸುವ ಮೊದಲು ಮೂಲದ ಆಧಾರವನ್ನು ಪರಿಶೀಲಿಸಿ.",
      nonpositive_price: "ಸೊನ್ನೆ ಅಥವಾ ಅಮಾನ್ಯ ದರ. ಪರಿಶೀಲನೆಗಾಗಿ ಉಳಿಸಲಾಗಿದೆ; ಬದಲಿಸಿಲ್ಲ ಅಥವಾ ಅಳಿಸಿಲ್ಲ.",
      version_missing: "ಈ ಸಂಗ್ರಹಕ್ಕೆ ಪರಿವರ್ತಿತ ಆವೃತ್ತಿ ಉಳಿದಿಲ್ಲ. ಮೂಲದ ಹೋಲಿಕೆ ಅಪೂರ್ಣ.",
      source_import_mismatch: "ಉಳಿಸಿದ ಮೌಲ್ಯ ಅಥವಾ ಘಟಕ ಮೂಲದ ಮುಖ್ಯ ಕಾಲಮ್‌ಗಿಂತ ಬೇರೆಯಾಗಿದೆ. ಆಮದನ್ನು ಪರಿಶೀಲಿಸಿ; ಯಾವ ಮೌಲ್ಯವನ್ನೂ ಬದಲಿಸಿಲ್ಲ.",
    },
    calendar: "ಕ್ಯಾಲೆಂಡರ್ ಇತಿಹಾಸ ಮತ್ತು ಚಲಿಸುವ ಸರಾಸರಿಗಳು", calendarHint: "ಅಗತ್ಯವಿರುವ ಯಾವುದೇ ತಿಂಗಳು ಇಲ್ಲದಿದ್ದರೆ ಚಲಿಸುವ ಸರಾಸರಿ ಲಭ್ಯವಿಲ್ಲ. ದರಗಳು ಮತ್ತು ಸರಾಸರಿಗಳು: ₹/ಕ್ವಿಂಟಾಲ್.",
    exportHistory: "ಇತಿಹಾಸ CSV ಡೌನ್‌ಲೋಡ್", tableAria: "ತಿಂಗಳ ಐತಿಹಾಸಿಕ ವಿಶ್ಲೇಷಣೆ", tableCaption: "ಪ್ರತಿ ಕ್ಯಾಲೆಂಡರ್ ತಿಂಗಳಿಗೆ ಒಂದು ಸಾಲು; ವ್ಯಾಪ್ತಿ ಮತ್ತು ಸಂಗ್ರಹದ ಸ್ಥಿತಿ ಉಳಿಸಲಾಗಿದೆ",
    month: "ತಿಂಗಳು", weighted: "ತೂಕದ ಸರಾಸರಿ ದರ", weightedShort: "ದರ", mean3: "3 ತಿಂಗಳ ಸರಾಸರಿ", mean3Short: "3 ತಿಂ. ಸರಾಸರಿ",
    mean12: "12 ತಿಂಗಳ ಸರಾಸರಿ", mean12Short: "12 ತಿಂ. ಸರಾಸರಿ", yoyPercent: "ವಾರ್ಷಿಕ ಬದಲಾವಣೆ %", yoyShort: "ವಾರ್ಷಿಕ %", volPercent: "ಏರಿಳಿತ %", volShort: "ಏರಿಳಿತ %", sourceFreshness: "ಮೂಲ / ಕೊನೆಯ ನವೀಕರಣ",
    sourceOnce: (fetched: string) => `ಇತ್ತೀಚಿನ ತಿಂಗಳು ಮೊದಲು · ಪ್ರತಿ ತಿಂಗಳ ಮೂಲ ವರದಿ "ಮೂಲ" ಕಾಲಮ್‌ನಲ್ಲಿ · ಕೊನೆಯ ಸಂಗ್ರಹ ${fetched}`, sourceColumn: "ಮೂಲ",
    status: { observed: "ದಾಖಲಾಗಿದೆ", price_missing: "ದರ ಇಲ್ಲ", variety_missing: "ತಳಿ ಇಲ್ಲ", report_missing: "ವರದಿ ಇಲ್ಲ" },
    flagged: "ಮೂಲ ಪರಿಶೀಲನೆಗೆ ಗುರುತಿಸಲಾಗಿದೆ; ಮೌಲ್ಯ ಉಳಿಸಲಾಗಿದೆ", refreshFailed: (message: string) => `ಇತ್ತೀಚಿನ ನವೀಕರಣ ವಿಫಲ: ${message}`, recheckFailed: "ಈ ತಿಂಗಳ ಮರುಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಂಡಿಲ್ಲ; ತೋರಿಸಿದ ದರ ಕೊನೆಯ ಯಶಸ್ವಿ ವರದಿಯದು.",
    noObservation: "ದಾಖಲೆ ಇಲ್ಲ", platformFetched: (time: string) => `ಸಂಗ್ರಹಿಸಿದ ಸಮಯ: ${time}`, notFetched: "ಈ ತಳಿಗೆ ತಂದಿಲ್ಲ",
    seasonal: "ಋತುಮಾನದ ಮಾದರಿ", seasonalHint: (count: number, years: string) => `${count} ಪೂರ್ಣ ವರ್ಷಗಳು: ${years}. ಕನಿಷ್ಠ 3 ಬೇಕು. ಸೂಚ್ಯಂಕ 100 = ಆ ವರ್ಷದ ಸರಾಸರಿ. ಮುನ್ಸೂಚನೆ ಅಲ್ಲ.`,
    seasonalIndex: "ಋತುಮಾನ ಸೂಚ್ಯಂಕ", annualMean: "ವಾರ್ಷಿಕ ಸರಾಸರಿ", seasonalDescription: (variety: string) => `${variety} ಋತುಮಾನ ಸೂಚ್ಯಂಕ`,
    seasonalTable: "ಋತುಮಾನ ಸೂಚ್ಯಂಕ ಪಟ್ಟಿ ನೋಡಿ", seasonalAria: "ತಿಂಗಳ ಋತುಮಾನ ಸೂಚ್ಯಂಕಗಳು", seasonalCaption: "ವರ್ಷದ ಸರಾಸರಿಗೆ ಹೋಲಿಸಿದ ತಿಂಗಳ ಸೂಚ್ಯಂಕ · ಪೂರ್ಣ ವರ್ಷಗಳು ಮಾತ್ರ",
    calendarMonth: "ಕ್ಯಾಲೆಂಡರ್ ತಿಂಗಳು", index: "ಸೂಚ್ಯಂಕ", completeYears: "ಪೂರ್ಣ ವರ್ಷಗಳು",
    snapshots: "ಮೂಲದ ಸಂಗ್ರಹಗಳು ಮತ್ತು ತಿದ್ದುಪಡಿಗಳು", snapshotsHint: (versions: number, changes: number) => `${versions} ವರದಿ ಸಂಗ್ರಹಗಳು; ಅವುಗಳ ತಿಂಗಳಿಗೆ ${changes} ಸತತ ಮೌಲ್ಯ ಅಥವಾ ಇರುವಿಕೆಯ ಬದಲಾವಣೆಗಳು. ಒಂದೇ ರೀತಿಯ ಮರುಸಂಗ್ರಹಗಳು ದರ ತಿದ್ದುಪಡಿಗಳಲ್ಲ.`,
    inspectVersions: "ಸಂಗ್ರಹಿಸಿದ ಎಲ್ಲ ಆವೃತ್ತಿಗಳನ್ನು ನೋಡಿ", versionsAria: "ತಿಂಗಳ ಮೂಲ ಆವೃತ್ತಿಗಳು", versionsCaption: "ಮೂಲ ತಿದ್ದುಪಡಿ ಅಥವಾ ತಳಿ ತೆಗೆದ ನಂತರವೂ ಹಳೆಯ ಸಂಗ್ರಹಗಳನ್ನು ಉಳಿಸಲಾಗುತ್ತದೆ",
    pricePresence: "ದರ / ಇರುವಿಕೆ", fetchedAt: "ಸಂಗ್ರಹಿಸಿದ ಸಮಯ", captured: "ಸಂಗ್ರಹಿಸಿದ ವರದಿ", absent: "ಈ ಸಂಗ್ರಹದಲ್ಲಿ ತಳಿ ಇಲ್ಲ", archivedCsv: "ಸಂಗ್ರಹಿಸಿದ CSV ಡೌನ್‌ಲೋಡ್", officialCsv: "ಅಧಿಕೃತ CSV",
    methodology: "ಚಲಿಸುವ ಸರಾಸರಿಗೆ ಅವಧಿಯ ಪ್ರತಿ ತಿಂಗಳೂ ಬೇಕು; ಚಲಿಸುವ ಅಂಕಿಗಳು ಮತ್ತು ವಾರ್ಷಿಕ ಬದಲಾವಣೆಗೆ ಆಯ್ದ ಅವಧಿಗೆ ಮೊದಲಿನ 12 ತಿಂಗಳವರೆಗೆ ಬಳಸಲಾಗುತ್ತದೆ. ಏರಿಳಿತ: ಸತತ 12 ತಿಂಗಳ ಲಾಗ್ ಬದಲಾವಣೆಗಳ ಪ್ರಮಾಣಿತ ವಿಚಲನ, √12 ರಿಂದ ವಾರ್ಷಿಕಗೊಳಿಸಲಾಗಿದೆ. ಋತುಮಾನ: ತಿಂಗಳ ದರ / ವರ್ಷದ ಸರಾಸರಿ × 100, ಕನಿಷ್ಠ 3 ಪೂರ್ಣ ವರ್ಷಗಳ ಸರಾಸರಿ. ವಿವರಣೆ ಮಾತ್ರ, ಮುನ್ಸೂಚನೆ ಅಲ್ಲ. ಇಲ್ಲದ ತಿಂಗಳು ಮತ್ತು ತಳಿಗಳನ್ನು ತುಂಬುವುದಿಲ್ಲ. ರಾಜ್ಯ ಮಟ್ಟದ ಆವಕ ಆಧಾರಿತ ತಿಂಗಳ ದರಗಳು ದೈನಂದಿನ ದರಗಳಲ್ಲ.",
    compare: "ಮೂಲ ಮತ್ತು ಆಮದು ಮೌಲ್ಯ ಹೋಲಿಸಿ", compareShort: "ಮೂಲ ಪರಿಶೀಲಿಸಿ", flaggedShort: "ಪರಿಶೀಲನೆಗೆ",
    fetchedOn: (day: string) => `ತಂದದ್ದು ${day}`,
    evidenceLine: (state: string, variety: string, month: string) => `${state} · ${variety} · ಮಾರುಕಟ್ಟೆ ವರದಿ ತಿಂಗಳು: ${month}`,
    originalValue: "ಮೂಲದಲ್ಲಿ ಸಂಗ್ರಹಿಸಿದ ಮೌಲ್ಯ:", rawToken: "ಆಮದು ಮಾಡಿದ ಮೂಲ ಪಠ್ಯ:", reparsed: (value: string) => `ಮತ್ತೆ ಓದಿದ ಮೌಲ್ಯ: ${value} ₹/ಕ್ವಿಂಟಾಲ್.`, retained: "ಉಳಿಸಿದ ಪರಿವರ್ತಿತ ಆವೃತ್ತಿ:", unitUnavailable: "ಘಟಕ ಲಭ್ಯವಿಲ್ಲ",
    capturedRow: "ಸಂಗ್ರಹಿಸಿದ ಸಾಲು (ತಳಿ, ಮುಖ್ಯ ದರ, ಹಿಂದಿನ ತಿಂಗಳ ದರ, ಕಳೆದ ವರ್ಷದ ದರ, ವರದಿಯಾದ ಬದಲಾವಣೆಗಳು):",
    evidenceFetched: (time: string) => `ಮೂಲದ ಪ್ರಕಟಣೆ ಸಮಯ ನೀಡಿಲ್ಲ. ಸಂಗ್ರಹಿಸಿದ ಸಮಯ: ${time}.`,
    evidenceExplanation: "ಮೂಲದ ಆಧಾರ ಎಂದರೆ ಈ ಆಮದು ಸಂಗ್ರಹಿಸಿದ CSV, ಹೊಸದಾಗಿ ತಂದದ್ದಲ್ಲ. ಮುಖ್ಯ ₹/ಕ್ವಿಂಟಾಲ್ ಕಾಲಮ್ ಅನ್ನು ಬದಲಿಸದೆ ಓದಲಾಗುತ್ತದೆ; ಹೋಲಿಕೆ ಕಾಲಮ್‌ಗಳನ್ನು ಆಮದು ಮಾಡುವುದಿಲ್ಲ. ಈ ಮೂಲ ಪ್ರಕಟಣೆ ಸಮಯ ನೀಡುವುದಿಲ್ಲ.",
    downloadCapture: "ಬದಲಾಗದ ಮೂಲ ಸಂಗ್ರಹ ಡೌನ್‌ಲೋಡ್",
    daily: "ಸಂಗ್ರಹಿಸಿದ ದೈನಂದಿನ ದರಗಳ ವಾರ / ತಿಂಗಳ ಸರಾಸರಿ", dailyHint: "ಸಂಗ್ರಹಿಸಿದ ಭಾಗಶಃ ಇತಿಹಾಸ ಮಾತ್ರ. ಅಧಿಕೃತ ತಿಂಗಳ ವರದಿಗಳನ್ನು ದೈನಂದಿನ ದಾಖಲೆಗಳಾಗಿ ಎಂದೂ ಪರಿವರ್ತಿಸುವುದಿಲ್ಲ.",
    dailySource: "ದೈನಂದಿನ ಮೂಲ", dailyVariety: "ದೈನಂದಿನ ನಿಖರ ತಳಿ", noRecords: "ದಾಖಲೆಗಳಿಲ್ಲ", aggregation: "ಸರಾಸರಿಯ ಅವಧಿ", weekly: "ವಾರಕ್ಕೊಮ್ಮೆ (ಸೋಮವಾರದಿಂದ)", monthly: "ತಿಂಗಳಿಗೊಮ್ಮೆ",
    fromDay: "ಇಂದ (ದಿನ)", throughDay: "ವರೆಗೆ (ದಿನ)",
    dailyUnit: (source: string) => `${source} · ₹/ಕ್ವಿಂಟಾಲ್ · ವ್ಯಾಪ್ತಿ = ಸಂಗ್ರಹಿಸಿದ ವರದಿ ದಿನಗಳು / ಕ್ಯಾಲೆಂಡರ್ ದಿನಗಳು, ಸಂಪೂರ್ಣ ವಹಿವಾಟು ದಿನಗಳಲ್ಲ.`,
    bothDates: "ಎರಡೂ ದಿನಾಂಕಗಳನ್ನು ಆರಿಸಿ.", noCaptured: "ಈ ಆಯ್ಕೆಗೆ ಸಂಗ್ರಹಿಸಿದ ದರಗಳಿಲ್ಲ", exportAggregates: "ಸರಾಸರಿಗಳ CSV ಡೌನ್‌ಲೋಡ್",
    aggregatesAria: "ಸಂಗ್ರಹಿಸಿದ ದೈನಂದಿನ ಸರಾಸರಿಗಳು", aggregatesCaption: "ಸಂಗ್ರಹಿಸಿದ ದೈನಂದಿನ ಶಾಖೆ ಸರಾಸರಿಗಳ ಸಮಾನ ತೂಕದ ಸರಾಸರಿ; ಖಾಲಿ ಅವಧಿಗಳು ಖಾಲಿಯಾಗಿಯೇ ಇರುತ್ತವೆ",
    collectedFrom: (date: string) => `${date}ರಿಂದ ದರಗಳು, ಸಂಗ್ರಹ ಆರಂಭವಾದಾಗಿನಿಂದ. ಹಿಂದಿನ ಅವಧಿಗಳಿಗೆ ಸಂಗ್ರಹಿಸಿದ ದರಗಳಿಲ್ಲ.`,
    meanShort: "ಸರಾಸರಿ ₹/ಕ್ವಿಂ", minShort: "ಕನಿಷ್ಠ", maxShort: "ಗರಿಷ್ಠ", reportedMissingShort: "ದಿನ / ಇಲ್ಲದ",
    period: "ಅವಧಿ", mean: "ಸರಾಸರಿ · ₹/ಕ್ವಿಂ", minDaily: "ಕನಿಷ್ಠ ದೈನಂದಿನ ಸರಾಸರಿ", maxDaily: "ಗರಿಷ್ಠ ದೈನಂದಿನ ಸರಾಸರಿ", reportedMissing: "ವರದಿಯಾದ / ಇಲ್ಲದ ದಿನಗಳು", noCapturedRecord: "ಸಂಗ್ರಹಿಸಿದ ದಾಖಲೆ ಇಲ್ಲ",
    dailyMethodology: `ಒಂದು ನಿಖರ ತಳಿ ಮತ್ತು ಶಾಖೆಗೆ ಸಂಗ್ರಹಿಸಿದ ದೈನಂದಿನ ವರದಿಯಾದ ಸರಾಸರಿಗಳ ಸಮಾನ ತೂಕದ ಸರಾಸರಿ. ವ್ಯಾಪ್ತಿ = ದಾಖಲಾದ ದಿನಗಳು / ಆಯ್ದ ಅವಧಿಯ ಕ್ಯಾಲೆಂಡರ್ ದಿನಗಳು. ಖಾಲಿ ಜಾಗ ತುಂಬುವುದಿಲ್ಲ, ಪ್ರಮಾಣದ ತೂಕ ಇಲ್ಲ. ಇದು ಅಧಿಕೃತ ತಿಂಗಳ ಆವಕ ಆಧಾರಿತ ವರದಿಯಲ್ಲ.`,
    underlying: (n: number) => `ಮೂಲ ದಾಖಲೆಗಳು (${n})`,
  },
});

export function HistoricalAnalyticsPage() {
  const { INK, LEAF } = useChartPalette();
  const t = useCopy(COPY);
  const c = useCopy(COMMON);
  const format = useFormat();
  // ?series=long (the home page's "Prices since 2014" link) opens on the 2014+ series.
  const [params] = useSearchParams();
  const startLong = params.get("series") === "long";
  const [from, setFrom] = useState(startLong ? LONG_HISTORY_FROM : MONTHLY_REPORT_FROM), [to, setTo] = useState(completed), [variety, setVariety] = useState("Rashi");
  const [series, setSeries] = useState<"report" | "long">(startLong ? "long" : "report");
  const valid = from >= LONG_HISTORY_FROM && from <= to && to <= completed();
  const query = useQuery({ queryKey: ["history", from, to, variety, series], queryFn: () => api.monthlyHistory(from, to, variety, series === "long" ? "long" : undefined), enabled: valid, refetchInterval: 60_000,
    // The page keeps showing the previous answer (chart dimmed) while a new range, variety or series loads.
    placeholderData: keepPreviousData });
  const data = query.data;
  const long = isLongBasis(data);
  // Range rules read only the answer to the current question, never the previous one still on screen.
  const settled = query.isPlaceholderData ? undefined : data;
  // A range never starts before the series on screen, so it cannot be half empty. A variety that stays on the monthly
  // report starts in 2021 even when the long history is asked for.
  const reportOnly = series === "long" && settled !== undefined && !isLongBasis(settled);
  const earliest = series === "long" && !reportOnly ? LONG_HISTORY_FROM : MONTHLY_REPORT_FROM;
  useEffect(() => {
    if (from < earliest) setFrom(earliest);
    if (to < earliest) setTo(earliest);
  }, [earliest, from, to]);
  const choose = (value: "report" | "long") => {
    setSeries(value);
    if (value === "long" && from > LONG_HISTORY_FROM) setFrom(LONG_HISTORY_FROM);
  };
  // The year pickers offer every year from 2014. A month before the report starts (2021) switches to the long series,
  // which is the only one that has it; varieties without a long series keep pickers from 2021.
  const pickerMin = reportOnly ? MONTHLY_REPORT_FROM : LONG_HISTORY_FROM;
  const pick = (set: (value: string) => void) => (value: string) => {
    set(value);
    if (value < MONTHLY_REPORT_FROM && series === "report") setSeries("long");
  };
  const latest = data?.points.filter((point) => point.weighted_price !== null).at(-1);
  const changes = data?.versions.filter((row, index, versions) => {
    const prior = versions.slice(0, index).filter((value) => value.reporting_month === row.reporting_month).at(-1);
    return prior !== undefined && (prior.weighted_price !== row.weighted_price || prior.variety_present !== row.variety_present);
  }) ?? [];
  const flagText = (flag: { code: string; explanation: string }) => t.flags?.[flag.code] ?? flag.explanation;
  const events = data ? anomalyEvents(data.points, data.anomaly_threshold_percent / 100) : [];
  const count = (kind: AnomalyEvent["kind"]) => events.filter((event) => event.kind === kind).length;
  const rupee = (value: number | null) => value === null ? "—" : `₹${Math.round(value).toLocaleString("en-IN")}`;
  const pct = (fraction: number) => Math.round(fraction * 100);
  return <div className="page-stack">
    <section className="page-heading"><div><h1>{t.title}</h1><p className="page-intro">{t.intro}</p></div></section>
    <section className="filter-bar">
      <MonthYearPicker label={t.fromMonth} min={pickerMin} max={completed()} value={from} onChange={pick(setFrom)} />
      <MonthYearPicker label={t.throughMonth} min={pickerMin} max={completed()} value={to} onChange={pick(setTo)} />
      <SelectField
        label={t.monthlyVariety}
        value={variety}
        onChange={setVariety}
        options={[...new Set([variety, ...(data?.varieties ?? [])])].map((value) => ({ value, label: value, lang: "en" }))}
      />
      <SelectField
        label={t.series}
        value={series}
        searchable={false}
        onChange={(next) => choose(next as "report" | "long")}
        options={[
          { value: "report", label: t.seriesReport },
          { value: "long", label: t.seriesLong },
        ]}
      />
    </section>
    {!valid ? <ErrorState error={new Error(t.invalid)} /> : query.isLoading ? <LoadingState /> : query.error ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : data && <>
      <section className="snapshot-grid">
        <article className="snapshot-card"><div className="card-kicker">{t.coverage}</div><div className="snapshot-value">{data.observed_months} / {data.expected_months}</div><p>{(long ? t.coverageHintLong : t.coverageHint)(data.reporting_months)}</p></article>
        <article className="snapshot-card"><div className="card-kicker">{t.latestMonth}</div><div className="snapshot-value">{latest ? format.month(latest.reporting_month) : t.none}</div><p>{t.latestHint(latest?.fetched_at ? format.timestamp(latest.fetched_at) : c.never)}</p></article>
        <article className="snapshot-card"><div className="card-kicker">{t.yoy}</div><div className={`snapshot-value${latest?.yoy_percent ? latest.yoy_percent > 0 ? " hold-up" : " hold-down" : ""}`}>{signedPercent1(latest?.yoy_percent ?? null)}</div><p>{t.yoyHint}</p></article>
        <article className="snapshot-card"><div className="card-kicker">{t.volatility}</div><div className="snapshot-value">{latest?.volatility_percent == null ? "—" : `${latest.volatility_percent.toFixed(1)}%`}</div><p>{t.volatilityHint}</p></article>
      </section>
      <section className="panel"><div className="panel-heading"><div><h2>{long ? t.observedTitleLong(variety) : t.observedTitle(variety)}</h2><p>{t.observedHint(data.state)}</p>
        {long && data.long_history && <p>{t.longNote(String(data.long_history.median_abs_gap_pct ?? "—"), String(data.long_history.same_direction_pct ?? "—"), data.long_history.compared_months)}</p>}
        {series === "long" && !long && <p>{t.longUnavailable}</p>}</div></div>
        {!data.observed_months ? <EmptyState title={t.noObserved}>{t.noObservedHint}</EmptyState>
          : <div className={`chart-frame${query.isPlaceholderData ? " is-updating" : ""}`} aria-busy={query.isPlaceholderData}><Suspense fallback={<LoadingState />}><PriceChart label={t.chartLabel(data.variety)} quotePoints={data.points.flatMap((row) => row.weighted_price === null ? [] : [{ reporting_date: `${row.reporting_month}-01`, average_price: row.weighted_price }])} calendarInterval="monthly" range={{ from: `${data.from}-01`, to: `${data.to}-01` }} /></Suspense></div>}
      </section>
      <section className="panel"><div className="panel-heading"><div><h2>{t.anomaly}</h2><p>{events.length ? t.anomalySummary(count("blip"), count("shift"), count("data")) : t.noFlags}</p></div></div>
        <div className="anomaly-list">
          {events.map((event) => {
            const kind = event.kind === "data" ? t.eventKind.data : event.kind === "blip" ? (event.change_in < 0 ? t.eventKind.dip : t.eventKind.spike)
              : event.held === false ? (event.change < 0 ? t.eventKind.sharpFall : t.eventKind.sharpRise) : (event.change < 0 ? t.eventKind.fall : t.eventKind.rise);
            const tone = event.kind === "data" ? "data" : event.kind === "blip" ? "blip" : event.change < 0 ? "fall" : "rise";
            const month = event.kind === "shift" && event.end !== event.month ? `${format.month(event.month)} – ${format.month(event.end)}` : format.month(event.month);
            return <article key={`${event.kind}-${event.month}`} className={`anomaly-event anomaly-${tone}`}><div className="anomaly-body">
              <header><span className="anomaly-kind">{kind}</span><span className="anomaly-month">{month}</span></header>
              <div className="anomaly-figures">
                {event.kind === "blip" ? <p className="anomaly-path"><span>{rupee(event.before)}</span><span aria-hidden="true">→</span><b>{rupee(event.value)}</b><span aria-hidden="true">→</span><span>{rupee(event.after)}</span></p>
                  : event.kind === "shift" ? <p className="anomaly-path"><span>{rupee(event.from)}</span><span aria-hidden="true">→</span><b>{rupee(event.to)}</b>{event.next !== null && <><span aria-hidden="true">→</span><span>{rupee(event.next)}</span></>}</p>
                  : <p className="anomaly-path"><b>{number(event.value)}</b></p>}
                <Sparkline values={event.around} label={t.trendAria(month)} />
              </div>
              <p className="anomaly-text">{event.kind === "blip" ? t.blipText(variety, pct(event.change_in), rupee(event.value), month, pct(event.change_out), rupee(event.before), rupee(event.after))
                : event.kind === "shift" ? t.shiftText(variety, pct(event.change), month, rupee(event.from), rupee(event.to), event.held, rupee(event.next))
                : event.codes.map((code) => flagText({ code, explanation: code })).join(" ")}</p>
              {event.refresh_run_id && !long && <MonthlyEvidenceReview id={event.refresh_run_id} variety={variety} />}
            </div></article>;
          })}
        </div>
        <p className="anomaly-rule">{t.anomalyRule(data.anomaly_threshold_percent)} <span className="phone-hide">{t.flagsNote}</span></p>
      </section>
      <section className="panel table-panel"><div className="panel-heading"><div><h2>{t.calendar}</h2><p>{t.calendarHint}</p></div><ExportButton label={t.exportHistory} onClick={() => downloadCsv([
        ["month", "weighted_price", "price_unit", "status", "review_flags", "review_explanations", "rolling_3", "rolling_12", "yoy_percent", "volatility_percent", "source_url", "fetched_at", "refresh_run_id"],
        ...data.points.map((row) => [row.reporting_month, row.weighted_price, row.price_unit, row.status, row.review_flags.map((flag) => flag.code).join("; "), row.review_flags.map((flag) => flag.explanation).join("; "), row.rolling_3, row.rolling_12, row.yoy_percent, row.volatility_percent, exportableUrl(row.source_url), row.fetched_at, row.refresh_run_id]),
      ], "areca-pulse-monthly-history.csv")} /></div>
        {(() => {
          const fetched = data.points.reduce((latest, row) => row.fetched_at && row.fetched_at > latest ? row.fetched_at : latest, "");
          return <p className="rate-caption month-history-source">{t.sourceOnce(fetched ? format.date(calendarTodayIST(new Date(fetched))) : t.notFetched)}</p>;
        })()}
        <div className="table-scroll table-tall" tabIndex={0} role="region" aria-label={t.tableAria}><table className="month-history"><caption className="sr-only">{t.tableCaption}</caption><thead><tr><th>{t.month}</th><th className="numeric">{dual(t.weighted, t.weightedShort)}</th><th className="numeric">{dual(t.yoyPercent, t.yoyShort)}</th><th className="numeric">{dual(t.mean3, t.mean3Short)}</th><th className="numeric">{dual(t.mean12, t.mean12Short)}</th><th className="numeric">{dual(t.volPercent, t.volShort)}</th><th>{t.sourceColumn}</th></tr></thead><tbody>
          {/* Latest month first. A month's status shows only when it is not a normal report; the source is one link per row. */}
          {[...data.points].reverse().map((row) => <tr key={row.reporting_month}>
            <td>{format.month(row.reporting_month)}{row.status !== "observed" && <span className="month-status-tag">{t.status[row.status] ?? row.status.replace(/_/g, " ")}</span>}{row.review_flags.length > 0 && <span className="status-flag" role="note" title={t.flagged}>{t.flaggedShort}<span className="sr-only"> — {t.flagged}</span></span>}{row.latest_attempt?.status === "failed" && <span className="month-recheck" role="note" title={`${t.recheckFailed} (${row.latest_attempt.error_message ?? ""})`}>!<span className="sr-only"> — {t.recheckFailed}</span></span>}</td>
            <td className="numeric table-price">{wholeRupees(row.weighted_price)}</td>
            <td className={`numeric${row.yoy_percent == null ? "" : row.yoy_percent > 0 ? " hold-up" : row.yoy_percent < 0 ? " hold-down" : ""}`}>{row.yoy_percent == null ? "—" : `${row.yoy_percent > 0 ? "↑" : row.yoy_percent < 0 ? "↓" : ""} ${Math.abs(row.yoy_percent).toFixed(1)}%`}</td>
            <td className="numeric">{wholeRupees(row.rolling_3)}</td><td className="numeric">{wholeRupees(row.rolling_12)}</td>
            <td className="numeric">{row.volatility_percent == null ? "—" : `${row.volatility_percent.toFixed(1)}%`}</td>
            <td className="month-source">{row.source_url
              ? <span className="month-source-line"><a href={linkableUrl(row.source_url)} target="_blank" rel="noreferrer" title={row.fetched_at ? t.platformFetched(format.timestamp(row.fetched_at)) : undefined}>{long ? t.longSource : "AGMARKNET"}</a>
                {row.refresh_run_id && !long && <MonthlyEvidenceReview id={row.refresh_run_id} variety={variety} />}</span>
              : t.noObservation}</td></tr>)}
        </tbody></table></div>
      </section>
      <section className="panel table-panel"><div className="panel-heading"><div><h2>{t.seasonal}</h2><p>{t.seasonalHint(data.seasonal_years.length, data.seasonal_years.join(", ") || t.none)}</p></div></div>
        {data.seasonal.some((row) => row.index !== null) && <LazyBarChart categories={data.seasonal.map((row) => t.months[row.month - 1].slice(0, t.months === MONTH_NAMES_EN ? 3 : undefined))} values={data.seasonal.map((row) => row.index)} name={t.seasonalIndex} valueFormat="index" referenceLine={{ value: 100, label: t.annualMean }} description={t.seasonalDescription(variety)} color={(index) => (data.seasonal[index]?.index ?? 100) >= 100 ? LEAF : INK[400]} />}
        <details className="chart-data">
        <summary>{t.seasonalTable}</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label={t.seasonalAria}><table><caption>{t.seasonalCaption}</caption><thead><tr><th>{t.calendarMonth}</th><th className="numeric">{t.index}</th><th className="numeric">{t.completeYears}</th></tr></thead><tbody>{data.seasonal.map((row) => <tr key={row.month}><td>{t.months[row.month - 1]}</td><td className="numeric">{number(row.index)}</td><td className="numeric">{row.complete_years}</td></tr>)}</tbody></table></div>
        </details>
      </section>
      {!long && <section className="panel"><div className="panel-heading"><div><h2>{t.snapshots}</h2><p>{t.snapshotsHint(data.versions.length, changes.length)}</p></div></div><div className="monthly-details"><details><summary>{t.inspectVersions}</summary><div className="table-scroll" tabIndex={0} role="region" aria-label={t.versionsAria}><table><caption>{t.versionsCaption}</caption><thead><tr><th>{t.month}</th><th>{t.pricePresence}</th><th>{t.fetchedAt}</th><th>{t.captured}</th><th>{c.source}</th></tr></thead><tbody>{data.versions.map((row) => <tr key={`${row.reporting_month}:${row.refresh_run_id}`}><td>{format.month(row.reporting_month)}</td><td>{row.variety_present ? number(row.weighted_price) : t.absent}</td><td>{format.timestamp(row.fetched_at)}</td><td><a href={api.monthlySnapshotUrl(row.refresh_run_id)} target="_blank" rel="noreferrer">{t.archivedCsv}</a></td><td>{linkableUrl(row.source_url) ? <a href={linkableUrl(row.source_url)} target="_blank" rel="noreferrer">{t.officialCsv}</a> : t.officialCsv}</td></tr>)}</tbody></table></div></details><p className="phone-hide">{t.methodology}</p></div></section>}
    </>}
    {/* Tapping a variety charts it in the history at the top of the page. */}
    <MonthlySnapshot onPick={(value) => { setVariety(value); document.querySelector(".page-stack")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }} />
    <DailyAggregation />
    <MonthlyRefresh />
  </div>;
}

/** Five months around an event as a small line, the event month marked; gaps break the line. */
function Sparkline({ values, label }: { values: (number | null)[]; label: string }) {
  const known = values.filter((value): value is number => value !== null);
  if (known.length < 2) return null;
  const low = Math.min(...known), high = Math.max(...known), width = 96, height = 32, pad = 4;
  const x = (index: number) => pad + (index * (width - 2 * pad)) / (values.length - 1);
  const y = (value: number) => high === low ? height / 2 : pad + ((high - value) * (height - 2 * pad)) / (high - low);
  const segments: string[] = [];
  values.forEach((value, index) => {
    if (value === null) return;
    segments.push(`${index > 0 && values[index - 1] !== null ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}`);
  });
  const middle = values[2];
  return <svg className="anomaly-spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
    <path d={segments.join(" ")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    {middle !== null && <circle cx={x(2)} cy={y(middle)} r="3.5" className="anomaly-spark-dot" />}
  </svg>;
}

function MonthlyEvidenceReview({ id, variety }: { id: string; variety: string }) {
  const t = useCopy(COPY);
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["monthly-evidence", id, variety], queryFn: () => api.monthlyEvidence(id, variety), enabled: open });
  const evidence = query.data;
  return <details onToggle={(event) => setOpen(event.currentTarget.open)}><summary title={t.compare}>{t.compareShort}<span className="sr-only"> — {t.compare}</span></summary>
    {open && (query.isLoading ? <LoadingState /> : query.error ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : evidence && <div className="monthly-details">
      <p>{t.evidenceLine(evidence.state, evidence.variety, format.month(evidence.reporting_month))}</p>
      <p>{t.originalValue} <strong>{evidence.source_value}</strong> {evidence.source_unit}. {t.rawToken} <strong>{evidence.raw_imported_value}</strong>. {t.reparsed(number(evidence.reparsed_value))} {t.retained} <strong>{number(evidence.normalized_value)}</strong> {evidence.normalized_unit ?? t.unitUnavailable}.</p>
      <p>{t.capturedRow} <code>{JSON.stringify(evidence.source_columns)}</code></p>
      <p>{t.evidenceFetched(format.timestamp(evidence.fetched_at))}</p>
      {evidence.review_flags.map((flag) => <p role="alert" key={flag.code}>{t.flags?.[flag.code] ?? flag.explanation}</p>)}
      <p>{t.evidenceExplanation ?? evidence.explanation}</p><a href={api.monthlySnapshotUrl(id)} target="_blank" rel="noreferrer">{t.downloadCapture}</a>
    </div>)}
  </details>;
}

/** A period in few characters for phones: "2–8 Nov", "26 Oct – 1 Nov", or "Nov 2026" for a whole month. */
export function shortPeriod(from: string, to: string, months: readonly string[], monthly: boolean) {
  const [fromYear, fromMonth, fromDay] = from.split("-").map(Number), [, toMonth, toDay] = to.split("-").map(Number);
  const month = (index: number) => /^[A-Za-z]/.test(months[index - 1]) ? months[index - 1].slice(0, 3) : months[index - 1];
  if (monthly) return `${month(fromMonth)} ${fromYear}`;
  return fromMonth === toMonth ? `${fromDay}–${toDay} ${month(toMonth)}` : `${fromDay} ${month(fromMonth)} – ${toDay} ${month(toMonth)}`;
}

/** Leading periods with no captured day are left out: they come from before collection began, not from a gap. */
export function fromFirstCapture<T extends { reporting_days: number }>(rows: T[]) {
  const first = rows.findIndex((row) => row.reporting_days > 0);
  return first < 0 ? [] : rows.slice(first);
}

/** Full words for wide screens and screen readers; the short form on phones (see .label-short in responsive.css). */
function dual(full: string, short: string) {
  return <><span className="label-full">{full}</span><span className="label-short" aria-hidden="true">{short}</span></>;
}

function DailyAggregation() {
  const t = useCopy(COPY);
  const c = useCopy(COMMON);
  const format = useFormat();
  const [source, setSource] = useState<"mamcos" | "tss" | "tumcos">("mamcos"), [variety, setVariety] = useState("RASHI EDI"), [branch, setBranch] = useState("");
  const [from, setFrom] = useState(() => new Date(calendarDateToTime(calendarTodayIST()) - 60 * DAY_MS).toISOString().slice(0, 10)), [to, setTo] = useState(calendarTodayIST), [interval, setInterval] = useState("weekly");
  const quotes = useQuery({ queryKey: ["cooperative", source, variety], queryFn: () => api.cooperativePrices(source, variety) });
  const branches = quotes.data?.branches ?? [...new Set(quotes.data?.data.map((row) => row.branch) ?? [])].sort();
  const selectedBranch = branches.includes(branch) ? branch : branches[0] ?? "";
  const query = useQuery({ queryKey: ["aggregates", source, variety, selectedBranch, from, to, interval],
    queryFn: () => api.aggregates({ source, variety, branch: selectedBranch, from, to, interval }), enabled: Boolean(selectedBranch && from && to) });
  const data = query.data;
  const shown = fromFirstCapture(data?.data ?? []);
  return <section className="panel table-panel"><div className="panel-heading"><div><h2>{t.daily}</h2><p>{t.dailyHint}</p></div></div>
    <div className="filter-bar">
      <SelectField
        label={t.dailySource}
        value={source}
        searchable={false}
        onChange={(val) => {
          const next = val === "tss" || val === "tumcos" ? val : "mamcos";
          setSource(next);
          setVariety(next === "tss" ? "RASHI" : next === "tumcos" ? "areca" : "RASHI EDI");
          setBranch("");
        }}
        options={[
          { value: "mamcos", label: "MAMCOS", sourceBadge: { key: "mamcos", text: "MAMCOS" } },
          { value: "tss", label: "TSS", sourceBadge: { key: "tss", text: "TSS" } },
          { value: "tumcos", label: "TUMCOS", sourceBadge: { key: "tumcos", text: "TUMCOS" } },
        ]}
      />
      <SelectField
        label={t.dailyVariety}
        value={variety}
        onChange={setVariety}
        options={[...new Set([variety, ...(quotes.data?.varieties ?? [])])].map((value) => ({ value, label: value, lang: "en" }))}
      />
      <SelectField
        label={c.branch}
        value={selectedBranch}
        disabled={!branches.length}
        placeholder={t.noRecords}
        onChange={setBranch}
        options={branches.map((value) => ({ value, label: value }))}
      />
      <SelectField
        label={t.aggregation}
        value={interval}
        searchable={false}
        onChange={setInterval}
        options={[
          { value: "weekly", label: t.weekly },
          { value: "monthly", label: t.monthly },
        ]}
      />
      <label className="filter-control"><span>{t.fromDay}</span><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label className="filter-control"><span>{t.throughDay}</span><input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
    </div>
    <div className="data-disclosure">{t.dailyUnit(source.toUpperCase())}</div>
    {!from || !to ? <ErrorState error={new Error(t.bothDates)} /> : quotes.error ? <ErrorState error={quotes.error} /> : !selectedBranch ? <EmptyState title={t.noCaptured} /> : query.isLoading ? <LoadingState /> : query.error ? <ErrorState error={query.error} /> : data && <>
      <button className="button-secondary" style={{ margin: "12px 0" }} onClick={() => downloadCsv([["period", "from", "to", "source", "branch", "variety", "mean_average_price", "price_unit", "reporting_days", "calendar_days", "unit_status", "fetched_at"],
        ...data.data.map((row) => [row.period, row.from, row.to, source, selectedBranch, variety, row.mean_average_price, "INR/quintal", row.reporting_days, row.calendar_days, row.unit_status, row.fetched_at])], "areca-pulse-captured-aggregates.csv")}>{t.exportAggregates}</button>
      {!shown.length ? <EmptyState title={t.noCaptured} /> : <>
      {shown.length < data.data.length && data.observations[0] && <p className="data-disclosure">{t.collectedFrom(format.date(data.observations[0].reporting_date))}</p>}
      <div className="table-scroll" tabIndex={0} role="region" aria-label={t.aggregatesAria}><table className="aggregate-table"><caption>{t.aggregatesCaption}</caption><thead><tr><th>{t.period}</th><th className="numeric">{dual(t.mean, t.meanShort)}</th><th className="numeric">{dual(t.minDaily, t.minShort)}</th><th className="numeric">{dual(t.maxDaily, t.maxShort)}</th><th className="numeric">{dual(t.reportedMissing, t.reportedMissingShort)}</th><th>{t.fetchedAt}</th></tr></thead><tbody>{shown.map((row) => <tr key={row.period}><td>{dual(`${format.date(row.from)} – ${format.date(row.to)}`, shortPeriod(row.from, row.to, t.months, interval === "monthly"))}</td><td className="numeric">{number(row.mean_average_price)}</td><td className="numeric">{number(row.minimum_average)}</td><td className="numeric">{number(row.maximum_average)}</td><td className="numeric">{row.reporting_days} / {row.calendar_days - row.reporting_days}</td><td>{row.fetched_at ? format.timestamp(row.fetched_at) : t.noCapturedRecord}</td></tr>)}</tbody></table></div></>}
      <div className="monthly-details"><p className="phone-hide">{t.dailyMethodology}</p><details><summary>{t.underlying(data.observations.length)}</summary>{data.observations.map((row) => <p key={row.reporting_date}>{format.date(row.reporting_date)} · {number(row.average_price)} · {linkableUrl(row.source_url) ? <a href={linkableUrl(row.source_url)} target="_blank" rel="noreferrer">{c.source}</a> : c.source} · {t.platformFetched(format.timestamp(row.fetched_at))}</p>)}</details></div>
    </>}
  </section>;
}
