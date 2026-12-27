# Entrolume · Advanced chemical engineering

[Review gallery](output/playwright/advanced/index.html) · [Chromium record](output/playwright/advanced/verification.json) · [Independent checks](lib/advanced.test.ts)

Starting from `9eacc948976e1ede1e64fd4bf121721a5dc74758`, Expansion III adds eight selectable experiments and 33 scenarios. The directory now contains 18 laboratories with 31 experiment modes and 142 presets. The two thermodynamics workbenches count separately. Changing the isotherm is a scenario choice within batch adsorption.

| Laboratory | A | B | Presets | Inspect |
|---|---|---|---:|---|
| 15 · [Electrochemical Engineering](lib/operations/electrochemistry.ts) | Specified voltage | Polarization | 4 + 4 | Fraction of applied current |
| 16 · [Heterogeneous Catalysis](lib/operations/catalysis.ts) | Site balance | Internal diffusion | 4 + 4 | Pressure sweep or radial position |
| 17 · [Adsorption](lib/operations/adsorption.ts) | Batch contact | Fixed bed | 4 + 4 | Dose or elapsed time |
| 18 · [Process Design and Balances](lib/operations/balances.ts) | Recycle and bypass | Mixing and heat duty | 5 + 4 | Throughput or duty, plus selectable tags |

Use Simulate to set the operating point. A probe inspects a sweep without replacing that point. Analyze shows the selected run and its calculation. Learn & Theory lets a learner try one change, revert it, or apply it. The worked problem can be loaded independently. All scenario inputs are teaching specifications. No measured performance data, proprietary catalyst parameters or adsorbent ratings are implied. The field declarations in each linked module define the accepted numerical intervals. These are exercise domains, not equipment ratings.

## 15 · Charge, energy and polarization

The [DOE explanation of water electrolysis](https://www.energy.gov/cmei/fuels/hydrogen-production-electrolysis) describes the proton-conducting arrangement used in the drawing. The anode oxidizes two liquid waters into oxygen, four protons and four electrons. At the cathode, two protons and two electrons produce each hydrogen molecule. The metal wires carry electrons opposite conventional current. Only the protons are drawn crossing the separator.

With $j$ in A/cm² and area $A$ in cm², $I=jA$. Every series cell passes $I$ amperes. For uniform cells and net yield $f$ expressed as a fraction,

$$\dot n_{H_2}=3600NIf/(2F),\qquad \dot n_{O_2}=\dot n_{H_2}/2,\qquad \dot n_{H_2O,cons}=\dot n_{H_2}.$$

These are stack mol/h. Divide by $N$ for one cell. This [electrolysis review](https://www.sciencedirect.com/science/article/pii/S2589299124000168) gives the series factor. We assume proportional net loss of both products, as in recombination. Independent parasitic chemistry would require a different water and oxygen balance. Dry volumes sum the separate outlets at 273.15 K and 101.325 kPa using ideal gas behavior. Temperature and pressure do not change the electron count.

Use [CODATA constants](https://physics.nist.gov/cuu/pdf/all.pdf) $F=96485.33212$ C/mol and $R=8.314462618$ J/(mol K). [Hydrogen](https://webbook.nist.gov/cgi/cbook.cgi?Name=H2) and [water](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=F) use 2.01588 and 18.0153 g/mol. DC power $P=NVI/1000$ in kW gives $Pt$ kWh for hours $t$. Divide power by kg H₂/h for kWh/kg. The energy ratios are $\dot n_{H_2}B/(3600P)$ with $B$ in kJ/mol. LHV uses 241.826 for vapor and HHV uses 285.83 for liquid product water in combustion. The Gibbs basis uses 237.13 for reversible work at 298.15 K. See the [water splitting energy balance](https://stax.strath.ac.uk/downloads/5m60qs23q?locale=en#page=80). A DC-only HHV ratio above one requires an external heat contribution. Zero current gives no defined energy ratio. Zero production gives no defined specific consumption.

Experiment A takes 1.23–3 V as a supplied energy-accounting condition. B sets unit activities and 298.15 K. With a symmetric effective single-electron transfer step on each electrode, [Butler–Volmer kinetics](https://www.uibk.ac.at/media/filer_public/97/54/975485ae-b976-4196-82ce-4be74f0128a1/electrochemistry_fundamentals_noemi_aguilo-aguayo.pdf#page=12) reduce to

$$|\eta_k|=\frac{2RT}{F}\operatorname{asinh}(j/(2j_{0,k})),\quad V=\frac{237130}{2F}+|\eta_a|+|\eta_c|+j\,ASR.$$

Convert the exchange inputs from mA/cm² to A/cm² and use Ω cm² for ASR. At zero current only reversible voltage remains. The Tafel limit and nonstandard Nernst correction are supplementary. No mass-transfer term, rectifier, auxiliary load, crossover model or technology-specific prediction is included. The 0–2 A/cm² sweep can exceed real transport limits.

**Independent checks.** Five cells at 100 A, 2 V and full yield pass 720,000 C each in two hours. Dividing 3.6 MC by $2F$ gives 18.655685 mol H₂ and half that much O₂. A 10 V stack draws 1 kW and consumes 2 kWh or 53.1807 kWh/kg. At 0.5 A/cm² with exchange inputs 0.01 and 10 mA/cm² and ASR 0.15, the contributions are 1.228840 + 0.555976 + 0.201040 + 0.075 V. The tests substitute both losses back into the forward difference of exponentials from near equilibrium through the upper current bound.

## 16 · Surface and pellet rates

For $A+*\rightleftharpoons A*$ followed by slow $A*\to B+*$, the [single-site derivation](https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Physical_Chemistry_%28LibreTexts%29/31%3A_Solids_and_Surface_Chemistry/31.08%3A_Using_Langmuir_Isotherms_to_Derive_Rate_Laws_for_Surface-Catalyzed_Gas-Phase_Reactions) gives $\theta=Kp/(1+Kp)$, $\theta_*=1/(1+Kp)$ and $r=k\theta$. Use bar, bar⁻¹ and mol/(kg catalyst s). No product competition or transport limitation enters A. The dilute law $kKp$ has relative excess $Kp$ for positive pressure. It is displayed only up to 10% excess.

For $X=k,K$, set $\ln(X/X_{500})=1000E_X(1/500-1/T)/R$ using activation energy and adsorption enthalpy respectively in kJ/mol. The [integrated van ’t Hoff relation](https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Physical_Chemistry_%28LibreTexts%29/26%253A_Chemical_Equilibrium/26.07%253A_The_van_%27t_Hoff_Equation) assumes constant enthalpy. At fixed positive pressure the apparent activation energy is $E+\theta_*\Delta H$. The fit is nonunique.

B uses an independent first-order volumetric coefficient in s⁻¹. [Fogler’s diffusion and reaction treatment](https://public.websites.umich.edu/~essen/html/byconcept/cdchap/12chap/ECRE_CD-CH12.pdf) gives, with radius in mm, diffusivity in mm²/s and $x=r/R_p$,

$$\phi=R_p\sqrt{k/D_e},\quad C/C_s=\frac{\sinh(\phi x)}{x\sinh\phi},\quad \eta=3(\phi\coth\phi-1)/\phi^2.$$

The centre limit is $\phi/\sinh\phi$, the surface ratio is one and the mean pellet rate is $\eta k C_s$ in mol/(m³ s). For small $\phi$ the effectiveness expansion through sixth order avoids cancellation. Scaled exponentials avoid overflow for large arguments. At zero sink the limiting profile and effectiveness are unity. The spherical section uses calculated samples. Pores and bed geometry are schematic. No external film, reactor conversion, non-isothermal coupling or catalyst identity is inferred.

**Independent checks.** At 500 K, 1 bar, affinity 1 bar⁻¹ and saturated rate 2, half the sites react and the rate is 1. The tests differentiate log rate numerically against reciprocal temperature. For 2 mm, 1 mm²/s, 1 s⁻¹ and 5 mol/m³, $\phi=2$ and the centre ratio is 0.551441. Simpson quadrature of $3x^2 C/C_s$ gives 0.805972 and a rate of 4.02986 mol/(m³ s). The grid check spans $\phi=0$ through 3163.

## 17 · Equilibrium versus column service

[Published isotherm definitions](https://www.mdpi.com/1420-3049/29/24/6001) establish the liquid concentration and dry-solid loading bases. No data or fitted constants were transferred. For $C$ in mg/L and $q$ in mg/g,

$$q_L=q_m bC/(1+bC),\qquad q_F=K C^a,\qquad VC_e+m q(C_e)=VC_0.$$

Use $b$ in L/mg and $K$ in (mg/g)(L/mg)$^a$ with $a=1/n$ from 0.2 to 1. For positive liquid volume and nonnegative parameters, liquid plus solid inventory increases strictly with $C$. Bracket each law separately on $[0,C_0]$ and bisect until the bracket stops changing or 400 iterations elapse. Reject a mass residual above $10^{-10}$ times initial inventory. Zero initial concentration gives no removal percentage. At zero mass no adsorption occurs and actual loading is unavailable. Zero affinity leaves the feed unchanged. Site utilization $q/q_m$ exists only for Langmuir. A Freundlich fit should stay within its measured range.

The [AIChE ideal front description](https://www.aiche.org/sites/default/files/docs/pages/adsorption_basics_part_1.pdf#page=4) motivates the second experiment. With uniform fresh packing, instantaneous capture, negligible fluid inventory, constant $Q$ in L/min and working capacity $q^*$ in mg/g,

$$t_b=m q^*/(QC_0),\qquad M_s(t)=\min(QC_0t,m q^*).$$

Outlet concentration is zero before arrival and $C_0$ from arrival onward. All breakthrough settings from 1 to 90% coincide with 95% exhaustion. The spent fraction $M_s/(m q^*)$ determines the ideal interface location. Bed-average loading is $M_s/m$. No measured breakthrough width, real mass transfer zone, thermal front or axial dispersion is inferred. The working inventory is specified separately from the batch isotherms.

**Independent checks.** With 1 L at 50 mg/L and 1 g of solid, $q_m=50$ mg/g and $b=0.04$ L/mg, the Langmuir balance becomes $0.04C^2+C-50=0$. The positive root is 25 mg/L. The other 25 mg is on the solid. With $K=4$ and $a=0.5$, substituting $u=\sqrt C$ gives $u^2+4u-50=0$. For the bed, 100 g at 30 mg/g holds 3000 mg. Feeding 2 L/min at 20 mg/L gives 75 minutes of capture. After 90 minutes, 600 mg has passed. The tests integrate the sampled outlet deficit independently.

## 18 · Material and energy boundaries

The [UBC unit operations description](https://pressbooks.bccampus.ca/chbe220/chapter/unit-operations-and-material-balances/) distinguishes a composition-preserving splitter from a selective separator. The [LearnChemE purge example](https://learncheme.com/quiz-yourself/interactive-self-study-modules/purge-stream-in-a-system-with-recycle/purge-stream-in-a-system-with-recycle-summary/) explains the need for a contaminant exit. All flows in A are kg/h. Percent controls are divided by 100.

| Unit | Incoming | Outgoing | Specification |
|---|---|---|---|
| M1 | S1 fresh, S8 recycle | S2 mixture | Component sums |
| D1 | S2 | S3 treated feed, S4 bypass | Common bypass fraction $d$ |
| V1 | S3 | S5 extract, S6 reject | Individual recoveries $s_i$ |
| D2 | S6 | S7 purge, S8 recycle | Common purge fraction $p$ |
| M2 | S4, S5 | S9 product | Component sums |

For each component with fresh rate $F_i$, solve the linear feedback directly,

$$M_i=F_i/[d+(1-d)(s_i+(1-s_i)p)],\quad P_i=M_i[d+(1-d)s_i],\quad U_i=M_i(1-d)(1-s_i)p.$$

Here $M$ is S2, $P$ is S9 and $U$ is S7. Check $F_i-P_i-U_i$ for A and B. Recovery uses product A divided by fresh A. Recycle ratio uses S8/S1. Fractions use each stream's own total and are absent at zero flow. Each component has eight unknown rates, two mixer equations and six splitter or separator equations. With both components fed, zero escape precludes steady operation. Escape below $10^{-8}$ is rejected for conditioning. There is no arbitrary flowsheet or unconstrained specification solver.

**Independent check.** Feed 80 A and 20 B, bypass nothing, recover half of A and none of B, purge one fifth of reject. The B circulation into the separator must be 100 to discharge 20. Each pass returns 40% of incoming A, so its mixed flow is $80/(1-0.4)=133.3333$. Product is 66.6667 A, purge is 13.3333 A plus 20 B, and recycle is 133.3333 total. The test suite also iterates the loop from zero recycle for every scenario and checks each unit independently.

Experiment B applies the [steady open-system first law](https://learncheme.com/quiz-yourself/interactive-self-study-modules/first-law-open-systems/first-law-open-systems-summary/) to two single-phase feeds in kg/s. Set the component enthalpy reference to 0 °C and assume constant user-supplied $c_p$ in kJ/(kg K), no heat of mixing, shaft work, loss or kinetic and potential changes.

$$G_i=\dot m_i c_{p,i},\qquad T_m=\frac{\sum G_iT_i}{\sum G_i},\qquad Q=\sum G_i(T_o-T_m).$$

Two balances determine mixed temperature and signed duty at the specified outlet. Heat into the material is positive in kW. An optional zero B stream has no displayed temperature or composition. No phase equilibrium, utility selection or heat recovery is calculated.

**Independent check.** For 2 kg/s at 20 °C and 1 kg/s at 80 °C, both at 4 kJ/(kg K), the weighted mean is 40 °C. Heating the first feed directly to 60 °C requires 320 kW and cooling the second releases 80 kW. Net input is 240 kW, equal to the calculated exchanger duty. Outlet enthalpy flow is 720 kW.

## Verification and reproduction

On 27 December 2026 the original checkout passed 285 tests. The expanded checkout passed **321 tests** with no skips or failures, including 36 new tests. Separate TypeScript and ESLint checks and the Next.js production build passed. The home route reported 313 kB first-load JavaScript.

Chromium 156.0.8078.4 exercised all **142 presets in 31 modes across 18 labs** and all 24 new export downloads with no page or console errors. The flowsheet checks exercised every tag control and clicked stream and equipment targets in both drawings. After the sweep, two reference links changed. The rebuilt application passed a focused check of all eight Sources panels and the corrected URLs. The gallery reflects the full sweep. No calculation or apparatus changed after that sweep.

Use the [checkout commands](README.md#verify-a-checkout) and [standalone instructions](LAB_EXPANSION.md#verification-and-reproduction). Use the same loopback port for the standalone server and the verifier. Run `node output/playwright/advanced/verify.mjs` with Playwright and matching Chromium installed. `PW_MODULE` can point to an existing Playwright Core installation. Open [the gallery](output/playwright/advanced/index.html) locally to inspect all 64 captures.

Saved runs remain local to an experiment in the mounted laboratory. Reloading or leaving the lab clears them. There is no storage migration. CSV includes operating and comparison values, the active calculation trace, domain assumptions, 101 probe samples, analysis tables where applicable and plot coordinates. Blank cells denote unavailable series values. SVG and PNG export the current drawing. A scaled flowsheet retains the specified run in its separate tag inspector.

Browser checks cover the catalog, menu, keyboard switcher, presets and the three workspaces. For each new mode the sweep checks invalid input blocking, reset, zoom, probe response, two saved runs and reload, chart inspection, trial revert and apply, worked metrics against the loaded run and one drawn value, plus CSV sections, XML parsing and PNG signature. It checks viewport overflow, toolbar overlap, math errors and drawing text bounds. The 1440 × 1000 desktop and mobile layouts include light and dark modes. Additional widths include 320, 768 and 1024 px.

The numerical evidence verifies the equations and independent limiting or worked cases. No physical apparatus, experimentally fitted parameters, classroom outcomes, assistive technology, Firefox, Safari or physical mobile devices were validated. Mobile apparatus markings can require zoom. No production deployment is included.
