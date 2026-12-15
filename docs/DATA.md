# Data provenance (M1)

## Product
NASA GISTEMP v4, 1200 km smoothing radius, combined land + ocean (LOTI), monthly anomalies,
regridded to 2° × 2° and distributed by NOAA PSL.

- File: `air.2x2.1200.mon.anom.comb.nc` (342 146 735 B, `data_modified` 2026-12-09, 1880-01 … 2026-11)
- URL: https://downloads.psl.noaa.gov/Datasets/gistemp/combined/1200km/air.2x2.1200.mon.anom.comb.nc
- sha256: `5deeb739e79bcf45c6bc664378b0ab19b5de3f29bbea6b76fc9fd8cbbcdc08db`
- Baseline (reference period): 1951–1980 mean. Units: K (°C difference).
- Citation: GISTEMP Team (2026), GISS Surface Temperature Analysis (GISTEMP), version 4, NASA GISS;
  Lenssen, N. et al. (2024) "A NASA GISTEMPv4 observational uncertainty ensemble", JGR Atmospheres,
  doi:10.1029/2023JD040179. Gridded data provided by NOAA PSL, Boulder, Colorado, USA.
- License: NASA data are public (US Government work); acknowledge NOAA PSL when redistributing.

## Independent published series (same product)
- `GLB.Ts+dSST.csv`, NASA GISS v4 global land-ocean means, Last-Modified 2026-12-09.
- URL: https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv
- sha256: `013cf13e48b738c7a15e702c780d85bcc35bb16903e3ad98e88c74850d739b6a`

## Coastlines
Natural Earth 110 m coastline (public domain), sha256 `851f581ff5ffb844deed8ae1a9ce22e3c4bb3d74fa342cadb5d8e39b41ae7c3c`.
Used only as a drawn outline on the map/globe; rounded to 0.1°.

## Reduction (pipeline/cim_pipeline/gistemp.py)
1. Longitude 0–360 → [−180, 180), sorted; latitude north → south. Grid checked: regular 2°, 90 × 180, full sphere.
2. Annual frame per cell = calendar-year mean; missing if fewer than 10 valid months.
3. Global mean = cos(latitude)-weighted mean over valid cells, monthly; annual = mean of 12 monthly means (GISS "J-D").
4. Frames stored as int16 centi-kelvin (0.01 K, same as file precision), −32768 = missing.

## Validation result (results/m1_validation.json)
- All 146 complete years 1880–2025: RMSE 0.010 K, mean bias −0.001 K, 94 % of years within 0.02 K.
- Every year 1950–2025 within 0.02 K (max 0.017 K). Selected 2025: pipeline 1.197 K vs published 1.19 K.
- Largest differences 1880–1899 (max 0.033 K in 1883), when only ~82–86 % of the globe has data.
  Explanation: GISS combines latitude-zone means with fixed area weights and averages 8000 equal-area
  sub-boxes; our 2° cos-weighted mean over the regridded field weights the observed area differently
  when coverage is incomplete. A GISTEMP-style three-zone average reduces the max early difference to
  0.027 K and RMSE to 0.008 K, supporting this explanation. The published series is also rounded to 0.01 K.
  The tolerance was not relaxed: the residual is reported and tested (< 0.035 K early, ≤ 0.02 K since 1950).
