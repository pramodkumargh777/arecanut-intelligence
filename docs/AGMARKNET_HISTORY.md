# AGMARKNET daily history (data.gov.in), an add-on

Code: [`data-platform/connectors/agmarknet/history.py`](../data-platform/connectors/agmarknet/history.py),
CLI: [`run_history.py`](../data-platform/connectors/agmarknet/run_history.py),
API: [`api/src/agmarknet-history.ts`](../api/src/agmarknet-history.ts),
schema: [`0021_agmarknet_history_source.sql`](../api/migrations/0021_agmarknet_history_source.sql),
schedule: [`.github/workflows/agmarknet-history.yml`](../.github/workflows/agmarknet-history.yml).

The [current-daily connector](AGMARKNET_DAILY_CONNECTOR.md) is unchanged. This add-on fills the past dates that
connector cannot reach, because its resource only ever returns today.

## Why this is possible without the AGMARKNET CAPTCHA

The CAPTCHA protects the report pages on agmarknet.gov.in. The same AGMARKNET data is published on data.gov.in,
whose API needs only the `DATA_GOV_IN_API_KEY` the daily connector already uses. Sites such as CommodityMarketLive,
ACROP and Krishimitra name AGMARKNET / data.gov.in as their source; their figures match this resource.

## Source

| Item | Value |
|---|---|
| Resource | `35985678-0d79-46b4-9ed6-6f13308a1d24`: "Variety-wise Daily Market Prices Data of Commodity" |
| Coverage (checked 8 Nov 2026) | 257,009 Karnataka arecanut rows, 2014 to the previous day; refreshed nightly (about 05:00 IST) |
| Fields | `Arrival_Date` (DD/MM/YYYY), `State`, `District`, `Market`, `Commodity`, `Commodity_Code`, `Variety`, `Grade`, `Min_Price`, `Max_Price`, `Modal_Price` |
| Filters | `filters[State]`, `filters[Commodity]` and `filters[Arrival_Date]` all work |
| Not published | unit, arrival quantity, record ID (same as the daily resource) |

Values for the same market and date match the current-daily resource (checked: Kumta APMC, Factory, 6 Nov 2026).

## How it stays out of the way of the current setup

- **Own source key and endpoint.** Records are stored under `agmarknet_history` and sent to
  `POST /api/v1/admin/agmarknet-history/import`. `POST /admin/import` and the daily connector are untouched.
- **No double counting.** The API never inserts a market, date, variety and grade that another source already holds
  (for example a daily row, whatever its review state). Readers never see the same mandi price twice.
- **Recent dates belong to the daily connector.** History only fetches dates at least 2 days old (IST; `--lag-days`).
- **Same checks as the daily connector.** Validation and normalization are imported from `daily.py`. Rejected:
  missing fields, wrong state or commodity, bad or future dates, non-positive prices, and conflicting duplicates
  (the source reporting one market/variety/grade/date with two prices). Flagged for review: min ≤ modal ≤ max
  violated, or an implausible magnitude.
- **Publishing.** With `AGMARKNET_HISTORY_AUTO_VERIFY = "true"` (wrangler.toml), a record that passed every check is
  verified at import, and its approval is written to `observation_reviews` under the reviewer
  `auto-validation-history-v1`. Flagged records wait in Data quality like any other. Set it to `"false"` to send every
  history record to the review queue instead. Records already imported keep their status if the setting changes.
- **Request size.** One request carries at most 50 records (7 statements each plus 6 per request, 359 queries at most),
  inside Workers Paid's 1,000 D1 queries per request and D1's 100 bound parameters per query. On Workers Free (50
  queries per request) the limit would have to go back to 5.

## Market names

AGMARKNET renamed districts and markets in 2025–2026, in three steps:

| Period | Market | District |
|---|---|---|
| to late 2025 | `Sirsi` | `Karwar(Uttar Kannad)` |
| late 2025 – mid 2026 | `Sirsi APMC` | `Karwar(Uttar Kannad)` |
| current | `Sirsi APMC` | `Uttara Kannada` |

A market's ID is a hash of state, district and market, so each old name would otherwise be a separate market. Worse,
during the changeover data.gov.in published **the same price under both the old and the new name on the same day**.
Without mapping, one market would count twice on those days, which skews the reference-index median and its market
count. `LEGACY_DISTRICTS` and `LEGACY_MARKETS` in `history.py` map every old name to its current one.

- Each non-obvious mapping was checked on the source (8 Nov 2026): on days where both names appear, variety, grade and
  prices are identical. Checked: Sirsi, Tumkur → Tumakuru, Mangalore → Mangaluru, Shimoga(Theertahalli) →
  APMC THIRTHAHALLI, Sagar(Hosanagara) → Hosanagara, Mysore (Bandipalya) → Mysuru, Chamaraj Nagar → Chamarajanagar,
  Chikkamagalore → Chikkamagaluru, Piriya Pattana → Periyapatna. Moodigere → Mudigere and Doddaballa Pur →
  Doddaballapur are spelling variants of the same towns.
- Markets with no current counterpart (Bangalore, Malur, Pavagada, Sringeri, Gundlupet, Ramanagara, Sakaleshpura) keep their own
  names. The Bangalore and Kolar districts were split, so they are mapped per market, not as districts.
- When rows land on one market, variety, grade and date after mapping:
  - **Same price:** one copy is kept, preferring the row that already uses current names; the rest count as duplicates.
  - **Different prices:** both are rejected as `canonical_market_collision`, since that would mean a wrong mapping.
- The source's own names are kept in `raw_payload`.
- Every run reports the renames it applied (`renamed_markets`) and the markets it stored (`markets`).
- If AGMARKNET renames a market again, add it to the maps. A re-run stores the record under the new market and
  supersedes the old one, with its version kept.

## Running

```sh
# Uses the same .env as the daily connector: DATA_GOV_IN_API_KEY, AGMARKNET_PRICE_UNIT=Rs./Quintal,
# ANI_API_URL, INGESTION_TOKEN. Apply migration 0021 first.
.venv/bin/python data-platform/connectors/agmarknet/run_history.py --start 2021-01-01 --end 2021-12-31 --dry-run
.venv/bin/python data-platform/connectors/agmarknet/run_history.py --start 2021-01-01 --end 2021-12-31
.venv/bin/python data-platform/connectors/agmarknet/run_history.py --recent-days 14
```

- Work is done one month at a time. Each month writes `ingestion_summary.json`, `rejected_records.json` and
  `raw_source_pages.jsonl` under the report directory, posts a run record to `/admin/source-runs`, and prints a
  progress line.
- Re-running any range is safe. Completed batches are replayed, not re-imported, so an interrupted run can simply be
  started again.
- Exit code 2 means a date could not be fetched or an import failed; re-run that range.
- Cloudflare D1 Free allows about 100,000 rows written per day for the whole database, and each record costs several
  writes. For a manual run, stay at about 3 months per day (see Schedule).

**Schedule.** Nothing needs starting by hand. `agmarknet-history.yml` runs daily at 07:00 IST, after data.gov.in's
nightly refresh:

1. `--recent-days 14` fills any recent date the daily runs missed.
2. `--backfill-from 2014-01-01 --backfill-months 150 --backfill-max-records 300000` reads the oldest stored history date
   (`GET /admin/agmarknet-history/coverage`, INGESTION_TOKEN) and fills older months, newest first, until the day's
   record budget is used. Once it is within a week of 2014-01-01 (where the source starts) it does nothing more.
   - **Budget.** Measured with Cloudflare's local D1 engine (June 2023, 1,004 records): 17.4 D1 rows written per
     record, including the summary-cache rebuild. On Workers Paid (50 million writes a month included) the remaining
     ~230,000 records back to 2014 are about 4 million writes; a month takes about 1.5 minutes (35 s to fetch, 26
     requests to store), so the whole backfill fits one run. On Workers Free, set the repository variable
     `AGMARKNET_HISTORY_DAILY_RECORDS` to 4000 (about 70,000 of the free 100,000 writes a day).
   - **No gaps.** A month is all or nothing: one with a failed date stores nothing and is retried whole the next day,
     and a month that does not fit the day's budget waits whole. Within a month, the newest dates are stored first, and
     each run restarts at the oldest stored date, so an interrupted import is completed the next day.
   - **Write cost.** Clean records are stored as verified in one write rather than inserted and then updated
     (22.1 → 16.6 rows written per record).

It uses the same repository variables and secrets as `agmarknet-ingestion.yml`, and the same Mumbai relay
(`AGMARKNET_API_BASE_URL`). The deploy workflow deploys the relay.

**Status.** `GET /api/v1/admin/source-status` and the Data-source status panel list `agmarknet_history` with its
observation counts, coverage and recent runs.

## Limitations

- The dataset has gaps of its own. Some dates carry far fewer markets than usual (15 Jan 2024 had 3 rows). Dates
  with no rows are listed in each run's `dates_with_no_records`; nothing is interpolated.
- The unit is the same operator-confirmed `Rs./Quintal` as the daily connector, not a publisher declaration.
- The reference index still groups by exact variety, not grade (see the daily connector's limitations).

## 2014 onward

On Workers Paid the scheduled backfill stores everything back to 2014 in D1 (it used to stop at 2021 to fit D1
Free's write budget). Older names map onto current markets: checked on samples from Nov 2014, Nov 2017 and Feb 2020,
every market lands on one already stored except Bangalore and Sringeri, which have no current counterpart (see Market
names). Forecasting's monthly archive below still works as before and does not need D1:

```sh
cd data-platform
python -m forecasting daily-archive --from 2014-01 --workers 1   # resumable; months already stored are skipped
```

data.gov.in answers HTTP 429 when fetched too fast; with `--workers 1` a full run from 2014 completes, and a re-run
fetches only the months that failed.

- Same source, checks and market-name mapping as the history connector (`fetch_history_day`, `prepare_history`); each
  date is checked against the source's total and a month with any failed date is not written.
- Output: `data-platform/forecasting/daily_archive/YYYY-MM.csv.gz` (about 10 KB a month) and `manifest.json` with each
  month's source row count, rejections by reason, flagged rows and fetch time. Nothing is interpolated.
- `forecasting/daily_monthly.py` turns the files into one monthly value per variety: each market's average modal price
  for the month, then the median across markets, with at least two markets (otherwise the month stays missing). This
  is basis `MONTHLY_APMC_MODAL_MEDIAN`, never mixed with the AGMARKNET monthly report's arrival-weighted average.
- Only the monthly results go to D1 (about 2,500 rows, tables `monthly_apmc_prices` and `monthly_apmc_series`, migration
  0022). `python -m forecasting daily-monthly-sql --sql-export <backup.sql> --out apmc.sql` writes a file that replaces
  both tables (complete months only), then `wrangler d1 execute ani-market-data --remote --file apmc.sql` loads it.
- **Monthly top-up** (`.github/workflows/long-history-topup.yml`): on days 3–10 of each month it fetches the previous
  month, and only when a month was added rebuilds the series, replaces both D1 tables and commits the new archive files.
  Pages use the long series only while it is as recent as the monthly report, so if the top-up fails they fall back to
  the report (2021+) rather than show stale prices. Needs the `DATA_GOV_IN_API_KEY`, `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` secrets, and permission for Actions to push to the default branch.

### Where the long series is used

The series is a different measure from the monthly report, so it stands in for the report only for varieties that
follow it closely where both exist (2021 onward). The rule, in `daily_monthly.py`: at least 24 compared months, a
median level gap within 3%, month-to-month moves in the same direction at least 75% of the time and a move correlation
of at least 0.3. On the November 2026 data that admits Rashi, Chali, Bilegotu, Gorabalu, Kempugotu, Tattibettee and
Ripe; Bette, Cqca, Saraku, EDI and the rest stay on the report. The thresholds were set after seeing the comparison,
so they are a judgement, recorded here rather than presented as a test.

`GET /history/monthly?basis=long` returns the long series for those varieties (basis `MONTHLY_APMC_MODAL_MEDIAN`) and
the report otherwise, starting where the report starts. It is used by:

- **Sell or wait**: hold outcomes and the season sentence from 2014, labelled as the APMC median.
- **Price trends → Multi-year monthly analysis**: statistics, YoY, volatility and the seasonal index from 2014 (the
  by-year chart shows the latest six years).
- **Monthly trends**: a "Price series" selector; the report stays the default and keeps its snapshots and evidence.

The daily archive itself (not the monthly series) also feeds the **town pages**: each site build reads the archive's
files, takes every town APMC's daily modal prices, adds the months after the archive's last month from the API, and
writes `/market-history/<town>.json` (monthly and yearly medians for the APMC's three most reported recent varieties,
`frontend/src/services/townHistory.ts`). The town page charts it as "<town> APMC over the years", and the page's written
HTML carries the last twelve months and a year-by-year table. A build without the archive in its checkout falls back to
the API's last year. The archive keeps this off the database: a build reads only the last month or two per town.

The same build writes `/market-history/then-now.json` for the home page's "This year and last year": for each arecanut
grade, every town's median in one month and in that month a year before. It takes the newest of the last three months in which
at least four towns have three or more reports in both, preferring a month that has Sirsi, Channagiri, Shivamogga and
Thirthahalli (`LEAD_TOWNS` in `frontend/src/services/rateTrend.ts`); those lead the list, then Davanagere. A town is left
out when a month mixes qualities or its change is more than 30% away from the other towns' (Davanagere's Rashi in November
2026: about ₹25,000 against ₹57,000 the year before, a lower quality under the same name). It uses APMC reports
because the cooperatives' own history starts in October 2026. The development server builds it from the archive alone, so
its month can be older than the live site's.

**Beside each rate** (`frontend/src/components/RateInsight.tsx`): a 30-day line and a bar from the day's lowest to its
highest price. The line needs four reports over at least a week. It is left out when any report is more than 30% from
the month's middle price, since that is another quality or a wrong entry and not a move.

Not used for forecasting: the walk-forward evaluation on 2015–2026 (109 origins, 11 varieties, run
`fx-20261111T070122Z-bd53304d56`) found no model that beat the last-value baseline after Holm adjustment, the same
result as on the report. Not used for the monthly report page or the decision calculator, which quote the report.
