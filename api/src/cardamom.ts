/**
 * Small cardamom auction prices from the Spices Board (docs/CARDAMOM.md). The connector
 * (data-platform/connectors/spices_board) sends the board's own records untouched; they are checked here, by the same
 * rules the site build uses (shared/cardamom.ts), so every stored price follows from a stored record.
 */
import { Hono } from "hono";
import { z } from "zod";
import { CARDAMOM_SOURCE_URL, cleanAuctions, RAW_AUCTION_FIELDS, type RawAuction } from "../../shared/cardamom";
import { bearerMatches } from "./auth";
import type { Env } from "./env";
import { addDays, isCalendarDate, istDate } from "./supply";

const SOURCE_ID = "source-spices-board-cardamom";
const MAX_RECORDS = 1500;
/** Rows a response carries at most: over two years of auctions. */
const MAX_ROWS = 1500;
const DEFAULT_DAYS = 45;
/** A reading may drop, or make unreadable, this many stored auctions, or this share of them, before it is taken for a broken page instead. */
const MAX_LOST = { count: 5, share: 0.1 };
const STATEMENTS_PER_BATCH = 100;

const day = z.string().refine(isCalendarDate, "Must be a YYYY-MM-DD calendar date.");
const record = z.object(Object.fromEntries(RAW_AUCTION_FIELDS.map((field) => [field, z.string().max(200)])) as Record<keyof RawAuction, z.ZodString>).strict();
const importSchema = z.object({
  source_url: z.literal(CARDAMOM_SOURCE_URL),
  started_at: z.string().datetime({ offset: true }),
  fetched_at: z.string().datetime({ offset: true }),
  raw_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  /** Every record the source lists from this date on is in `records`, so a stored one that is missing was withdrawn. */
  complete_from: day,
  records: z.array(record).min(1).max(MAX_RECORDS),
}).strict().refine((body) => body.started_at <= body.fetched_at, { message: "started_at must not be after fetched_at." });

const UPSERT = `INSERT INTO cardamom_auctions (source_id, auction_date, auctioneer, lots, arrived_kg, sold_kg, minimum_price, average_price, maximum_price,
    status, status_reason, raw_record, first_fetched_at, fetched_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (source_id) DO UPDATE SET auction_date = excluded.auction_date, auctioneer = excluded.auctioneer, lots = excluded.lots, arrived_kg = excluded.arrived_kg,
    sold_kg = excluded.sold_kg, minimum_price = excluded.minimum_price, average_price = excluded.average_price, maximum_price = excluded.maximum_price,
    status = excluded.status, status_reason = excluded.status_reason, fetched_at = excluded.fetched_at,
    previous_record = CASE WHEN raw_record <> excluded.raw_record THEN raw_record ELSE previous_record END, raw_record = excluded.raw_record`;

export const cardamomRoutes = new Hono<Env>();

cardamomRoutes.post("/admin/cardamom/import", async (c) => {
  if (!bearerMatches(c.req.header("Authorization"), c.env.INGESTION_TOKEN)) return c.json({ error: "A valid ingestion token is required." }, 401);
  const parsed = importSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "Invalid cardamom import.", details: parsed.error.issues.slice(0, 20) }, 400);
  const { records, complete_from: from, fetched_at: fetchedAt } = parsed.data, db = c.env.DB;
  const sent = new Set(records.map((item) => Number(item.id)));
  if (records.some((item) => !/^[1-9]\d{0,8}$/.test(item.id) || item.auction_date < from) || sent.size !== records.length) {
    return c.json({ error: "Every record needs its own number and a date from complete_from on." }, 422);
  }
  const outcomes = cleanAuctions(records, istDate(new Date()));
  const { results } = await db.prepare("SELECT source_id, raw_record, status FROM cardamom_auctions WHERE auction_date >= ? OR source_id IN (SELECT value FROM json_each(?))")
    .bind(from, JSON.stringify([...sent])).all<{ source_id: number; raw_record: string; status: string }>();
  const stored = new Map(results.map((row) => [row.source_id, row]));
  const missing = results.filter((row) => !sent.has(row.source_id) && row.status !== "withdrawn");
  // Prices that were read before and cannot be now mean the page writes them differently, not that the auctions were wrong.
  const unreadable = outcomes.filter((item) => item.status === "rejected" && stored.get(Number(item.record.id))?.status === "published");
  for (const [lost, what] of [[missing, "missing from"], [unreadable, "no longer readable in"]] as const) {
    if (lost.length > MAX_LOST.count && lost.length > stored.size * MAX_LOST.share) {
      return c.json({ error: `${lost.length} stored auctions are ${what} this reading; nothing was changed.` }, 422);
    }
  }
  const counts = { inserted: 0, corrected: 0, unchanged: 0, published: 0, held: 0, rejected: 0, withdrawn: missing.length };
  const statements: D1PreparedStatement[] = [];
  for (const outcome of outcomes) {
    const { auction, status } = outcome, id = Number(outcome.record.id), raw = JSON.stringify(outcome.record), before = stored.get(id);
    counts[status] += 1;
    counts[!before ? "inserted" : before.raw_record !== raw ? "corrected" : "unchanged"] += 1;
    // A held price can be released, or a withdrawn auction return, without its record changing, so the status counts too.
    if (before && before.raw_record === raw && before.status === status) continue;
    statements.push(db.prepare(UPSERT).bind(id, outcome.record.auction_date, auction?.auctioneer ?? outcome.record.auctioneer, auction?.lots ?? null,
      auction?.arrived ?? null, auction?.sold ?? null, auction?.minimum ?? null, auction?.average ?? null, auction?.maximum ?? null,
      status, "reason" in outcome ? outcome.reason : null, raw, fetchedAt, fetchedAt));
  }
  for (const row of missing) {
    statements.push(db.prepare("UPDATE cardamom_auctions SET status = 'withdrawn', status_reason = 'No longer listed by the source.', fetched_at = ? WHERE source_id = ?")
      .bind(fetchedAt, row.source_id));
  }
  const dates = [...new Set(records.map((item) => item.auction_date))].sort();
  const refused = outcomes.flatMap((item) => item.status === "published" ? [] : [{ source_record_id: item.record.id, status: item.status, reason: item.reason }]);
  statements.push(db.prepare(`INSERT INTO source_ingestion_runs (id, source_id, resource_id, mode, status, started_at, completed_at, request_filters, fetched_count, accepted_count,
      review_required_count, rejected_count, inserted_count, duplicate_count, corrected_count, reporting_dates, rejected_sample)
    VALUES (?, ?, 'daily-price-small', 'daily', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(), SOURCE_ID, counts.rejected ? "completed_with_rejections" : "completed", parsed.data.started_at, fetchedAt,
      JSON.stringify({ complete_from: from, raw_sha256: parsed.data.raw_sha256 }), records.length, counts.published, counts.held, counts.rejected,
      counts.inserted, counts.unchanged, counts.corrected, JSON.stringify(dates.slice(-400)), JSON.stringify(refused.slice(0, 25))));
  for (let at = 0; at < statements.length; at += STATEMENTS_PER_BATCH) await db.batch(statements.slice(at, at + STATEMENTS_PER_BATCH));
  return c.json({ received: records.length, latest_date: dates.at(-1), ...counts });
});

/** Published auctions, newest first. Prices are ₹ a kg and quantities kg, as the Spices Board gives them. */
cardamomRoutes.get("/cardamom/auctions", async (c) => {
  const from = c.req.query("from") ?? addDays(istDate(new Date()), -DEFAULT_DAYS);
  if (!isCalendarDate(from)) return c.json({ error: "from must be a YYYY-MM-DD calendar date." }, 400);
  const { results } = await c.env.DB.prepare(`SELECT source_id AS id, auction_date AS date, auctioneer, lots, arrived_kg AS arrived, sold_kg AS sold, minimum_price AS minimum,
      average_price AS average, maximum_price AS maximum FROM cardamom_auctions WHERE status = 'published' AND auction_date >= ? ORDER BY auction_date DESC, source_id DESC LIMIT ?`)
    .bind(from, MAX_ROWS + 1).all();
  c.header("Cache-Control", "public, max-age=300");
  return c.json({ source: "Spices Board India", source_url: CARDAMOM_SOURCE_URL, unit: "INR/kg", from, truncated: results.length > MAX_ROWS, data: results.slice(0, MAX_ROWS) });
});
