import { Bell, Bookmark, FileText, LogOut, Settings, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { askToSignIn, loadAccount, signOut, useAccount } from "../../services/account";
import { useCopy } from "../../services/language";
import { ACCOUNT_COPY } from "./accountCopy";

export const ACCOUNT_PATH = "/account";
export const ACCOUNT_VIEWS = [{ key: "markets", icon: Bookmark }, { key: "alerts", icon: Bell }, { key: "reports", icon: FileText }, { key: "settings", icon: Settings }] as const;
export type AccountView = typeof ACCOUNT_VIEWS[number]["key"];
export const accountHref = (view: AccountView) => `${ACCOUNT_PATH}?view=${view}`;

export function Avatar({ px = 28 }: { px?: number }) {
  const { user } = useAccount();
  const [broken, setBroken] = useState(false);
  const letter = user?.name.trim().charAt(0).toUpperCase();
  return <span className="account-avatar" style={{ width: px, height: px }} aria-hidden="true">
    {user?.picture_url && !broken ? <img src={user.picture_url} alt="" width={px} height={px} referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : letter || <UserRound size={16} />}
  </span>;
}

function MenuLinks({ onChoose }: { onChoose: () => void }) {
  const copy = useCopy(ACCOUNT_COPY);
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  return <>
    {ACCOUNT_VIEWS.map(({ key, icon: Icon }) => <Link key={key} to={accountHref(key)} onClick={onChoose}><Icon size={16} aria-hidden="true" />{copy[key]}</Link>)}
    <button type="button" className="account-signout" onClick={() => { signOut().then(() => { onChoose(); if (window.location.pathname === ACCOUNT_PATH) navigate("/"); }, () => setFailed(true)); }}><LogOut size={16} aria-hidden="true" />{copy.signOut}</button>
    {failed && <p className="account-problem" role="alert">{copy.errors.network}</p>}
  </>;
}

/** Top bar, from tablets up: an invitation for visitors, a photo and a short menu once signed in. */
export function AccountButton() {
  const copy = useCopy(ACCOUNT_COPY);
  const { status, user } = useAccount();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  if (status !== "signed-in") {
    return <button type="button" className="icon-button account-cta" title={copy.cta} aria-label={copy.cta} aria-busy={status === "loading"}
      onClick={() => { if (status === "guest") askToSignIn("menu"); else void loadAccount(); }}><UserRound size={18} aria-hidden="true" /><span className="account-cta-text">{copy.cta}</span></button>;
  }
  return <div className="account-menu" ref={root}>
    <button ref={trigger} type="button" className="account-trigger" aria-label={`${copy.menu}: ${user?.name}`} aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(!open)}><Avatar px={32} /></button>
    {open && <div id="account-menu" className="account-popover">
      <div className="account-who"><Avatar px={36} /><p><strong>{user?.name}</strong><span>{user?.email}</span></p></div>
      <MenuLinks onChoose={() => setOpen(false)} />
    </div>}
  </div>;
}

/** Phones: the same entry closes the menu: its one filled button for visitors, the reader's name and links once signed in. */
export function DrawerAccount({ onChoose }: { onChoose: () => void }) {
  const copy = useCopy(ACCOUNT_COPY);
  const { status, user } = useAccount();
  if (status !== "signed-in") {
    return <button type="button" className="drawer-account drawer-login" aria-busy={status === "loading"} onClick={() => { onChoose(); if (status === "guest") askToSignIn("menu"); else void loadAccount(); }}><UserRound size={18} aria-hidden="true" /><span>{copy.cta}</span></button>;
  }
  return <details className="drawer-account drawer-account-open"><summary><Avatar /><span>{user?.name}</span></summary><div><MenuLinks onChoose={onChoose} /></div></details>;
}
