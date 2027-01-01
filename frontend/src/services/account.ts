import { useSyncExternalStore } from "react";
import type { AccountAlert, AccountData, AccountUser, AlertInput, FavouriteMarket, ReportInput, SigninResult } from "../../../shared/accounts";
import { sameFavourite, SIGNIN_RESULTS } from "../../../shared/accounts";
import { track, type SignInReason } from "./track";

/**
 * The optional account. Every page works without it: with VITE_ACCOUNT_API_URL unset no account control is shown, and a
 * visitor who never signed in causes no request at all. The session itself is a cookie this code cannot read; what is
 * kept here is only what to show, and the API checks the session on every call.
 */
const BASE = (import.meta.env.VITE_ACCOUNT_API_URL ?? "").replace(/\/$/, "");
export const accountsEnabled = Boolean(BASE);

/** Set after a sign-in on this browser, so only those browsers ask the API who is signed in. Not a credential. */
const HINT_KEY = "ani-signed-in";
const PENDING_KEY = "ani-signin-pending";

/** What the person was doing when asked to sign in, finished for them when they come back. */
export type SignInIntent = { kind: "market"; value: FavouriteMarket } | { kind: "alert"; value: AlertInput } | { kind: "report"; value: ReportInput };
type Pending = { reason: SignInReason; intent?: SignInIntent };
export type AccountErrorKind = "expired" | "network" | "limit" | "stale" | "duplicate" | "busy" | "failed";
export class AccountError extends Error {
  constructor(public kind: AccountErrorKind) { super(kind); }
}
export type AccountState = {
  status: "guest" | "loading" | "signed-in" | "unreachable";
  user: AccountUser | null;
  data: AccountData;
  /** The open sign-in dialog, and why the last attempt did not finish. */
  prompt: (Pending & { problem?: Exclude<SigninResult, "ok"> | "expired" | "network" }) | null;
};

const EMPTY: AccountData = { markets: [], alerts: [], reports: [] };
const GUEST: AccountState = { status: "guest", user: null, data: EMPTY, prompt: null };
let state: AccountState = GUEST;
const listeners = new Set<() => void>();
function set(next: Partial<AccountState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const accountState = () => state;
export const useAccount = () => useSyncExternalStore(subscribe, accountState, () => GUEST);

const stored = {
  read: (storage: "localStorage" | "sessionStorage", key: string) => { try { return window[storage].getItem(key); } catch { return null; } },
  write: (storage: "localStorage" | "sessionStorage", key: string, value: string | null) => {
    try { if (value === null) window[storage].removeItem(key); else window[storage].setItem(key, value); } catch { /* Blocked storage: signing in still works, only the shortcut is lost. */ }
  },
};
export const mayBeSignedIn = () => stored.read("localStorage", HINT_KEY) === "1";

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, { method, credentials: "include", ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  } catch { throw new AccountError("network"); }
  if (response.ok) return response.json() as Promise<T>;
  if (response.status === 401) {
    stored.write("localStorage", HINT_KEY, null);
    set({ status: "guest", user: null, data: EMPTY });
    throw new AccountError("expired");
  }
  if (response.status === 429) throw new AccountError("busy");
  const { code } = await response.json().catch(() => ({})) as { code?: string };
  throw new AccountError(code === "limit" || code === "stale" || code === "duplicate" ? code : "failed");
}

/** Loads the signed-in person and their records. Returns whether someone is signed in. */
export async function loadAccount(): Promise<boolean> {
  if (state.status !== "signed-in") set({ status: "loading" });
  try {
    const { user, data } = await call<{ user: AccountUser; data: AccountData }>("/account");
    stored.write("localStorage", HINT_KEY, "1");
    set({ status: "signed-in", user, data });
    return true;
  } catch (error) {
    // Not reachable is not signed out: keep what is on screen, or offer to try again.
    if (!(error instanceof AccountError && error.kind === "expired") && state.status !== "signed-in") set({ status: "unreachable" });
    return false;
  }
}

/** A change to the account. A session that ended meanwhile opens the sign-in dialog instead of failing silently. */
async function change(path: string, method: string, body: unknown, pending: Pending): Promise<void> {
  try { set({ data: await call<AccountData>(path, method, body) }); }
  catch (error) {
    if (error instanceof AccountError && error.kind === "expired") set({ prompt: { ...pending, problem: "expired" } });
    throw error;
  }
}

export const isFavourite = (item: FavouriteMarket, data = state.data) => data.markets.some((other) => sameFavourite(item, other));
export async function addFavourite(item: FavouriteMarket) {
  await change("/account/markets", "POST", item, { reason: "markets", intent: { kind: "market", value: item } });
  track("favourite_added");
}
export async function removeFavourite(item: FavouriteMarket) {
  await change(`/account/markets/${encodeURIComponent(item.market)}/${encodeURIComponent(item.variety)}`, "DELETE", undefined, { reason: "markets" });
  track("favourite_removed");
}
export const reorderFavourites = (markets: FavouriteMarket[]) => change("/account/markets/order", "PUT", { markets }, { reason: "markets" });
export async function addAlert(alert: AlertInput) {
  await change("/account/alerts", "POST", alert, { reason: "alerts", intent: { kind: "alert", value: alert } });
  track("alert_setup_completed");
}
export const updateAlert = (id: string, patch: Partial<Pick<AccountAlert, "price" | "channel" | "active">>) => change(`/account/alerts/${id}`, "PATCH", patch, { reason: "alerts" });
export const removeAlert = (id: string) => change(`/account/alerts/${id}`, "DELETE", undefined, { reason: "alerts" });
export async function addReport(report: ReportInput) {
  await change("/account/reports", "POST", report, { reason: "reports", intent: { kind: "report", value: report } });
  track("report_saved");
}
export const renameReport = (id: string, name: string) => change(`/account/reports/${id}`, "PATCH", { name }, { reason: "reports" });
export const removeReport = (id: string) => change(`/account/reports/${id}`, "DELETE", undefined, { reason: "reports" });
export const importFromDevice = (input: { markets: FavouriteMarket[]; alerts: AlertInput[] }) => change("/account/import", "POST", input, { reason: "menu" });

export async function signOut() {
  await call("/auth/sign-out", "POST");
  stored.write("localStorage", HINT_KEY, null);
  set(GUEST);
}
export async function deleteAccount() {
  await call("/account", "DELETE", { confirm: true });
  stored.write("localStorage", HINT_KEY, null);
  set(GUEST);
}

export function askToSignIn(reason: SignInReason, intent?: SignInIntent) {
  track("signin_cta_clicked", reason);
  if (reason === "alerts") track("alert_setup_started");
  set({ prompt: { reason, intent } });
}
export const closeSignIn = () => set({ prompt: null });

/** Leaves for Google. The page comes back to the same address, with ?signin= saying how it went. */
export function continueWithGoogle(language: string) {
  const { prompt } = state;
  if (navigator.onLine === false) { if (prompt) set({ prompt: { ...prompt, problem: "network" } }); return false; }
  stored.write("sessionStorage", PENDING_KEY, JSON.stringify({ reason: prompt?.reason ?? "menu", intent: prompt?.intent }));
  track("google_auth_started", prompt?.reason);
  window.location.assign(`${BASE}/auth/google/start?${new URLSearchParams({ return_to: `${window.location.pathname}${window.location.search}`, language })}`);
  return true;
}

export const readSigninResult = (value: string | null): SigninResult | null => SIGNIN_RESULTS.find((result) => result === value) ?? null;

function takePending(): Pending {
  const raw = stored.read("sessionStorage", PENDING_KEY);
  stored.write("sessionStorage", PENDING_KEY, null);
  try { return raw ? JSON.parse(raw) as Pending : { reason: "menu" }; } catch { return { reason: "menu" }; }
}

/** Finishes what the person was saving. The API checks it again, so an altered intent can only be refused. */
async function finish(intent: SignInIntent) {
  if (intent.kind === "market") return addFavourite(intent.value);
  return intent.kind === "alert" ? addAlert(intent.value) : addReport(intent.value);
}

export type SigninOutcome = { signedIn: boolean; cancelled?: boolean; saved?: SignInIntent["kind"]; error?: AccountErrorKind };
/** Handles the return from Google. A failure reopens the dialog with the reason; the page behind it is untouched. */
export async function completeSignin(result: SigninResult): Promise<SigninOutcome> {
  const pending = takePending();
  if (result === "cancelled") { track("signin_failed", pending.reason); return { signedIn: false, cancelled: true }; }
  if (result !== "ok" || !await loadAccount()) {
    track("signin_failed", pending.reason);
    set({ prompt: { ...pending, problem: result !== "ok" ? result : state.status === "unreachable" ? "network" : "failed" } });
    return { signedIn: false };
  }
  track("signin_completed", pending.reason);
  if (!pending.intent) return { signedIn: true };
  try { await finish(pending.intent); return { signedIn: true, saved: pending.intent.kind }; }
  catch (error) { return { signedIn: true, error: error instanceof AccountError ? error.kind : "failed" }; }
}
