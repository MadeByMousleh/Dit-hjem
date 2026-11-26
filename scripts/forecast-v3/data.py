"""Shared data loading for the Huslyg V3 spot forecast.

All prices are wholesale spot in DKK/MWh without VAT, tariffs or taxes. Times are UTC
unless a name says local. The Danish delivery day follows Europe/Copenhagen.
"""
import glob, os
from datetime import date, timedelta
import numpy as np, pandas as pd

ROOT = os.path.join(".tmp", "huslyg-v3")
AREAS = ["DK1", "DK2"]
NEIGHBOURS = ["DE", "SE3", "SE4", "NO2"]
TZ = "Europe/Copenhagen"
FLOW_BASED_START = pd.Timestamp("2024-10-30", tz=TZ)
QUARTER_HOUR_START = pd.Timestamp("2025-10-01", tz=TZ)


def _num(series):
    return pd.to_numeric(series.astype(str).str.replace(",", ".", regex=False), errors="coerce")


def load_prices():
    """Hourly prices per area, DKK/MWh. 15-minute prices are averaged only when all four quarters exist."""
    frames = []
    for path in sorted(glob.glob(os.path.join(ROOT, "energinet", "Elspotprices-*.csv"))):
        df = pd.read_csv(path, sep=";", dtype=str)
        frames.append(pd.DataFrame({"time": pd.to_datetime(df.HourUTC, utc=True), "area": df.PriceArea,
                                    "price": _num(df.SpotPriceDKK)}))
    hourly = pd.concat(frames)
    hourly = hourly[hourly.time < pd.Timestamp("2025-09-30T22:00Z")]
    quarters = []
    for path in sorted(glob.glob(os.path.join(ROOT, "energinet", "DayAheadPrices-*.csv"))):
        df = pd.read_csv(path, sep=";", dtype=str)
        quarters.append(pd.DataFrame({"time": pd.to_datetime(df.TimeUTC, utc=True), "area": df.PriceArea,
                                      "price": _num(df.DayAheadPriceDKK)}))
    q = pd.concat(quarters).drop_duplicates(["time", "area"])
    q = q[q.time >= pd.Timestamp("2025-09-30T22:00Z")]
    q["hour"] = q.time.dt.floor("h")
    g = q.groupby(["area", "hour"]).price.agg(["mean", "count"]).reset_index()
    g = g[g["count"] == 4].rename(columns={"hour": "time", "mean": "price"})[["time", "area", "price"]]
    prices = pd.concat([hourly, g]).dropna().drop_duplicates(["time", "area"], keep="last")
    return prices.pivot(index="time", columns="area", values="price").sort_index()


def load_dk_production():
    frames = [pd.read_csv(p, sep=";", dtype=str) for p in sorted(glob.glob(os.path.join(ROOT, "energinet", "ProductionConsumptionSettlement-*.csv")))]
    df = pd.concat(frames)
    out = pd.DataFrame({"time": pd.to_datetime(df.HourUTC, utc=True), "area": df.PriceArea})
    n = {c: _num(df[c]) for c in df.columns if c not in ("HourUTC", "PriceArea")}
    out["load"] = n["GrossConsumptionMWh"]
    out["offshore"] = n["OffshoreWindLt100MW_MWh"].fillna(0) + n["OffshoreWindGe100MW_MWh"].fillna(0)
    out["onshore"] = n["OnshoreWindLt50kW_MWh"].fillna(0) + n["OnshoreWindGe50kW_MWh"].fillna(0)
    out["solar"] = sum(n[c].fillna(0) for c in ["SolarPowerLt10kW_MWh", "SolarPowerGe10Lt40kW_MWh", "SolarPowerGe40kW_MWh", "SolarPowerSelfConMWh"])
    out = out.drop_duplicates(["time", "area"], keep="last").dropna(subset=["load"])
    wide = out.pivot(index="time", columns="area", values=["load", "offshore", "onshore", "solar"])
    wide.columns = [f"{a.lower()}_{v}" for v, a in wide.columns]
    return wide.sort_index()


def load_de_actuals():
    frames = []
    for path in sorted(glob.glob(os.path.join(ROOT, "energy-charts", "de-*.csv"))):
        df = pd.read_csv(path, sep=";")
        df["time"] = pd.to_datetime(df.HourUTC, utc=True)
        frames.append(df)
    df = pd.concat(frames).drop_duplicates("time", keep="last").set_index("time").sort_index()
    return pd.DataFrame({"de_load": df["Load"], "de_wind": df["Wind offshore"].fillna(0) + df["Wind onshore"],
                         "de_solar": df["Solar"]})


def load_co2():
    """EUA primary auction clearing price (EUR/t) by auction date, from EEX yearly reports."""
    rows = []
    for path in sorted(glob.glob(os.path.join(ROOT, "eex", "eua-*.xlsx"))):
        raw = pd.read_excel(path, header=None)
        header_row = next(i for i in range(min(10, len(raw))) if raw.iloc[i].astype(str).str.contains("Auction Price", case=False).any())
        df = pd.read_excel(path, header=header_row)
        date_col = next(c for c in df.columns if str(c).strip().lower() == "date")
        price_col = next(c for c in df.columns if "auction price" in str(c).lower())
        status_col = next((c for c in df.columns if "status" in str(c).lower()), None)
        part = df[[date_col, price_col] + ([status_col] if status_col else [])].copy()
        if status_col:
            part = part[part[status_col].astype(str).str.lower().str.contains("success")]
        rows.append(pd.DataFrame({"date": pd.to_datetime(part[date_col], errors="coerce").dt.date,
                                  "co2": pd.to_numeric(part[price_col], errors="coerce")}))
    co2 = pd.concat(rows).dropna().groupby("date").co2.mean().sort_index()
    return co2


def easter(year):
    a, b, c = year % 19, year // 100, year % 100
    d, e = b // 4, b % 4
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    month = (h + l - 7 * m + 114) // 31
    day = ((h + l - 7 * m + 114) % 31) + 1
    return date(year, month, day)


def danish_holidays(years):
    days = set()
    for y in years:
        e = easter(y)
        days |= {date(y, 1, 1), date(y, 12, 24), date(y, 12, 25), date(y, 12, 26), date(y, 12, 31), date(y, 6, 5)}
        days |= {e + timedelta(n) for n in (-3, -2, 1, 39, 50)}
        if y < 2024:
            days.add(e + timedelta(26))  # Store bededag, removed from 2024
    return days


ECMWF_VARS = ["wind_u_100m", "wind_v_100m", "downward_short_wave_radiation_flux_surface", "temperature_2m", "total_cloud_cover_atmosphere"]


def load_ecmwf_run(day, live=False):
    """One 00 UTC run as a frame indexed by valid time (hourly, linear interpolation), columns point_var.
    live=True reads the run fetched from ECMWF open data (live_ecmwf.py) instead of the archive."""
    path = os.path.join(ROOT, "ecmwf-live" if live else "ecmwf", f"{day}.npz")
    if not os.path.exists(path):
        return None
    z = np.load(path)
    init = pd.Timestamp(str(z["init"]) + "T00:00Z")
    valid = init + pd.to_timedelta(z["lead_hours"].astype(int), unit="h")
    cols = {}
    for p, name in enumerate(z["points"]):
        u, v = z["mean_wind_u_100m"][:, p], z["mean_wind_v_100m"][:, p]
        cols[f"{name}_ws"] = np.hypot(u, v)
        cols[f"{name}_wspread"] = np.hypot(z["spread_wind_u_100m"][:, p], z["spread_wind_v_100m"][:, p])
        cols[f"{name}_ssr"] = z["mean_downward_short_wave_radiation_flux_surface"][:, p]
        cols[f"{name}_t2m"] = z["mean_temperature_2m"][:, p]
        cols[f"{name}_tcc"] = z["mean_total_cloud_cover_atmosphere"][:, p]
    df = pd.DataFrame(cols, index=valid)
    hourly = df.reindex(pd.date_range(valid[0], valid[-1], freq="h", tz="UTC")).interpolate(limit_area="inside")
    hourly["lead_hours"] = (hourly.index - init) / pd.Timedelta(1, "h")
    return hourly
