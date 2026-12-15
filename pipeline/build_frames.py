"""Build the demo data payload and the M1 validation report from raw downloads.

Usage: .venv/bin/python pipeline/build_frames.py
Outputs:
  src/generated/climate_data.json   (embedded in dist/index.html at build time)
  results/m1_validation.json        (checksums, grid checks, comparison with NASA published series)
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cim_pipeline import gistemp as g  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
NC = RAW / "air.2x2.1200.mon.anom.comb.nc"
PUB = RAW / "GLB.Ts+dSST.csv"
COAST = RAW / "ne_110m_coastline.geojson"
FRAME_YEARS = [1880, 1890, 1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970,
               1980, 1990, 2000, 2010, 2015, 2020, 2023, 2024, 2025]
MIN_MONTHS = 10
REGIONS = {
    "global": (-90, 90), "nh": (0, 90), "sh": (-90, 0),
    "arctic": (64, 90), "tropics": (-23.5, 23.5), "antarctic": (-90, -64),
}


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def coastline_polylines(path: Path, step: float = 0.1) -> list[list[float]]:
    gj = json.loads(path.read_text())
    out = []
    for feat in gj["features"]:
        geom = feat["geometry"]
        lines = geom["coordinates"] if geom["type"] == "MultiLineString" else [geom["coordinates"]]
        for line in lines:
            flat = []
            for lon, lat in line:
                flat += [round(lon / step) * step, round(lat / step) * step]
            out.append([round(v, 1) for v in flat])
    return out


def main() -> None:
    da = g.load_psl(NC)
    grid = g.validate_grid(da)
    ann = g.annual_means(da, MIN_MONTHS)
    series = g.annual_global_series(da)
    pub = g.read_giss_csv(PUB)
    cmp = g.compare_series(series, pub)
    last_year = int(ann.year.values[-1])
    years = [y for y in FRAME_YEARS if y <= last_year]

    frames, stats = {}, {}
    for y in years:
        f = ann.sel(year=y)
        frames[str(y)] = g.encode_frame(f.values)
        valid = f.notnull()
        w = g.area_weights(f.lat).broadcast_like(f)
        st = {k: round(float(g.band_mean(f, *v)), 3) for k, v in REGIONS.items()}
        st["coverage_area_pct"] = round(float(w.where(valid).sum() / w.sum() * 100), 1)
        st["missing_cells"] = int((~valid).sum())
        st["published_jd"] = pub.get(y)
        st["pipeline_jd"] = round(series[y], 3)
        stats[str(y)] = st

    zonal = {str(y): [None if np.isnan(v) else round(float(v), 2)
                      for v in ann.sel(year=y).mean("lon", skipna=True).values] for y in years}

    payload = {
        "meta": {
            "product": "NASA GISTEMP v4, 1200 km smoothing, combined land-ocean (LOTI), via NOAA PSL 2x2 deg grid",
            "variable": "surface air temperature anomaly", "units": "K (= degC difference)",
            "baseline": "1951-1980 mean", "grid": grid,
            "layout": "row-major, row 0 = 89N, col 0 = 179W; int16 centi-K little-endian base64; -32768 = missing",
            "annual_rule": f"calendar-year mean per cell; missing if fewer than {MIN_MONTHS} valid months",
            "source_file": NC.name, "source_sha256": sha256(NC),
            "source_url": "https://downloads.psl.noaa.gov/Datasets/gistemp/combined/1200km/air.2x2.1200.mon.anom.comb.nc",
            "published_url": "https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv",
            "citation": "GISTEMP Team, 2026: GISS Surface Temperature Analysis (GISTEMP), version 4. NASA Goddard Institute for Space Studies. Lenssen et al. (2024), J. Geophys. Res. Atmos., doi:10.1029/2023JD040179. Gridded data provided by NOAA PSL, Boulder, Colorado, USA.",
            "license": "NASA GISTEMP data: public, no restrictions (US Government work); NOAA PSL redistribution, acknowledge PSL. Coastlines: Natural Earth 110m, public domain.",
            "data_modified": "2026-12-09", "last_complete_year": last_year,
        },
        "years": years,
        "frames": frames,
        "stats": stats,
        "zonal": zonal,
        "lat": [float(v) for v in da.lat.values],
        "series": {"years": sorted(series), "pipeline": [round(series[y], 3) for y in sorted(series)],
                   "published": [pub.get(y) for y in sorted(series)]},
        "coast": coastline_polylines(COAST),
    }
    out = ROOT / "src" / "generated" / "climate_data.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, separators=(",", ":")))

    diffs = {y: round(series[y] - pub[y], 4) for y in cmp["years"]}
    series3 = g.annual_global_series(da, method="three_band")
    cmp3 = g.compare_series(series3, pub)
    early = [y for y in cmp["years"] if y < 1900]
    late = [y for y in cmp["years"] if y >= 1950]
    report = {
        "method_sensitivity": {
            "cos_weighted": {k: v for k, v in cmp.items() if k != "years"},
            "three_band_gistemp_style": {k: v for k, v in cmp3.items() if k != "years"},
            "cos_max_abs_1880_1899": max(abs(series[y] - pub[y]) for y in early),
            "three_band_max_abs_1880_1899": max(abs(series3[y] - pub[y]) for y in early),
            "cos_max_abs_1950_on": max(abs(series[y] - pub[y]) for y in late),
            "three_band_max_abs_1950_on": max(abs(series3[y] - pub[y]) for y in late),
        },
        "gate": "M1",
        "checksums": {p.name: sha256(p) for p in (NC, PUB, COAST)},
        "grid": grid,
        "time_range": [str(da.time.values[0])[:7], str(da.time.values[-1])[:7]],
        "frame_years": years,
        "frame_missing_cells": {y: stats[y]["missing_cells"] for y in stats},
        "frame_coverage_area_pct": {y: stats[y]["coverage_area_pct"] for y in stats},
        "comparison_all_years": {k: v for k, v in cmp.items() if k != "years"},
        "comparison_frame_years": {str(y): {"pipeline": round(series[y], 3), "published": pub[y],
                                            "diff": diffs[y]} for y in years},
        "largest_10_abs_diffs": sorted(diffs.items(), key=lambda kv: -abs(kv[1]))[:10],
        "payload_bytes": out.stat().st_size,
    }
    rep = ROOT / "results" / "m1_validation.json"
    rep.parent.mkdir(parents=True, exist_ok=True)
    rep.write_text(json.dumps(report, indent=1))
    print(json.dumps({k: report[k] for k in ("method_sensitivity", "time_range", "comparison_all_years",
                                             "largest_10_abs_diffs", "payload_bytes")}, indent=1))
    print("frame years:", json.dumps(report["comparison_frame_years"]))
    print("coverage %:", report["frame_coverage_area_pct"])


if __name__ == "__main__":
    main()
