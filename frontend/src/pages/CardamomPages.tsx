import { ArrowRight, ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { calendarTodayIST, MONTH_NAMES_EN, MONTH_NAMES_KN } from "../../../shared/dates";
import { AboutData } from "../components/AboutData";
import { CardamomTools } from "../components/CardamomTools";
import { CropCompare, type ComparePlace } from "../components/CropCompare";
import { ageDays, BarList, ChangeChip, dateText, HistoryPanel, monthText, readJson, SectionBar, sectionId, shortDate, signedShare, Sources, useSectionHash, YearAverages, YearRange } from "../components/CropParts";
import { CropPrices, type PriceRecord } from "../components/CropPrices";
import { PageFaq } from "../components/PageFaq";
import { RateInsight } from "../components/RateInsight";
import { RollingNumber } from "../components/RollingNumber";
import { ShareButton } from "../components/ShareButton";
import { ErrorState, SkeletonRows } from "../components/State";
import { ThenNow } from "../components/ThenNow";
import { useCardamom } from "../components/useCropPrices";
import { useSlidingPill } from "../components/useSlidingPill";
import {
  auctionDays, auctioneerName, auctioneerRecords, CARDAMOM_AUCTIONEERS_FILE, CARDAMOM_GUIDE_PATH, CARDAMOM_PATH, CARDAMOM_RECENT_DAYS, cardamomChange, cardamomYearFile, fromAuctionTuple, mergeAuctions, monthsBesideLastYear,
  usualTonnes, weekTo, type Auction, type AuctionDay, type AuctionTuple, type CardamomHub,
} from "../services/cardamom";
import { CARDAMOM_SOURCES, cardamomSeason } from "../services/cardamomContent";
import { ageText, defineCopy, type Language, useLanguage } from "../services/language";
import { detrended } from "../services/pepper";
import { trendOf } from "../services/rateTrend";
import { shareMessage } from "../services/share";
import { SellOrHoldPage } from "./SellOrHoldPage";
import "../crop-pages.css";

const COPY = defineCopy({
  kn: {
    title: "ಇಂದಿನ ಏಲಕ್ಕಿ ಧಾರಣೆ", intro: "ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಹರಾಜಿನ ದರ, 2015 ರಿಂದ ಪ್ರತಿ ಹರಾಜಿನ ದಾಖಲೆ, ಮತ್ತು ವ್ಯಾಪಾರಿ ಹೇಳಿದ ಬೆಲೆ ಸರಿಯೇ ಎಂದು ನೋಡುವ ಸಾಧನ.",
    latest: "ಇತ್ತೀಚಿನ ಹರಾಜು", board: "ಹರಾಜಿನ ಸರಾಸರಿ ದರ", perKg: "/ಕೆ.ಜಿ.", unit: "₹/ಕೆ.ಜಿ.", sold: (kg: string, auctions: number) => `${kg} ಕೆ.ಜಿ. ಮಾರಾಟ · ${auctions} ಹರಾಜು`, soldShort: (kg: string) => `${kg} ಕೆ.ಜಿ. ಮಾರಾಟ`,
    month: "30 ದಿನಗಳಲ್ಲಿ", year: "ಒಂದು ವರ್ಷದಲ್ಲಿ", same: "ಬದಲಾವಣೆ ಇಲ್ಲ", week: "7 ದಿನಗಳ ಸರಾಸರಿ", recent: "ಹಿಂದಿನ ಹರಾಜು ದಿನಗಳು",
    jumpCheck: "ಬೆಲೆ ಸರಿಯೇ?", jumpAuctions: "ಹರಾಜುಗಳು", jumpYear: "ವರ್ಷವಾರು", historyHint: "ಹರಾಜಿನ ಸರಾಸರಿ ದರ, ತಿಂಗಳುವಾರು. ₹/ಕೆ.ಜಿ.", chart: "ಸಣ್ಣ ಏಲಕ್ಕಿಯ ತಿಂಗಳುವಾರು ಹರಾಜು ದರ", record: (since: string, month: string) => `${since} ರಿಂದ ಅತಿ ಹೆಚ್ಚು ತಿಂಗಳ ದರ: ${month}`,
    auctions: "ಇತ್ತೀಚಿನ ಹರಾಜುಗಳು", auctionsHint: "ದೊಡ್ಡ ಅಂಕಿ: ಸರಾಸರಿ ದರ. ಅಡ್ಡ ಪಟ್ಟಿ: ಅತಿ ಕಡಿಮೆ ಲಾಟ್‌ನಿಂದ ಅತಿ ಹೆಚ್ಚಿನ ಲಾಟ್‌ವರೆಗೆ.", days: "ದಿನವಾರು", byAuctioneer: "ಹರಾಜುದಾರರ ಪ್ರಕಾರ", show: "ಯಾವ ಪಟ್ಟಿ",
    dayMove: (percent: string) => `ಹಿಂದಿನ ಹರಾಜು ದಿನಕ್ಕಿಂತ ${percent}`, auctioneerGap: (percent: string) => `ಅದೇ ವಾರಗಳ ಇತರ ಹರಾಜುಗಳಿಗಿಂತ ಸಾಮಾನ್ಯವಾಗಿ ${percent}`,
    dayNote: "ಶೇಕಡಾವಾರು: ಹಿಂದಿನ ಹರಾಜು ದಿನಕ್ಕೆ ಹೋಲಿಸಿದರೆ.", auctioneerNote: "ಪ್ರತಿ ಹರಾಜುದಾರರ ಕೊನೆಯ ಹರಾಜು. ಶೇಕಡಾವಾರು: ಕಳೆದ 90 ದಿನಗಳಲ್ಲಿ, ಅದೇ ವಾರಗಳ ಎಲ್ಲ ಹರಾಜುಗಳಿಗೆ ಹೋಲಿಸಿದರೆ; ಮಾಲಿನ ಗುಣಮಟ್ಟವೂ ಇದಕ್ಕೆ ಕಾರಣ.",
    showAll: (count: number) => `ಎಲ್ಲ ${count} ತೋರಿಸಿ`, showFewer: "ಕಡಿಮೆ ತೋರಿಸಿ",
    besideTitle: "ಈ ವರ್ಷ ಮತ್ತು ಕಳೆದ ವರ್ಷ", besideTitleAcross: "ಒಂದು ವರ್ಷದ ಹಿಂದಿನ ದರದೊಂದಿಗೆ", besideLabels: { then: "ಒಂದು ವರ್ಷ ಹಿಂದೆ", now: "ಆ ತಿಂಗಳು" }, besideHint: "ಪ್ರತಿ ತಿಂಗಳ ಹರಾಜಿನ ಸರಾಸರಿ, ₹/ಕೆ.ಜಿ.", besideNote: "ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಹರಾಜುಗಳಿಂದ.", besideRunning: "ಈ ತಿಂಗಳದ್ದು ಈವರೆಗಿನ ಸರಾಸರಿ.",
    volume: "ಯಾವ ತಿಂಗಳಲ್ಲಿ ಹೆಚ್ಚು ಮಾಲು", volumeHint: "ಸಾಮಾನ್ಯ ವರ್ಷದಲ್ಲಿ ಹರಾಜಿನಲ್ಲಿ ಮಾರಾಟವಾಗುವ ಟನ್", tonnes: (value: string) => `${value} ಟನ್`, yearCaption: "ಹರಾಜಿನ ಸರಾಸರಿ, ₹/ಕೆ.ಜಿ.",
    more: "ಇನ್ನಷ್ಟು", compare: "ಹರಾಜುಗಳ ಹೋಲಿಕೆ", compareLead: "ಯಾವ ಹರಾಜುದಾರರ ಹರಾಜಿನಲ್ಲಿ ಎಷ್ಟು ದರ", sell: "ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", sellLead: "ಹಿಂದಿನ ವರ್ಷಗಳಲ್ಲಿ ಕಾದವರಿಗೆ ಏನಾಯಿತು", prices: "ಎಲ್ಲ ಹರಾಜುಗಳು", pricesLead: "2015 ರಿಂದ, CSV ಡೌನ್‌ಲೋಡ್ ಸಹಿತ", guide: "ಕೊಯ್ಲು, ಒಣಗಿಸುವುದು, ದರ್ಜೆ", guideLead: "ಅಧಿಕೃತ ಮೂಲಗಳಿಂದ",
    loading: "ದರಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ", failed: "ದರಗಳು ಲೋಡ್ ಆಗಲಿಲ್ಲ.", retry: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ", back: "ಇಂದಿನ ಏಲಕ್ಕಿ ಧಾರಣೆ",
    about: "ಈ ದರಗಳ ಬಗ್ಗೆ", aboutText: [
      "ಮೂಲ: ಭಾರತ ಸರ್ಕಾರದ ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಪ್ರಕಟಿಸುವ ಸಣ್ಣ ಏಲಕ್ಕಿ ಇ-ಹರಾಜಿನ ಫಲಿತಾಂಶ. ಹರಾಜು ಕೇಂದ್ರಗಳು ಪುಟ್ಟಡಿ (ಕೇರಳ) ಮತ್ತು ಬೋಡಿನಾಯಕನೂರು (ತಮಿಳುನಾಡು). ಇದು ಕರ್ನಾಟಕದ ಊರಿನ ದರವಲ್ಲ.",
      "ಒಂದು ದಿನ, ವಾರ ಅಥವಾ ತಿಂಗಳ ಸರಾಸರಿ ಎಂದರೆ ಮಾರಾಟದ ಒಟ್ಟು ಮೊತ್ತವನ್ನು ಒಟ್ಟು ತೂಕದಿಂದ ಭಾಗಿಸಿದ್ದು; ಹೆಚ್ಚು ಮಾಲು ಮಾರಿದ ಹರಾಜಿಗೆ ಹೆಚ್ಚು ತೂಕ.",
      "ಓದಲಾಗದ, ಅಸಾಧ್ಯವಾದ ಅಥವಾ ಎರಡು ಬಾರಿ ಬರೆದ ದಾಖಲೆಗಳನ್ನು (5,955 ರಲ್ಲಿ 14) ಬಿಡಲಾಗಿದೆ; ಯಾವ ಅಂಕಿಯನ್ನೂ ತಿದ್ದಿಲ್ಲ. ದೊಡ್ಡ ಏಲಕ್ಕಿ ಇಲ್ಲಿ ಸೇರಿಲ್ಲ.",
    ],
    share: "ಹಂಚಿಕೊಳ್ಳಿ", shareOpening: "ತೆರೆಯುತ್ತಿದೆ…", shareDone: "ಹಂಚಿಕೊಳ್ಳಲಾಗಿದೆ", shareWhatsapp: "ವಾಟ್ಸಾಪ್ ತೆರೆಯಿತು", shareAria: "ಏಲಕ್ಕಿ ಧಾರಣೆ ಹಂಚಿಕೊಳ್ಳಿ", shareMore: (n: number) => `…ಇನ್ನೂ ${n}`, shareNote: "ಪ್ರತಿ ಕೆ.ಜಿ. ದರ, ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಹರಾಜು. ನಿಮ್ಮ ಮಾಲಿನ ದರ ಬೇರೆ ಇರಬಹುದು.", shareInvite: "ಅಡಿಕೆ ನಾಡಿಯಲ್ಲಿ ದಿನದ ಏಲಕ್ಕಿ ಧಾರಣೆ ನೋಡಿ", lowest: "ಅತಿ ಕಡಿಮೆ ಲಾಟ್", highest: "ಅತಿ ಹೆಚ್ಚು ಲಾಟ್",
    compareTitle: "ಏಲಕ್ಕಿ ಹರಾಜುಗಳ ಹೋಲಿಕೆ", compareIntro: (days: number) => `ಕಳೆದ ${days} ದಿನಗಳಲ್ಲಿ ಪ್ರತಿ ಹರಾಜುದಾರರ ಸರಾಸರಿ ದರ. ಒಂದೇ ವಾರದ ಹರಾಜುಗಳನ್ನು ಹೋಲಿಸಿದರೆ ವ್ಯತ್ಯಾಸ ಸಾಮಾನ್ಯವಾಗಿ ಚಿಕ್ಕದು.`,
    all: "ಎಲ್ಲ ಹರಾಜುಗಳ ಸರಾಸರಿ", addAuctioneer: "ಹರಾಜುದಾರರನ್ನು ಸೇರಿಸಿ", chosen: "ಆಯ್ದ ಹರಾಜುದಾರರು", compareChart: (names: string) => `${names}: ತಿಂಗಳುವಾರು ಸರಾಸರಿ ದರ`, compareHint: "ತಿಂಗಳುವಾರು ಸರಾಸರಿ, ₹/ಕೆ.ಜಿ.",
    rankHint: (days: number) => `ಕಳೆದ ${days} ದಿನಗಳ ಸರಾಸರಿ ದರ. ಲಾಟ್‌ಗಳ ಗುಣಮಟ್ಟ ಬೇರೆ ಇರುವುದರಿಂದ, ಅದೇ ಮಾಲಿಗೆ ಇಷ್ಟೇ ಹೆಚ್ಚು ಸಿಗುತ್ತದೆ ಎಂದಲ್ಲ.`, placeDetail: (auctions: number, kg: string) => `${auctions} ಹರಾಜು · ${kg} ಕೆ.ಜಿ.`, fairGap: (percent: string) => `ಅದೇ ವಾರಗಳ ಸರಾಸರಿಗಿಂತ ${percent}`,
    pricesTitle: "ಎಲ್ಲ ಏಲಕ್ಕಿ ಹರಾಜುಗಳು", pricesIntro: "2015 ರಿಂದ ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಪ್ರಕಟಿಸಿದ ಪ್ರತಿ ಹರಾಜು. ವರ್ಷ, ತಿಂಗಳು ಅಥವಾ ಹರಾಜುದಾರರನ್ನು ಆರಿಸಿ.", auctioneer: "ಹರಾಜುದಾರ", allAuctioneers: "ಎಲ್ಲ ಹರಾಜುದಾರರು", average: "ಸರಾಸರಿ", lots: "ಲಾಟ್", lotsOf: (lots: string) => `${lots} ಲಾಟ್`, soldKg: "ಮಾರಾಟ (ಕೆ.ಜಿ.)", pricesChart: "ಆಯ್ದ ಅವಧಿಯ ಏಲಕ್ಕಿ ಹರಾಜು ದರ",
    cropName: "ಏಲಕ್ಕಿ", sellNote: "ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಹರಾಜುಗಳ ತಿಂಗಳ ಸರಾಸರಿ ದರ, 2015 ರಿಂದ. ನಿಮ್ಮ ಊರಿನ ದರ ಬೇರೆ ಇರಬಹುದು.", sellLatest: (price: string, month: string) => `ಇತ್ತೀಚಿನ ಹರಾಜು ಸರಾಸರಿ: ಕೆ.ಜಿ.ಗೆ ${price} (${month})`, sellSource: "ಮೂಲ: ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್, ಸಣ್ಣ ಏಲಕ್ಕಿ ಹರಾಜು",
  },
  en: {
    title: "Cardamom price today", intro: "The Spices Board auction price, every auction since 2015, and a check on the price a trader offers you.",
    latest: "Latest auction", board: "Auction average", perKg: "/kg", unit: "₹/kg", sold: (kg: string, auctions: number) => `${kg} kg sold · ${auctions} auction${auctions === 1 ? "" : "s"}`, soldShort: (kg: string) => `${kg} kg sold`,
    month: "Over 30 days", year: "Over a year", same: "No change", week: "7-day average", recent: "Auction days before it",
    jumpCheck: "Check an offer", jumpAuctions: "Auctions", jumpYear: "By year", historyHint: "The auction average, month by month. ₹/kg", chart: "Small cardamom auction price by month", record: (since: string, month: string) => `Highest month since ${since}: ${month}`,
    auctions: "Recent auctions", auctionsHint: "Large figure: the average price. The bar runs from the cheapest lot to the dearest.", days: "Day by day", byAuctioneer: "By auctioneer", show: "Which list",
    dayMove: (percent: string) => `${percent} against the auction day before`, auctioneerGap: (percent: string) => `usually ${percent} against the other auctions of the same weeks`,
    dayNote: "Percentages compare with the auction day before.", auctioneerNote: "Each auctioneer's latest auction. Percentages compare its last 90 days with every auction of the same weeks; the quality of the lots is part of the difference.",
    showAll: (count: number) => `Show all ${count}`, showFewer: "Show fewer",
    besideTitle: "This year and last year", besideTitleAcross: "Beside a year before", besideLabels: { then: "A year before", now: "That month" }, besideHint: "Each month's auction average, ₹/kg", besideNote: "From the Spices Board's auctions.", besideRunning: "This month is its average so far.",
    volume: "When the crop reaches auction", volumeHint: "Tonnes sold at auction in a usual year", tonnes: (value: string) => `${value} t`, yearCaption: "Auction average, ₹/kg",
    more: "More on cardamom", compare: "Compare auctions", compareLead: "What each auctioneer's sales averaged", sell: "Sell or wait", sellLead: "What waiting did in past years", prices: "Every auction", pricesLead: "Since 2015, with a CSV download", guide: "Harvest, curing and grades", guideLead: "From official sources",
    loading: "Loading prices", failed: "Prices could not be loaded.", retry: "Try again", back: "Cardamom price today",
    about: "About these prices", aboutText: [
      "Source: the results of small cardamom e-auctions published by the Spices Board, Government of India. The auction centres are Puttady (Kerala) and Bodinayakanur (Tamil Nadu), so this is not a Karnataka town's price.",
      "An average for a day, week or month is the total money divided by the total weight sold, so a larger auction counts for more.",
      "Records that cannot be read, are impossible or are listed twice are left out (14 of 5,955); no figure is corrected. Large cardamom is not included.",
    ],
    share: "Share", shareOpening: "Opening…", shareDone: "Shared", shareWhatsapp: "WhatsApp opened", shareAria: "Share the cardamom price", shareMore: (n: number) => `…and ${n} more`, shareNote: "Per kg, at Spices Board auctions. The price for your lot can differ.", shareInvite: "See today's cardamom price on Areca Pulse", lowest: "Cheapest lot", highest: "Dearest lot",
    compareTitle: "Compare cardamom auctions", compareIntro: (days: number) => `What each auctioneer's sales averaged over the last ${days} days. Within the same week the differences are usually small.`,
    all: "All auctions", addAuctioneer: "Add an auctioneer", chosen: "Chosen auctioneers", compareChart: (names: string) => `${names}: average price by month`, compareHint: "Monthly average, ₹/kg",
    rankHint: (days: number) => `Average price over the last ${days} days. Lots differ in quality, so the same cardamom would not necessarily earn this much more.`, placeDetail: (auctions: number, kg: string) => `${auctions} auction${auctions === 1 ? "" : "s"} · ${kg} kg`, fairGap: (percent: string) => `${percent} against the same weeks`,
    pricesTitle: "Every cardamom auction", pricesIntro: "Every auction the Spices Board has published since 2015. Choose a year, a month or an auctioneer.", auctioneer: "Auctioneer", allAuctioneers: "All auctioneers", average: "Average", lots: "Lots", lotsOf: (lots: string) => `${lots} lots`, soldKg: "Sold (kg)", pricesChart: "Cardamom auction prices in the chosen period",
    cropName: "Cardamom", sellNote: "The monthly average of the Spices Board's auctions, since 2015. Your local price can differ.", sellLatest: (price: string, month: string) => `Latest auction average: ${price}/kg (${month})`, sellSource: "Source: Spices Board, small cardamom auctions",
  },
});

const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const count = (value: number) => Math.round(value).toLocaleString("en-IN");
const WEEKDAYS = { en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], kn: ["ಭಾನುವಾರ", "ಸೋಮವಾರ", "ಮಂಗಳವಾರ", "ಬುಧವಾರ", "ಗುರುವಾರ", "ಶುಕ್ರವಾರ", "ಶನಿವಾರ"] };
const weekday = (date: string, language: Language) => WEEKDAYS[language][new Date(`${date}T00:00:00Z`).getUTCDay()];
const daysBefore = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/** Days the auctioneers are compared over: each holds about three auctions a month. */
const COMPARE_DAYS = 90;
/** Rows a list shows on a phone before "Show all" (pepper.css); a computer shows the list whole. */
const FOLDED_ROWS = 6;
const DAYS_SHOWN = 14;

function PercentChip({ value, label }: { value: number | null; label: (percent: string) => string }) {
  if (value === null) return null;
  const text = signedShare(value), tone = text === "0%" ? "" : value > 0 ? " hold-up" : " hold-down";
  return <span className={`pepper-gap${tone}`} aria-label={label(text)}>{text}</span>;
}

/** The last auction days, and each auctioneer's latest auction. A phone shows one list at a time. */
function RecentAuctions({ auctions, days, newest, language }: { auctions: Auction[]; days: AuctionDay[]; newest: string; language: Language }) {
  const copy = COPY[language];
  const [view, setView] = useState<"in_line" | "apart">("in_line");
  const [open, setOpen] = useState(false);
  const pill = useSlidingPill<HTMLDivElement>(`${view}|${language}`);
  const shownDays = days.slice(0, DAYS_SHOWN);
  const auctioneers = useMemo(() => {
    const latest = new Map<string, Auction>();
    for (const item of auctions) if (item.date >= daysBefore(newest, CARDAMOM_RECENT_DAYS - 1) && !latest.has(item.auctioneer)) latest.set(item.auctioneer, item);
    const usual = new Map(auctioneerRecords(auctions, daysBefore(newest, COMPARE_DAYS - 1), newest).map((record) => [record.auctioneer, record.gap]));
    return [...latest.values()].map((item) => ({ item, gap: usual.get(item.auctioneer) ?? null })).sort((a, b) => b.item.date.localeCompare(a.item.date) || b.item.average - a.item.average);
  }, [auctions, newest]);
  const fold = (rows: number) => rows > FOLDED_ROWS && <button type="button" className="rate-more-toggle pepper-fold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? copy.showFewer : copy.showAll(rows)}<ChevronDown size={16} aria-hidden="true" /></button>;
  const list = `pepper-quotes is-plain${open ? "" : " is-folded"}`;
  return <section className="rate-card pepper-towns" id={sectionId("auctions")} aria-labelledby="cardamom-auctions">
    <header><div><h2 id="cardamom-auctions">{copy.auctions}</h2><p className="rate-caption">{copy.auctionsHint}</p></div></header>
    <div ref={pill} className="fx-segmented pepper-tabs" role="group" aria-label={copy.show}>
      <button type="button" aria-pressed={view === "in_line"} onClick={() => setView("in_line")}>{copy.days}</button>
      <button type="button" aria-pressed={view === "apart"} onClick={() => setView("apart")}>{copy.byAuctioneer}</button></div>
    <div className="pepper-groups" data-view={view}>
      <div data-list="in_line"><h3>{copy.days}</h3>
        <ul className={list}>{shownDays.map((day, index) => <li key={day.date}>
          <div className="pepper-quote-place"><strong><time dateTime={day.date}>{shortDate(day.date, language)}, {weekday(day.date, language)}</time></strong><span><span>{copy.sold(count(day.sold), day.auctions)}</span></span></div>
          <div className="pepper-quote-price"><strong><RollingNumber text={rupees(day.average)} /></strong></div>
          <RateInsight trend={null} minimum={day.minimum} price={day.average} maximum={day.maximum} />
          <PercentChip value={days[index + 1] ? day.average / days[index + 1].average - 1 : null} label={copy.dayMove} /></li>)}</ul>{fold(shownDays.length)}
        <p className="pepper-silent">{copy.dayNote}</p></div>
      <div data-list="apart"><h3>{copy.byAuctioneer}</h3>
        <ul className={list}>{auctioneers.map(({ item, gap }) => <li key={item.auctioneer}>
          <div className="pepper-quote-place"><strong lang="en">{auctioneerName(item.auctioneer)}</strong><span><time dateTime={item.date}>{shortDate(item.date, language)}</time><span>{copy.soldShort(count(item.sold))}</span></span></div>
          <div className="pepper-quote-price"><strong><RollingNumber text={rupees(item.average)} /></strong></div>
          <RateInsight trend={null} minimum={item.minimum} price={item.average} maximum={item.maximum} />
          <PercentChip value={gap} label={copy.auctioneerGap} /></li>)}</ul>{fold(auctioneers.length)}
        <p className="pepper-silent">{copy.auctioneerNote}</p></div>
    </div>
  </section>;
}

function AboutPrices({ language }: { language: Language }) {
  const copy = COPY[language];
  return <AboutData title={copy.about}>{copy.aboutText.map((text) => <p key={text}>{text}</p>)}<Sources items={[CARDAMOM_SOURCES.auctions]} language={language} /></AboutData>;
}

function PageState({ pending, retry, language }: { pending: boolean; retry: () => void; language: Language }) {
  const copy = COPY[language];
  return pending ? <section className="rate-card is-waiting"><SkeletonRows label={copy.loading} rows={8} /></section> : <ErrorState error={new Error(copy.failed)} retryLabel={copy.retry} onRetry={retry} />;
}

/** The latest auction and its history, a check on an offer, the recent auctions, then the year beside the last. */
export function CardamomPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const today = calendarTodayIST();
  const { hub, auctions, pending, failed, retry } = useCardamom(today);
  const days = useMemo(() => auctionDays(auctions), [auctions]);
  const latest = days[0], week = latest ? weekTo(auctions, latest.date) : null;
  useSectionHash(Boolean(hub && latest));
  const months = useMemo(() => (hub?.months ?? []).map(([month, price]): [string, number] => [month, price]), [hub]);
  const age = latest ? ageDays(latest.date, today) : 0;
  const names = language === "kn" ? MONTH_NAMES_KN : MONTH_NAMES_EN;
  const beside = hub ? monthsBesideLastYear(hub.months, today) : [], volume = hub ? usualTonnes(hub.months, Number(today.slice(0, 4))) : [];
  const season = useMemo(() => hub && cardamomSeason(hub.months), [hub]);
  // Until June the six months reach back into last year, where "this year" would be wrong: each row then carries its own year.
  const acrossYears = beside.some(([month]) => !month.startsWith(today.slice(0, 4)));
  const highest = months.length ? months.reduce((best, item) => item[1] > best[1] ? item : best) : null;
  const trend = trendOf(days.map((day) => ({ date: day.date, price: day.average })));
  const top = Math.max(...volume.map((value) => value ?? 0));
  return <div className="page-stack home pepper pepper-hub cardamom" lang={language}>
    <section className="home-hero"><div><h1>{copy.title}</h1><p>{copy.intro}</p></div>
      {latest && <div className="home-hero-side"><p className={`home-date-pill${age > 5 ? " home-date-pill-old" : ""}`}><span className="home-date-dot" aria-hidden="true" />
        <span>{copy.latest}: <time dateTime={latest.date}><strong>{shortDate(latest.date, language)}</strong></time> · {ageText(age, language)}</span></p></div>}</section>
    {pending || failed || !latest || !week ? <PageState pending={pending} retry={retry} language={language} /> : <div className="pepper-flow">
      <SectionBar language={language} sections={[{ key: "price", label: rupees(latest.average) }, { key: "check", label: copy.jumpCheck }, { key: "auctions", label: copy.jumpAuctions }, ...(hub ? [{ key: "years", label: copy.jumpYear }] : [])]} />
      <section className="fx-hero pepper-board" id={sectionId("price")} aria-labelledby="cardamom-price">
        <div className="pepper-board-now">
          <header><h2 id="cardamom-price">{copy.board}</h2></header>
          <div className="pepper-board-price"><div>
            <p className="pepper-hero-price"><strong><RollingNumber text={rupees(latest.average)} /></strong><span>{copy.perKg}</span></p>
            <p className="pepper-hero-sub">{copy.sold(count(latest.sold), latest.auctions)}</p></div>
            <ShareButton labels={{ share: copy.share, opening: copy.shareOpening, shared: copy.shareDone, whatsapp: copy.shareWhatsapp }} ariaLabel={copy.shareAria} title={copy.title} message={() => shareMessage({
              title: `${copy.title}: ${rupees(latest.average)}${copy.perKg}`, date: dateText(latest.date, language),
              lines: [{ place: copy.highest, price: rupees(latest.maximum) }, ...(latest.minimum === null ? [] : [{ place: copy.lowest, price: rupees(latest.minimum) }]), { place: copy.week, price: rupees(week.average) }],
              more: copy.shareMore, note: copy.shareNote, invite: copy.shareInvite, url: `${window.location.origin}${CARDAMOM_PATH}` })} /></div>
          <div className="pepper-board-trend">
            <RateInsight trend={trend} minimum={latest.minimum} price={latest.average} maximum={latest.maximum} />
            <div className="pepper-changes"><ChangeChip label={copy.month} change={cardamomChange(auctions, latest.date, 30)} same={copy.same} /><ChangeChip label={copy.year} change={cardamomChange(auctions, latest.date, 365)} same={copy.same} />
              <div className="pepper-change"><span>{copy.week}</span><strong>{rupees(week.average)}</strong></div></div>
            <YearRange months={months} price={latest.average} format={rupees} language={language} />
          </div>
        </div>
        {months.length > 12 && highest && <HistoryPanel id="cardamom-history" hint={copy.historyHint} description={copy.chart} series={[{ name: copy.board, months }]} value={(price) => price} language={language}
          note={{ month: highest[0], text: copy.record(months[0][0].slice(0, 4), `${monthText(highest[0], language)}, ${rupees(highest[1])}`) }} />}
        {days.length > 4 && <div className="pepper-basis cardamom-basis"><h3>{copy.recent}</h3>
          <ul>{days.slice(1, 5).map((day) => <li key={day.date}><div><span>{shortDate(day.date, language)}</span><strong>{rupees(day.average)}</strong><time dateTime={day.date}>{copy.soldShort(count(day.sold))}</time></div></li>)}</ul></div>}
      </section>

      <div id={sectionId("check")}><CardamomTools week={week} /></div>
      <RecentAuctions auctions={auctions} days={days} newest={latest.date} language={language} />
      {hub && <div id={sectionId("years")} className="pepper-flow">
        <div className="pepper-record">
          {beside.length > 1 && <ThenNow data={{ month: beside[0][0], towns: beside }} title={acrossYears ? copy.besideTitleAcross : copy.besideTitle} labels={acrossYears ? copy.besideLabels : undefined} hint={copy.besideHint} format={rupees} nameOf={(month) => `${names[Number(month.slice(5)) - 1]}${acrossYears ? ` ${month.slice(0, 4)}` : ""}`} note={beside[0][0] === today.slice(0, 7) ? `${copy.besideNote} ${copy.besideRunning}` : copy.besideNote} />}
          <YearAverages id="cardamom-years" months={months} caption={copy.yearCaption} format={rupees} language={language} today={today} /></div>
        {top > 0 && <BarList id="cardamom-volume" title={copy.volume} caption={copy.volumeHint} rows={volume.flatMap((value, index) => value === null ? [] : [{ key: names[index], label: names[index], share: value / top, value: copy.tonnes(count(value)), current: index + 1 === Number(today.slice(5, 7)) }])} />}
        {season && <p className="pepper-season">{season[language]}</p>}</div>}
      <nav className="home-actions" aria-label={copy.more}>
        {([["sell-or-wait", copy.sell, copy.sellLead], ["compare", copy.compare, copy.compareLead], ["prices", copy.prices, copy.pricesLead]] as const).map(([path, title, lead]) => <Link key={path} to={`${CARDAMOM_PATH}/${path}`}><strong>{title}</strong><span>{lead}</span><ArrowRight size={18} aria-hidden="true" /></Link>)}
        <Link to={CARDAMOM_GUIDE_PATH}><strong>{copy.guide}</strong><span>{copy.guideLead}</span><ArrowRight size={18} aria-hidden="true" /></Link></nav>
    </div>}
    <AboutPrices language={language} />
    <PageFaq path={CARDAMOM_PATH} />
  </div>;
}

/** Each auctioneer's average, fairly: beside the others' in the same weeks, since they sell on different days. */
export function CardamomComparePage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { auctions, pending, failed, retry } = useCardamom(calendarTodayIST());
  const newest = auctions[0]?.date;
  const from = newest ? daysBefore(newest, COMPARE_DAYS - 1) : "";
  const records = useMemo(() => newest ? auctioneerRecords(auctions, from, newest) : [], [auctions, newest, from]);
  const sold = records.reduce((sum, item) => sum + item.sold, 0), all = sold ? records.reduce((sum, item) => sum + item.average * item.sold, 0) / sold : 0;
  const places = records.map((item): ComparePlace => ({ key: item.auctioneer, name: auctioneerName(item.auctioneer), price: item.average, minimum: item.minimum, maximum: item.maximum,
    detail: `${copy.placeDetail(item.auctions, count(item.sold))}${item.gap === null ? "" : ` · ${copy.fairGap(signedShare(item.gap))}`}` }));
  // The two that sold most lead, so the first chart is the bulk of the market.
  const first = [...records].sort((a, b) => b.sold - a.sold).slice(0, 2).map((item) => item.auctioneer);
  return <div className="page-stack home pepper crop-page" lang={language}>
    <section className="home-heading"><h1>{copy.compareTitle}</h1><p>{copy.compareIntro(COMPARE_DAYS)}</p></section>
    {pending || failed || !places.length ? <PageState pending={pending} retry={retry} language={language} />
      : <CropCompare places={places} reference={{ name: copy.all, price: all }} first={first} queryKey="cardamom-auctioneer" language={language}
        loadMonths={async (key) => (await readJson<Record<string, [string, number][]>>(CARDAMOM_AUCTIONEERS_FILE))?.[key] ?? null}
        words={{ add: copy.addAuctioneer, chosen: copy.chosen, chartHint: copy.compareHint, chartLabel: copy.compareChart, rankHint: copy.rankHint(COMPARE_DAYS) }} />}
    <AboutPrices language={language} />
  </div>;
}

/** Every auction since 2015. */
export function CardamomPricesPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { hub, hubPending, auctions, liveFrom, pending, failed, retry } = useCardamom(calendarTodayIST());
  const years: [number, number] | null = hub ? [hub.years[0], Math.max(hub.years[1], Number(auctions[0]?.date.slice(0, 4) ?? 0))] : null;
  const load = async (year: number): Promise<PriceRecord[] | null> => {
    const file = await readJson<AuctionTuple[]>(cardamomYearFile(year)), live = auctions.filter((item) => item.date >= liveFrom);
    if (!file && !live.some((item) => item.date.startsWith(`${year}`))) return null;
    return mergeAuctions((file ?? []).map(fromAuctionTuple), live, liveFrom).filter((item) => item.date.startsWith(`${year}`)).map((item) => ({ key: String(item.id), date: item.date, place: item.auctioneer, name: auctioneerName(item.auctioneer),
      detail: copy.lotsOf(count(item.lots)), detailValue: item.lots, minimum: item.minimum, price: item.average, maximum: item.maximum, quantity: item.sold }));
  };
  return <div className="page-stack home pepper crop-page" lang={language}>
    <section className="home-heading"><h1>{copy.pricesTitle}</h1><p>{copy.pricesIntro}</p></section>
    {pending || failed || !years ? <PageState pending={pending || hubPending} retry={retry} language={language} />
      : <CropPrices years={years} loadYear={load} queryKey={`cardamom-year-${language}-${auctions[0]?.id ?? 0}`} csvName="cardamom-auctions" language={language}
        words={{ place: copy.auctioneer, allPlaces: copy.allAuctioneers, price: copy.average, detail: copy.lots, quantity: copy.soldKg, chart: copy.pricesChart }} />}
    {hub && <YearAverages id="cardamom-prices-years" months={hub.months.map(([month, price]): [string, number] => [month, price])} caption={copy.yearCaption} format={rupees} language={language} today={calendarTodayIST()} />}
    <AboutPrices language={language} />
    <PageFaq path={`${CARDAMOM_PATH}/prices`} />
  </div>;
}

/** The sell-or-wait page on the auctions' own monthly prices. It counts in quintals, so a kilo's price goes in times 100. */
export function CardamomSellPage() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { hub, hubPending, retry } = useCardamom(calendarTodayIST());
  const months = useMemo(() => (hub as CardamomHub | null)?.months.map(([month, price]): [string, number] => [month, price * 100]) ?? null, [hub]);
  return <SellOrHoldPage crop={{ path: `${CARDAMOM_PATH}/sell-or-wait`, name: copy.cropName, months, seasonPoints: months ? detrended(months) : [], pending: hubPending, retry, format: (perQuintal) => rupees(perQuintal / 100), latest: copy.sellLatest, note: copy.sellNote, source: copy.sellSource }} />;
}
