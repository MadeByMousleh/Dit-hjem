"""Download EEX EU ETS primary auction reports (EUA clearing prices) per year.

Source: public.eex-group.com auction reports. The licence for use in an app is not confirmed;
see docs/FORECAST-V3.md. Past years are downloaded once, the current year every run.
Usage: python -I scripts/forecast-v3/download_eex.py [first year]
"""
import os, sys, urllib.request
from datetime import date

OUT = os.path.join(".tmp", "huslyg-v3", "eex")
URL = "https://public.eex-group.com/eex/eua-auction-report/emission-spot-primary-market-auction-report-{year}-data.xlsx"


def main():
    os.makedirs(OUT, exist_ok=True)
    first = int(sys.argv[1]) if len(sys.argv) > 1 else 2020
    this_year = date.today().year
    for year in range(first, this_year + 1):
        path = os.path.join(OUT, f"eua-{year}.xlsx")
        if year < this_year and os.path.exists(path):
            continue
        with urllib.request.urlopen(URL.format(year=year), timeout=60) as response:
            body = response.read()
        if not body.startswith(b"PK"):
            raise SystemExit(f"EEX {year}: not an Excel file")
        with open(path + ".part", "wb") as f:
            f.write(body)
        os.replace(path + ".part", path)
        print("EEX", year, len(body), "bytes")


if __name__ == "__main__":
    main()
