# models/ — original procedural 3D assets

All geometry is generated in code at run time from Three.js primitives (no downloaded meshes or
textures). Licence: MIT, Md Akhlakur Rahman. Every module exports `meta` with a plain-language
description; the app uses it as the canvas `aria-label` and lists it under
"3D models in this scene" in the side panel.

| File | Asset | Accessible description (summary) |
|---|---|---|
| `earth.js` | Data globe, rim-light atmosphere, 30° graticule, location marker | Sphere coloured by measured anomaly; blue cooler, red warmer; grey hatched = no data |
| `starfield.js` | Seeded starfield backdrop | Decorative points, no data |
| `sun.js` | Emissive Sun with canvas-generated halo | Energy source; not to scale |
| `energyEarth.js` | Stylised planet, sunlight "skin" morphing disc → sphere, emission-level shell | Disc π R² wraps to sphere 4 π R²; outer shell = height where heat escapes |
| `arrow.js` | Cylinder + cone vector arrow with adjustable length | Length = size of flux/velocity, direction = where it points |
| `oceanColumn.js` | Translucent water block, depth rings, animated sea surface | 150 m block of sea; arrows show wind, currents and net transport |

Motion (waves, photons, rotation) is decorative and stops in reduced-motion mode; all quantities
remain available as text in the readouts and the text/table view.
