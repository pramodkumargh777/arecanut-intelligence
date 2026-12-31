import { Plus } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ACCOUNT_COPY } from "../components/account/accountCopy";
import { ACCOUNT_VIEWS, accountHref, type AccountView } from "../components/account/AccountEntry";
import { AlertsView } from "../components/account/AlertsView";
import { GoogleButton } from "../components/account/GoogleButton";
import { MarketsView } from "../components/account/MarketsView";
import type { Run, ViewProps } from "../components/account/parts";
import { ReportsView } from "../components/account/ReportsView";
import { SettingsView } from "../components/account/SettingsView";
import { AccountBenefits, AccountPrivacyNote } from "../components/account/SignInDialog";
import { ErrorState, SkeletonRows } from "../components/State";
import { AccountError, accountsEnabled, accountState, loadAccount, mayBeSignedIn, useAccount } from "../services/account";
import { defineCopy, useLanguage } from "../services/language";
import { NotFoundPage } from "./NotFoundPage";

const COPY = defineCopy({
  en: {
    views: "Account sections", loading: "Loading your account", signedOutText: "Sign in to see what you have saved, on any device.",
    leads: {
      markets: "The towns and varieties you follow, on every device you sign in on.",
      alerts: "The prices you are waiting for.",
      reports: "Views you saved from the prices pages. They reopen with today's data.",
      settings: "Your details, this device's preferences and your data.",
    } as Record<AccountView, string>,
    add: { markets: "Add market", alerts: "Add alert" } as Partial<Record<AccountView, string>>,
  },
  kn: {
    views: "ಖಾತೆಯ ವಿಭಾಗಗಳು", loading: "ನಿಮ್ಮ ಖಾತೆ ತೆರೆಯುತ್ತಿದೆ", signedOutText: "ನೀವು ಉಳಿಸಿದ್ದನ್ನು ಯಾವುದೇ ಸಾಧನದಲ್ಲಿ ನೋಡಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    leads: {
      markets: "ನೀವು ಅನುಸರಿಸುವ ಊರು ಮತ್ತು ತಳಿಗಳು, ನೀವು ಸೈನ್ ಇನ್ ಆಗುವ ಎಲ್ಲ ಸಾಧನಗಳಲ್ಲಿ.",
      alerts: "ನೀವು ಕಾಯುತ್ತಿರುವ ದರಗಳು.",
      reports: "ದರಗಳ ಪುಟಗಳಿಂದ ನೀವು ಉಳಿಸಿದ ನೋಟಗಳು. ಇಂದಿನ ಮಾಹಿತಿಯೊಂದಿಗೆ ತೆರೆಯುತ್ತವೆ.",
      settings: "ನಿಮ್ಮ ವಿವರ, ಈ ಸಾಧನದ ಆಯ್ಕೆಗಳು ಮತ್ತು ನಿಮ್ಮ ಮಾಹಿತಿ.",
    } as Record<AccountView, string>,
    add: { markets: "ಮಾರುಕಟ್ಟೆ ಸೇರಿಸಿ", alerts: "ಅಲರ್ಟ್ ಸೇರಿಸಿ" } as Partial<Record<AccountView, string>>,
  },
});

const VIEWS: Record<AccountView, (props: ViewProps) => ReactNode> = { markets: MarketsView, alerts: AlertsView, reports: ReportsView, settings: SettingsView };

/** The four sections as tabs, with how much each holds. On phones they scroll sideways and the open one is brought into view. */
function Tabs({ view, label, counts }: { view: AccountView; label: string; counts: Partial<Record<AccountView, number>> }) {
  const { language } = useLanguage();
  const nav = useRef<HTMLElement>(null);
  // The counts arrive with the account and widen the tabs, so the open one is placed again then.
  const widths = ACCOUNT_VIEWS.map(({ key }) => counts[key] ?? 0).join();
  useEffect(() => {
    const row = nav.current, tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [view, language, widths]);
  return <nav ref={nav} className="account-tabs" aria-label={label}>{ACCOUNT_VIEWS.map(({ key, icon: Icon }) => <Link key={key} to={accountHref(key)} aria-current={key === view ? "page" : undefined}>
    <Icon size={16} aria-hidden="true" />{ACCOUNT_COPY[language][key]}{counts[key] ? <span className="account-tab-count">{counts[key]}</span> : null}</Link>)}</nav>;
}

/** The signed-in person's own page: their markets, alerts, reports and settings. */
export function AccountPage() {
  const { language } = useLanguage();
  const copy = COPY[language], shared = ACCOUNT_COPY[language];
  const { status, data } = useAccount();
  const [params] = useSearchParams();
  const view = ACCOUNT_VIEWS.find((item) => item.key === params.get("view"))?.key ?? "markets";
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [adding, setAdding] = useState(false);
  // Opening the page fetches the list again, so changes made on another device show here.
  useEffect(() => { if (accountState().status === "signed-in") void loadAccount(); }, []);
  useEffect(() => { setError(""); setAdding(false); }, [view]);
  // The form takes the keyboard when it opens, and the button that opened it takes it back when it closes.
  const opened = useRef(false), opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (adding) document.querySelector<HTMLElement>("#account-compose button")?.focus();
    else if (opened.current && document.activeElement === document.body) opener.current?.focus();
    opened.current = adding;
  }, [adding]);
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
  const signedIn = status === "signed-in";
  if (!signedIn && status !== "unreachable" && status !== "loading" && !mayBeSignedIn()) {
    return <div className="page-stack account-page" lang={language}><section className="panel account-signed-out">
      <h1>{shared.cta}</h1><p>{copy.signedOutText}</p><AccountBenefits /><GoogleButton /><AccountPrivacyNote /></section></div>;
  }
  const View = VIEWS[view], filled = view === "markets" ? data.markets.length : view === "alerts" ? data.alerts.length : 0;
  return <div className="page-stack account-page" lang={language}>
    <header className="account-head"><div><h1>{shared[view]}</h1><p>{copy.leads[view]}</p></div>
      {signedIn && filled > 0 && !adding && <button ref={opener} type="button" className="button-primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />{copy.add[view]}</button>}</header>
    <Tabs view={view} label={copy.views} counts={{ markets: data.markets.length, alerts: data.alerts.length, reports: data.reports.length }} />
    {signedIn ? <>
      {error && <p className="account-problem" role="alert">{error}</p>}
      <View key={view} run={run} busy={busy} problem={error} adding={adding} setAdding={setAdding} />
    </> : status === "unreachable" ? <ErrorState error={new Error(shared.errors.network)} retryLabel={shared.retry} onRetry={() => void loadAccount()} />
      : <div className="panel account-loading"><SkeletonRows label={copy.loading} rows={3} /></div>}
  </div>;
}
