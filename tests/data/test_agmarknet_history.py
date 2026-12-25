import io
import json
import sys
import tempfile
import unittest
import urllib.parse
from datetime import date
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "data-platform"))
from connectors.agmarknet import history  # noqa: E402
from connectors.agmarknet.daily import PEPPER_COMMODITY, ConnectorConfig, SchemaMismatchError, SourceAccessError  # noqa: E402
from connectors.agmarknet.history import (  # noqa: E402
    HISTORY_RESOURCE_ID, MAX_BATCH_SIZE, backfill_history, fetch_history_all, fetch_history_day, prepare_history,
)

KEY = "test-key-should-never-appear"
FIELDS = [{"id": name} for name in history.HISTORY_FIELDS]
TODAY = date(2026, 11, 8)


def row(**overrides):
    value = {"Arrival_Date": "15/10/2026", "Commodity": "Arecanut(Betelnut/Supari)", "Commodity_Code": 140,
             "District": "Uttara Kannada", "Grade": "Local", "Market": "Sirsi APMC", "Max_Price": 47000,
             "Min_Price": 43000, "Modal_Price": 45000, "State": "Karnataka", "Variety": "Rashi"}
    value.update(overrides)
    return value


def page(records, total):
    return {"status": "ok", "total": total, "count": len(records), "field": FIELDS,
            "updated_date": "2026-11-07T23:36:20Z", "records": records}


class FakeResponse(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class Opener:
    """Answers each request from a function of its query parameters."""

    def __init__(self, answer):
        self.answer = answer
        self.urls = []

    def __call__(self, request, timeout):
        self.urls.append(request.full_url)
        query = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(request.full_url).query))
        return FakeResponse(json.dumps(self.answer(query)).encode())


def config(**overrides):
    values = dict(api_key=KEY, resource_id=HISTORY_RESOURCE_ID, price_unit="Rs./Quintal", page_size=2,
                  backoff_seconds=0, page_delay_seconds=0)
    values.update(overrides)
    return ConnectorConfig(**values)


class FetchTests(unittest.TestCase):
    def test_fetches_one_date_with_all_filters_and_pages(self):
        records = [row(Variety="Rashi"), row(Variety="Bette"), row(Variety="Chali")]
        opener = Opener(lambda q: page(records[int(q["offset"]):int(q["offset"]) + 2], 3))
        result = fetch_history_day(config(), date(2026, 10, 15), opener=opener, sleep=lambda _: None)
        self.assertEqual(len(result.records), 3)
        query = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(opener.urls[0]).query))
        self.assertEqual(query["filters[Arrival_Date]"], "15/10/2026")
        self.assertEqual(query["filters[State]"], "Karnataka")
        self.assertEqual(query["filters[Commodity]"], "Arecanut(Betelnut/Supari)")
        self.assertIn(HISTORY_RESOURCE_ID, opener.urls[0])

    def test_rejects_a_short_read(self):
        opener = Opener(lambda q: page([row()] if q["offset"] == "0" else [], 2))
        with self.assertRaises(SourceAccessError):
            fetch_history_day(config(), date(2026, 10, 15), opener=opener, sleep=lambda _: None)

    def test_stops_on_schema_drift(self):
        opener = Opener(lambda q: {**page([row()], 1), "field": [{"id": "State"}]})
        with self.assertRaises(SchemaMismatchError):
            fetch_history_day(config(), date(2026, 10, 15), opener=opener, sleep=lambda _: None)

    def test_error_messages_never_contain_the_key(self):
        def answer(q):
            return {"error": f"bad key {q['api-key']}"}
        with self.assertRaises(SourceAccessError) as caught:
            fetch_history_day(config(), date(2026, 10, 15), opener=Opener(answer), sleep=lambda _: None)
        self.assertNotIn(KEY, str(caught.exception))


class PrepareTests(unittest.TestCase):
    def test_normalizes_with_daily_rules_and_keeps_the_source_payload(self):
        prepared = prepare_history([row(Min_Price="43,000")], config(), "2026-11-08T05:00:00Z", today=TODAY)
        self.assertEqual(len(prepared.accepted), 1)
        record = prepared.accepted[0]
        self.assertEqual((record["reporting_date"], record["modal_price"], record["grade"]), ("2026-10-15", 45000.0, "Local"))
        self.assertEqual(record["price_unit"], "INR/quintal")
        self.assertEqual(json.loads(record["raw_payload"])["Market"], "Sirsi APMC")
        self.assertTrue(record["source_record_id"].startswith(f"datagovin:{HISTORY_RESOURCE_ID}:"))
        self.assertEqual(len(record["id"]), 64)

    def test_every_naming_generation_maps_to_the_current_market_and_payload_keeps_the_original(self):
        current = prepare_history([row()], config(), "t", today=TODAY).accepted[0]
        for district, market in (("Karwar(Uttar Kannad)", "Sirsi"), ("Karwar(Uttar Kannad)", "Sirsi APMC")):
            prepared = prepare_history([row(District=district, Market=market)], config(), "t", today=TODAY)
            legacy = prepared.accepted[0]
            self.assertEqual(legacy["market_id"], current["market_id"])
            self.assertEqual((legacy["market_name"], legacy["district"]), ("Sirsi APMC", "Uttara Kannada"))
            self.assertEqual(json.loads(legacy["raw_payload"])["Market"], market)
            self.assertEqual(dict(prepared.renamed), {f"{market} ({district}) -> Sirsi APMC (Uttara Kannada)": 1})

    def test_maps_renamed_markets_and_split_districts(self):
        cases = {("Shimoga", "Shimogga(Theertahalli)"): ("Shivamogga", "APMC THIRTHAHALLI"),
                 ("Mangalore(Dakshin Kannad)", "Mangalore"): ("Dakshina Kannada", "Mangaluru APMC"),
                 ("Bangalore", "Doddaballa Pur APMC"): ("Bengaluru Rural", "Doddaballapur APMC"),
                 ("Tumkur", "Tumkur APMC"): ("Tumakuru", "Tumakuru APMC"),
                 # No current counterpart: only the district label changes, the market keeps its name.
                 ("Chikmagalur", "Sringeri"): ("Chikkamagaluru", "Sringeri"),
                 ("Bangalore", "Bangalore"): ("Bangalore", "Bangalore")}
        for source, expected in cases.items():
            self.assertEqual(history.canonical_market(*source), expected)

    def test_every_mapped_target_is_a_current_name(self):
        current_districts = set(history.LEGACY_DISTRICTS.values()) | {"Hassan", "Davangere", "Chitradurga", "Udupi", "Mandya", "Haveri",
                                                                     "Bengaluru Rural", "Chikkaballapur"}
        for (district, _), (target_district, target_market) in history.LEGACY_MARKETS.items():
            self.assertIn(target_district, current_districts)
            self.assertTrue(target_market.endswith(" APMC") or target_market.startswith("APMC "), target_market)
            self.assertNotIn(district, history.LEGACY_DISTRICTS, "keys use the district after LEGACY_DISTRICTS")

    def test_rejects_conflicting_duplicates_and_counts_identical_ones(self):
        prepared = prepare_history([row(), row(), row(Variety="Bette"), row(Variety="Bette", Modal_Price=44000)],
                                   config(), "t", today=TODAY)
        self.assertEqual(len(prepared.accepted), 1)
        self.assertEqual(prepared.duplicates, 1)
        self.assertEqual([r["reasons"][0]["code"] for r in prepared.rejected], ["conflicting_duplicate"] * 2)

    def test_keeps_one_copy_of_a_price_published_under_old_and_new_names(self):
        # As on 2026-04-08: the same Sirsi price under both district labels.
        old = row(District="Karwar(Uttar Kannad)")
        prepared = prepare_history([old, row()], config(), "t", today=TODAY)
        self.assertEqual(len(prepared.accepted), 1)
        self.assertEqual(prepared.duplicates, 1)
        self.assertEqual(json.loads(prepared.accepted[0]["raw_payload"])["District"], "Uttara Kannada")
        # The choice does not depend on source order, so a re-run keeps the same record.
        again = prepare_history([row(), old], config(), "t", today=TODAY)
        self.assertEqual(again.accepted[0]["id"], prepared.accepted[0]["id"])

    def test_rejects_both_when_renamed_markets_disagree_on_price(self):
        prepared = prepare_history([row(), row(District="Karwar(Uttar Kannad)", Market="Sirsi", Modal_Price=44000)],
                                   config(), "t", today=TODAY)
        self.assertEqual(prepared.accepted, [])
        self.assertEqual({r["reasons"][0]["code"] for r in prepared.rejected}, {"canonical_market_collision"})

    def test_flags_and_rejects_like_the_daily_connector(self):
        prepared = prepare_history([row(Variety="A", Min_Price=46000), row(Variety="B", Modal_Price=0),
                                    row(Variety="C", Arrival_Date="31/12/2026"), row(State="Kerala")],
                                   config(), "t", today=TODAY)
        self.assertEqual([r["validation_status"] for r in prepared.accepted], ["review_required"])
        self.assertEqual(sorted(r["reasons"][0]["code"] for r in prepared.rejected), ["future_date", "non_positive_price"])
        self.assertEqual(prepared.excluded, 1)


class BackfillTests(unittest.TestCase):
    def setUp(self):
        self.answers = {"15/10/2026": [row()], "16/10/2026": [row(Arrival_Date="16/10/2026")]}
        self.opener = Opener(lambda q: page(self.answers.get(q["filters[Arrival_Date]"], []),
                                            len(self.answers.get(q["filters[Arrival_Date]"], []))))

    def test_dry_run_persists_nothing_and_reports_empty_dates(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(history, "_post_json") as post:
            result = backfill_history(config(), date(2026, 10, 14), date(2026, 10, 16), dry_run=True,
                                      report_dir=Path(folder), opener=self.opener, sleep=lambda _: None, today=TODAY)
            self.assertTrue((Path(folder) / "2026-10" / "raw_source_pages.jsonl").is_file())
        post.assert_not_called()
        self.assertEqual(result["accepted_count"], 2)
        self.assertEqual(result["dates_with_no_records"], ["2026-10-14"])

    def test_leaves_recent_dates_to_the_daily_connector(self):
        with self.assertRaises(ValueError):
            backfill_history(config(), date(2026, 11, 7), date(2026, 11, 8), opener=self.opener, sleep=lambda _: None, today=TODAY)
        result = backfill_history(config(), date(2026, 11, 5), date(2026, 11, 8), opener=self.opener, sleep=lambda _: None, today=TODAY)
        self.assertEqual(result["end"], "2026-11-06")

    def test_imports_through_the_history_endpoint_in_small_batches(self):
        calls = []

        def fake_post(url, token, body, timeout):
            calls.append((url, body))
            if url.endswith("/admin/source-runs"):
                return {"id": "run-1"}
            return {"job_id": f"job-{len(calls)}", "inserted_count": len(body["records"]), "auto_verified_count": len(body["records"]),
                    "duplicate_count": 0, "held_by_other_source_count": 0, "corrected_count": 0}

        with patch.object(history, "_post_json", side_effect=fake_post):
            result = backfill_history(config(), date(2026, 10, 15), date(2026, 10, 16), dry_run=False, api_url="https://api.test/api/v1",
                                      token="t", batch_size=1, opener=self.opener, sleep=lambda _: None, today=TODAY)
        imports = [body for url, body in calls if url.endswith("/admin/agmarknet-history/import")]
        self.assertEqual([len(body["records"]) for body in imports], [1, 1])
        self.assertTrue(all(body["idempotency_key"].startswith("history-2026-10:") for body in imports))
        run = next(body for url, body in calls if url.endswith("/admin/source-runs"))
        self.assertEqual((run["source_key"], run["mode"], run["source_total"]), ("agmarknet_history", "backfill", 2))
        self.assertEqual(result["auto_verified_count"], 2)

    def test_refuses_batches_above_the_d1_safe_size(self):
        with self.assertRaises(ValueError):
            backfill_history(config(), date(2026, 10, 15), date(2026, 10, 16), batch_size=MAX_BATCH_SIZE + 1, opener=self.opener,
                             sleep=lambda _: None, today=TODAY)



class AutomaticBackfillTests(unittest.TestCase):
    def test_windows_end_at_the_oldest_stored_date_and_stop_near_the_start_date(self):
        start, latest = date(2021, 1, 1), date(2026, 11, 6)
        self.assertEqual(history.next_backfill_window(None, start, latest, 12), (date(2025, 12, 1), date(2026, 11, 6)))
        # The oldest stored date is included, so a date an interrupted run stored in part is completed.
        self.assertEqual(history.next_backfill_window(date(2026, 10, 24), start, latest, 12), (date(2025, 11, 1), date(2026, 10, 24)))
        self.assertEqual(history.next_backfill_window(date(2025, 11, 1), start, latest, 12), (date(2024, 12, 1), date(2025, 11, 1)))
        self.assertEqual(history.next_backfill_window(date(2021, 6, 1), start, latest, 12), (date(2021, 1, 1), date(2021, 6, 1)))
        self.assertEqual(history.next_backfill_window(date(2021, 2, 1), start, latest, 1), (date(2021, 2, 1), date(2021, 2, 1)))
        # Within a week of the start (New Year holidays may have no data) the backfill is complete.
        self.assertIsNone(history.next_backfill_window(date(2021, 1, 4), start, latest, 12))
        self.assertIsNone(history.next_backfill_window(date(2021, 1, 1), start, latest, 12))

    def test_cli_fills_recent_days_then_the_next_older_window(self):
        from connectors.agmarknet import run_history
        calls = []

        def fake_backfill(config, start, end, **kwargs):
            calls.append((start, end))
            return {"status": "completed", "failed_dates": {}}

        env = {"DATA_GOV_IN_API_KEY": "k", "AGMARKNET_PRICE_UNIT": "Rs./Quintal", "ANI_API_URL": "https://api.test/api/v1",
               "INGESTION_TOKEN": "t"}
        with tempfile.TemporaryDirectory() as folder, patch.dict("os.environ", env, clear=False), \
                patch.object(run_history, "today_ist", return_value=TODAY), \
                patch.object(run_history, "backfill_history", side_effect=fake_backfill), \
                patch.object(run_history, "fetch_history_coverage", return_value={"earliest_reporting_date": "2026-10-24"}), \
                patch("sys.stdout", new_callable=io.StringIO):
            code = run_history.main(["--recent-days", "14", "--backfill-from", "2021-01-01", "--env-file", "/dev/null",
                                     "--report-dir", folder])
        self.assertEqual(code, 0)
        self.assertEqual(calls, [(date(2026, 10, 24), date(2026, 11, 6)), (date(2025, 11, 1), date(2026, 10, 24))])

    def test_cli_reports_a_finished_backfill_and_a_coverage_failure(self):
        from connectors.agmarknet import run_history
        env = {"DATA_GOV_IN_API_KEY": "k", "AGMARKNET_PRICE_UNIT": "Rs./Quintal", "ANI_API_URL": "https://api.test/api/v1",
               "INGESTION_TOKEN": "t"}
        for coverage, expected in (({"earliest_reporting_date": "2021-01-01"}, 0), (RuntimeError("HTTP 503"), 2)):
            stdout = io.StringIO()
            with tempfile.TemporaryDirectory() as folder, patch.dict("os.environ", env, clear=False), \
                    patch.object(run_history, "today_ist", return_value=TODAY), \
                    patch.object(run_history, "backfill_history", return_value={"status": "completed", "failed_dates": {}}) as backfill, \
                    patch.object(run_history, "fetch_history_coverage", side_effect=[coverage]), patch("sys.stdout", stdout):
                code = run_history.main(["--backfill-from", "2021-01-01", "--env-file", "/dev/null", "--report-dir", folder])
            self.assertEqual(code, expected)
            backfill.assert_not_called()
            self.assertIn('"part": "backfill"', stdout.getvalue())


class GapFreeBackfillTests(unittest.TestCase):
    """The backfill stores whole months, newest first, so the history it leaves never has holes."""

    def setUp(self):
        # Three months with 2, 3 and 1 records: 15 Aug, 10 and 20 Sep (+ a third), 5 Oct.
        self.rows = {"15/08/2026": [row(Arrival_Date="15/08/2026")],
                     "10/09/2026": [row(Arrival_Date="10/09/2026"), row(Arrival_Date="10/09/2026", Variety="Bette")],
                     "20/09/2026": [row(Arrival_Date="20/09/2026")], "05/10/2026": [row(Arrival_Date="05/10/2026")]}
        self.fail_dates: set[str] = set()

        def answer(q):
            if q["filters[Arrival_Date]"] in self.fail_dates:
                return {"error": "temporarily unavailable"}
            records = self.rows.get(q["filters[Arrival_Date]"], [])
            return page(records, len(records))
        self.opener = Opener(answer)
        self.posted: list[list[str]] = []

    def run_backfill(self, **kwargs):
        def fake_post(url, token, body, timeout):
            if url.endswith("/admin/source-runs"):
                return {"id": "run"}
            self.posted.append([record["reporting_date"] for record in body["records"]])
            return {"job_id": "job", "inserted_count": len(body["records"])}
        with patch.object(history, "_post_json", side_effect=fake_post):
            return backfill_history(config(max_retries=0), date(2026, 8, 1), date(2026, 10, 31), dry_run=False,
                                    api_url="https://api.test/api/v1", token="t", batch_size=1, opener=self.opener,
                                    sleep=lambda _: None, today=TODAY, backfill=True, **kwargs)

    def test_months_go_newest_first_and_records_newest_date_first(self):
        result = self.run_backfill()
        self.assertEqual([dates[0] for dates in self.posted],
                         ["2026-10-05", "2026-09-20", "2026-09-10", "2026-09-10", "2026-08-15"])
        self.assertEqual(result["inserted_count"], 5)

    def test_a_month_over_the_daily_budget_waits_whole_for_the_next_run(self):
        result = self.run_backfill(max_records=3)
        # October (1) runs; September (3) would exceed the remaining budget of 2, so it and everything older waits.
        self.assertEqual([dates[0] for dates in self.posted], ["2026-10-05"])
        self.assertEqual(result["deferred"], [{"month": "2026-09", "reason": "daily_record_budget", "records": 3}])

    def test_the_first_month_always_runs_so_a_large_month_cannot_stall(self):
        self.run_backfill(max_records=0)
        self.assertEqual(self.posted, [["2026-10-05"]])

    def test_a_month_with_a_failed_date_stores_nothing_and_stops_the_run(self):
        self.fail_dates = {"20/09/2026"}
        result = self.run_backfill()
        # September is not stored at all (not even 10 Sep), and August is not reached, so no gap can form.
        self.assertEqual([dates[0] for dates in self.posted], ["2026-10-05"])
        self.assertEqual(result["deferred"], [{"month": "2026-09", "reason": "fetch_failed", "records": 0}])
        self.assertIn("2026-09-20", result["failed_dates"])


def pepper(day="15/10/2026", **overrides):
    return row(Arrival_Date=day, Commodity=PEPPER_COMMODITY, Commodity_Code=38, Variety="Other", Min_Price=65000,
               Modal_Price=70000, Max_Price=72000, **overrides)


class PepperTests(unittest.TestCase):
    """Black pepper through the same connector, and the whole-history read that starts its archive."""

    def test_pepper_is_named_as_in_the_commodity_master_and_keeps_its_own_market_names(self):
        rows = [pepper(), pepper(Market="Sakaleshpura", District="Hassan"), row()]
        prepared = prepare_history(rows, config(commodity=PEPPER_COMMODITY), "2026-11-08T00:00:00Z", today=TODAY)
        self.assertEqual([(r["commodity_name"], r["market_name"]) for r in prepared.accepted],
                         [("Black Pepper", "Sirsi APMC"), ("Black Pepper", "Sakaleshpura APMC")])
        self.assertEqual(prepared.excluded, 1)
        self.assertEqual(history.canonical_market("Hassan", "Sakaleshpura"), ("Hassan", "Sakaleshpura"))

    def serve(self, rows, *, lose=False):
        """Pages of two; with ``lose``, any multi-page read repeats its first page, as the live source can."""
        def answer(query):
            keep = [r for r in rows if all(str(r[key[8:-1]]) == value for key, value in query.items() if key.startswith("filters["))]
            offset = 0 if lose and len(keep) > 2 else int(query["offset"])
            return page(keep[offset:offset + 2], len(keep))
        return Opener(answer)

    def test_reads_everything_by_splitting_when_paging_repeats_and_loses_rows(self):
        rows = [pepper(day, Market=market) for market in ("Sirsi APMC", "Sagar APMC") for day in ("01/10/2026", "02/10/2026")]
        rows = [rows[0], rows[2], rows[1], rows[3]]  # the repeated first page still names both markets
        read = fetch_history_all(config(commodity=PEPPER_COMMODITY), opener=self.serve(rows, lose=True), sleep=lambda _: None)
        self.assertEqual(sorted(map(str, read)), sorted(map(str, rows)))

    def test_refuses_a_history_it_cannot_prove_complete(self):
        rows = [pepper(f"0{day}/10/2026") for day in range(1, 6)]
        with self.assertRaisesRegex(SourceAccessError, "no complete read"):
            fetch_history_all(config(commodity=PEPPER_COMMODITY), opener=self.serve(rows, lose=True), sleep=lambda _: None)


if __name__ == "__main__":
    unittest.main()
