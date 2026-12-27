<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/branding/entrolume-logo-dark.svg">
  <img src="public/branding/entrolume-logo.svg" alt="Entrolume" width="280">
</picture>

# Chemical engineering virtual laboratories

Entrolume lets students explore chemical engineering models or complete a guided investigation. Predict a result, run a controlled comparison, inspect the equipment and explain the simulated readings in a local notebook.

**18 laboratories** · **31 experiment modes** · **31 guided activities** · **142 scenario presets** · **354 automated tests**

[Activity guide and coverage](GUIDED_LABS.md) · [Lab guide](#laboratory-guide) · [Run locally](#run-locally) · [Scientific models](#scientific-scope-and-review) · [Workflow gallery](output/playwright/guided/index.html)

![Guided investigation of particle radius and internal effectiveness](output/playwright/guided/experiment.png)

## Complete a guided investigation

1. In the [directory](http://localhost:3000/?view=directory), filter by subject or search by mode, question or equation. Choose a guided title or select **Explore** in any workbench for unrestricted controls.
2. **Prepare → Predict**. Review the principle and model limits. Record a prediction and your reasoning before loading conditions.
3. **Configure → Experiment**. Load the starting point, inspect the apparatus and record trial 1. Select each remaining trial and set the listed inputs manually or load them. Loading a different configuration asks for confirmation.
4. **Record → Analyze**. Open each row’s notes, add an observation and calculation, and use **Trial CSV** for a copy. Load a recorded condition to inspect its live plot.
5. **Discuss → Conclude**. Compare results with your original prediction. The checklist tracks entries without assessing correctness.

The notebook saves in this browser on this site. Reopen the same activity to continue. Clearing site data removes it. **Save Run** remains a separate, temporary comparison tool. Trial CSV includes readings and per-trial notes only.

## Try a five-minute experiment

**Can a filter produce a litre of filtrate before the pump reaches its pressure limit?**

1. Open **Filtration → Constant rate** and select **Metered feed**. At 20 mL/s, collecting one litre would take 50 seconds. Save the run.
2. Choose **Pressure cutoff**. The ceiling drops from 100 to 40 kPa. Move the collection slider to the end and read the differential pressure and receiver volume.
3. Open **Analyze → Compare runs**. The cloth alone requires 20 kPa. As the cake grows, the pressure rises by 0.8 kPa each second. The second run stops after **25 seconds with 0.5 L**.
4. Open **Learn & Theory → Worked example** to trace the pressure calculation. Load the example to return to Analyze with its conditions.

| Analyze a run | Explore a concept |
| --- | --- |
| [![Bed pressure and immersed weight at incipient fluidization](output/playwright/expansion/fluid-solid-b-analysis.png)](output/playwright/expansion/fluid-solid-b-analysis.png) | [![Drying periods and trial controls in the dark theme](output/playwright/expansion/drying-a-learn.png)](output/playwright/expansion/drying-a-learn.png) |
| Inspect the pressure curve at the onset of fluidization. | Change the evaporation flux and compare both drying periods before applying the trial. |

## Laboratory guide

Choose a laboratory from the home page or search the directory by topic or equation. Press **Ctrl+K** or **⌘K** to switch laboratories. For a direct link, append the route in the last column to the local server address.

| Laboratory | Question to investigate | Route |
| --- | --- | --- |
| 01 · Heat Exchanger | How do heat-capacity rates and area affect duty and the closest temperature approach? | `/?view=heat-exchanger` |
| 02 · Fluid Mechanics | How much head goes to pipe friction, fittings and elevation? | `/?view=fluid-mechanics` |
| 03 · Reaction Engineering | How does first-order conversion differ in a batch vessel, a CSTR and a PFR? | `/?view=reaction-engineering` |
| 04 · Distillation | How does reflux alter the equilibrium stages needed for a binary separation? | `/?view=distillation` |
| 05 · Thermodynamics | Where does a real gas depart from ideal behavior, and when does a binary mixture split into phases? | `/?view=thermodynamics` |
| 06 · Process Control | How do dead time, tuning and saturation affect tracking and disturbance rejection? | `/?view=process-control` |
| 07 · Mass Transfer | How do concentration gradients set film flux and packed-column absorption? | `/?view=mass-transfer` |
| 08 · Fluid–Solid Systems | When does liquid drag support the immersed weight of a particle bed? | `/?view=fluid-solid` |
| 09 · Filtration | What changes when a filter holds rate instead of pressure constant? | `/?view=filtration` |
| 10 · Drying | How much of the cycle occurs below critical moisture, and how do Newton and Page differ? | `/?view=drying` |
| 11 · Evaporation | How much steam does a second effect save, and what heating area does it need? | `/?view=evaporation` |
| 12 · Humidification & Cooling Towers | When does air shed condensate, and how close does cooling water get to wet bulb? | `/?view=humidification` |
| 13 · Crystallization | How much potassium chloride crystallizes after cooling or removing water? | `/?view=crystallization` |
| 14 · Liquid–Liquid Extraction | How should a fixed solvent budget be split between contacts? | `/?view=extraction` |
| 15 · Electrochemical Engineering | How much hydrogen does a series stack make, and what raises the voltage? | `/?view=electrochemistry` |
| 16 · Heterogeneous Catalysis | How do site occupancy and internal diffusion affect activity? | `/?view=catalysis` |
| 17 · Adsorption | How do batch dose and fixed-bed inventory affect removal? | `/?view=adsorption` |
| 18 · Process Design and Balances | Where does an inert leave a recycle loop, and what duty reaches a target temperature? | `/?view=balances` |

### Working with the apparatus

- **Simulate** gives live readings alongside a sectional drawing. Use the probe or time slider where available. On a phone, open **Adjust parameters** and use **Zoom** to inspect small fittings.
- **Analyze** connects the plotted measurements to the active calculation, assumptions and saved runs. Inspect a plot with the pointer or use the arrow keys on its slider.
- **Learn & Theory** includes trial controls, governing equations, worked problems, practice and references. Trials stay separate until you apply them.
- **Save Run** keeps a comparison in the current lab session. Export CSV before leaving or refreshing. Use SVG for an editable apparatus drawing or PNG for a report.

<details>
<summary>Mobile views of the four newest laboratories</summary>

<p>
  <img width="24%" src="output/playwright/advanced/electrochemistry-b-mobile.png" alt="Cell polarization">
  <img width="24%" src="output/playwright/advanced/catalysis-b-mobile.png" alt="Pellet section">
  <img width="24%" src="output/playwright/advanced/adsorption-b-mobile.png" alt="Downflow bed">
  <img width="24%" src="output/playwright/advanced/balances-a-mobile.png" alt="Recycle flowsheet">
</p>
</details>

## Run locally

The application uses Next.js, React and TypeScript. The repository includes a Bun lockfile. Use Node.js 24 and Bun for the following setup. The initial compilation needs access to the configured Google fonts.

```sh
bun install --frozen-lockfile
bun run dev
```

Open [the laboratory directory](http://localhost:3000/?view=directory). The simulation engines run locally without an account, database or API key.

### Verify a checkout

Stop the development server before building in the same directory. Run type checking and lint separately because the Next.js configuration skips those checks during the build.

```sh
npx --yes tsx --test lib/*.test.ts
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js .
node node_modules/next/dist/bin/next build
```

The test runner `tsx` is a development tool that npx may fetch on first use. See the [Phase IV verification instructions](GUIDED_LABS.md#verification) and [guided browser results](output/playwright/guided/verification.json).

## Scientific scope and review

The laboratories use bounded teaching models. Conditions and readings are simulated. A closed balance checks internal consistency. Applying a model to physical equipment requires independent data, applicable correlations and engineering review.

- [Advanced chemical engineering](LAB_EXPANSION_III.md) covers laboratories 15–18, independent calculations, references, verification and limits.
- [Thermal and separation processes](LAB_EXPANSION_II.md) covers laboratories 11–14, property sources, worked checks and model limits.
- [Transport and unit operations](LAB_EXPANSION.md) covers laboratories 07–10, equations, assumptions, numerical checks and sources.
- [Core models](CORE_MODELS.md) documents the original six laboratories’ equations and assumptions.
- [Analysis and learning guide](ANALYSIS_AND_THEORY.md) documents the six original laboratories and their worked examples.
- [Apparatus review](APPARATUS_REVIEW.md) describes the original nine equipment configurations and visual conventions.

The [calculation modules](lib) supply numerical results to the [shared workbench](components/lab-shared). The [expansion models](lib/operations) and [equipment drawings](components/operations) are separate so the equations can be tested without a browser.

### Release history

Phase IV added the guided notebook, 98 prescribed trials and subject-based discovery. [Phase IV notes](GUIDED_LABS.md) include model boundaries, storage behavior and verification evidence.

Phases 1 through 2.5.3 introduced the six original laboratories. Expansions I, II and III added four laboratories each. The [changelog](app/changelog/page.tsx) records Phase 2.5.3 as implemented and pending final independent re-verification. The local tests and browser captures support instructor review and student testing.
