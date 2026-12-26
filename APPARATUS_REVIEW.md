# Entrolume apparatus review

[Open the comparison gallery](output/playwright/apparatus/index.html) · [Exchanger exterior](output/playwright/apparatus/after/exterior.png)

Local review candidate based on `36084e1`. The nine before images came from the local checkout before editing. The nine after images and the extra exterior view came from a local production build. The same 1440 × 1000 Chromium viewport and default operating points were used for each pair. The HTML gallery links to full-size frame captures and nine dark-mode captures at 390 × 844. All 28 files are local. No deployment, new runtime dependency, model change, or change to the Analyze or Learn & Theory panels.

## How to review

1. In Heat Exchanger, move the axial probe off center. Switch between Cutaway and Exterior. The end view shows the two flow passages and the probe stays on the same sample.
2. In Fluid Mechanics, choose a raised-outlet preset. Compare the reading between pressure taps with the total friction loss and the three head contributions. Set flow to zero to stop the motion cues.
3. In Reaction Engineering, follow the probe around both tube returns. Switch to the two stirred vessels and compare their connections. Replay the batch to change the sampled conversion.
4. In Distillation, step the McCabe–Thiele plot and watch the selected contact. With all steps visible, select the last step on the apparatus slider to inspect the kettle.
5. In Thermodynamics, compare the piston faces. Switch to Binary VLE and vary pressure across the two phase boundaries.
6. In Process Control, scrub past a change in command and compare MV, delayed MV, load and PV. Select manual operation to remove the feedback link.

Use Zoom and horizontal scrolling for small lettering on phones. The fit view prioritizes the whole assembly and repeats key readings below it. The motion toggle pauses illustrative dashes. Simulation time has separate playback controls.

## Drawing and rendering decisions

The exchanger served as the first browser prototype. The initial render exposed reversed direction arrows after mirroring the right fittings, and scale endpoints over the supports. Both were corrected before the drawings for the other labs were built. Later browser passes led to repositioning two-digit tray numbers, improving the pump leader and aligning the mobile head-loss controls.

The drawings are original orthographic SVG sections built in React. The tools in [apparatus.tsx](components/lab-shared/viz/apparatus.tsx) provide stainless cylinders, brass compression unions, gaskets, fasteners, section hatching, enamel housings, glazing, valve stems, motors, mounting feet, instrument faces and leaders. Light bands follow the local cylindrical axis. A narrow contact shadow anchors each rail. Shared materials travel with [the inline drawing](components/lab-shared/viz/bench.tsx) for offline SVG and PNG export. The light and dark surfaces follow the app theme. Hardware is schematic and dimensions are exaggerated for readability.

| Task | Choice and tradeoff |
| --- | --- |
| Exchanger | Aligned exterior, longitudinal cut and transverse detail. The flows, sensor positions and axial cursor stay registered when the sleeve is opened. |
| Hydraulics and control | Front elevations keep taps, impulse lines, piping and feedback paths traceable. The pump combines a face section with a side view of its drive. |
| Reactors | A planar tube gives the pointer a unique location on each run. A wound helix would obscure the rear turns. Transparent vessel sections show internals without changing viewpoint. |
| Separation and phase behavior | A vertical tray section keeps stages in sequence. Equal-bore piston sections retain comparable lengths. A front sight window separates phase presence from the quantitative split. |

An orthographic Three.js or React Three Fiber model would be useful for orbiting the equipment or studying assembly and rear connections. Maintaining unclipped sections, clear leaders and editable vector downloads would require additional meshes, camera logic, picking and export work. A raster canvas would need its own hit testing and export geometry. The chosen views expose the critical parts directly with native SVG hit targets, text and existing keyboard sliders. Only this implementation was profiled. There is no measured comparison with a WebGL build.

## Scientific interpretation and equipment references

Equipment sources informed construction and layout. No manufacturer artwork or interface was imported. Section marks follow [engineering section drawing guidance](https://tte-lisa.ac.uk/wp-content/uploads/vle_content/Phase1/fabrication/CAROUSEL1/Course%20Documents/F-CN-001%20-%20Engineering%20Drawing%20-%20Part%201.pdf#page=20). The conversion encoding uses an ordered lightness change informed by [ColorBrewer guidance](https://colorbrewer2.org/learnmore/schemes.html). Numerical labels carry the values independently of color. The drawings are teaching interpretations. They provide no pressure rating, physical dimensions, fabrication specification or experimental validation.

| Apparatus | Design reference | What the calculation supports |
| --- | --- | --- |
| E-101 | [Armfield HT31](https://armfield.co.uk/wp-content/uploads/2020/01/Armfield-HT31-DataSheets-v4a-Web-1.pdf) inspired the clear sleeve, steel inner tube and stream temperature pickups. The drawing unrolls the path into one straight span. | The same inlet-relative scale colors both bulk profiles. The virtual probe selects one of 21 solver samples. The four physical pickups mark terminals. The transverse inset identifies passages. No radial field is computed. |
| P-201 | [TecQuipment H7](https://www.tecquipment.com/friction-loss-in-a-pipe) informed the static taps. [KSB pump stage](https://www.ksb.com/en-global/centrifugal-pump-lexicon/article/stage-1115896) informed the impeller and shaft. | The tap display uses major head loss in metres. Total friction includes minor losses. Pump head also adds static rise. The supply level, elevation drawing, valve opening, impeller and profile arrows are schematic. Flow is prescribed. |
| R-301 | [Armfield CET-MKII](https://armfield.co.uk/product/cet-mkii-tubular-reactor/) inspired the compact continuous tube. Two accessible returns replace the spiral. | Constant bore lets centreline length represent cumulative volume. The colors sample the kinetic solution and the cursor uses the selected fraction. No radial gradients, bend mixing or dispersion model. |
| R-302 and R-303 | [Armfield CEB-MKIII](https://armfield.co.uk/product/ceb-mkiii-transparent-batch-reactor/) informed the glass jacket. [CEM-MKII](https://armfield.co.uk/product/cem-mkii-continuous-stirred-tank-reactor-cstr/) informed the continuous inlet, overflow and agitator. | Uniform color represents bulk conversion. Batch playback samples time. Summary metrics use the configured hold time. The continuous effluent has tank concentration. Fill, jacket, baffles and blade position are illustrative. No mixing field or jacket heat balance is solved. |
| T-401 | [Armfield UOP3](https://armfield.co.uk/product/uop3-distillation-columns/) informed glass column sections and sieve trays. [LearnChemE](https://learncheme.com/simulations/separations/mccabe-thiele-method-for-methanol-water-separation/) informed stage interpretation. | Each converged graphical step has a location. The total condenser is excluded and the partial reboiler is last. The last graphical step can be fractional. Tray spacing, hole pattern, downcomers and coil geometry are illustrative. Unconverged cases suppress the stages and motion. |
| V-501 | [PASCO pressure–volume apparatus](https://www.pasco.com/resources/lab-experiments/1588) inspired the piston and pressure pickup. | Two model predictions share the same amount, temperature, pressure and linear height scale. The larger volume sets the span anew at each state. Compare heights within a state. No compression trajectory, molecular dynamics or phase-stability test is implied. |
| V-502 | [DTU equilibrium cell](https://www.cere.dtu.dk/da/expertise/laboratories/phase-equilibria/three-phase-vapour-liquid-liquid-equilibrium-cell) inspired a metal housing with a sapphire viewing window. | The binary equilibrium model supplies compositions and phase amounts. Interface height is illustrative because densities are unavailable. The bar is molar. Coincident tie-line endpoints suppress the split and interface. |
| TIC-601 | [Armfield PCT52](https://armfield.co.uk/wp-content/uploads/2019/12/Armfield-PCT50-53-Datasheets-v3b.pdf#page=4) informed the air heater. [APMonitor TCLab](https://apmonitor.com/pdc/index.php/Main/TCLabFOPDT) gives a thermal example of the model class. | This is one possible physical interpretation of a normalized first-order process with dead time. The selected sample supplies command, limited MV, delayed MV, load, PV and error. Load is an equivalent input. The span bar follows the actuator bounds. No physical temperature, power, air velocity or transport distance is inferred. |

Dashes give relative flow cues with bounded display speeds. No transit time, CFD, molecular motion or measured signal noise is represented.

## Verification

- The calculation engines and data files have no changes. [View geometry](lib/bench.ts) adds a tube centreline and its inverse. [Tests](lib/bench.test.ts) cover 1,001 round-trip positions, including bends, plus the existing piston, split, tray and temperature checks. All 195 tests passed using the cached tsx runner on `lib/*.test.ts`.
- TypeScript with `--noEmit`, ESLint over app, components and lib, `git diff --check` and `node node_modules/next/dist/bin/next build` passed. Type and lint checks ran separately from the configured build. Next reported 308 kB first-load JS for the home route.
- The local production browser sweep covered 46 presets across seven menus. No missing drawings, invalid numerical strings or overlapping text boxes were flagged in the sweep. The five checked widths were 320, 390, 768, 1024 and 1440 pixels. The simulation pages stayed within the viewport. The enlarged drawing scrolls inside its frame.
- Exchanger keyboard input advanced x/L from 0.50 to 0.55, remained there on switching view and reset to 0.50. The midpoint returned 98.6 °C hot, 59.9 °C cold and 38.7 K difference. Pause, reduced motion, zoom, fit, save, Analyze, Learn & Theory and the SVG, PNG and CSV downloads were exercised. The exported SVG parsed with no unresolved CSS variables.
- Zero hydraulic flow stopped dashes. At the first PFR return the snapped probe gave 0.480 m³ and 38.1% conversion. The end gave 77.7%. Chart stepping selected stages 1 and 2. Selecting step 11 in the apparatus showed x* 0.028 and y 0.068 in both inspectors. Setting both saturation pressures and the system pressure to 80 kPa suppressed the indeterminate split. Manual control removed unity feedback.

### Local rendering sample

Headless Chromium on Windows, local production build, 1440 × 1000 viewport. Each row covers about 2.4 seconds of requestAnimationFrame intervals after a short warm-up. The batch and control cursors advanced during sampling. These are browser callback intervals for the complete page, including charts. The existing cursor limiter caps simulation display updates at 30 Hz.

| Scene | Intervals | Median | 95th percentile | Above 50 ms |
| --- | ---: | ---: | ---: | ---: |
| Exchanger flow | 144 | 16.7 ms | 16.8 ms | 0 |
| Batch playback | 112 | 16.7 ms | 33.5 ms | 3 |
| PI playback | 135 | 16.7 ms | 33.3 ms | 0 |

The sample shows occasional stalls during batch playback. A longer low-power laptop test, physical touch devices, Firefox and Safari remain unverified. Narrow fit views have small embedded labels. Zoom and the repeated mobile readings help with inspection. Visual acceptance and instructor review remain open.
