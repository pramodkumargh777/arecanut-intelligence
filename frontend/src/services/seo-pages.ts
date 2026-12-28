/**
 * What search engines are told about each public page: a title and a description in both languages. The build writes
 * one HTML file per page from this (vite.config.ts), and the app keeps the tab title and description in step as a
 * visitor moves between pages (AppShell). Plain data only, so the build can import it without the app.
 *
 * Kannada titles carry the English search phrase too, because the Kannada page is what a crawler sees first and growers
 * search in both scripts ("ಅಡಿಕೆ ಧಾರಣೆ", "adike rate", "arecanut price"). Name only sources and places the page shows.
 */
import { isFreshSearchTown } from "./freshArecanut";
import { VARIETIES, type GrowerVariety } from "./varieties";
import { COOPERATIVE_NAMES, COOPERATIVE_ORDER, MARKETS_PATH, marketFromPath, marketPath, type MarketPlace } from "./markets";
import { GUIDE_PATH, VARIETY_HUB_PATH } from "./guides";
import { CARDAMOM_GUIDE_PATH, CARDAMOM_PATH } from "./cardamom";
import { PEPPER_GUIDE_PATH, PEPPER_PATH, PEPPER_TOWNS_PATH, pepperPlaceFromPath, pepperTownPath, type PepperPlace } from "./pepper";

export type SeoText = { title: string; description: string };
export type SeoPage = { path: string; label: { kn: string; en: string }; kn: SeoText; en: SeoText;
  /** Opens normally, but is kept out of search results and the sitemap. */
  noindex?: boolean };

export const SEO_PAGES: SeoPage[] = [
  {
    path: "/", label: { kn: "ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ", en: "Arecanut price today" },
    kn: {
      title: "ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ · Arecanut price today | ಅಡಿಕೆ ನಾಡಿ",
      description: "ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ: ಶಿವಮೊಗ್ಗ, ಶಿರಸಿ ಸೇರಿ ಮ್ಯಾಮ್ಕೋಸ್, ಟಿಎಸ್‌ಎಸ್, ಟಿಎಂಎಸ್ ಮತ್ತು ಎಪಿಎಂಸಿ ದರಗಳು. ರಾಶಿ, ಚಾಲಿ, ಬೆಟ್ಟೆ ದರ ದಿನಾಂಕದೊಂದಿಗೆ.",
    },
    en: {
      title: "Arecanut price today: MAMCOS, TSS and APMC rates | Areca Pulse",
      description: "Today's arecanut (adike, supari) rates in Karnataka: MAMCOS Shivamogga, Sagara and Thirthahalli, TSS Sirsi, Siddapur and Yellapur, TMS Sirsi, and APMC prices. Rashi, Chali, Bette and more, each with its date and source.",
    },
  },
  {
    path: "/prices", label: { kn: "ಅಡಿಕೆ ಮಾರುಕಟ್ಟೆ ದರಗಳು", en: "Arecanut market rates" },
    kn: {
      // Search Console (4 Dec 2026): this page was shown 1,351 times for "adike rate today"-type searches, but its
      // title said neither "today" nor "rate". The build dates it like the home page.
      title: "ಅಡಿಕೆ ರೇಟ್ ಇಂದು · Adike rate today by market and variety",
      description: "ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ: ಮ್ಯಾಮ್ಕೋಸ್, ಟಿಎಸ್‌ಎಸ್, ಟಮ್ಕೋಸ್ ಮತ್ತು ಎಪಿಎಂಸಿ ದರಗಳು, ಮಾರುಕಟ್ಟೆ ಮತ್ತು ತಳಿವಾರು: ಕನಿಷ್ಠ, ಗರಿಷ್ಠ, ಸರಾಸರಿ.",
    },
    en: {
      title: "Adike rate today: arecanut prices by market and variety | Areca Pulse",
      description: "Search arecanut rates by market and variety across MAMCOS, TSS, TMS Sirsi, TUMCOS and APMC (AGMARKNET) markets in Karnataka, with minimum, maximum and average price per quintal.",
    },
  },
  {
    path: "/analytics", label: { kn: "ಅಡಿಕೆ ದರ ಪ್ರವೃತ್ತಿ", en: "Arecanut price trend" },
    kn: {
      title: "ಅಡಿಕೆ ದರ ಪ್ರವೃತ್ತಿ · Arecanut price trend | ಅಡಿಕೆ ನಾಡಿ",
      description: "ಅಡಿಕೆ ದರದ ಏರಿಳಿತದ ಚಾರ್ಟ್‌ಗಳು: ರಾಶಿ, ಚಾಲಿ ಮತ್ತು ಇತರ ತಳಿಗಳ ದರ ಕಳೆದ ತಿಂಗಳುಗಳಲ್ಲಿ ಹೇಗೆ ಬದಲಾಗಿದೆ ಎಂದು ನೋಡಿ.",
    },
    en: {
      title: "Arecanut price trend charts | Areca Pulse",
      description: "Arecanut price trend charts for Rashi, Chali and other varieties: how cooperative and APMC prices in Karnataka have moved over recent months.",
    },
  },
  {
    path: "/compare", label: { kn: "ಅಡಿಕೆ ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ", en: "Compare arecanut markets" },
    kn: {
      title: "ಅಡಿಕೆ ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ · Compare arecanut markets | ಅಡಿಕೆ ನಾಡಿ",
      description: "ಒಂದೇ ದಿನ, ಒಂದೇ ತಳಿಗೆ ಯಾವ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಅಡಿಕೆ ದರ ಹೆಚ್ಚು ಎಂದು ಹೋಲಿಸಿ ನೋಡಿ.",
    },
    en: {
      title: "Compare arecanut prices across markets | Areca Pulse",
      description: "Compare arecanut prices for one variety on the same date across Karnataka markets, to see where the rate is highest.",
    },
  },
  {
    path: "/sell-or-hold", label: { kn: "ಅಡಿಕೆ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", en: "Sell or hold arecanut" },
    kn: {
      title: "ಅಡಿಕೆ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ? · Sell or hold arecanut | ಅಡಿಕೆ ನಾಡಿ",
      description: "ಅಡಿಕೆಯನ್ನು ಈಗ ಮಾರಬೇಕೇ ಅಥವಾ ಕಾಯಬೇಕೇ? ಹಿಂದಿನ ವರ್ಷಗಳಲ್ಲಿ ಈ ತಿಂಗಳ ನಂತರ ದರ ಏನಾಯಿತು ಮತ್ತು ಕಾಯುವುದರಿಂದ ಲಾಭವಾಯಿತೇ ಎಂದು ನೋಡಿ.",
    },
    en: {
      title: "Sell arecanut now or wait? Past-year outcomes | Areca Pulse",
      description: "Should you sell arecanut now or hold? See what the price did after this month in past years, and how often waiting covered its cost.",
    },
  },
  {
    path: "/assistant", label: { kn: "ಅಡಿಕೆ ಪ್ರಶ್ನೆ ಕೇಳಿ", en: "Ask about arecanut" },
    kn: {
      title: "ಅಡಿಕೆ ಪ್ರಶ್ನೆ ಕೇಳಿ · Ask about arecanut prices | ಅಡಿಕೆ ನಾಡಿ",
      description: "ಅಡಿಕೆ ದರ, ಮಾರುಕಟ್ಟೆ, ಹವಾಮಾನ ಅಥವಾ ಬೆಳೆ ಆರೈಕೆಯ ಬಗ್ಗೆ ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಕೇಳಿ. ಪ್ರತಿ ಸಂಖ್ಯೆಗೂ ಮೂಲ ತೋರಿಸಲಾಗುತ್ತದೆ.",
    },
    en: {
      title: "Ask about arecanut prices, markets and crop care | Areca Pulse",
      description: "Ask about arecanut prices, markets, weather or crop care in Kannada or English. Every number in an answer is shown with its source.",
    },
  },
  {
    path: "/monthly-trends", label: { kn: "ಅಡಿಕೆ ತಿಂಗಳ ದರ", en: "Monthly arecanut prices" },
    kn: {
      title: "ಅಡಿಕೆ ತಿಂಗಳ ದರ · Monthly arecanut prices | ಅಡಿಕೆ ನಾಡಿ",
      description: "ಕರ್ನಾಟಕದ ತಿಂಗಳ ಸರಾಸರಿ ಅಡಿಕೆ ದರ, ತಳಿವಾರು: ವರ್ಷಗಳ ಏರಿಳಿತ, ಗರಿಷ್ಠ, ಕನಿಷ್ಠ ಮತ್ತು ಋತುಮಾನದ ಮಾದರಿ.",
    },
    en: {
      title: "Monthly arecanut prices in Karnataka by variety | Areca Pulse",
      description: "Karnataka monthly average arecanut prices by variety over the years: highs, lows, year-on-year change and the seasonal pattern.",
    },
  },
  {
    path: "/forecasts", label: { kn: "ಅಡಿಕೆ ದರ ಮುನ್ನೋಟ", en: "Arecanut price outlook" },
    kn: {
      title: "ಅಡಿಕೆ ದರ ಮುನ್ನೋಟ · Arecanut price outlook | ಅಡಿಕೆ ನಾಡಿ",
      description: "ಮುಂದಿನ ತಿಂಗಳ ಅಡಿಕೆ ದರದ ಸಂಭವನೀಯ ವ್ಯಾಪ್ತಿ. ಇದು ಪ್ರಾಯೋಗಿಕ ಅಂದಾಜು, ಸಲಹೆಯಲ್ಲ.",
    },
    en: {
      title: "Arecanut price outlook for next month | Areca Pulse",
      description: "The likely range for next month's arecanut price in Karnataka. An experimental estimate with its tested accuracy, not advice.",
    },
  },
  {
    path: "/overview", label: { kn: "ಅಡಿಕೆ ಮಾರುಕಟ್ಟೆ ಸಮಗ್ರ ನೋಟ", en: "Arecanut market overview" },
    kn: { title: "ಅಡಿಕೆ ಮಾರುಕಟ್ಟೆ ಸಮಗ್ರ ನೋಟ · Arecanut market overview | ಅಡಿಕೆ ನಾಡಿ", description: "ಅಡಿಕೆ ಮಾರುಕಟ್ಟೆಯ ಒಂದು ನೋಟ: ಉಲ್ಲೇಖ ದರ, ವರದಿ ಮಾಡಿದ ಮಾರುಕಟ್ಟೆಗಳು, ಗರಿಷ್ಠ ಮತ್ತು ಕನಿಷ್ಠ ದರ." },
    en: { title: "Arecanut market overview for Karnataka | Areca Pulse", description: "The Karnataka arecanut market at a glance: reference price, reporting markets, and the highest and lowest quotes." },
  },
  {
    path: "/supply", label: { kn: "ಅಡಿಕೆ ಆವಕ ಮತ್ತು ಹವಾಮಾನ", en: "Arecanut arrivals and weather" },
    kn: { title: "ಅಡಿಕೆ ಆವಕ ಮತ್ತು ಹವಾಮಾನ · Arecanut arrivals and weather | ಅಡಿಕೆ ನಾಡಿ", description: "ಮಾರುಕಟ್ಟೆಗೆ ಅಡಿಕೆ ಆವಕ, ಉತ್ಪಾದನೆ ಮತ್ತು ಬೆಳೆ ಪ್ರದೇಶದ ಹವಾಮಾನ." },
    en: { title: "Arecanut arrivals, production and weather | Areca Pulse", description: "Arecanut market arrivals, production and weather in the growing region of Karnataka." },
  },
  {
    path: "/decision-tools", label: { kn: "ಅಡಿಕೆ ಲೆಕ್ಕಾಚಾರ", en: "Arecanut calculator" },
    kn: { title: "ಅಡಿಕೆ ಲೆಕ್ಕಾಚಾರ ಸಾಧನ · Arecanut sell or store calculator | ಅಡಿಕೆ ನಾಡಿ", description: "ಅಡಿಕೆ ಈಗ ಮಾರಿದರೆ ಮತ್ತು ಸಂಗ್ರಹಿಸಿ ನಂತರ ಮಾರಿದರೆ ಸಿಗುವ ಮೊತ್ತವನ್ನು ನಿಮ್ಮದೇ ಖರ್ಚುಗಳೊಂದಿಗೆ ಲೆಕ್ಕ ಹಾಕಿ." },
    en: { title: "Arecanut sell or store calculator | Areca Pulse", description: "Work out what you get from selling arecanut now against storing and selling later, using your own costs." },
  },
  {
    path: "/forecasts/evaluation", label: { kn: "ಮುನ್ಸೂಚನೆ ಪರಿಶೀಲನೆ", en: "Forecast accuracy" },
    kn: { title: "ಅಡಿಕೆ ದರ ಅಂದಾಜಿನ ಪರಿಶೀಲನೆ · Forecast accuracy | ಅಡಿಕೆ ನಾಡಿ", description: "ಅಡಿಕೆ ದರದ ಅಂದಾಜುಗಳು ಹಿಂದೆ ಎಷ್ಟು ನಿಖರವಾಗಿದ್ದವು ಎಂಬ ಪರೀಕ್ಷೆಯ ಫಲಿತಾಂಶ." },
    en: { title: "How accurate are the arecanut price forecasts? | Areca Pulse", description: "Back-test results showing how accurate the arecanut price estimates have been." },
  },
  {
    path: "/intelligence/news", label: { kn: "ಅಡಿಕೆ ಸುದ್ದಿ", en: "Arecanut news" },
    kn: { title: "ಅಡಿಕೆ ಸುದ್ದಿ · Arecanut news | ಅಡಿಕೆ ನಾಡಿ", description: "ಅಡಿಕೆ ಬೆಳೆಗಾರರಿಗೆ ಸಂಬಂಧಿಸಿದ ಅಧಿಕೃತ ಪ್ರಕಟಣೆಗಳು ಮತ್ತು ಸುದ್ದಿ, ಮೂಲದ ಲಿಂಕ್‌ನೊಂದಿಗೆ." },
    en: { title: "Arecanut news and official releases | Areca Pulse", description: "Official releases and news that matter to arecanut growers, each linked to its source." },
  },
  {
    path: "/intelligence/policy", label: { kn: "ಅಡಿಕೆ ನೀತಿ", en: "Arecanut policy" },
    kn: { title: "ಅಡಿಕೆ ನೀತಿ ಮತ್ತು ಆಮದು ನಿಯಮ · Arecanut policy | ಅಡಿಕೆ ನಾಡಿ", description: "ಅಡಿಕೆ ಆಮದು ದರ, ತೆರಿಗೆ ಮತ್ತು ಸರ್ಕಾರದ ನೀತಿ ಬದಲಾವಣೆಗಳು, ಅಧಿಕೃತ ಮೂಲಗಳಿಂದ." },
    en: { title: "Arecanut policy: import price and tax rules | Areca Pulse", description: "Arecanut import price, tax and government policy changes, from official sources." },
  },
  {
    path: "/intelligence/trade", label: { kn: "ಅಡಿಕೆ ಆಮದು ಮತ್ತು ರಫ್ತು", en: "Arecanut imports and exports" },
    kn: { title: "ಅಡಿಕೆ ಆಮದು ಮತ್ತು ರಫ್ತು · Arecanut imports and exports | ಅಡಿಕೆ ನಾಡಿ", description: "ಭಾರತದ ಅಡಿಕೆ ಆಮದು ಮತ್ತು ರಫ್ತು ಅಂಕಿಅಂಶಗಳು, ಅಧಿಕೃತ ಮೂಲಗಳಿಂದ." },
    en: { title: "Arecanut imports and exports of India | Areca Pulse", description: "India's arecanut import and export figures, from official sources." },
  },
  {
    path: "/intelligence/production", label: { kn: "ಅಡಿಕೆ ಉತ್ಪಾದನೆ", en: "Arecanut production" },
    kn: { title: "ಅಡಿಕೆ ಉತ್ಪಾದನೆ ಮತ್ತು ಪ್ರದೇಶ · Arecanut production | ಅಡಿಕೆ ನಾಡಿ", description: "ಅಡಿಕೆ ಬೆಳೆ ಪ್ರದೇಶ ಮತ್ತು ಉತ್ಪಾದನೆಯ ಅಧಿಕೃತ ಅಂದಾಜುಗಳು." },
    en: { title: "Arecanut area and production estimates | Areca Pulse", description: "Official estimates of arecanut area and production." },
  },
  {
    path: "/intelligence/weather", label: { kn: "ಅಡಿಕೆ ಬೆಳೆಗಾರರಿಗೆ ಹವಾಮಾನ", en: "Weather for arecanut growers" },
    kn: { title: "ಶಿರಸಿ ಹವಾಮಾನ · Weather for arecanut growers | ಅಡಿಕೆ ನಾಡಿ", description: "ಅಡಿಕೆ ಬೆಳೆಗಾರರಿಗೆ ಶಿರಸಿ ಭಾಗದ ಮಳೆ, ಉಷ್ಣಾಂಶ ಮತ್ತು ತೇವಾಂಶದ ಮುನ್ಸೂಚನೆ." },
    en: { title: "Sirsi weather forecast for arecanut growers | Areca Pulse", description: "Rain, temperature and humidity forecast for the Sirsi region, for arecanut growers." },
  },
  {
    path: "/intelligence/quality", label: { kn: "ಅಡಿಕೆ ಗುಣಮಟ್ಟ", en: "Arecanut quality" },
    kn: { title: "ಅಡಿಕೆ ಗುಣಮಟ್ಟ ಪರೀಕ್ಷೆ · Arecanut quality | ಅಡಿಕೆ ನಾಡಿ", description: "ಅಡಿಕೆ ಗುಣಮಟ್ಟ ಪರೀಕ್ಷೆಯ ದಾಖಲೆಗಳು." },
    en: { title: "Arecanut quality inspection records | Areca Pulse", description: "Arecanut quality inspection records." },
  },
  {
    path: VARIETY_HUB_PATH, label: { kn: "ಅಡಿಕೆ ತಳಿಗಳು ಮತ್ತು ದರ್ಜೆಗಳು", en: "Arecanut varieties and grades" },
    kn: { title: "ಅಡಿಕೆ ತಳಿಗಳು ಮತ್ತು ದರ್ಜೆಗಳು · Arecanut grades explained | ಅಡಿಕೆ ನಾಡಿ",
      description: "ರಾಶಿ, ಚಾಲಿ, ಬೆಟ್ಟೆ, ಆಪಿ, ಬಿಳೆಗೋಟು, ಸಿಪ್ಪೆಗೋಟು ಮತ್ತು ಇತರ ಅಡಿಕೆ ದರ್ಜೆಗಳು: ಪ್ರತಿಯೊಂದರ ವಿವರ ಮತ್ತು ಇಂದಿನ ಧಾರಣೆ." },
    en: { title: "Arecanut varieties and grades explained | Areca Pulse",
      description: "Every arecanut grade the cooperatives publish, from Rashi and Chali to Bette, Api, Bilegotu and Sippegotu: what each is, with today's rate." },
  },
  {
    path: GUIDE_PATH, label: { kn: "ರಾಶಿ ಮತ್ತು ಚಾಲಿ ವ್ಯತ್ಯಾಸ", en: "Rashi vs Chali" },
    kn: { title: "ರಾಶಿ ಮತ್ತು ಚಾಲಿ ಅಡಿಕೆ ವ್ಯತ್ಯಾಸ · Rashi vs Chali arecanut | ಅಡಿಕೆ ನಾಡಿ",
      description: "ರಾಶಿ (ಕೆಂಪು) ಮತ್ತು ಚಾಲಿ (ಬಿಳಿ) ಅಡಿಕೆ ಹೇಗೆ ತಯಾರಾಗುತ್ತವೆ, ಅವುಗಳ ದರ್ಜೆಗಳು ಮತ್ತು ಎಲ್ಲಿಗೆ ಹೋಗುತ್ತವೆ, ಟಿಎಸ್‌ಎಸ್ ಪ್ರಕಟಣೆಗಳ ಆಧಾರದಲ್ಲಿ." },
    en: { title: "Rashi vs Chali arecanut: how they differ | Areca Pulse",
      description: "How red (Rashi) and white (Chali) arecanut are made, their grades and where each goes, based on TSS Sirsi's published pages." },
  },
  {
    path: PEPPER_PATH, label: { kn: "ಕಾಳುಮೆಣಸು ಧಾರಣೆ", en: "Black pepper price" },
    kn: { title: "ಕಾಳುಮೆಣಸು ಬೆಲೆ ಇಂದು · Black pepper price today Karnataka",
      description: "ಇಂದಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ: ಶಿರಸಿ, ಸಾಗರ, ಕೊಡಗು, ಸಕಲೇಶಪುರ ಎಪಿಎಂಸಿ, TSS, TMS ಮತ್ತು ಹಸಿ ಕಾಳುಮೆಣಸು ದರ." },
    en: { title: "Black pepper price today in Karnataka: Sirsi, Kodagu, Sakleshpur | Areca Pulse",
      description: "Today's black pepper (kalu menasu) price per kg in Karnataka: a dependable reference price, every APMC's latest rate, TSS, TMS and TUMCOS rates, raw pepper, and a check for the price a trader offers you." },
  },
  {
    path: PEPPER_TOWNS_PATH, label: { kn: "ಊರಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ", en: "Black pepper rates by town" },
    kn: { title: "ಊರಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ · Black pepper rates by town",
      description: "ಶಿರಸಿ, ಸಾಗರ, ಕೊಪ್ಪ, ಮಡಿಕೇರಿ, ಸಕಲೇಶಪುರ, ಪುತ್ತೂರು ಸೇರಿ 30 ಕ್ಕೂ ಹೆಚ್ಚು ಊರುಗಳ ಇತ್ತೀಚಿನ ಕಾಳುಮೆಣಸು ಎಪಿಎಂಸಿ ದರ, ಜಿಲ್ಲೆವಾರು." },
    en: { title: "Black pepper rates by town in Karnataka | Areca Pulse",
      description: "The latest black pepper price at over 30 Karnataka APMCs, district by district: Sirsi, Sagara, Koppa, Madikeri, Sakleshpur, Puttur and more." },
  },
  {
    path: `${PEPPER_PATH}/compare`, label: { kn: "ಕಾಳುಮೆಣಸು ಊರುಗಳ ಹೋಲಿಕೆ", en: "Compare black pepper prices" },
    kn: { title: "ಕಾಳುಮೆಣಸು ಧಾರಣೆ ಹೋಲಿಕೆ · Compare black pepper prices",
      description: "ನಾಲ್ಕು ಊರುಗಳ ಕಾಳುಮೆಣಸು ಧಾರಣೆ ಪಕ್ಕಪಕ್ಕದಲ್ಲಿ, 2002 ರಿಂದ ಚಾರ್ಟ್ ಸಹಿತ. ನಿಮ್ಮ ಪ್ರಮಾಣಕ್ಕೆ ವ್ಯತ್ಯಾಸ ಎಷ್ಟು ಹಣ ಎಂದು ನೋಡಿ." },
    en: { title: "Compare black pepper prices between towns | Areca Pulse",
      description: "Put up to four Karnataka towns' black pepper prices side by side, with a chart back to 2002, and see what the difference is worth on your quantity." },
  },
  {
    path: `${PEPPER_PATH}/prices`, label: { kn: "ಎಲ್ಲ ಕಾಳುಮೆಣಸು ದರಗಳು", en: "Explore black pepper prices" },
    kn: { title: "ಕಾಳುಮೆಣಸು ದರ ಇತಿಹಾಸ · Black pepper price history, chart",
      description: "ಕಳೆದ 10 ವರ್ಷ ಮತ್ತು 2002 ರಿಂದ ಕಾಳುಮೆಣಸು ದರ: ವರ್ಷದ ಸರಾಸರಿ, ಚಾರ್ಟ್, ಪ್ರತಿ ಎಪಿಎಂಸಿ ವರದಿ, CSV ಸಹಿತ." },
    en: { title: "Black pepper price history and chart since 2002 | Areca Pulse",
      description: "Black pepper price history in Karnataka: yearly averages for the last 10 years and back to 2002, a chart, every APMC report and a CSV download." },
  },
  {
    path: `${PEPPER_PATH}/sell-or-wait`, label: { kn: "ಕಾಳುಮೆಣಸು: ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", en: "Black pepper: sell or wait" },
    kn: { title: "ಕಾಳುಮೆಣಸು ಈಗ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ? · Sell pepper now or wait",
      description: "ಈ ತಿಂಗಳ ನಂತರ ಕಾಳುಮೆಣಸು ದರ ಹಿಂದಿನ 20 ಕ್ಕೂ ಹೆಚ್ಚು ವರ್ಷಗಳಲ್ಲಿ ಏನಾಯಿತು, ಬಡ್ಡಿ ಮತ್ತು ಸಂಗ್ರಹ ಖರ್ಚು ಸರಿದೂಗಿತೇ ಎಂದು ನೋಡಿ." },
    en: { title: "Sell black pepper now or wait? What past years show | Areca Pulse",
      description: "What the black pepper price did after this month in each year since 2002, and how often waiting covered interest and storage. A record, not a forecast." },
  },
  {
    path: PEPPER_GUIDE_PATH, label: { kn: "ಕಾಳುಮೆಣಸು: ಕೊಯ್ಲು, ಒಣಗಿಸುವುದು, ದರ್ಜೆ", en: "Black pepper: harvest, drying and grades" },
    kn: { title: "ಕಾಳುಮೆಣಸು ಕೊಯ್ಲು, ಒಣಗಿಸುವುದು · Black pepper drying and grades",
      description: "ಕಾಳುಮೆಣಸು ಯಾವಾಗ ಕೊಯ್ಯಬೇಕು, ಹೇಗೆ ಒಣಗಿಸಬೇಕು, ತೇವಾಂಶ ಮತ್ತು ಲೀಟರ್ ತೂಕ ಎಷ್ಟಿರಬೇಕು, ಗಾರ್ಬಲ್ಡ್ ಎಂದರೇನು: ಅಧಿಕೃತ ಮೂಲಗಳಿಂದ." },
    en: { title: "Black pepper drying, moisture, litre weight and grades | Areca Pulse",
      description: "When to harvest black pepper, how to dry it, the moisture and litre weight buyers check, and what garbled, TGEB and TGSEB mean, from ICAR-IISR and AGMARK." },
  },
  {
    path: CARDAMOM_PATH, label: { kn: "ಏಲಕ್ಕಿ ಧಾರಣೆ", en: "Cardamom price" },
    kn: { title: "ಏಲಕ್ಕಿ ಬೆಲೆ ಇಂದು · Cardamom (elakki) price today per kg",
      description: "ಇಂದಿನ ಏಲಕ್ಕಿ ಧಾರಣೆ: ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್ ಹರಾಜಿನ ಸರಾಸರಿ, ಕನಿಷ್ಠ, ಗರಿಷ್ಠ ದರ, 2015 ರಿಂದ ಇತಿಹಾಸ, ಮತ್ತು ವ್ಯಾಪಾರಿ ಹೇಳಿದ ಬೆಲೆ ಸರಿಯೇ ಎಂಬ ಲೆಕ್ಕ." },
    en: { title: "Cardamom price today per kg: Spices Board auction | Areca Pulse",
      description: "Today's small cardamom (elakki) auction price per kg from the Spices Board: average, lowest and highest lot, history since 2015, and a check on a trader's offer." },
  },
  {
    path: `${CARDAMOM_PATH}/compare`, label: { kn: "ಏಲಕ್ಕಿ ಹರಾಜುಗಳ ಹೋಲಿಕೆ", en: "Compare cardamom auctions" },
    kn: { title: "ಏಲಕ್ಕಿ ಹರಾಜುಗಳ ಹೋಲಿಕೆ · Compare cardamom auctions",
      description: "ಯಾವ ಹರಾಜುದಾರರ ಏಲಕ್ಕಿ ಹರಾಜಿನಲ್ಲಿ ಎಷ್ಟು ಸರಾಸರಿ ದರ: ಕಳೆದ 90 ದಿನಗಳ ಹೋಲಿಕೆ, ಒಂದೇ ವಾರದ ಹರಾಜುಗಳೊಂದಿಗೆ." },
    en: { title: "Compare cardamom auctioneers' prices | Areca Pulse",
      description: "What each licensed auctioneer's cardamom sales averaged over 90 days, measured against every auction of the same weeks, with charts since 2015." },
  },
  {
    path: `${CARDAMOM_PATH}/prices`, label: { kn: "ಎಲ್ಲ ಏಲಕ್ಕಿ ಹರಾಜುಗಳು", en: "Every cardamom auction" },
    kn: { title: "ಏಲಕ್ಕಿ ದರ ಇತಿಹಾಸ · Cardamom price history, 10-year chart",
      description: "ಕಳೆದ 10 ವರ್ಷಗಳ ಏಲಕ್ಕಿ ದರ: ವರ್ಷದ ಸರಾಸರಿ, ಚಾರ್ಟ್, 2015 ರಿಂದ ಸ್ಪೈಸಸ್ ಬೋರ್ಡ್‌ನ ಪ್ರತಿ ಹರಾಜು, CSV ಸಹಿತ." },
    en: { title: "Cardamom price history and 10-year chart | Areca Pulse",
      description: "Cardamom price history: yearly averages for the last 10 years, a chart, and every Spices Board auction since 2015 with its lowest, highest and average price. CSV download." },
  },
  {
    path: `${CARDAMOM_PATH}/sell-or-wait`, label: { kn: "ಏಲಕ್ಕಿ: ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", en: "Cardamom: sell or wait" },
    kn: { title: "ಏಲಕ್ಕಿ ಈಗ ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ? · Sell cardamom now or wait",
      description: "ಈ ತಿಂಗಳ ನಂತರ ಏಲಕ್ಕಿ ದರ 2015 ರಿಂದ ಪ್ರತಿ ವರ್ಷ ಏನಾಯಿತು, ಮತ್ತು ಕಾದದ್ದು ಬಡ್ಡಿ, ಸಂಗ್ರಹ ಖರ್ಚನ್ನು ಸರಿದೂಗಿಸಿತೇ ಎಂದು ನೋಡಿ." },
    en: { title: "Sell cardamom now or wait? What past years show | Areca Pulse",
      description: "What the cardamom auction price did after this month in each year since 2015, and how often waiting covered interest and storage. A record, not a forecast." },
  },
  {
    path: CARDAMOM_GUIDE_PATH, label: { kn: "ಏಲಕ್ಕಿ: ಕೊಯ್ಲು, ಒಣಗಿಸುವುದು, ದರ್ಜೆ", en: "Cardamom: harvest, curing and grades" },
    kn: { title: "ಏಲಕ್ಕಿ ಒಣಗಿಸುವುದು, ದರ್ಜೆ · Cardamom drying temperature, grades",
      description: "ಏಲಕ್ಕಿ ಯಾವಾಗ ಕೊಯ್ಯಬೇಕು, ಹಸಿರು ಬಣ್ಣ ಉಳಿಯುವಂತೆ ಎಷ್ಟು ಬಿಸಿಯಲ್ಲಿ ಒಣಗಿಸಬೇಕು, AGEB, AGB, AGS ಎಂದರೇನು: ಅಧಿಕೃತ ಮೂಲಗಳಿಂದ." },
    en: { title: "Cardamom drying temperature, time, sizes and grades | Areca Pulse",
      description: "When to pick cardamom, how to cure it so it stays green, what AGEB, AGB and AGS sizes mean, and how the e-auctions work, from ICAR-IISR and AGMARK." },
  },
];

export const cleanPath = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path || "/");

/** Each variety has its own address, so a search for "Rashi arecanut price" can land on that variety's rates. */
export const varietyPath = (key: string) => `/variety/${key}`;
export const varietyFromPath = (path: string) => {
  const clean = cleanPath(path);
  return clean.startsWith("/variety/") ? VARIETIES.find((variety) => varietyPath(variety.key) === clean) : undefined;
};

/** The main branch of each cooperative, for descriptions that must stay short enough for a results page. */
const SOURCE_MAIN_BRANCH = { mamcos: "ಮ್ಯಾಮ್ಕೋಸ್ ಶಿವಮೊಗ್ಗ", tss: "ಟಿಎಸ್‌ಎಸ್ ಶಿರಸಿ", tms: "ಟಿಎಂಎಸ್ ಶಿರಸಿ" };

const SOURCE_PLACES = {
  mamcos: { kn: "ಮ್ಯಾಮ್ಕೋಸ್ (ಶಿವಮೊಗ್ಗ, ಸಾಗರ, ತೀರ್ಥಹಳ್ಳಿ)", en: "MAMCOS (Shivamogga, Sagara, Thirthahalli)" },
  tss: { kn: "ಟಿಎಸ್‌ಎಸ್ (ಶಿರಸಿ, ಸಿದ್ದಾಪುರ, ಯಲ್ಲಾಪುರ)", en: "TSS (Sirsi, Siddapur, Yellapur)" },
  tms: { kn: "ಟಿಎಂಎಸ್ (ಶಿರಸಿ)", en: "TMS (Sirsi)" },
};

/** "A, B and C" in either language. */
const listOf = (items: string[], language: "kn" | "en") => items.length < 2 ? items.join("")
  : `${items.slice(0, -1).join(", ")}${language === "kn" ? " ಮತ್ತು " : " and "}${items.at(-1)}`;

/** "Rashi arecanut", but not "Fresh red arecanut arecanut": names that already say arecanut are left as they are. */
export const varietyNames = (variety: GrowerVariety) => ({
  kn: variety.kn.includes("ಅಡಿಕೆ") ? variety.kn : `${variety.kn} ಅಡಿಕೆ`,
  en: /areca/i.test(variety.en) ? variety.en : `${variety.en} arecanut`,
});

/**
 * Other names growers search a variety by (Search Console: "kempu adike rate today", "hasi adike rate today").
 * Red, boiled arecanut is "kempu adike" in Malnad, and undried green/raw nut is "hasi adike" (ಹಸಿ ಅಡಿಕೆ).
 */
export const VARIETY_SEARCH_NAMES: Record<string, { kn: string; en: string; leadEn?: boolean }> = {
  rashi: { kn: "ಕೆಂಪು ಅಡಿಕೆ", en: "Kempu adike" },
  "fresh-green": { kn: "ಹಸಿ ಅಡಿಕೆ", en: "Hasi adike", leadEn: true },
};

/** Common search slugs that redirect (301 + SPA) to the canonical variety page, just as /market/shimoga -> /market/shivamogga. */
const VARIETY_SLUG_ALIASES: Record<string, string> = {
  "hasi-adike": "fresh-green",
  "raw-arecanut": "fresh-green",
  "kempu-adike": "rashi",
  "bili-adike": "chali",
};

export function varietyBySlug(slug: string | undefined): GrowerVariety | undefined {
  const key = slug?.toLowerCase();
  if (!key) return undefined;
  const target = VARIETY_SLUG_ALIASES[key] ?? key;
  return VARIETIES.find((variety) => variety.key === target);
}

export const varietyRedirects = () =>
  Object.entries(VARIETY_SLUG_ALIASES).map(([alias, target]) => `${varietyPath(alias)} ${varietyPath(target)} 301`);

/**
 * A variety's page. `shown` names the cooperatives whose rates the written page carries, so its description never names
 * a source the page does not show; without it (the app), every source publishing the grade is named.
 */
export function varietySeo(variety: GrowerVariety, shown?: readonly string[]): SeoPage {
  const name = varietyNames(variety);
  // Growers search "chali adike rate today" and "hasi adike rate today", so titles carry both the grade and common trade alias.
  const adike = /areca/i.test(variety.en) ? variety.en : `${variety.en} adike`;
  const also = VARIETY_SEARCH_NAMES[variety.key];
  const knTitleName = also?.kn && variety.key === "fresh-green" ? `${name.kn} (${also.kn})` : name.kn;
  const enTitleName = also?.en
    ? also.leadEn
      ? `${also.en} (${variety.en.replace(/\s*areca(?:nut)?$/i, "")})`
      : `${variety.en} (${also.en})`
    : adike;
  // Array.isArray: pages are also built with VARIETIES.map(varietySeo), which passes an index here.
  const only = Array.isArray(shown) ? shown : undefined;
  const sources = (["mamcos", "tss", "tms"] as const).filter((source) => variety.labels[source]?.length && (!only || only.includes(source)));
  const where = (language: "kn" | "en") => listOf(sources.map((source) => SOURCE_PLACES[source][language]), language);
  return {
    path: varietyPath(variety.key), label: { kn: `${name.kn} ಧಾರಣೆ`, en: `${name.en} price` },
    // No "| ಅಡಿಕೆ ನಾಡಿ": Kannada letters are wide, and the brand is already in og:site_name.
    // Most searches say ರೇಟ್ ("ಸಿಪ್ಪೆ ಅಡಿಕೆ ರೇಟ್"; 73% of Search Console impressions, 4 Dec 2026), so the title does;
    // the description says ಧಾರಣೆ, so both words are on the page. The visible heading keeps ಧಾರಣೆ.
    kn: { title: `${knTitleName} ರೇಟ್ ಇಂದು · ${enTitleName} rate today`,
      description: `${name.kn}${also ? ` (${also.kn})` : ""} ಇಂದಿನ ಧಾರಣೆ: ${sources.map((source) => SOURCE_MAIN_BRANCH[source]).join(", ")} ಶಾಖೆವಾರು ದರ, ದಿನಾಂಕ ಮತ್ತು ಮೂಲದೊಂದಿಗೆ.` },
    en: { title: `${enTitleName} rate today: ${name.en} price at ${listOf(sources.map((source) => source.toUpperCase()), "en")} | Areca Pulse`,
      description: `Latest ${name.en}${also ? ` (${also.en.toLowerCase()})` : ""} rates per quintal at ${where("en")}, by branch, each with its date and source.` },
  };
}

/** The list of towns, linked from the footer and navigation; each town page links back to it. */
export const MARKETS_SEO: SeoPage = {
  path: MARKETS_PATH, label: { kn: "ಊರಿನ ಅಡಿಕೆ ಧಾರಣೆ", en: "Arecanut rates by town" },
  kn: { title: "ಊರಿನ ಅಡಿಕೆ ಧಾರಣೆ · Arecanut rates by town | ಅಡಿಕೆ ನಾಡಿ", description: "ಶಿವಮೊಗ್ಗ, ಶಿರಸಿ, ಪುತ್ತೂರು, ತುಮಕೂರು, ದಾವಣಗೆರೆ ಮತ್ತು ಇತರ ಊರುಗಳ ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ: ಸಹಕಾರಿ ಸಂಘ ಮತ್ತು ಎಪಿಎಂಸಿ ದರಗಳು, ದಿನಾಂಕದೊಂದಿಗೆ." },
  en: { title: "Arecanut rates by town: Shivamogga, Sirsi, Puttur and more | Areca Pulse", description: "Today's arecanut (adike) rates town by town: Shivamogga, Sirsi, Puttur, Tumakuru (Tumkur), Davanagere and more. Cooperative and APMC rates, each with its date." },
};

/** A town's black pepper page (/black-pepper/sirsi). */
export function pepperTownSeo(place: PepperPlace): SeoPage {
  const en = place.alias ? `${place.en} (${place.alias})` : place.en;
  // With an older spelling in the title, "pepper price" keeps it from being cut off in a results page.
  const crop = place.alias ? "pepper" : "black pepper";
  return {
    path: pepperTownPath(place.slug), noindex: place.history === "few" || undefined, label: { kn: `${place.kn} ಕಾಳುಮೆಣಸು ಧಾರಣೆ`, en: `${place.en} black pepper price` },
    kn: { title: `${place.kn} ಕಾಳುಮೆಣಸು ಬೆಲೆ ಇಂದು · ${en} ${crop} price`,
      description: `${place.kn} ಎಪಿಎಂಸಿ ಇಂದಿನ ಕಾಳುಮೆಣಸು ಧಾರಣೆ ಕೆ.ಜಿ.ಗೆ, ಉಲ್ಲೇಖ ದರಕ್ಕೆ ಹೋಲಿಕೆ${place.history ? "" : ", ವರ್ಷವಾರು ಇತಿಹಾಸ"}.` },
    en: { title: `${en} black pepper price today per kg | Areca Pulse`,
      description: `The latest black pepper (kalu menasu) price per kg at ${place.en} APMC, ${place.district.en}, ${place.history ? "and how it compares with Karnataka's reference price" : "how it compares with Karnataka's reference price, and its history year by year"}.` },
  };
}

/** The sources a town page shows, named as the page names them. */
function placeSources(place: MarketPlace, language: "kn" | "en") {
  const sources = COOPERATIVE_ORDER.filter((source) => place.branches[source]).map((source) => COOPERATIVE_NAMES[source][language]);
  return place.apmc ? [...sources, language === "kn" ? "ಎಪಿಎಂಸಿ" : "APMC"] : sources;
}

/** A grade a town page shows, as its search description names it. */
export type TownGrade = { kn: string; en: string };

/** Description text stops adding grade names before this length, so a results page shows it whole. */
const TOWN_DESCRIPTION_MAX = 130;

/**
 * A town's page. `grades` are the grades its written page shows, newest source first; the description names only those
 * (an audit found Bette named on a town page that had no Bette rate, 4 Dec 2026). Without them (the app), no grade is named.
 */
export function marketSeo(place: MarketPlace, shown?: readonly TownGrade[] | number): SeoPage {
  // Array.isArray: pages are also built with MARKET_PLACES.map(marketSeo), which passes an index here.
  const grades = Array.isArray(shown) ? shown : [];
  const join = (language: "kn" | "en") => placeSources(place, language).join(language === "kn" ? ", " : ", ");
  // The older English spelling many still search by ("today adike rate shimoga").
  const en = place.alias ? `${place.en} (${place.alias})` : place.en;
  // Searched with "ಹಸಿ ಅಡಿಕೆ" too. The description says whose fresh rate the page has, so nobody opens it expecting the town's own.
  const fresh = isFreshSearchTown(place);
  return {
    path: marketPath(place.slug), label: { kn: `${place.kn} ಅಡಿಕೆ ಧಾರಣೆ`, en: `${place.en} arecanut rate` },
    // Most searches say ರೇಟ್ ("ಸಾಗರ ಅಡಿಕೆ ರೇಟ್ today"; Search Console, 4 Dec 2026), so the title does and the
    // description says ಧಾರಣೆ. The visible heading keeps ಧಾರಣೆ.
    kn: { title: `${place.kn} ಅಡಿಕೆ ರೇಟ್ ಇಂದು${fresh ? ", ಹಸಿ ಅಡಿಕೆ ದರ" : ""} · ${en} adike rate today`,
      // Under about 130 Kannada characters, so a results page shows it whole; the district is on the page itself.
      description: fresh ? `${place.kn} ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ: ${join("kn")} ದರಗಳು. ಹಸಿ ಅಡಿಕೆಗೆ ಶಿರಸಿ ಭಾಗದ ಟೆಂಡರ್ ದರ, ದಿನಾಂಕದೊಂದಿಗೆ.`
        : townDescription(`${place.kn} ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ: ${join("kn")} ದರಗಳು.`, grades.map((grade) => grade.kn)) },
    en: { title: `${en} adike rate today: ${join("en")} arecanut prices | Areca Pulse`,
      description: `Latest arecanut (adike) rates in ${en}, ${place.district.en}: ${join("en")}. ${grades.length ? `${grades.slice(0, 3).map((grade) => grade.en).join(", ")} and more` : "By variety"}, per quintal, each with its date and source.${fresh ? " For hasi adike (fresh nuts), the latest tender rates around Sirsi." : ""}` },
  };
}

/** "<lead> ರಾಶಿ, ಚಾಲಿ ಮತ್ತು ಇತರ ತಳಿಗಳು, ದಿನಾಂಕದೊಂದಿಗೆ." with as many of the grades (up to three) as fit. */
function townDescription(lead: string, grades: string[]) {
  const text = (names: string[]) => names.length
    ? `${lead} ${names.join(", ")} ಮತ್ತು ಇತರ ತಳಿಗಳು, ದಿನಾಂಕದೊಂದಿಗೆ.`
    : `${lead} ತಳಿವಾರು ದರ, ದಿನಾಂಕದೊಂದಿಗೆ.`;
  let names = grades.slice(0, 3);
  while (names.length && text(names).length > TOWN_DESCRIPTION_MAX) names = names.slice(0, -1);
  return text(names);
}

/*
 * Dated search snippets. A grower searching "ಇಂದಿನ ಅಡಿಕೆ ಧಾರಣೆ" picks the result that shows recent rates, while a
 * hardcoded past date in <title> ("7 ಡಿಸೆಂಬರ್") makes a slower-crawled page look stale across weekends or crawl gaps.
 * The build keeps <title> evergreen (saving ~12 characters of SERP headline width) and leads the meta description with
 * the newest reporting date and prices when fresh, paired with WebPage/Dataset dateModified JSON-LD.
 */

const KN_MONTHS = ["ಜನವರಿ", "ಫೆಬ್ರವರಿ", "ಮಾರ್ಚ್", "ಏಪ್ರಿಲ್", "ಮೇ", "ಜೂನ್", "ಜುಲೈ", "ಆಗಸ್ಟ್", "ಸೆಪ್ಟೆಂಬರ್", "ಅಕ್ಟೋಬರ್", "ನವೆಂಬರ್", "ಡಿಸೆಂಬರ್"];
/** "19 ನವೆಂಬರ್" for 2026-11-19, as Kannada papers date their rate columns. */
export const knDate = (date: string) => `${Number(date.slice(8, 10))} ${KN_MONTHS[Number(date.slice(5, 7)) - 1]}`;

/**
 * Rates quoted together must be at most this many days older than the newest, so one date honestly covers them. Zero:
 * a snippet dated "26 ನವೆಂಬರ್" quotes only rates reported on 26 November (an SEO audit found older branches' rates under
 * the newest date, 27 Nov 2026).
 */
const SNIPPET_WINDOW_DAYS = 0;
/** A snippet is written only when its date is this recent at build time; otherwise the page keeps its plain description. */
const SNIPPET_MAX_AGE_DAYS = 4;

export type SnippetRow = { name: string; date: string; price: number | null };
export type Snippet = { date: string; prices: { name: string; low: number; high: number }[] };

const daysBefore = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/**
 * The newest date among the rows and, for up to `limit` names in the rows' order, the range of prices reported near it.
 * Rows with an empty name give one unnamed range (a variety page, where the name is already in the title).
 */
export function snippetFrom(rows: SnippetRow[], limit = 2, today = new Date().toISOString().slice(0, 10)): Snippet | null {
  const priced = rows.filter((row): row is SnippetRow & { price: number } => row.price !== null && row.price > 0);
  if (!priced.length) return null;
  const date = priced.reduce((newest, row) => row.date > newest ? row.date : newest, priced[0].date);
  if (date < daysBefore(today, SNIPPET_MAX_AGE_DAYS)) return null;
  const since = daysBefore(date, SNIPPET_WINDOW_DAYS);
  const byName = new Map<string, number[]>();
  for (const row of priced) if (row.date >= since) byName.set(row.name, [...(byName.get(row.name) ?? []), Math.round(row.price)]);
  const prices = [...byName].slice(0, limit).map(([name, values]) => ({ name, low: Math.min(...values), high: Math.max(...values) }));
  return { date, prices };
}

const rupee = (value: number) => `₹${value.toLocaleString("en-IN")}`;

/** Keeps the title evergreen and leads the Kannada description with the snippet's reporting date and prices. */
export function withSnippet(page: SeoPage, snippet: Snippet | null): SeoPage {
  if (!snippet?.prices.length) return page;
  const date = knDate(snippet.date);
  const rates = snippet.prices.map(({ name, low, high }) => `${name ? `${name} ` : ""}${rupee(low)}${high > low ? `–${rupee(high)}` : ""}`).join(", ");
  return { ...page, kn: { title: page.kn.title, description: `${date} ಧಾರಣೆ: ${rates}. ${page.kn.description}` } };
}

/** Whether the initial HTML's head was written specifically for `pathname` (as opposed to a dev/fallback shell). */
export function isWrittenForPath(written: { path: string; canonicalPath: string } | null, pathname: string): boolean {
  if (!written || !written.canonicalPath) return false;
  const target = cleanPath(pathname);
  return cleanPath(written.path) === target && cleanPath(written.canonicalPath) === target;
}

/** schema.org WebPage with optional verified reporting date as dateModified. */
export function webPageJsonLd(siteUrl: string, page: SeoPage, dateModified?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: page.kn.title,
    description: page.kn.description,
    url: `${siteUrl}${page.path}`,
    inLanguage: ["kn", "en"],
    isPartOf: { "@type": "WebSite", name: "ಅಡಿಕೆ ನಾಡಿ", url: `${siteUrl}/` },
    ...(dateModified ? { dateModified } : {}),
  };
}

/** schema.org Dataset for verified price, arrival and historical series routes (description >= 50 chars per Google guidelines). */
export function datasetJsonLd(
  siteUrl: string,
  page: SeoPage,
  options: { dateModified?: string; temporalCoverage?: string; variableMeasured?: string; keywords?: string[] } = {},
) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `${page.label.kn} · ${page.label.en} — ಅಡಿಕೆ ನಾಡಿ (Areca Pulse)`,
    description: `${page.kn.description} ${page.en.description}`.trim(),
    url: `${siteUrl}${page.path}`,
    inLanguage: ["kn", "en"],
    isAccessibleForFree: true,
    license: {
      "@type": "CreativeWork",
      name: "Market information for viewing with source attribution; underlying quotations belong to their respective publishers (MAMCOS, TSS, TMS, TUMCOS, AGMARKNET). All rights reserved.",
      url: `${siteUrl}/#data-terms`,
    },
    keywords: options.keywords ?? ["arecanut price", "adike rate", "ಅಡಿಕೆ ಧಾರಣೆ", "ಅಡಿಕೆ ರೇಟ್", "Karnataka APMC", "MAMCOS", "TSS"],
    creator: {
      "@type": "Organization",
      name: "ಅಡಿಕೆ ನಾಡಿ",
      alternateName: ["Adike Naadi", "Areca Pulse"],
      url: `${siteUrl}/`,
    },
    spatialCoverage: { "@type": "Place", name: "Karnataka, India" },
    variableMeasured: options.variableMeasured ?? "Arecanut market price (INR per quintal)",
    ...(options.temporalCoverage ? { temporalCoverage: options.temporalCoverage } : {}),
    ...(options.dateModified ? { dateModified: options.dateModified } : {}),
  };
}

export function seoPage(path: string): SeoPage | undefined {
  const clean = cleanPath(path);
  const variety = varietyFromPath(clean);
  if (variety) return varietySeo(variety);
  const place = marketFromPath(clean);
  if (place) return marketSeo(place);
  const pepper = pepperPlaceFromPath(clean);
  if (pepper) return pepperTownSeo(pepper);
  return clean === MARKETS_PATH ? MARKETS_SEO : SEO_PAGES.find((page) => page.path === clean);
}
