"""Rolling backtest of the Huslyg V3 next-day forecast (D+1, frozen at 11:00 Danish time on D).

Stage 1: ECMWF weather -> expected wind, solar and load for DK1, DK2 and Germany (LightGBM).
Stage 2: price models per area
  - LightGBM (L1) with recency half-lives of 1, 2 and 4 years, averaged
  - LEAR: Lasso per hour on asinh-scaled prices, calibration windows 56, 84, 364 and 728 days, averaged
  - Ensemble: mean of the two families, optional level correction from recent settled errors
Bands: conformal, from the ensemble's last 90 settled days of hourly errors.

Refits: stage 1 and LightGBM monthly, LEAR weekly. Only data known at each issue is used.
Output: .tmp/huslyg-v3/backtest-predictions.json (DKK/MWh) for scripts/score-forecast-yardstick.mjs.
Usage: python -I scripts/forecast-v3/backtest.py [--test-from 2025-01-01] [--quick]
"""
import argparse, json, os, sys, time, warnings
from datetime import date, timedelta
import numpy as np, pandas as pd, lightgbm as lgb
from sklearn.linear_model import LassoCV, LassoLarsIC
from sklearn.model_selection import TimeSeriesSplit

sys.path.insert(0, os.path.dirname(__file__))
import data, features

warnings.filterwarnings("ignore")
OUT = os.path.join(data.ROOT, "backtest-predictions.json")
ROWS_CACHE = os.path.join(data.ROOT, "rows-lead1.parquet")


def rows_cache(lead):
    return os.path.join(data.ROOT, f"rows-lead{lead}.parquet")


def output_path(lead):
    return OUT if lead == 1 else os.path.join(data.ROOT, f"backtest-predictions-lead{lead}.json")
STAGE1 = ["dk1_load", "dk1_wind", "dk1_solar", "dk2_load", "dk2_wind", "dk2_solar", "de_load", "de_wind", "de_solar"]
CAPACITY_SCALED = {"dk1_wind", "dk1_solar", "dk2_wind", "dk2_solar", "de_wind", "de_solar"}
ACTUALS_LAG_DAYS = 14  # settlement data arrives with a delay; mimic it in training


def lgbm(objective="l1", alpha=None, trees=600, seed=1):
    params = dict(objective=objective, n_estimators=trees, learning_rate=0.03, num_leaves=31, min_child_samples=50,
                  subsample=0.8, subsample_freq=1, colsample_bytree=0.8, reg_lambda=1.0, verbose=-1, random_state=seed, n_jobs=8)
    if alpha is not None:
        params["alpha"] = alpha
    return lgb.LGBMRegressor(**params)


def recency_weights(days, until, half_life_years):
    age = np.array([(until - d).days for d in days], dtype=float)
    return 0.5 ** (age / (half_life_years * 365.25))


def load_rows(prices, tables, co2, holidays, cache=True, until=None, lead=1):
    path = rows_cache(lead)
    if cache and os.path.exists(path):
        rows = pd.read_parquet(path)
        rows["issue"] = pd.to_datetime(rows.issue).dt.date
        rows["day"] = pd.to_datetime(rows.day).dt.date
        return rows
    first = date(2020, 10, 15)
    last = until or max(tables["DK1"].index)
    issues = [first + timedelta(k) for k in range((last - first).days + 1)]
    started = time.time()
    rows = features.add_weather_aggregates(features.build_rows(issues, prices, tables, co2, holidays, lead=lead))
    print(f"built {len(rows)} rows for {rows.issue.nunique()} issues (lead {lead}) in {time.time() - started:.0f} s", flush=True)
    if cache:
        rows.to_parquet(path)
    return rows


def attach_targets(rows, prices):
    prod = data.load_dk_production()
    de = data.load_de_actuals()
    act = pd.DataFrame(index=rows.index.unique())
    for a in ("dk1", "dk2"):
        act[f"{a}_load"] = prod[f"{a}_load"].reindex(act.index)
        act[f"{a}_wind"] = (prod[f"{a}_onshore"] + prod[f"{a}_offshore"]).reindex(act.index)
        act[f"{a}_solar"] = prod[f"{a}_solar"].reindex(act.index)
    for c in ("de_load", "de_wind", "de_solar"):
        act[c] = de[c].reindex(act.index)
    rows = rows.join(act, how="left")
    for a in data.AREAS:
        rows[f"y_{a}"] = prices[a].reindex(rows.index).values
    # Trailing capacity proxy per series (known at issue: uses actuals up to D - lag).
    for c in CAPACITY_SCALED:
        daily_max = act[c].groupby(act.index.tz_convert(data.TZ).date).max()
        cap = daily_max.rolling(120, min_periods=30).quantile(0.98)
        cap.index = pd.Index(cap.index)
        shifted = {d: cap.get(d - timedelta(ACTUALS_LAG_DAYS), np.nan) for d in rows.issue.unique()}
        rows[f"cap_{c}"] = rows.issue.map(shifted).astype(float)
    return rows


def stage1_columns(rows):
    return [c for c in rows.columns if c.startswith(("wx_", "agg_"))] + ["hour", "weekday", "doy_sin", "doy_cos", "holiday", "weekend_or_holiday"]


def fit_stage1(train, cols):
    models = {}
    for target in STAGE1:
        y = train[target]
        if target in CAPACITY_SCALED:
            y = y / train[f"cap_{target}"]
        ok = y.notna() & np.isfinite(y)
        if ok.sum() < 500:
            models[target] = None  # not enough actuals (only happens in short trial runs)
            continue
        m = lgbm(trees=300)
        m.fit(train.loc[ok, cols], y[ok])
        models[target] = m
    return models


def predict_stage1(models, rows, cols):
    out = pd.DataFrame(index=rows.index)
    for target, m in models.items():
        if m is None:
            out["s1_" + target] = np.nan
            continue
        p = m.predict(rows[cols])
        out["s1_" + target] = p * rows[f"cap_{target}"].values if target in CAPACITY_SCALED else p
    return out


def add_stage1_derived(rows, s1):
    rows = rows.drop(columns=[c for c in rows.columns if c.startswith("s1_")], errors="ignore").join(s1)
    for a in ("dk1", "dk2", "de"):
        rows[f"s1_{a}_res"] = rows[f"s1_{a}_load"] - rows[f"s1_{a}_wind"] - rows[f"s1_{a}_solar"]
    rows["s1_dk_res"] = rows.s1_dk1_res + rows.s1_dk2_res
    for c in ["s1_dk1_res", "s1_dk2_res", "s1_de_res", "s1_dk_res", "s1_de_wind", "s1_de_solar"]:
        rows[c + "_daymean"] = rows.groupby("issue")[c].transform("mean")
        rows[c + "_dev"] = rows[c] - rows[c + "_daymean"]
    return rows


def stage1_oof(train, cols, folds=4):
    days = np.array(sorted(train.issue.unique()))
    blocks = np.array_split(days, folds)
    parts = []
    for block in blocks:
        inside = train.issue.isin(block)
        models = fit_stage1(train[~inside], cols)
        parts.append(predict_stage1(models, train[inside], cols))
    return pd.concat(parts).reindex(train.index)


def stage2_columns(rows, area):
    base = ["hour", "weekday", "month", "doy_sin", "doy_cos", "holiday", "weekend_or_holiday", "issue_holiday",
            "flow_based", "quarter_hour", "co2", "co2_change_20d"]
    lags = [c for c in rows.columns if "_lag0_" in c or c.endswith(("_mean7", "_lag1_h", "_week_h"))]
    return base + lags + [c for c in rows.columns if c.startswith(("s1_", "agg_"))]


# ---------- LEAR ----------
def lear_day_table(rows, tables, area):
    """One row per issue: 24 lag-0 prices, 24 lag-1 prices, week-ago same hours, DE lag-0 mean,
    stage-1 hourly residual loads for the target day, CO2 and weekday dummies. Target: 24 local hours."""
    out = {}
    t = tables[area]
    for issue, g in rows.groupby("issue"):
        T = g.day.iloc[0]
        d1, w = issue - timedelta(1), T - timedelta(7)
        if issue not in t.index or d1 not in t.index or w not in t.index:
            continue
        hours = g.hour.values
        res = pd.Series(g[f"s1_{area.lower()}_res"].values, index=hours).groupby(level=0).mean().reindex(range(24)).interpolate(limit_direction="both")
        de_res = pd.Series(g["s1_de_res"].values, index=hours).groupby(level=0).mean().reindex(range(24)).interpolate(limit_direction="both")
        y = tables[area].loc[T].values if T in tables[area].index else np.full(24, np.nan)
        x = np.concatenate([t.loc[issue].values, t.loc[d1].values, t.loc[w].values, [tables["DE"].loc[issue].mean()],
                            res.values, de_res.values, [g.co2.iloc[0]], np.eye(7)[T.weekday()], [g.holiday.iloc[0]]])
        out[issue] = (x, y)
    return out


PRICE_SLICES = slice(0, 73)  # columns that are prices and get the asinh transform
LEAR_INPUT_NAMES = ([f"price_issue_day_h{h}" for h in range(24)] + [f"price_day_before_h{h}" for h in range(24)]
                    + [f"price_week_before_target_h{h}" for h in range(24)] + ["de_price_issue_day_mean"]
                    + [f"residual_load_h{h}" for h in range(24)] + [f"de_residual_load_h{h}" for h in range(24)]
                    + ["co2"] + [f"weekday_{k}" for k in range(7)] + ["holiday"])
LEAR_EVENTS = []  # (area, issue, window_days, text) collected by fit_predict; the daily job prints them
# Guards against LEAR running away. On 8 December 2026 the live DK1 LEAR gave about -70 kr/kWh for some hours:
# the back-transform sinh() grows exponentially, so an input far outside its training range becomes an absurd price.
LEAR_INPUT_SLACK = 0.25  # an input may lie at most 25 % of its training range outside that range
LEAR_OUTPUT_MARGIN = 1.0  # asinh units beyond the target's training range (about 2.7 times further from the median)


def lear_fit(table, train_days):
    """Fit 24 hourly Lasso models on asinh-scaled prices. Returns a predict function or None.

    Inputs that never moved in the window are left out (they carry no information, and with a near-zero spread one
    unusual live value would dominate). At prediction time each input is held within its training range plus
    LEAR_INPUT_SLACK, and each hour's asinh prediction within its training range plus LEAR_OUTPUT_MARGIN."""
    if len(train_days) < 40:
        return None
    X =np.array([table[d][0] for d in train_days])
    Y = np.array([table[d][1] for d in train_days])
    ok = np.isfinite(X).all(axis=1) & np.isfinite(Y).all(axis=1)
    X, Y = X[ok], Y[ok]
    if len(X) < 40:
        return None
    med = np.median(Y)
    mad = np.median(np.abs(Y - med)) * 1.4826 + 1e-6
    tr = lambda v: np.arcsinh((v - med) / mad)
    inv = lambda v: np.sinh(v) * mad + med
    Xt = X.copy()
    Xt[:, PRICE_SLICES] = tr(Xt[:, PRICE_SLICES])
    lo, hi = Xt.min(axis=0), Xt.max(axis=0)
    lo, hi = lo - LEAR_INPUT_SLACK * (hi - lo), hi + LEAR_INPUT_SLACK * (hi - lo)
    mu, sd = Xt.mean(axis=0), Xt.std(axis=0)
    keep = sd > 1e-6 * (1 + np.abs(mu))
    mu, sd = mu[keep], sd[keep]
    Ty = tr(Y)
    y_lo, y_hi = Ty.min(axis=0) - LEAR_OUTPUT_MARGIN, Ty.max(axis=0) + LEAR_OUTPUT_MARGIN
    Xs = (Xt[:, keep] - mu) / sd
    if len(Xs) > Xs.shape[1] + 20:
        make = lambda: LassoLarsIC(criterion="aic", max_iter=500)
    else:  # fewer days than inputs: AIC needs a noise estimate, so choose the penalty by time-ordered CV
        make = lambda: LassoCV(cv=TimeSeriesSplit(4), alphas=25, max_iter=5000)
    def fit_hour(h):
        # LARS can fail on nearly collinear inputs (seen for leads 6-7: "operands could not be broadcast");
        # the coordinate-descent Lasso with time-ordered CV is slower but stable, so it takes over for that hour.
        try:
            return make().fit(Xs, Ty[:, h])
        except ValueError:
            return LassoCV(cv=TimeSeriesSplit(4), alphas=25, max_iter=5000).fit(Xs, Ty[:, h])
    models = [fit_hour(h) for h in range(24)]

    def predict(x):
        x0 = x.copy()
        x0[PRICE_SLICES] = tr(x0[PRICE_SLICES])
        # What the guards had to hold back, so a live run can name the input (predict.events, read by fit_predict).
        outside = np.flatnonzero(np.isfinite(x0) & ((x0 < lo) | (x0 > hi)))
        predict.events = [f"input {LEAR_INPUT_NAMES[i] if i < len(LEAR_INPUT_NAMES) else i} = {x[i]:.6g} "
                          f"outside training range {X[:, i].min():.6g}..{X[:, i].max():.6g}" for i in outside]
        x0 = np.clip(x0, lo, hi)
        z = ((x0[keep] - mu) / sd)[None, :]
        raw = np.array([m.predict(z)[0] for m in models])
        held = np.flatnonzero((raw < y_lo) | (raw > y_hi))
        if len(held):
            predict.events.append(f"output held at the edge for hours {held.tolist()}")
        return inv(np.clip(raw, y_lo, y_hi))
    predict.events = []
    predict.window_days = (max(train_days) - min(train_days)).days + 1
    return predict


def weekly(issue):
    return issue - timedelta(issue.weekday())


def fit_predict(rows, test, tables, as_of, s1_cols, lear_anchor=weekly):
    """Train on what is known at `as_of` (Danish date, 11:00) and predict the `test` rows.

    Stage 1 uses actuals up to as_of minus the settlement lag. Stage 2 uses targets up to as_of.
    LEAR refits at each anchor date (weekly in the backtest, daily live) on issues settled by then.
    Returns one dict per area and test hour, prices in DKK/MWh."""
    # Settled target days only. Filtering on the target day (not the issue) keeps leads 2-7 honest; for lead 1 it is
    # the same rule as before (issue <= as_of - 16 days  <=>  day <= as_of - 15 days).
    s1_train = rows[rows.day <= as_of - timedelta(ACTUALS_LAG_DAYS + 1)]
    s1_models = fit_stage1(s1_train, s1_cols)
    p2_train = rows[(rows.day <= as_of) & rows.y_DK1.notna()]
    train2 = add_stage1_derived(p2_train, stage1_oof(p2_train, s1_cols))
    test2 = add_stage1_derived(test, predict_stage1(s1_models, test, s1_cols))
    out = []
    for area in data.AREAS:
        cols = stage2_columns(train2, area)
        y = train2[f"y_{area}"]
        ok = y.notna()
        members = []
        for hl, seed in ((1, 1), (2, 2), (4, 3)):
            m = lgbm(seed=seed)
            m.fit(train2.loc[ok, cols], y[ok], sample_weight=recency_weights(train2.issue[ok], as_of, hl))
            members.append(m.predict(test2[cols]))
        lgbm_pred = np.mean(members, axis=0)
        q = {}
        for alpha in (0.1, 0.9):
            m = lgbm("quantile", alpha=alpha, trees=400)
            m.fit(train2.loc[ok, cols], y[ok], sample_weight=recency_weights(train2.issue[ok], as_of, 2))
            q[alpha] = m.predict(test2[cols])
        table = lear_day_table(pd.concat([train2, test2]), tables, area)
        target_of = dict(zip(pd.concat([train2, test2]).issue, pd.concat([train2, test2]).day))
        lear_pred = pd.Series(np.nan, index=test2.index)
        fitted_anchor, fits = None, []
        for issue, g in test2.groupby("issue"):
            if issue not in table:
                continue
            anchor = lear_anchor(issue)
            if anchor != fitted_anchor:
                # Train only on issues whose target day is settled at the anchor (lead 1: same as d < anchor).
                known = sorted(d for d in table if d < anchor and target_of[d] <= anchor and np.isfinite(table[d][1]).all())
                fits = [f for f in (lear_fit(table, [d for d in known if d >= anchor - timedelta(w)])
                                    for w in (56, 84, 364, 728)) if f is not None]
                fitted_anchor = anchor
            if fits:
                p24 = np.mean([f(table[issue][0]) for f in fits], axis=0)
                lear_pred.loc[g.index] = p24[g.hour.values]
                LEAR_EVENTS.extend((area, issue, f.window_days, e) for f in fits for e in f.events)
        for i, (t, r) in enumerate(test2.iterrows()):
            actual = r[f"y_{area}"]
            out.append({"area": area, "issue": r.issue.isoformat(), "day": r.day.isoformat(),
                        "at": int(t.timestamp() * 1000), "actual": float(actual) if np.isfinite(actual) else None,
                        "lgbm": float(lgbm_pred[i]), "lear": None if np.isnan(lear_pred.iloc[i]) else float(lear_pred.iloc[i]),
                        "q10": float(q[0.1][i]), "q90": float(q[0.9][i])})
    return out


LEVEL_WEIGHT, LEVEL_DAYS, BAND_DAYS = 0.5, 14, 90
# The day-ahead market clears between -500 and +4,000 EUR/MWh (SDAC harmonised limits), about -3,730 and +29,800
# DKK/MWh. These bounds are a little wider; a value outside them can not be a real price.
PRICE_FLOOR_DKK_MWH, PRICE_CAP_DKK_MWH = -4000.0, 40000.0
# Largest LEAR/LightGBM gap in the 2025-2026 backtest was 2,380 DKK/MWh (all leads, p99.9 at most 1,243).
LEAR_MAX_GAP_DKK_MWH = 3000.0


def lear_usable(df):
    """True where LEAR may enter the ensemble: present, a possible price, and not far from LightGBM."""
    lear, lgbm_ = df["lear"].astype(float), df["lgbm"].astype(float)
    return (lear.notna() & lear.between(PRICE_FLOOR_DKK_MWH, PRICE_CAP_DKK_MWH)
            & ((lear - lgbm_).abs() <= LEAR_MAX_GAP_DKK_MWH))


def postprocess(df):
    """Ensemble, level correction and conformal P10/P90, each from days settled before the issue.
    `df` holds earlier forecasts (with actuals where settled) plus the forecasts to finish.
    Where LEAR is not usable (lear_usable) the ensemble is LightGBM alone; this also cleans earlier logged runs."""
    df = df.copy()
    usable = lear_usable(df)
    df["lear_used"] = usable
    df["ensemble"] = np.where(usable, (df["lgbm"].astype(float) + df["lear"].astype(float)) / 2, df["lgbm"].astype(float))
    df["issue_d"] = pd.to_datetime(df.issue).dt.date
    df["day_d"] = pd.to_datetime(df.day).dt.date
    out = []
    for area, g in df.groupby("area"):
        g = g.sort_values("at").copy()
        daily = g.dropna(subset=["actual"]).groupby("day_d").apply(lambda x: (x.actual - x.ensemble).mean())
        settled_rows = g.dropna(subset=["actual"])
        per_issue = {}
        for issue, first in g.groupby("issue_d").head(1).set_index("issue_d").iterrows():
            settled = daily[[d <= issue for d in daily.index]].iloc[-LEVEL_DAYS:]
            lvl = LEVEL_WEIGHT * float(np.median(settled)) if len(settled) >= 5 else 0.0
            past = settled_rows[settled_rows.day_d <= issue].iloc[-BAND_DAYS * 24:]
            if len(past) >= 30 * 24:
                resid = past.actual - past.ensemble
                per_issue[issue] = (lvl, float(np.quantile(resid, 0.1)), float(np.quantile(resid, 0.9)), True)
            else:
                per_issue[issue] = (lvl, None, None, False)
        level = np.array([per_issue[d][0] for d in g.issue_d])
        conformal = np.array([per_issue[d][3] for d in g.issue_d])
        lo = np.where(conformal, [per_issue[d][1] if per_issue[d][3] else 0 for d in g.issue_d], g.q10 - g.lgbm)
        hi = np.where(conformal, [per_issue[d][2] if per_issue[d][3] else 0 for d in g.issue_d], g.q90 - g.lgbm)
        g["level"] = level
        g["ensemble_level"] = g.ensemble + g.level
        g["p10"] = g.ensemble + np.minimum(np.array(lo), 0)
        g["p90"] = g.ensemble + np.maximum(np.array(hi), 0)
        g["p10_level"] = g.p10 + g.level
        g["p90_level"] = g.p90 + g.level
        out.append(g)
    return pd.concat(out).drop(columns=["issue_d", "day_d"])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--test-from", default="2025-01-01")
    parser.add_argument("--quick", action="store_true", help="only 3 test months")
    parser.add_argument("--until", default=None, help="last issue day for a no-cache trial run")
    parser.add_argument("--lead", type=int, default=1, help="days ahead: 1 = tomorrow ... 7")
    parser.add_argument("--force", action="store_true", help="run even if a fresh result for this lead exists")
    args = parser.parse_args()
    test_from = date.fromisoformat(args.test_from)
    # Lets two loops share leads: a lead with a result written in the last 12 hours, or one another process is
    # working on, is skipped. --force runs it anyway.
    out_path, claim = output_path(args.lead), output_path(args.lead) + ".running"
    fresh = lambda p: os.path.exists(p) and time.time() - os.path.getmtime(p) < 12 * 3600
    if not args.force and (fresh(out_path) or fresh(claim)):
        print(f"lead {args.lead}: result or running claim already present, skipped", flush=True)
        return
    open(claim, "w").close()

    prices = data.load_prices()
    tables = features.local_day_hour_table(prices)
    co2 = data.load_co2()
    holidays = data.danish_holidays(range(2019, 2028))
    until = date.fromisoformat(args.until) if args.until else None
    rows = attach_targets(load_rows(prices, tables, co2, holidays, cache=until is None, until=until, lead=args.lead), prices)
    s1_cols = stage1_columns(rows)
    last_issue = max(d for d in rows.issue.unique() if np.isfinite(rows.loc[rows.issue == d, "y_DK1"]).all())
    months = pd.date_range(test_from, last_issue, freq="MS").date
    if args.quick:
        months = months[:3]
    print(f"rows {len(rows)}, issues {rows.issue.nunique()}, test months {len(months)}, last settled issue {last_issue}", flush=True)

    preds = []
    for m_i, month_start in enumerate(months):
        started = time.time()
        month_end = (pd.Timestamp(month_start) + pd.offsets.MonthEnd(0)).date()
        test = rows[(rows.issue >= month_start) & (rows.issue <= min(month_end, last_issue))]
        if test.empty:
            continue
        preds.extend(fit_predict(rows, test, tables, month_start, s1_cols))
        print(f"{month_start}: {test.issue.nunique()} issues, {time.time() - started:.0f} s", flush=True)

    df = postprocess(pd.DataFrame(preds))
    with open(out_path, "w") as f:
        json.dump({"units": "DKK/MWh wholesale spot", "lead": args.lead, "cutoff": "ECMWF 00 UTC run of issue day, prices through issue day",
                   "rows": json.loads(df.to_json(orient="records"))}, f)
    print("saved", out_path, len(df), "rows", flush=True)
    os.remove(claim)
    for area, g in df.dropna(subset=["actual"]).groupby("area"):
        mae = {k: round(float((g[k] - g.actual).abs().mean()) / 10, 2) for k in ("lgbm", "lear", "ensemble", "ensemble_level")}
        print(area, "MAE øre/kWh", mae, flush=True)


if __name__ == "__main__":
    main()
