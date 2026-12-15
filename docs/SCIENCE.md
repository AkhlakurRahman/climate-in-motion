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

## Learning layer
`src/learning/content.js`: one prediction and a 30 s + 90 s oral prompt per scene; model answers are
tested to contain their key terms; the five M6 teach-back targets (anomaly vs absolute, unequal warming,
absorbed vs emitted, delayed response, wind vs transport) are each covered. External validation
(novice teach-back ≥ 4/5, professor review) is **pending (M6)** and not self-certified.
