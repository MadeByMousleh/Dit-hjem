"""Daily Huslyg V3 forecast for the next 7 days: retrain on everything known now, predict, log it.

Run each morning after ECMWF publishes the 00 UTC ENS run (about 07:40 UTC) and before the cutoff at
10:00 UTC (11:00 Danish winter time, 12:00 summer time, when the day-ahead auction closes). Each lead (1 = tomorrow ... 7) has its own model, trained on rows built with that lead. Steps:
  1. Extend the cached training rows per lead with new archived weather runs (download_ecmwf.py).
  2. Build today's rows from the live ECMWF open-data run (live_ecmwf.py, up to 192 h).
  3. Retrain stage 1, LightGBM and LEAR per lead on what is known at the cutoff and predict.
  4. Level correction and P10/P90 per lead from this job's own earlier forecasts (forecast-log.jsonl).
  5. Write a snapshot in the cloud audit format, and upload it only with --upload.

Prices are wholesale spot in DKK/MWh without VAT, tariffs or taxes. No household data is used.
Usage: python -I scripts/forecast-v3/daily.py [--issue YYYY-MM-DD] [--replay] [--upload]
"""
import argparse, json, os, sys, time, urllib.request
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
import numpy as np, pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
import backtest, data, features, report
from backtest import (PRICE_CAP_DKK_MWH, PRICE_FLOOR_DKK_MWH, STAGE1, attach_targets, fit_predict, postprocess,
                      rows_cache, stage1_columns)

MODEL_ID = "huslyg-spot-v3"
SOURCE = "huslyg-v3"
LOG = os.path.join(data.ROOT, "forecast-log.jsonl")
OUT_DIR = os.path.join(data.ROOT, "out")
# The cutoff follows ECMWF's fixed UTC schedule, so the job keeps the same margin all year. In winter this is the
# original 11:00 Danish time; in summer it is 12:00, the day-ahead gate closure, still before prices are published.
CUTOFF_UTC_HOUR = 10


def is_late(now_utc, issue):
    """True when a forecast for the issue day can no longer count as made before the auction."""
    return now_utc.date() > issue or (now_utc.date() == issue and now_utc.hour >= CUTOFF_UTC_HOUR)
LEADS = range(1, 8)  # 1 = tomorrow ... 7 = a week ahead; the live weather run must reach 192 h


def cached_rows(prices, tables, co2, holidays, through, lead=1):
    """Training rows for one lead from archived weather runs, extended with any new issues up to `through`."""
    path = rows_cache(lead)
    rows = None
    if os.path.exists(path):
        rows = pd.read_parquet(path)
        rows["issue"] = pd.to_datetime(rows.issue).dt.date
        rows["day"] = pd.to_datetime(rows.day).dt.date
    first = (max(rows.issue) + timedelta(1)) if rows is not None else date(2020, 10, 15)
    new_issues = [first + timedelta(k) for k in range((through - first).days + 1)]
    if new_issues:
        built = features.build_rows(new_issues, prices, tables, co2, holidays, lead=lead)
        if len(built):
            built = features.add_weather_aggregates(built)
            rows = built if rows is None else pd.concat([rows, built])
            rows.to_parquet(path)
            print(f"lead {lead}: added {built.issue.nunique()} archived issues to the training rows", flush=True)
    return rows


def input_problems(rows, test, preds, issue):
    """Reasons the forecast would be weaker than the backtest model. Empty list when everything is there.

    The model degrades quietly when an input is missing: without German production history stage 1 has no German
    targets, the residual-load features are empty and LEAR can not run, so the ensemble becomes LightGBM alone
    (this happened on 27-28 November 2026). Checked: production actuals in the last two years of training rows,
    capacity proxies for the target day, and both model families for every target hour."""
    problems = []
    recent = rows[(rows.issue > issue - timedelta(730)) & (rows.issue <= issue - timedelta(30))]
    for target in STAGE1:
        share = float(recent[target].notna().mean()) if len(recent) else 0.0
        if share < 0.9:
            problems.append(f"{target} actuals cover {share:.0%} of the last two years of training rows")
    for c in [c for c in test.columns if c.startswith("cap_")]:
        if not np.isfinite(test[c]).all():
            problems.append(f"{c} missing for the target day")
    for area, g in preds.groupby("area"):
        if g.lear.isna().any():
            problems.append(f"LEAR missing for {int(g.lear.isna().sum())} of {len(g)} hours in {area}")
        if g.lgbm.isna().any():
            problems.append(f"LightGBM missing for {int(g.lgbm.isna().sum())} hours in {area}")
    return problems


def output_problems(today):
    """Reasons the finished forecast must not be published: missing hours or values no market could clear.
    The last line of defence after the LEAR guards; on 8 December 2026 DK1 values down to -35 kr/kWh were uploaded."""
    problems = []
    for (lead, area), g in today.groupby(["lead", "area"]):
        if len(g) < 23:
            problems.append(f"lead {lead} {area}: only {len(g)} hours")
        for col in ("ensemble_level", "p10_level", "p90_level"):
            v = g[col].astype(float)
            bad = ~np.isfinite(v) | (v < PRICE_FLOOR_DKK_MWH) | (v > PRICE_CAP_DKK_MWH)
            if bad.any():
                problems.append(f"lead {lead} {area}: {int(bad.sum())} hours of {col} outside "
                                f"{PRICE_FLOOR_DKK_MWH:.0f}..{PRICE_CAP_DKK_MWH:.0f} DKK/MWh (min {v.min():.0f}, max {v.max():.0f})")
    return problems


def read_log():
    if not os.path.exists(LOG):
        return []
    with open(LOG, encoding="utf8") as f:
        return [json.loads(line) for line in f if line.strip()]


def upload(snapshot):
    """Send the snapshot to the cloud forecast audit with this job's own upload token.

    Uses the public anon key and a token that only allows saving the huslyg-v3 capture (the database
    keeps only its SHA-256 hash). The service role key is never needed here.
    """
    url, anon, token = (os.environ.get(k) for k in ("SUPABASE_URL", "SUPABASE_ANON_KEY", "HUSLYG_V3_UPLOAD_TOKEN"))
    if not url or not anon or not token:
        raise SystemExit("Upload needs SUPABASE_URL, SUPABASE_ANON_KEY and HUSLYG_V3_UPLOAD_TOKEN")
    body = json.dumps({"p_source": SOURCE, "p_token": token, "p_generated_at": snapshot["generatedAt"],
                       "p_points": snapshot["points"], "p_metadata": snapshot["metadata"]}).encode()
    request = urllib.request.Request(url.rstrip("/") + "/rest/v1/rpc/submit_energy_forecast_capture", data=body,
                                     method="POST", headers={"apikey": anon, "Authorization": "Bearer " + anon,
                                                             "Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=60) as response:
        reply = response.read()[:300].decode(errors="replace")
        print("uploaded", response.status, reply, flush=True)
    # Marker for the workflow: a later start the same day (backup schedule) sees it in the cache and stops early.
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(uploaded_marker(snapshot["metadata"]["issue_day"]), "w", encoding="utf8") as f:
        json.dump({"uploadedAt": datetime.now(ZoneInfo("UTC")).isoformat(), "status": response.status, "reply": reply}, f)


def uploaded_marker(issue_day):
    return os.path.join(OUT_DIR, f"uploaded-{issue_day}.json")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--issue", default=None)
    parser.add_argument("--replay", action="store_true", help="allow a run after the cutoff; never uploaded or logged")
    parser.add_argument("--upload", action="store_true")
    args = parser.parse_args()
    now_local = datetime.now(ZoneInfo(data.TZ))
    issue = date.fromisoformat(args.issue) if args.issue else now_local.date()
    late = is_late(datetime.now(ZoneInfo("UTC")), issue)
    if late and not args.replay:
        raise SystemExit(f"Too late for a pre-auction forecast for {issue} (Danish time {now_local:%Y-%m-%d %H:%M}, "
                         f"cutoff {CUTOFF_UTC_HOUR:02d}:00 UTC). Use --replay.")
    started = time.time()

    prices = data.load_prices()
    tables = features.local_day_hour_table(prices)
    co2 = data.load_co2()
    holidays = data.danish_holidays(range(2019, issue.year + 2))
    # Never use prices for the target day, even if a replay runs after they are published.
    tomorrow = issue + timedelta(1)
    prices = prices[prices.index < pd.Timestamp(tomorrow, tz=data.TZ).tz_convert("UTC")]
    tables = {a: t[t.index <= issue] for a, t in tables.items()}

    all_preds, problems = [], []
    for lead in LEADS:
        lead_started = time.time()
        train = cached_rows(prices, tables, co2, holidays, issue - timedelta(1), lead)
        live = features.build_rows([issue], prices, tables, co2, holidays, lead=lead, live=True)
        if live.empty:
            raise SystemExit(f"No live ECMWF run reaching lead {lead}, or incomplete prices for {issue}. "
                             f"Run live_ecmwf.py {issue} --max-lead 192 first.")
        live = features.add_weather_aggregates(live)
        rows = attach_targets(pd.concat([train[train.issue < issue], live]), prices)
        test = rows[rows.issue == issue]
        backtest.LEAR_EVENTS.clear()
        preds = pd.DataFrame(fit_predict(rows, test, tables, issue, stage1_columns(rows), lear_anchor=lambda d: d))
        events = [e for e in backtest.LEAR_EVENTS if e[1] == issue]
        for area, _, window, text in events[:12]:
            print(f"::warning::Huslyg V3 lead {lead} {area} LEAR ({window}-day window): {text}", flush=True)
        if len(events) > 12:
            print(f"::warning::Huslyg V3 lead {lead}: {len(events) - 12} more LEAR guard events", flush=True)
        preds["lead"] = lead
        problems += [f"lead {lead}: {p}" for p in input_problems(rows, test, preds, issue)]
        all_preds.append(preds)
        print(f"lead {lead} trained in {time.time() - lead_started:.0f} s", flush=True)
    for p in problems:
        print(f"::error::Huslyg V3 input problem: {p}", flush=True)
    if problems and not late:
        # A weaker model must not reach the audit or the level-correction log as if it were V3.
        raise SystemExit(f"Stopped: {len(problems)} input problem(s); nothing logged or uploaded. Fix the data and rerun.")
    preds = pd.concat(all_preds)

    # Earlier forecasts from this job give the level correction and the band, per lead. Attach actuals known now.
    history = pd.DataFrame(read_log())
    if len(history):
        # Entries without LEAR come from the faulty LightGBM-only runs of 27-29 November 2026 (missing German data);
        # they would skew the level correction and the band, so they are left out. Entries from before the 7-day
        # job have no lead: they were all tomorrow's forecast.
        history["lead"] = history["lead"].fillna(1).astype(int) if "lead" in history else 1
        history = history[(history.issue < issue.isoformat()) & history.lear.notna()]
        actual = {(a, int(t.timestamp() * 1000)): v for a in data.AREAS for t, v in prices[a].dropna().items()}
        history["actual"] = [actual.get((r.area, r.at)) for r in history.itertuples()]
    finished = []
    for lead in LEADS:
        mine = preds[preds.lead == lead]
        past = history[history.lead == lead] if len(history) else history
        finished.append(postprocess(pd.concat([past, mine]) if len(past) else mine))
    done = pd.concat(finished)
    today = done[done.issue == issue.isoformat()].sort_values(["lead", "area", "at"])
    for (lead, area), g in today[~today.lear_used.astype(bool)].groupby(["lead", "area"]):
        print(f"::warning::Huslyg V3 lead {lead} {area}: LEAR left out for {len(g)} hours (impossible or more than "
              f"3,000 DKK/MWh from LightGBM, LEAR min {g.lear.min():.0f}); LightGBM alone is used there.", flush=True)
    problems = output_problems(today)
    for p in problems:
        print(f"::error::Huslyg V3 output problem: {p}", flush=True)
    if problems and not late:
        raise SystemExit(f"Stopped: {len(problems)} output problem(s); nothing logged or uploaded. The app keeps the "
                         "previous V3 forecast (at most 36 h old), then falls back to Elpriser.dk.")

    generated = datetime.now(ZoneInfo("UTC")).isoformat()
    run_id = f"{MODEL_ID}:{issue.isoformat()}"
    points = [{"price_area": r.area, "starts_at": pd.Timestamp(r.at, unit="ms", tz="UTC").isoformat(), "issued_at": generated,
               "model_id": MODEL_ID, "source_run_id": run_id, "predicted_dkk_mwh": round(r.ensemble_level, 3),
               "p10_dkk_mwh": round(min(r.p10_level, r.ensemble_level), 3), "p90_dkk_mwh": round(max(r.p90_level, r.ensemble_level), 3),
               "provisional": True} for r in today.itertuples()]
    snapshot = {"generatedAt": generated, "points": points, "metadata": {
        "units": "DKK/MWh, spot excluding VAT, grid tariffs, taxes and supplier markup",
        "model_id": MODEL_ID, "issue_day": issue.isoformat(), "target_day": tomorrow.isoformat(),
        "target_days": [(issue + timedelta(lead)).isoformat() for lead in LEADS], "replay": bool(late),
        "weather": "ECMWF IFS ENS 00 UTC run of the issue day, 50-member mean from ECMWF open data (CC BY 4.0)",
        "sources": ["Energinet Energi Data Service (CC BY 4.0)", "Energy-Charts / Fraunhofer ISE (CC BY 4.0)",
                    "EEX EUA primary auction results", "ECMWF open data and dynamical.org archive (CC BY 4.0)"],
        "level_correction_dkk_mwh": {f"{a} lead {lead}": round(float(g.level.iloc[0]), 2) for (lead, a), g in today.groupby(["lead", "area"])},
        "members": {"lightgbm": "3 recency half-lives (1, 2, 4 years)", "lear": "calibration windows 56, 84, 364, 728 days",
                    "leads": "one model per lead, 1 to 7 days ahead"},
    }}
    os.makedirs(OUT_DIR, exist_ok=True)
    path = os.path.join(OUT_DIR, f"forecast-{issue.isoformat()}{'-replay' if late else ''}.json")
    with open(path, "w", encoding="utf8") as f:
        json.dump(snapshot, f, indent=1)
    if not late:
        logged = {e["issue"] for e in read_log()}
        if issue.isoformat() not in logged:
            with open(LOG, "a", encoding="utf8") as f:
                for r in today.itertuples():
                    f.write(json.dumps({"area": r.area, "issue": r.issue, "day": r.day, "lead": int(r.lead), "at": int(r.at),
                                        "lgbm": r.lgbm, "lear": None if pd.isna(r.lear) else r.lear, "q10": r.q10, "q90": r.q90}) + "\n")
    # Live comparison: save Elpriser.dk's forecast from the same morning next to V3's for every lead, then score all
    # settled days against the published prices. Never stops the forecast if the feed is down.
    if not late:
        elpriser = report.fetch_elpriser([issue + timedelta(lead) for lead in LEADS])
        added = sum(report.append_live_log(issue, issue + timedelta(lead),
                                           [(r.area, int(r.at), float(r.ensemble_level)) for r in g.itertuples()], elpriser, lead=lead)
                    for lead, g in today.groupby("lead"))
        print(f"live log: {added} hours saved, Elpriser.dk hours found {len(elpriser)}", flush=True)
    actual = {(a, int(t.timestamp() * 1000)): float(v) for a in data.AREAS for t, v in prices[a].dropna().items()}
    report.write_summary(report.summary(actual))
    for (lead, area), g in today.groupby(["lead", "area"]):
        print(f"{area} {issue + timedelta(int(lead))} (lead {lead}): mean {g.ensemble_level.mean() / 10:.1f} øre/kWh, "
              f"min {g.ensemble_level.min() / 10:.1f}, max {g.ensemble_level.max() / 10:.1f}, level {g.level.iloc[0] / 10:+.1f}", flush=True)
    print(f"saved {path} ({len(points)} points) in {time.time() - started:.0f} s", flush=True)
    if args.upload:
        if late:
            raise SystemExit("A replay is never uploaded.")
        upload(snapshot)


if __name__ == "__main__":
    main()
