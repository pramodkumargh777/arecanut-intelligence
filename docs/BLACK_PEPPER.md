# Black pepper

`/black-pepper` (today's price, every APMC, an offer check, history), `/black-pepper/towns`, `/black-pepper/<town>`
(34 APMCs), `/black-pepper/compare`, `/black-pepper/sell-or-wait`, `/black-pepper/prices` and `/guide/black-pepper`
(harvest, drying, grades). Pepper is grown on the palms of most arecanut gardens, so these pages
serve the same growers.

| Part | Where |
|---|---|
| Reference price, comparisons, calculators, town list | [`services/pepper.ts`](../frontend/src/services/pepper.ts) |
| Guide text, questions and their sources | [`services/pepperContent.ts`](../frontend/src/services/pepperContent.ts) |
| Pages, calculators, styles | [`PepperPages.tsx`](../frontend/src/pages/PepperPages.tsx), [`PepperTools.tsx`](../frontend/src/components/PepperTools.tsx), [`pepper.css`](../frontend/src/pepper.css) |
| Data files and written HTML | [`pepper-build.ts`](../frontend/pepper-build.ts), called from `vite.config.ts` |
| Archive, 2002 onward | `data-platform/forecasting/daily_archive_black_pepper/` |
| Schema | [`0029_black_pepper_agmarknet.sql`](../api/migrations/0029_black_pepper_agmarknet.sql) |

## The reference price

AGMARKNET's Karnataka pepper reports fall into two groups. Checked over the 12 months to 23 Dec 2026, against the median
of Sirsi, Siddapur, Yellapur and Sagara on the same day:

| APMC | Reports | Within 20% | Typical |
|---|---|---|---|
| Sirsi, Siddapur, Yellapur, Sagara | 89–236 each | 96–100% | −1% to +1% |
| Shivamogga, Kumta, Doddaballapur | 36–77 each | 96–100% | −3% to +2% |
| Puttur, Sullia, Bantwal | 130–171 each | 46–64% | −17% to −22% |
| Koppa, Mudigere, Chikkamagaluru, Sakleshpur, Belur, Kodagu | 80–333 each | 16–36% | −30% to −46% |

The last group repeatedly reports about ₹35,000 a quintal on days when pepper sells for about ₹70,000. AGMARKNET does
not say why, so the site does not either. A plain average of every APMC, as other price sites publish, was 0.96 of
Kerala's level in 2023 and about 0.8 since 2025.

So the page leads with a **reference price**: the median of the four APMCs' latest modal prices in the last 14 days, with
at least two reporting. It was checked against data that plays no part in it, Kerala's AGMARKNET reports (55,702 rows,
monthly median across APMCs). The yearly ratio to Kerala was 0.90–0.93 in 2010–2017 and 0.97–1.05 every year from 2018.
Spices Board's Kochi quote for ungarbled pepper on 2 Dec 2026 was ₹742 a kg; the reference for that month is ₹719.

Rules that follow:

- Every report is shown as published. One more than 20% from the reference on its own date is listed apart and marked.
- An APMC that reports two labels in one day keeps two lines; a mean of them would be a price nobody was paid.
- A town's search description quotes its price only when that report is in line.
- Season: read from prices with the long climb removed (`detrended`). Against calendar-year averages, November–December
  looked 8% dearer than February–March; with the climb removed the largest usual gap is 3%.

## Cooperative rates

Under the reference price, one tile per branch in the home page's own style (each cooperative's colour, rolling figures,
change since that branch's report before). Sirsi, Siddapur and Yellapur town pages show their own branches.

| Source | Label | Where | How often | Unit |
|---|---|---|---|---|
| TSS | `PEPPER` | Sirsi, Siddapur, Yellapur | most tender days at Sirsi | assumed per quintal |
| TSS | `RAW PEPPER` (ಹಸಿ ಕಾಳು ಮೆಣಸು) | Sirsi | a few times a month in season | assumed per quintal |
| TMS | `PEPPER` | Sirsi | about once a week | TMS states ₹/quintal |
| TUMCOS | `black pepper` | Channagiri | every few weeks | labelled "kg"; assumed per quintal |

They arrive with the arecanut rates already collected from each source (09:00 and 20:00 IST), are stored in
`cooperative_quotes` as `black_pepper` ([`0030_cooperative_black_pepper.sql`](../api/migrations/0030_cooperative_black_pepper.sql))
and read through `/cooperative/prices?source=tss&commodity=black_pepper&variety=PEPPER`.

- **TSS's unit.** Checked on 213 branch-days, 3 April to 26 Dec 2026: on 52 of 61 days both reported, TSS's Sirsi average
  equals Sirsi APMC's modal price to the rupee, so per quintal is right. The rows still stay `assumed`.
- **Never in the reference price.** For the same reason: Sirsi APMC would be counted twice.
- **Raw pepper** ran from ₹6,001 to ₹19,510 a quintal. TSS does not say whether it is threshed, so it is not used in the
  "green or dry" calculator, which is for threshed berries.
- **Left out.** White pepper (TSS `WH PEPPER`, TMS `BOL KAALU`), light berries (`JIK PEPPER`) and second quality
  (`PEPPER-11`, `WH PEP-11`) are other goods. `BOL KAALU` had been filed as an arecanut grade; migration 0030 unpublished it.
- **TUMCOS** re-dates a record at times, so no change is shown for it. A rate older than 14 days is greyed, and one older
  than 45 is not shown.
- An average more than 20% from its branch's recent level waits for review, by the same rules as arecanut.

Looked for on 27 Dec 2026 and not used: MAMCOS and Kadamba Marketing publish no pepper rate online; CAMPCO's site has none
either (Puttur news sites repeat its daily range, e.g. ₹415–₹690 on 31 Aug 2026). Spices Board publishes IPSTA's Kochi price
(24 Dec 2026: ungarbled ₹740, garbled ₹760 a kg); it is not a cooperative rate and is not collected.

## Data

- **Source.** The same two data.gov.in resources, unit and checks as arecanut, commodity `Black pepper` (code 38).
  Garbled and ungarbled pepper are separate source commodities, reported from Kerala only, and are not used.
- **Archive.** 35,107 clean rows, April 2002 to December 2026. A first archive is read in bulk:

  ```sh
  cd data-platform && python -m forecasting daily-archive --commodity black_pepper --bulk   # about 9 minutes
  ```

  data.gov.in's paging is not stable: read page by page, 35,749 rows came back with 3,422 repeated and as many missing.
  `fetch_history_all` splits the query by market, variety and grade, and accepts it only when the parts add up to the
  source's own total. Top-ups go date by date, as for arecanut.
- **Recent days.** D1, through the existing import routes (`--commodity black_pepper`). An APMC reports arecanut and
  pepper on one day under the same labels ("Other", "Local"), so duplicate checks compare the commodity too.
- **Cooperatives.** Read from the API at build time into `latest.json` (`coop`); an open page asks the API again.
- **Joining.** The build merges archive and API and writes `/black-pepper-data/*.json`; the page adds the API's last
  14 days (what the reference price needs) and asks again every half hour, since reports are collected twice a day. If the API cannot be read, the pages show the archive, dated as it is.

| Workflow | Pepper step |
|---|---|
| `agmarknet-ingestion.yml` | today's reports, twice a day |
| `agmarknet-history.yml` | the last 45 days, daily |
| `long-history-topup.yml` | the previous month into the archive, days 3–10 |
| `refresh-rate-pages.yml` | rebuilds the pages twice a day (unchanged) |

## Layout

The pages follow the width of their own column (`@container rate-cards`), not the screen's, because the menu takes 232 px
on a computer and can be collapsed. Below 680 px lists fold to six rows with "Show all" (every row stays in the page, and
the reader's saved town leads its list); from 680 px cards pair up; from 900 px the history and waiting cards sit side by
side; from 1120 px a town's line and range move up between its name and price. Checked at 360, 390, 430, 768, 844, 1024, 1280, 1366, 1440, 1536, 1920 and
2560 px, in both languages.

A town's page uses the main page's board: its price (or the reference price, when its APMC has been silent for 30 days)
beside its own history, both prices as bars on one scale, then a strip with the share of its reports within 20% of the
reference over a year. Below the calculators, [`PepperYears.tsx`](../frontend/src/components/PepperYears.tsx) draws every
year's middle price against the reference, with a table view. It names the newest, highest and lowest years and any year the
price turned back by 25% or more (`turningYears`); a label with no clear room is left out, and a year without reports is a
gap in the line. The bars are the gap from the reference in percent.

Each rate carries a 30-day line and a lowest-to-highest bar ([AGMARKNET_HISTORY.md](AGMARKNET_HISTORY.md)). Many pepper
APMCs have no line, because their reports move between about ₹350 and ₹700 from day to day. "This year and last year" on
the main page lists only APMCs with 80% or more of a year's reports in line with the reference.

Every APMC that reported pepper in the 12 months to December 2026 has a page, so every row of the town list opens one. Five
with under 5 reports (Malur, Mandya, Srirangapattana, Vijayapura, Bhadravathi) are `noindex` and left out of the sitemap.

**Compare, sell or wait, explore** ([`PepperMarketPages.tsx`](../frontend/src/pages/PepperMarketPages.tsx)) are the pages
cardamom uses too. Compare ranks only reports in line with the reference; a far-off one can be chosen, and says so. Explore
reads one file a year (`/black-pepper-data/year-2026.json`, about 30 KB compressed); far-off reports stay in its table,
marked, but not in the year's figures or chart. There a report is measured against its month's reference price.

**Choosing the crop.** See "A crop with its own pages" in [COMMODITY_MODEL.md](COMMODITY_MODEL.md).

## Limits

- AGMARKNET states no moisture, litre weight or lot size, so the reference is for the usual lot. The offer check adjusts
  for moisture by dry matter from 12% (AGMARK's Standard limit for cleaned pepper); that is arithmetic, not a trade rule.
- The four APMCs are in Uttara Kannada and Shivamogga. Kodagu and Hassan have no dependable report of their own.
- Mid-2026 onward is not checked against Kerala: its rows for those months were not in the source on 25 Dec 2026.
- Guide facts are dated: the import rule as of March 2026, production from the 2025-26 third advance estimates.
