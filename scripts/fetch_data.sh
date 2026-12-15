#!/usr/bin/env bash
# Re-download raw inputs and verify checksums (fails if upstream changed).
set -euo pipefail
cd "$(dirname "$0")/../data/raw"
curl -sSfLo air.2x2.1200.mon.anom.comb.nc https://downloads.psl.noaa.gov/Datasets/gistemp/combined/1200km/air.2x2.1200.mon.anom.comb.nc
curl -sSfLo GLB.Ts+dSST.csv https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv
curl -sSfLo ne_110m_coastline.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_coastline.geojson
sha256sum --check ../SHA256SUMS
