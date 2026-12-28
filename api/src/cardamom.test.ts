import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanAuctions, type RawAuction } from "../../shared/cardamom";
import { app, type Env } from "./index";
import { applyMigrations, LocalDatabase } from "./test-support/local-d1";

const URL = "https://www.indianspices.com/marketing/price/domestic/daily-price-small.html";
const record = (id: number, date: string, average = "2700.00", extra: Partial<RawAuction> = {}): RawAuction => ({ id: String(id), auctioneer: `Auctioneer ${id}`, auction_date: date,
  no_of_lots: "150", total_qty_arrived: "45,000.5", qty_sold: String(40_000 + id), maxprice: "3300.00", avgprice: average, minprice: "2200.00", ...extra });

describe("cleaning Spices Board records", () => {
  it("reads one number however it is typed, and never guesses between two", () => {
    const [good, two] = cleanAuctions([record(1, "2026-12-21", "2,700.5", { minprice: "1,148 .00", maxprice: "3666..00" }), record(2, "2026-12-22", "3169.59.00")], "2026-12-28");
    expect(good).toMatchObject({ status: "published", auction: { minimum: 1148, average: 2700.5, maximum: 3666, arrived: 45000.5 } });
    expect(two).toMatchObject({ status: "rejected", auction: null });
  });

  it("rejects the impossible and the repeated, and keeps a missing lowest price as missing", () => {
    const status = (extra: Partial<RawAuction>) => cleanAuctions([record(1, "2026-12-21", "2700.00", extra)], "2026-12-28")[0].status;
    expect([status({ qty_sold: "511177" }), status({ qty_sold: "0" }), status({ maxprice: "2000" }), status({ auction_date: "2026-12-30" })]).toEqual(Array(4).fill("rejected"));
    expect(cleanAuctions([record(1, "2026-12-21", "2700.00", { minprice: "0" })], "2026-12-28")[0]).toMatchObject({ status: "published", auction: { minimum: null } });
    const first = record(1, "2026-12-21");
    expect(cleanAuctions([first, { ...first, id: "2" }], "2026-12-28").map((item) => item.status)).toEqual(["published", "rejected"]);
  });

  it("holds a price far from the auctions around it, and lets it go once they agree", () => {
    const around = [record(1, "2026-12-15"), record(2, "2026-12-16"), record(3, "2026-12-17")];
    const jump = record(4, "2026-12-18", "1500.00", { minprice: "1200" });
    expect(cleanAuctions([...around, jump], "2026-12-28").map((item) => item.status)).toEqual(["published", "published", "published", "held"]);
    const after = [5, 6, 7, 8].map((id) => record(id, `2026-12-${14 + id}`, "1520.00", { minprice: "1200" }));
    expect(cleanAuctions([...around, jump, ...after], "2026-12-28")[3].status).toBe("published");
  });
});

describe("cardamom auction import", () => {
  let db: LocalDatabase, env: Env["Bindings"];
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-28T10:00:00Z"));
    db = applyMigrations(new LocalDatabase());
    env = { DB: db as never, INGESTION_TOKEN: "secret" };
  });
  afterEach(() => { db.sqlite.close(); vi.useRealTimers(); });

  const send = async (records: RawAuction[], { token = "secret", from = "2026-12-01" } = {}) => {
    const response = await app.request("/api/v1/admin/cardamom/import", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ source_url: URL, started_at: "2026-12-28T09:59:00Z", fetched_at: "2026-12-28T10:00:00Z", raw_sha256: "a".repeat(64), complete_from: from, records }) }, env);
    return { status: response.status, body: await response.json() as Record<string, number> };
  };
  const list = async (query = "?from=2026-12-01") => (await (await app.request(`/api/v1/cardamom/auctions${query}`, {}, env)).json() as { data: { id: number; average: number }[] }).data;

  it("stores each auction once, newest first, and keeps the earlier copy of a corrected one", async () => {
    const records = [record(1, "2026-12-21"), record(2, "2026-12-22"), record(3, "2026-12-23", "nonsense")];
    expect((await send(records)).body).toMatchObject({ inserted: 3, published: 2, rejected: 1 });
    expect((await send(records)).body).toMatchObject({ inserted: 0, unchanged: 3, corrected: 0 });
    expect((await send([records[0], { ...records[1], avgprice: "2750.00" }, records[2]])).body).toMatchObject({ corrected: 1 });
    expect((await list()).map((item) => [item.id, item.average])).toEqual([[2, 2750], [1, 2700]]);
    expect(JSON.parse((db.sqlite.prepare("SELECT previous_record FROM cardamom_auctions WHERE source_id = 2").get() as { previous_record: string }).previous_record).avgprice).toBe("2700.00");
    expect((db.sqlite.prepare("SELECT COUNT(*) AS n FROM source_ingestion_runs WHERE source_id = 'source-spices-board-cardamom'").get() as { n: number }).n).toBe(3);
  });

  it("withdraws an auction the source has taken down, but not a page's worth of them", async () => {
    const records = Array.from({ length: 12 }, (_, index) => record(index + 1, `2026-12-${String(index + 8).padStart(2, "0")}`));
    await send(records);
    expect((await send(records.slice(1))).body).toMatchObject({ withdrawn: 1 });
    expect(await list()).toHaveLength(11);
    expect((await send(records.slice(8))).status).toBe(422);
    expect(await list()).toHaveLength(11);
  });

  it("changes nothing when the source starts writing its prices in a way that cannot be read", async () => {
    const records = Array.from({ length: 12 }, (_, index) => record(index + 1, `2026-12-${String(index + 8).padStart(2, "0")}`));
    await send(records);
    expect((await send(records.map((item) => ({ ...item, avgprice: `Rs ${item.avgprice}` })))).status).toBe(422);
    expect((await list()).map((item) => item.average)).toEqual(Array(12).fill(2700));
  });

  it("needs the ingestion token and well-formed records, and checks the date asked for", async () => {
    expect((await send([record(1, "2026-12-21")], { token: "wrong" })).status).toBe(401);
    expect((await send([record(1, "2026-11-21")])).status).toBe(422);
    expect((await send([record(1, "2026-12-21"), record(1, "2026-12-22")])).status).toBe(422);
    expect((await app.request("/api/v1/cardamom/auctions?from=yesterday", {}, env)).status).toBe(400);
  });
});
