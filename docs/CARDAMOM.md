# Cardamom

`/cardamom` (the latest auction, its history, an offer check), `/cardamom/compare`, `/cardamom/sell-or-wait`,
`/cardamom/prices` (every auction since 2015) and `/guide/cardamom`. Small cardamom only.

| Part | Where |
|---|---|
| Reading and checking a record, shared by the API and the site build | [`shared/cardamom.ts`](../shared/cardamom.ts) |
| Averages, comparisons, calculators | [`services/cardamom.ts`](../frontend/src/services/cardamom.ts) |
| Guide text, questions and their sources | [`services/cardamomContent.ts`](../frontend/src/services/cardamomContent.ts) |
| Pages | [`CardamomPages.tsx`](../frontend/src/pages/CardamomPages.tsx), on the parts it shares with black pepper: [`CropParts`](../frontend/src/components/CropParts.tsx), [`CropCompare`](../frontend/src/components/CropCompare.tsx), [`CropPrices`](../frontend/src/components/CropPrices.tsx) |
| Data files and written HTML | [`cardamom-build.ts`](../frontend/cardamom-build.ts), called from `vite.config.ts` |
| Collector | [`connectors/spices_board`](../data-platform/connectors/spices_board/cardamom.py), run by [`cardamom-auctions.yml`](../.github/workflows/cardamom-auctions.yml) |
| API and schema | [`api/src/cardamom.ts`](../api/src/cardamom.ts), [`0031_cardamom_auctions.sql`](../api/migrations/0031_cardamom_auctions.sql) |
| Archive | `data-platform/forecasting/daily_archive_cardamom/` |

## Source

The Spices Board (Government of India) publishes the result of every small cardamom e-auction:
[Daily auction price of small cardamom](https://www.indianspices.com/marketing/price/domestic/daily-price-small.html).
The page is public. It shows ten auctions at a time, but each copy also carries the whole list as JSON, behind its own
"Export Excel" button. So one request reads everything, and the page is never walked.

A record is one auction: date, auctioneer, lots, kg arrived, kg sold, and the lowest, highest and average price per kg.
There were 5,955 on 26 Dec 2026, from 7 Nov 2014. The record is continuous from May 2015, where the history begins; the
two auctions before it are kept out. There were no auctions in September 2015 and April 2020.

**What the price is.** The auction centres are Puttady (Idukki, Kerala) and Bodinayakanur (Theni, Tamil Nadu). It is not
the price in a Karnataka town, and the page says so. No dependable Karnataka price was found on 28 Dec 2026: KRAMA lists
none, TSS, TMS and TUMCOS sell none, and AGMARKNET has a stray report or two. That is why cardamom has no "Rates by town".

**Reuse.** No terms were found on the Spices Board's site. The source is named and linked beside every price; written
confirmation has not been asked for.

## What is left out

Figures are typed by hand. One is read or left out, never corrected (`cleanAuctions`). Of the 5,955:

| Left out | Records |
|---|---|
| Listed twice | 7 |
| More sold than arrived | 4 |
| Nothing sold | 1 |
| A figure that could be two numbers (`3169.59.00`) | 1 |
| Average more than 40% from the auctions within 10 days | 1: July 2023 at 2024's price, so the year is wrong |

"36,015.7", "1,148 .00" and "3666..00" are one number each and are read. A lowest price of 0 or blank, mostly before 2016,
is shown as missing. A held price is released by itself when the auctions after it agree. An auction the Spices Board
takes down is marked `withdrawn`; a reading that would withdraw many at once is refused as a broken page.

## The numbers

- **Averages weigh by kilos.** A day, week or month is total money over total weight sold.
- **Changes compare weeks** (seven days to the newest auction against seven days a month or a year before), because one
  day's average depends partly on whose auction it was: in 2025–2026 a day was usually 1.3% from its week.
- **Auctioneers** sell on different days, so each is measured against every auction in the same weeks. Over 90 days
  most were within 1–2% of the others. Lots differ in quality, so the page does not call this a better place to sell.
- **Season** is read with the long climb removed, as for pepper: February–March about 18% above May–June, in 7 of 10
  years (2016–2025).
- **The offer check** compares with the week's average. Lots usually sell within about 20% either side of it by size and
  colour, so an offer under the average is called too low only when it is under the week's cheapest lot.
- **Fresh or cured** uses 20–25 kg from 100 kg: ICAR-IISR gives 80% moisture at harvest and 10–12% after curing (22–23 kg
  by dry matter) and a 20–25% recovery for one variety.

## Collection

`cardamom-auctions.yml` imports the last 60 days at 08:30 and 19:40 IST, just before the pages are rebuilt. It needs the
same `INGESTION_TOKEN` and `ANI_API_URL` as the other collectors. `attention-alert.yml` reports it when it has not run for
two days. It was tested from India only; if GitHub's runners are refused, set `SPICES_BOARD_RUNNER` to the runner KRAMA uses.

An import is refused, and nothing stored changes, when more than five auctions (and over a tenth) have gone missing or can
no longer be read: that means the page has changed, not the prices. The run then fails, and the daily check reports it.

The build reads the archive, then the API from 45 days before the archive's end. `long-history-topup.yml` rewrites the
archive each month. By hand:

```sh
python3 data-platform/connectors/spices_board/run_cardamom.py --dry-run    # read and summarise
python3 data-platform/connectors/spices_board/run_cardamom.py --archive    # rewrite the archive
```

## Image

`assets/crops/cardamom.webp` is cropped from [Green Cardamom Pods](https://commons.wikimedia.org/wiki/File:Green_Cardamom_Pods.jpg)
by Misterneedlemouse (Wikimedia Commons, CC0).

The harvest guides (this one and black pepper's) are drawn by [`CropGuide.tsx`](../frontend/src/components/CropGuide.tsx) from
[`cropGuides.ts`](../frontend/src/services/cropGuides.ts): each figure's numbers, its source, and each photo's author and licence. The photos are in
`frontend/public/guide-photos/`, cropped from Wikimedia Commons (CC BY-SA), credited at the foot of each guide. The written HTML keeps the same facts
as sentences in `cardamomContent.ts` and `pepperContent.ts`: change a fact in both places, and `GUIDES_REVIEWED` in `vite.config.ts`.

Questions people search for ("last 10 years", "will the price increase", drying temperature) are answered in
[`cropFaq.ts`](../frontend/src/services/cropFaq.ts) for both crops, and written into each page and its FAQ data by the build.
