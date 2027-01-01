import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { marketFeeds, routeAvailable } from "../../../shared/commodities";
import { commodityName, useCommodity } from "../services/commodity";
import { defineCopy, LanguageToggle, useLanguage } from "../services/language";
import { BRAND, brandLabel, BrandName } from "../services/brand";
import { cleanPath, isWrittenForPath, seoPage, varietyFromPath } from "../services/seo-pages";
import { MARKETS_PATH, marketFromPath, marketPath } from "../services/markets";
import { useMyTown } from "../services/myTown";
import { PEPPER_LISTED, PEPPER_TOWNS_PATH, pepperPlaceFromPath, pepperTownPath } from "../services/pepper";
import { addressForCommodity, cropByCode, cropByKey, cropOfPath, pageKindOf, type CropKey } from "../services/crops";
import { CROP_MENU_LABEL, CropSwitch, DrawerCrops } from "./CropSwitch";
import { CommodityGate } from "./CommodityGate";
import { MarketSearch } from "./MarketSearch";
import { SelectField } from "./SelectPopover";
import { SiteFooter } from "./SiteFooter";
import { ACCOUNT_PATH, AccountButton, Avatar, DrawerAccount } from "./account/AccountEntry";
import { AccountHost } from "./account/AccountHost";
import { ACCOUNT_COPY } from "./account/accountCopy";
import { accountsEnabled, useAccount } from "../services/account";
import type { MarketSuggestion } from "../services/marketSuggestions";
import brandIcon from "../assets/areca-pulse-icon.svg";
import darkLogo from "../assets/areca-pulse-mark-dark.svg";
import appIcon from "../assets/areca-pulse-app-icon.svg";
import { setTheme, useTheme } from "../services/theme";
import { MenuIcon } from "./MenuIcon";
import { useTuckAway } from "./useTuckAway";
import { Activity, ArrowLeftRight, BookOpenText, Calculator, CalendarRange, ChartNoAxesCombined, ChevronDown, Ellipsis, FlaskConical, Gauge, Hourglass, House, MapPin, Menu, MessageSquareText, Moon, PanelLeftClose, PanelLeftOpen, Search, SlidersHorizontal, Sun, TableProperties, UserRound, X } from "lucide-react";

/** The title, description and structured data the loaded HTML arrived with, before the app changes routes. */
const WRITTEN_HEAD = typeof document === "undefined" ? null : (() => {
  const href = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.getAttribute("href") ?? "";
  let canonicalPath = "";
  try { if (href && !href.includes("%SITE_URL%")) canonicalPath = new URL(href, window.location.origin).pathname; } catch { /* ignore */ }
  return {
    path: window.location.pathname,
    canonicalPath,
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
    pageLds: Array.from(document.querySelectorAll<HTMLScriptElement>("script[data-page-ld]")),
  };
})();

/**
 * Grower questions first (today's rate, my town's rate, where it is higher, sell or wait, ask), then the two tables
 * long-time readers use daily. Market intelligence moved under "More tools"; every page keeps its address.
 */
type NavItem = { to: string; label: string; kn: string; icon: typeof Activity; end?: boolean };
const primaryNavigation: NavItem[] = [
    { to: "/", label: "Latest rates", kn: "ಇತ್ತೀಚಿನ ಧಾರಣೆ", icon: House, end: true },
    { to: "/market", label: "Rates by town", kn: "ಊರಿನ ಧಾರಣೆ", icon: MapPin },
    { to: "/compare", label: "Compare markets", kn: "ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ", icon: ArrowLeftRight },
    { to: "/sell-or-hold", label: "Sell or wait", kn: "ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", icon: Hourglass },
    { to: "/assistant", label: "Ask a question", kn: "ಪ್ರಶ್ನೆ ಕೇಳಿ", icon: MessageSquareText },
    { to: "/prices", label: "Explore prices", kn: "ಮಾರುಕಟ್ಟೆ ದರಗಳು", icon: TableProperties },
    { to: "/analytics", label: "Price trends", kn: "ದರ ಪ್ರವೃತ್ತಿ", icon: ChartNoAxesCombined },
];
const advancedGroups = [
  { label: "Market detail", kn: "ಮಾರುಕಟ್ಟೆ ವಿವರ", items: [
    { to: "/intelligence", label: "Market intelligence", kn: "ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ", icon: BookOpenText },
    { to: "/overview", label: "Market overview", kn: "ಸಮಗ್ರ ನೋಟ", icon: Activity },
    { to: "/monthly-trends", label: "Monthly trends", kn: "ತಿಂಗಳ ಪ್ರವೃತ್ತಿ", icon: CalendarRange },
    { to: "/supply", label: "Supply & weather", kn: "ಉತ್ಪಾದನೆ ಮತ್ತು ಹವಾಮಾನ", icon: MapPin },
  ] },
  { label: "Forecasting", kn: "ಮುನ್ಸೂಚನೆ", items: [
    { to: "/forecasts", label: "Price outlook", kn: "ದರ ಮುನ್ನೋಟ", icon: FlaskConical, end: true },
    { to: "/forecasts/evaluation", label: "Forecast evaluation", kn: "ಅಂದಾಜಿನ ಪರಿಶೀಲನೆ", icon: Gauge },
  ] },
  { label: "Workspace", kn: "ಲೆಕ್ಕಾಚಾರ", items: [
    // Hidden from the menu for now: no organization uses it yet. The page still works at /workspace.
    // { to: "/workspace", label: "Organization dashboard", kn: "ಸಂಸ್ಥೆಯ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್", icon: LayoutDashboard },
    { to: "/decision-tools", label: "Decision tools", kn: "ಲೆಕ್ಕಾಚಾರ ಸಾಧನಗಳು", icon: Calculator },
    // Hidden from the menu for now: an internal review queue, not for growers. The page still works at /data-quality.
    // { to: "/data-quality", label: "Data quality", kn: "ದತ್ತಾಂಶ ಗುಣಮಟ್ಟ", icon: ClipboardCheck },
  ] },
];
/**
 * The menu follows the chosen crop. Black pepper's and cardamom's list only the pages they have (services/crops.ts), so
 * nothing in it opens on an empty page or on arecanut's prices.
 */
const pepperPages = cropByKey("pepper").pages, cardamomPages = cropByKey("cardamom").pages;
const CROP_NAVIGATION: Record<Exclude<CropKey, "arecanut">, NavItem[]> = {
  pepper: [
    { to: pepperPages.rates, label: "Latest rates", kn: "ಇತ್ತೀಚಿನ ಧಾರಣೆ", icon: House, end: true },
    { to: pepperPages.towns!, label: "Rates by town", kn: "ಊರಿನ ಧಾರಣೆ", icon: MapPin },
    { to: pepperPages.compare!, label: "Compare towns", kn: "ಊರುಗಳ ಹೋಲಿಕೆ", icon: ArrowLeftRight },
    { to: pepperPages.sell!, label: "Sell or wait", kn: "ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", icon: Hourglass },
    { to: pepperPages.prices!, label: "Explore prices", kn: "ಎಲ್ಲ ದರಗಳು", icon: TableProperties },
    { to: pepperPages.guide!, label: "Harvest and grades", kn: "ಕೊಯ್ಲು ಮತ್ತು ದರ್ಜೆ", icon: BookOpenText },
  ],
  cardamom: [
    { to: cardamomPages.rates, label: "Latest auction", kn: "ಇತ್ತೀಚಿನ ಹರಾಜು", icon: House, end: true },
    { to: cardamomPages.compare!, label: "Compare auctions", kn: "ಹರಾಜುಗಳ ಹೋಲಿಕೆ", icon: ArrowLeftRight },
    { to: cardamomPages.sell!, label: "Sell or wait", kn: "ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", icon: Hourglass },
    { to: cardamomPages.prices!, label: "Explore auctions", kn: "ಎಲ್ಲ ಹರಾಜುಗಳು", icon: TableProperties },
    { to: cardamomPages.guide!, label: "Harvest and grades", kn: "ಕೊಯ್ಲು ಮತ್ತು ದರ್ಜೆ", icon: BookOpenText },
  ],
};
/** The town list's name, as the menu shows it, for the breadcrumb above each town page. */
const TOWNS_CRUMB = primaryNavigation.find((item) => item.to === MARKETS_PATH)!;
const navigation: NavItem[] = [...primaryNavigation, ...advancedGroups.flatMap((group) => group.items), ...Object.values(CROP_NAVIGATION).flat()];
const COLLAPSE_KEY = "areca-pulse-sidebar-collapsed";

/** Whether the desktop menu was last left collapsed. The phone drawer ignores this. */
function storedCollapsed() {
  try { return localStorage.getItem(COLLAPSE_KEY) === "true"; }
  catch { return false; }
}

/** Grower pages are arecanut-only and short, so they leave out the commodity and market-search controls; so does the account page. */
const GROWER_PAGES = ["/", "/sell-or-hold", ACCOUNT_PATH];
/** A visitor's own account and saved profiles, and the reviewer queue, have nothing for search engines. */
const PRIVATE_PAGES = ["/workspace", "/data-quality", ACCOUNT_PATH];

/**
 * Whether search engines may index an address. A page is searchable when it is in the menu or is one of the pages
 * written for search (seo-pages.ts: the same list as the sitemap, including variety and town pages that are not in the
 * menu). Private pages and addresses that match no page are kept out. Tested against every sitemap address.
 */
export function searchablePath(pathname: string) {
  const clean = cleanPath(pathname);
  if (PRIVATE_PAGES.includes(clean)) return false;
  const page = seoPage(clean);
  if (page) return !page.noindex;
  return navigation.some((item) => item.to === clean || (item.to === "/intelligence" && clean.startsWith("/intelligence/")));
}

/** Bottom bar on phones: short words that fit four across on a 360px screen. */
const TAB_COPY = defineCopy({
  en: { label: "Main sections", rates: "Rates", town: "My town", compare: "Compare", sell: "Sell or wait", you: "You" },
  kn: { label: "ಮುಖ್ಯ ವಿಭಾಗಗಳು", rates: "ಧಾರಣೆ", town: "ನನ್ನ ಊರು", compare: "ಹೋಲಿಸಿ", sell: "ಕಾಯಬೇಕೇ?", you: "ನೀವು" },
});

const SHELL_COPY = defineCopy({
  en: {
    skip: "Skip to content", openMenu: "Open menu", closeMenu: "Close menu", closeNavigation: "Close navigation", navigation: "Main navigation",
    moreTools: "More tools", marketTools: "Market tools", tools: "Tools", commodity: "Commodity", search: "Search markets · Enter", searchLabel: "Search markets, press Enter to search",
    region: "Karnataka", tagline: "Know the market. See the opportunity.", taglineHint: "Prices, trends, and insights for your next move.",
    notFound: "Page not found", noSource: "No data",
    noSourceFor: (name: string) => `No integrated source for ${name}`, unknown: (code: string) => `Unknown: ${code}`,
    switchDark: "Switch to dark mode", switchLight: "Switch to light mode",
    collapse: "Collapse menu", expand: "Expand menu",
  },
  kn: {
    skip: "ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ", openMenu: "ಮೆನು ತೆರೆಯಿರಿ", closeMenu: "ಮೆನು ಮುಚ್ಚಿ", closeNavigation: "ಮೆನು ಮುಚ್ಚಿ", navigation: "ಮುಖ್ಯ ಮೆನು",
    moreTools: "ಹೆಚ್ಚಿನ ಸಾಧನಗಳು", marketTools: "ಮಾರುಕಟ್ಟೆ ಸಾಧನಗಳು", tools: "ಸಾಧನಗಳು", commodity: "ಬೆಳೆ", search: "ಮಾರುಕಟ್ಟೆ ಹುಡುಕಿ · Enter", searchLabel: "ಮಾರುಕಟ್ಟೆ ಹುಡುಕಿ, Enter ಒತ್ತಿ",
    region: "ಕರ್ನಾಟಕ", tagline: "ಮಾರುಕಟ್ಟೆ ತಿಳಿಯಿರಿ. ಅವಕಾಶ ಗುರುತಿಸಿ.", taglineHint: "ದರ, ಏರಿಳಿತ ಮತ್ತು ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ ಒಂದೇ ಕಡೆ.",
    notFound: "ಪುಟ ಸಿಗಲಿಲ್ಲ", noSource: "ದತ್ತಾಂಶ ಇಲ್ಲ",
    noSourceFor: (name: string) => `${name} ಗೆ ದತ್ತಾಂಶ ಮೂಲ ಇಲ್ಲ`, unknown: (code: string) => `ಗೊತ್ತಿಲ್ಲ: ${code}`,
    switchDark: "ಡಾರ್ಕ್ ಮೋಡ್‌ಗೆ ಬದಲಿಸಿ", switchLight: "ಲೈಟ್ ಮೋಡ್‌ಗೆ ಬದಲಿಸಿ",
    collapse: "ಮೆನು ಕಿರಿದಾಗಿಸಿ", expand: "ಮೆನು ವಿಸ್ತರಿಸಿ",
  },
});


export function AppShell() {
  const { language } = useLanguage();
  const theme = useTheme();
  const copy = SHELL_COPY[language];
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(storedCollapsed);
  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(COLLAPSE_KEY, String(next)); } catch { /* The choice still applies until the page is closed. */ }
  }
  const [marketToolsOpen, setMarketToolsOpen] = useState(false);
  const myTown = useMyTown();
  const signedIn = useAccount().status === "signed-in";
  const location = useLocation();
  const pathname = cleanPath(location.pathname);
  // The assistant's question box sits at the bottom of the screen, where the bar would cover it.
  const showTabBar = pathname !== "/assistant";
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const sidebar = useRef<HTMLElement>(null);
  const mainColumn = useRef<HTMLDivElement>(null);
  /** The button that opened the menu (the tablet's or the phone's), so focus returns to it on close. */
  const menuOpener = useRef<HTMLButtonElement | null>(null);
  const topbar = useRef<HTMLElement>(null);
  useTuckAway(topbar);
  // A variety page (/variety/rashi) is the rates page at another address.
  const ratesPage = pathname === "/" || Boolean(varietyFromPath(pathname));
  const townPlace = marketFromPath(pathname);
  const currentItem = navigation.find((item) => (item.to === "/" ? ratesPage : item.to === pathname) || (item.to === "/intelligence" && pathname.startsWith("/intelligence/")));
  // Pages outside the menu (town pages reached from search) are named from their search-engine label.
  const currentPage = currentItem ? (language === "kn" ? currentItem.kn : currentItem.label) : pathname === ACCOUNT_PATH && accountsEnabled ? ACCOUNT_COPY[language].menu : seoPage(pathname)?.label[language] ?? copy.notFound;
  const pepperPlace = pepperPlaceFromPath(pathname);
  const crop = cropOfPath(pathname), ownCrop = crop.key !== "arecanut";
  /** The pages with a version for each crop, where the top bar holds the crop menu. A town page names its town there instead. */
  const cropPage = pageKindOf(pathname) !== null;
  // The town list has its own search box.
  const growerPage = ratesPage || pathname === MARKETS_PATH || ownCrop || GROWER_PAGES.includes(pathname);
  // The prices page has its own search box, so the top-bar one would be a second control for the same thing.
  const showTopSearch = pathname !== "/prices";
  const marketParams = new URLSearchParams(location.search);
  const marketContext = new URLSearchParams();
  const { code: commodityCode, commodity, catalog } = useCommodity();
  const commodityContext = new URLSearchParams();
  if (marketParams.get("commodity")) commodityContext.set("commodity", commodityCode);
  for (const key of ["commodity", "feed", "variety"]) {
    const value = marketParams.get(key);
    if (value) marketContext.set(key, value);
  }
  const marketSearch = marketContext.toString() ? `?${marketContext}` : "";
  const commoditySearch = commodityContext.toString() ? `?${commodityContext}` : "";
  const currentCommodity = commodityName(commodityCode, commodity, language);
  // The bar's places are the crop's own too, and the last is the reader's account. Waiting to sell takes a free place:
  // cardamom's, which has no towns, or the account's, where accounts are switched off. The menu always lists it.
  const myPepperTown = PEPPER_LISTED.find((place) => place.slug === myTown?.slug);
  const tab = TAB_COPY[language], comparePath = crop.pages.compare!, towns = crop.pages.towns;
  const tabs = [
    { to: crop.pages.rates, icon: House, label: tab.rates, active: ownCrop ? pathname === crop.pages.rates : ratesPage },
    ...(towns ? [{ to: ownCrop ? (myPepperTown ? pepperTownPath(myPepperTown.slug) : towns) : `${myTown ? marketPath(myTown.slug) : towns}${commoditySearch}`, icon: MapPin, label: tab.town, active: pathname === towns || Boolean(townPlace || pepperPlace) }] : []),
    { to: ownCrop ? comparePath : `${comparePath}${marketSearch}`, icon: ArrowLeftRight, label: tab.compare, active: pathname === comparePath },
    ...(towns && accountsEnabled ? [] : [{ to: ownCrop ? crop.pages.sell! : `${crop.pages.sell}${commoditySearch}`, icon: Hourglass, label: tab.sell, active: pathname === crop.pages.sell }]),
    ...(accountsEnabled ? [{ to: ACCOUNT_PATH, icon: UserRound, label: tab.you, active: pathname === ACCOUNT_PATH }] : []),
  ];
  function openMenu(event: MouseEvent<HTMLButtonElement>) {
    menuOpener.current = event.currentTarget;
    setMenuOpen(true);
  }
  /** A chosen market opens its prices: APMC markets by id, cooperative branches by name under their own source. */
  function openMarket(suggestion: MarketSuggestion) {
    const params = new URLSearchParams();
    if (marketParams.get("commodity")) params.set("commodity", commodityCode);
    params.set("feed", suggestion.feed);
    // Variety labels differ between sources, so one is carried over only within the same source.
    if (marketParams.get("variety") && marketParams.get("feed") === suggestion.feed) params.set("variety", marketParams.get("variety")!);
    if (suggestion.marketId) params.set("market", suggestion.marketId);
    else params.set("branch", suggestion.name);
    setSearch("");
    navigate(`/prices?${params}`);
  }
  function selectCommodity(next: string) {
    // Variety, grade and feed filters are commodity-specific, so they are cleared on change.
    const params = new URLSearchParams();
    if (next !== catalog.default_commodity) params.set("commodity", next);
    const own = addressForCommodity(next, pathname);
    if (own) return navigate(own);
    navigate(`${location.pathname}${params.toString() ? `?${params}` : ""}`);
  }

  // Search engines read the page after scripts run, so the title, description and canonical address follow the page
  // and the language. Pages without their own search text keep the plain "page · site" title.
  // A built page's own Kannada title and rate/grade-enriched description are kept while the reader stays on that page.
  useEffect(() => {
    const seo = seoPage(pathname)?.[language];
    const matchesWritten = isWrittenForPath(WRITTEN_HEAD, pathname);
    const written = language === "kn" && seo && matchesWritten ? WRITTEN_HEAD : null;
    document.title = written?.title || seo?.title || `${currentPage} · ${BRAND[language].name}`;
    if (seo) document.querySelector('meta[name="description"]')?.setAttribute("content", (written?.description || seo.description));
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = `${new URL(canonical.href).origin}${pathname}`;
    if (WRITTEN_HEAD?.pageLds.length) {
      if (matchesWritten) {
        WRITTEN_HEAD.pageLds.forEach((script) => { if (!script.isConnected) document.head.append(script); });
      } else {
        WRITTEN_HEAD.pageLds.forEach((script) => script.remove());
      }
    }
  }, [currentPage, language, pathname]);

  // Private pages, and addresses that match no page, are kept out of search results.
  const searchable = searchablePath(pathname);
  useEffect(() => {
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (searchable) return robots?.remove();
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.append(robots);
    }
    robots.content = "noindex";
  }, [searchable]);

  useEffect(() => {
    setSearch(new URLSearchParams(location.search).get("search") ?? "");
    setMenuOpen(false);
    setMarketToolsOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 961px)");
    const closeOnDesktop = () => { if (media.matches) setMenuOpen(false); };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    mainColumn.current?.setAttribute("inert", "");
    const closeButton = sidebar.current?.querySelector<HTMLButtonElement>(".mobile-close");
    closeButton?.focus({ preventScroll: true });
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
      if (event.key !== "Tab") return;
      const controls = Array.from(sidebar.current?.querySelectorAll<HTMLElement>("a[href], button, summary") ?? [])
        .filter((control) => control.getClientRects().length > 0
          && getComputedStyle(control).visibility !== "hidden"
          && (control.tagName === "SUMMARY" || !control.closest("details:not([open])")));
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      mainColumn.current?.removeAttribute("inert");
      document.removeEventListener("keydown", handleKey);
      menuOpener.current?.focus({ preventScroll: true });
    };
  }, [menuOpen]);

  return (
    <div className={`app-shell${collapsed ? " app-shell-collapsed" : ""}${showTabBar ? " app-shell-tabs" : ""}`}>
      <a className="skip-link" href="#main-content">{copy.skip}</a>
      {/* Always in the page, so it can fade out as well as in; hidden (and out of the tab order) while the menu is closed. */}
      <button type="button" className={`mobile-scrim${menuOpen ? " is-open" : ""}`} tabIndex={-1} aria-hidden={!menuOpen || undefined} aria-label={copy.closeNavigation} onClick={() => setMenuOpen(false)} />
      <aside ref={sidebar} id="main-navigation" data-nosnippet="" aria-label={copy.navigation} role={menuOpen ? "dialog" : undefined} aria-modal={menuOpen || undefined} className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <BrandLockup />
          {/* Phones: the top bar already carries the name, so the menu opens on its first choice instead. */}
          <span className="menu-title" aria-hidden="true" lang={language}>{CROP_MENU_LABEL[language]}</span>
          <button className="icon-button mobile-close" onClick={() => setMenuOpen(false)} aria-label={copy.closeMenu}><X size={18} aria-hidden="true" /><MenuLines /></button>
        </div>
        <DrawerCrops current={crop.key} pathname={pathname} onChoose={() => setMenuOpen(false)} />
        <nav className="main-nav" aria-label={copy.navigation}>
          {(() => {
            // The main links have drawings of their own; those under More tools keep the plain line icons.
            const links = (items: typeof navigation, main = false) => items.map(({ to, label, kn, icon: Icon, end }) => {
              const available = ownCrop || routeAvailable(commodity, to) || addressForCommodity(commodityCode, to) !== undefined;
              const unavailableText = copy.noSourceFor(currentCommodity);
              // The reason is visible as a badge and spoken in full, not only in a hover tooltip that touch and screen-reader users miss.
              return <NavLink key={to} to={["/overview", "/prices", "/analytics", "/compare"].includes(to) ? `${to}${marketSearch}` : `${to}${commoditySearch}`} end={end} onClick={() => setMenuOpen(false)}
                // A collapsed menu shows icons only, so the name appears on hover; screen readers still read the hidden label.
                title={collapsed ? `${language === "kn" ? kn : label}${available ? "" : ` · ${unavailableText}`}` : available ? undefined : unavailableText} className={({ isActive }) => `nav-link ${isActive || (to === "/" && ratesPage) || (to === PEPPER_TOWNS_PATH && pepperPlace) ? "active" : ""} ${available ? "" : "nav-link-unavailable"}`}>
                {main ? <MenuIcon of={Icon} /> : <Icon size={16} aria-hidden="true" />}<span lang={language}>{language === "kn" ? kn : label}</span>
                {!available && <><span className="nav-badge" aria-hidden="true">{copy.noSource}</span><span className="sr-only">({unavailableText})</span></>}
              </NavLink>;
            });
            if (crop.key !== "arecanut") return links(CROP_NAVIGATION[crop.key], true);
            return <>
              {links(primaryNavigation, true)}
              <details className="nav-advanced" open={advancedGroups.some((group) => group.items.some((item) => item.to === location.pathname)) || undefined}>
                <summary title={collapsed ? copy.moreTools : undefined}><Ellipsis className="nav-advanced-icon" size={16} aria-hidden="true" /><MenuIcon of={Ellipsis} /><span>{copy.moreTools}</span></summary>
                {advancedGroups.map((group) => <div key={group.label} role="group" aria-label={language === "kn" ? group.kn : group.label}>
                  <div className="nav-group" aria-hidden="true">{language === "kn" ? group.kn : group.label}</div>
                  {links(group.items)}
                </div>)}
              </details>
            </>;
          })()}
        </nav>
        <div className="sidebar-bottom">
          {accountsEnabled && <DrawerAccount onChoose={() => setMenuOpen(false)} />}
          {/* Phones: the theme switch lives here, so the top bar keeps to the menu, the name and the language. */}
          <button type="button" className="drawer-theme" onClick={(event) => setTheme(theme === "dark" ? "light" : "dark", event.currentTarget)}>
            {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}<span>{theme === "dark" ? copy.switchLight : copy.switchDark}</span></button>
          <div className="sidebar-caption"><p>{copy.tagline}</p><small>{copy.taglineHint}</small></div>
        </div>
      </aside>
      <div className="main-column" ref={mainColumn}>
        <header ref={topbar} data-nosnippet="" className={`topbar${cropPage ? " topbar-crops" : ""}`}>
          <button className="icon-button menu-toggle" onClick={openMenu} aria-label={copy.openMenu} aria-expanded={menuOpen} aria-controls="main-navigation"><Menu size={18} /></button>
          {/* Desktop only, at the start of the top bar so it stays in view whatever the menu's height. */}
          <button type="button" className="icon-button sidebar-collapse" onClick={toggleCollapsed} aria-label={collapsed ? copy.expand : copy.collapse} title={collapsed ? copy.expand : copy.collapse} aria-controls="main-navigation">
            {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
          </button>
          {/* Phones and tablets only. The bare palm mark, not the tiled app icon, so it reads as the logo beside outlined buttons; the dark logo is cropped to its mark. */}
          <Link to="/" className="topbar-brand" aria-label={brandLabel(language)}><img className={`topbar-brand-mark${theme === "dark" ? " topbar-brand-mark-dark" : ""}`} src={theme === "dark" ? darkLogo : brandIcon} alt="" />
            <span className="topbar-brand-name" aria-hidden="true" lang={language}><BrandName /></span></Link>
          {/* Pages every crop has choose the crop here, in the breadcrumb's place: their heading already names the page. */}
          {cropPage ? <CropSwitch current={crop.key} pathname={pathname} /> :
          /* A town page sits under the town list: Arecanut / Rates by town / Shivamogga, with the middle step a link back. */
          <div className="breadcrumb">{ownCrop ? <Link className="breadcrumb-link" to={crop.pages.rates}>{crop.name[language]}</Link> : <span>{currentCommodity}</span>}<span className={`breadcrumb-sep${ownCrop ? " breadcrumb-link-sep" : ""}`}>/</span>
            {(townPlace || pepperPlace) && <><Link className="breadcrumb-link" to={crop.pages.towns!}>{language === "kn" ? TOWNS_CRUMB.kn : TOWNS_CRUMB.label}</Link><span className="breadcrumb-sep breadcrumb-link-sep">/</span></>}
            <strong>{townPlace ? (language === "kn" ? townPlace.kn : townPlace.en) : pepperPlace ? pepperPlace[language] : currentPage}</strong></div>}
          {!growerPage && <button type="button" className="button-secondary market-tools-toggle" aria-expanded={marketToolsOpen} aria-controls="header-market-tools" aria-label={copy.marketTools} onClick={() => setMarketToolsOpen((open) => !open)}><SlidersHorizontal size={16} aria-hidden="true" />{copy.tools}<ChevronDown className="market-tools-chevron" size={16} aria-hidden="true" /></button>}
          {!growerPage && <div id="header-market-tools" className={`topbar-tools${marketToolsOpen ? " topbar-tools-open" : ""}`}>
            {!cropPage && <SelectField
              className="commodity-select"
              label={copy.commodity}
              value={commodity ? commodityCode : ""}
              placeholder={!commodity ? copy.unknown(commodityCode) : undefined}
              searchable={false}
              onChange={selectCommodity}
              // Only crops with prices: those with a market feed, and those with pages of their own.
              options={catalog.commodities.filter((item) => marketFeeds(item).length > 0 || cropByCode(item.code) || item.code === commodityCode)
                .map((item) => ({ value: item.code, label: commodityName(item.code, item, language) }))}
            />}
            {showTopSearch && <form role="search" onSubmit={(event) => {
              event.preventDefault();
              const next = new URLSearchParams(marketContext);
              if (search.trim()) next.set("search", search.trim());
              navigate(next.toString() ? `/prices?${next}` : "/prices");
            }}><label className="search-field"><Search size={16} /><MarketSearch feeds={marketFeeds(commodity)} ariaLabel={copy.searchLabel} placeholder={copy.search} value={search} onChange={setSearch} onSelect={openMarket} /></label></form>}
            <span className="region-pill"><MapPin size={14} /> {copy.region}</span>
          </div>}
          <div className="topbar-preferences">
            <LanguageToggle />
            <button type="button" className="icon-button theme-toggle" aria-label={theme === "dark" ? copy.switchLight : copy.switchDark} title={theme === "dark" ? copy.switchLight : copy.switchDark} onClick={(event) => setTheme(theme === "dark" ? "light" : "dark", event.currentTarget)}>{theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
            {accountsEnabled && <AccountButton />}
            {/* Phones: the menu sits at the top right, and its lines turn into the ✕ that closes it, in the same spot. */}
            <button type="button" className="menu-more" onClick={openMenu} aria-label={copy.openMenu} aria-expanded={menuOpen} aria-controls="main-navigation"><MenuLines /></button>
          </div>
        </header>
        {/* Keyed by path, so each page fades in once as it opens (.page-enter); filters and searches within a page do not replay it. */}
        <main id="main-content" tabIndex={-1} className="page-content"><CommodityGate><div key={location.pathname} className="page-enter"><Outlet /></div></CommodityGate></main>
        <SiteFooter />
      </div>
      {/* Phones only (CSS): the places growers go most, always one tap away. The menu at the top right lists everything. */}
      {showTabBar && <nav data-nosnippet="" className="tab-bar" aria-label={TAB_COPY[language].label}>
        {tabs.map(({ to, icon: Icon, label, active }) => <Link key={label} to={to} className={`tab-bar-item${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>{Icon === UserRound && signedIn ? <Avatar px={24} /> : <MenuIcon of={Icon} />}<span>{label}</span></Link>)}
      </nav>}
      {accountsEnabled && <AccountHost />}
    </div>
  );
}

/** Three lines that CSS turns into a cross while the phone menu is open. */
function MenuLines() {
  return <span className="menu-lines" aria-hidden="true"><i /><i /><i /></span>;
}

/**
 * Compact lockup: the brand symbol beside a live-text wordmark. The full horizontal logo is not shrunk into the sidebar,
 * because its descriptor and tagline become unreadably small (brand guide: use the icon at small sizes) and its name is
 * drawn in English only. Live text also renders in the app's own Inter, which an SVG loaded through <img> cannot use.
 */
function BrandLockup() {
  const theme = useTheme();
  const { language } = useLanguage();
  const words = <span className="brand-words" aria-hidden="true" lang={language}>
    <span className="brand-name"><BrandName /></span>
    <span className="brand-descriptor">{BRAND[language].descriptor}</span>
  </span>;
  return <Link to="/" className="brand-lockup" aria-label={brandLabel(language)}>
    {/* Shown instead of the lockup when the desktop menu is collapsed. */}
    <img className="brand-collapsed-icon" src={theme === "dark" ? appIcon : brandIcon} alt="" width={36} height={28} />
    {/* One lockup for both languages and both themes, so the name looks the same whichever is chosen. */}
    <span className="brand-lockup-row">
      {theme === "dark" ? <img className="brand-icon topbar-brand-mark-dark" src={darkLogo} alt="" width={40} height={31} />
        : <img className="brand-icon" src={brandIcon} alt="" width={40} height={31} />}
      {words}
    </span>
  </Link>;
}
