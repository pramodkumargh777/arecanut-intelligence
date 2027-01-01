import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALERT_PRICE_MAX, ALERT_PRICE_MIN, type AccountData } from "../../../shared/accounts";
import { isInAppBrowser } from "../components/account/GoogleButton";
import type { CooperativeQuote } from "./cooperative";
import { deviceOffer, offeredMarkets, worthOffering } from "./deviceImport";
import { favouriteRates } from "./favouriteRates";
import { marketBySlug } from "./markets";
import { WATCH_MAX, WATCH_MIN } from "./priceWatch";
import { reportHref, reportOf } from "./reports";
import { VARIETIES } from "./varieties";

const EMPTY: AccountData = { markets: [], alerts: [], reports: [] };
const watch = (price: number) => ({ price, setOn: "2026-12-01" });
const CHALI = { market: "sirsi", variety: "chali" };

describe("offering a device's saved towns and watches to an account", () => {
  it("offers what the account lacks, and never a second copy of what it has", () => {
    const alert = { id: "a", market: null, variety: "rashi", type: "at_or_above" as const, price: 50_000, channel: "site" as const, active: true, created_at: "" };
    const offer = deviceOffer({ ...EMPTY, markets: [CHALI], alerts: [alert] }, { mine: "sagara", recent: ["sirsi", "koppa"] }, { rashi: watch(45_000), chali: watch(40_000) });
    expect(offer.towns).toEqual([{ market: "sagara", mine: true }, { market: "koppa", mine: false }]);
    expect(offer.alerts).toEqual([{ market: null, variety: "chali", type: "at_or_above", price: 40_000 }]);
    // The account's price wins, and the person is told.
    expect(offer.kept).toEqual([{ variety: "rashi", device: 45_000, account: 50_000 }]);
    expect(offeredMarkets(["sagara"], "rashi")).toEqual([{ market: "sagara", variety: "rashi" }]);
  });
  it("does not ask when there is nothing new, or only recently viewed towns", () => {
    expect(worthOffering(deviceOffer(EMPTY, { recent: ["koppa"] }, {}))).toBe(false);
    expect(worthOffering(deviceOffer({ ...EMPTY, markets: [CHALI] }, { mine: "sirsi", recent: [] }, {}))).toBe(false);
    expect(worthOffering(deviceOffer(EMPTY, { mine: "sirsi", recent: [] }, {}))).toBe(true);
  });
  it("uses the same price range as the on-device watch", () => {
    expect([ALERT_PRICE_MIN, ALERT_PRICE_MAX]).toEqual([WATCH_MIN, WATCH_MAX]);
  });
});

describe("saved reports", () => {
  it("keeps the filters in the address, and only where the address is the whole view", () => {
    const params = new URLSearchParams("feed=tss&variety=CHALI&page=3&signin=ok");
    expect(reportOf("/prices", params, "tss")).toEqual({ path: "/prices", params: { feed: "tss", variety: "CHALI" } });
    expect(reportOf("/prices", new URLSearchParams(), "official")).toEqual({ path: "/prices", params: { feed: "official" } });
    expect(reportOf("/compare", params, "official")).toBeNull();
    expect(reportOf("/supply", params, "tss")).toBeNull();
  });
  it("reopens a named period counted from today, and fixed dates as saved", () => {
    expect(reportHref({ path: "/prices", params: { period: "7d", from: "2026-01-01", to: "2026-01-07" } }, "2026-12-31")).toBe("/prices?period=7d&from=2026-12-25&to=2026-12-31");
    expect(reportHref({ path: "/prices", params: { from: "2026-01-01" } }, "2026-12-31")).toBe("/prices?from=2026-01-01");
  });
});

it("shows each source's newest rate for a followed market, never combined", () => {
  const quote = (variety: string, reporting_date: string, average_price: number | null) => ({ variety, reporting_date, average_price }) as CooperativeQuote;
  const apmc = (variety_name: string, reporting_date: string, modal_price: number, market_name = "Sirsi APMC") => ({ id: reporting_date, market_name, variety_name, grade: null, reporting_date, modal_price, minimum_price: 1, maximum_price: 2 });
  const rates = favouriteRates(marketBySlug("sirsi")!, VARIETIES.find((item) => item.key === "chali")!,
    [{ source: "tss", rows: [quote("CHALI", "2026-12-28", 41_000), quote("CHALI", "2026-12-30", 42_000), quote("RASHI", "2026-12-31", 50_000), quote("CHALI", "2026-12-31", null)] }],
    [apmc("Chali", "2026-12-29", 40_500), apmc("Chali", "2026-12-30", 99_999, "Sirsi Other"), apmc("Rashi", "2026-12-31", 51_000)], []);
  expect(rates).toEqual([{ source: "TSS", date: "2026-12-30", price: 42_000 }, { source: "APMC", date: "2026-12-29", price: 40_500 }]);
});

it("recognises the in-app browsers Google refuses, not ordinary ones", () => {
  expect(isInAppBrowser("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 [FB_IAB/FB4A;FBAV/450.0]")).toBe(true);
  expect(isInAppBrowser("Mozilla/5.0 (iPhone) AppleWebKit/605 Instagram 300.0")).toBe(true);
  expect(isInAppBrowser("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36")).toBe(false);
});

/** The account store in a pretend browser: its storage, address bar and network. */
describe("the account store", () => {
  let store: typeof import("./account");
  let requests: { url: string; init: RequestInit }[], reply: () => Response | Promise<Response>;
  let events: unknown[][], assigned: string[];
  const memory = () => { const map = new Map<string, string>(); return { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); }, removeItem: (key: string) => { map.delete(key); } }; };
  const account = (data: AccountData = EMPTY) => Response.json({ user: { id: "u1", name: "Secret Name", email: "secret@example.com" }, data });

  beforeEach(async () => {
    requests = []; events = []; assigned = [];
    vi.resetModules();
    vi.stubEnv("VITE_ACCOUNT_API_URL", "https://api.example.test/api/v1");
    const browser = { localStorage: memory(), sessionStorage: memory(), location: { pathname: "/market/sirsi", search: "?x=1", assign: (url: string) => assigned.push(url) }, gtag: (...args: unknown[]) => events.push(args), addEventListener() {}, removeEventListener() {} };
    vi.stubGlobal("window", browser);
    vi.stubGlobal("localStorage", browser.localStorage);
    vi.stubGlobal("navigator", { onLine: true, userAgent: "test" });
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => { requests.push({ url, init }); return reply(); });
    store = await import("./account");
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("remembers what was being saved, leaves for Google, and saves it on return", async () => {
    store.askToSignIn("markets", { kind: "market", value: CHALI });
    expect(store.accountState().prompt?.reason).toBe("markets");
    expect(requests).toEqual([]);
    store.continueWithGoogle("kn");
    expect(assigned).toEqual(["https://api.example.test/api/v1/auth/google/start?return_to=%2Fmarket%2Fsirsi%3Fx%3D1&language=kn"]);
    const saved = { ...EMPTY, markets: [CHALI] };
    reply = () => requests.at(-1)!.init.method === "POST" ? Response.json(saved) : account();
    expect(await store.completeSignin("ok")).toEqual({ signedIn: true, saved: "market" });
    expect(store.accountState().data).toEqual(saved);
    expect(requests.every(({ init }) => init.credentials === "include")).toBe(true);
    // Used once: a reload with an old address saves nothing again.
    expect(await store.completeSignin("ok")).toEqual({ signedIn: true });
  });

  it("treats cancelling as no problem, and reopens the dialog with the reason for a failure", async () => {
    store.askToSignIn("reports");
    store.continueWithGoogle("en");
    store.closeSignIn();
    expect(await store.completeSignin("cancelled")).toEqual({ signedIn: false, cancelled: true });
    expect(store.accountState()).toMatchObject({ status: "guest", prompt: null });
    await store.completeSignin("busy");
    expect(store.accountState().prompt?.problem).toBe("busy");
    expect(requests).toEqual([]);
  });

  it("asks for a new sign-in when the session has ended, and forgets the person", async () => {
    reply = () => account();
    await store.loadAccount();
    expect(store.mayBeSignedIn()).toBe(true);
    reply = () => Response.json({}, { status: 401 });
    await expect(store.addFavourite(CHALI)).rejects.toMatchObject({ kind: "expired" });
    expect(store.accountState()).toMatchObject({ status: "guest", user: null, prompt: { problem: "expired", intent: { kind: "market", value: CHALI } } });
    expect(store.mayBeSignedIn()).toBe(false);
  });

  it("does not mistake a lost connection for signing out", async () => {
    reply = () => Promise.reject(new TypeError("offline"));
    await store.loadAccount();
    expect(store.accountState().status).toBe("unreachable");
    reply = () => account();
    await store.loadAccount();
    reply = () => Promise.reject(new TypeError("offline"));
    await store.loadAccount();
    expect(store.accountState().status).toBe("signed-in");
    vi.stubGlobal("navigator", { onLine: false });
    store.askToSignIn("menu");
    expect(store.continueWithGoogle("en")).toBe(false);
    expect(store.accountState().prompt?.problem).toBe("network");
    expect(assigned).toEqual([]);
  });

  it("sends analytics an event name and a fixed reason, and nothing about the person or what they saved", async () => {
    reply = () => account({ ...EMPTY, markets: [CHALI] });
    store.askToSignIn("markets", { kind: "market", value: CHALI });
    store.continueWithGoogle("en");
    await store.completeSignin("ok");
    expect(events.map((event) => event[1])).toEqual(["signin_cta_clicked", "google_auth_started", "signin_completed", "favourite_added"]);
    expect(JSON.stringify(events)).not.toMatch(/secret|sirsi|chali|u1/i);
  });
});

it("shows no account control until an account API is configured", async () => {
  vi.resetModules();
  const { accountsEnabled } = await import("./account");
  const { FollowMarket } = await import("../components/account/SaveControls");
  expect(accountsEnabled).toBe(false);
  expect(renderToStaticMarkup(<FollowMarket place={marketBySlug("sirsi")!} variety={VARIETIES[0]} />)).toBe("");
});

it("gives the phone bar a You tab for the account, in the place of waiting to sell", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_ACCOUNT_API_URL", "https://api.example.test/api/v1");
  const { AppShell } = await import("../components/AppShell");
  const { MemoryRouter } = await import("react-router-dom");
  const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
  const bar = (path: string) => /<nav[^>]*class="tab-bar"[\s\S]*?<\/nav>/.exec(renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><AppShell /></MemoryRouter></QueryClientProvider>))![0];
  const links = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
  expect(links(bar("/"))).toEqual(["/", "/market", "/compare", "/account"]);
  // Cardamom has no town pages, so waiting to sell keeps a place there.
  expect(links(bar("/cardamom"))).toEqual(["/cardamom", "/cardamom/compare", "/cardamom/sell-or-wait", "/account"]);
  expect(bar("/account")).toMatch(/aria-current="page"[^>]*href="\/account"|href="\/account"[^>]*aria-current="page"/);
  vi.unstubAllEnvs();
});

it("keeps account records out of the long-lived backups", () => {
  const tables = [...readFileSync("api/migrations/0032_user_accounts.sql", "utf8").matchAll(/CREATE TABLE (\w+)/g)].map((match) => match[1]);
  const rule = /isPersonal = \(name\) => (\/.*\/)\.test/.exec(readFileSync("scripts/d1-backup.mjs", "utf8"))![1].slice(1, -1);
  expect(tables.length).toBe(7);
  for (const table of tables) expect(table).toMatch(new RegExp(rule));
});

it("builds the site with the same settings from every workflow that uploads it", () => {
  const settings = (file: string) => [...readFileSync(`.github/workflows/${file}`, "utf8").matchAll(/^\s+(VITE_\w+): \$\{\{ vars\.\1 \}\}/gm)].map((match) => match[1]).sort();
  expect(settings("deploy-cloudflare.yml")).toContain("VITE_ACCOUNT_API_URL");
  expect(settings("refresh-rate-pages.yml")).toEqual(settings("deploy-cloudflare.yml"));
});
