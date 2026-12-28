"""Command line for the Spices Board cardamom connector (docs/CARDAMOM.md). Standard library only.

From the repository root:
  python3 data-platform/connectors/spices_board/run_cardamom.py --dry-run     # read and summarise; send nothing
  python3 data-platform/connectors/spices_board/run_cardamom.py               # import the last 60 days
  python3 data-platform/connectors/spices_board/run_cardamom.py --archive     # rewrite the committed archive instead

ANI_API_URL and INGESTION_TOKEN come from the environment.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from connectors.spices_board.cardamom import SourceError, fetch, recent, send, write_archive  # noqa: E402

ARCHIVE = Path(__file__).resolve().parents[2] / "forecasting" / "daily_archive_cardamom"


def main() -> int:
    parser = argparse.ArgumentParser(description="Small cardamom auction prices from the Spices Board.")
    parser.add_argument("--days", type=int, default=60, help="days to import, counted back from today (India)")
    parser.add_argument("--dry-run", action="store_true", help="read and summarise; send nothing")
    parser.add_argument("--archive", action="store_true", help="rewrite the committed archive; send nothing")
    args = parser.parse_args()
    api_url, token = os.environ.get("ANI_API_URL"), os.environ.get("INGESTION_TOKEN")
    if not (args.dry_run or args.archive) and not (api_url and token):
        parser.error("ANI_API_URL and INGESTION_TOKEN are required unless --dry-run or --archive is used.")
    try:
        listing = fetch()
        if args.archive:
            print(json.dumps(write_archive(listing, ARCHIVE), indent=2))
            return 0
        since, records = recent(listing.records, args.days)
        print(f"{len(listing.records)} auctions listed; {len(records)} since {since}, newest {max(r['auction_date'] for r in listing.records)}")
        if not records:
            print(f"::warning::No auction in {args.days} days: a long holiday, or the page has stopped being updated.")
            return 0
        if not args.dry_run:
            print(json.dumps(send(listing, since, records, api_url=api_url, token=token), indent=2))
        return 0
    except (SourceError, RuntimeError) as error:
        print(f"::error::{error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
