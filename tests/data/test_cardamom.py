"""The Spices Board cardamom connector (data-platform/connectors/spices_board, docs/CARDAMOM.md)."""
import gzip
import io
import json
import sys
import tempfile
import unittest
import urllib.error
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "data-platform"))

from connectors.spices_board.cardamom import Listing, SourceError, extract_records, fetch, recent, send, write_archive  # noqa: E402


def record(number, day, **extra):
    return {"id": str(number), "auctioneer": "RNS SPICES", "auction_date": day, "no_of_lots": "158", "total_qty_arrived": "45904.2", "qty_sold": "45518.8",
            "maxprice": "3300.00", "avgprice": "2943.55", "minprice": "2659.00", **extra}


def page(records):
    return f"<html><script>function exportExcel() {{\n var auction_array1 = {json.dumps(records)};\n console.log(auction_array1); }}</script></html>"


RECORDS = [record(3, "2026-12-28"), record(2, "2026-12-26", minprice=None), record(1, "2026-10-01")]


class Response(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class CardamomConnectorTests(unittest.TestCase):
    def test_reads_the_pages_own_list_verbatim(self):
        found = extract_records(page(RECORDS), min_records=1)
        self.assertEqual([item["id"] for item in found], ["3", "2", "1"])
        self.assertEqual((found[0]["avgprice"], found[1]["minprice"]), ("2943.55", ""))

    def test_refuses_a_page_that_is_missing_changed_or_short(self):
        with self.assertRaisesRegex(SourceError, "no longer carries"):
            extract_records("<html>maintenance</html>", min_records=1)
        with self.assertRaisesRegex(SourceError, "fields"):
            extract_records(page([{**RECORDS[0], "grade": "AGEB"}]), min_records=1)
        with self.assertRaisesRegex(SourceError, "at least 5000"):
            extract_records(page(RECORDS))

    def test_tries_again_after_a_server_error_but_not_after_a_refusal(self):
        calls = []

        def flaky(request, timeout):
            calls.append(1)
            if len(calls) == 1:
                raise urllib.error.HTTPError(request.full_url, 503, "busy", {}, io.BytesIO(b""))
            return Response(page(RECORDS).encode())

        self.assertEqual(len(fetch(opener=flaky, sleep=lambda s: None, min_records=1).records), 3)
        calls.clear()

        def refused(request, timeout):
            calls.append(1)
            raise urllib.error.HTTPError(request.full_url, 403, "no", {}, io.BytesIO(b""))

        with self.assertRaisesRegex(SourceError, "HTTP 403"):
            fetch(opener=refused, sleep=lambda s: None, min_records=1)
        self.assertEqual(len(calls), 1)

    def test_sends_only_recent_auctions_and_never_prints_the_token(self):
        since, chosen = recent(RECORDS, 60, date(2026, 12, 28))
        self.assertEqual((since, [item["id"] for item in chosen]), ("2026-10-30", ["3", "2"]))
        listing = Listing(RECORDS, "a" * 64, "2026-12-28T09:00:00Z", "2026-12-28T09:00:05Z")

        def rejecting(request, timeout):
            self.assertEqual(json.loads(request.data)["complete_from"], since)
            raise urllib.error.HTTPError(request.full_url, 400, "bad", {}, io.BytesIO(b"token hush was refused"))

        with self.assertRaises(RuntimeError) as caught:
            send(listing, since, chosen, api_url="https://api.example/api/v1", token="hush", opener=rejecting, sleep=lambda s: None)
        self.assertNotIn("hush", str(caught.exception))

    def test_the_archive_is_oldest_first_and_the_same_every_time(self):
        listing = Listing(RECORDS, "a" * 64, "2026-12-28T09:00:00Z", "2026-12-28T09:00:05Z")
        with tempfile.TemporaryDirectory() as folder:
            manifest = write_archive(listing, Path(folder))
            first = (Path(folder) / "auctions.json.gz").read_bytes()
            write_archive(listing, Path(folder))
            self.assertEqual(first, (Path(folder) / "auctions.json.gz").read_bytes())
            self.assertEqual([item["id"] for item in json.loads(gzip.decompress(first))], ["1", "2", "3"])
        self.assertEqual((manifest["records"], manifest["first_date"], manifest["last_date"]), (3, "2026-10-01", "2026-12-28"))


if __name__ == "__main__":
    unittest.main()
