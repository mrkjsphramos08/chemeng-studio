# Phase IV · Guided laboratory investigations

Students can move between open exploration and an eight-stage notebook in the same workbench. [Open the directory locally](http://localhost:3000/?view=directory) or inspect the [desktop and mobile gallery](output/playwright/guided/index.html). Existing lab links open Explore. A guided link selects the activity without applying its operating conditions.

## Coverage and scientific checks

The 18 workbenches provide 31 investigations and 98 specified operating points. Each link uses the default development port. The check column summarizes the numerical assertions in [guided.test.ts](lib/guided.test.ts). These include independent identities, limiting cases and reference calculations for selected quantities.

| Workbench route | Mode | Guided investigation | Trials | Check |
| --- | --- | --- | ---: | --- |
| heat-exchanger | Countercurrent exchanger | [Which stream limits heat recovery?](http://localhost:3000/?view=heat-exchanger&guide=heat) | 3 | Hot and cold duties, effectiveness |
| fluid-mechanics | Pipe flow | [Where does pump head go?](http://localhost:3000/?view=fluid-mechanics&guide=pipe) | 3 | Reynolds number and head sum |
| reaction-engineering | Batch, CSTR & PFR | [Does equal contact time give equal conversion?](http://localhost:3000/?view=reaction-engineering&guide=reactor) | 4 | First-order endpoints at 50 s |
| distillation | Binary distillation | [Reflux margin and ideal stages](http://localhost:3000/?view=distillation&guide=column) | 3 | Reflux minimum, convergence and distillate |
| thermodynamics | Real-gas PVT | [A compression reference for carbon dioxide](http://localhost:3000/?view=thermodynamics&guide=gas) | 3 | Real-to-ideal volume ratio |
| thermodynamics | Binary VLE | [Find the flash operating window](http://localhost:3000/?view=thermodynamics&guide=flash) | 3 | Dew and bubble limits, lever rule |
| process-control | Dynamic feedback | [Tune a delayed loop under load](http://localhost:3000/?view=process-control&guide=control) | 3 | Loop gain and terminal error |
| mass-transfer | Molecular diffusion | [Reverse a concentration gradient](http://localhost:3000/?view=mass-transfer&guide=diffusion) | 3 | Signed Fick flux |
| mass-transfer | Packed absorption | [Budget the wash liquid](http://localhost:3000/?view=mass-transfer&guide=absorption) | 3 | Solute closure and transfer units |
| fluid-solid | Packed bed | [Separate the two Ergun terms](http://localhost:3000/?view=fluid-solid&guide=packed) | 3 | Pressure sum and viscous scaling |
| fluid-solid | Minimum fluidization | [Identify particle support](http://localhost:3000/?view=fluid-solid&guide=onset) | 4 | Drag below onset, weight at and above onset |
| filtration | Constant pressure | [Diagnose cake buildup](http://localhost:3000/?view=filtration&guide=constant-pressure) | 3 | Integrated filtration time and cloth resistance |
| filtration | Constant rate | [Can the pump finish the batch?](http://localhost:3000/?view=filtration&guide=constant-rate) | 3 | Volume and cutoff time |
| drying | Drying-rate curve | [Budget the falling-rate period](http://localhost:3000/?view=drying&guide=drying-rate) | 3 | Period sum and wet basis |
| drying | Drying kinetics | [Test a common drying time scale](http://localhost:3000/?view=drying&guide=kinetics) | 3 | Page inversion |
| evaporation | Single effect | [Check concentration against available area](http://localhost:3000/?view=evaporation&guide=single-effect) | 3 | Solute balance, duty and area |
| evaporation | Two effects | [Allocate the temperature span](http://localhost:3000/?view=evaporation&guide=forward-feed) | 3 | Combined evaporation, second area and energy |
| humidification | Psychrometric processes | [Choose a path for moist air](http://localhost:3000/?view=humidification&guide=psychrometry) | 3 | Humidity ratio and air enthalpy |
| humidification | Cooling tower | [Rate a water circuit in humid weather](http://localhost:3000/?view=humidification&guide=cooling-tower) | 3 | Water temperatures and air heat uptake |
| crystallization | Cooling crystallization | [Locate the first crystals](http://localhost:3000/?view=crystallization&guide=cooling-crystals) | 3 | KCl saturation and total mass |
| crystallization | Evaporative crystallization | [Spend water to recover salt](http://localhost:3000/?view=crystallization&guide=solvent-removal) | 3 | Water loss and KCl capacity |
| extraction | Single stage | [Trade solvent for recovery](http://localhost:3000/?view=extraction&guide=mixer-settler) | 3 | Partition ratio and solute closure |
| extraction | Crosscurrent stages | [Split a fixed solvent budget](http://localhost:3000/?view=extraction&guide=crosscurrent) | 4 | Successive stage factors and single contact |
| electrochemistry | Water electrolysis | [Audit charge across a stack](http://localhost:3000/?view=electrochemistry&guide=electrolysis) | 3 | Faraday yield and DC energy |
| electrochemistry | Polarization | [Separate cell voltage losses](http://localhost:3000/?view=electrochemistry&guide=polarization) | 3 | Ohmic loss and reversible potential |
| catalysis | Surface kinetics | [Distinguish coverage from intrinsic activity](http://localhost:3000/?view=catalysis&guide=surface) | 4 | Coverage and rate |
| catalysis | Internal diffusion | [Size a porous catalyst sphere](http://localhost:3000/?view=catalysis&guide=pellet) | 3 | Thiele modulus and rate factor |
| adsorption | Batch equilibrium | [Balance adsorbent dose and loading](http://localhost:3000/?view=adsorption&guide=batch) | 4 | Both isotherms and inventory |
| adsorption | Fixed bed | [Schedule a sharp-front bed change](http://localhost:3000/?view=adsorption&guide=front) | 3 | Inventory time and captured mass |
| balances | Material balances | [Control inert circulation with a purge](http://localhost:3000/?view=balances&guide=recycle) | 3 | Splitter ratio and component closure |
| balances | Energy balances | [Switch a mixer between heating and cooling](http://localhost:3000/?view=balances&guide=energy) | 3 | Mixed temperature and signed heat |

## Student workflow

- **Prepare** gives the objective, prerequisite concepts, apparatus, governing relation and links to the active lesson's scope, references and equations. Mark preparation reviewed after reading.
- **Predict** asks for a direction or ranking and a reason. An estimate with units is optional. Students can revise their own text. Discussion and conclusion show the saved prediction. No expected answer is inserted.
- **Configure** shows the initial point, varied quantities and fixed values. Loading a different set of controls requires confirmation. The plan uses discrete comparisons within the existing solver bounds.
- **Experiment** lets students select any trial and adjust inputs manually or load its conditions. A recorded value represents a simulated operating point. A moving cursor, playback position or qualitative illustration does not change that endpoint. A replacement requires confirmation and retains both student fields.
- **Record** compares the snapshots in a horizontally scrollable table. Each expandable row includes operating conditions, simulated readings, checks, an observation and a separate student calculation. Removal also removes those two entries after confirmation. CSV separates sources and quotes multiline entries. A leading apostrophe protects formula-like student text when opened in a spreadsheet.
- **Analyze** identifies the recorded point matching the current controls. Students can reload a trial into the existing Analyze workspace and inspect its live graphs and calculation trace. The notebook table remains available for comparing multiple trials. Independent Save Run comparisons keep their original session lifetime.
- **Discuss** asks for a mechanism, trade-off or model limitation and an explicit comparison with the prediction.
- **Conclude** asks for evidence, limitations and an application. Completion is derived from the preparation checkbox, prediction and reason, initial setup or capture, all trials, both entries per trial and three written responses. It measures participation only. The steps remain editable and may be revisited out of sequence.

## Authoring and storage

[Activity definitions](lib/guided/catalog.ts) supply the route, mode, stable ID, suggested time, level, prompts, principle and trial changes. Each variation starts from the same base. Core labs use the corresponding study example, except control which uses the delay-dominated PI preset. Unit operations use the mode's first preset, field labels, units, choice names and existing validation. References and assumptions come directly from the corresponding study.

[The binding](lib/guided/notebook.ts) identifies varied and held fields from resolved conditions. Capture checks each input and the study's input key and requires a valid live reading. The saved snapshot includes the actual scalar input values, model, display-precision metrics, model check and [additional endpoint columns](lib/guided/columns.ts) where needed. Live plots recalculate from verified conditions. Students should allow for display rounding when checking closure. The notebook does not store full sampled curves.

To author another investigation, add the definition, bind its base and load callback in the lab, supply any extra endpoint columns and add a calculation check and browser case. Changing the meaning of a saved field or trial calls for a version change and an explicit compatibility decision. This is the first notebook schema. It changes no prior saved-run or theme schema.

[The shared UI](components/lab-shared/guided.tsx) saves edits to `entrolume:guided:v1:<id>` in localStorage and a per-lab `entrolume:last-guide:<lab>` marker. The current step, selected trial, recorded data and student text survive reload on the same origin and browser profile. A refresh can reset the simulator controls. Use **Load trial** to restore a specified condition. Reset affects only the selected notebook. An unreadable notebook pauses saving to protect the stored value. A failed write displays a warning. Clearing site data, private browsing, changing devices or switching host/port can make progress unavailable. There is no multi-tab merge, remote backup, immutable edit history or account separation on shared profiles. Trial CSV excludes the longer written responses.

## Interpretation limits

- Counterflow is simulated. Parallel flow is an analytical comparison at equal UA and capacity rates. The PVT investigation uses an ideal reversible isothermal work calculation by hand. Peng–Robinson endpoints alone cannot specify compressor duty.
- Batch, CSTR and PFR share one mode. The first three trials match time, concentration and kinetics. The last isolates a kinetic change within the PFR. PI runs share the plant, limits, timing and disturbance. A terminal error need not be the asymptotic error.
- Above onset the bed model reports inventory support only. Cake resistance uses the existing incompressible model. Empirical drying curves, equilibrium crystals, ideal crosscurrent stages and tower endpoint checks do not establish equipment sizing or kinetic performance.
- Series current, cell potential and stack production have separate bases. The polarization inputs are educational. Surface reaction and pellet diffusion use separate intrinsic rate bases. The ideal fixed bed has a sharp front. Recycle and energy tasks use fixed flowsheets.
- Times and difficulty are author estimates. Numerical consistency and browser checks do not establish physical validation, calibration, instructor acceptance or learning outcomes. A useful next study would ask students to explain the difference between a saved endpoint and a live plot after a refresh, and to complete the widest data tables on a phone.

## Verification

The baseline was `4f68e5445e64aa9ed65b56c61e87ba1dd21287f1` on main. The original 321 tests passed. The 33 new tests exercise coverage, snapshot and restoration guards and the 31 investigations. Verification uses local production builds. No production deployment is part of this work.

| Check | Result |
| --- | --- |
| Automated tests | 354 passed, zero failed or skipped |
| TypeScript, ESLint and Next.js production build | Passed separately |
| [Guided sweep](output/playwright/guided/verification.json) | Chromium, 31 activities and 98 recorded points at 1440 × 1000, with resumed mobile checks at 390 × 844 |
| [Explore regression](output/playwright/guided/explore-regression.json) | 142 presets across 31 modes, including saved comparisons and CSV, SVG and PNG checks in the eight advanced modes |
| [Screenshot gallery](output/playwright/guided/index.html) | 14 captures, including an invalid condition and a completed notebook |

An additional mobile check switched between the two filtration notebooks, entered independent draft predictions, declined an input replacement and a reset, and resumed from Explore after reloading. Both drafts stayed separate. The gallery loaded all 14 original image links without horizontal page overflow at widths of 390 and 1440 pixels.

The first fluidization check tried to add two drag terms that the solver intentionally omits above onset. The revised assertion checks the supported weight there. The Heat Exchanger browser scenario repeats the first trial after deletion and checks that Analyze identifies that point before switching back to the final trial. Neither correction changed a scientific model.

Run the [checkout checks](README.md#verify-a-checkout) with Node 24, then start a local server for the built application. Both scripts accept a Playwright module path in `PW_MODULE` and an optional Chromium executable path in `PW_EXE`. With Playwright and its browser installed, use two PowerShell terminals.

```powershell
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3423
```

```powershell
$env:PORT = '3423'
node output/playwright/guided/verify.mjs
New-Item -ItemType Directory -Force .playwright-cli | Out-Null
$env:PW_OUTPUT = '.playwright-cli/'
node output/playwright/advanced/verify.mjs
```

The guided sweep loads the catalog, checks filters, opens every guided URL, records all required points, inspects analysis, refreshes and returns from Explore. It checks desktop light and phone-size dark layouts for overflow, broken mathematics and invalid text. Heat Exchanger additionally exercises keyboard navigation, equations, an invalid condition, replacement, deletion, written entries, a completed reload, CSV and reset. The separate regression exercises presets, mode changes, study workspaces, saved comparisons and apparatus exports. Browser coverage uses Chromium with viewport emulation. Physical mobile devices and other browser engines remain unverified.
