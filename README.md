# Climate in Motion

An offline, beginner-friendly 3D explainer of three climate balances, built for the Leipzig
"Dynamics of the Global Climate System" course (Summer 2026). One self-contained file:
`dist/index.html` (Three.js r187, data, styles and scripts inlined; no network access).

1. **Observed warming** (measured): NASA GISTEMP v4, 1200 km, land-ocean, 2° grid via NOAA PSL;
   anomalies relative to 1951–1980 on a 3D globe, 1880–2025.
2. **Energy balance** (toy model): S₀/4 disc-vs-sphere geometry, CO₂ forcing 5.35 ln(C/280),
   illustrative aerosol cooling, transient vs equilibrium warming (ΔR = F + λΔT).
3. **Wind and ocean** (idealised model): Ekman spiral and net transport τ/(ρf), 90° to the wind.

Each scene follows Observe → Predict → Explore → Explain → Inspect → Speak (oral-exam prompts with
timer and model answer). Text/table view, keyboard control, reduced motion and a 2D no-WebGL
fallback are built in. Not a forecast; not an official University of Leipzig product.

## Use
Open `dist/index.html` in a current browser (double-click works; no server).
Keys: `1` `2` `3` scenes · `←` `→` year / step · `Space` play · `R` reset · `T` text view ·
`M` reduce motion · `?` help.

## Rebuild and test
```
uv venv .venv && uv pip install --python .venv/bin/python -r requirements.lock.txt
scripts/fetch_data.sh                      # downloads raw data, verifies data/SHA256SUMS
.venv/bin/python pipeline/build_frames.py  # → src/generated/climate_data.json, results/m1_validation.json
.venv/bin/python -m pytest                 # pipeline tests (20)
npm install && npm test                    # science/unit tests (node:test)
npm run build                              # → dist/index.html
npm run e2e                                # Playwright browser QA → qa/e2e-*.json, qa/screenshots/
npm run package                            # → release/*-source.zip, *-demo.html, MANIFEST
```
Browser tests use a cached Chromium (`CIM_CHROME` env var to override the path).

## Layout
- `pipeline/` Python/xarray reduction (`cim_pipeline/gistemp.py`, `build_frames.py`)
- `src/science/` pure, tested physics and data functions (projection, colour scale, energy, Ekman)
- `src/scenes/` the three scenes; `src/learning/` predictions and oral prompts
- `models/` original procedural 3D assets with text descriptions (see `models/README.md`)
- `docs/DATA.md` provenance, licence, validation · `docs/SCIENCE.md` equations, assumptions, tests
- `qa/` test logs, browser results, screenshots · `results/` data validation report

## Credits and licences
Code and procedural models: MIT, Md Akhlakur Rahman. Data: NASA GISS GISTEMP v4 (public),
gridded by NOAA PSL; coastlines Natural Earth (public domain). Three.js: MIT.
