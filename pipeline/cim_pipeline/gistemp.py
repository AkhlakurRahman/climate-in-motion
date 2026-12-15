"""Reduce NASA GISTEMP v4 (1200 km, land+ocean, NOAA PSL 2x2 grid) to annual frames.

All functions are pure and work on xarray objects with dims (time, lat, lon) or (lat, lon).
Conventions after `normalize_grid`: lat descending (north first, row 0 = 89N),
lon ascending in [-180, 180). This matches an equirectangular texture whose
left edge is 180W and top edge is 90N.
"""
from __future__ import annotations

import base64
import csv
import math
from pathlib import Path

import numpy as np
import xarray as xr

MISSING_INT16 = -32768
SCALE = 100  # centi-kelvin


# ------------------------------------------------------------------ grid
def normalize_grid(da: xr.DataArray) -> xr.DataArray:
    lon = ((da.lon + 180.0) % 360.0) - 180.0
    da = da.assign_coords(lon=lon).sortby("lon")
    if da.lat.values[0] < da.lat.values[-1]:
        da = da.isel(lat=slice(None, None, -1))
    return da


def validate_grid(da: xr.DataArray) -> dict:
    lat = da.lat.values.astype(float)
    lon = da.lon.values.astype(float)
    dlat = np.diff(lat)
    dlon = np.diff(lon)
    if not np.allclose(dlat, dlat[0]) or dlat[0] >= 0:
        raise ValueError("latitude not regular and descending")
    if not np.allclose(dlon, dlon[0]) or dlon[0] <= 0:
        raise ValueError("longitude not regular and ascending")
    step_lat, step_lon = abs(float(dlat[0])), float(dlon[0])
    if not math.isclose(step_lon * lon.size, 360.0):
        raise ValueError(f"longitude does not cover 360 degrees ({lon.size} x {step_lon})")
    if not math.isclose(step_lat * lat.size, 180.0):
        raise ValueError("latitude does not cover 180 degrees")
    if lat.max() > 90 or lat.min() < -90 or lon.min() < -180 or lon.max() >= 180:
        raise ValueError("coordinates out of range")
    return {"nlat": int(lat.size), "nlon": int(lon.size), "dlat": step_lat, "dlon": step_lon,
            "lat_range": [float(lat.min()), float(lat.max())],
            "lon_range": [float(lon.min()), float(lon.max())]}


def load_psl(path: str | Path) -> xr.DataArray:
    ds = xr.open_dataset(path)
    da = ds["air"]
    return normalize_grid(da)


# ------------------------------------------------------------------ weighting
def area_weights(lat: xr.DataArray) -> xr.DataArray:
    """Cell area on a regular lat-lon grid is proportional to cos(latitude)."""
    return np.cos(np.deg2rad(lat))


def global_mean(da: xr.DataArray) -> xr.DataArray:
    """Area-weighted mean over valid (non-NaN) cells; weights renormalised per field."""
    w = area_weights(da.lat).broadcast_like(da).where(da.notnull())
    return (da * w).sum(("lat", "lon")) / w.sum(("lat", "lon"))


def band_mean(da: xr.DataArray, lat_min: float, lat_max: float) -> xr.DataArray:
    sub = da.where((da.lat >= lat_min) & (da.lat <= lat_max), drop=True)
    return global_mean(sub)


_S = math.sin(math.radians(23.6))
BAND_EDGES = ((-90.0, -23.6), (-23.6, 23.6), (23.6, 90.0))
BAND_WEIGHTS = ((1 - _S) / 2, _S, (1 - _S) / 2)  # exact area fractions ~0.3/0.4/0.3


def three_band_mean(da: xr.DataArray) -> xr.DataArray:
    """GISTEMP-style global mean: combine three zone means with fixed area weights,
    so uneven coverage inside one zone cannot shift weight between zones."""
    parts = []
    for (lo, hi), w in zip(BAND_EDGES, BAND_WEIGHTS):
        sel = (da.lat >= lo) & (da.lat < hi) if hi < 90 else (da.lat >= lo)
        parts.append(global_mean(da.where(sel, drop=True)) * w)
    return sum(parts)


# ------------------------------------------------------------------ time
def _complete_years(da: xr.DataArray) -> list[int]:
    years = da.time.dt.year.values
    uniq, counts = np.unique(years, return_counts=True)
    return [int(y) for y, c in zip(uniq, counts) if c == 12]


def annual_means(da: xr.DataArray, min_months: int = 10) -> xr.DataArray:
    """Per-cell calendar-year mean; cells with fewer than `min_months` valid months are NaN.
    Only calendar years with all 12 time steps in the file are returned."""
    years = _complete_years(da)
    sub = da.sel(time=da.time.dt.year.isin(years))
    grouped = sub.groupby("time.year")
    mean = grouped.mean("time", skipna=True)
    count = sub.notnull().groupby("time.year").sum("time")
    return mean.where(count >= min_months)


def annual_global_series(da: xr.DataArray, method: str = "cos") -> dict[int, float]:
    """GISTEMP's J-D convention: annual value = mean of the 12 monthly global means.
    method="cos": cos(lat)-weighted over valid cells; "three_band": GISTEMP-style zones."""
    years = _complete_years(da)
    sub = da.sel(time=da.time.dt.year.isin(years))
    monthly = three_band_mean(sub) if method == "three_band" else global_mean(sub)
    annual = monthly.groupby("time.year").mean()
    return {int(y): float(v) for y, v in zip(annual.year.values, annual.values)}


# ------------------------------------------------------------------ published series
def read_giss_csv(path: str | Path) -> dict[int, float]:
    out: dict[int, float] = {}
    with open(path, newline="") as fh:
        rows = list(csv.reader(fh))
    header_idx = next(i for i, r in enumerate(rows) if r and r[0] == "Year")
    col = rows[header_idx].index("J-D")
    for r in rows[header_idx + 1:]:
        if not r or not r[0].strip().isdigit():
            continue
        v = r[col].strip()
        if v.startswith("*"):
            continue
        out[int(r[0])] = float(v)
    return out


def compare_series(ours: dict[int, float], published: dict[int, float]) -> dict:
    years = sorted(set(ours) & set(published))
    diffs = np.array([ours[y] - published[y] for y in years])
    worst = years[int(np.argmax(np.abs(diffs)))] if years else None
    return {
        "years": years,
        "n": len(years),
        "max_abs_diff": float(np.max(np.abs(diffs))) if years else float("nan"),
        "worst_year": worst,
        "mean_diff": float(diffs.mean()) if years else float("nan"),
        "rmse": float(np.sqrt((diffs ** 2).mean())) if years else float("nan"),
        "frac_within_0p02": float((np.abs(diffs) <= 0.02 + 1e-9).mean()) if years else float("nan"),
    }


# ------------------------------------------------------------------ encoding
def encode_frame(arr) -> str:
    a = np.asarray(arr, dtype="float64")
    finite = np.isfinite(a)
    if np.any(np.abs(a[finite]) * SCALE > 32767):
        raise ValueError("value out of int16 centi-kelvin range")
    q = np.full(a.shape, MISSING_INT16, dtype="<i2")
    q[finite] = np.round(a[finite] * SCALE).astype("<i2")
    return base64.b64encode(q.tobytes()).decode("ascii")


def decode_frame(text: str, shape) -> np.ndarray:
    q = np.frombuffer(base64.b64decode(text), dtype="<i2").reshape(shape)
    out = q.astype("float64") / SCALE
    out[q == MISSING_INT16] = np.nan
    return out
