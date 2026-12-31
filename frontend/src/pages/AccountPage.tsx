import { ArrowDown, ArrowUp, Bookmark, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ALERT_PRICE_MAX, ALERT_PRICE_MIN, REPORT_NAME_MAX, type AccountAlert, type AlertType, type FavouriteMarket, type SavedReport } from "../../../shared/accounts";
import { calendarTodayIST } from "../../../shared/dates";
import { ACCOUNT_COPY } from "../components/account/accountCopy";
import { ACCOUNT_VIEWS, accountHref, Avatar, type AccountView } from "../components/account/AccountEntry";
import { OFFER_IMPORT_EVENT } from "../components/account/AccountHost";
import { GoogleButton } from "../components/account/GoogleButton";
import { SelectField } from "../components/SelectPopover";
import { EmptyState, ErrorState, LoadingState } from "../components/State";
import { AccountError, accountsEnabled, accountState, addAlert, addFavourite, deleteAccount, loadAccount, mayBeSignedIn, removeAlert, removeFavourite, removeReport, renameReport, reorderFavourites, signOut, updateAlert, useAccount } from "../services/account";
import { deviceOffer } from "../services/deviceImport";
import { useFavouriteRates } from "../services/favouriteRates";
import { defineCopy, formatDate, useLanguage } from "../services/language";
import { MARKET_PLACES, marketBySlug, marketPath } from "../services/markets";
import { reportHref } from "../services/reports";
import { track } from "../services/track";
import { VARIETIES } from "../services/varieties";
import { NotFoundPage } from "./NotFoundPage";

const COPY = defineCopy({
  en: {
    title: "Your account", views: "Account sections",
    marketsLead: "The markets you follow, on every device you sign in on. My town stays a separate choice on each device.",
    noMarkets: "No markets yet", noMarketsHint: "Add one below, or use “Save to My markets” on any town page.",
    addMarket: "Add a market", town: "Town", variety: "Variety", add: "Add", noRate: "No report in the last 45 days.", loadingRate: "Loading rate…", rateFailed: "The rate could not be loaded.",
    up: (name: string) => `Move ${name} up`, down: (name: string) => `Move ${name} down`, remove: (name: string) => `Remove ${name}`,
    alertsLead: "Your price alerts, saved to your account.",
    pending: "Messages are not sent yet", pendingText: "You can set up and manage alerts now, but Adike Naadi does not send emails or phone notifications so far. Nothing will reach you until delivery is built and tested. Until then, check the rates shown here.",
    noAlerts: "No alerts yet", addAlert: "Add an alert", any: "Any cooperative (best rate)", when: "When the rate is", above: "at or above", below: "at or below", price: "Price, ₹ per quintal",
    priceHint: `₹${ALERT_PRICE_MIN.toLocaleString("en-IN")} to ₹${ALERT_PRICE_MAX.toLocaleString("en-IN")}`, active: "On", email: "Email me once messages start", update: "Save price",
    reportsLead: "Views you saved from Explore prices, Compare, Price trends and Overview. They open with today's data.",
    noReports: "No reports yet", noReportsHint: "Open a prices page, set the filters you want and choose “Save this view”.", openPrices: "Explore prices",
    savedOn: (date: string) => `Saved ${date}`, rename: "Rename", save: "Save", cancel: "Cancel", name: "Report name",
    info: "Your details", since: (date: string) => `Account created ${date}`, fromGoogle: "Your name, email and photo come from Google and are refreshed each time you sign in.",
    device: "Saved on this device", deviceText: "Add this device's towns and price watches to your account. Nothing already in your account is replaced.", deviceButton: "Choose what to add", deviceNone: "Everything saved on this device is already in your account.",
    stored: "What we store", storedItems: ["Your name, email address, profile photo link and Google account number, from Google.", "When you created the account and last signed in, and a sign-in record for each device for up to 30 days after its last use.", "The markets, alerts and reports you save."],
    notStored: "We never see your Google password, and we do not ask Google for anything else.",
    remove_: "Delete account", removeText: "This permanently deletes your details, My markets, My alerts, saved reports and every signed-in session. It cannot be undone. My town and anything else saved on this device stay on the device.",
    removeStart: "Delete my account", removeConfirm: "Yes, delete everything", removeAsk: "Delete your account and everything saved in it?", removing: "Deleting…",
    signedOutText: "Sign in to see what you have saved.",
    privacy: "Privacy policy",
  },
  kn: {
    title: "ನಿಮ್ಮ ಖಾತೆ", views: "ಖಾತೆಯ ವಿಭಾಗಗಳು",
    marketsLead: "ನೀವು ಅನುಸರಿಸುವ ಮಾರುಕಟ್ಟೆಗಳು, ನೀವು ಸೈನ್ ಇನ್ ಆಗುವ ಎಲ್ಲ ಸಾಧನಗಳಲ್ಲಿ. “ನನ್ನ ಊರು” ಪ್ರತಿ ಸಾಧನದಲ್ಲಿ ಪ್ರತ್ಯೇಕ ಆಯ್ಕೆ.",
    noMarkets: "ಇನ್ನೂ ಮಾರುಕಟ್ಟೆ ಸೇರಿಸಿಲ್ಲ", noMarketsHint: "ಕೆಳಗೆ ಸೇರಿಸಿ, ಅಥವಾ ಯಾವುದೇ ಊರಿನ ಪುಟದಲ್ಲಿ “ನನ್ನ ಮಾರುಕಟ್ಟೆಗಳಿಗೆ ಸೇರಿಸಿ” ಒತ್ತಿ.",
    addMarket: "ಮಾರುಕಟ್ಟೆ ಸೇರಿಸಿ", town: "ಊರು", variety: "ತಳಿ", add: "ಸೇರಿಸಿ", noRate: "ಕಳೆದ 45 ದಿನಗಳಲ್ಲಿ ವರದಿ ಇಲ್ಲ.", loadingRate: "ದರ ಲೋಡ್ ಆಗುತ್ತಿದೆ…", rateFailed: "ದರ ಲೋಡ್ ಆಗಲಿಲ್ಲ.",
    up: (name: string) => `${name} ಮೇಲಕ್ಕೆ ಸರಿಸಿ`, down: (name: string) => `${name} ಕೆಳಕ್ಕೆ ಸರಿಸಿ`, remove: (name: string) => `${name} ತೆಗೆಯಿರಿ`,
    alertsLead: "ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ಉಳಿಸಿದ ದರ ಅಲರ್ಟ್‌ಗಳು.",
    pending: "ಸಂದೇಶಗಳನ್ನು ಇನ್ನೂ ಕಳುಹಿಸುತ್ತಿಲ್ಲ", pendingText: "ಈಗ ಅಲರ್ಟ್‌ಗಳನ್ನು ಮಾಡಿ ನಿರ್ವಹಿಸಬಹುದು, ಆದರೆ ಅಡಿಕೆ ನಾಡಿ ಸದ್ಯಕ್ಕೆ ಇಮೇಲ್ ಅಥವಾ ಫೋನ್ ಸೂಚನೆ ಕಳುಹಿಸುವುದಿಲ್ಲ. ಆ ವ್ಯವಸ್ಥೆ ಸಿದ್ಧವಾಗಿ ಪರೀಕ್ಷೆಯಾಗುವವರೆಗೆ ನಿಮಗೆ ಯಾವ ಸಂದೇಶವೂ ಬರುವುದಿಲ್ಲ. ಅಲ್ಲಿಯವರೆಗೆ ಇಲ್ಲಿ ಕಾಣುವ ದರ ನೋಡಿ.",
    noAlerts: "ಇನ್ನೂ ಅಲರ್ಟ್ ಇಲ್ಲ", addAlert: "ಅಲರ್ಟ್ ಸೇರಿಸಿ", any: "ಯಾವುದೇ ಸಹಕಾರಿ ಸಂಘ (ಅತ್ಯುತ್ತಮ ದರ)", when: "ದರ ಹೀಗಿದ್ದಾಗ", above: "ಇಷ್ಟು ಅಥವಾ ಹೆಚ್ಚು", below: "ಇಷ್ಟು ಅಥವಾ ಕಡಿಮೆ", price: "ದರ, ಪ್ರತಿ ಕ್ವಿಂಟಾಲ್‌ಗೆ ₹",
    priceHint: `₹${ALERT_PRICE_MIN.toLocaleString("en-IN")} ರಿಂದ ₹${ALERT_PRICE_MAX.toLocaleString("en-IN")}`, active: "ಆನ್", email: "ಸಂದೇಶ ಶುರುವಾದಾಗ ಇಮೇಲ್ ಮಾಡಿ", update: "ದರ ಉಳಿಸಿ",
    reportsLead: "ಮಾರುಕಟ್ಟೆ ದರಗಳು, ಹೋಲಿಕೆ, ದರ ಪ್ರವೃತ್ತಿ ಮತ್ತು ಸಮಗ್ರ ನೋಟದಿಂದ ನೀವು ಉಳಿಸಿದವು. ಇಂದಿನ ಮಾಹಿತಿಯೊಂದಿಗೆ ತೆರೆಯುತ್ತವೆ.",
    noReports: "ಇನ್ನೂ ವರದಿ ಇಲ್ಲ", noReportsHint: "ದರಗಳ ಪುಟ ತೆರೆದು, ಬೇಕಾದ ಫಿಲ್ಟರ್ ಆರಿಸಿ “ಈ ನೋಟ ಉಳಿಸಿ” ಒತ್ತಿ.", openPrices: "ಮಾರುಕಟ್ಟೆ ದರಗಳು",
    savedOn: (date: string) => `${date} ರಂದು ಉಳಿಸಿದ್ದು`, rename: "ಹೆಸರು ಬದಲಿಸಿ", save: "ಉಳಿಸಿ", cancel: "ರದ್ದುಮಾಡಿ", name: "ವರದಿಯ ಹೆಸರು",
    info: "ನಿಮ್ಮ ವಿವರ", since: (date: string) => `ಖಾತೆ ತೆರೆದ ದಿನ ${date}`, fromGoogle: "ಹೆಸರು, ಇಮೇಲ್ ಮತ್ತು ಫೋಟೋ Google ನಿಂದ ಬರುತ್ತವೆ; ಪ್ರತಿ ಸೈನ್ ಇನ್‌ನಲ್ಲಿ ಹೊಸದಾಗುತ್ತವೆ.",
    device: "ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ್ದು", deviceText: "ಈ ಸಾಧನದ ಊರು ಮತ್ತು ದರ ಅಲರ್ಟ್‌ಗಳನ್ನು ಖಾತೆಗೆ ಸೇರಿಸಿ. ಖಾತೆಯಲ್ಲಿ ಈಗಾಗಲೇ ಇರುವುದು ಬದಲಾಗುವುದಿಲ್ಲ.", deviceButton: "ಸೇರಿಸಬೇಕಾದದ್ದನ್ನು ಆರಿಸಿ", deviceNone: "ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ್ದೆಲ್ಲ ಈಗಾಗಲೇ ಖಾತೆಯಲ್ಲಿದೆ.",
    stored: "ನಾವು ಏನನ್ನು ಇಡುತ್ತೇವೆ", storedItems: ["Google ನಿಂದ: ನಿಮ್ಮ ಹೆಸರು, ಇಮೇಲ್, ಫೋಟೋ ಕೊಂಡಿ ಮತ್ತು Google ಖಾತೆ ಸಂಖ್ಯೆ.", "ಖಾತೆ ತೆರೆದ ಮತ್ತು ಕೊನೆಯ ಸೈನ್ ಇನ್ ಸಮಯ; ಪ್ರತಿ ಸಾಧನದ ಸೈನ್ ಇನ್ ದಾಖಲೆ, ಕೊನೆಯ ಬಳಕೆಯ ನಂತರ ಗರಿಷ್ಠ 30 ದಿನ.", "ನೀವು ಉಳಿಸಿದ ಮಾರುಕಟ್ಟೆ, ಅಲರ್ಟ್ ಮತ್ತು ವರದಿಗಳು."],
    notStored: "ನಿಮ್ಮ Google ಪಾಸ್‌ವರ್ಡ್ ನಮಗೆ ಕಾಣುವುದಿಲ್ಲ. Google ನಿಂದ ಬೇರೆ ಏನನ್ನೂ ಕೇಳುವುದಿಲ್ಲ.",
    remove_: "ಖಾತೆ ಅಳಿಸಿ", removeText: "ನಿಮ್ಮ ವಿವರ, ನನ್ನ ಮಾರುಕಟ್ಟೆಗಳು, ಅಲರ್ಟ್‌ಗಳು, ಉಳಿಸಿದ ವರದಿಗಳು ಮತ್ತು ಎಲ್ಲ ಸಾಧನಗಳ ಸೈನ್ ಇನ್ ಶಾಶ್ವತವಾಗಿ ಅಳಿಯುತ್ತವೆ. ಮರಳಿ ಪಡೆಯಲಾಗುವುದಿಲ್ಲ. ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಿದ ನನ್ನ ಊರು ಮುಂತಾದವು ಹಾಗೆಯೇ ಇರುತ್ತವೆ.",
    removeStart: "ನನ್ನ ಖಾತೆ ಅಳಿಸಿ", removeConfirm: "ಹೌದು, ಎಲ್ಲವನ್ನೂ ಅಳಿಸಿ", removeAsk: "ನಿಮ್ಮ ಖಾತೆ ಮತ್ತು ಅದರಲ್ಲಿ ಉಳಿಸಿದ ಎಲ್ಲವನ್ನೂ ಅಳಿಸಬೇಕೇ?", removing: "ಅಳಿಸಲಾಗುತ್ತಿದೆ…",
    signedOutText: "ನೀವು ಉಳಿಸಿದ್ದನ್ನು ನೋಡಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    privacy: "ಗೌಪ್ಯತಾ ನೀತಿ",
  },
});

const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
type Run = (action: () => Promise<void>) => Promise<boolean>;

function useNames() {
  const { language } = useLanguage();
  const town = (slug: string) => marketBySlug(slug)?.[language] ?? slug;
  const variety = (key: string) => VARIETIES.find((item) => item.key === key)?.[language] ?? key;
  return { town, variety, of: (item: FavouriteMarket) => `${town(item.market)} · ${variety(item.variety)}` };
}

/** Each source's latest rate for a followed town and variety. */
function Rates({ item }: { item: FavouriteMarket }) {
  const place = marketBySlug(item.market), variety = VARIETIES.find((entry) => entry.key === item.variety);
  return place && variety ? <RateLines place={place} variety={variety} /> : null;
}
function RateLines({ place, variety }: { place: NonNullable<ReturnType<typeof marketBySlug>>; variety: typeof VARIETIES[number] }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { rates, waiting, failed } = useFavouriteRates(place, variety, calendarTodayIST());
  if (!rates.length) return <p className="account-muted">{waiting ? copy.loadingRate : failed ? copy.rateFailed : copy.noRate}</p>;
  return <ul className="account-rates">{rates.map((rate) => <li key={rate.source}><strong>{rupees(rate.price)}</strong><span>{rate.source} · {formatDate(rate.date, language)}</span></li>)}</ul>;
}

function TownAndVariety({ market, variety, anyLabel, onMarket, onVariety }: { market: string; variety: string; anyLabel?: string; onMarket: (value: string) => void; onVariety: (value: string) => void }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  return <>
    <SelectField label={copy.town} value={market} onChange={onMarket} options={[...(anyLabel ? [{ value: "", label: anyLabel }] : []),
      ...MARKET_PLACES.map((place) => ({ value: place.slug, label: place[language], hint: place.district[language], keywords: [place.en, place.kn, place.alias ?? ""] }))]} />
    <SelectField label={copy.variety} value={variety} onChange={onVariety} options={VARIETIES.map((item) => ({ value: item.key, label: item[language], keywords: [item.en, item.kn] }))} />
  </>;
}

function Markets({ run, busy }: { run: Run; busy: boolean }) {
  const { language } = useLanguage();
  const copy = COPY[language], names = useNames();
  const { data: { markets } } = useAccount();
  const [market, setMarket] = useState(MARKET_PLACES[0].slug), [variety, setVariety] = useState("rashi");
  useEffect(() => { track("my_markets_opened"); }, []);
  function move(index: number, by: number) {
    const next = [...markets];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    void run(() => reorderFavourites(next));
  }
  return <>
    <p className="account-lead">{copy.marketsLead}</p>
    {markets.length ? <ol className="account-list">{markets.map((item, index) => {
      const name = names.of(item);
      return <li key={`${item.market}/${item.variety}`} className="panel account-row">
        <div className="account-row-main"><h2><Link to={marketPath(item.market)}>{name}</Link></h2><Rates item={item} /></div>
        <div className="account-row-tools">
          <button type="button" className="icon-button" aria-label={copy.up(name)} title={copy.up(name)} disabled={busy || index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></button>
          <button type="button" className="icon-button" aria-label={copy.down(name)} title={copy.down(name)} disabled={busy || index === markets.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button>
          <button type="button" className="icon-button" aria-label={copy.remove(name)} title={copy.remove(name)} disabled={busy} onClick={() => void run(() => removeFavourite(item))}><Trash2 size={16} /></button>
        </div></li>;
    })}</ol> : <EmptyState title={copy.noMarkets}>{copy.noMarketsHint}</EmptyState>}
    <section className="panel"><h2 className="account-h2">{copy.addMarket}</h2>
      <form className="account-form" onSubmit={(event) => { event.preventDefault(); void run(() => addFavourite({ market, variety })); }}>
        <TownAndVariety market={market} variety={variety} onMarket={setMarket} onVariety={setVariety} />
        <button className="button-primary" disabled={busy}><Bookmark size={16} aria-hidden="true" />{copy.add}</button>
      </form></section>
  </>;
}

function AlertRow({ alert, run, busy }: { alert: AccountAlert; run: Run; busy: boolean }) {
  const { language } = useLanguage();
  const copy = COPY[language], names = useNames();
  const [price, setPrice] = useState(String(alert.price));
  useEffect(() => setPrice(String(alert.price)), [alert.price]);
  const name = `${alert.market ? names.town(alert.market) : copy.any} · ${names.variety(alert.variety)}`;
  return <li className="panel account-row">
    <div className="account-row-main"><h2>{name}</h2><p className="account-muted">{copy.when} {alert.type === "at_or_above" ? copy.above : copy.below} {rupees(alert.price)}</p>
      {alert.market && <Rates item={{ market: alert.market, variety: alert.variety }} />}
      <form className="account-form" onSubmit={(event) => { event.preventDefault(); void run(() => updateAlert(alert.id, { price: Number(price) })); }}>
        <label className="filter-control"><span>{copy.price}</span><input type="number" inputMode="numeric" required min={ALERT_PRICE_MIN} max={ALERT_PRICE_MAX} step={1} value={price} onChange={(event) => setPrice(event.target.value)} /></label>
        {Number(price) !== alert.price && <button className="button-secondary" disabled={busy}>{copy.update}</button>}
      </form>
      <div className="account-checks account-checks-row">
        <label><input type="checkbox" checked={alert.active} disabled={busy} onChange={(event) => void run(() => updateAlert(alert.id, { active: event.target.checked }))} /><span>{copy.active}</span></label>
        <label><input type="checkbox" checked={alert.channel === "email"} disabled={busy} onChange={(event) => void run(() => updateAlert(alert.id, { channel: event.target.checked ? "email" : "site" }))} /><span>{copy.email}</span></label>
      </div></div>
    <div className="account-row-tools"><button type="button" className="icon-button" aria-label={copy.remove(name)} title={copy.remove(name)} disabled={busy} onClick={() => void run(() => removeAlert(alert.id))}><Trash2 size={16} /></button></div>
  </li>;
}

function Alerts({ run, busy }: { run: Run; busy: boolean }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { data: { alerts, markets } } = useAccount();
  const [market, setMarket] = useState(markets[0]?.market ?? ""), [variety, setVariety] = useState(markets[0]?.variety ?? "rashi");
  const [type, setType] = useState<AlertType>("at_or_above"), [price, setPrice] = useState("");
  const started = useRef(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(() => addAlert({ market: market || null, variety, type, price: Number(price) })).then((done) => { if (done) { setPrice(""); started.current = false; } });
  }
  return <>
    <p className="account-lead">{copy.alertsLead}</p>
    <div className="account-pending" role="note"><strong>{copy.pending}</strong><p>{copy.pendingText}</p></div>
    {alerts.length ? <ul className="account-list">{alerts.map((alert) => <AlertRow key={alert.id} alert={alert} run={run} busy={busy} />)}</ul> : <EmptyState title={copy.noAlerts} />}
    <section className="panel"><h2 className="account-h2">{copy.addAlert}</h2>
      <form className="account-form" onSubmit={submit} onFocus={() => { if (!started.current) { started.current = true; track("alert_setup_started"); } }}>
        <TownAndVariety market={market} variety={variety} anyLabel={copy.any} onMarket={setMarket} onVariety={setVariety} />
        <SelectField label={copy.when} value={type} searchable={false} onChange={(value) => setType(value as AlertType)} options={[{ value: "at_or_above", label: copy.above }, { value: "at_or_below", label: copy.below }]} />
        <label className="filter-control"><span>{copy.price}</span><input type="number" inputMode="numeric" required min={ALERT_PRICE_MIN} max={ALERT_PRICE_MAX} step={1} placeholder={copy.priceHint} value={price} onChange={(event) => setPrice(event.target.value)} /></label>
        <button className="button-primary" disabled={busy}>{copy.addAlert}</button>
      </form></section>
  </>;
}

function ReportRow({ report, run, busy }: { report: SavedReport; run: Run; busy: boolean }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const [name, setName] = useState<string | null>(null);
  return <li className="panel account-row">
    {name === null ? <div className="account-row-main"><h2><Link to={reportHref(report, calendarTodayIST())}>{report.name}</Link></h2>
      <p className="account-muted">{[report.params.feed?.toUpperCase().replace("OFFICIAL", "APMC"), report.params.variety, report.params.branch].filter(Boolean).join(" · ")} · {copy.savedOn(formatDate(report.created_at.slice(0, 10), language))}</p></div>
      : <form className="account-form account-row-main" onSubmit={(event) => { event.preventDefault(); if (name.trim()) void run(() => renameReport(report.id, name.trim())).then((done) => { if (done) setName(null); }); }}>
        <label className="filter-control"><span>{copy.name}</span><input autoFocus required maxLength={REPORT_NAME_MAX} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <button className="button-primary" disabled={busy}>{copy.save}</button><button type="button" className="button-secondary" onClick={() => setName(null)}>{copy.cancel}</button></form>}
    <div className="account-row-tools">{name === null && <button type="button" className="button-secondary" onClick={() => setName(report.name)}>{copy.rename}</button>}
      <button type="button" className="icon-button" aria-label={copy.remove(report.name)} title={copy.remove(report.name)} disabled={busy} onClick={() => void run(() => removeReport(report.id))}><Trash2 size={16} /></button></div>
  </li>;
}

function Reports({ run, busy }: { run: Run; busy: boolean }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { data: { reports } } = useAccount();
  return <><p className="account-lead">{copy.reportsLead}</p>
    {reports.length ? <ul className="account-list">{reports.map((report) => <ReportRow key={report.id} report={report} run={run} busy={busy} />)}</ul>
      : <EmptyState title={copy.noReports}>{copy.noReportsHint} <Link to="/prices">{copy.openPrices}</Link></EmptyState>}</>;
}

function SettingsView({ run, busy }: { run: Run; busy: boolean }) {
  const { language } = useLanguage();
  const copy = COPY[language], shared = ACCOUNT_COPY[language];
  const { user, data } = useAccount();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  if (!user) return null;
  const offer = deviceOffer(data), hasOffer = offer.towns.length + offer.alerts.length > 0;
  const leave = (action: () => Promise<void>) => void run(action).then((done) => { if (done) navigate("/"); });
  return <>
    <section className="panel"><h2 className="account-h2">{copy.info}</h2>
      <div className="account-identity"><Avatar px={48} /><p><strong>{user.name}</strong><span>{user.email}</span><span className="account-muted">{copy.since(formatDate(user.created_at.slice(0, 10), language))}</span></p></div>
      <p className="account-muted">{copy.fromGoogle}</p>
      <button type="button" className="button-secondary" disabled={busy} onClick={() => leave(signOut)}>{shared.signOut}</button></section>
    <section className="panel"><h2 className="account-h2">{copy.device}</h2><p className="account-muted">{hasOffer ? copy.deviceText : copy.deviceNone}</p>
      {hasOffer && <button type="button" className="button-secondary" onClick={() => window.dispatchEvent(new Event(OFFER_IMPORT_EVENT))}>{copy.deviceButton}</button>}</section>
    <section className="panel"><h2 className="account-h2">{copy.stored}</h2><ul className="account-stored">{copy.storedItems.map((item) => <li key={item}>{item}</li>)}</ul>
      <p className="account-muted">{copy.notStored} <a href="/privacy">{copy.privacy}</a></p></section>
    <section className="panel"><h2 className="account-h2">{copy.remove_}</h2><p className="account-muted">{copy.removeText}</p>
      {confirming ? <div className="account-confirm" role="group" aria-label={copy.removeAsk}><strong>{copy.removeAsk}</strong>
        <button type="button" className="reject-button" disabled={busy} onClick={() => leave(deleteAccount)}>{busy ? copy.removing : copy.removeConfirm}</button>
        <button type="button" className="button-secondary" autoFocus onClick={() => setConfirming(false)}>{copy.cancel}</button></div>
        : <button type="button" className="button-secondary account-danger" onClick={() => setConfirming(true)}>{copy.removeStart}</button>}</section>
  </>;
}

const VIEWS: Record<AccountView, (props: { run: Run; busy: boolean }) => ReactNode> = { markets: Markets, alerts: Alerts, reports: Reports, settings: SettingsView };

/** The signed-in person's own page: their markets, alerts, reports and settings. */
export function AccountPage() {
  const { language } = useLanguage();
  const copy = COPY[language], shared = ACCOUNT_COPY[language];
  const { status } = useAccount();
  const [params] = useSearchParams();
  const view = ACCOUNT_VIEWS.find((item) => item.key === params.get("view"))?.key ?? "markets";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Opening the page fetches the list again, so changes made on another device show here.
  useEffect(() => { if (accountState().status === "signed-in") void loadAccount(); }, []);
  useEffect(() => setError(""), [view]);
  const run: Run = async (action) => {
    if (busy) return false;
    setBusy(true); setError("");
    try { await action(); return true; }
    catch (failure) {
      const kind = failure instanceof AccountError ? failure.kind : "failed";
      if (kind === "stale") await loadAccount();
      setError(shared.errors[kind]);
      return false;
    } finally { setBusy(false); }
  };
  if (!accountsEnabled) return <NotFoundPage />;
  const View = VIEWS[view];
  return <div className="page-stack account-page" lang={language}>
    <section className="page-heading"><div><h1>{status === "signed-in" ? shared[view] : copy.title}</h1></div></section>
    {status === "signed-in" ? <>
      <nav className="account-tabs" aria-label={copy.views}>{ACCOUNT_VIEWS.map(({ key, icon: Icon }) => <Link key={key} to={accountHref(key)} aria-current={key === view ? "page" : undefined}><Icon size={16} aria-hidden="true" />{shared[key]}</Link>)}</nav>
      {error && <p className="account-problem" role="alert">{error}</p>}
      <View run={run} busy={busy} />
    </> : status === "unreachable" ? <ErrorState error={new Error(shared.errors.network)} retryLabel={shared.retry} onRetry={() => void loadAccount()} />
      : status === "loading" || mayBeSignedIn() ? <LoadingState label={copy.title} />
        : <section className="panel account-signed-out"><h2>{shared.cta}</h2><p>{copy.signedOutText}</p><GoogleButton /><p className="account-fine">{shared.optional} {shared.privacyLead} <a href="/privacy">{copy.privacy}</a></p></section>}
  </div>;
}
