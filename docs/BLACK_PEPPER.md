# Black pepper

`/black-pepper` (today's price, every APMC, an offer check, history), `/black-pepper/<town>` (22 APMCs) and
`/guide/black-pepper` (harvest, drying, grades). Pepper is grown on the palms of most arecanut gardens, so these pages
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
side; from 1060 px each town takes one line. Checked at 360, 390, 430, 768, 844, 1024, 1280, 1366, 1440, 1536, 1920 and
2560 px, in both languages.

## Limits

- AGMARKNET states no moisture, litre weight or lot size, so the reference is for the usual lot. The offer check adjusts
  for moisture by dry matter from 12% (AGMARK's Standard limit for cleaned pepper); that is arithmetic, not a trade rule.
- The four APMCs are in Uttara Kannada and Shivamogga. Kodagu and Hassan have no dependable report of their own.
- Mid-2026 onward is not checked against Kerala: its rows for those months were not in the source on 25 Dec 2026.
- Guide facts are dated: the import rule as of March 2026, production from the 2025-26 third advance estimates.
