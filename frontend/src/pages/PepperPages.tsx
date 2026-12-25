import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ChevronDown, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { calendarDateToTime, calendarTodayIST, DAY_MS, formatCalendarDate, formatPeriodKannada, MONTH_NAMES_EN, MONTH_NAMES_EN_SHORT, MONTH_NAMES_KN } from "../../../shared/dates";
import { holdBreakEvenPercent, holdHistory } from "../../../shared/hold-history";
import { CropSwitch } from "../components/CropSwitch";
import { AboutData } from "../components/AboutData";
import { HoldOutcomeChart } from "../components/HoldOutcomeChart";
import { LazyLineChart } from "../components/LazyCharts";
import { PageFaq } from "../components/PageFaq";
import { PepperTools } from "../components/PepperTools";
import { SelectField } from "../components/SelectPopover";
import { ShareButton } from "../components/ShareButton";
import { ErrorState, SkeletonRows } from "../components/State";
import { usePhone } from "../components/usePhone";
import { useSlidingPill } from "../components/useSlidingPill";
import { api } from "../services/api";
import { ageText, defineCopy, type Language, useLanguage } from "../services/language";
import { useMyTown } from "../services/myTown";
import { monthRange } from "../services/townHistory";
import {
  fromTuple, IN_LINE, latestQuotes, mergeRows, PEPPER_COMMODITY_CODE, PEPPER_FILE, PEPPER_GUIDE_PATH, PEPPER_PATH, PEPPER_PLACES, PEPPER_RECENT_DAYS, pepperMarketName,
  pepperPlaceBySlug, pepperPlaceOf, pepperTownFile, pepperTownPath, REFERENCE_WINDOW_DAYS, referenceChange, referenceOn,
  type LatestQuote, type PepperHub, type PepperTownData,
} from "../services/pepper";
import { PEPPER_GRADES, PEPPER_GUIDE, PEPPER_PRODUCTION, PEPPER_SOURCES, recordSentence, seasonSentence } from "../services/pepperContent";
import { shareMessage } from "../services/share";
import { linkableUrl } from "../services/sourceLinks";
import { NotFoundPage } from "./NotFoundPage";
import "../pepper.css";

const COPY = defineCopy({
  kn: {
    title: "ಇಂದಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ",
    intro: "ನಂಬಬಹುದಾದ ಒಂದು ಉಲ್ಲೇಖ ದರ, ಪ್ರತಿ ಎಪಿಎಂಸಿಯ ವರದಿ, ಮತ್ತು ವ್ಯಾಪಾರಿ ಹೇಳಿದ ಬೆಲೆ ಸರಿಯೇ ಎಂದು ನೋಡುವ ಸಾಧನ.",
    reference: "ಉಲ್ಲೇಖ ದರ", perKg: "/ಕೆ.ಜಿ.", perQuintal: "/ಕ್ವಿಂಟಾಲ್", quintalWord: "ಕ್ವಿಂಟಾಲ್‌ಗೆ", kgWord: "ಕೆ.ಜಿ.ಗೆ",
    referenceNote: "ಶಿರಸಿ, ಸಿದ್ದಾಪುರ, ಯಲ್ಲಾಪುರ ಮತ್ತು ಸಾಗರ ಎಪಿಎಂಸಿಗಳ ಇತ್ತೀಚಿನ ಮಾದರಿ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ.",
    latest: "ಇತ್ತೀಚಿನ ವರದಿ", month: "30 ದಿನಗಳಲ್ಲಿ", year: "ಒಂದು ವರ್ಷದಲ್ಲಿ", same: "ಬದಲಾವಣೆ ಇಲ್ಲ", noReference: "ಕಳೆದ ಎರಡು ವಾರಗಳಲ್ಲಿ ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಸಾಕಷ್ಟು ವರದಿಗಳಿಲ್ಲ.",
    record: (month: string, since: string) => `${since} ರಿಂದ ಅತಿ ಹೆಚ್ಚು ತಿಂಗಳ ದರ: ${month}`,
    unit: "ದರದ ಅಳತೆ", kg: "₹/ಕೆ.ಜಿ.", quintal: "₹/ಕ್ವಿಂಟಾಲ್",
    yearRange: "ಕಳೆದ 12 ತಿಂಗಳು", low: "ಕಡಿಮೆ", high: "ಹೆಚ್ಚು", mine: "ನಿಮ್ಮ ಊರು",
    showAll: (count: number) => `ಎಲ್ಲ ${count} ತೋರಿಸಿ`, showFewer: "ಕಡಿಮೆ ತೋರಿಸಿ", allPlaces: "ಎಲ್ಲ ಊರುಗಳ ಕಾಳುಮೆಣಸು ಪುಟಗಳು",
    towns: "ಊರಿನ ಧಾರಣೆ", townsHint: (days: number) => `ಕಳೆದ ${days} ದಿನಗಳಲ್ಲಿ ಪ್ರತಿ ಎಪಿಎಂಸಿಯ ಇತ್ತೀಚಿನ ಮಾದರಿ ದರ. ಶೇಕಡಾವಾರು: ಅದೇ ದಿನದ ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೋಲಿಸಿದರೆ.`,
    inLine: "ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೊಂದುವ ವರದಿಗಳು", apart: "ಇವನ್ನು ನಿಮ್ಮ ಬೆಲೆ ಎಂದು ಭಾವಿಸಬೇಡಿ",
    apartNote: (percent: number) => `ಈ ವರದಿಗಳು ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ${percent}% ಕ್ಕೂ ಹೆಚ್ಚು ಬೇರೆಯಾಗಿವೆ. ಹಲವು ಎಪಿಎಂಸಿಗಳು ₹350/ಕೆ.ಜಿ. ಆಸುಪಾಸಿನ ದರವನ್ನು ಪದೇ ಪದೇ ವರದಿ ಮಾಡುತ್ತವೆ; ಕಾರಣವನ್ನು AGMARKNET ತಿಳಿಸುವುದಿಲ್ಲ.`,
    minMax: "ಕನಿಷ್ಠ – ಗರಿಷ್ಠ", loading: "ದರಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ", failed: "ದರಗಳು ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
    gap: (percent: string) => `${percent}`, gapAria: (percent: string) => `ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೋಲಿಸಿದರೆ ${percent}`,
    history: "ದರದ ಇತಿಹಾಸ", historyHint: "ಉಲ್ಲೇಖ ದರ, ತಿಂಗಳುವಾರು.", chart: "ಕಾಳುಮೆಣಸಿನ ತಿಂಗಳುವಾರು ಉಲ್ಲೇಖ ದರ", range: "ಅವಧಿ", years: (n: number) => `${n} ವರ್ಷ`, all: "2002 ರಿಂದ",
    yearAverage: "ವರ್ಷದ ಸರಾಸರಿ", soFar: "ಈವರೆಗೆ",
    wait: "ಕಾದರೆ ಏನಾಗಿತ್ತು?", waitHint: "ಈ ತಿಂಗಳಲ್ಲಿ ಮಾರದೆ ಕಾದಿದ್ದರೆ, ಹಿಂದಿನ ಪ್ರತಿ ವರ್ಷ ದರ ಎಷ್ಟು ಬದಲಾಯಿತು. ಇದು ಹಿಂದಿನ ದಾಖಲೆ, ಮುನ್ಸೂಚನೆಯಲ್ಲ.",
    from: "ಕೊಯ್ಲಿನ ತಿಂಗಳು", interest: "ವಾರ್ಷಿಕ ಬಡ್ಡಿ (%)", months: (n: number) => `${n} ತಿಂಗಳ ನಂತರ`, monthsShort: (n: number) => `${n} ತಿಂ.`,
    needs: (p: number) => `ಬೇಕು +${p}%`, needsShort: (p: number) => `+${p}%`, paid: "ಲಾಭವಾಯಿತು", notPaid: "ಲಾಭವಾಗಲಿಲ್ಲ", paidOf: (n: number, of: number) => `${of} ರಲ್ಲಿ ${n} ವರ್ಷ ಲಾಭ`, paidShort: (n: number, of: number) => `${n}/${of}`,
    legend: { paid: "ಕಾದದ್ದು ಲಾಭವಾದ ವರ್ಷ", notPaid: "ಲಾಭವಾಗದ ವರ್ಷ", needed: "ಬಡ್ಡಿ ಸರಿದೂಗಲು ಬೇಕಾದ ಏರಿಕೆ", zone: "ಲಾಭದ ವಲಯ" },
    legendShort: { paid: "ಲಾಭ", notPaid: "ಲಾಭವಿಲ್ಲ", needed: "ಬಡ್ಡಿ" },
    waitAria: (month: string) => `${month} ನಂತರ ಕಾದ ಪ್ರತಿ ವರ್ಷದ ದರ ಬದಲಾವಣೆ`,
    guide: "ಒಣಗಿಸುವುದು, ತೇವಾಂಶ, ದರ್ಜೆ", guideHint: "ಹೆಚ್ಚು ಬೆಲೆ ಸಿಗುವಂತೆ ಮಾಲು ತಯಾರಿಸುವುದು ಹೇಗೆ", arecanut: "ಅಡಿಕೆ ಧಾರಣೆ", arecanutHint: "ಇಂದಿನ ಅಡಿಕೆ ದರಗಳು",
    about: "ಈ ದರಗಳ ಬಗ್ಗೆ",
    aboutText: [
      "ಮೂಲ: AGMARKNET, ಕರ್ನಾಟಕದ ಎಪಿಎಂಸಿಗಳು ವರದಿ ಮಾಡಿದ ಮಾದರಿ ದರ (ಅತಿ ಹೆಚ್ಚು ಮಾಲು ಮಾರಾಟವಾದ ದರ). ಯಾವ ದರವನ್ನೂ ಬದಲಿಸಿಲ್ಲ, ಅಡಗಿಸಿಲ್ಲ, ಅಂದಾಜಿಸಿಲ್ಲ.",
      `ಉಲ್ಲೇಖ ದರ: ನಾಲ್ಕು ಎಪಿಎಂಸಿಗಳು ಕಳೆದ ${REFERENCE_WINDOW_DAYS} ದಿನಗಳಲ್ಲಿ ವರದಿ ಮಾಡಿದ ಇತ್ತೀಚಿನ ದರಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ. 2022 ರಿಂದ ಈ ನಾಲ್ಕೂ ಪರಸ್ಪರ 2% ಒಳಗೆ ಇವೆ, ಮತ್ತು 2018 ರಿಂದ ಪ್ರತಿ ವರ್ಷ ಕೇರಳದ ಎಪಿಎಂಸಿಗಳ ಮಧ್ಯಮ ದರದ 5% ಒಳಗೆ ಇವೆ.`,
      "ನಿಮ್ಮ ಮಾಲಿಗೆ ಸಿಗುವ ಬೆಲೆ ತೇವಾಂಶ, ಲೀಟರ್ ತೂಕ, ಶುಚಿತ್ವ ಮತ್ತು ಪ್ರಮಾಣವನ್ನು ಅವಲಂಬಿಸಿದೆ. ಇದು ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ, ಸಲಹೆಯಲ್ಲ.",
    ],
    source: "ಮೂಲ", share: "ಹಂಚಿಕೊಳ್ಳಿ", shareOpening: "ತೆರೆಯುತ್ತಿದೆ…", shareDone: "ಹಂಚಿಕೊಳ್ಳಲಾಗಿದೆ", shareWhatsapp: "ವಾಟ್ಸಾಪ್ ತೆರೆಯಿತು", shareAria: "ಕಾಳುಮೆಣಸು ಧಾರಣೆ ಹಂಚಿಕೊಳ್ಳಿ",
    shareMore: (n: number) => `…ಇನ್ನೂ ${n} ಎಪಿಎಂಸಿಗಳು`, shareNote: "ಪ್ರತಿ ಕೆ.ಜಿ. ದರ, AGMARKNET ವರದಿ. ನಿಮ್ಮ ಮಾಲಿನ ದರ ಬೇರೆ ಇರಬಹುದು.",
    shareInvite: "ಅಡಿಕೆ ನಾಡಿಯಲ್ಲಿ ದಿನದ ಕಾಳುಮೆಣಸು ಧಾರಣೆ ನೋಡಿ",
    allTowns: "ಎಲ್ಲ ಕಾಳುಮೆಣಸು ಧಾರಣೆ", townTitle: (place: string) => `${place} ಕಾಳುಮೆಣಸು ಧಾರಣೆ`, townIntro: (district: string) => `${district} ಜಿಲ್ಲೆ. ಎಪಿಎಂಸಿಯ ಇತ್ತೀಚಿನ ವರದಿ, ಉಲ್ಲೇಖ ದರದ ಪಕ್ಕದಲ್ಲಿ.`,
    apmcReport: (place: string) => `${place} ಎಪಿಎಂಸಿ`, noReport: (days: number) => `ಕಳೆದ ${days} ದಿನಗಳಲ್ಲಿ ವರದಿ ಇಲ್ಲ.`,
    warnBelow: (place: string) => `${place} ಎಪಿಎಂಸಿಯ ಈ ವರದಿ ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ತುಂಬಾ ಬೇರೆ. ಮಾರುವಾಗ ಉಲ್ಲೇಖ ದರವನ್ನು ಹೋಲಿಸಿ.`,
    recordTitle: "ಈ ವರದಿಗಳನ್ನು ಎಷ್ಟು ನಂಬಬಹುದು?", townHistory: (place: string) => `${place}: ವರ್ಷಗಳ ದರ`, townChart: (place: string) => `${place} ಎಪಿಎಂಸಿ ಮತ್ತು ಉಲ್ಲೇಖ ದರ, ತಿಂಗಳುವಾರು`,
    nearby: (district: string) => `${district} ಜಿಲ್ಲೆಯ ಇತರ ಎಪಿಎಂಸಿಗಳು`, otherTowns: "ಇತರ ಊರುಗಳು", yearCol: "ವರ್ಷ", adike: (place: string) => `${place} ಅಡಿಕೆ ಧಾರಣೆ`,
  },
  en: {
    title: "Black pepper price today",
    intro: "One price you can rely on, what every APMC reports, and a check on the price a trader offers you.",
    reference: "Reference price", perKg: "/kg", perQuintal: "/quintal", quintalWord: "a quintal", kgWord: "a kg",
    referenceNote: "The median of the latest modal prices at Sirsi, Siddapur, Yellapur and Sagara APMCs.",
    latest: "Latest report", month: "Over 30 days", year: "Over a year", same: "No change", noReference: "Too few reports in the last two weeks for a reference price.",
    record: (month: string, since: string) => `Highest month since ${since}: ${month}`,
    unit: "Price unit", kg: "₹/kg", quintal: "₹/quintal",
    yearRange: "Last 12 months", low: "Low", high: "High", mine: "Your town",
    showAll: (count: number) => `Show all ${count}`, showFewer: "Show fewer", allPlaces: "Black pepper pages for every town",
    towns: "Rates by town", townsHint: (days: number) => `Each APMC's latest modal price in the last ${days} days. The percentage compares it with the reference price on the same day.`,
    inLine: "In line with the reference price", apart: "Do not take these as your price",
    apartNote: (percent: number) => `These reports are more than ${percent}% away from the reference price. Several APMCs report about ₹350 a kg again and again; AGMARKNET does not say why.`,
    minMax: "Minimum – maximum", loading: "Loading prices", failed: "Prices could not be loaded.", retry: "Try again",
    gap: (percent: string) => percent, gapAria: (percent: string) => `${percent} against the reference price`,
    history: "Price history", historyHint: "The reference price, month by month.", chart: "Black pepper reference price by month", range: "Period", years: (n: number) => `${n} years`, all: "Since 2002",
    yearAverage: "Average each year", soFar: "so far",
    wait: "What if you had waited?", waitHint: "How far the price moved in each past year for a grower who did not sell in this month. A record of the past, not a forecast.",
    from: "Harvest month", interest: "Annual interest (%)", months: (n: number) => `${n} month${n === 1 ? "" : "s"} later`, monthsShort: (n: number) => `${n} mo`,
    needs: (p: number) => `Needs +${p}%`, needsShort: (p: number) => `+${p}%`, paid: "waiting paid", notPaid: "waiting did not pay", paidOf: (n: number, of: number) => `Paid in ${n} of ${of} years`, paidShort: (n: number, of: number) => `${n}/${of}`,
    legend: { paid: "Year waiting paid", notPaid: "Year it did not", needed: "Rise needed to cover interest", zone: "Waiting pays" },
    legendShort: { paid: "Paid", notPaid: "Did not", needed: "Interest" },
    waitAria: (month: string) => `Price change after ${month} in each past year`,
    guide: "Drying, moisture and grades", guideHint: "How to prepare pepper that earns more", arecanut: "Arecanut rates", arecanutHint: "Today's arecanut prices",
    about: "About these prices",
    aboutText: [
      "Source: AGMARKNET, the modal price (the one most lots sold at) reported by APMCs in Karnataka. No price is changed, hidden or estimated.",
      `Reference price: the median of the latest prices four APMCs reported in the last ${REFERENCE_WINDOW_DAYS} days. The four have stayed within 2% of one another since 2022, and within 5% of the median of Kerala's APMCs every year since 2018.`,
      "What your lot earns depends on its moisture, litre weight, cleanliness and size. This is market information, not advice.",
    ],
    source: "Source", share: "Share", shareOpening: "Opening…", shareDone: "Shared", shareWhatsapp: "WhatsApp opened", shareAria: "Share black pepper prices",
    shareMore: (n: number) => `…and ${n} more APMC${n === 1 ? "" : "s"}`, shareNote: "Per kg, as reported by AGMARKNET. The price for your lot can differ.",
    shareInvite: "See today's black pepper price on Areca Pulse",
    allTowns: "All black pepper prices", townTitle: (place: string) => `${place} black pepper price`, townIntro: (district: string) => `${district} district. The APMC's latest report beside the reference price.`,
    apmcReport: (place: string) => `${place} APMC`, noReport: (days: number) => `No report in the last ${days} days.`,
    warnBelow: (place: string) => `This report from ${place} APMC is far from the reference price. Compare any offer with the reference price instead.`,
    recordTitle: "How far can you rely on these reports?", townHistory: (place: string) => `${place} over the years`, townChart: (place: string) => `${place} APMC and the reference price by month`,
    nearby: (district: string) => `Other APMCs in ${district}`, otherTowns: "Other towns", yearCol: "Year", adike: (place: string) => `${place} arecanut rates`,
  },
});

type Unit = "kg" | "quintal";
const UNIT_KEY = "pepper-unit";
function storedUnit(): Unit {
  try { return localStorage.getItem(UNIT_KEY) === "quintal" ? "quintal" : "kg"; } catch { return "kg"; }
}
const money = (perQuintal: number, unit: Unit) => `₹${Math.round(unit === "kg" ? perQuintal / 100 : perQuintal).toLocaleString("en-IN")}`;
const dateText = (date: string, language: Language) => language === "kn" ? formatPeriodKannada(date) : formatCalendarDate(date);
const ageDays = (date: string, today: string) => Math.round((calendarDateToTime(today) - calendarDateToTime(date)) / DAY_MS);
const monthText = (month: string, language: Language) => `${(language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN_SHORT)[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
const signed = (fraction: number) => { const percent = Math.round(fraction * 100); return percent === 0 ? "0%" : `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`; };

async function readJson<T>(path: string): Promise<T | null> {
  const response = await fetch(path);
  // A missing file is answered with the app's own page, not JSON.
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) return null;
  return response.json() as Promise<T>;
}

/**
 * Days of live prices laid over the build's file, which is rebuilt twice a day. Two weeks is what the reference price
 * needs on its own, so it is right even without the file, and covers a week of missed rebuilds with it.
 */
const LIVE_DAYS = REFERENCE_WINDOW_DAYS;
/** APMC reports are collected twice a day, so an open page asks again every half hour, not every few minutes. */
const LIVE_REFRESH_MS = 30 * 60_000;

/** The build's pepper file with the API's newest reports over it. Either alone is enough to show prices. */
function usePepper(today: string) {
  const file = useQuery({ queryKey: ["pepper-file"], queryFn: () => readJson<PepperHub>(PEPPER_FILE), staleTime: Infinity, retry: 1 });
  const from = new Date(calendarDateToTime(today) - LIVE_DAYS * DAY_MS).toISOString().slice(0, 10);
  const live = useQuery({
    queryKey: ["pepper-live", from], refetchInterval: LIVE_REFRESH_MS, staleTime: LIVE_REFRESH_MS, retry: 1,
    queryFn: () => api.prices({ commodity: PEPPER_COMMODITY_CODE, from, limit: "1000", include_count: "false" }),
  });
  const rows = useMemo(() => mergeRows((file.data?.rows ?? []).map(fromTuple), (live.data?.data ?? []).flatMap((row) =>
    row.modal_price === null || row.minimum_price === null || row.maximum_price === null ? [] : [{ date: row.reporting_date, market: row.market_name, variety: row.variety_name,
      grade: row.grade ?? "", minimum: row.minimum_price, modal: row.modal_price, maximum: row.maximum_price }])), [file.data, live.data]);
  const reference = useMemo(() => referenceOn(rows, today), [rows, today]);
  return {
    hub: file.data ?? null, rows, reference,
    pending: !rows.length && (file.isPending || live.isPending),
    failed: !rows.length && !file.isPending && !live.isPending,
    retry: () => { void file.refetch(); void live.refetch(); },
  };
}

function UnitSwitch({ unit, onChange, language }: { unit: Unit; onChange: (unit: Unit) => void; language: Language }) {
  const copy = COPY[language];
  const pill = useSlidingPill<HTMLDivElement>(`${unit}|${language}`);
  return <div ref={pill} className="fx-segmented pepper-unit" role="group" aria-label={copy.unit}>
    {(["kg", "quintal"] as const).map((value) => <button key={value} type="button" aria-pressed={unit === value} onClick={() => onChange(value)}>{copy[value]}</button>)}
  </div>;
}

function useUnit(): [Unit, (unit: Unit) => void] {
  const [unit, setUnit] = useState<Unit>(storedUnit);
  return [unit, (next) => { setUnit(next); try { localStorage.setItem(UNIT_KEY, next); } catch { /* The choice still applies until the page is closed. */ } }];
}

function ChangeChip({ label, change, same }: { label: string; change: number | null; same: string }) {
  if (change === null) return null;
  const percent = Math.round(change * 100);
  return <div className="pepper-change"><span>{label}</span>
    <strong className={percent > 0 ? "hold-up" : percent < 0 ? "hold-down" : undefined}>{percent === 0 ? same : `${percent > 0 ? "↑" : "↓"} ${Math.abs(percent)}%`}</strong></div>;
}

/** Rows a list shows on a phone before "Show all"; wider screens always show every row (pepper.css). */
const FOLDED_ROWS = 6;
/** Every row is from the last 30 days, so its date needs no year. */
const shortDate = (date: string, language: Language) => `${Number(date.slice(8))} ${(language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN_SHORT)[Number(date.slice(5, 7)) - 1]}`;

function FoldToggle({ open, count, onToggle, language }: { open: boolean; count: number; onToggle: () => void; language: Language }) {
  const copy = COPY[language];
  return <button type="button" className="rate-more-toggle pepper-fold" aria-expanded={open} onClick={onToggle}>{open ? copy.showFewer : copy.showAll(count)}<ChevronDown size={16} aria-hidden="true" /></button>;
}

/** `single` is a town's own page, where the town is already the heading: its rows are named by date instead. */
function QuoteList({ quotes, unit, today, language, single = false }: { quotes: LatestQuote[]; unit: Unit; today: string; language: Language; single?: boolean }) {
  const copy = COPY[language];
  const [open, setOpen] = useState(false);
  const mine = useMyTown()?.apmc;
  const folds = !single && quotes.length > FOLDED_ROWS;
  const repeated = new Set(quotes.map((quote) => quote.market).filter((market, index, all) => all.indexOf(market) !== index));
  // The reader's saved town leads its list, so a folded phone list never hides it.
  const ordered = single || !mine ? quotes : [...quotes.filter((quote) => quote.market === mine), ...quotes.filter((quote) => quote.market !== mine)];
  return <><ul className={`pepper-quotes${folds && !open ? " is-folded" : ""}`}>{ordered.map((quote) => {
    const name = pepperMarketName(quote.market)[language], place = pepperPlaceOf(quote.market), age = ageDays(quote.date, today);
    const gap = quote.gap === null ? null : signed(quote.gap);
    return <li key={`${quote.market}|${quote.variety}|${quote.grade}`}>
      <div className="pepper-quote-place">{single ? <strong>{dateText(quote.date, language)}</strong>
        : <strong>{place ? <Link to={pepperTownPath(place.slug)}>{name}</Link> : name}{quote.market === mine && <em>{copy.mine}</em>}</strong>}
        <span className={age > 7 ? "rate-date-old" : undefined}>{!single && <time dateTime={quote.date}>{shortDate(quote.date, language)}</time>}<span className="pepper-age">{ageText(age, language)}</span>
          {repeated.has(quote.market) && <span lang="en">{quote.variety}</span>}</span></div>
      <div className="pepper-quote-price"><strong>{money(quote.modal, unit)}</strong>
        {quote.maximum > quote.minimum && <span title={copy.minMax}>{money(quote.minimum, unit)} – {money(quote.maximum, unit)}</span>}</div>
      {gap && <span className={`pepper-gap${quote.standing === "in_line" ? "" : " is-apart"}`} aria-label={copy.gapAria(gap)}>{copy.gap(gap)}</span>}
    </li>;
  })}</ul>{folds && <FoldToggle open={open} count={quotes.length} onToggle={() => setOpen(!open)} language={language} />}</>;
}

/** Where the price sits between the lowest and highest month of the last twelve. */
function YearRange({ hub, price, unit, language }: { hub: PepperHub; price: number; unit: Unit; language: Language }) {
  const copy = COPY[language];
  const year = hub.months.slice(-12).map(([, value]) => value);
  const low = Math.min(...year, price), high = Math.max(...year, price);
  if (year.length < 6 || high === low) return null;
  return <div className="pepper-range"><span>{copy.yearRange}</span>
    <div className="pepper-range-bar" aria-hidden="true"><i style={{ left: `${((price - low) / (high - low)) * 100}%` }} /></div>
    <div className="pepper-range-ends"><span>{copy.low} <strong>{money(low, unit)}</strong></span><span>{copy.high} <strong>{money(high, unit)}</strong></span></div></div>;
}

const RANGES = [2, 5, 10, 0] as const;

function PriceHistory({ hub, unit, language, today }: { hub: PepperHub; unit: Unit; language: Language; today: string }) {
  const copy = COPY[language];
  const phone = usePhone();
  const [years, setYears] = useState<(typeof RANGES)[number]>(10);
  const pill = useSlidingPill<HTMLDivElement>(`${years}|${language}`);
  const prices = new Map(hub.months), last = hub.months.at(-1)![0];
  const from = years ? `${Number(last.slice(0, 4)) - years}${last.slice(4)}` : hub.months[0][0];
  // Every month in the span, so a month without enough reports is a gap in the line, not skipped over.
  const months = monthRange(from < hub.months[0][0] ? hub.months[0][0] : from, last);
  const byYear = new Map<string, number[]>();
  for (const [month, price] of hub.months) byYear.set(month.slice(0, 4), [...(byYear.get(month.slice(0, 4)) ?? []), price]);
  return <section className="rate-card otd town-history pepper-history" aria-labelledby="pepper-history">
    <header className="otd-head"><div><h2 id="pepper-history">{copy.history}</h2><span className="otd-basis">{copy.historyHint} {copy[unit]}</span></div>
      <div ref={pill} className="fx-segmented" role="group" aria-label={copy.range}>{RANGES.map((value) => <button key={value} type="button" aria-pressed={years === value} onClick={() => setYears(value)}>{value ? copy.years(value) : copy.all}</button>)}</div></header>
    <div className="town-history-chart"><LazyLineChart categories={months.map((month) => monthText(month, language))} height={phone ? 230 : 300} endLabel description={copy.chart}
      series={[{ name: copy.reference, values: months.map((month) => { const price = prices.get(month); return price === undefined ? null : Math.round(unit === "kg" ? price / 100 : price); }) }]} /></div>
    <h3 className="town-history-years-title">{copy.yearAverage}</h3>
    <ol className="town-history-years">{[...byYear].reverse().map(([year, values]) => <li key={year}><span>{year}{year === today.slice(0, 4) ? ` · ${copy.soFar}` : ""}</span>
      <strong>{money(values.reduce((sum, value) => sum + value, 0) / values.length, unit)}</strong></li>)}</ol>
  </section>;
}

const WAITS = [1, 3, 6, 9] as const;
const DEFAULT_INTEREST = "10";

/** What the reference price did after a chosen month in every past year since 2002, against the reader's interest cost. */
function WaitRecord({ hub, language, today }: { hub: PepperHub; language: Language; today: string }) {
  const copy = COPY[language];
  const names = language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN;
  const [month, setMonth] = useState(Number(today.slice(5, 7)));
  const [interest, setInterest] = useState(DEFAULT_INTEREST);
  const points = useMemo(() => hub.months.map(([reporting_month, weighted_price]) => ({ reporting_month, weighted_price })), [hub]);
  const history = useMemo(() => holdHistory(points, month, WAITS), [points, month]);
  const season = useMemo(() => seasonSentence(hub.months), [hub]);
  return <section className="rate-card pepper-wait" aria-labelledby="pepper-wait">
    <header><div><h2 id="pepper-wait">{copy.wait}</h2><p className="rate-caption">{copy.waitHint}</p></div></header>
    <div className="pepper-fields pepper-wait-fields">
      <SelectField label={copy.from} value={String(month)} onChange={(value) => setMonth(Number(value))} searchable={false} options={names.map((name, index) => ({ value: String(index + 1), label: name }))} />
      <label className="filter-control"><span>{copy.interest}</span><input type="number" inputMode="decimal" min={0} max={100} step="0.5" value={interest} onChange={(event) => setInterest(event.target.value)} /></label>
    </div>
    <HoldOutcomeChart years={history.years} monthLabel={(value) => monthText(value, language)} description={copy.waitAria(names[month - 1])} neededLabel={copy.needs} neededShort={copy.needsShort}
      paidLabel={copy.paid} notPaidLabel={copy.notPaid} legend={copy.legend} legendShort={copy.legendShort}
      columns={WAITS.map((months) => {
        const needed = holdBreakEvenPercent(months, 1, { annualInterestPercent: Number(interest || 0), weightLossPercent: 0, storagePerQuintalPerMonth: 0 });
        const values = history.years.flatMap((year) => year.changes.filter((change) => change.months === months && change.percent !== null).map((change) => change.percent!));
        const paid = needed === null ? 0 : values.filter((value) => value >= needed).length;
        return { months, label: copy.months(months), shortLabel: copy.monthsShort(months), needed, covered: needed === null ? null : copy.paidOf(paid, values.length), coveredShort: needed === null ? null : copy.paidShort(paid, values.length) };
      })} />
    {season && <p className="pepper-season">{season[language]}</p>}
  </section>;
}

function Sources({ items, label }: { items: readonly { label: string; url: string }[]; label: string }) {
  return <p className="panel-note">{label}: {items.map((source, index) => <span key={source.url}>{index ? ", " : ""}
    {linkableUrl(source.url) ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a> : source.label}</span>)}</p>;
}

function AboutPrices({ language }: { language: Language }) {
  const copy = COPY[language];
  return <AboutData title={copy.about}>{copy.aboutText.map((text) => <p key={text}>{text}</p>)}<Sources items={[PEPPER_SOURCES.agmarknet]} label={copy.source} /></AboutData>;
}

/** Black pepper: the reference price, every APMC against it, an offer check, history and what waiting did. */
export function PepperPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const today = calendarTodayIST();
  const { hub, rows, reference, pending, failed, retry } = usePepper(today);
  const [unit, setUnit] = useUnit();
  const quotes = useMemo(() => latestQuotes(rows, today), [rows, today]);
  const inLine = quotes.filter((quote) => quote.standing === "in_line"), apart = quotes.filter((quote) => quote.standing !== "in_line");
  const highest = hub?.months.reduce((best, item) => item[1] > best[1] ? item : best, hub.months[0]);
  const age = reference ? ageDays(reference.newest, today) : 0;
  return <div className="page-stack home pepper" lang={language}>
    <CropSwitch current="pepper" />
    <section className="home-heading"><h1>{copy.title}</h1><p>{copy.intro}</p></section>
    {pending ? <section className="rate-card"><SkeletonRows label={copy.loading} rows={4} /></section>
      : failed ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={retry} /> : <>
      <section className="fx-hero pepper-hero" aria-labelledby="pepper-reference">
        <div className="pepper-hero-main">
          <h2 id="pepper-reference">{copy.reference}</h2>
          {reference ? <>
            <p className="pepper-hero-price"><strong>{money(reference.price, unit)}</strong><span>{unit === "kg" ? copy.perKg : copy.perQuintal}</span></p>
            <p className="pepper-hero-sub">{language === "kn" ? `${unit === "kg" ? copy.quintalWord : copy.kgWord} ${money(reference.price, unit === "kg" ? "quintal" : "kg")}` : `${money(reference.price, unit === "kg" ? "quintal" : "kg")} ${unit === "kg" ? copy.quintalWord : copy.kgWord}`}</p>
            <p className={`home-date-pill${age > 4 ? " home-date-pill-old" : ""}`}><span className="home-date-dot" aria-hidden="true" /><span>{copy.latest}: <time dateTime={reference.newest}><strong>{shortDate(reference.newest, language)}</strong></time> · {ageText(age, language)}</span></p>
            {hub && <YearRange hub={hub} price={reference.price} unit={unit} language={language} />}
          </> : <p>{copy.noReference}</p>}
        </div>
        <div className="pepper-hero-side">
          <div className="pepper-hero-tools" data-nosnippet=""><UnitSwitch unit={unit} onChange={setUnit} language={language} />
            {reference && <ShareButton labels={{ share: copy.share, opening: copy.shareOpening, shared: copy.shareDone, whatsapp: copy.shareWhatsapp }} ariaLabel={copy.shareAria} title={copy.title} message={() => shareMessage({
              title: `${copy.title}: ${money(reference.price, "kg")}${copy.perKg}`, date: dateText(reference.newest, language),
              lines: inLine.map((quote) => ({ place: pepperMarketName(quote.market)[language], price: money(quote.modal, "kg"), date: quote.date === reference.newest ? undefined : dateText(quote.date, language) })),
              more: copy.shareMore, note: copy.shareNote, invite: copy.shareInvite, url: `${window.location.origin}${PEPPER_PATH}` })} />}</div>
          {reference && <><div className="pepper-changes"><ChangeChip label={copy.month} change={referenceChange(rows, today, 30)} same={copy.same} /><ChangeChip label={copy.year} change={referenceChange(rows, today, 365)} same={copy.same} /></div>
            <ul className="pepper-yards">{reference.quotes.map((quote) => <li key={quote.market}><Link to={pepperTownPath(pepperPlaceOf(quote.market)!.slug)}><span>{pepperMarketName(quote.market)[language]}</span><strong>{money(quote.modal, unit)}</strong></Link></li>)}</ul></>}
        </div>
        <p className="pepper-hero-note">{copy.referenceNote}{highest && hub && ` ${copy.record(`${monthText(highest[0], language)}, ${money(highest[1], unit)}`, hub.months[0][0].slice(0, 4))}.`}</p>
      </section>

      {reference && <PepperTools reference={reference.price} />}

      <section className="rate-card pepper-towns" aria-labelledby="pepper-towns">
        <header><div><h2 id="pepper-towns">{copy.towns}</h2><p className="rate-caption">{copy.townsHint(PEPPER_RECENT_DAYS)}</p></div></header>
        <div className="pepper-groups">
          <div><h3>{copy.inLine}<span className="market-district-count">{inLine.length}</span></h3><QuoteList quotes={inLine} unit={unit} today={today} language={language} /></div>
          {apart.length > 0 && <div className="pepper-apart"><h3><TriangleAlert size={16} aria-hidden="true" />{copy.apart}<span className="market-district-count">{apart.length}</span></h3>
            <p>{copy.apartNote(Math.round((1 - IN_LINE.low) * 100))}</p><QuoteList quotes={apart} unit={unit} today={today} language={language} /></div>}
        </div>
      </section>

      {hub && hub.months.length > 12 && <div className="pepper-pair"><PriceHistory hub={hub} unit={unit} language={language} today={today} /><WaitRecord hub={hub} language={language} today={today} /></div>}
    </>}
    <nav className="home-actions" aria-label={copy.guide}>
      <Link to={PEPPER_GUIDE_PATH}><strong>{copy.guide}</strong><span>{copy.guideHint}</span><ArrowRight size={18} aria-hidden="true" /></Link>
      <Link to="/"><strong>{copy.arecanut}</strong><span>{copy.arecanutHint}</span><ArrowRight size={18} aria-hidden="true" /></Link>
    </nav>
    {/* Every town page, including an APMC with no report this month, which the list above leaves out. */}
    <nav className="market-nearby" aria-labelledby="pepper-places"><div className="market-nearby-head"><h2 id="pepper-places">{copy.allPlaces}</h2></div>
      <ul className="market-chips">{PEPPER_PLACES.map((place) => <li key={place.slug}><Link to={pepperTownPath(place.slug)}>{place[language]}</Link></li>)}</ul></nav>
    <AboutPrices language={language} />
    <PageFaq path={PEPPER_PATH} />
  </div>;
}

/** One APMC's pepper: its latest report beside the reference price, how reliable its reports have been, and its history. */
export function PepperTownPage() {
  const { slug } = useParams();
  const place = pepperPlaceBySlug(slug);
  const { language } = useLanguage();
  const copy = COPY[language];
  const today = calendarTodayIST();
  const phone = usePhone();
  const { hub, rows, reference, pending, failed, retry } = usePepper(today);
  const [unit, setUnit] = useUnit();
  const [allYears, setAllYears] = useState(false);
  const town = useQuery({ queryKey: ["pepper-town", place?.slug], enabled: Boolean(place), staleTime: Infinity, retry: 1, queryFn: () => readJson<PepperTownData>(pepperTownFile(place!.slug)) });
  if (!place) return <NotFoundPage />;
  if (place.slug !== slug) return <Navigate replace to={pepperTownPath(place.slug)} />;
  const name = place[language], district = place.district[language];
  const quotes = latestQuotes(rows, today).filter((quote) => quote.market === place.market);
  const record = recordSentence(place, town.data?.record ?? null);
  const nearby = PEPPER_PLACES.filter((other) => other.district.en === place.district.en && other.slug !== place.slug);
  const others = nearby.length ? nearby : PEPPER_PLACES.filter((other) => ["sirsi", "sagara", "madikeri", "mudigere"].includes(other.slug) && other.slug !== place.slug);
  const own = new Map(town.data?.months), shared = new Map(hub?.months);
  const months = town.data?.months.length ? monthRange(town.data.months[0][0], town.data.months.at(-1)![0]) : [];
  const value = (price: number | undefined) => price === undefined ? null : Math.round(unit === "kg" ? price / 100 : price);
  return <div className="page-stack home market-page pepper" lang={language}>
    <section className="home-heading">
      <Link className="market-back" to={PEPPER_PATH}><ArrowLeft size={16} aria-hidden="true" />{copy.allTowns}</Link>
      <h1>{copy.townTitle(name)}</h1><p>{copy.townIntro(district)}</p>
    </section>
    {pending ? <section className="rate-card"><SkeletonRows label={copy.loading} rows={3} /></section>
      : failed ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={retry} /> : <>
      <section className="fx-hero pepper-hero" aria-label={copy.townTitle(name)}>
        <div className="pepper-hero-main"><h2>{copy.apmcReport(name)}</h2>
          {quotes.length ? <QuoteList quotes={quotes} unit={unit} today={today} language={language} single /> : <p>{copy.noReport(PEPPER_RECENT_DAYS)}</p>}</div>
        <div className="pepper-hero-side"><div className="pepper-hero-tools" data-nosnippet=""><UnitSwitch unit={unit} onChange={setUnit} language={language} /></div>
          {reference && <Link className="pepper-reference-link" to={PEPPER_PATH}><span>{copy.reference}</span><strong>{money(reference.price, unit)}<small>{unit === "kg" ? copy.perKg : copy.perQuintal}</small></strong><span>{dateText(reference.newest, language)}</span></Link>}</div>
        {quotes.length > 0 && quotes.every((quote) => quote.standing !== null && quote.standing !== "in_line") && <p className="pepper-warning"><TriangleAlert size={16} aria-hidden="true" />{copy.warnBelow(name)}</p>}
        {record && <p className="pepper-hero-note"><strong>{copy.recordTitle}</strong> {record[language]}</p>}
      </section>
      {reference && <PepperTools reference={reference.price} />}
      {town.data && months.length > 6 && <section className="rate-card otd town-history" aria-labelledby="pepper-town-history">
        <header className="otd-head"><div><h2 id="pepper-town-history">{copy.townHistory(name)}</h2><span className="otd-basis">{copy.townChart(name)}, {copy[unit]}</span></div></header>
        <div className="pepper-town-history"><div className="town-history-chart"><LazyLineChart categories={months.map((month) => monthText(month, language))} height={phone ? 260 : 360} description={copy.townChart(name)}
          series={[{ name: copy.apmcReport(name), values: months.map((month) => value(own.get(month))) }, { name: copy.reference, values: months.map((month) => value(shared.get(month))), dashed: true }]} /></div>
        <div><div className={`table-scroll pepper-years-scroll${allYears ? "" : " is-folded"}`} tabIndex={0} role="region" aria-label={copy.townHistory(name)}><table className="pepper-years"><thead><tr><th scope="col">{copy.yearCol}</th><th scope="col">{name}</th><th scope="col">{copy.reference}</th></tr></thead>
          <tbody>{[...town.data.years].reverse().map(([year, price, ref]) => <tr key={year}><th scope="row">{year}{String(year) === today.slice(0, 4) ? ` · ${copy.soFar}` : ""}</th><td>{money(price, unit)}</td><td>{ref === null ? "—" : money(ref, unit)}</td></tr>)}</tbody></table></div>
          {town.data.years.length > FOLDED_ROWS && <FoldToggle open={allYears} count={town.data.years.length} onToggle={() => setAllYears(!allYears)} language={language} />}</div></div>
      </section>}
    </>}
    <nav className="home-price-section market-nearby" aria-labelledby="pepper-nearby">
      <div className="market-nearby-head"><h2 id="pepper-nearby">{nearby.length ? copy.nearby(district) : copy.otherTowns}</h2><Link to={PEPPER_PATH} className="market-nearby-all">{copy.allTowns} <ArrowRight size={14} aria-hidden="true" /></Link></div>
      <ul className="market-chips">{others.map((other) => <li key={other.slug}><Link to={pepperTownPath(other.slug)}>{other[language]}</Link></li>)}</ul>
    </nav>
    <AboutPrices language={language} />
    <PageFaq path={pepperTownPath(place.slug)} />
  </div>;
}

/** Harvest, drying, cleaning, grades and rules, each fact with its source. */
export function PepperGuidePage() {
  const { language } = useLanguage();
  const copy = COPY[language], guide = PEPPER_GUIDE, { grades, production } = guide;
  return <div className="page-stack home pepper" lang={language}>
    <section className="home-heading"><Link className="market-back" to={PEPPER_PATH}><ArrowLeft size={16} aria-hidden="true" />{copy.allTowns}</Link><h1>{guide.title[language]}</h1><p>{guide.intro[language]}</p></section>
    <div className="pepper-guide">{guide.sections.map((section) => <article className="panel" key={section.heading.en}>
      <div className="panel-heading"><div><h2>{section.heading[language]}</h2></div></div>
      <ul className="pepper-points">{section.points.map((point) => <li key={point.en}>{point[language]}</li>)}</ul>
      <Sources items={section.sources} label={copy.source} />
    </article>)}
    <article className="panel"><div className="panel-heading"><div><h2>{grades.heading[language]}</h2><p>{grades.intro[language]}</p></div></div>
      <div className="table-scroll" tabIndex={0} role="region" aria-label={grades.heading[language]}><table className="pepper-years"><thead><tr><th scope="col">{grades.tiers[language]}</th><th scope="col">{grades.columns.cleaned[language]}</th><th scope="col">{grades.columns.uncleaned[language]}</th></tr></thead>
        <tbody>{PEPPER_GRADES.map((row) => <tr key={row.label.en}><th scope="row">{row.label[language]}</th><td>{row.cleaned.join(" / ")}</td><td>{row.uncleaned.join(" / ")}</td></tr>)}</tbody></table></div>
      <p className="panel-note">{grades.note[language]}</p><Sources items={[PEPPER_SOURCES.agmark]} label={copy.source} />
    </article>
    <article className="panel"><div className="panel-heading"><div><h2>{production.heading[language]}</h2><p>{production.text[language]}</p></div></div>
      <div className="table-scroll" tabIndex={0} role="region" aria-label={production.heading[language]}><table className="pepper-years"><thead><tr><th scope="col">{production.columns.state[language]}</th><th scope="col">{production.columns.area[language]}</th><th scope="col">{production.columns.tonnes[language]}</th></tr></thead>
        <tbody>{PEPPER_PRODUCTION.rows.map((row) => <tr key={row.state.en}><th scope="row">{row.state[language]}</th><td>{row.hectares.toLocaleString("en-IN")}</td><td>{row.tonnes.toLocaleString("en-IN")}</td></tr>)}</tbody></table></div>
      <Sources items={[PEPPER_SOURCES.dasd]} label={copy.source} />
    </article></div>
    <nav className="home-actions" aria-label={copy.title}><Link to={PEPPER_PATH}><strong>{copy.title}</strong><span>{copy.intro}</span><ArrowRight size={18} aria-hidden="true" /></Link></nav>
  </div>;
}
