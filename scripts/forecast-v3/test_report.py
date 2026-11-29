"""Tests for report.py with synthetic numbers. Run: python -I scripts/forecast-v3/test_report.py [--live]"""
import os, sys, tempfile
from datetime import date
sys.path.insert(0, os.path.dirname(__file__))
import report

feed = {"regions": [
    {"region": "DK1", "stale": False, "days": [
        {"day": "2026-11-27", "kind": "forecast", "hours": [{"start": "2026-11-27T00:00:00+01:00", "spotOreExVat": 50.0},
                                                             {"start": "2026-11-27T01:00:00+01:00", "spotOreExVat": 40.0}]},
        {"day": "2026-11-28", "kind": "forecast", "hours": [{"start": "2026-11-28T00:00:00+01:00", "spotOreExVat": 99.0}]},
        {"day": "2026-11-27", "kind": "typical", "hours": [{"start": "2026-11-27T02:00:00+01:00", "spotOreExVat": 1.0}]}]},
    {"region": "DK2", "stale": True, "days": [
        {"day": "2026-11-27", "kind": "forecast", "hours": [{"start": "2026-11-27T00:00:00+01:00", "spotOreExVat": 60.0}]}]}]}
h0, h1 = 1795734000000, 1795737600000  # 2026-11-26T23:00Z and 2026-11-27T00:00Z
got = report.fetch_elpriser(date(2026, 11, 27), fetch=lambda: feed)
assert got == {("DK1", h0): 500.0, ("DK1", h1): 400.0}, got  # other day, typical and stale region left out
assert report.fetch_elpriser(date(2026, 11, 27), fetch=lambda: (_ for _ in ()).throw(OSError())) == {}

with tempfile.TemporaryDirectory() as tmp:
    report.LIVE_LOG = os.path.join(tmp, "live-log.jsonl")
    assert "No settled live days" in report.summary({})
    assert report.append_live_log(date(2026, 11, 26), date(2026, 11, 27), [("DK1", h0, 450.0), ("DK1", h1, 300.0), ("DK2", h0, 700.0)], got) == 3
    assert report.append_live_log(date(2026, 11, 26), date(2026, 11, 27), [("DK1", h0, 1.0)], got) == 0  # once per issue
    assert "No settled live days" in report.summary({})  # actual prices not yet published
    text = report.summary({("DK1", h0): 480.0, ("DK1", h1): 420.0, ("DK2", h0): 650.0})
    # DK1: V3 errors 3.0 and 12.0 øre -> 7.5; Elpriser.dk 2.0 and 2.0 -> 2.0. DK2 has no Elpriser.dk hour.
    assert "| 2026-11-27 | DK1 | 45.0 | 7.5 | 2.0 | Elpriser.dk |" in text, text
    assert "| 2026-11-27 | DK2 | 65.0 | 5.0 | - | - |" in text, text
    assert "| DK1 | 1 | 7.5 | 2.0 | 0 of 1 days |" in text, text
    assert "| DK2 |" not in text.split("Since the start")[1], text
    assert "Per lead" not in text  # only tomorrow logged so far
    # Lead 2 for the same issue: logged separately, kept out of the day table, shown per lead.
    two = report.fetch_elpriser([date(2026, 11, 27), date(2026, 11, 28)], fetch=lambda: feed)
    assert len(two) == 3, two
    h2 = 1795820400000  # 2026-11-27T23:00Z = 28 November 00:00 Danish time
    assert report.append_live_log(date(2026, 11, 26), date(2026, 11, 28), [("DK1", h2, 900.0)], two, lead=2) == 1
    assert report.append_live_log(date(2026, 11, 26), date(2026, 11, 28), [("DK1", h2, 1.0)], two, lead=2) == 0
    text = report.summary({("DK1", h0): 480.0, ("DK1", h1): 420.0, ("DK2", h0): 650.0, ("DK1", h2): 1000.0})
    assert "| 2026-11-28 |" not in text.split("Since the start")[0], text
    assert "| 1 | DK1 | 1 | 7.5 | 2.0 |" in text, text
    assert "| 2 | DK1 | 1 | 10.0 | 1.0 |" in text, text  # V3 900 vs 1000; Elpriser.dk 990 vs 1000

if "--live" in sys.argv:
    from datetime import datetime, timedelta
    from zoneinfo import ZoneInfo
    tomorrow = datetime.now(ZoneInfo("Europe/Copenhagen")).date() + timedelta(1)
    live = report.fetch_elpriser(tomorrow)
    print("live Elpriser.dk hours for", tomorrow, {a: sum(k[0] == a for k in live) for a in ("DK1", "DK2")})
print("report tests passed")
