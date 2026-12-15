# Science contract (equations, parameters, assumptions, tests)

Each scene states system boundary, governing balance, parameters with units, assumptions,
validity and lecture anchor (plan PDF "truth layer"). Limit/sign checks are automated.

## Scene 1 · Observed warming (measured)
- Data and validation: see `docs/DATA.md` and `results/m1_validation.json`.
- Global/area means: Σ cos φ · T′ / Σ cos φ over valid 2° boxes.
- Tests: `tests/python/test_gistemp.py` (20), `tests/node/projection|colormap|climateData.test.mjs`.
- Projection check: texture u = (λ+180)/360, v = (φ+90)/180; 3D vertex x = cos φ cos λ, y = sin φ,
  z = −cos φ sin λ; verified against THREE.SphereGeometry vertices and by clicking Leipzig in the
  browser (reads 51°N 12°E, +2.22 K in 2025, identical to the payload).

## Scene 2 · Energy balance (toy model; lecture 01 Basics II.2–II.4)
| Symbol | Value | Source / status |
|---|---|---|
| S₀ | 1360 W m⁻² | lecture |
| α | 0.3 | lecture |
| F_CO₂ | 5.35 ln(C/280) W m⁻² | Myhre et al. 1998; F₂ₓ = 3.71 |
| λ | −1.25 W m⁻² K⁻¹ | assumption → ECS 2.97 K (≈ AR6 best estimate 3 K) |
| C_eff | 1025·3990·100 J m⁻² K⁻¹ | assumption: 100 m mixed layer → τ ≈ 10.4 yr |
| aerosol | 0 … −2 W m⁻² | illustrative only (AR6 ≈ −1.1, very uncertain) |
Balance: C dΔT/dt = F + λΔT (exact exponential step). Not valid for forecasts: one box, no deep ocean,
constant feedback, no carbon cycle. Tests (`energy.test.mjs`): 4:1 geometry, 340/238 W m⁻², T_e ≈ 255 K,
zero, sign, doubling, log scaling, λ<0, equilibrium ΔR = 0, 63 % at τ, restoration, OLR = ASR − ΔR.

## Scene 3 · Ekman layer (idealised; lecture 03 Ocean IV)
| Symbol | Value | Status |
|---|---|---|
| τ | ρ_air C_D U², ρ_air = 1.22, C_D = 1.3×10⁻³ | assumption: constant drag |
| M | τ/(ρ f) per metre width, 90° right (NH) / left (SH) | steady Ekman balance |
| v(z) | V₀ e^(−z/D) turned by −s(π/4 + z/D), V₀ = τ/(ρ√(A_z|f|)) | classical spiral |
| A_z | 0.05 m² s⁻¹ | assumption; D = √(2A_z/|f|) ≈ 31 m at 45° |
Excluded |φ| < 5° (f → 0), coasts, sea floor, unsteady wind. 45° surface angle labelled idealised.
Tests (`ekman.test.mjs`): f sign, stress, |M|, 90° right, hemisphere reversal, zero stress, equator
exclusion, 45° surface, e^(−z/D) decay and turning, spiral integral = bulk transport (0.2 %),
transport independent of A_z.

## Scene 4 · Seawater density (toy model; lecture 03 Ocean, slides 1 and 4)
| Symbol | Value | Status |
|---|---|---|
| ρ(T,S,p) | ρ₀[1 − α(T−T₀) + β(S−S₀) + γp] | linear equation of state (lecture form) |
| ρ₀, T₀, S₀ | 1027 kg m⁻³, 10 °C, 35 g kg⁻¹ | reference state |
| α, β, γ | 1.67×10⁻⁴ K⁻¹, 7.8×10⁻⁴ (g/kg)⁻¹, 4.39×10⁻¹⁰ Pa⁻¹ | typical textbook values (assumption) |
| p | ρ₀ g z, g = 9.81 m s⁻² | hydrostatic, relative to the surface |
| column | T = 1 + 17 e^(−z/700 m) °C, S = 34.7 + 0.5 e^(−z/400 m) g kg⁻¹, 0–3000 m | illustrative stratified profile |
| parcel speed | 800 m per model-second per kg m⁻³ of Δρ, capped at 250 | illustrative animation rate, not a real sinking speed |
Buoyancy compares potential densities (σ, pressure term cancels at the same depth); the neutral depth is
found by bisection; the parcel never crosses it. Sliders: T −2…30 °C, S 30…40 g kg⁻¹, depth 0…3000 m.
Tests (`density.test.mjs`, `densityContent.test.mjs`): ρ(T₀,S₀,0) = ρ₀; ∂ρ/∂T < 0, ∂ρ/∂S > 0, ∂ρ/∂p > 0;
all slider corners within 1000–1050 kg m⁻³; stable column; pressure cancels in buoyancy; ambient water's
neutral depth = its own depth; float/floor limits; monotonic, converging parcel motion; prediction answer
(4 °C surface parcel → ≈ 2350 m) = model.

## Scene 5 · Stommel two-box overturning (toy model; lecture 03 Ocean, slide 7)
Convention exactly as on the slide: **box 1 = high latitudes (cold), box 2 = low latitudes (warm)**;
ρᵢ = ρ₀(1 − αTᵢ + βSᵢ); q = k(ρ₁ − ρ₂)/ρ₀ = k[α(T₂ − T₁) − β(S₂ − S₁)]; **q > 0 = sinking in box 1** (thermal mode).
Ṫ₁ = (T₁* − T₁)/τ_T + |q|(T₂ − T₁), Ṫ₂ = (T₂* − T₂)/τ_T − |q|(T₂ − T₁), Ṡ₁ = −H + |q|(S₂ − S₁), Ṡ₂ = H − |q|(S₂ − S₁).
The slide writes q for the q > 0 case; reversed flow still exchanges |q|. Note: the study walkthrough
`Study plan/A.4 …` numbers the boxes the other way (box 1 = low latitudes); the app follows the slide.
| Symbol | Value | Status |
|---|---|---|
| α, β | 1.67×10⁻⁴ K⁻¹, 7.8×10⁻⁴ (kg/g) | as chapter 4 |
| T₂* − T₁* | 20 K (slider 0–30), τ_T → 0 (T held at T*) | assumption |
| k | thermal-only q = 0.02 yr⁻¹ ≈ 18 Sv with box volume 2.84×10¹⁶ m³ | illustrative scaling |
| H | virtual salt flux g kg⁻¹ yr⁻¹, shown as fresh-water Sv = H·V/(S₀·yr) | assumption |
Steady states (fixed T): E = x|1 − x|, x = βΔS/(αΔT), E = βH/(kα²ΔT²), q/q_T = 1 − x; bistable for
0 < E < 1/4, tipping (saddle-node) at E = 1/4. The app's tipping value (≈ 0.55 Sv) is a property of this
scaling; the lecture figure shows ≈ 0.1 Sv for comprehensive models — read the shape, not the number.
Tests (`stommel.test.mjs`, `stommelContent.test.mjs`, e2e gate M9): sign convention (thermal-only q > 0,
saline-only q < 0), q = k(ρ₁ − ρ₂), salt conservation, analytic steady states and stability, RK4 integration
converges to both stable branches, collapse beyond E = 1/4, hysteresis sweep (collapse ≈ 0.25, recovery ≈ 0),
prediction answer agrees with the model; browser: analytic state via UI, reversal with particles, hysteresis
through the UI, salt conserved, labels readable, plot dot, fallbacks.

## Scene 6 · Sea ice (toy model; lecture 05 Cryosphere, slides 2–3, 6–7)
Growth (slide 3): F_c = k_i(T_a − T_f)/h, F_c + L_f ρ_i ḣ = 0 → ḣ = −k_i(T_a − T_f)/(L_f ρ_i h), T_f = −1.8 °C;
stepped exactly as h² ← h² + 2k_i(T_f − T_a)Δt/(ρ_i L_f) (Stefan, valid from open water). No growth for T_a ≥ T_f.
Melt: illustrative 1 cm day⁻¹ K⁻¹ above 0 °C (not from the lecture; real melt is mostly radiative); nothing between T_f and 0 °C.
Drift (slides 6–7, free drift ∇·σ = 0): 0 = ρ_aC_a|u_a|u_a + ρ_wC_w|u_o − u|R_θ(u_o − u) − m f k×(u − u_o), where the
sea-surface tilt term is taken to balance a geostrophic ocean current (−mg∇h = m f k×u_o). Solved exactly in complex
form v = τ_a/(ρ_wC_w|v|e^{iθ} + i m f), |v| by bisection; θ and f change sign in the south.
| Symbol | Value | Status |
|---|---|---|
| k_i, ρ_i, L_f | 2.0 W m⁻¹ K⁻¹, 917 kg m⁻³, 3.34×10⁵ J kg⁻¹ | typical values (assumption) |
| C_a, C_w, ρ_w | 0.0012, 0.0055, 1000 kg m⁻³ | slide 6 |
| ρ_a, θ | 1.3 kg m⁻³, 20° (slide range 0–34°) | assumption |
| φ | ±80°, ocean at rest in the UI | assumption |
Checks: 120 days at −20 °C from 0.1 m → 1.57 m; wind factor √(ρ_aC_a/ρ_wC_w) = 1.7 %; 10 m s⁻¹ wind at 80°N, 1.5 m ice →
≈ 0.16 m s⁻¹, ≈ 31–34° right of the wind. Snow cover, ocean heat flux, internal ice stress and ridging are not modelled.
Tests (`seaice.test.mjs`, `seaiceContent.test.mjs`, e2e gate M10): slide-3 rate, no growth at/above T_f, Stefan law
independent of step size and √t, thinner/colder grows faster, melt season, free-drift limiting cases, NH right / SH
left mirror, ice moves with the current without wind, slide-7 balance residual < 10⁻⁹ N m⁻² and scales; browser:
no growth in the UI, Stefan law via the UI, 3D thickness = h, labels, melt, hemisphere drift, plot dot, fallbacks, mobile.

## Scene 7 · Ice sheet & sea level (toy model; lecture 05 Cryosphere slides 10, 13; 04 Ocean thermodynamics slide 5)
Sea-level equivalent (05 slide 13): Δh = Δm/(ρ_w A_o), A_o = 0.7·4πR_E² = 3.57×10¹⁴ m², ρ_w = 1000 kg m⁻³ →
1000 Gt = 10¹⁵ kg ≈ 2.80 mm (the slide rounds A_o to 3.6×10¹⁴ m² and the result to 3 mm).
Mass balance: dM/dt = accumulation − melt − calving (Gt yr⁻¹); sea-level rate = −(dM/dt)·SLE. Grounded vs floating ice
(slide 10, grounding line): floating ice already displaces its own mass of sea water (Archimedes), so melting it adds only
m(1/ρ_fresh − 1/ρ_sea)/A_o ≈ 2.6 % of the grounded value (fresh-water dilution only).
Thermosteric (04 slide 5): Δh = αΔH/(ρc_pA_o), ε = α/(ρc_pA_o) = 0.11×10⁻²⁴ m J⁻¹ with α = 1.67×10⁻⁴ K⁻¹,
ρ = 1027 kg m⁻³, c_p = 3990 J kg⁻¹ K⁻¹ (same values as scenes 2 and 4; lecture ε ≈ 0.12×10⁻²⁴).
Budget since the 1990s (04 slide 5): 3.2 mm yr⁻¹ = Greenland 0.4 + Antarctica 0.3 + glaciers 0.6 + thermosteric remainder 1.9.
| Symbol | Value | Status |
|---|---|---|
| A_o, ρ_w | 3.57×10¹⁴ m², 1000 kg m⁻³ | slide 13 |
| snowfall, melt, calving | 0–1000, 0–1000, 0–600 Gt yr⁻¹ (default 600/300/300, balanced) | illustrative, about Greenland-sized |
| floating shelf | 1000 Gt, melts at 100 Gt per model year | illustrative |
| ocean heat uptake | 0–3×10²² J yr⁻¹ | illustrative |
| profile, equilibrium line, gauge range | drawn, not to scale; gauge range adapts | illustrative geometry |
Checks: Greenland 0.4 mm yr⁻¹ ≈ 143 Gt yr⁻¹; 10²³ J of ocean heat ≈ 11 mm. Ice dynamics (flow law, grounding-line
migration, marine ice-sheet instability), glacial isostatic adjustment and regional sea-level patterns are not modelled.
Tests (`icesheet.test.mjs`, `icesheetContent.test.mjs`, e2e gate M11): slide-13 area and 1000 Gt ≈ 2.8 mm, signs
(loss raises, gain lowers), mass-balance arithmetic, floating melt < 3 % and exactly 0 for equal densities, ε in
0.10–0.14×10⁻²⁴ m J⁻¹, lecture budget sums; browser: balanced sheet → no change, 250 Gt yr⁻¹ loss × 10 yr, gain lowers
the sea, +2.80 mm readout, shelf melt < 3 % of land, thermosteric via the UI, total = sum, 3D gauge = total, labels,
spotlights, chain, plot dot, slide citations, lecture budget plot, text view, fallbacks, mobile.

## Learning layer
`src/learning/content.js`: one prediction and a 30 s + 90 s oral prompt per scene; model answers are
tested to contain their key terms; the five M6 teach-back targets (anomaly vs absolute, unequal warming,
absorbed vs emitted, delayed response, wind vs transport) are each covered. External validation
(novice teach-back ≥ 4/5, professor review) is **pending (M6)** and not self-certified.
