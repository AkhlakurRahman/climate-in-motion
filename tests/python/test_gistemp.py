"""Unit tests for the GISTEMP reduction pipeline (written before the implementation)."""
import math
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
import xarray as xr

from cim_pipeline import gistemp as g

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"


def synthetic(values=None, years=(2000, 2001), lon0=1.0):
    """2x2 degree grid shaped like the PSL file: lat 89..-89 (descending), lon 1..359."""
    lat = np.arange(89, -90, -2, dtype="float32")
    lon = np.arange(lon0, 360, 2, dtype="float32")
    time = pd.date_range(f"{years[0]}-01-01", f"{years[-1]}-12-01", freq="MS")
    if values is None:
        values = np.zeros((time.size, lat.size, lon.size), dtype="float32")
    return xr.DataArray(values, coords={"time": time, "lat": lat, "lon": lon},
                        dims=("time", "lat", "lon"), name="air")


# ---------------------------------------------------------------- coordinates
def test_normalize_puts_lon_in_minus180_180_ascending_and_lat_north_first():
    da = synthetic()
    da = da + da.lon  # value equals original 0..360 longitude
    out = g.normalize_grid(da)
    assert float(out.lon[0]) == -179.0 and float(out.lon[-1]) == 179.0
    assert np.all(np.diff(out.lon.values) > 0)
    assert float(out.lat[0]) == 89.0 and float(out.lat[-1]) == -89.0
    # value carried with its coordinate: new lon -179 was old lon 181
    assert float(out.sel(lon=-179.0).isel(time=0, lat=0)) == 181.0
    assert float(out.sel(lon=1.0).isel(time=0, lat=0)) == 1.0


def test_normalize_flips_ascending_latitude():
    da = synthetic().isel(lat=slice(None, None, -1))
    out = g.normalize_grid(da)
    assert float(out.lat[0]) == 89.0


def test_validate_grid_accepts_regular_global_grid():
    info = g.validate_grid(g.normalize_grid(synthetic()))
    assert info == {"nlat": 90, "nlon": 180, "dlat": 2.0, "dlon": 2.0,
                    "lat_range": [-89.0, 89.0], "lon_range": [-179.0, 179.0]}


def test_validate_grid_rejects_gap():
    da = g.normalize_grid(synthetic()).drop_isel(lon=[10])
    with pytest.raises(ValueError):
        g.validate_grid(da)


# ------------------------------------------------------------ area weighting
def test_area_weights_are_cosine_latitude():
    w = g.area_weights(xr.DataArray([89.0, 0.0, -60.0], dims="lat"))
    np.testing.assert_allclose(w.values, [math.cos(math.radians(89)), 1.0, 0.5], rtol=1e-12)


def test_weighted_mean_of_constant_field_is_constant():
    da = g.normalize_grid(synthetic()) + 1.5
    m = g.global_mean(da.isel(time=0))
    assert abs(float(m) - 1.5) < 1e-6


def test_weighted_mean_hemisphere_step_is_half():
    da = g.normalize_grid(synthetic())
    da = xr.where(da.lat > 0, 1.0, 0.0) + da * 0
    assert abs(float(g.global_mean(da.isel(time=0))) - 0.5) < 1e-6


def test_weighted_mean_is_not_simple_mean():
    da = g.normalize_grid(synthetic())
    da = xr.where(np.abs(da.lat) > 60, 1.0, 0.0) + da * 0
    m = float(g.global_mean(da.isel(time=0)))
    # area fraction poleward of 60 deg is 1 - sin(60) = 0.134; simple mean would be 0.333
    assert abs(m - (1 - math.sin(math.radians(60)))) < 0.003


def test_weighted_mean_skips_missing_cells_and_renormalises():
    da = g.normalize_grid(synthetic()) + 2.0
    da = da.where(da.lat < 0)  # NH missing
    assert abs(float(g.global_mean(da.isel(time=0))) - 2.0) < 1e-6


def test_band_mean_restricts_latitudes():
    da = g.normalize_grid(synthetic())
    da = xr.where(da.lat >= 64, 3.0, 0.0) + da * 0
    assert abs(float(g.band_mean(da.isel(time=0), 64, 90)) - 3.0) < 1e-6
    assert abs(float(g.band_mean(da.isel(time=0), -23.5, 23.5))) < 1e-6


def test_three_band_mean_equals_global_mean_for_complete_field():
    da = g.normalize_grid(synthetic())
    da = da + np.sin(np.deg2rad(da.lat)) ** 2 + 0.1 * np.cos(np.deg2rad(da.lon))
    f = da.isel(time=0)
    assert abs(float(g.three_band_mean(f)) - float(g.global_mean(f))) < 0.01


def test_three_band_mean_keeps_band_weights_when_coverage_is_uneven():
    da = g.normalize_grid(synthetic()).isel(time=0)
    f = xr.where(da.lat > 23.6, 1.0, 0.0) + da * 0
    # remove most of the southern extratropics: plain cos-weighting would overweight the NH band
    f = f.where(~((f.lat < -23.6) & (f.lon > -150)))
    assert abs(float(g.three_band_mean(f)) - g.BAND_WEIGHTS[2]) < 0.005
    assert float(g.global_mean(f)) > g.BAND_WEIGHTS[2] + 0.05


# ------------------------------------------------------------ annual frames
def test_annual_means_require_min_valid_months():
    da = g.normalize_grid(synthetic(years=(2000, 2000))) + 1.0
    # cell (0,0) loses 3 months -> 9 valid -> missing; cell (0,1) loses 2 -> 10 valid -> kept
    da[0:3, 0, 0] = np.nan
    da[0:2, 0, 1] = np.nan
    ann = g.annual_means(da, min_months=10)
    assert list(ann.year.values) == [2000]
    assert np.isnan(ann.isel(year=0, lat=0, lon=0))
    assert float(ann.isel(year=0, lat=0, lon=1)) == pytest.approx(1.0)


def test_annual_means_drop_incomplete_years():
    da = g.normalize_grid(synthetic(years=(2000, 2001))).isel(time=slice(0, 18))
    ann = g.annual_means(da)
    assert list(ann.year.values) == [2000]


def test_annual_global_series_is_mean_of_monthly_global_means():
    vals = np.zeros((12, 90, 180), dtype="float32")
    for m in range(12):
        vals[m] = m  # monthly global mean = m
    da = g.normalize_grid(synthetic(vals, years=(2000, 2000)))
    s = g.annual_global_series(da)
    assert s[2000] == pytest.approx(5.5)


# ------------------------------------------------------------ published series
def test_read_giss_csv_parses_jd_and_missing(tmp_path):
    p = tmp_path / "GLB.csv"
    p.write_text(
        "Land-Ocean: Global Means\n"
        "Year,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON\n"
        "1880,-.19,-.25,-.09,-.16,-.10,-.21,-.18,-.10,-.14,-.23,-.22,-.18,-.17,***,***,-.12,-.16,-.20\n"
        "2026,1.08,1.23,1.30,1.16,1.13,1.17,1.24,1.44,1.39,1.54,1.72,***,***,1.29,1.12,1.20,1.29,1.55\n")
    s = g.read_giss_csv(p)
    assert s[1880] == pytest.approx(-0.17)
    assert 2026 not in s


def test_compare_series_reports_stats():
    r = g.compare_series({2000: 0.40, 2001: 0.52, 1999: 0.1}, {2000: 0.39, 2001: 0.55})
    assert r["years"] == [2000, 2001]
    assert r["max_abs_diff"] == pytest.approx(0.03)
    assert r["mean_diff"] == pytest.approx(-0.01)


# ------------------------------------------------------------ encoding
def test_encode_decode_roundtrip_with_missing():
    arr = np.array([[0.0, 1.234, -2.5], [np.nan, 15.0, -0.004]], dtype="float32")
    enc = g.encode_frame(arr)
    dec = g.decode_frame(enc, arr.shape)
    assert np.isnan(dec[1, 0])
    np.testing.assert_allclose(dec[~np.isnan(arr)], np.round(arr[~np.isnan(arr)], 2), atol=1e-6)


def test_encode_rejects_out_of_range():
    with pytest.raises(ValueError):
        g.encode_frame(np.array([400.0]))


# ------------------------------------------------------------ real data (integration)
REAL = RAW / "air.2x2.1200.mon.anom.comb.nc"
PUB = RAW / "GLB.Ts+dSST.csv"


@pytest.mark.skipif(not (REAL.exists() and PUB.exists()), reason="raw data not downloaded")
def test_real_file_grid_and_published_match():
    da = g.load_psl(REAL)
    info = g.validate_grid(da)
    assert info["nlat"] == 90 and info["nlon"] == 180
    ours = g.annual_global_series(da)
    pub = g.read_giss_csv(PUB)
    # matched-method target from the review: 0.02 K for a selected comparison year
    for year in (1951, 1980, 2000, 2020, 2025):
        assert abs(ours[year] - pub[year]) <= 0.02, (year, ours[year], pub[year])
    # every year since 1950 (near-complete coverage) meets the matched-method target
    assert all(abs(ours[y] - pub[y]) <= 0.02 for y in pub if 1950 <= y <= max(ours))
    # sparse 1880s: documented, explained residual (coverage/averaging method), not hidden
    assert max(abs(ours[y] - pub[y]) for y in pub if y in ours) < 0.035
    three = g.annual_global_series(da, method="three_band")
    rms = lambda s: np.sqrt(np.mean([(s[y] - pub[y]) ** 2 for y in s if y in pub]))  # noqa: E731
    assert rms(three) < rms(ours) < 0.015
