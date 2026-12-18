# Climate in Motion

An offline, beginner-friendly scroll story of the climate system in seven chapters, built for the
Leipzig "Dynamics of the Global Climate System" course (Summer 2026). One self-contained file:
`dist/index.html` (Three.js r187, data, styles and scripts inlined; no network access). v0.3.0.

1. **Observed warming** (measured): NASA GISTEMP v4, 1200 km, land-ocean, 2° grid via NOAA PSL;
   anomalies relative to 1951–1980 on a 3D globe, 1880–2025.
2. **Energy balance** (toy model): S₀/4 disc-vs-sphere geometry, CO₂ forcing 5.35 ln(C/280),
   illustrative aerosol cooling, transient vs equilibrium warming (ΔR = F + λΔT).
3. **Wind and ocean** (idealised model): Ekman spiral and net transport τ/(ρf), 90° to the wind.
4. **Seawater density** (model): linear equation of state in T, S and p; a parcel sinks or rises
   continuously to its neutral depth in a stratified column.
5. **Overturning** (model): Stommel two-box model, time-integrated; thermal vs saline driving,
   reversal and hysteresis under freshwater forcing, live bifurcation plot.
6. **Sea ice** (model): bottom growth with the Stefan √t law, melt season, free drift right or
   left of the wind by hemisphere.
7. **Ice sheet & sea level** (model): accumulation, melt and calving; sea-level equivalent
   (1000 Gt ≈ 2.8 mm), floating-shelf melt ≈ no rise, thermal expansion, lecture budget.

Each chapter is a sequence of scroll steps: one sentence, one camera move, one highlighted control,
a cause→effect chain and labels on the 3D objects; "Why?" and "Equation" drawers cite the lecture
slides. Predictions and oral-exam prompts (timer and model answer) are kept. Text/table view,
keyboard control, reduced motion and a 2D no-WebGL fallback are built in. Toy models and
illustrative numbers are labelled. Not a forecast; not an official University of Leipzig product.

v0.3.0 (CIM-03) explains everything in place: every Equation drawer lists each symbol with its meaning,
its live value in the running model (▲/▼ while it changes) and what changing it does; every arrow in
the cause→effect chain says what it does; every 3D arrow is labelled with what it is and its value
(sea ice now shows the full free-drift force balance); phones get a compact step-by-step control dock.
Numeric checks of every model against theory: `docs/SCIENCE-AUDIT.md`.

## Use
Open `dist/index.html` in a current browser (double-click works; no server).
Keys: `1`–`7` chapters · `J` / `K` next / previous step · `←` `→` main control · `Space` play ·
`R` reset · `T` text view · `M` reduce motion · `?` help.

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
- `src/science/` pure, tested physics and data functions (projection, colour scale, energy, Ekman,
  density, Stommel, sea ice, ice sheet) · `src/story/` chapters and scroll engine · `src/render/` labels, charts
- `src/scenes/` the seven chapter scenes; `src/learning/` predictions and oral prompts
- `models/` original procedural 3D assets with text descriptions (see `models/README.md`)
- `docs/DATA.md` provenance, licence, validation · `docs/SCIENCE.md` equations, assumptions, tests
- `qa/` test logs, browser results, screenshots · `results/` data validation report

## Credits and licences
Code and procedural models: MIT, Md Akhlakur Rahman. Data: NASA GISS GISTEMP v4 (public),
gridded by NOAA PSL; coastlines Natural Earth (public domain). Three.js: MIT.
