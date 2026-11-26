"""Daily live comparison: V3 and Elpriser.dk against the actual spot price.

Each morning, before the 11:00 cutoff, the job saves V3's next-day forecast and the Elpriser.dk next-day forecast
from the same moment (Elpriser.dk feed used under a written agreement, 26 November 2026) in live-log.jsonl.
When the actual prices for a target day are published, the report scores both on the same hours.

All prices are wholesale spot without VAT, tariffs or taxes. The report shows øre/kWh (1 øre/kWh = 10 DKK/MWh).
"""
import json, os, urllib.request
from collections import defaultdict

import pandas as pd

import data

LIVE_LOG = os.path.join(data.ROOT, "live-log.jsonl")
ELPRISER_URL = "https://elpriser.dk/data/prognose.json"


def fetch_elpriser(target_day, fetch=None):
    """Elpriser.dk next-day spot forecast in DKK/MWh, keyed by (area, start in epoch ms). Empty when unavailable."""
    try:
        if fetch is None:
            request = urllib.request.Request(ELPRISER_URL, headers={"User-Agent": "huslyg-forecast-job"})
            with urllib.request.urlopen(request, timeout=30) as response:
                body = json.loads(response.read(2_000_000))
        else:
            body = fetch()
    except Exception as error:  # The comparison must never stop the forecast itself.
        print(f"Elpriser.dk feed unavailable: {type(error).__name__}", flush=True)
        return {}
    out = {}
    for region in body.get("regions", []):
        area = region.get("region")
        if area not in data.AREAS or region.get("stale") is not False:
            continue
        for day in region.get("days", []):
            if day.get("kind") != "forecast" or day.get("day") != target_day.isoformat():
                continue
            for hour in day.get("hours", []):
                spot = hour.get("spotOreExVat")
                at = pd.Timestamp(hour.get("start"))
                if isinstance(spot, (int, float)) and at.tzinfo is not None:
                    out[(area, int(at.tz_convert("UTC").timestamp() * 1000))] = float(spot) * 10
    return out


def read_live_log():
    if not os.path.exists(LIVE_LOG):
        return []
    with open(LIVE_LOG, encoding="utf8") as f:
        return [json.loads(line) for line in f if line.strip()]


def append_live_log(issue, target_day, v3_points, elpriser):
    """Save both forecasts once per issue day. v3_points: iterable of (area, at_ms, DKK/MWh)."""
    if any(e["issue"] == issue.isoformat() for e in read_live_log()):
        return 0
    rows = [{"issue": issue.isoformat(), "day": target_day.isoformat(), "area": area, "at": at,
             "v3": round(value, 3), "elpriser": None if (area, at) not in elpriser else round(elpriser[(area, at)], 3)}
            for area, at, value in v3_points]
    with open(LIVE_LOG, "a", encoding="utf8") as f:
        for row in rows:
            f.write(json.dumps(row) + "\n")
    return len(rows)


def summary(actual, entries=None, last_days=7):
    """Markdown table. actual: {(area, at_ms): DKK/MWh}. Scores only hours with an actual price; Elpriser.dk and
    V3 are compared on the hours where both exist."""
    entries = read_live_log() if entries is None else entries
    days = defaultdict(lambda: {"n": 0, "actual": 0.0, "v3": 0.0, "both": 0, "v3_both": 0.0, "elpriser": 0.0})
    for e in entries:
        a = actual.get((e["area"], e["at"]))
        if a is None:
            continue
        d = days[(e["day"], e["area"])]
        d["n"] += 1
        d["actual"] += a
        d["v3"] += abs(e["v3"] - a)
        if e.get("elpriser") is not None:
            d["both"] += 1
            d["v3_both"] += abs(e["v3"] - a)
            d["elpriser"] += abs(e["elpriser"] - a)
    if not days:
        return "No settled live days yet. The first comparison appears the morning after the first forecast day.\n"

    ore = lambda dkk: f"{dkk / 10:.1f}"
    lines = ["| Day | Area | Actual mean | V3 error | Elpriser.dk error | Closer |", "| --- | --- | --- | --- | --- | --- |"]
    for (day, area) in sorted(days)[-last_days * len(data.AREAS):]:
        d = days[(day, area)]
        v3, el = d["v3"] / d["n"], (d["elpriser"] / d["both"] if d["both"] else None)
        closer = "-" if el is None else ("V3" if d["v3_both"] / d["both"] < el else "Elpriser.dk")
        lines.append(f"| {day} | {area} | {ore(d['actual'] / d['n'])} | {ore(v3)} | {'-' if el is None else ore(el)} | {closer} |")

    lines += ["", "Since the start (mean absolute error per hour, øre/kWh, same hours for both):", "",
              "| Area | Days | V3 | Elpriser.dk | V3 closer on |", "| --- | --- | --- | --- | --- |"]
    for area in data.AREAS:
        mine = [d for (day, a), d in days.items() if a == area and d["both"]]
        if not mine:
            continue
        hours = sum(d["both"] for d in mine)
        wins = sum(d["v3_both"] / d["both"] < d["elpriser"] / d["both"] for d in mine)
        lines.append(f"| {area} | {len(mine)} | {ore(sum(d['v3_both'] for d in mine) / hours)} | "
                     f"{ore(sum(d['elpriser'] for d in mine) / hours)} | {wins} of {len(mine)} days |")
    return "\n".join(lines) + "\n"


def write_summary(text):
    print(text, flush=True)
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf8") as f:
            f.write("## Huslyg V3 against Elpriser.dk and the actual price\n\n" + text)
