import { CROPS, cropOfPath, type CropKey, type PageKind } from "../services/crops";
import { cleanPath } from "../services/seo-pages";
import { Link, useLocation } from "react-router-dom";
import { WhatsAppIcon } from "./WhatsAppIcon";
import brandIcon from "../assets/areca-pulse-icon.svg";
import darkLogo from "../assets/areca-pulse-mark-dark.svg";
import { defineCopy, useLanguage } from "../services/language";
import { useTheme } from "../services/theme";
import { Mail } from "lucide-react";
import { BRAND, BrandName, CONTACT } from "../services/brand";

const COPY = defineCopy({
  en: {
    reportTitle: "Spotted a wrong price or a missing market?",
    reportTitleShort: "Wrong or missing rate?",
    reportText: "Message us on WhatsApp or write to us. Reports from growers help keep every rate right.",
    reportButton: "Chat on WhatsApp",
    reportAria: "Report a wrong price or missing market on WhatsApp (opens WhatsApp)",
    reportMessage: (url: string) => `Hi Areca Pulse, I want to report a wrong price or missing market:\n\n\nPage: ${url}`,
    emailButton: "Email us",
    emailAria: `Report a wrong price or missing market by email to ${CONTACT.email}`,
    emailSubject: "Wrong price or missing market",
    contact: "Contact", emailLabel: "Email", whatsappLabel: "WhatsApp",
    follow: "Follow Areca Pulse", onInstagram: (handle: string) => `Areca Pulse on Instagram, @${handle} (opens Instagram)`, onX: (handle: string) => `Areca Pulse on X, @${handle} (opens X)`,
    onYouTube: (handle: string) => `Areca Pulse on YouTube, @${handle} (opens YouTube)`,
    whatsappChannel: "WhatsApp channel", onWhatsAppChannel: "Daily rates on the Adike Naadi WhatsApp channel (opens WhatsApp)",
    onFacebook: (handle: string) => `Areca Pulse on Facebook, ${handle} (opens Facebook)`,
    rights: "All rights reserved.",
    tagline: "Know the market. See the opportunity.",
    made: "Daily arecanut, black pepper and cardamom prices for growers in Karnataka, in Kannada and English.",
    madeShort: "Daily crop prices in Kannada and English.",
    rates: "Rates", tools: "Tools", crops: "Crops", sources: "Data sources",
    kinds: { rates: "Latest rates", towns: "Rates by town", compare: "Compare", prices: "Explore prices", sell: "Sell or wait", guide: "Harvest and grades" } as Partial<Record<PageKind, string>>, cropPrice: (crop: string) => `${crop} price`,
    links: { "/": "Latest rates", "/prices": "Explore prices", "/analytics": "Price trends", "/compare": "Compare markets",
      "/sell-or-hold": "Sell or wait", "/assistant": "Ask a question", "/intelligence": "Market intelligence" } as Record<string, string>,
    sourceNotes: { MAMCOS: "Cooperative, Shivamogga", TSS: "Cooperative, Sirsi", TMS: "Cooperative, Sirsi", TUMCOS: "Cooperative, Channagiri", AGMARKNET: "APMC markets, data.gov.in", "Spices Board": "Cardamom auctions, Government of India" } as Record<string, string>,
    disclaimer: "Rates as each source publishes them, with the report date. Areca Pulse is independent, not affiliated with any cooperative or APMC. Market information only, not financial advice.",
    /** Phones: the same three points in three lines. */
    disclaimerShort: "Rates as published by each source, with dates. Independent, not affiliated with any cooperative or APMC. Not financial advice.",
    region: "Karnataka, India",
  },
  kn: {
    reportTitle: "ದರ ತಪ್ಪಾಗಿದೆಯೇ ಅಥವಾ ಮಾರುಕಟ್ಟೆ ಕಾಣುತ್ತಿಲ್ಲವೇ?",
    reportTitleShort: "ತಪ್ಪು ಅಥವಾ ಕಾಣದ ದರ?",
    reportText: "ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಸಂದೇಶ ಕಳುಹಿಸಿ ಅಥವಾ ಇಮೇಲ್ ಮಾಡಿ. ನೀವು ತಿಳಿಸುವ ಮಾಹಿತಿ ದರಗಳನ್ನು ಸರಿಯಾಗಿಡಲು ನೆರವಾಗುತ್ತದೆ.",
    reportButton: "ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ತಿಳಿಸಿ",
    reportAria: "ತಪ್ಪು ದರ ಅಥವಾ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲದ ಮಾರುಕಟ್ಟೆಯನ್ನು ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ತಿಳಿಸಿ (ವಾಟ್ಸಾಪ್ ತೆರೆಯುತ್ತದೆ)",
    reportMessage: (url: string) => `ನಮಸ್ಕಾರ ಅಡಿಕೆ ನಾಡಿ, ತಪ್ಪು ದರ ಅಥವಾ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲದ ಮಾರುಕಟ್ಟೆ ಬಗ್ಗೆ ತಿಳಿಸಲು ಬಯಸುತ್ತೇನೆ:\n\n\nಪುಟ: ${url}`,
    emailButton: "ಇಮೇಲ್ ಮಾಡಿ",
    emailAria: `ತಪ್ಪು ದರ ಅಥವಾ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲದ ಮಾರುಕಟ್ಟೆಯನ್ನು ${CONTACT.email} ಗೆ ಇಮೇಲ್ ಮೂಲಕ ತಿಳಿಸಿ`,
    emailSubject: "ತಪ್ಪು ದರ ಅಥವಾ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲದ ಮಾರುಕಟ್ಟೆ",
    contact: "ಸಂಪರ್ಕ", emailLabel: "ಇಮೇಲ್", whatsappLabel: "ವಾಟ್ಸಾಪ್",
    follow: "ಅಡಿಕೆ ನಾಡಿಯನ್ನು ಅನುಸರಿಸಿ", onInstagram: (handle: string) => `ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್‌ನಲ್ಲಿ ಅಡಿಕೆ ನಾಡಿ, @${handle} (ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್ ತೆರೆಯುತ್ತದೆ)`, onX: (handle: string) => `X ನಲ್ಲಿ ಅಡಿಕೆ ನಾಡಿ, @${handle} (X ತೆರೆಯುತ್ತದೆ)`,
    onYouTube: (handle: string) => `ಯೂಟ್ಯೂಬ್‌ನಲ್ಲಿ ಅಡಿಕೆ ನಾಡಿ, @${handle} (ಯೂಟ್ಯೂಬ್ ತೆರೆಯುತ್ತದೆ)`,
    whatsappChannel: "ವಾಟ್ಸಾಪ್ ಚಾನೆಲ್", onWhatsAppChannel: "ಅಡಿಕೆ ನಾಡಿ ವಾಟ್ಸಾಪ್ ಚಾನೆಲ್‌ನಲ್ಲಿ ಪ್ರತಿದಿನದ ದರ (ವಾಟ್ಸಾಪ್ ತೆರೆಯುತ್ತದೆ)",
    onFacebook: (handle: string) => `ಫೇಸ್‌ಬುಕ್‌ನಲ್ಲಿ ಅಡಿಕೆ ನಾಡಿ, ${handle} (ಫೇಸ್‌ಬುಕ್ ತೆರೆಯುತ್ತದೆ)`,
    rights: "ಎಲ್ಲ ಹಕ್ಕುಗಳನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.",
    tagline: "ಮಾರುಕಟ್ಟೆ ತಿಳಿಯಿರಿ. ಅವಕಾಶ ಗುರುತಿಸಿ.",
    made: "ಕರ್ನಾಟಕದ ಬೆಳೆಗಾರರಿಗೆ ದಿನದ ಅಡಿಕೆ, ಕಾಳುಮೆಣಸು ಮತ್ತು ಏಲಕ್ಕಿ ಧಾರಣೆ, ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ.",
    madeShort: "ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ದಿನದ ಬೆಳೆ ಧಾರಣೆ.",
    rates: "ದರಗಳು", tools: "ಸಾಧನಗಳು", crops: "ಬೆಳೆಗಳು", sources: "ದತ್ತಾಂಶ ಮೂಲಗಳು",
    kinds: { rates: "ಇತ್ತೀಚಿನ ಧಾರಣೆ", towns: "ಊರಿನ ಧಾರಣೆ", compare: "ಹೋಲಿಕೆ", prices: "ಎಲ್ಲ ದರಗಳು", sell: "ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", guide: "ಕೊಯ್ಲು ಮತ್ತು ದರ್ಜೆ" } as Partial<Record<PageKind, string>>, cropPrice: (crop: string) => `${crop} ಧಾರಣೆ`,
    links: { "/": "ಇತ್ತೀಚಿನ ಧಾರಣೆ", "/prices": "ಮಾರುಕಟ್ಟೆ ದರಗಳು", "/analytics": "ದರ ಪ್ರವೃತ್ತಿ", "/compare": "ಮಾರುಕಟ್ಟೆ ಹೋಲಿಕೆ",
      "/sell-or-hold": "ಮಾರಬೇಕೇ, ಕಾಯಬೇಕೇ", "/assistant": "ಪ್ರಶ್ನೆ ಕೇಳಿ", "/intelligence": "ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ" } as Record<string, string>,
    sourceNotes: { MAMCOS: "ಸಹಕಾರಿ ಸಂಘ, ಶಿವಮೊಗ್ಗ", TSS: "ಸಹಕಾರಿ ಸಂಘ, ಶಿರಸಿ", TMS: "ಸಹಕಾರಿ ಸಂಘ, ಶಿರಸಿ", TUMCOS: "ಸಹಕಾರಿ ಸಂಘ, ಚನ್ನಗಿರಿ", AGMARKNET: "ಎಪಿಎಂಸಿ ಮಾರುಕಟ್ಟೆಗಳು, data.gov.in", "Spices Board": "ಏಲಕ್ಕಿ ಹರಾಜು, ಭಾರತ ಸರ್ಕಾರ" } as Record<string, string>,
    disclaimer: "ದರಗಳು ಮೂಲ ಪ್ರಕಟಿಸಿದಂತೆಯೇ, ವರದಿ ದಿನಾಂಕದೊಂದಿಗೆ. ಅಡಿಕೆ ನಾಡಿ ಸ್ವತಂತ್ರ ತಾಣ, ಯಾವುದೇ ಸಹಕಾರಿ ಸಂಘ ಅಥವಾ ಎಪಿಎಂಸಿಗೆ ಸಂಬಂಧಿಸಿಲ್ಲ. ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ ಮಾತ್ರ, ಹಣಕಾಸು ಸಲಹೆ ಅಲ್ಲ.",
    /** Empty: the Kannada note keeps its full wording on phones. */
    disclaimerShort: "",
    region: "ಕರ್ನಾಟಕ, ಭಾರತ",
  },
});

const RATE_LINKS = ["/", "/prices", "/analytics", "/compare"];
const TOOL_LINKS = ["/sell-or-hold", "/assistant", "/intelligence"];
const SOURCES: Record<CropKey, string[]> = { arecanut: ["MAMCOS", "TSS", "TMS", "TUMCOS", "AGMARKNET"], pepper: ["AGMARKNET", "TSS", "TMS", "TUMCOS"], cardamom: ["Spices Board"] };
/** Another crop's footer lists the pages that crop has, in the same two columns. */
const CROP_RATE_KINDS: PageKind[] = ["rates", "towns", "compare", "prices"], CROP_TOOL_KINDS: PageKind[] = ["sell", "guide"];

/** Instagram and X marks, drawn inline like the WhatsApp one so they take the link's colour and need no extra request. */
function InstagramIcon({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
    <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>;
}
function XIcon({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>;
}

/** The Facebook "f" mark, filled like the YouTube mark so the row reads as one set. */
function FacebookIcon({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v2.9h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
  </svg>;
}

function YouTubeIcon({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
  </svg>;
}

export function SiteFooter() {
  const { language } = useLanguage();
  const copy = COPY[language];
  const theme = useTheme();
  const location = useLocation();
  // The page address goes into the message, so a report says which rates it is about.
  const page = `${typeof window === "undefined" ? "" : window.location.origin}${location.pathname}${location.search}`;
  const whatsapp = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(copy.reportMessage(page))}`;
  const reportEmail = `mailto:${CONTACT.email}?subject=${encodeURIComponent(copy.emailSubject)}&body=${encodeURIComponent(copy.reportMessage(page))}`;
  const crop = cropOfPath(cleanPath(location.pathname));
  const kinds = (list: PageKind[]) => list.flatMap((kind): [string, string][] => crop.pages[kind] ? [[crop.pages[kind]!, copy.kinds[kind]!]] : []);
  const own = (list: string[]) => list.map((to): [string, string] => [to, copy.links[to]]);
  const [rateLinks, toolLinks] = crop.key === "arecanut" ? [own(RATE_LINKS), own(TOOL_LINKS)] : [kinds(CROP_RATE_KINDS), kinds(CROP_TOOL_KINDS)];
  return <footer className="site-footer" lang={language}>
    <div className="site-footer-inner">
      <section className="footer-report" aria-labelledby="footer-report-title">
        <span className="footer-report-badge" aria-hidden="true"><WhatsAppIcon size={24} /></span>
        <div className="footer-report-text"><h2 id="footer-report-title"><span className="label-full">{copy.reportTitle}</span><span className="label-short" aria-hidden="true">{copy.reportTitleShort}</span></h2><p>{copy.reportText}</p></div>
        <div className="footer-report-actions">
          <a className="footer-whatsapp" href={whatsapp} target="_blank" rel="noreferrer" aria-label={copy.reportAria}>
            <WhatsAppIcon /><strong>{copy.reportButton}</strong></a>
          <a className="footer-email" href={reportEmail} aria-label={copy.emailAria} title={copy.emailButton}>
            <Mail size={18} aria-hidden="true" /><strong>{copy.emailButton}</strong></a>
        </div>
      </section>

      <div className="footer-grid">
        <div className="footer-brand">
          <Link to="/" className="footer-logo" aria-label={BRAND[language].name}>
            <img className={`footer-logo-mark${theme === "dark" ? " footer-logo-mark-dark" : ""}`} src={theme === "dark" ? darkLogo : brandIcon} alt="" />
            <span lang={language}><span className="footer-logo-name"><BrandName /></span><span className="footer-logo-descriptor">{BRAND[language].descriptor}</span></span>
          </Link>
          <p className="footer-tagline">{copy.tagline}</p>
          <p className="footer-made"><span className="label-full">{copy.made}</span><span className="label-short" aria-hidden="true">{copy.madeShort}</span></p>
          <address className="footer-contact" aria-label={copy.contact}>
            <a href={`mailto:${CONTACT.email}`}><Mail size={16} aria-hidden="true" />
              <span className="sr-only">{copy.emailLabel}: </span><span translate="no" lang="en">{CONTACT.email}</span></a>
            <a href={`https://wa.me/${CONTACT.whatsapp}`} target="_blank" rel="noreferrer"><WhatsAppIcon size={16} />
              <span className="sr-only">{copy.whatsappLabel}: </span><span translate="no" lang="en">{CONTACT.whatsappDisplay}</span></a>
          </address>
          <ul className="footer-social" aria-label={copy.follow}>
            <li><a href={CONTACT.social.instagram.url} target="_blank" rel="noopener noreferrer" aria-label={copy.onInstagram(CONTACT.social.instagram.handle)}
              title={`@${CONTACT.social.instagram.handle}`}><InstagramIcon /></a></li>
            <li><a href={CONTACT.social.x.url} target="_blank" rel="noopener noreferrer" aria-label={copy.onX(CONTACT.social.x.handle)}
              title={`@${CONTACT.social.x.handle}`}><XIcon /></a></li>
            <li><a href={CONTACT.social.youtube.url} target="_blank" rel="noopener noreferrer" aria-label={copy.onYouTube(CONTACT.social.youtube.handle)}
              title={`@${CONTACT.social.youtube.handle}`}><YouTubeIcon /></a></li>
            <li><a href={CONTACT.social.facebook.url} target="_blank" rel="noopener noreferrer" aria-label={copy.onFacebook(CONTACT.social.facebook.handle)}
              title={CONTACT.social.facebook.handle}><FacebookIcon /></a></li>
            <li><a href={CONTACT.whatsappChannel} target="_blank" rel="noopener noreferrer" aria-label={copy.onWhatsAppChannel}
              title={copy.whatsappChannel}><WhatsAppIcon size={18} /></a></li>
          </ul>
        </div>
        <nav className="footer-column" aria-labelledby="footer-rates"><h2 id="footer-rates">{copy.rates}</h2>
          <ul>{rateLinks.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul></nav>
        <nav className="footer-column" aria-labelledby="footer-tools"><h2 id="footer-tools">{copy.tools}</h2>
          <ul>{toolLinks.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}</ul>
          <h2 id="footer-crops" className="footer-crops-title">{copy.crops}</h2>
          <ul aria-labelledby="footer-crops">{CROPS.map((item) => <li key={item.key}><Link to={item.pages.rates}>{copy.cropPrice(item.name[language])}</Link></li>)}</ul></nav>
        <div className="footer-column"><h2>{copy.sources}</h2>
          <ul className="footer-sources">{SOURCES[crop.key].map((name) => <li key={name}><span lang="en">{name}</span><small>{copy.sourceNotes[name]}</small></li>)}</ul></div>
      </div>

      <p id="data-terms" className="footer-disclaimer">{copy.disclaimerShort
        ? <><span className="label-full">{copy.disclaimer}</span><span className="label-short" aria-hidden="true">{copy.disclaimerShort}</span></>
        : copy.disclaimer}</p>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {BRAND[language].name}<span className="footer-rights">. {copy.rights}</span></span>
        <span className="footer-bottom-meta"><span className="footer-domain" translate="no" lang="en">{CONTACT.domain}</span><span aria-hidden="true">·</span><span>{copy.region}</span></span>
      </div>
    </div>
  </footer>;
}
