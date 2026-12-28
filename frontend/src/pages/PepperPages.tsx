import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Minus, Search, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { calendarDateToTime, calendarTodayIST, DAY_MS, formatCalendarDate, formatPeriodKannada, MONTH_NAMES_EN, MONTH_NAMES_EN_SHORT, MONTH_NAMES_KN } from "../../../shared/dates";
import { holdBreakEvenPercent, holdHistory } from "../../../shared/hold-history";
import { AboutData } from "../components/AboutData";
import { HoldOutcomeChart } from "../components/HoldOutcomeChart";
import { LazyLineChart } from "../components/LazyCharts";
import { PageFaq } from "../components/PageFaq";
import { PepperYears } from "../components/PepperYears";
import { PepperTools, UnitField } from "../components/PepperTools";
import { RateInsight } from "../components/RateInsight";
import { RollingNumber } from "../components/RollingNumber";
import { ThenNow } from "../components/ThenNow";
import { SelectField } from "../components/SelectPopover";
import { ShareButton } from "../components/ShareButton";
import { ErrorState, SkeletonRows } from "../components/State";
import { usePhone } from "../components/usePhone";
import { useSlidingPill } from "../components/useSlidingPill";
import { api } from "../services/api";
import { ageText, defineCopy, type Language, useLanguage } from "../services/language";
import { searchPlaces } from "../services/markets";
import { useMyTown } from "../services/myTown";
import { monthRange } from "../services/townHistory";
import {
  coopPepperFrom, coopPepperOn, coopPepperRates, coopPepperTown, fromTuple, IN_LINE, latestQuotes, mergeRows, PEPPER_COMMODITY_CODE, PEPPER_COOPERATIVES, PEPPER_FILE, PEPPER_LISTED, PEPPER_PATH, PEPPER_PLACES, PEPPER_RECENT_DAYS, pepperMarketName, pepperSources,
  pepperPlaceBySlug, pepperPlaceOf, pepperTownFile, pepperTownPath, REFERENCE_WINDOW_DAYS, referenceChange, referenceOn,
  type CoopPepperRate, type LatestQuote, type PepperHub, type PepperPlace, type PepperRow, type PepperTownData, type Reference,
} from "../services/pepper";
import { PEPPER_GRADES, PEPPER_GUIDE, PEPPER_PRODUCTION, PEPPER_SOURCES, recordSentence, seasonSentence, COOP_PEPPER_NOTES } from "../services/pepperContent";
import { trendOf } from "../services/rateTrend";
import { shareMessage } from "../services/share";
import { linkableUrl } from "../services/sourceLinks";
import { NotFoundPage } from "./NotFoundPage";
import "../pepper.css";

const COPY = defineCopy({
  kn: {
    title: "ಇಂದಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ",
    intro: "ನಂಬಬಹುದಾದ ಒಂದು ಉಲ್ಲೇಖ ದರ, ಪ್ರತಿ ಎಪಿಎಂಸಿಯ ವರದಿ, ಮತ್ತು ವ್ಯಾಪಾರಿ ಹೇಳಿದ ಬೆಲೆ ಸರಿಯೇ ಎಂದು ನೋಡುವ ಸಾಧನ.",
    reference: "ಉಲ್ಲೇಖ ದರ", perKg: "/ಕೆ.ಜಿ.", perQuintal: "/ಕ್ವಿಂಟಾಲ್", otherUnit: (price: string, unit: "kg" | "quintal") => `${unit === "kg" ? "ಕೆ.ಜಿ.ಗೆ" : "ಕ್ವಿಂಟಾಲ್‌ಗೆ"} ${price}`,
    basis: "ಈ ನಾಲ್ಕು ಎಪಿಎಂಸಿಗಳ ಮಧ್ಯಮ ಮೌಲ್ಯ",
    jump: "ಈ ಪುಟದಲ್ಲಿ", jumpCheck: "ಬೆಲೆ ಸರಿಯೇ?", jumpTowns: "ಊರುಗಳು", jumpWait: "ಕಾದರೆ?",
    showList: "ಯಾವ ವರದಿಗಳು", inLineShort: "ಹೊಂದುವ ದರ", apartShort: "ತುಂಬಾ ಬೇರೆ", silent: (days: number) => `ಕಳೆದ ${days} ದಿನಗಳಲ್ಲಿ ವರದಿ ಇಲ್ಲ`,
    latest: "ಇತ್ತೀಚಿನ ವರದಿ", month: "30 ದಿನಗಳಲ್ಲಿ", year: "ಒಂದು ವರ್ಷದಲ್ಲಿ", same: "ಬದಲಾವಣೆ ಇಲ್ಲ", noReference: "ಕಳೆದ ಎರಡು ವಾರಗಳಲ್ಲಿ ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಸಾಕಷ್ಟು ವರದಿಗಳಿಲ್ಲ.",
    record: (month: string, since: string) => `${since} ರಿಂದ ಅತಿ ಹೆಚ್ಚು ತಿಂಗಳ ದರ: ${month}`,
    unit: "ದರದ ಅಳತೆ", kg: "₹/ಕೆ.ಜಿ.", quintal: "₹/ಕ್ವಿಂಟಾಲ್",
    yearRange: "ಕಳೆದ 12 ತಿಂಗಳು", low: "ಕಡಿಮೆ", high: "ಹೆಚ್ಚು", mine: "ನಿಮ್ಮ ಊರು",
    showAll: (count: number) => `ಎಲ್ಲ ${count} ತೋರಿಸಿ`, showFewer: "ಕಡಿಮೆ ತೋರಿಸಿ",
    towns: "ಊರಿನ ಧಾರಣೆ", townsHint: (days: number) => `ಕಳೆದ ${days} ದಿನಗಳಲ್ಲಿ ಪ್ರತಿ ಎಪಿಎಂಸಿಯ ಇತ್ತೀಚಿನ ಮಾದರಿ ದರ. ಶೇಕಡಾವಾರು: ಅದೇ ದಿನದ ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೋಲಿಸಿದರೆ.`,
    inLine: "ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೊಂದುವ ವರದಿಗಳು", apart: "ಇವನ್ನು ನಿಮ್ಮ ಬೆಲೆ ಎಂದು ಭಾವಿಸಬೇಡಿ",
    apartNote: (percent: number) => `ಈ ವರದಿಗಳು ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ${percent}% ಕ್ಕೂ ಹೆಚ್ಚು ಬೇರೆಯಾಗಿವೆ. ಹಲವು ಎಪಿಎಂಸಿಗಳು ₹350/ಕೆ.ಜಿ. ಆಸುಪಾಸಿನ ದರವನ್ನು ಪದೇ ಪದೇ ವರದಿ ಮಾಡುತ್ತವೆ; ಕಾರಣವನ್ನು AGMARKNET ತಿಳಿಸುವುದಿಲ್ಲ.`,
    readRates: "ದೊಡ್ಡ ಅಂಕಿ: ಅತಿ ಹೆಚ್ಚು ಮಾಲು ಮಾರಾಟವಾದ ದರ. ಅಡ್ಡ ಪಟ್ಟಿ: ಆ ದಿನದ ಕನಿಷ್ಠ ದರದಿಂದ ಗರಿಷ್ಠ ದರದವರೆಗೆ. ವ್ಯತ್ಯಾಸ ದೊಡ್ಡದಿದ್ದರೆ ಕಾರಣವನ್ನು AGMARKNET ತಿಳಿಸುವುದಿಲ್ಲ; ದೊಡ್ಡ ಅಂಕಿಯನ್ನೇ ಹೋಲಿಸಿ.", loading: "ದರಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ", failed: "ದರಗಳು ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ",
    gap: (percent: string) => `${percent}`, gapAria: (percent: string) => `ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೋಲಿಸಿದರೆ ${percent}`,
    history: "ದರದ ಇತಿಹಾಸ", historyHint: "ಉಲ್ಲೇಖ ದರ, ತಿಂಗಳುವಾರು.", chart: "ಕಾಳುಮೆಣಸಿನ ತಿಂಗಳುವಾರು ಉಲ್ಲೇಖ ದರ", range: "ಅವಧಿ", years: (n: number) => `${n} ವರ್ಷ`, sinceYear: (year: string) => `${year} ರಿಂದ`,
    yearAverage: "ವರ್ಷದ ಸರಾಸರಿ", soFar: "ಈವರೆಗೆ",
    wait: "ಕಾದರೆ ಏನಾಗಿತ್ತು?", waitHint: "ಈ ತಿಂಗಳಲ್ಲಿ ಮಾರದೆ ಕಾದಿದ್ದರೆ, ಹಿಂದಿನ ಪ್ರತಿ ವರ್ಷ ದರ ಎಷ್ಟು ಬದಲಾಯಿತು. ಇದು ಹಿಂದಿನ ದಾಖಲೆ, ಮುನ್ಸೂಚನೆಯಲ್ಲ.",
    from: "ಕೊಯ್ಲಿನ ತಿಂಗಳು", interest: "ವಾರ್ಷಿಕ ಬಡ್ಡಿ", months: (n: number) => `${n} ತಿಂಗಳ ನಂತರ`, monthsShort: (n: number) => `${n} ತಿಂ.`,
    needs: (p: number) => `ಬೇಕು +${p}%`, needsShort: (p: number) => `+${p}%`, paid: "ಲಾಭವಾಯಿತು", notPaid: "ಲಾಭವಾಗಲಿಲ್ಲ", paidOf: (n: number, of: number) => `${of} ರಲ್ಲಿ ${n} ವರ್ಷ ಲಾಭ`, paidShort: (n: number, of: number) => `${n}/${of}`,
    legend: { paid: "ಕಾದದ್ದು ಲಾಭವಾದ ವರ್ಷ", notPaid: "ಲಾಭವಾಗದ ವರ್ಷ", needed: "ಬಡ್ಡಿ ಸರಿದೂಗಲು ಬೇಕಾದ ಏರಿಕೆ", zone: "ಲಾಭದ ವಲಯ" },
    legendShort: { paid: "ಲಾಭ", notPaid: "ಲಾಭವಿಲ್ಲ", needed: "ಬಡ್ಡಿ" },
    waitAria: (month: string) => `${month} ನಂತರ ಕಾದ ಪ್ರತಿ ವರ್ಷದ ದರ ಬದಲಾವಣೆ`,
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
    coop: "ಸಹಕಾರಿ ಸಂಘಗಳ ದರ", coopHint: "ಪ್ರತಿ ಶಾಖೆಯ ಇತ್ತೀಚಿನ ಸರಾಸರಿ ದರ · ದಿನಾಂಕ ನೋಡಿ", rawPepper: "ಹಸಿ ಕಾಳುಮೆಣಸು", noPrior: "ಹಿಂದಿನ ವರದಿ ಇಲ್ಲ", coopStale: (days: number) => `${days} ದಿನಗಳಿಂದ ಹೊಸ ದರ ಇಲ್ಲ`, since: (date: string) => `${date} ರ ವರದಿಗೆ ಹೋಲಿಸಿದರೆ`,
    cropName: "ಕಾಳುಮೆಣಸು", yearNote: "AGMARKNET ವರದಿಗಳಿಂದ. ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಸಾಮಾನ್ಯವಾಗಿ ಹೊಂದುವ ಎಪಿಎಂಸಿಗಳು ಮಾತ್ರ.",
    versus: "ಉಲ್ಲೇಖ ದರದ ಪಕ್ಕದಲ್ಲಿ", versusGap: (date: string, amount: string, percent: number, less: boolean) => `${date} ರಂದು ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ ${amount} (${percent}%) ${less ? "ಕಡಿಮೆ" : "ಹೆಚ್ಚು"}.`, versusSame: (date: string) => `${date} ರಂದು ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಸಮ.`,
    trustShare: (reports: number) => `12 ತಿಂಗಳ ${reports} ವರದಿಗಳಲ್ಲಿ ಉಲ್ಲೇಖ ದರದ 20% ಒಳಗಿದ್ದವು`,
    trust: { good: () => "ಇಲ್ಲಿನ ವರದಿಗಳು ಸಾಮಾನ್ಯವಾಗಿ ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೊಂದುತ್ತವೆ.", mixed: () => "ಇಲ್ಲಿನ ವರದಿಗಳು ಎಲ್ಲ ಸಲ ಹೊಂದುವುದಿಲ್ಲ; ಪ್ರತಿ ಬಾರಿ ಉಲ್ಲೇಖ ದರದೊಂದಿಗೆ ಹೋಲಿಸಿ.", poor: (place: string) => `${place} ಎಪಿಎಂಸಿಯ ವರದಿಯನ್ನು ನಿಮ್ಮ ಮಾಲಿನ ಬೆಲೆ ಎಂದು ಭಾವಿಸಬೇಡಿ.` }, townHistoryHint: "ತಿಂಗಳುವಾರು ದರ.",
    townsTitle: "ಊರಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ", townsIntro: "ನಿಮ್ಮ ಊರನ್ನು ಆರಿಸಿ. ಎಪಿಎಂಸಿಯ ಇತ್ತೀಚಿನ ದರ ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ.", townsFar: (price: string) => `ಕಿತ್ತಳೆ ಬಣ್ಣದ ದರ ಉಲ್ಲೇಖ ದರಕ್ಕಿಂತ (${price}/ಕೆ.ಜಿ.) ತುಂಬಾ ಬೇರೆ.`,
    find: "ಊರು ಹುಡುಕಿ", findHint: "ಊರು ಅಥವಾ ಜಿಲ್ಲೆ, ಉದಾ: ಕೊಡಗು", district: (name: string) => `${name} ಜಿಲ್ಲೆ`, townCount: (count: number) => `${count} ಊರು${count === 1 ? "" : "ಗಳು"}`, noTown: (text: string) => `“${text}” ಹೆಸರಿನ ಊರು ಇಲ್ಲ.`, noRecent: "ಇತ್ತೀಚಿನ ವರದಿ ಇಲ್ಲ",
    recordTitle: "ಈ ವರದಿಗಳನ್ನು ಎಷ್ಟು ನಂಬಬಹುದು?", townChart: (place: string) => `${place} ಎಪಿಎಂಸಿ ಮತ್ತು ಉಲ್ಲೇಖ ದರ, ತಿಂಗಳುವಾರು`,
    nearby: (district: string) => `${district} ಜಿಲ್ಲೆಯ ಇತರ ಎಪಿಎಂಸಿಗಳು`, otherTowns: "ಇತರ ಊರುಗಳು", yearCol: "ವರ್ಷ", adike: (place: string) => `${place} ಅಡಿಕೆ ಧಾರಣೆ`,
  },
  en: {
    title: "Black pepper price today",
    intro: "One price you can rely on, what every APMC reports, and a check on the price a trader offers you.",
    reference: "Reference price", perKg: "/kg", perQuintal: "/quintal", otherUnit: (price: string, unit: "kg" | "quintal") => `${price} / ${unit}`,
    basis: "The median of these four APMCs",
    jump: "On this page", jumpCheck: "Check an offer", jumpTowns: "Towns", jumpWait: "If you wait",
    showList: "Which reports", inLineShort: "In line", apartShort: "Far off", silent: (days: number) => `No report in the last ${days} days`,
    latest: "Latest report", month: "Over 30 days", year: "Over a year", same: "No change", noReference: "Too few reports in the last two weeks for a reference price.",
    record: (month: string, since: string) => `Highest month since ${since}: ${month}`,
    unit: "Price unit", kg: "₹/kg", quintal: "₹/quintal",
    yearRange: "Last 12 months", low: "Low", high: "High", mine: "Your town",
    showAll: (count: number) => `Show all ${count}`, showFewer: "Show fewer",
    towns: "Rates by town", townsHint: (days: number) => `Each APMC's latest modal price in the last ${days} days. The percentage compares it with the reference price on the same day.`,
    inLine: "In line with the reference price", apart: "Do not take these as your price",
    apartNote: (percent: number) => `These reports are more than ${percent}% away from the reference price. Several APMCs report about ₹350 a kg again and again; AGMARKNET does not say why.`,
    readRates: "Large figure: the price most pepper sold at. The bar runs from that day's lowest price to its highest. Where they are far apart AGMARKNET does not say why, so compare with the large one.", loading: "Loading prices", failed: "Prices could not be loaded.", retry: "Try again",
    gap: (percent: string) => percent, gapAria: (percent: string) => `${percent} against the reference price`,
    history: "Price history", historyHint: "The reference price, month by month.", chart: "Black pepper reference price by month", range: "Period", years: (n: number) => `${n} years`, sinceYear: (year: string) => `Since ${year}`,
    yearAverage: "Average each year", soFar: "so far",
    wait: "What if you had waited?", waitHint: "How far the price moved in each past year for a grower who did not sell in this month. A record of the past, not a forecast.",
    from: "Harvest month", interest: "Annual interest", months: (n: number) => `${n} month${n === 1 ? "" : "s"} later`, monthsShort: (n: number) => `${n} mo`,
    needs: (p: number) => `Needs +${p}%`, needsShort: (p: number) => `+${p}%`, paid: "waiting paid", notPaid: "waiting did not pay", paidOf: (n: number, of: number) => `Paid in ${n} of ${of} years`, paidShort: (n: number, of: number) => `${n}/${of}`,
    legend: { paid: "Year waiting paid", notPaid: "Year it did not", needed: "Rise needed to cover interest", zone: "Waiting pays" },
    legendShort: { paid: "Paid", notPaid: "Did not", needed: "Interest" },
    waitAria: (month: string) => `Price change after ${month} in each past year`,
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
    coop: "Cooperative rates", coopHint: "Each branch's latest average · check its date", rawPepper: "Raw pepper", noPrior: "No earlier report", coopStale: (days: number) => `No new rate for ${days} days`, since: (date: string) => `compared with the ${date} report`,
    cropName: "Black pepper", yearNote: "From AGMARKNET reports. Only APMCs whose reports usually agree with the reference price.",
    versus: "Beside the reference price", versusGap: (date: string, amount: string, percent: number, less: boolean) => `On ${date} it was ${amount} (${percent}%) ${less ? "below" : "above"} the reference price.`, versusSame: (date: string) => `On ${date} it matched the reference price.`,
    trustShare: (reports: number) => `of ${reports} reports in 12 months were within 20% of the reference price`,
    trust: { good: () => "Reports here usually agree with the reference price.", mixed: () => "Reports here do not always agree, so check each one against the reference price.", poor: (place: string) => `Do not take ${place} APMC's report as the price of your pepper.` }, townHistoryHint: "Month by month.",
    townsTitle: "Black pepper rates by town", townsIntro: "Choose your town. Prices are its APMC's latest, per kg.", townsFar: (price: string) => `Prices in orange are far from the reference price (${price}/kg).`,
    find: "Find a town", findHint: "Town or district, e.g. Kodagu", district: (name: string) => `${name} district`, townCount: (count: number) => `${count} town${count === 1 ? "" : "s"}`, noTown: (text: string) => `No town matches “${text}”.`, noRecent: "No recent report",
    recordTitle: "How far can you rely on these reports?", townChart: (place: string) => `${place} APMC and the reference price by month`,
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

/** The cooperatives' latest pepper rates: the API's, with the build's for any cooperative that did not answer. */
function useCoopPepper(hub: PepperHub | null, today: string): CoopPepperRate[] {
  const from = coopPepperFrom(today);
  const live = useQuery({
    queryKey: ["pepper-coop", from], refetchInterval: LIVE_REFRESH_MS, staleTime: LIVE_REFRESH_MS, retry: 1,
    queryFn: () => Promise.all(PEPPER_COOPERATIVES.map((item) => api.cooperativePrices(item.source, item.variety, PEPPER_COMMODITY_CODE, { from })
      .then((body) => coopPepperRates(item, body.data), () => null))),
  });
  return PEPPER_COOPERATIVES.flatMap((item, index) => live.data?.[index] ?? (hub?.coop ?? []).filter((rate) => rate.source === item.source && rate.raw === item.raw));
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

/** One APMC's reports under one label and grade. */
const quoteKey = (row: Pick<PepperRow, "market" | "variety" | "grade">) => `${row.market}|${row.variety}|${row.grade}`;
const quoteTrend = (quote: LatestQuote, rows: PepperRow[]) => trendOf(rows.filter((row) => quoteKey(row) === quoteKey(quote)).map((row) => ({ date: row.date, price: row.modal })));

function QuoteList({ quotes, rows, unit, today, language }: { quotes: LatestQuote[]; rows: PepperRow[]; unit: Unit; today: string; language: Language }) {
  const copy = COPY[language];
  const [open, setOpen] = useState(false);
  const mine = useMyTown()?.apmc;
  const folds = quotes.length > FOLDED_ROWS;
  const trends = useMemo(() => new Map(quotes.map((quote) => [quoteKey(quote), quoteTrend(quote, rows)])), [quotes, rows]);
  const repeated = new Set(quotes.map((quote) => quote.market).filter((market, index, all) => all.indexOf(market) !== index));
  // The reader's saved town leads its list, so a folded phone list never hides it.
  const ordered = !mine ? quotes : [...quotes.filter((quote) => quote.market === mine), ...quotes.filter((quote) => quote.market !== mine)];
  return <><ul className={`pepper-quotes${folds && !open ? " is-folded" : ""}`}>{ordered.map((quote) => {
    const name = pepperMarketName(quote.market)[language], place = pepperPlaceOf(quote.market), age = ageDays(quote.date, today);
    const gap = quote.gap === null ? null : signed(quote.gap);
    return <li key={quoteKey(quote)}>
      <div className="pepper-quote-place"><strong>{place ? <Link to={pepperTownPath(place.slug)}>{name}</Link> : name}{quote.market === mine && <em>{copy.mine}</em>}</strong>
        <span className={age > 7 ? "rate-date-old" : undefined}><time dateTime={quote.date}>{shortDate(quote.date, language)}</time><span className="pepper-age">{ageText(age, language)}</span>
          {repeated.has(quote.market) && <span lang="en">{quote.variety}</span>}</span></div>
      <div className="pepper-quote-price"><strong><RollingNumber text={money(quote.modal, unit)} /></strong></div>
      <RateInsight trend={trends.get(quoteKey(quote)) ?? null} minimum={quote.minimum} price={quote.modal} maximum={quote.maximum} format={(value) => money(value, unit)} />
      {gap && <span className={`pepper-gap${quote.standing === "in_line" ? "" : " is-apart"}`} aria-label={copy.gapAria(gap)}>{copy.gap(gap)}</span>}
    </li>;
  })}</ul>{folds && <FoldToggle open={open} count={quotes.length} onToggle={() => setOpen(!open)} language={language} />}</>;
}

/** With no newer report than this, a rate is greyed, as on the home page's town tiles. */
const COOP_STALE_DAYS = 14;

/** Each cooperative branch's latest rate, in the home page's tiles: the cooperative's own colour, rolling figures, its change. */
function CoopRates({ rates, unit, today, language, town }: { rates: CoopPepperRate[]; unit: Unit; today: string; language: Language; town?: string }) {
  const copy = COPY[language];
  const shown = coopPepperOn(rates, today, town);
  if (!shown.length) return null;
  return <section className="glance pepper-coop" aria-labelledby="pepper-coop">
    <header className="glance-head"><h2 id="pepper-coop">{copy.coop}</h2><p>{copy.coopHint}</p></header>
    <ul className="glance-tiles">{shown.map((rate) => {
      const age = ageDays(rate.date, today), stale = age > COOP_STALE_DAYS, place = coopPepperTown(rate), { change } = rate;
      const linked = !town && PEPPER_PLACES.some((item) => item.slug === place.slug);
      return <li key={`${rate.source}|${rate.raw}|${rate.branch}`} data-source={rate.source} className={`glance-tile${stale ? " glance-tile-stale" : ""}`}>
        <div className="glance-tile-top">
          <span className="pepper-coop-place"><span className="glance-source" lang="en">{rate.source.toUpperCase()}</span>
            <strong>{linked ? <Link to={pepperTownPath(place.slug)}>{place[language]}</Link> : place[language]}</strong></span>
          <span className={`glance-date${age > 7 ? " glance-date-old" : ""}`}><time dateTime={rate.date}>{shortDate(rate.date, language)}</time> · {ageText(age, language)}</span>
        </div>
        <p className="glance-range"><span><RollingNumber text={money(rate.average, unit)} /></span><small>{unit === "kg" ? copy.perKg : copy.perQuintal}</small>{rate.raw && <em>{copy.rawPepper}</em>}</p>
        <div className="glance-tile-foot">
          {stale ? <span className="glance-trend glance-trend-stale">{copy.coopStale(age)}</span>
            : change ? <span className={`glance-trend${change.amount > 0 ? " hold-up" : change.amount < 0 ? " hold-down" : ""}`} title={copy.since(dateText(change.previous_date, language))}>
              {change.amount > 0 ? <ArrowUp size={14} aria-hidden="true" /> : change.amount < 0 ? <ArrowDown size={14} aria-hidden="true" /> : <Minus size={14} aria-hidden="true" />}
              {change.amount === 0 ? copy.same : `${money(Math.abs(change.amount), unit)} (${change.percent > 0 ? "+" : "−"}${Math.abs(change.percent)}%)`}<span className="sr-only"> {copy.since(dateText(change.previous_date, language))}</span></span>
            : <span className="glance-trend">{copy.noPrior}</span>}
        </div>
        <RateInsight trend={rate.trend ?? null} minimum={rate.minimum} price={rate.average} maximum={rate.maximum} format={(value) => money(value, unit)} />
      </li>;
    })}</ul>
    <div className="pepper-coop-note">{shown.some((rate) => rate.raw) && <p>{COOP_PEPPER_NOTES.raw[language]}</p>}<p>{COOP_PEPPER_NOTES.source[language]}</p></div>
  </section>;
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

/** The reference price beside a town's, in the amber of the yearly chart below it (PepperYears); clear on both themes. */
const REFERENCE_LINE = "#b98a3c";

/** A monthly price chart with its period switch: the reference price on the main page, a town beside it on the town's. */
function HistoryPanel({ id, hint, description, series, unit, language, note }: {
  id: string; hint: string; description: string; unit: Unit; language: Language;
  series: { name: string; months: [month: string, price: number][]; dashed?: boolean; color?: string }[]; note?: { month: string; text: string };
}) {
  const copy = COPY[language];
  const phone = usePhone();
  const [years, setYears] = useState<(typeof RANGES)[number]>(5);
  const pill = useSlidingPill<HTMLDivElement>(`${years}|${language}`);
  const first = series[0].months[0][0], last = series[0].months.at(-1)![0];
  // A period longer than the record would draw the same line again, so it is not offered.
  const span = monthRange(first, last).length, ranges = RANGES.filter((value) => !value || value * 12 < span);
  const from = years ? `${Number(last.slice(0, 4)) - years}${last.slice(4)}` : first;
  // Every month in the span, so a month without enough reports is a gap in the line, not skipped over.
  const months = monthRange(from < first ? first : from, last);
  const marked = note ? months.indexOf(note.month) : -1;
  return <div className="pepper-board-chart">
    <header><div><h2 id={id}>{copy.history}</h2><span>{hint} {copy[unit]}</span></div>
      {ranges.length > 1 && <div ref={pill} className="fx-segmented" role="group" aria-label={copy.range}>{ranges.map((value) => <button key={value} type="button" aria-pressed={(ranges.includes(years) ? years : 0) === value} onClick={() => setYears(value)}>{value ? copy.years(value) : copy.sinceYear(first.slice(0, 4))}</button>)}</div>}</header>
    <LazyLineChart categories={months.map((month) => monthText(month, language))} height={phone ? 190 : 290} description={description} mark={marked >= 0 ? marked : undefined}
      series={series.map((line) => { const prices = new Map(line.months); return { name: line.name, dashed: line.dashed, color: line.color, values: months.map((month) => { const price = prices.get(month); return price === undefined ? null : Math.round(unit === "kg" ? price / 100 : price); }) }; })} />
    {note && <p>{marked >= 0 && <i aria-hidden="true" />}{note.text}</p>}
  </div>;
}

function PriceHistory({ hub, unit, language }: { hub: PepperHub; unit: Unit; language: Language }) {
  const copy = COPY[language];
  const highest = hub.months.reduce((best, item) => item[1] > best[1] ? item : best);
  return <HistoryPanel id="pepper-history" hint={copy.historyHint} description={copy.chart} unit={unit} language={language} series={[{ name: copy.reference, months: hub.months }]}
    note={{ month: highest[0], text: copy.record(`${monthText(highest[0], language)}, ${money(highest[1], unit)}`, hub.months[0][0].slice(0, 4)) }} />;
}

/** A town's latest price (two when its APMC reported two labels that day), then both prices as bars on one scale. */
function TownPrice({ quotes, rows, reference, name, unit, language }: { quotes: LatestQuote[]; rows: PepperRow[]; reference: Reference | null; name: string; unit: Unit; language: Language }) {
  const copy = COPY[language];
  const other = unit === "kg" ? "quintal" : "kg", several = quotes.length > 1;
  const top = Math.max(reference?.price ?? 0, ...quotes.map((quote) => quote.modal));
  const bar = (price: number) => <span className="pepper-versus-bar" aria-hidden="true"><i style={{ width: `${(price / top) * 100}%` }} /></span>;
  const label = (quote: LatestQuote) => several ? <span lang="en">{quote.variety}</span> : <span>{copy.apmcReport(name)}</span>;
  return <>
    <div className={`pepper-town-figures${several ? " is-several" : ""}`}>{quotes.map((quote) => <div key={`${quote.variety}|${quote.grade}`}>
      {several && <span className="pepper-town-label" lang="en">{quote.variety}</span>}
      <p className="pepper-hero-price"><strong><RollingNumber text={money(quote.modal, unit)} /></strong><span>{unit === "kg" ? copy.perKg : copy.perQuintal}</span></p>
      <p className="pepper-hero-sub">{copy.otherUnit(money(quote.modal, other), other)}</p>
      <RateInsight trend={quoteTrend(quote, rows)} minimum={quote.minimum} price={quote.modal} maximum={quote.maximum} format={(price) => money(price, unit)} />
    </div>)}</div>
    {!quotes.length && reference && <div className="pepper-town-figures"><div><span className="pepper-town-label"><Link to={PEPPER_PATH}>{copy.reference}</Link></span>
      <p className="pepper-hero-price"><strong><RollingNumber text={money(reference.price, unit)} /></strong><span>{unit === "kg" ? copy.perKg : copy.perQuintal}</span></p>
      <p className="pepper-hero-sub">{copy.otherUnit(money(reference.price, other), other)}</p><p className="pepper-hero-sub">{dateText(reference.newest, language)}</p></div></div>}
    {quotes.length > 0 && reference && <div className="pepper-versus"><h3>{copy.versus}</h3>
      <ul>{quotes.map((quote) => <li key={`${quote.variety}|${quote.grade}`} className={quote.standing === "in_line" ? undefined : "is-apart"}>{label(quote)}{bar(quote.modal)}<strong>{money(quote.modal, unit)}</strong></li>)}
        <li className="is-reference"><Link to={PEPPER_PATH}>{copy.reference}</Link>{bar(reference.price)}<strong>{money(reference.price, unit)}</strong></li></ul>
      {/* The gap is measured against the reference on the report's own date, which can differ from today's bar. */}
      {!several && quotes[0]?.gap != null && <p>{Math.round(quotes[0].gap * 100) === 0 ? copy.versusSame(shortDate(quotes[0].date, language))
        : copy.versusGap(shortDate(quotes[0].date, language), money(Math.abs(quotes[0].modal - quotes[0].modal / (1 + quotes[0].gap)), unit), Math.abs(Math.round(quotes[0].gap * 100)), quotes[0].gap < 0)}</p>}
    </div>}
  </>;
}

/** How often an APMC's reports matched the reference price over a year, with a warning when today's does not. */
function TownTrust({ place, record, far, language }: { place: PepperPlace; record: PepperTownData["record"]; far: boolean; language: Language }) {
  const copy = COPY[language];
  // recordSentence decides when a year holds too few reports to judge by.
  const share = record && recordSentence(place, record) ? Math.round((record.in_line / record.reports) * 100) : null;
  if (share === null && !far) return null;
  const doubt = far || (share !== null && share < 50);
  return <div className={`pepper-trust${doubt ? " is-doubtful" : ""}`}>
    {share !== null && <div className="pepper-trust-share"><p><strong>{share}%</strong> <span>{copy.trustShare(record!.reports)}</span></p><span className="pepper-versus-bar" aria-hidden="true"><i style={{ width: `${share}%` }} /></span></div>}
    <div className="pepper-trust-text"><h3>{doubt && <TriangleAlert size={16} aria-hidden="true" />}{far ? copy.warnBelow(place[language]) : copy.recordTitle}</h3>{share !== null && <p>{copy.trust[share < 50 ? "poor" : share < 80 ? "mixed" : "good"](place[language])}</p>}</div>
  </div>;
}

/** Each year's average: bars down the card on a computer, a row that scrolls sideways on a phone (pepper.css). */
function YearAverages({ hub, unit, language, today }: { hub: PepperHub; unit: Unit; language: Language; today: string }) {
  const copy = COPY[language];
  const byYear = new Map<string, number[]>();
  for (const [month, price] of hub.months) byYear.set(month.slice(0, 4), [...(byYear.get(month.slice(0, 4)) ?? []), price]);
  const averages = [...byYear].reverse().map(([year, values]) => [year, values.reduce((sum, value) => sum + value, 0) / values.length] as const);
  const top = Math.max(...averages.map(([, average]) => average));
  return <section className="rate-card pepper-year-card" aria-labelledby="pepper-years">
    <header><div><h2 id="pepper-years">{copy.yearAverage}</h2><p className="rate-caption">{copy.reference}, {copy[unit]}</p></div></header>
    <ol className="town-history-years">{averages.map(([year, average]) => <li key={year} style={{ "--share": average / top } as CSSProperties}>
      <span>{year}{year === today.slice(0, 4) ? ` · ${copy.soFar}` : ""}</span><strong>{money(average, unit)}</strong></li>)}</ol>
  </section>;
}

const SECTIONS = ["price", "check", "towns", "wait"] as const;
type Section = (typeof SECTIONS)[number];
const sectionId = (section: Section) => `pepper-at-${section}`;

/** Phones and tablets: the price stays in view with a way to each part of the page, instead of a long scroll back. */
function SectionBar({ price, sections, language }: { price: string; sections: readonly Section[]; language: Language }) {
  const copy = COPY[language];
  const [current, setCurrent] = useState<Section>("price");
  const key = sections.join();
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    // The part crossing a line a third of the way down the screen is the one being read.
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id.slice(sectionId("" as Section).length) as Section);
      // Above the first part (a short screen, or a jump to the top) nothing crosses the line, and the price is what shows.
      if (!entries.some((entry) => entry.isIntersecting) && (document.getElementById(sectionId("price"))?.getBoundingClientRect().top ?? 0) > 0) setCurrent("price");
    }, { rootMargin: "-33% 0px -66% 0px" });
    key.split(",").forEach((section) => { const element = document.getElementById(sectionId(section as Section)); if (element) observer.observe(element); });
    return () => observer.disconnect();
  }, [key]);
  const labels: Record<Section, string> = { price, check: copy.jumpCheck, towns: copy.jumpTowns, wait: copy.jumpWait };
  return <nav className="pepper-jump" aria-label={copy.jump} data-nosnippet="">{sections.map((section) => <a key={section} href={`#${sectionId(section)}`} aria-current={current === section ? "true" : undefined}
    onClick={(event) => {
      event.preventDefault();
      document.getElementById(sectionId(section))?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }}>{labels[section]}</a>)}</nav>;
}

/** Every APMC's latest report, split by whether it agrees with the reference price. A phone shows one list at a time. */
function TownRates({ quotes, rows, unit, today, language }: { quotes: LatestQuote[]; rows: PepperRow[]; unit: Unit; today: string; language: Language }) {
  const copy = COPY[language];
  const mine = useMyTown()?.apmc;
  const [chosen, setChosen] = useState<"in_line" | "apart" | null>(null);
  const inLine = quotes.filter((quote) => quote.standing === "in_line"), apart = quotes.filter((quote) => quote.standing !== "in_line");
  // Opens on the list the reader's own town is in, so a phone never hides it behind the other tab.
  const view = chosen ?? (apart.some((quote) => quote.market === mine) && !inLine.some((quote) => quote.market === mine) ? "apart" : "in_line");
  const pill = useSlidingPill<HTMLDivElement>(`${view}|${language}|${quotes.length}`);
  const reported = new Set(quotes.map((quote) => quote.market)), silent = PEPPER_LISTED.filter((place) => !reported.has(place.market));
  const count = (list: LatestQuote[]) => <span className="market-district-count">{list.length}</span>;
  return <section className="rate-card pepper-towns" data-source="apmc" id={sectionId("towns")} aria-labelledby="pepper-towns">
    <header><div><h2 id="pepper-towns">{copy.towns}</h2><p className="rate-caption">{copy.townsHint(PEPPER_RECENT_DAYS)}</p></div></header>
    {apart.length > 0 && <div ref={pill} className="fx-segmented pepper-tabs" role="group" aria-label={copy.showList}>
      <button type="button" aria-pressed={view === "in_line"} onClick={() => setChosen("in_line")}>{copy.inLineShort} {inLine.length}</button>
      <button type="button" aria-pressed={view === "apart"} onClick={() => setChosen("apart")}>{copy.apartShort} {apart.length}</button></div>}
    <div className="pepper-groups" data-view={view}>
      <div data-list="in_line"><h3>{copy.inLine}{count(inLine)}</h3><QuoteList quotes={inLine} rows={rows} unit={unit} today={today} language={language} /></div>
      {apart.length > 0 && <div className="pepper-apart" data-list="apart"><h3><TriangleAlert size={16} aria-hidden="true" />{copy.apart}{count(apart)}</h3>
        <p>{copy.apartNote(Math.round((1 - IN_LINE.low) * 100))}</p><QuoteList quotes={apart} rows={rows} unit={unit} today={today} language={language} /></div>}
    </div>
    <p className="pepper-silent">{copy.readRates}</p>
    {silent.length > 0 && <p className="pepper-silent">{copy.silent(PEPPER_RECENT_DAYS)}: {silent.map((place, index) => <span key={place.slug}>{index ? ", " : ""}<Link to={pepperTownPath(place.slug)}>{place[language]}</Link></span>)}</p>}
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
  return <section className="rate-card pepper-wait" id={sectionId("wait")} aria-labelledby="pepper-wait">
    <header><div><h2 id="pepper-wait">{copy.wait}</h2><p className="rate-caption">{copy.waitHint}</p></div></header>
    <div className="pepper-fields pepper-wait-fields">
      <SelectField label={copy.from} value={String(month)} onChange={(value) => setMonth(Number(value))} searchable={false} options={names.map((name, index) => ({ value: String(index + 1), label: name }))} />
      <UnitField label={copy.interest} unit="%" value={interest} onChange={setInterest} max={100} step="0.5" />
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

/**
 * Black pepper, in the order a grower needs it: today's price with its history, a check on an offer, every APMC's
 * report, then what waiting did in past years.
 */
export function PepperPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const today = calendarTodayIST();
  const { hub, rows, reference, pending, failed, retry } = usePepper(today);
  const [unit, setUnit] = useUnit();
  const quotes = useMemo(() => latestQuotes(rows, today), [rows, today]);
  const coop = useCoopPepper(hub, today);
  const age = reference ? ageDays(reference.newest, today) : 0;
  const mine = useMyTown()?.slug;
  const past = hub !== null && hub.months.length > 12;
  // "Sell or wait" and "Decision tools" lead to a part of this page, which exists only once the prices have loaded.
  const { hash } = useLocation();
  useEffect(() => {
    const target = past && hash.startsWith(`#${sectionId("" as Section)}`) ? document.getElementById(hash.slice(1)) : null;
    if (!target) return;
    const align = () => target.scrollIntoView();
    align();
    if (typeof ResizeObserver === "undefined") return;
    // The charts above load after the text and push it down, so it is kept in place until they have, or the reader scrolls.
    const observer = new ResizeObserver(align);
    observer.observe(document.body);
    const stop = () => { observer.disconnect(); events.forEach((name) => window.removeEventListener(name, stop)); };
    const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    events.forEach((name) => window.addEventListener(name, stop, { passive: true }));
    const timer = window.setTimeout(stop, 4000);
    return () => { window.clearTimeout(timer); stop(); };
  }, [past, hash]);
  const other = unit === "kg" ? "quintal" : "kg";
  return <div className="page-stack home pepper pepper-hub" lang={language}>
    <section className="home-hero"><div><h1>{copy.title}</h1><p>{copy.intro}</p></div>
      {reference && <div className="home-hero-side"><p className={`home-date-pill${age > 4 ? " home-date-pill-old" : ""}`}><span className="home-date-dot" aria-hidden="true" />
        <span>{copy.latest}: <time dateTime={reference.newest}><strong>{shortDate(reference.newest, language)}</strong></time> · {ageText(age, language)}</span></p></div>}</section>
    {pending ? <section className="rate-card"><SkeletonRows label={copy.loading} rows={8} /></section>
      : failed ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={retry} /> : <div className="pepper-flow">
      {reference && <SectionBar price={`${money(reference.price, unit)}${unit === "kg" ? copy.perKg : ""}`} sections={SECTIONS.filter((section) => section !== "wait" || past)} language={language} />}
      <section className="fx-hero pepper-board" id={sectionId("price")} aria-labelledby="pepper-reference">
        <div className="pepper-board-now">
          <header><h2 id="pepper-reference">{copy.reference}</h2><UnitSwitch unit={unit} onChange={setUnit} language={language} /></header>
          {reference ? <>
            <div className="pepper-board-price"><div>
            <p className="pepper-hero-price"><strong><RollingNumber text={money(reference.price, unit)} /></strong><span>{unit === "kg" ? copy.perKg : copy.perQuintal}</span></p>
            <p className="pepper-hero-sub">{copy.otherUnit(money(reference.price, other), other)}</p>
            </div>
            <ShareButton labels={{ share: copy.share, opening: copy.shareOpening, shared: copy.shareDone, whatsapp: copy.shareWhatsapp }} ariaLabel={copy.shareAria} title={copy.title} message={() => shareMessage({
              title: `${copy.title}: ${money(reference.price, "kg")}${copy.perKg}`, date: dateText(reference.newest, language),
              lines: quotes.filter((quote) => quote.standing === "in_line").map((quote) => ({ place: pepperMarketName(quote.market)[language], price: money(quote.modal, "kg"), date: quote.date === reference.newest ? undefined : dateText(quote.date, language) })),
              more: copy.shareMore, note: copy.shareNote, invite: copy.shareInvite, url: `${window.location.origin}${PEPPER_PATH}` })} /></div>
            <div className="pepper-board-trend">
            <div className="pepper-changes"><ChangeChip label={copy.month} change={referenceChange(rows, today, 30)} same={copy.same} /><ChangeChip label={copy.year} change={referenceChange(rows, today, 365)} same={copy.same} /></div>
            {hub && <YearRange hub={hub} price={reference.price} unit={unit} language={language} />}
            </div>
          </> : <p>{copy.noReference}</p>}
        </div>
        {past && <PriceHistory hub={hub} unit={unit} language={language} />}
        {reference && <div className="pepper-basis"><h3>{copy.basis}</h3>
          <ul>{reference.quotes.map((quote) => <li key={quote.market}><Link to={pepperTownPath(pepperPlaceOf(quote.market)!.slug)}><span>{pepperMarketName(quote.market)[language]}</span><strong><RollingNumber text={money(quote.modal, unit)} /></strong><time dateTime={quote.date}>{shortDate(quote.date, language)}</time></Link></li>)}</ul></div>}
      </section>

      <CoopRates rates={coop} unit={unit} today={today} language={language} />
      {reference && <div id={sectionId("check")}><PepperTools reference={reference.price} /></div>}
      <TownRates quotes={quotes} rows={rows} unit={unit} today={today} language={language} />
      {hub?.yearly && <ThenNow data={hub.yearly} crop={copy.cropName} unitLabel={copy[unit]} format={(price) => money(price, unit)} mine={mine} note={copy.yearNote}
        nameOf={(slug) => PEPPER_PLACES.find((place) => place.slug === slug)?.[language] ?? slug} linkOf={pepperTownPath} />}
      {past && <div className="pepper-pair"><WaitRecord hub={hub} language={language} today={today} /><YearAverages hub={hub} unit={unit} language={language} today={today} /></div>}
    </div>}
    <AboutPrices language={language} />
    <PageFaq path={PEPPER_PATH} />
  </div>;
}

/** Every pepper town by district, each with its latest price: "Rates by town" once black pepper is chosen in the top bar. */
export function PepperTownsPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const today = calendarTodayIST();
  const { rows, reference, pending } = usePepper(today);
  const mine = useMyTown()?.slug;
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const { towns, best } = searchPlaces(PEPPER_PLACES, query, (place) => pepperSources(place.slug));
  const quotes = useMemo(() => latestQuotes(rows, today), [rows, today]);
  const districts = [...new Map(towns.map((place) => [place.district.en, place.district])).values()];
  return <div className="page-stack home market-page pepper" lang={language}>
    <section className="home-heading market-directory-head"><div><h1>{copy.townsTitle}</h1><p>{copy.townsIntro}{reference && ` ${copy.townsFar(money(reference.price, "kg"))}`}</p></div></section>
    <form className="market-find" data-nosnippet="" role="search" onSubmit={(event) => { event.preventDefault(); if (best) navigate(pepperTownPath(best.slug)); }}>
      <label className="market-find-field"><Search size={18} aria-hidden="true" /><span className="sr-only">{copy.find}</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.findHint} autoComplete="off" enterKeyHint="go" /></label>
      <p className="market-find-status" aria-live="polite">{typed ? (towns.length ? copy.townCount(towns.length) : copy.noTown(typed)) : ""}</p>
    </form>
    {districts.length > 0 && <div className="market-districts market-districts-flow">{districts.map((district) => {
      const places = towns.filter((place) => place.district.en === district.en), id = `pepper-district-${district.en.toLowerCase().replace(/\s+/g, "-")}`;
      return <section className="market-district" key={district.en} aria-labelledby={id}>
        <header className="market-district-head"><h2 id={id}>{copy.district(district[language])}</h2><span className="market-district-count">{copy.townCount(places.length)}</span></header>
        <ul className="market-rows">{places.map((place) => {
          // An APMC that reported two labels in one day shows both prices, as on its own page.
          const own = quotes.filter((quote) => quote.market === place.market).sort((a, b) => a.modal - b.modal), far = own.length > 0 && own.every((quote) => quote.standing !== null && quote.standing !== "in_line");
          return <li key={place.slug}><Link to={pepperTownPath(place.slug)} className={mine === place.slug ? "is-mine" : undefined} aria-current={mine === place.slug ? "true" : undefined}>
            <span className="market-row-name"><strong>{place[language]}</strong>{mine === place.slug && <span className="market-row-mine">{copy.mine}</span>}
              <span className="market-row-sources" lang="en">{pepperSources(place.slug).map((source) => <span key={source} data-source={source}>{source.toUpperCase()}</span>)}</span></span>
            <span className={`pepper-row-rate${far ? " is-far" : ""}`}>{own.length ? <><strong>{own.map((quote) => money(quote.modal, "kg")).join(" / ")}{far && <span className="sr-only"> ({copy.apartShort})</span>}</strong><time dateTime={own[0].date}>{shortDate(own[0].date, language)}</time></> : !pending && <small>{copy.noRecent}</small>}</span>
            <ArrowRight size={16} aria-hidden="true" /></Link></li>;
        })}</ul>
      </section>;
    })}</div>}
  </div>;
}

/** One APMC's pepper: its latest report beside the reference price, how reliable its reports have been, and its history. */
export function PepperTownPage() {
  const { slug } = useParams();
  const place = pepperPlaceBySlug(slug);
  const { language } = useLanguage();
  const copy = COPY[language];
  const today = calendarTodayIST();
  const { hub, rows, reference, pending, failed, retry } = usePepper(today);
  const [unit, setUnit] = useUnit();
  const coop = useCoopPepper(hub, today);
  const town = useQuery({ queryKey: ["pepper-town", place?.slug], enabled: Boolean(place), staleTime: Infinity, retry: 1, queryFn: () => readJson<PepperTownData>(pepperTownFile(place!.slug)) });
  if (!place) return <NotFoundPage />;
  if (place.slug !== slug) return <Navigate replace to={pepperTownPath(place.slug)} />;
  const name = place[language], district = place.district[language];
  const quotes = latestQuotes(rows, today).filter((quote) => quote.market === place.market);
  const nearby = PEPPER_PLACES.filter((other) => other.district.en === place.district.en && other.slug !== place.slug);
  const others = nearby.length ? nearby : PEPPER_PLACES.filter((other) => ["sirsi", "sagara", "madikeri", "mudigere"].includes(other.slug) && other.slug !== place.slug);
  const age = quotes.length ? ageDays(quotes[0].date, today) : 0;
  const far = quotes.length > 0 && quotes.every((quote) => quote.standing !== null && quote.standing !== "in_line");
  const charted = hub !== null && (town.data?.months.length ?? 0) > 3;
  return <div className="page-stack home market-page pepper" lang={language}>
    <section className="home-hero pepper-town-head"><div>
      <Link className="market-back" to={PEPPER_PATH}><ArrowLeft size={16} aria-hidden="true" />{copy.allTowns}</Link>
      <h1>{copy.townTitle(name)}</h1><p>{copy.townIntro(district)}</p></div>
      {quotes.length > 0 && <div className="home-hero-side"><p className={`home-date-pill${age > 4 ? " home-date-pill-old" : ""}`}><span className="home-date-dot" aria-hidden="true" />
        <span>{copy.latest}: <time dateTime={quotes[0].date}><strong>{shortDate(quotes[0].date, language)}</strong></time> · {ageText(age, language)}</span></p></div>}
    </section>
    {pending || (town.isPending && !failed) ? <section className="rate-card"><SkeletonRows label={copy.loading} rows={8} /></section>
      : failed ? <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={retry} /> : <>
      <section className={`fx-hero pepper-board pepper-town-board${charted ? "" : " is-single"}`} aria-label={copy.townTitle(name)}>
        <div className="pepper-board-now">
          <header><h2>{copy.apmcReport(name)}</h2><UnitSwitch unit={unit} onChange={setUnit} language={language} /></header>
          {!quotes.length && <p className="pepper-town-silent">{copy.noReport(PEPPER_RECENT_DAYS)}</p>}
          <TownPrice quotes={quotes} rows={rows} reference={reference} name={name} unit={unit} language={language} />
        </div>
        {charted && <HistoryPanel id="pepper-town-history" hint={copy.townHistoryHint} description={copy.townChart(name)} unit={unit} language={language}
          series={[{ name: copy.apmcReport(name), months: town.data!.months }, { name: copy.reference, months: hub.months, dashed: true, color: REFERENCE_LINE }]} />}
        <TownTrust place={place} record={town.data?.record ?? null} far={far} language={language} />
      </section>
      <CoopRates rates={coop} unit={unit} today={today} language={language} town={place.slug} />
      {reference && <PepperTools reference={reference.price} />}
      {town.data && town.data.years.length > 1 && <PepperYears years={town.data.years} name={name} unit={unit} unitLabel={copy[unit]} today={today} format={(price) => money(price, unit)} />}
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
