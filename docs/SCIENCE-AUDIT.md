# Science audit · CIM-03 (2026-12-18)

Self-audit by the implementing agent (Opus), not an expert review. Every number below was printed by
`node` from the model code (`src/science/*.js`) on 2026-12-18; the matching unit tests are in `tests/node/`.
Professor review (M6) is still open.

## Checks against theory (all passed)

| Chapter | Check | Model value | Expected |
|---|---|---|---|
| Energy | mean insolation S₀/4 · absorbed (1−α)S₀/4 | 340 · 238 W m⁻² | 340 · 238 (01 Basics) |
| Energy | emission temperature (238/σ)^¼ | 254.5 K | ≈ 255 K |
| Energy | doubling forcing 5.35 ln 2 · ECS = −F/λ | 3.71 W m⁻² · 2.97 K | 3.7 · ≈ 3 K (AR6 best estimate) |
| Energy | e-folding time C/|λ| (100 m mixed layer) | 10.4 yr | ρc_p h/|λ| |
| Energy | warming after 10 yr / equilibrium | 0.619 | 1 − e^(−10/10.37) = 0.619 |
| Ekman | integrated spiral vs τ/(ρf) at 45° N, 10 m s⁻¹ | 1.5004 vs 1.5004 m² s⁻¹ | equal |
| Ekman | surface angle · transport angle (N / S) | 45° right · 90° right / 90° left | 45° · ±90° |
| Ekman | decay depth √(2A_z/|f|) · surface speed | 31 m · 6.8 cm s⁻¹ | — |
| Density | ∂ρ/∂T · ∂ρ/∂S · ∂ρ/∂p | −0.172 kg m⁻³ K⁻¹ · +0.801 per g kg⁻¹ · +0.451 per MPa | signs: −, +, + |
| Density | compression at 3000 m | 1.33 % | ≈ 1–2 % |
| Density | neutral depth of a 4 °C surface parcel | 2261 m (interior, not the floor) | between surface and floor |
| Stommel | thermal overturning q_T | 18.0 Sv | O(10–20 Sv) |
| Stommel | RK4 steady state at E = 0.1 vs analytic x = (1 − √(1−4E))/2 | 0.1127 vs 0.1127 | equal |
| Stommel | salt S₁ + S₂ after 3000 model years | 70.000 | conserved |
| Stommel | tipping point E = ¼ as fresh water | 0.55 Sv | — |
| Sea ice | bottom growth at h = 1 m, T_a = −20 °C | 1.03 cm day⁻¹ | k ΔT/(ρ_i L_f h) |
| Sea ice | free drift at 10 m s⁻¹, 1 m ice, 80° N | 1.64 % of wind, 27.5° right (S: 27.5° left) | ~2 %, right (N) / left (S) |
| Sea ice | force balance residual τ_a + drag + Coriolis | 3×10⁻¹⁷ N m⁻² | 0 |
| Ice sheet | SLE of 1000 Gt · Gt per mm | 2.80 mm · 357 Gt | ≈ 3 mm (05 slide 13), ≈ 360 Gt mm⁻¹ |
| Ice sheet | floating vs grounded melt | 2.63 % | 1 − ρ_fresh/ρ_sea |
| Ice sheet | expansion efficiency α/(ρ c_p A_o) | 0.114×10⁻²⁴ m J⁻¹ | ≈ 0.12×10⁻²⁴ (04 slide 5) |

## Corrections made in CIM-03

- Sea-ice prose said the floe drifts at "about 2 %" of the wind; the model gives 1.6 %. The text now says
  "roughly 2 % (1.6 % in this model)", with the number computed from the model.
- Sea-level budget: the 1.9 mm yr⁻¹ remainder was called "thermal expansion". It is a residual, so it is now
  "mostly thermal expansion (plus small terms such as water stored on land)".
- Ekman transport unit was written "m² s⁻¹ per metre width" (double-counted); now "m² s⁻¹ = m³ s⁻¹ per metre of width".
- Ekman spiral equation now defines V₀ = τ / (ρ √(A_z |f|)).

## Known simplifications (unchanged, labelled in the app)

One-box energy balance with constant λ and no deep ocean; constant-A_z Ekman layer (45° surface angle is
idealised); linear equation of state; two-box Stommel with fixed temperatures (τ_T = 0); Stefan growth with no
snow and no ocean heat flux; free drift without internal stress; illustrative ice-sheet profile and slider values.
