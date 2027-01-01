import { sign } from "hono/jwt";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_LIMIT, type AccountData } from "../../../shared/accounts";
import { app } from "../index";
import { applyMigrations, LocalDatabase } from "../test-support/local-d1";
import { forgetGoogleKeys } from "./google";
import { safeReturnPath } from "./routes";
import { withinLimit } from "./store";

const SITE = "https://adikenaadi.com";
const API = "https://api.adikenaadi.com/api/v1";
const CLIENT_ID = "test-client.apps.googleusercontent.com";

let keys: CryptoKeyPair, strangerKeys: CryptoKeyPair, jwk: JsonWebKey;
beforeAll(async () => {
  const make = () => crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]) as Promise<CryptoKeyPair>;
  [keys, strangerKeys] = [await make(), await make()];
  jwk = await crypto.subtle.exportKey("jwk", keys.publicKey) as JsonWebKey;
});

/** The Workers types in this project predate getSetCookie; both Node and Workers have it. */
const setCookies = (response: Response) => (response.headers as unknown as { getSetCookie(): string[] }).getSetCookie();

let db: LocalDatabase;
let env: Record<string, unknown>;
/** What the pretend Google puts in the next ID token. */
let person: Record<string, unknown>;
let google: { signWith: CryptoKey; tokenStatus: number; tokenRequest?: URLSearchParams; offline?: boolean };

async function idToken(claims: Record<string, unknown>, key: CryptoKey) {
  const secret = { ...await crypto.subtle.exportKey("jwk", key) as JsonWebKey, kid: "key-1" };
  return sign(claims, secret as never, "RS256");
}

beforeEach(() => {
  db = applyMigrations(new LocalDatabase());
  env = { DB: db, ACCOUNT_ORIGINS: `${SITE},https://www.adikenaadi.com`, GOOGLE_CLIENT_ID: CLIENT_ID, GOOGLE_CLIENT_SECRET: "test-secret", CORS_ORIGIN: SITE };
  person = { sub: "google-1", name: "Test Grower", email: "grower@example.com", picture: "https://lh3.googleusercontent.com/a/photo" };
  google = { signWith: keys.privateKey, tokenStatus: 200 };
  forgetGoogleKeys();
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    if (google.offline) throw new TypeError("network down");
    if (input === "https://www.googleapis.com/oauth2/v3/certs") return Response.json({ keys: [{ ...jwk, kid: "key-1", alg: "RS256", use: "sig" }] });
    if (input === "https://oauth2.googleapis.com/token") {
      google.tokenRequest = new URLSearchParams(String(init?.body));
      if (google.tokenStatus !== 200) return Response.json({ error: "invalid_grant" }, { status: google.tokenStatus });
      const now = Math.floor(Date.now() / 1000);
      return Response.json({ access_token: "never-kept", id_token: await idToken({ iss: "https://accounts.google.com", aud: CLIENT_ID, azp: CLIENT_ID, iat: now, exp: now + 3600, nonce, ...person }, google.signWith) });
    }
    throw new Error(`Unexpected request to ${input}`);
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

let nonce = "";
/** One browser: it keeps the cookies it is given and sends them back. */
class Browser {
  cookies = new Map<string, string>();
  async send(path: string, { method = "GET", body, origin = SITE, headers = {} }: { method?: string; body?: unknown; origin?: string | null; headers?: Record<string, string> } = {}) {
    const response = await app.request(path.startsWith("http") ? path : `${API}${path}`, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { ...(origin ? { Origin: origin } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }), Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; "), ...headers },
    }, env);
    for (const header of setCookies(response)) {
      const [pair] = header.split(";"), at = pair.indexOf("=");
      if (/max-age=0/i.test(header)) this.cookies.delete(pair.slice(0, at)); else this.cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return response;
  }
  async start(returnTo = "/market/sirsi") {
    const response = await this.send(`/auth/google/start?return_to=${encodeURIComponent(returnTo)}`);
    const url = new URL(response.headers.get("Location")!);
    nonce = url.searchParams.get("nonce") ?? "";
    return { response, url, state: url.searchParams.get("state") ?? "" };
  }
  async signIn(returnTo?: string) {
    const { state } = await this.start(returnTo);
    return this.send(`/auth/google/callback?code=good-code&state=${state}`);
  }
  async data() { return (await (await this.send("/account")).json() as { data: AccountData }).data; }
}
const count = (table: string) => (db.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const RASHI = { market: "channagiri", variety: "rashi" }, CHALI = { market: "sirsi", variety: "chali" };

describe("Google sign-in", () => {
  it("sends the browser to Google with state, nonce and PKCE, asking only for name, email and photo", async () => {
    const { response, url } = await new Browser().start();
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("redirect_uri")).toBe(`${API}/auth/google/callback`);
    expect(url.href).not.toContain("test-secret");
    expect(response.headers.get("Set-Cookie")).toMatch(/^__Host-ani_signin=.*HttpOnly; Secure; SameSite=Lax/);
  });

  it("creates the account, sets a hardened cookie and returns to the page the person was on", async () => {
    const browser = new Browser();
    const response = await browser.signIn("/market/sirsi?x=1");
    expect(response.headers.get("Location")).toBe(`${SITE}/market/sirsi?x=1&signin=ok`);
    const cookie = setCookies(response).find((value) => value.startsWith("__Host-ani_session"))!;
    for (const part of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/"]) expect(cookie).toContain(part);
    const { user } = await (await browser.send("/account")).json() as { user: Record<string, string> };
    expect(user).toMatchObject({ name: "Test Grower", email: "grower@example.com", picture_url: "https://lh3.googleusercontent.com/a/photo" });
    // The database holds a hash, not the cookie's value.
    expect(JSON.stringify(db.sqlite.prepare("SELECT * FROM user_sessions").all())).not.toContain(browser.cookies.get("__Host-ani_session"));
    expect(google.tokenRequest?.get("code_verifier")).toBeTruthy();
  });

  it("finds the same account again by Google's id, even after the email changes", async () => {
    await new Browser().signIn();
    person.email = "new@example.com";
    const again = new Browser();
    await again.signIn();
    expect(count("users")).toBe(1);
    expect((await (await again.send("/account")).json() as { user: { email: string } }).user.email).toBe("new@example.com");
  });

  it.each([
    ["another audience", { aud: "someone-else" }], ["another issuer", { iss: "https://evil.example" }], ["an expired token", { exp: 1000 }],
    ["no expiry", { exp: undefined }], ["a replayed nonce", { nonce: "old" }], ["another authorized party", { azp: "someone-else" }], ["no subject", { sub: "" }],
  ])("refuses an ID token with %s", async (_name, claims) => {
    Object.assign(person, claims);
    const browser = new Browser();
    expect((await browser.signIn()).headers.get("Location")).toContain("signin=failed");
    expect((await browser.send("/account")).status).toBe(401);
    expect(count("users")).toBe(0);
  });

  it("refuses a token signed with a key that is not Google's, and never logs a token", async () => {
    google.signWith = strangerKeys.privateKey;
    expect((await new Browser().signIn()).headers.get("Location")).toContain("signin=failed");
    expect(count("users")).toBe(0);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("eyJ");
  });

  it("refuses an answer with the wrong state, or in a browser that never asked", async () => {
    const browser = new Browser();
    await browser.start();
    expect((await browser.send("/auth/google/callback?code=good-code&state=forged")).headers.get("Location")).toContain("signin=failed");
    const { state } = await browser.start();
    expect((await new Browser().send(`/auth/google/callback?code=good-code&state=${state}`)).headers.get("Location")).toContain("signin=failed");
    expect(count("users")).toBe(0);
  });

  it("says when the person cancelled, when Google failed and when the network failed", async () => {
    const browser = new Browser();
    const { state } = await browser.start();
    expect((await browser.send(`/auth/google/callback?error=access_denied&state=${state}`)).headers.get("Location")).toBe(`${SITE}/market/sirsi?signin=cancelled`);
    google.tokenStatus = 400;
    expect((await browser.signIn()).headers.get("Location")).toContain("signin=failed");
    google.offline = true;
    expect((await browser.signIn()).headers.get("Location")).toContain("signin=failed");
  });

  it("stays off until it is configured", async () => {
    delete env.GOOGLE_CLIENT_SECRET;
    expect((await new Browser().send("/auth/google/start?return_to=/")).headers.get("Location")).toBe(`${SITE}/?signin=unavailable`);
    delete env.ACCOUNT_ORIGINS;
    expect((await new Browser().send("/auth/google/start")).status).toBe(503);
  });

  it("never returns to another site", () => {
    for (const path of ["https://evil.example", "//evil.example", "/\\evil.example", "/x/..//evil.example", "javascript:alert(1)", "", undefined]) expect(safeReturnPath(path, SITE), path).toBe("/");
    expect(safeReturnPath("/prices?feed=tss&signin=ok", SITE)).toBe("/prices?feed=tss");
  });

  it("drops a photo address that is not Google's", async () => {
    person.picture = "https://evil.example/track.png";
    const browser = new Browser();
    await browser.signIn();
    expect((await (await browser.send("/account")).json() as { user: { picture_url: null } }).user.picture_url).toBeNull();
  });

  it("limits sign-in attempts in a window, then allows them again", async () => {
    const now = new Date("2026-12-31T10:00:00Z"), d1 = db as unknown as D1Database;
    expect(await withinLimit(d1, "signin:x", 2, 10, now)).toBe(true);
    expect(await withinLimit(d1, "signin:x", 2, 10, now)).toBe(true);
    expect(await withinLimit(d1, "signin:x", 2, 10, now)).toBe(false);
    expect(await withinLimit(d1, "signin:y", 2, 10, now)).toBe(true);
    expect(await withinLimit(d1, "signin:x", 2, 10, new Date("2026-12-31T10:10:00Z"))).toBe(true);
  });
});

describe("sessions", () => {
  it("ends on sign-out, so the old cookie stops working", async () => {
    const browser = new Browser();
    await browser.signIn();
    const token = browser.cookies.get("__Host-ani_session")!;
    expect((await browser.send("/auth/sign-out", { method: "POST" })).status).toBe(200);
    expect(browser.cookies.size).toBe(0);
    const thief = new Browser();
    thief.cookies.set("__Host-ani_session", token);
    expect((await thief.send("/account")).status).toBe(401);
  });

  it("refuses an expired or made-up session, and extends one in use", async () => {
    const browser = new Browser();
    await browser.signIn();
    db.sqlite.prepare("UPDATE user_sessions SET expires_at = ?").run(new Date(Date.now() + 5 * 86_400_000).toISOString());
    expect((await browser.send("/account")).headers.get("Set-Cookie")).toContain("Max-Age=2592000");
    expect((await browser.send("/account")).headers.get("Set-Cookie")).toBeNull();
    db.sqlite.prepare("UPDATE user_sessions SET expires_at = '2020-01-01T00:00:00.000Z'").run();
    expect((await browser.send("/account")).status).toBe(401);
    browser.cookies.set("__Host-ani_session", "made-up");
    expect((await browser.send("/account")).status).toBe(401);
  });

  it("refuses changes that do not come from the site", async () => {
    const browser = new Browser();
    await browser.signIn();
    for (const origin of ["https://evil.example", "https://arecanut-intel.pages.dev", null]) {
      expect((await browser.send("/account/markets", { method: "POST", body: RASHI, origin })).status).toBe(403);
      expect((await browser.send("/account", { method: "DELETE", body: { confirm: true }, origin })).status).toBe(403);
      expect((await browser.send("/auth/sign-out", { method: "POST", origin })).status).toBe(403);
    }
    expect(count("users")).toBe(1);
  });

  it("allows credentials only for the site, and leaves public routes cookie-free", async () => {
    const browser = new Browser();
    const allowed = await browser.send("/account", { method: "OPTIONS", headers: { "Access-Control-Request-Method": "DELETE" } });
    expect(allowed.headers.get("Access-Control-Allow-Origin")).toBe(SITE);
    expect(allowed.headers.get("Access-Control-Allow-Credentials")).toBe("true");
    expect((await browser.send("/account", { origin: "https://evil.example" })).headers.get("Access-Control-Allow-Origin")).toBeNull();
    const health = await browser.send("/health");
    expect(health.status).toBe(200);
    expect(health.headers.get("Access-Control-Allow-Credentials")).toBeNull();
  });

  it("requires a session on every private route and never lets answers be cached", async () => {
    const routes: [string, string][] = [["GET", "/account"], ["DELETE", "/account"], ["POST", "/account/markets"], ["PUT", "/account/markets/order"], ["DELETE", "/account/markets/sirsi/chali"],
      ["POST", "/account/alerts"], ["PATCH", "/account/alerts/x"], ["DELETE", "/account/alerts/x"], ["POST", "/account/reports"], ["PATCH", "/account/reports/x"], ["DELETE", "/account/reports/x"], ["POST", "/account/import"]];
    for (const [method, path] of routes) {
      const response = await new Browser().send(path, { method, body: method === "GET" ? undefined : {} });
      expect(response.status, `${method} ${path}`).toBe(401);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    }
  });
});

describe("saved markets, alerts and reports", () => {
  let browser: Browser;
  beforeEach(async () => { browser = new Browser(); await browser.signIn(); });

  it("keeps several markets once each, in the chosen order, on a second device too", async () => {
    await browser.send("/account/markets", { method: "POST", body: RASHI });
    await browser.send("/account/markets", { method: "POST", body: CHALI });
    expect((await browser.send("/account/markets", { method: "POST", body: RASHI })).status).toBe(200);
    // An older spelling is the same town.
    await browser.send("/account/markets", { method: "POST", body: { market: "shimoga", variety: "rashi" } });
    const second = new Browser();
    await second.signIn();
    const SHIVAMOGGA = { market: "shivamogga", variety: "rashi" };
    expect((await second.data()).markets).toEqual([RASHI, CHALI, SHIVAMOGGA]);
    await second.send("/account/markets/order", { method: "PUT", body: { markets: [CHALI, SHIVAMOGGA, RASHI] } });
    await second.send("/account/markets/shivamogga/rashi", { method: "DELETE" });
    expect((await browser.data()).markets).toEqual([CHALI, RASHI]);
    // The first device still held the old list, so its reorder is refused rather than applied to the wrong markets.
    expect((await browser.send("/account/markets/order", { method: "PUT", body: { markets: [CHALI, SHIVAMOGGA, RASHI] } })).status).toBe(409);
  });

  it("accepts only towns and varieties the site has", async () => {
    for (const body of [{ market: "atlantis", variety: "rashi" }, { market: "sirsi", variety: "gold" }, { ...CHALI, user_id: "someone" }, null]) {
      expect((await browser.send("/account/markets", { method: "POST", body })).status).toBe(400);
    }
  });

  it("stops at the limit, for single adds and imports", async () => {
    const { MARKET_PLACES } = await import("../../../frontend/src/services/markets");
    const markets = MARKET_PLACES.slice(0, ACCOUNT_LIMIT).map((place) => ({ market: place.slug, variety: "rashi" }));
    const data = await (await browser.send("/account/import", { method: "POST", body: { markets, alerts: [] } })).json() as AccountData;
    expect(data.markets).toEqual(markets);
    const over = await browser.send("/account/markets", { method: "POST", body: { market: "sirsi", variety: "bette" } });
    expect([over.status, (await over.json() as { code: string }).code]).toEqual([409, "limit"]);
  });

  it("imports what a device had without changing what the account already has", async () => {
    await browser.send("/account/markets", { method: "POST", body: CHALI });
    await browser.send("/account/alerts", { method: "POST", body: { market: null, variety: "rashi", type: "at_or_above", price: 50_000 } });
    const body = { markets: [RASHI, CHALI], alerts: [{ market: null, variety: "rashi", type: "at_or_above", price: 45_000 }, { market: null, variety: "chali", type: "at_or_above", price: 40_000 }] };
    for (let run = 0; run < 2; run += 1) await browser.send("/account/import", { method: "POST", body });
    const data = await browser.data();
    expect(data.markets).toEqual([CHALI, RASHI]);
    expect(data.alerts.map((alert) => [alert.variety, alert.price])).toEqual([["rashi", 50_000], ["chali", 40_000]]);
  });

  it("adds, changes and removes alerts, refusing duplicates and prices out of range", async () => {
    const alert = { ...CHALI, type: "at_or_above", price: 42_000 };
    const [saved] = (await (await browser.send("/account/alerts", { method: "POST", body: alert })).json() as AccountData).alerts;
    expect(saved).toMatchObject({ ...alert, channel: "site", active: true });
    expect((await browser.send("/account/alerts", { method: "POST", body: { ...alert, price: 43_000 } })).status).toBe(409);
    expect((await browser.send("/account/alerts", { method: "POST", body: { ...alert, type: "at_or_below", price: 5 } })).status).toBe(400);
    await browser.send(`/account/alerts/${saved.id}`, { method: "PATCH", body: { active: false, channel: "email" } });
    expect((await browser.data()).alerts[0]).toMatchObject({ active: false, channel: "email", price: 42_000 });
    await browser.send(`/account/alerts/${saved.id}`, { method: "DELETE" });
    expect((await browser.data()).alerts).toEqual([]);
  });

  it("saves, renames and removes reports, for known pages and filters only", async () => {
    const report = { name: " Sirsi Chali ", path: "/prices", params: { feed: "tss", variety: "CHALI" } };
    const [saved] = (await (await browser.send("/account/reports", { method: "POST", body: report })).json() as AccountData).reports;
    expect(saved).toMatchObject({ ...report, name: "Sirsi Chali" });
    for (const bad of [{ ...report, path: "https://evil.example" }, { ...report, params: { redirect: "x" } }, { ...report, name: "  " }]) {
      expect((await browser.send("/account/reports", { method: "POST", body: bad })).status).toBe(400);
    }
    await browser.send(`/account/reports/${saved.id}`, { method: "PATCH", body: { name: "Weekly" } });
    expect((await browser.data()).reports[0].name).toBe("Weekly");
    await browser.send(`/account/reports/${saved.id}`, { method: "DELETE" });
    expect((await browser.data()).reports).toEqual([]);
  });

  it("keeps one person's records out of another's reach", async () => {
    await browser.send("/account/markets", { method: "POST", body: CHALI });
    const { alerts: [alert] } = await (await browser.send("/account/alerts", { method: "POST", body: { ...CHALI, type: "at_or_above", price: 42_000 } })).json() as AccountData;
    const { reports: [report] } = await (await browser.send("/account/reports", { method: "POST", body: { name: "Mine", path: "/prices", params: {} } })).json() as AccountData;
    const before = await browser.data();

    person = { sub: "google-2", name: "Someone Else", email: "other@example.com" };
    const other = new Browser();
    await other.signIn();
    expect(await other.data()).toEqual({ markets: [], alerts: [], reports: [] });
    expect((await other.send(`/account/alerts/${alert.id}`, { method: "PATCH", body: { price: 1_000 } })).status).toBe(404);
    expect((await other.send(`/account/reports/${report.id}`, { method: "PATCH", body: { name: "Taken" } })).status).toBe(404);
    for (const path of [`/account/alerts/${alert.id}`, `/account/reports/${report.id}`, "/account/markets/sirsi/chali"]) await other.send(path, { method: "DELETE" });
    expect(await browser.data()).toEqual(before);

    await other.send("/account", { method: "DELETE", body: { confirm: true } });
    expect(await browser.data()).toEqual(before);
  });

  it("deletes the account with everything it held and signs out every device", async () => {
    await browser.send("/account/markets", { method: "POST", body: CHALI });
    await browser.send("/account/reports", { method: "POST", body: { name: "Mine", path: "/prices", params: {} } });
    const second = new Browser();
    await second.signIn();
    expect((await browser.send("/account", { method: "DELETE", body: {} })).status).toBe(400);
    expect((await browser.send("/account", { method: "DELETE", body: { confirm: true } })).status).toBe(200);
    for (const table of ["users", "user_identities", "user_sessions", "user_favourite_markets", "user_alerts", "user_saved_reports"]) expect(count(table), table).toBe(0);
    expect((await second.send("/account")).status).toBe(401);
    // Signing in again starts a new, empty account.
    await second.signIn();
    expect((await second.data()).markets).toEqual([]);
  });
});
