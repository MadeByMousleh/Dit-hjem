"""Download as-issued ECMWF IFS ENS 00 UTC runs for fixed points (ensemble mean, spread and control run).

Source: dynamical.org Icechunk store, CC BY 4.0. Each read loads one init time for an
8 x 8 degree block (all leads and members), so all points in the two blocks covering
Denmark, northern and central Germany, southern Sweden and southern Norway are nearly free.

Output: one .npz per init day in .tmp/huslyg-v3/ecmwf/, written once and never changed.
Usage: python -I scripts/forecast-v3/download_ecmwf.py [--from 2020-10-15] [--to 2026-11-24] [--workers 6]
"""
import argparse, os, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed
import numpy as np, icechunk, xarray as xr

URL = "https://dynamical-ecmwf-ifs-ens.s3.us-west-2.amazonaws.com/ecmwf-ifs-ens-forecast-15-day-0-25-degree/v0.1.0.icechunk"
OUT = os.path.join(".tmp", "huslyg-v3", "ecmwf")
VARIABLES = ["wind_u_100m", "wind_v_100m", "downward_short_wave_radiation_flux_surface", "temperature_2m", "total_cloud_cover_atmosphere"]
MAX_LEAD_H = 192
# name, latitude, longitude (0.25 degree grid). All inside latitude 50.25-58, longitude 4-19.75.
POINTS = [
    ("dk1_horns_rev", 55.5, 7.75), ("dk1_north_sea", 56.25, 7.5), ("dk1_west_jutland", 56.25, 8.5),
    ("dk1_mid_jutland", 56.25, 9.25), ("dk1_north_jutland", 57.25, 9.75), ("dk1_south_jutland", 55.0, 9.25),
    ("dk1_aarhus", 56.25, 10.25),
    ("dk2_zealand", 55.5, 11.75), ("dk2_rodsand", 54.5, 11.5), ("dk2_kriegers_flak", 55.0, 13.0),
    ("dk2_anholt", 56.5, 11.25), ("dk2_bornholm", 55.0, 14.75), ("dk2_copenhagen", 55.75, 12.5),
    ("de_north_sea", 54.25, 6.5), ("de_baltic", 54.5, 13.75), ("de_schleswig", 54.25, 9.5),
    ("de_lower_saxony", 53.0, 8.5), ("de_brandenburg", 52.5, 13.25), ("de_saxony_anhalt", 52.0, 11.75),
    ("de_ruhr", 51.5, 7.25), ("de_thuringia", 50.75, 10.75), ("de_hamburg", 53.5, 10.0),
    ("se3_gothenburg", 57.75, 12.0), ("se4_malmo", 55.75, 13.25), ("se4_inland", 56.5, 14.5),
    ("no2_south", 58.0, 7.5), ("nl_north", 52.75, 5.0), ("pl_pomerania", 54.25, 17.0),
]
LAT0, LON0 = 128, 736  # first grid index of the read block (latitude 58.0, longitude 4.0)


def open_dataset():
    repo = icechunk.Repository.open(icechunk.http_storage(URL))
    return xr.open_zarr(repo.readonly_session("main").store, chunks=None)


def grid_index(lat, lon):
    i, j = round((90 - lat) / 0.25) - LAT0, round((lon + 180) / 0.25) - LON0
    if not (0 <= i < 32 and 0 <= j < 64):
        raise ValueError(f"Point {lat},{lon} is outside the read block")
    return i, j


def fetch(ds, index, leads):
    init = str(ds.init_time.values[index])[:10]
    path = os.path.join(OUT, init + ".npz")
    if os.path.exists(path):
        return init, "exists"
    ii = np.array([grid_index(lat, lon)[0] for _, lat, lon in POINTS])
    jj = np.array([grid_index(lat, lon)[1] for _, lat, lon in POINTS])
    mean, spread, control = {}, {}, {}
    for var in VARIABLES:
        block = ds[var].isel(init_time=index, lead_time=leads,
                             latitude=slice(LAT0, LAT0 + 32), longitude=slice(LON0, LON0 + 64)).values
        values = block[:, :, ii, jj].astype("float32")  # lead, member, point
        mean[var] = np.nanmean(values, axis=1)
        spread[var] = np.nanstd(values, axis=1)
        control[var] = values[:, 0, :]  # member 0 is the control run, as published live in ECMWF open data
    lead_hours = (ds.lead_time.values[leads] / np.timedelta64(1, "h")).astype("int16")
    tmp = path + ".part"
    with open(tmp, "wb") as f:
        np.savez_compressed(f, init=init, lead_hours=lead_hours, points=np.array([p[0] for p in POINTS]),
                            **{"mean_" + v: mean[v] for v in VARIABLES}, **{"spread_" + v: spread[v] for v in VARIABLES}, **{"control_" + v: control[v] for v in VARIABLES})
    os.replace(tmp, path)
    return init, "saved"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--from", dest="start", default="2020-10-15")
    parser.add_argument("--to", dest="end", default="2100-01-01")
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()
    os.makedirs(OUT, exist_ok=True)
    for _, lat, lon in POINTS:
        grid_index(lat, lon)
    ds = open_dataset()
    inits = [str(t)[:10] for t in ds.init_time.values]
    hours = ds.lead_time.values / np.timedelta64(1, "h")
    leads = np.where(hours <= MAX_LEAD_H)[0]
    wanted = [i for i, d in enumerate(inits) if args.start <= d <= args.end
              and str(ds.init_time.values[i])[11:13] == "00"
              and not os.path.exists(os.path.join(OUT, d + ".npz"))]
    print(f"{len(wanted)} runs to fetch, {len(POINTS)} points, leads 0-{MAX_LEAD_H} h", flush=True)
    started, done, failed = time.time(), 0, []
    with ThreadPoolExecutor(args.workers) as pool:
        futures = {pool.submit(fetch, ds, i, leads): inits[i] for i in wanted}
        for future in as_completed(futures):
            try:
                future.result()
                done += 1
            except Exception as error:  # keep going, report at the end
                failed.append((futures[future], repr(error)[:200]))
            if done and done % 25 == 0:
                rate = (time.time() - started) / done
                print(f"{done}/{len(wanted)} saved, {rate:.1f} s per run, about {rate * (len(wanted) - done) / 60:.0f} min left", flush=True)
    print(f"done: {done} saved, {len(failed)} failed", flush=True)
    for day, error in failed[:20]:
        print("failed", day, error, flush=True)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
