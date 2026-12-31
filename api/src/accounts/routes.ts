import { Hono, type Context, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { cors } from "hono/cors";
import { z } from "zod";
import { ACCOUNT_LIMIT, ALERT_CHANNELS, ALERT_PRICE_MAX, ALERT_PRICE_MIN, ALERT_TYPES, REPORT_NAME_MAX, REPORT_PARAMS, REPORT_PATHS, sameFavourite, type AccountUser, type SigninResult } from "../../../shared/accounts";
// The site's own catalogue (plain data, no browser code), so the API accepts exactly the towns and varieties shown.
import { marketBySlug } from "../../../frontend/src/services/markets";
import { VARIETIES } from "../../../frontend/src/services/varieties";
import { sha256Hex } from "../cooperative-fetch";
import type { Env } from "../env";
import { authorizeUrl, profileFromCode, randomToken, type GoogleClient } from "./google";
import { createSession, deleteAccount, endSession, insertAlert, insertFavourite, insertReport, readAccountData, readSession, SESSION_DAYS, signInWithIdentity, withinLimit } from "./store";

/**
 * Optional accounts: Google sign-in, sessions and each person's own markets, alerts and reports (docs/ACCOUNTS.md).
 * The session cookie only works when the API shares the site's domain (api.adikenaadi.com), not on workers.dev.
 */
type AccountEnv = Env & { Variables: { user: AccountUser } };
type Ctx = Context<AccountEnv>;

const FLOW_MINUTES = 10;
/** Per network address. Generous, because Indian mobile networks put thousands of phones behind one address. */
const SIGNIN_LIMIT = 100;
const SIGNIN_WINDOW_MINUTES = 10;
/** Per person. */
const CHANGE_LIMIT = 300;
const CHANGE_WINDOW_MINUTES = 60;

/** The site addresses that may use accounts. The first is where a sign-in returns to. */
export const accountOrigins = (env: Env["Bindings"]) => (env.ACCOUNT_ORIGINS ?? "").split(",").map((origin) => origin.trim()).filter(Boolean);

/** Credentialed CORS for account routes only; every other route keeps the public, cookie-free policy in index.ts. */
export const accountCors: MiddlewareHandler<Env> = (c, next) =>
  cors({ origin: accountOrigins(c.env), credentials: true, allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"], allowHeaders: ["Content-Type"], maxAge: 600 })(c, next);
export const isAccountPath = (path: string) => /^\/api\/v1\/(account|auth)(\/|$)/.test(path);

function googleClient(c: Ctx): GoogleClient | null {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret } = c.env;
  return id && secret && accountOrigins(c.env).length ? { id, secret, redirectUri: `${new URL(c.req.url).origin}/api/v1/auth/google/callback` } : null;
}

// Browsers accept the __Host- prefix (this exact host, HTTPS only) everywhere but plain-HTTP local development.
const isSecure = (c: Ctx) => new URL(c.req.url).protocol === "https:";
const cookieName = (c: Ctx, name: string) => `${isSecure(c) ? "__Host-" : ""}${name}`;
const cookieOptions = (c: Ctx, maxAge: number) => ({ path: "/", httpOnly: true, secure: isSecure(c), sameSite: "Lax" as const, maxAge });
const sessionCookie = (c: Ctx) => cookieName(c, "ani_session");
const flowCookie = (c: Ctx) => cookieName(c, "ani_signin");
const setSessionCookie = (c: Ctx, token: string) => setCookie(c, sessionCookie(c), token, cookieOptions(c, SESSION_DAYS * 86_400));
const clearCookie = (c: Ctx, name: string) => deleteCookie(c, name, { path: "/", secure: isSecure(c) });

/** A path on the site to return to. Anything that would leave the site becomes the home page. */
export function safeReturnPath(value: string | undefined, site: string): string {
  if (!value || value.length > 1500 || !value.startsWith("/")) return "/";
  try {
    const url = new URL(value, site);
    if (url.origin !== new URL(site).origin) return "/";
    url.searchParams.delete("signin");
    // "//host" survives as a path here but would be another site once joined to a Location header.
    return url.pathname.startsWith("//") ? "/" : `${url.pathname}${url.search}`;
  } catch { return "/"; }
}

function backToSite(c: Ctx, path: string, result: SigninResult) {
  const site = accountOrigins(c.env)[0];
  if (!site) return c.json({ error: "Sign-in is not configured." }, 503);
  const url = new URL(path, site);
  url.searchParams.set("signin", result);
  return c.redirect(url.href, 302);
}

async function signInAllowed(c: Ctx) {
  const client = await sha256Hex(`${c.env.ASSISTANT_CLIENT_SALT || "ani-account"}|${c.req.header("CF-Connecting-IP") ?? "local"}`);
  return withinLimit(c.env.DB, `signin:${client}`, SIGNIN_LIMIT, SIGNIN_WINDOW_MINUTES);
}

const flowSchema = z.object({ state: z.string().min(20), nonce: z.string().min(20), verifier: z.string().min(20), returnTo: z.string() });

const market = z.string().max(60).transform((value, ctx) => {
  const place = marketBySlug(value);
  if (place) return place.slug;
  ctx.addIssue({ code: "custom", message: "Unknown market" });
  return z.NEVER;
});
const variety = z.string().max(60).refine((value) => VARIETIES.some((item) => item.key === value), "Unknown variety");
const favourite = z.object({ market, variety }).strict();
const alertPrice = z.number().int().min(ALERT_PRICE_MIN).max(ALERT_PRICE_MAX);
const alert = z.object({ market: market.nullable(), variety, type: z.enum(ALERT_TYPES), price: alertPrice }).strict();
const alertChange = z.object({ price: alertPrice, channel: z.enum(ALERT_CHANNELS), active: z.boolean() }).partial().strict();
const reportName = z.string().trim().min(1).max(REPORT_NAME_MAX);
const report = z.object({ name: reportName, path: z.enum(REPORT_PATHS), params: z.partialRecord(z.enum(REPORT_PARAMS), z.string().min(1).max(120)) }).strict();

export const accountRoutes = new Hono<AccountEnv>();

/** Personal answers are never cached, and a change must come from the site itself (CSRF), on top of SameSite cookies. */
const guard: MiddlewareHandler<AccountEnv> = async (c, next) => {
  c.header("Cache-Control", "no-store");
  if (c.req.method !== "GET" && c.req.method !== "HEAD" && !accountOrigins(c.env).includes(c.req.header("Origin") ?? "")) {
    return c.json({ error: "This request did not come from the site." }, 403);
  }
  await next();
};

/** Every private route: the person comes from the session cookie and nowhere else. */
const signedIn: MiddlewareHandler<AccountEnv> = async (c, next) => {
  const token = getCookie(c, sessionCookie(c));
  const session = await readSession(c.env.DB, token);
  if (!session) {
    if (token) clearCookie(c, sessionCookie(c));
    return c.json({ error: "Sign in to continue." }, 401);
  }
  if (c.req.method !== "GET" && !await withinLimit(c.env.DB, `change:${session.user.id}`, CHANGE_LIMIT, CHANGE_WINDOW_MINUTES)) {
    return c.json({ error: "Too many changes. Please wait and try again." }, 429);
  }
  if (session.renewed) setSessionCookie(c, token!);
  c.set("user", session.user);
  await next();
};

accountRoutes.use("/auth/*", guard);
// Matches /account itself too.
accountRoutes.use("/account/*", guard, signedIn);

accountRoutes.get("/auth/google/start", async (c) => {
  const site = accountOrigins(c.env)[0];
  const returnTo = safeReturnPath(c.req.query("return_to"), site ?? "http://localhost");
  const client = googleClient(c);
  if (!client) return backToSite(c, returnTo, "unavailable");
  if (!await signInAllowed(c)) return backToSite(c, returnTo, "busy");
  const flow = { state: randomToken(), nonce: randomToken(), verifier: randomToken(), returnTo };
  setCookie(c, flowCookie(c), JSON.stringify(flow), cookieOptions(c, FLOW_MINUTES * 60));
  return c.redirect(await authorizeUrl(client, { ...flow, language: c.req.query("language") === "en" ? "en" : "kn" }), 302);
});

accountRoutes.get("/auth/google/callback", async (c) => {
  let flow: z.infer<typeof flowSchema> | undefined;
  try { flow = flowSchema.safeParse(JSON.parse(getCookie(c, flowCookie(c)) ?? "null")).data; } catch { /* A damaged cookie is no sign-in in progress. */ }
  clearCookie(c, flowCookie(c));
  const returnTo = safeReturnPath(flow?.returnTo, accountOrigins(c.env)[0] ?? "http://localhost");
  const client = googleClient(c);
  if (!client) return backToSite(c, returnTo, "unavailable");
  // The state ties this answer to the browser that asked, so nobody can be signed in to someone else's account.
  if (!flow || c.req.query("state") !== flow.state) return backToSite(c, returnTo, "failed");
  if (c.req.query("error")) return backToSite(c, returnTo, c.req.query("error") === "access_denied" ? "cancelled" : "failed");
  const code = c.req.query("code");
  if (!code) return backToSite(c, returnTo, "failed");
  try {
    const profile = await profileFromCode(client, code, flow.verifier, flow.nonce);
    const userId = await signInWithIdentity(c.env.DB, "google", profile);
    const previous = getCookie(c, sessionCookie(c));
    if (previous) await endSession(c.env.DB, previous);
    setSessionCookie(c, await createSession(c.env.DB, userId));
  } catch (error) {
    // The kind of failure only: hono's JWT errors quote the token in their message.
    console.error("Google sign-in failed", error instanceof Error && !error.name.startsWith("Jwt") ? error.message : "ID token rejected");
    return backToSite(c, returnTo, "failed");
  }
  return backToSite(c, returnTo, "ok");
});

accountRoutes.post("/auth/sign-out", async (c) => {
  const token = getCookie(c, sessionCookie(c));
  if (token) await endSession(c.env.DB, token);
  clearCookie(c, sessionCookie(c));
  return c.json({ success: true });
});

const body = async <T>(c: Ctx, schema: z.ZodType<T>) => schema.safeParse(await c.req.json().catch(() => null));
const invalid = (c: Ctx) => c.json({ error: "Please check the details and try again." }, 400);
const full = (c: Ctx) => c.json({ error: `An account can keep at most ${ACCOUNT_LIMIT} of these.`, code: "limit" }, 409);
/** Every change answers with the whole account as it now stands, so all open pages of the site agree on it. */
const current = async (c: Ctx) => c.json(await readAccountData(c.env.DB, c.get("user").id));

accountRoutes.get("/account", async (c) => c.json({ user: c.get("user"), data: await readAccountData(c.env.DB, c.get("user").id) }));

accountRoutes.delete("/account", async (c) => {
  if (!(await body(c, z.object({ confirm: z.literal(true) }).strict())).success) return invalid(c);
  await deleteAccount(c.env.DB, c.get("user").id);
  clearCookie(c, sessionCookie(c));
  return c.json({ success: true });
});

accountRoutes.post("/account/markets", async (c) => {
  const parsed = await body(c, favourite);
  if (!parsed.success) return invalid(c);
  const { meta } = await insertFavourite(c.env.DB, c.get("user").id, parsed.data).run();
  const data = await readAccountData(c.env.DB, c.get("user").id);
  // Following a market twice is not an error; only a full list is.
  return meta.changes || data.markets.some((item) => sameFavourite(item, parsed.data)) ? c.json(data) : full(c);
});

accountRoutes.put("/account/markets/order", async (c) => {
  const parsed = await body(c, z.object({ markets: z.array(favourite).max(ACCOUNT_LIMIT) }).strict());
  if (!parsed.success) return invalid(c);
  const userId = c.get("user").id, wanted = parsed.data.markets;
  const { markets } = await readAccountData(c.env.DB, userId);
  // The order must name exactly the saved markets; otherwise another device changed the list in the meantime.
  if (wanted.length !== markets.length || !markets.every((item) => wanted.some((other) => sameFavourite(item, other)))) {
    return c.json({ error: "Your markets changed on another device. Reload and try again.", code: "stale" }, 409);
  }
  if (wanted.length) await c.env.DB.batch(wanted.map((item, index) =>
    c.env.DB.prepare("UPDATE user_favourite_markets SET position = ? WHERE user_id = ? AND market_slug = ? AND variety_key = ?").bind(index, userId, item.market, item.variety)));
  return current(c);
});

accountRoutes.delete("/account/markets/:market/:variety", async (c) => {
  await c.env.DB.prepare("DELETE FROM user_favourite_markets WHERE user_id = ? AND market_slug = ? AND variety_key = ?")
    .bind(c.get("user").id, c.req.param("market"), c.req.param("variety")).run();
  return current(c);
});

accountRoutes.post("/account/alerts", async (c) => {
  const parsed = await body(c, alert);
  if (!parsed.success) return invalid(c);
  const { meta } = await insertAlert(c.env.DB, c.get("user").id, parsed.data).run();
  if (meta.changes) return current(c);
  const { alerts } = await readAccountData(c.env.DB, c.get("user").id);
  const { market: town, variety: grade, type } = parsed.data;
  // An existing alert keeps its price: changing it is a PATCH the person asks for.
  return alerts.some((item) => item.market === town && item.variety === grade && item.type === type)
    ? c.json({ error: "You already have this alert. Change its price instead.", code: "duplicate" }, 409) : full(c);
});

accountRoutes.patch("/account/alerts/:id", async (c) => {
  const parsed = await body(c, alertChange);
  if (!parsed.success) return invalid(c);
  const { price = null, channel = null, active } = parsed.data;
  const { meta } = await c.env.DB.prepare(`UPDATE user_alerts SET threshold_price = COALESCE(?, threshold_price), channel = COALESCE(?, channel), is_active = COALESCE(?, is_active)
    WHERE id = ? AND user_id = ?`).bind(price, channel, active === undefined ? null : Number(active), c.req.param("id"), c.get("user").id).run();
  return meta.changes ? current(c) : c.json({ error: "That alert was not found." }, 404);
});

accountRoutes.delete("/account/alerts/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM user_alerts WHERE id = ? AND user_id = ?").bind(c.req.param("id"), c.get("user").id).run();
  return current(c);
});

accountRoutes.post("/account/reports", async (c) => {
  const parsed = await body(c, report);
  if (!parsed.success) return invalid(c);
  const { meta } = await insertReport(c.env.DB, c.get("user").id, { ...parsed.data, params: parsed.data.params as Record<string, string> }).run();
  return meta.changes ? current(c) : full(c);
});

accountRoutes.patch("/account/reports/:id", async (c) => {
  const parsed = await body(c, z.object({ name: reportName }).strict());
  if (!parsed.success) return invalid(c);
  const { meta } = await c.env.DB.prepare("UPDATE user_saved_reports SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?")
    .bind(parsed.data.name, new Date().toISOString(), c.req.param("id"), c.get("user").id).run();
  return meta.changes ? current(c) : c.json({ error: "That report was not found." }, 404);
});

accountRoutes.delete("/account/reports/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM user_saved_reports WHERE id = ? AND user_id = ?").bind(c.req.param("id"), c.get("user").id).run();
  return current(c);
});

/** Adds what this device had saved before sign-in. Anything the account already has is left exactly as it is. */
accountRoutes.post("/account/import", async (c) => {
  const parsed = await body(c, z.object({ markets: z.array(favourite).max(ACCOUNT_LIMIT), alerts: z.array(alert).max(ACCOUNT_LIMIT) }).strict());
  if (!parsed.success) return invalid(c);
  const userId = c.get("user").id;
  const statements = [...parsed.data.markets.map((item) => insertFavourite(c.env.DB, userId, item)), ...parsed.data.alerts.map((item) => insertAlert(c.env.DB, userId, item))];
  if (statements.length) await c.env.DB.batch(statements);
  return current(c);
});
