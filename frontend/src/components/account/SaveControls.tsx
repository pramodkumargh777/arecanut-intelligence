import { BellPlus, Bookmark, BookmarkCheck, Check, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ALERT_PRICE_MAX, ALERT_PRICE_MIN, REPORT_NAME_MAX, type FavouriteMarket } from "../../../../shared/accounts";
import { AccountError, accountsEnabled, addAlert, addFavourite, addReport, askToSignIn, isFavourite, removeFavourite, useAccount } from "../../services/account";
import { defineCopy, useLanguage } from "../../services/language";
import type { MarketPlace } from "../../services/markets";
import { usePriceWatch } from "../../services/priceWatch";
import { reportOf } from "../../services/reports";
import { VARIETIES } from "../../services/varieties";
import { ACCOUNT_COPY } from "./accountCopy";
import { accountHref } from "./AccountEntry";

const COPY = defineCopy({
  en: {
    follow: "Save to My markets", followShort: "Save market", choose: "Which variety do you want to follow here?", followOne: (place: string, variety: string) => `Save ${place} · ${variety} to My markets`, following: (place: string, variety: string) => `${place} · ${variety} is in My markets`,
    open: "My markets", report: "Save this view", reportName: "Name for this report", save: "Save", cancel: "Cancel", saved: "Saved", openReports: "Saved reports",
    all: (n: number) => `All ${n} varieties`, alert: "Keep this alert in your account", alertSaved: "This alert is in your account", openAlerts: "My alerts",
  },
  kn: {
    follow: "ನನ್ನ ಮಾರುಕಟ್ಟೆಗಳಿಗೆ ಸೇರಿಸಿ", followShort: "ಮಾರುಕಟ್ಟೆ ಉಳಿಸಿ", choose: "ಇಲ್ಲಿ ಯಾವ ತಳಿ ಅನುಸರಿಸಬೇಕು?", followOne: (place: string, variety: string) => `${place} · ${variety} ನನ್ನ ಮಾರುಕಟ್ಟೆಗಳಿಗೆ ಸೇರಿಸಿ`, following: (place: string, variety: string) => `${place} · ${variety} ನನ್ನ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿದೆ`,
    open: "ನನ್ನ ಮಾರುಕಟ್ಟೆಗಳು", report: "ಈ ನೋಟ ಉಳಿಸಿ", reportName: "ಈ ವರದಿಯ ಹೆಸರು", save: "ಉಳಿಸಿ", cancel: "ರದ್ದುಮಾಡಿ", saved: "ಉಳಿದಿದೆ", openReports: "ಉಳಿಸಿದ ವರದಿಗಳು",
    all: (n: number) => `ಎಲ್ಲ ${n} ತಳಿಗಳು`, alert: "ಈ ಅಲರ್ಟ್ ಖಾತೆಯಲ್ಲಿ ಉಳಿಸಿ", alertSaved: "ಈ ಅಲರ್ಟ್ ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿದೆ", openAlerts: "ನನ್ನ ಅಲರ್ಟ್‌ಗಳು",
  },
});

/** Runs one change at a time and turns its failure into words. Busy too while a returning person's account is still loading. */
function useChange() {
  const { language } = useLanguage();
  const loading = useAccount().status === "loading";
  const [changing, setBusy] = useState(false);
  const busy = changing || loading;
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
    if (busy) return false;
    setBusy(true); setError("");
    try { await action(); return true; }
    catch (failure) { setError(ACCOUNT_COPY[language].errors[failure instanceof AccountError ? failure.kind : "failed"]); return false; }
    finally { setBusy(false); }
  }
  return { busy, error, run };
}

function useFollow() {
  const { status } = useAccount();
  const change = useChange();
  function toggle(item: FavouriteMarket, saved: boolean) {
    if (status === "guest") return askToSignIn("markets", { kind: "market", value: item });
    void change.run(() => saved ? removeFavourite(item) : addFavourite(item));
  }
  return { ...change, toggle };
}

/** Town pages: follow this town in one or more of the varieties it reports. */
export function FollowTown({ place, varieties }: { place: MarketPlace; varieties: string[] }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { data } = useAccount();
  const { busy, error, toggle } = useFollow();
  const [open, setOpen] = useState(false), [all, setAll] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null), choices = useRef<HTMLDivElement>(null);
  // On wide screens the choices float over the page, so a press elsewhere or Escape puts them away; the sign-in dialog does not.
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => { const target = event.target as Element; if (!choices.current?.contains(target) && !trigger.current?.contains(target) && !target.closest?.("dialog")) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape" && !document.querySelector("dialog[open]")) { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  if (!accountsEnabled) return null;
  const followed = data.markets.filter((item) => item.market === place.slug);
  const isFollowed = (key: string) => followed.some((saved) => saved.variety === key);
  // The everyday varieties stay on offer when a town has not reported them lately, and a followed one never disappears.
  const varietiesOffered = VARIETIES.filter((item) => item.everyday || varieties.includes(item.key) || isFollowed(item.key));
  const shown = all ? varietiesOffered : varietiesOffered.filter((item) => item.everyday || isFollowed(item.key));
  return <>
    <button ref={trigger} type="button" className={`my-town-save${followed.length ? " is-saved" : ""}`} aria-expanded={open} aria-controls="follow-varieties" onClick={() => setOpen(!open)}>
      {followed.length ? <BookmarkCheck size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}{followed.length ? copy.open : <><span className="label-full">{copy.follow}</span><span className="label-short" aria-hidden="true">{copy.followShort}</span></>}</button>
    {open && <div ref={choices} id="follow-varieties" className="follow-varieties"><p>{copy.choose}</p>
      <div className="follow-chips">{shown.map((item) => {
        const value = { market: place.slug, variety: item.key }, saved = isFavourite(value, data);
        return <button key={item.key} type="button" aria-pressed={saved} disabled={busy} onClick={() => toggle(value, saved)}>{saved ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}{item[language]}</button>;
      })}{shown.length < varietiesOffered.length && <button type="button" className="follow-all" onClick={() => setAll(true)}>{copy.all(varietiesOffered.length)}</button>}</div>
      {followed.length > 0 && <Link to={accountHref("markets")}>{copy.open}</Link>}
      {error && <p className="account-problem" role="alert">{error}</p>}
    </div>}
  </>;
}

/** Home page, once a town is chosen: follow that town and variety in one tap. */
export function FollowMarket({ place, variety }: { place: MarketPlace; variety: { key: string; en: string; kn: string } }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { data } = useAccount();
  const { busy, error, toggle } = useFollow();
  if (!accountsEnabled) return null;
  const value = { market: place.slug, variety: variety.key }, saved = isFavourite(value, data);
  return <div className="follow-market" data-nosnippet="">
    <button type="button" className={`my-town-save${saved ? " is-saved" : ""}`} aria-pressed={saved} disabled={busy} onClick={() => toggle(value, saved)}>
      {saved ? <BookmarkCheck size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}{(saved ? copy.following : copy.followOne)(place[language], variety[language])}</button>
    {saved && <Link to={accountHref("markets")}>{copy.open}</Link>}
    {error && <p className="account-problem" role="alert">{error}</p>}
  </div>;
}

/** Beside the source on Prices, Compare, Price trends and Overview: keep the filters now on screen. */
export function SaveReport({ feed, feedName }: { feed: string; feedName: string }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const { status } = useAccount();
  const { busy, error, run } = useChange();
  const [name, setName] = useState<string | null>(null);
  const view = reportOf(pathname, params, feed);
  // Changing the view makes it a new, unsaved one.
  const address = `${pathname}?${params}`;
  const [savedAt, setSavedAt] = useState("");
  if (!accountsEnabled || !view) return null;
  if (name === null) {
    if (savedAt === address) return <Link className="button-secondary save-report" to={accountHref("reports")}><Check size={16} aria-hidden="true" />{copy.openReports}</Link>;
    const suggestion = [feedName, view.params.variety, view.params.branch, view.params.search].filter(Boolean).join(" · ").slice(0, REPORT_NAME_MAX);
    return <button type="button" className="button-secondary save-report" onClick={() => setName(suggestion)}><Bookmark size={16} aria-hidden="true" />{copy.report}</button>;
  }
  return <form className="save-report-form" onSubmit={(event) => {
    event.preventDefault();
    const value = { ...view, name: name.trim() };
    if (!value.name) return;
    if (status === "guest") { askToSignIn("reports", { kind: "report", value }); return; }
    void run(() => addReport(value)).then((done) => { if (done) { setSavedAt(address); setName(null); } });
  }}>
    <label className="filter-control"><span>{copy.reportName}</span><input autoFocus required value={name} maxLength={REPORT_NAME_MAX} onChange={(event) => setName(event.target.value)} /></label>
    <button className="button-primary" disabled={busy}>{copy.save}</button>
    <button type="button" className="button-secondary" onClick={() => setName(null)}>{copy.cancel}</button>
    {error && <p className="account-problem" role="alert">{error}</p>}
  </form>;
}

/** Under the home page's price watch, once one is set: keep a copy in the account. The watch itself needs no account. */
export function KeepAlert({ variety }: { variety: string }) {
  const { language } = useLanguage();
  const copy = COPY[language];
  const { status, data } = useAccount();
  const watch = usePriceWatch(variety);
  const { busy, error, run } = useChange();
  if (!accountsEnabled || !watch || watch.price < ALERT_PRICE_MIN || watch.price > ALERT_PRICE_MAX) return null;
  const value = { market: null, variety, type: "at_or_above" as const, price: watch.price };
  const kept = data.alerts.some((alert) => alert.market === null && alert.variety === variety && alert.type === "at_or_above" && alert.price === watch.price);
  return <div className="follow-market" data-nosnippet="">
    {kept ? <><span className="follow-kept"><Check size={16} aria-hidden="true" />{copy.alertSaved}</span><Link to={accountHref("alerts")}>{copy.openAlerts}</Link></>
      : <button type="button" className="my-town-save" disabled={busy} onClick={() => status === "guest" ? askToSignIn("alerts", { kind: "alert", value }) : void run(() => addAlert(value))}><BellPlus size={16} aria-hidden="true" />{copy.alert}</button>}
    {error && <p className="account-problem" role="alert">{error} <Link to={accountHref("alerts")}>{copy.openAlerts}</Link></p>}
  </div>;
}
