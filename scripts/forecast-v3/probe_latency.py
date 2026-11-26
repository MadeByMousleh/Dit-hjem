import icechunk
URL = "https://dynamical-ecmwf-ifs-ens.s3.us-west-2.amazonaws.com/ecmwf-ifs-ens-forecast-15-day-0-25-degree/v0.1.0.icechunk"
repo = icechunk.Repository.open(icechunk.http_storage(URL))
for i, snap in enumerate(repo.ancestry(branch="main")):
    print(snap.written_at, snap.message[:90])
    if i > 14: break
