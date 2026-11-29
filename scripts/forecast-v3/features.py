"""Feature rows for the Huslyg V3 forecast.

One row per (issue day D, target hour). Everything in a row is known at 11:00 Danish time on D:
official prices through the end of D, the ECMWF 00 UTC run of D, and CO2 auctions before D.
"""
from datetime import timedelta
import numpy as np, pandas as pd
import data

PRICE_AREAS = data.AREAS + data.NEIGHBOURS


def local_day_hour_table(prices):
    """area -> DataFrame (local day x 24 local hours). DST hours are averaged or interpolated."""
    local = prices.index.tz_convert(data.TZ)
    out = {}
    for area in prices.columns:
        s = pd.Series(prices[area].values, index=[local.date, local.hour])
        table = s.groupby(level=[0, 1]).mean().unstack()
        table = table.reindex(columns=range(24)).T.interpolate(limit_direction="both").T
        counts = s.groupby(level=0).count()
        out[area] = table[counts.reindex(table.index).values >= 23]
    return out


def target_hours(day):
    start = pd.Timestamp(day, tz=data.TZ)
    end = pd.Timestamp(day + timedelta(1), tz=data.TZ)
    return pd.date_range(start.tz_convert("UTC"), end.tz_convert("UTC"), freq="h", inclusive="left")


def build_rows(issues, prices, tables, co2, holidays, lead=1, live=False):
    """Calendar, price-lag, CO2 and weather features for every issue in `issues` (dates).
    live=True takes the weather from the live ECMWF open-data fetch."""
    co2_days = np.array(co2.index, dtype="datetime64[D]")
    co2_vals = co2.values
    frames = []
    for D in issues:
        T = D + timedelta(lead)
        if any(D not in tables[a].index for a in PRICE_AREAS):
            continue
        run = data.load_ecmwf_run(D.isoformat(), live=live)
        if run is None:
            continue
        times = target_hours(T)
        # Cloud cover is left out: the dynamical.org archive has none from April 2024 to November 2025.
        wx = run.reindex(times)
        wx = wx.drop(columns=[c for c in wx.columns if c.endswith("_tcc")])
        if wx.drop(columns=[c for c in wx.columns if c.endswith("_ssr")]).isna().any().any():
            continue
        local = times.tz_convert(data.TZ)
        f = pd.DataFrame(index=times)
        f["issue"] = D
        f["day"] = T
        f["lead"] = lead
        f["hour"] = local.hour
        f["weekday"] = T.weekday()
        f["month"] = T.month
        doy = T.timetuple().tm_yday
        f["doy_sin"], f["doy_cos"] = np.sin(2 * np.pi * doy / 365.25), np.cos(2 * np.pi * doy / 365.25)
        f["holiday"] = int(T in holidays)
        f["weekend_or_holiday"] = int(T.weekday() >= 5 or T in holidays)
        f["issue_holiday"] = int(D in holidays)
        f["flow_based"] = int(pd.Timestamp(T, tz=data.TZ) >= data.FLOW_BASED_START)
        f["quarter_hour"] = int(pd.Timestamp(T, tz=data.TZ) >= data.QUARTER_HOUR_START)
        hours = local.hour.values
        for a in PRICE_AREAS:
            day0 = tables[a].loc[D].values
            f[f"{a}_lag0_h"] = day0[hours]
            f[f"{a}_lag0_mean"] = day0.mean()
            f[f"{a}_lag0_min"] = day0.min()
            f[f"{a}_lag0_max"] = day0.max()
        for a in data.AREAS:
            t = tables[a]
            d1, d6 = D - timedelta(1), T - timedelta(7)
            f[f"{a}_lag1_h"] = t.loc[d1].values[hours] if d1 in t.index else np.nan
            f[f"{a}_week_h"] = t.loc[d6].values[hours] if d6 in t.index else np.nan
            last7 = [D - timedelta(k) for k in range(7)]
            f[f"{a}_mean7"] = np.nanmean([t.loc[d].mean() for d in last7 if d in t.index])
            f[f"{a}_lag0_shape_h"] = f[f"{a}_lag0_h"] - f[f"{a}_lag0_mean"]
        k = np.searchsorted(co2_days, np.datetime64(D, "D")) - 1
        f["co2"] = co2_vals[k] if k >= 0 else np.nan
        f["co2_change_20d"] = co2_vals[k] - co2_vals[max(k - 20, 0)] if k >= 0 else np.nan
        for c in wx.columns:
            f["wx_" + c] = wx[c].values
        frames.append(f)
    if not frames:  # no usable run (archive not caught up, or prices incomplete): let callers check .empty
        return pd.DataFrame()
    rows = pd.concat(frames)
    rows.index.name = "time"
    return rows


def add_weather_aggregates(rows):
    """Simple area aggregates: mean wind speed, cubed speed (power proxy), radiation, temperature."""
    groups = {"dk1": "dk1_", "dk2": "dk2_", "de": "de_", "nordic": ("se3_", "se4_", "no2_")}
    for name, prefixes in groups.items():
        prefixes = (prefixes,) if isinstance(prefixes, str) else prefixes
        cols = lambda suffix: [c for c in rows.columns if c.startswith("wx_") and c[3:].startswith(prefixes) and c.endswith(suffix)]
        ws = rows[cols("_ws")]
        rows[f"agg_{name}_ws"] = ws.mean(axis=1)
        rows[f"agg_{name}_ws3"] = (ws.clip(upper=13) ** 3).mean(axis=1)
        rows[f"agg_{name}_ssr"] = rows[cols("_ssr")].mean(axis=1)
        rows[f"agg_{name}_t2m"] = rows[cols("_t2m")].mean(axis=1)
        rows[f"agg_{name}_wspread"] = rows[cols("_wspread")].mean(axis=1)
    return rows
