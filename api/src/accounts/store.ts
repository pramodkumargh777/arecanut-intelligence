import type { AccountAlert, AccountData, AccountUser, AlertInput, FavouriteMarket, ReportInput, SavedReport } from "../../../shared/accounts";
import { ACCOUNT_LIMIT } from "../../../shared/accounts";
import { sha256Hex } from "../cooperative-fetch";
import { randomToken, type GoogleProfile } from "./google";

/**
 * Every statement that touches a person's records is bound to a user id that came from their verified session
 * (routes.ts), never from the request, so a guessed record id belonging to someone else matches no row.
 */
const DAY_MS = 86_400_000;
export const SESSION_DAYS = 30;
/** A session in use is extended about once a week rather than on every request, which would write to D1 each time. */
const RENEW_BELOW_DAYS = 23;

const USER_COLUMNS = "u.id, u.name, u.email, u.picture_url, u.created_at, u.last_login_at";
const sessionExpiry = (now: Date) => new Date(now.getTime() + SESSION_DAYS * DAY_MS).toISOString();

/** Finds the account for a Google identity, or creates it. Accounts are matched on Google's stable id, not the email. */
export async function signInWithIdentity(db: D1Database, provider: string, profile: GoogleProfile, now = new Date()): Promise<string> {
  const at = now.toISOString();
  const find = () => db.prepare("SELECT user_id FROM user_identities WHERE provider = ? AND subject = ?").bind(provider, profile.subject).first<{ user_id: string }>();
  let userId = (await find())?.user_id;
  if (!userId) {
    const id = crypto.randomUUID();
    try {
      await db.batch([
        db.prepare("INSERT INTO users (id, name, email, picture_url, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, profile.name, profile.email, profile.picture, at, at),
        db.prepare("INSERT INTO user_identities (provider, subject, user_id, created_at) VALUES (?, ?, ?, ?)").bind(provider, profile.subject, id, at),
      ]);
      return id;
    } catch (error) {
      // Two first sign-ins at once: the batch that lost is rolled back whole, and the winner's account is used.
      userId = (await find())?.user_id;
      if (!userId) throw error;
    }
  }
  await db.prepare("UPDATE users SET name = ?, email = ?, picture_url = ?, last_login_at = ? WHERE id = ?").bind(profile.name, profile.email, profile.picture, at, userId).run();
  return userId;
}

/** Starts a session and returns the token for the cookie. Expired sessions are cleared at the same time. */
export async function createSession(db: D1Database, userId: string, now = new Date()): Promise<string> {
  const token = randomToken();
  await db.batch([
    db.prepare("DELETE FROM user_sessions WHERE expires_at <= ?").bind(now.toISOString()),
    db.prepare("INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256Hex(token), userId, now.toISOString(), sessionExpiry(now)),
  ]);
  return token;
}

export async function readSession(db: D1Database, token: string | undefined, now = new Date()): Promise<{ user: AccountUser; renewed: boolean } | null> {
  if (!token) return null;
  const hash = await sha256Hex(token);
  const row = await db.prepare(`SELECT s.expires_at, ${USER_COLUMNS} FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`)
    .bind(hash, now.toISOString()).first<AccountUser & { expires_at: string }>();
  if (!row) return null;
  const { expires_at: expiresAt, ...user } = row;
  const renewed = Date.parse(expiresAt) - now.getTime() < RENEW_BELOW_DAYS * DAY_MS;
  if (renewed) await db.prepare("UPDATE user_sessions SET expires_at = ? WHERE token_hash = ?").bind(sessionExpiry(now), hash).run();
  return { user, renewed };
}

export async function endSession(db: D1Database, token: string) {
  await db.prepare("DELETE FROM user_sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
}

/** Removes the account; its identity, sessions, markets, alerts and reports go with it (ON DELETE CASCADE). */
export async function deleteAccount(db: D1Database, userId: string) {
  await db.batch([
    db.prepare("DELETE FROM users WHERE id = ?").bind(userId),
    db.prepare("DELETE FROM account_rate_limits WHERE bucket = ?").bind(`change:${userId}`),
  ]);
}

/** Counts a request in its fixed window and says whether it is within the limit. */
export async function withinLimit(db: D1Database, bucket: string, limit: number, windowMinutes: number, now = new Date()): Promise<boolean> {
  const size = windowMinutes * 60_000;
  const window = new Date(Math.floor(now.getTime() / size) * size).toISOString();
  const [, counted] = await db.batch<{ request_count: number }>([
    db.prepare("DELETE FROM account_rate_limits WHERE window_start < ?").bind(new Date(now.getTime() - DAY_MS).toISOString()),
    db.prepare(`INSERT INTO account_rate_limits (bucket, window_start, request_count) VALUES (?, ?, 1)
      ON CONFLICT (bucket, window_start) DO UPDATE SET request_count = request_count + 1 RETURNING request_count`).bind(bucket, window),
  ]);
  return (counted.results[0]?.request_count ?? 1) <= limit;
}

type AlertRow = { id: string; market_slug: string | null; variety_key: string; alert_type: string; threshold_price: number; channel: string; is_active: number; created_at: string };
type ReportRow = { id: string; name: string; page_path: string; configuration: string; created_at: string; updated_at: string };

export async function readAccountData(db: D1Database, userId: string): Promise<AccountData> {
  const [markets, alerts, reports] = await db.batch([
    db.prepare("SELECT market_slug AS market, variety_key AS variety FROM user_favourite_markets WHERE user_id = ? ORDER BY position, created_at").bind(userId),
    db.prepare("SELECT id, market_slug, variety_key, alert_type, threshold_price, channel, is_active, created_at FROM user_alerts WHERE user_id = ? ORDER BY created_at, id").bind(userId),
    db.prepare("SELECT id, name, page_path, configuration, created_at, updated_at FROM user_saved_reports WHERE user_id = ? ORDER BY updated_at DESC, id").bind(userId),
  ]);
  return {
    markets: markets.results as FavouriteMarket[],
    alerts: (alerts.results as AlertRow[]).map((row) => ({ id: row.id, market: row.market_slug, variety: row.variety_key, type: row.alert_type, price: row.threshold_price,
      channel: row.channel, active: row.is_active === 1, created_at: row.created_at }) as AccountAlert),
    reports: (reports.results as ReportRow[]).map((row) => ({ id: row.id, name: row.name, path: row.page_path, params: JSON.parse(row.configuration) as Record<string, string>,
      created_at: row.created_at, updated_at: row.updated_at }) as SavedReport),
  };
}

// The count is checked inside each INSERT, so two devices adding at once cannot pass the limit together.
export const insertFavourite = (db: D1Database, userId: string, { market, variety }: FavouriteMarket) =>
  db.prepare(`INSERT INTO user_favourite_markets (user_id, market_slug, variety_key, position, created_at)
    SELECT ?1, ?2, ?3, (SELECT COALESCE(MAX(position), -1) + 1 FROM user_favourite_markets WHERE user_id = ?1), ?4
    WHERE (SELECT COUNT(*) FROM user_favourite_markets WHERE user_id = ?1) < ${ACCOUNT_LIMIT}
    ON CONFLICT DO NOTHING`).bind(userId, market, variety, new Date().toISOString());

export const insertAlert = (db: D1Database, userId: string, { market, variety, type, price }: AlertInput) =>
  db.prepare(`INSERT INTO user_alerts (id, user_id, market_slug, variety_key, alert_type, threshold_price, created_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE (SELECT COUNT(*) FROM user_alerts WHERE user_id = ?2) < ${ACCOUNT_LIMIT}
    ON CONFLICT DO NOTHING`).bind(crypto.randomUUID(), userId, market, variety, type, price, new Date().toISOString());

export const insertReport = (db: D1Database, userId: string, { name, path, params }: ReportInput) => {
  const at = new Date().toISOString();
  return db.prepare(`INSERT INTO user_saved_reports (id, user_id, name, page_path, configuration, created_at, updated_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?6 WHERE (SELECT COUNT(*) FROM user_saved_reports WHERE user_id = ?2) < ${ACCOUNT_LIMIT}`)
    .bind(crypto.randomUUID(), userId, name, path, JSON.stringify(params), at);
};
