"""Small cardamom auction prices from the Spices Board, Government of India. See docs/CARDAMOM.md.

https://www.indianspices.com/marketing/price/domestic/daily-price-small.html is a public page: no login, no CAPTCHA. It
shows ten auctions at a time, but every copy of it also carries the whole list, as the JSON array behind its own "Export
Excel" button (``var auction_array1 = [...]``, 5,956 auctions on 28 Dec 2026). So one request reads everything, and the
page is never walked.

The records go to the API exactly as published; it checks and cleans them (shared/cardamom.ts). This connector only
refuses a page that is not the one it knows.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import re
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable
from zoneinfo import ZoneInfo

SOURCE_URL = "https://www.indianspices.com/marketing/price/domestic/daily-price-small.html"
USER_AGENT = "Mozilla/5.0 (compatible; AdikeNaadi/1.0; +https://adikenaadi.com; contact@adikenaadi.com)"
API_USER_AGENT = "ANI-data-platform/1.0"
FIELDS = {"id", "auctioneer", "auction_date", "no_of_lots", "total_qty_arrived", "qty_sold", "maxprice", "avgprice", "minprice"}
# The list only grows. A much shorter one is a broken page, not the auctions of eleven years taken back.
MIN_RECORDS = 5_000
RETRYABLE_HTTP = {408, 429, 500, 502, 503, 504}
IST = ZoneInfo("Asia/Kolkata")


class SourceError(RuntimeError):
    """The page could not be read, or is not the one this connector knows."""


@dataclass
class Listing:
    records: list[dict[str, str]]
    raw_sha256: str
    started_at: str
    fetched_at: str


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def extract_records(page: str, *, min_records: int = MIN_RECORDS) -> list[dict[str, str]]:
    """The page's own list of auctions, verbatim. Raises SourceError when it is missing, changed or cut short."""
    found = re.search(r"var\s+auction_array1\s*=\s*(?=\[)", page)
    if not found:
        raise SourceError("The page no longer carries its list of auctions.")
    try:
        records, _ = json.JSONDecoder().raw_decode(page, found.end())
    except json.JSONDecodeError as error:
        raise SourceError(f"The list of auctions is not valid JSON: {error}") from None
    if len(records) < min_records:
        raise SourceError(f"The list holds {len(records)} auctions; at least {min_records} were expected.")
    for record in records:
        if not isinstance(record, dict) or set(record) != FIELDS:
            raise SourceError(f"An auction's fields are not the verified ones: {sorted(record) if isinstance(record, dict) else record!r}")
    # A figure left empty in the source arrives as null.
    return [{name: "" if value is None else str(value) for name, value in record.items()} for record in records]


def fetch(*, attempts: int = 4, timeout: float = 90.0, opener: Callable[..., Any] = urllib.request.urlopen,
          sleep: Callable[[float], None] = time.sleep, min_records: int = MIN_RECORDS) -> Listing:
    started_at, problem = utc_now(), "unknown error"
    for attempt in range(attempts):
        try:
            with opener(urllib.request.Request(SOURCE_URL, headers={"User-Agent": USER_AGENT, "Accept": "text/html"}), timeout=timeout) as response:
                raw = response.read()
            return Listing(extract_records(raw.decode("utf-8", "replace"), min_records=min_records), hashlib.sha256(raw).hexdigest(), started_at, utc_now())
        except urllib.error.HTTPError as error:
            problem = f"HTTP {error.code}"
            if error.code not in RETRYABLE_HTTP:
                break
        except (urllib.error.URLError, TimeoutError, ConnectionError, SourceError) as error:
            # A page cut off on the way reads as a changed one, so that is tried again too.
            problem = str(getattr(error, "reason", error))
        if attempt < attempts - 1:
            sleep(15 * 2 ** attempt)
    raise SourceError(f"The Spices Board's auction page could not be read: {problem}")


def recent(records: list[dict[str, str]], days: int, today: date | None = None) -> tuple[str, list[dict[str, str]]]:
    """The records of the last ``days`` days, and the first of those days."""
    since = ((today or datetime.now(IST).date()) - timedelta(days=days - 1)).isoformat()
    return since, [record for record in records if record["auction_date"] >= since]


def send(listing: Listing, since: str, records: list[dict[str, str]], *, api_url: str, token: str, attempts: int = 3,
         opener: Callable[..., Any] = urllib.request.urlopen, sleep: Callable[[float], None] = time.sleep) -> dict[str, Any]:
    """Posts the records. Safe to repeat: an auction already stored is counted as unchanged."""
    body = json.dumps({"source_url": SOURCE_URL, "started_at": listing.started_at, "fetched_at": listing.fetched_at,
                       "raw_sha256": listing.raw_sha256, "complete_from": since, "records": records}).encode("utf-8")
    headers = {"Authorization": f"Bearer {token}", "User-Agent": API_USER_AGENT, "Content-Type": "application/json"}
    for attempt in range(attempts):
        try:
            with opener(urllib.request.Request(f"{api_url.rstrip('/')}/admin/cardamom/import", data=body, method="POST", headers=headers), timeout=120) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", "replace")[:600].replace(token, "[redacted]")
            if error.code < 500 or attempt == attempts - 1:
                raise RuntimeError(f"The import returned HTTP {error.code}: {detail}") from None
        except (urllib.error.URLError, TimeoutError) as error:
            if attempt == attempts - 1:
                raise RuntimeError(f"The import could not be sent: {getattr(error, 'reason', error)}") from None
        sleep(15 * (attempt + 1))
    raise RuntimeError("unreachable")


def write_archive(listing: Listing, directory: Path) -> dict[str, Any]:
    """The whole list as one compressed file, oldest first, with a manifest. The same list always gives the same bytes."""
    directory.mkdir(parents=True, exist_ok=True)
    records = sorted(listing.records, key=lambda record: int(record["id"]))
    text = "[\n" + ",\n".join(json.dumps(record, ensure_ascii=False, sort_keys=True) for record in records) + "\n]\n"
    (directory / "auctions.json.gz").write_bytes(gzip.compress(text.encode("utf-8"), 9, mtime=0))
    dates = sorted(record["auction_date"] for record in records)
    manifest = {"source_url": SOURCE_URL, "fetched_at": listing.fetched_at, "records": len(records), "first_date": dates[0], "last_date": dates[-1],
                "content_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest()}
    (directory / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return manifest
