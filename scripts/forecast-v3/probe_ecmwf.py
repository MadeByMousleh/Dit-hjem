import icechunk, xarray as xr, time
URL = "https://dynamical-ecmwf-ifs-ens.s3.us-west-2.amazonaws.com/ecmwf-ifs-ens-forecast-15-day-0-25-degree/v0.1.0.icechunk"
repo = icechunk.Repository.open(icechunk.http_storage(URL))
ds = xr.open_zarr(repo.readonly_session("main").store, chunks=None)
print(ds.sizes)
print(list(ds.data_vars))
v = ds["wind_u_100m"]
print("encoding chunks", v.encoding.get("chunks"), "shards", v.encoding.get("shards"), v.dims)
print("init first/last", str(ds.init_time.values[0]), str(ds.init_time.values[-1]))
print("lead", ds.lead_time.values[:30].astype("timedelta64[h]"))
t = time.time()
x = v.sel(latitude=55.5, longitude=7.75).isel(init_time=slice(-20, None), lead_time=slice(0, 21)).values
print("20 runs point read", x.shape, round(time.time() - t, 1), "s")
