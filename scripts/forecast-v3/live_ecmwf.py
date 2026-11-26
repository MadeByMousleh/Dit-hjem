"""Live ECMWF IFS ENS 00 UTC run from ECMWF open data (CC BY 4.0), for the V3 forecast.

Open data has the 50 perturbed members (not the control run) for these variables. The member mean
and spread are written in the same .npz layout as download_ecmwf.py (which averages 51 members),
so the model uses the same features live as in training. ECMWF publishes the 00 UTC ENS run at about 07:40 UTC.
Radiation: open data gives accumulated J/m2; it is converted to the mean W/m2 over the step before
each valid time, matching the dynamical.org archive.
Usage: python -I scripts/forecast-v3/live_ecmwf.py YYYY-MM-DD [--min-lead 18] [--max-lead 48]
"""
import argparse, os, sys, tempfile
import numpy as np, eccodes
from ecmwf.opendata import Client

sys.path.insert(0, os.path.dirname(__file__))
from download_ecmwf import POINTS, VARIABLES

PARAMS = {"100u": "wind_u_100m", "100v": "wind_v_100m", "ssrd": "downward_short_wave_radiation_flux_surface",
          "2t": "temperature_2m", "tcc": "total_cloud_cover_atmosphere"}
OUT = os.path.join(".tmp", "huslyg-v3", "ecmwf-live")


def ens_steps(max_lead, min_lead=0):
    return [s for s in list(range(0, 145, 3)) + list(range(150, 361, 6)) if min_lead <= s <= max_lead]


def read_points(path):
    """param -> {step: [member values at POINTS]}"""
    lats = np.array([p[1] for p in POINTS]); lons = np.array([p[2] for p in POINTS])
    out = {}
    with open(path, "rb") as f:
        while True:
            gid = eccodes.codes_grib_new_from_file(f)
            if gid is None:
                break
            try:
                short = eccodes.codes_get(gid, "shortName")
                step = int(eccodes.codes_get(gid, "endStep"))
                ni, nj = eccodes.codes_get(gid, "Ni"), eccodes.codes_get(gid, "Nj")
                lat0, lon0 = eccodes.codes_get(gid, "latitudeOfFirstGridPointInDegrees"), eccodes.codes_get(gid, "longitudeOfFirstGridPointInDegrees")
                dlat, dlon = eccodes.codes_get(gid, "jDirectionIncrementInDegrees"), eccodes.codes_get(gid, "iDirectionIncrementInDegrees")
                values = eccodes.codes_get_values(gid).reshape(nj, ni)
                i = np.rint((lat0 - lats) / dlat).astype(int)
                j = np.rint(((lons - lon0) % 360) / dlon).astype(int)
                out.setdefault(short, {}).setdefault(step, []).append(values[i, j])
            finally:
                eccodes.codes_release(gid)
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("day")
    parser.add_argument("--max-lead", type=int, default=48)
    parser.add_argument("--min-lead", type=int, default=18, help="18 h covers tomorrow (Danish time) plus one step for radiation")
    parser.add_argument("--steps", default=None, help="comma separated steps, for tests")
    args = parser.parse_args()
    os.makedirs(OUT, exist_ok=True)
    steps = [int(x) for x in args.steps.split(",")] if args.steps else ens_steps(args.max_lead, args.min_lead)
    with tempfile.TemporaryDirectory() as tmp:
        target = os.path.join(tmp, "pf.grib2")
        Client(source="ecmwf").retrieve(date=args.day.replace("-", ""), time=0, stream="enfo", type="pf",
                                        step=steps, param=list(PARAMS), target=target)
        fields = read_points(target)
    short_names = {"100u": "100u", "100v": "100v", "ssrd": "ssrd", "2t": "2t", "tcc": "tcc"}
    arrays = {}
    for param, var in PARAMS.items():
        series = fields[short_names[param]]
        missing = [s for s in steps if s not in series]
        if missing:
            raise SystemExit(f"{param} missing steps {missing[:5]}")
        counts = {len(series[s]) for s in steps}
        if counts != {50}:
            raise SystemExit(f"{param}: expected 50 members per step, got {counts}")
        values = np.array([series[s] for s in steps], dtype="float64")  # step, member, point
        if param == "ssrd":
            flux = np.full_like(values, np.nan)
            for k in range(1, len(steps)):
                flux[k] = (values[k] - values[k - 1]) / ((steps[k] - steps[k - 1]) * 3600)
            values = flux
        elif param == "2t":
            values = values - 273.15
        elif param == "tcc" and np.nanmax(values) <= 1.0:
            values = values * 100
        arrays["mean_" + var] = np.nanmean(values, axis=1).astype("float32")
        arrays["spread_" + var] = np.nanstd(values, axis=1).astype("float32")
    path = os.path.join(OUT, f"{args.day}.npz")
    np.savez_compressed(path, init=args.day, lead_hours=np.array(steps, dtype="int16"),
                        points=np.array([p[0] for p in POINTS]), **arrays)
    print("saved", path, len(steps), "steps")


if __name__ == "__main__":
    main()
