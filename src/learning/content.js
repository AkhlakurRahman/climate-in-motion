// Learning layer: one prediction and two oral-exam prompts per scene (plan PDF: Predict → Speak).
// Model answers are written for a beginner and checked by tests for the key terms they must contain.

export const M6_TARGETS = [
  { id: 'anomaly', label: 'Anomaly vs absolute temperature' },
  { id: 'unequal', label: 'Unequal warming' },
  { id: 'absorbed-emitted', label: 'Absorbed vs emitted radiation' },
  { id: 'delay', label: 'Delayed response' },
  { id: 'wind-transport', label: 'Wind vs transport' },
];

export const LEARNING = {
  earth: {
    predict: {
      question: 'Before you press play: compared with the global average, how much has the Arctic warmed since 1951–1980?',
      options: [
        { label: 'More than the global average', correct: true, feedback: 'Yes. In the measured data the Arctic warms roughly two to three times as much as the globe. Check 2025 in the readouts: Arctic vs Global.' },
        { label: 'About the same as everywhere', feedback: 'Not quite. Press play and compare the Arctic and Global readouts: the north warms much more than the average.' },
        { label: 'Less, because it is so cold there', feedback: 'A common intuition, but the anomaly is measured against each place\'s own past. The cold Arctic has warmed the most.' },
      ],
    },
    speak: [
      { seconds: 30, target: 'anomaly', prompt: 'What is a temperature anomaly, and why do climate scientists use it instead of absolute temperature?',
        answer: 'An anomaly is the difference between the temperature in a year and the average for the same place over a reference period, here 1951–1980. Using anomalies lets us compare places with very different climates, such as a desert and an ice sheet, and anomalies vary smoothly over large distances, so sparse stations still give a reliable global picture.',
        keyTerms: ['difference', 'reference period', 'compare'] },
      { seconds: 90, target: 'unequal', prompt: 'Why is the warming not the same everywhere, and why does the Arctic warm fastest?',
        answer: 'Warming is unequal because regions respond differently to the same global energy gain. In the Arctic, melting snow and sea ice expose darker ocean and land, which absorb more sunlight: the ice-albedo feedback. The shallow, stable polar lower atmosphere keeps the extra heat near the surface (lapse-rate feedback). Land warms faster than ocean because the ocean has a large heat capacity and mixes heat downward. Single years also contain natural variability such as El Niño.',
        keyTerms: ['albedo', 'sea ice', 'heat capacity', 'variability'] },
    ],
  },
  energy: {
    predict: {
      question: 'You double CO₂ and then keep it fixed. What happens to the global temperature?',
      options: [
        { label: 'It jumps to the new value immediately', feedback: 'The ocean has to be heated first. Watch the dashed line: it only creeps toward the equilibrium line over decades.' },
        { label: 'It rises gradually toward a new, higher balance', correct: true, feedback: 'Right. The imbalance heats the ocean; as the planet warms it radiates more, the imbalance shrinks and the temperature levels off.' },
        { label: 'It keeps rising for ever', feedback: 'Not in this model. A warmer planet emits more heat (λ < 0), so a new balance is reached. Run it for 100 model years.' },
      ],
    },
    speak: [
      { seconds: 30, target: 'absorbed-emitted', prompt: 'Why do we divide the solar constant by four, and what does the planet absorb on average?',
        answer: 'Earth intercepts sunlight with its disc, area pi R squared, but that energy is spread over the whole rotating sphere, area 4 pi R squared, so the average is 1360 divided by four, 340 W per square metre. About 30 percent is reflected (albedo 0.3), so about 240 W per square metre is absorbed, and in balance the same amount is emitted as infrared.',
        keyTerms: ['disc', 'sphere', 'albedo', 'emitted'] },
      { seconds: 90, target: 'delay', prompt: 'Explain what a radiative forcing does to the energy balance and why the warming is delayed?',
        answer: 'A forcing such as extra CO2 makes the atmosphere more opaque to infrared, so heat escapes from a higher, colder level and less is emitted than is absorbed. This positive imbalance heats the climate system. Most of the energy goes into the ocean, whose large heat capacity slows the warming. As the surface warms it radiates more, the imbalance shrinks, and the temperature approaches the equilibrium value minus F over lambda. Removing the forcing reverses the sign: the planet loses energy and cools.',
        keyTerms: ['forcing', 'imbalance', 'heat capacity', 'equilibrium'] },
    ],
  },
  ocean: {
    predict: {
      question: 'At 45°N a steady wind blows toward the east. Where does the upper ocean move overall (the net transport)?',
      options: [
        { label: 'East, with the wind', feedback: 'Only the very top layer starts off near the wind direction. Rotation turns each layer further; the total ends up at right angles.' },
        { label: 'South, 90° to the right of the wind', correct: true, feedback: 'Correct. In the Northern Hemisphere the depth-integrated Ekman transport is 90° to the right of the wind.' },
        { label: 'North, 90° to the left of the wind', feedback: 'That is the Southern Hemisphere answer. Press 45°S to see it mirrored.' },
        { label: 'West, against the wind', feedback: 'Water is not pushed back against the wind. Coriolis acts at right angles to motion, so the balance gives 90°.' },
      ],
    },
    speak: [
      { seconds: 30, target: 'wind-transport', prompt: 'Why does the net Ekman transport go at right angles to the wind?',
        answer: 'In a steady Ekman layer the wind stress on the surface must be balanced by the Coriolis force acting on the whole moving layer. The Coriolis force always acts at right angles to the motion, so to point against the wind the net transport must be 90 degrees to the wind: to the right in the Northern Hemisphere. Its size is tau divided by rho f per metre of width.',
        keyTerms: ['wind stress', 'Coriolis', '90 degrees', 'right'] },
      { seconds: 90, target: 'wind-transport', prompt: 'Describe the Ekman spiral and say what changes in the Southern Hemisphere and near the equator?',
        answer: 'The surface current is turned away from the wind, idealised as 45 degrees. Each layer drags the next deeper layer through friction, and that layer is turned further and moves more slowly, so the current spirals and decays exponentially with depth. In the Southern Hemisphere f is negative, so everything turns to the left instead of the right. Near the equator f goes to zero, there is nothing to balance the wind, and the Ekman theory does not apply.',
        keyTerms: ['spiral', 'friction', 'decays', 'left', 'equator'] },
    ],
  },
  density: {
    predict: {
      question: 'A surface parcel is cooled from 18 °C to 4 °C; its salt stays the same. Where does it end up?',
      options: [
        { label: 'It stays at the surface', feedback: 'Cooling makes it denser than the warm surface water, so it cannot stay. Watch the chain: ρ rises, Δρ turns positive, the parcel sinks.' },
        { label: 'It sinks until it meets water of its own density', correct: true, feedback: 'Yes. The column is stratified, so the parcel slides down until the surrounding water is as dense as it is: its neutral depth.' },
        { label: 'It sinks straight to the sea floor', feedback: 'Only if it is denser than the bottom water. Here the deep water is colder still, so the parcel stops part-way.' },
        { label: 'Nothing, because pressure holds it in place', feedback: 'Pressure squeezes the parcel and its neighbours equally, so pressure alone cannot hold it up or push it down.' },
      ],
    },
    speak: [
      { seconds: 30, target: 'density', prompt: 'What controls seawater density, and in which direction does each factor push it?',
        answer: 'Seawater density depends on temperature, salinity and pressure. Colder water is denser, saltier water is denser, and deeper water is compressed and denser. The range is small, about 1000 to 1040 kg per cubic metre, but those differences drive sinking and the deep circulation.',
        keyTerms: ['temperature', 'salinity', 'pressure', 'denser'] },
      { seconds: 90, target: 'density', prompt: 'Why does a cooled parcel stop sinking at a certain depth, and why does pressure not decide that?',
        answer: 'The ocean is stably stratified: warm, light water lies above cold, dense water. A cooled parcel is denser than the surface water, so it sinks, but deeper water is denser still, so the parcel stops at its neutral depth, where its density equals that of the surrounding water. Pressure increases the density of the parcel and of the surrounding water by the same amount, so the pressure effect cancels and only temperature and salinity decide the buoyancy.',
        keyTerms: ['stratified', 'neutral depth', 'surrounding', 'cancels'] },
    ],
  },
  stommel: {
    predict: {
      question: 'You slowly pour more and more fresh water into the northern box, then slowly take it away again. What happens to the overturning?',
      options: [
        { label: 'It weakens, then recovers as soon as the water is removed', feedback: 'That would be a system without memory. Watch the plot: past the tipping point the state jumps to the reversed branch and stays there.' },
        { label: 'It weakens, collapses at a threshold, and stays collapsed after the water is removed', correct: true, feedback: 'Yes. The salt-advection feedback gives two stable states. You must remove much more fresh water than you added before the thermal loop restarts: hysteresis.' },
        { label: 'Nothing changes; fresh water does not affect density', feedback: 'Fresh water lowers salinity, and salinity is part of density. Lighter northern water sinks less.' },
        { label: 'It speeds up, because more water flows', feedback: 'More fresh water makes the northern surface lighter, which weakens the sinking that drives the loop.' },
      ],
    },
    speak: [
      { seconds: 30, target: 'thermohaline', prompt: 'Why do thermal-only and saline-only circulations in Stommel’s model run in opposite directions?',
        answer: 'In Stommel’s box model the flow q is driven by the density difference between the high-latitude and low-latitude boxes. If only temperature matters, the cold high-latitude water is denser, so it sinks at high latitudes and the surface flow goes poleward. If only salinity matters, the salty low-latitude water is denser, so sinking happens at low latitudes and the circulation reverses.',
        keyTerms: ['denser', 'high-latitude', 'low-latitude', 'reverses'] },
      { seconds: 90, target: 'thermohaline', prompt: 'Explain the salt-advection feedback and why it can produce two stable states and hysteresis?',
        answer: 'The overturning carries salty tropical water north. If fresh water is added in the north, the surface there becomes lighter, sinking weakens and q decreases. A weaker q carries less salt north, so the north freshens further: this salt-advection feedback amplifies the change. Because temperature is held by the atmosphere but salinity is not, the model has two stable states for the same forcing: a strong thermal loop and a weak reversed saline loop. Beyond a threshold the thermal state disappears and the loop collapses; removing the fresh water does not restore it until the forcing is much smaller. That path dependence is hysteresis.',
        keyTerms: ['salt', 'feedback', 'two stable states', 'threshold', 'hysteresis'] },
    ],
  },
  seaice: {
    predict: {
      question: 'Two floes sit in the same −20 °C air: one is 0.5 m thick, the other 2 m. Which grows faster at its base, and by how much?',
      options: [
        { label: 'The thick one: it has more ice for water to freeze onto', feedback: 'Thickness works against growth: the heat must be conducted through the whole slab, and a thick slab conducts less.' },
        { label: 'Both the same: the air is equally cold', feedback: 'The air is the same, but the conducted heat flux k(T_f − T_a)/h depends on the thickness h too.' },
        { label: 'The thin one, about 2 times faster', feedback: 'Close: the thin one wins, but the rate scales as 1/h, and 2 m is four times 0.5 m.' },
        { label: 'The thin one, about 4 times faster', correct: true, feedback: 'Yes. Growth ∝ 1/h, so a quarter of the thickness grows four times faster. That is why thickness grows like √t.' },
      ],
    },
    speak: [
      { seconds: 30, target: 'sea ice growth', prompt: 'Why does sea ice grow at the bottom, and why does thick ice grow slowly?',
        answer: 'Cold air removes heat from the top of the ice. That heat is conducted up through the ice from the water at the base, which sits at the freezing point of sea water, about −1.8 °C, so water freezes onto the bottom. The conductive flux is k times the temperature difference divided by the thickness, so thick ice conducts less heat and grows slower; thickness grows like the square root of time.',
        keyTerms: ['conducted', 'bottom', 'freezing point', 'thickness', 'square root'] },
      { seconds: 90, target: 'sea ice drift', prompt: 'Which forces move sea ice in free drift, and why does it move to the right of the wind in the Northern Hemisphere?',
        answer: 'A scale analysis of the sea-ice momentum equation shows that air stress, ocean stress and internal stress are the largest terms, about 0.1 N m⁻²; the Coriolis force is about ten times smaller, and acceleration and sea-surface tilt are smaller still. In free drift the floes do not interact, so internal stress is zero and, to first order, air stress balances ocean stress, with the Coriolis force as a smaller correction. The ice then moves at roughly two percent of the wind speed. Because the Coriolis force acts to the right in the Northern Hemisphere and the water drag is turned by the Ekman angle, the drift is deflected to the right of the wind; in the Southern Hemisphere it is deflected to the left.',
        keyTerms: ['air stress', 'ocean stress', 'Coriolis', 'free drift', 'right'] },
    ],
  },
  icesheet: {
    predict: {
      question: 'The same mass of ice melts twice: once a floating ice shelf, once ice resting on land. Which raises the sea more?',
      options: [
        { label: 'Both the same: it is the same mass of water', feedback: 'Same mass, but the floating ice was already in the sea, pushing aside its own weight of water. Only the land ice adds new water.' },
        { label: 'The floating shelf: it touches the ocean directly', feedback: 'Touching the ocean is not what counts. Floating ice already displaces its own weight of sea water, so its meltwater just fills that space.' },
        { label: 'The ice on land; the floating shelf barely changes it', correct: true, feedback: 'Yes. Land ice adds water that was not in the ocean before; 1000 Gt raises the sea about 2.8 mm. The floating shelf adds only about 3 % of that, because fresh water is slightly lighter than sea water.' },
      ],
    },
    speak: [
      { seconds: 30, target: 'sea level equivalent', prompt: 'What is the sea-level equivalent of an ice mass, and how much does 1000 Gt raise the sea?',
        answer: 'The sea-level equivalent is the height of a water layer you get when the meltwater of grounded ice is spread over the global ocean area: h equals the mass divided by the water density times the ocean area. The ocean covers about 70 percent of Earth, 3.6 times ten to the 14 square metres, so 1000 Gt, ten to the 15 kg, gives about 3 mm, more exactly 2.8 mm.',
        keyTerms: ['mass', 'density', 'ocean area', '3 mm'] },
      { seconds: 90, target: 'sea level rise', prompt: 'What are the three contributors to sea-level rise, and why does melting sea ice hardly count?',
        answer: 'Since the 1990s the sea has risen about 3.2 mm per year. The contributors are inland ice sheets, Greenland about 0.4 and Antarctica about 0.3 mm per year; mountain glaciers about 0.6 mm per year; and thermosteric expansion, the remainder of about 1.9 mm per year, because warmer water expands with the expansion coefficient alpha. Sea ice and ice shelves float, so by Archimedes they already displace their own weight of sea water; when they melt, the meltwater fills that volume and the sea hardly rises, only by about 3 percent of the land-ice value because fresh water is lighter than salt water.',
        keyTerms: ['ice sheets', 'glaciers', 'thermosteric', 'expands', 'float', 'Archimedes'] },
    ],
  },
};

export function gradePrediction(sceneId, optionIndex) {
  const opt = LEARNING[sceneId]?.predict.options[optionIndex];
  if (!opt) throw new RangeError('unknown option');
  return { correct: !!opt.correct, feedback: opt.feedback };
}
