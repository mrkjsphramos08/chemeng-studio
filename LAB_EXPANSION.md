# Entrolume laboratory expansion I

## Implementation specification

Use the existing query router, dynamic workbenches, parameter rail, Study lessons and plot inspector, inline Bench materials and local downloads. Each lab has two switchable experiments with separate presets, trials, worked examples and comparable in-memory runs. Reset restores the current experiment. No persistence migration. Use closed forms with explicit domain checks and independently calculated test cases.

| Lab | Experiment and principal evidence | Model boundary |
| --- | --- | --- |
| 07 Mass Transfer | Steady planar diffusion cell and countercurrent absorber. Probe distance or depth, compare bulk and equilibrium values, check flux and solute balances. | Constant D, dilute linear equilibrium and specified overall coefficient. |
| 08 Fluid–Solid Systems | Retained bed and freely supported upflow bed. Resolve Ergun terms and locate the buoyant weight crossing. | Spheres, uniform voidage at onset. No bed expansion or solids trajectory. |
| 09 Filtration | Pressure cell at fixed differential or imposed rate. Scrub the filtration history, linearize resistance and locate the pressure limit. | Incompressible cake with constant specific resistance. |
| 10 Drying | Tray inventory with constant and linear falling rates. Compare Newton and Page moisture ratios on a common time axis. | Uniform bulk sample, fixed surroundings and prescribed coefficients. No fitting, spatial field or energy balance. |

[Review gallery](output/playwright/expansion/index.html) · [Browser record](output/playwright/expansion/verification.json) · [Scientific tests](lib/operations.test.ts) · [Implementation](lib/operations)

## Instructor notes

Use the A and B controls to change experiments. The upper results describe the selected operating conditions or final batch state. The slider below the apparatus inspects a location, flow ramp or instant. In Analyze, select the reference label to return the graph cursor to its marker. A saved run freezes the settings and results. Each experiment has its own comparison table. Export before changing laboratories or reloading. CSV includes current and saved conditions, displayed comparisons, the active calculation trace, 101 unrounded apparatus samples and the active graph data. SVG and PNG preserve the apparatus at the inspected position.

All examples use synthetic conditions. Coefficients are supplied parameters unless their source is stated. Sliders bound teaching examples and are not equipment ratings. Each model checks required fields, finite numbers, declared ranges and coupled constraints before calculating. Invalid runs cannot be saved or exported. Empty drafts revert on blur. The numerical checks below verify the stated relationships. They cannot demonstrate that a real material or apparatus satisfies those assumptions.

## 07 · Mass Transfer

### Molecular diffusion

[MIT’s steady-state diffusion notes](https://ocw.mit.edu/courses/3-091-introduction-to-solid-state-chemistry-fall-2018/aa1e1cabaa1d4904209040f98b4436a3_MIT3_091F18_REC26.pdf) relate flux to the concentration gradient. In a planar film of thickness $\delta$ in metres, use concentration $C$ in mol/m³ and constant diffusivity $D$ in m²/s. The controls convert mm to m and the diffusivity scale to multiples of $10^{-9}$ m²/s. For fixed face concentrations and no sources, reaction, convection or accumulation,

$$C(z)=C_0+(C_1-C_0)z/\delta,\qquad J=-D(C_1-C_0)/\delta.$$

Positive flux in mol/(m² s) points right. With 60 and 10 mol/m³, $\delta=0.001$ m and $D=2\times10^{-9}$ m²/s, the midpoint is 35 mol/m³ and $J=10^{-4}$ mol/(m² s). Exchanging the faces reverses the sign. Equal faces give zero. Fick’s second law appears only as background.

### Packed absorption

The [LearnChemE absorber balance](https://learncheme.com/quiz-yourself/interactive-self-study-modules/absorption-columns/absorption-columns-screencasts/) supplies the operating line. Only the balance carries over from staged absorption. The continuous contact model follows the dilute interphase driving force and transfer-unit treatment in [Perry’s Chemical Engineers’ Handbook, Heat and Mass Transfer](https://schneider.cheme.cmu.edu/Files/Perry%27s%20Chemical%20Engineers%27%20Handbook%207th%20Edition/5.%20Heat%20and%20Mass%20Transfer.pdf#page=57).

Depth $z$ in m increases from the top. Gas enters at $H$ and liquid at zero. $G,L$ are constant total molar flows divided by the same empty column area, in mol/(m² s). No diameter is needed. Gas and liquid mole fractions are $y,x$. Subscripts $i,o$ denote inlet and outlet. Assume isothermal, isobaric dilute plug flow, one transferred species, no reaction, linear equilibrium $y^*=mx$, and a uniform overall gas coefficient times interfacial area $K_y a$ in mol/(m³ s) per unit gas mole fraction. Hold it fixed during flow comparisons. No packing hydraulics or multicomponent prediction is implied.

$$x=x_i+(G/L)(y-y_o),\qquad G\,dy/dz=K_y a(y-mx).$$

$$HTU=G/(K_y a),\quad N=H/HTU,\quad q=1-mG/L,\quad F(u)=\frac{\exp(qu)-1}{q}.$$

Evaluate the exponential difference with expm1 and use $F(u)=u$ at $q=0$. The top gap $\Delta_0=(y_i-mx_i)/(1+F(N))$ gives $y_o=mx_i+\Delta_0$ and $y(z)=y_o+\Delta_0 F(z/HTU)$. The local gap is $\Delta_0\exp(qz/HTU)$. Reject $y_i-mx_i\le10^{-14}$ to exclude near-equilibrium and stripping feeds. Removal is $100(y_i-y_o)/y_i$ percent. Closure is $G(y_i-y_o)-L(x_o-x_i)$.

**Independent check.** At $G=2$, $L=4$, $m=2$, $K_y a=2$, $H=2$, $x_i=0$ and $y_i=0.02$, the operating and equilibrium slopes coincide. The uniform gap equals $y_o$, so $0.02-y_o=2y_o$. Both outlets equal 0.0066667 and removal is 66.667%. Tests also integrate $dy/(y-mx)$ and the volume source independently by trapezoidal quadrature with 4,000 intervals.

## 08 · Fluid–Solid Systems

Use the [Ergun pressure loss](https://neutrium.net/articles/fluid-flow/pressure-drop-through-a-packed-bed/) and the [Carnegie Mellon fluidization balance](https://kitchingroup.cheme.cmu.edu/differentiable-flowsheets/docs/unit-operations-chemical.html#fluidization). The empirical 150 and 1.75 coefficients apply here to a uniform random packing of noncohesive spheres with sphericity one. The incompressible liquid has density $\rho$ in kg/m³ and viscosity $\mu$ in Pa s. Convert particle diameter $d$ and empty-tube speed $U$ from mm and mm/s, and viscosity from mPa s. Bed height $H$ is in m and void fraction is $\varepsilon$. Ignore wall effects, channeling and distributor losses. The taps display frictional pressure above hydrostatic head.

$$\Delta P/H=aU+bU^2,\quad a=\frac{150\mu(1-\varepsilon)^2}{\varepsilon^3 d^2},\quad b=\frac{1.75\rho(1-\varepsilon)}{\varepsilon^3d},\quad Re_p=\frac{\rho Ud}{\mu}.$$

A retaining screen keeps Experiment A fixed. For Experiment B the supplied height and voidage describe onset and the unexpanded bed below onset. The particle density must exceed the liquid density. With $g=9.80665$ m/s² and immersed weight density $w=(\rho_s-\rho)g(1-\varepsilon)$ in Pa/m,

$$U_{mf}=\frac{2w}{a+\sqrt{a^2+4bw}},\qquad \Delta P_{mf}=Hw.$$

B controls $U/U_{mf}$ directly so a ratio of one selects onset exactly. Below one use Ergun. Above one the assumed retained inventory gives an ideal plateau at $Hw$. There is no post-onset prediction of bed height, voidage, velocity limits for entrainment, or a viscous/inertial partition. The illustrated inventory stays at the reference height.

**Independent check.** For 1 mm spheres, $\rho_s=2500$, $\rho=1000$, $\mu=0.001$, $\varepsilon=0.4$, $H=0.5$ and $U=0.01$ in SI, $Re_p=10$. The pressure terms are 4218.75 and 820.3125 Pa. Bisecting $843750U+16406250U^2=8825.985$ gives 8.915 mm/s and 4412.9925 Pa at onset. The unrestrained bed already requires the support model at 10 mm/s.

## 09 · Filtration

The [University of South Carolina filter press experiment](https://cse.sc.edu/~gatzke/460/A-Filter%20Press.pdf#page=4) and [Michigan Tech filtration notes](https://pages.mtu.edu/~drshonna/cm4710f07/lectures/chapter11#page=10) motivate a constant cloth resistance and a cake resistance proportional to dry mass per area. With area $A$ in m², liquid viscosity $\mu$ in Pa s, dry deposit $c$ in kg/m³ of filtrate, specific resistance $\alpha$ in m/kg and collected volume $V$ in m³,

$$R_c=\alpha cV/A,\qquad Q=dV/dt=\frac{A\Delta P}{\mu(R_m+R_c)}.$$

Both resistances are in m⁻¹. Convert kPa, L and mL/s to Pa, m³ and m³/s. Both resistance controls use multiples of $10^{10}$ in their respective units. Assume a uniform incompressible cake with no settling, bypass, blinding, washing or changing viscosity. Apparent thickness is illustrative because porosity and solid density are unspecified.

**Fixed pressure.** Write $t=BV+SV^2$, where $B=\mu R_m/(A\Delta P)$ in s/m³ and $S=\mu\alpha c/(2A^2\Delta P)$ in s/m⁶. Evaluate $V=2t/(B+\sqrt{B^2+4St})$ to avoid subtraction and handle zero solids. At $V=0$ plot the limiting intercept for $t/V$. The line recovers $R_m=BA\Delta P/\mu$ and, when $c>0$, $\alpha=2SA^2\Delta P/(\mu c)$.

**Fixed rate.** $V=Qt$ gives $\Delta P=\mu QR_m/A+\mu\alpha cQ^2t/A^2$. The requested duration is $V_t/Q$. Stop at the earlier of the target and the pressure ceiling. Reject initial demands leaving no positive operating interval. At zero solids a feasible pressure stays flat. Comparisons at the ceiling allow relative roundoff of $10^{-12}$. Only the demand plot extrapolates the ramp past shutdown.

**Independent check.** Use $A=0.01$, $\mu=0.001$, $c=20$, $\alpha=R_m=10^{10}$ in their distinct SI units. At 100 kPa, collecting 1 L takes 10 s for the cloth term and 10 s for the growing cake. The line has intercept 10,000 s/m³ and slope $10^7$ s/m⁶. At 20 mL/s, pressure starts at 20 kPa and rises by 0.8 kPa/s. A 40 kPa limit stops collection at 25 s and 0.5 L. A 60 kPa limit permits exactly 1 L in 50 s.


## 10 · Drying

Use the conventions in [NPTEL’s dryer module](https://archive.nptel.ac.in/content/storage2/courses/103103027/pdf/mod4.pdf#page=4) and [Perry’s Chemical Engineers’ Handbook, Solids Drying](https://schneider.cheme.cmu.edu/Files/Perry%27s%20Chemical%20Engineers%27%20Handbook%207th%20Edition/12.%20Psychrometry%2C%20Evaporative%20Cooling%2C%20and%20Solids%20Drying.pdf#page=27). Dry mass $M$ is constant in kg. Water mass $m_w$ gives dry-basis moisture $X=m_w/M$ and wet-basis fraction $w=X/(1+X)$. The sample weighs $M(1+X)$ kg. Water removed is $M(X_0-X)$ kg. Require $X_e<X_t<X_0$, where $X_e$ is equilibrium and $X_t$ the target. No finite time is reported at equilibrium.

**Two-period curve.** Use hours, exposed area $A$ in m² and constant flux $N_c$ in kg/(m² h). For fixed conditions and $X_c>X_e$, the linear falling law is an explicit teaching assumption. There is no warmup, shrinkage or energy balance.

$$-M\,dX/dt=A N_c\min\left(1,\frac{X-X_e}{X_c-X_e}\right).$$

The constant duration is the positive portion of $X_0-\max(X_t,X_c)$ divided by $k=A N_c/M$. For $X_t<X_c$ add

$$t_2=\frac{X_c-X_e}{k}\ln\left(\frac{\min(X_0,X_c)-X_e}{X_t-X_e}\right).$$

The time profile first decreases linearly if above critical moisture. Free moisture then decays exponentially, including for a batch starting below the critical point. With 2 kg dry solids, 0.5 m², flux 0.8, $X_0=0.8$, $X_c=0.4$, $X_e=0.1$ and $X_t=0.2$, the result is $2+1.5\ln 3=3.64792$ h. The tray loses 1.2 kg and ends at 16.667% wet basis.

**Thin-layer comparison.** [The Processes review](https://www.mdpi.com/2227-9717/10/1/118) compares Newton, Page and the equivalent rescaled Page form. [The Foods study](https://www.mdpi.com/2304-8158/8/5/147) illustrates experimental use. No fitted constants or material data were imported.

$$MR=\frac{X-X_e}{X_0-X_e},\qquad MR_N=e^{-t/\tau},\qquad MR_P=e^{-(t/\tau)^n}.$$

Both models reach $1/e$ at the user-supplied time $\tau$ in hours. The original Page coefficient is $\tau^{-n}$ in h⁻ⁿ. Restricting $1\le n\le2$ keeps the initial slope finite and includes the Newton limit. At $MR_t=0.25$, $\tau=2$ h and $n=2$, Newton takes $2\ln 4=2.77259$ h and Page takes $2\sqrt{\ln 4}=2.35482$ h. The balance follows Page. The curves describe a hypothetical sample. They do not identify a mechanism or predict effects of air velocity, humidity or heating.

## Review evidence

| Laboratory | Simulate | Analyze | Learn & Theory | Mobile example |
| --- | --- | --- | --- | --- |
| Mass Transfer | [Absorber](output/playwright/expansion/mass-transfer-b.png) | [Diffusion](output/playwright/expansion/mass-transfer-a-analysis.png) | [Column](output/playwright/expansion/mass-transfer-b-learn.png) | [Solute balance](output/playwright/expansion/mass-transfer-b-worked.png) |
| Fluid–Solid Systems | [Column](output/playwright/expansion/fluid-solid-b.png) | [Ergun](output/playwright/expansion/fluid-solid-a-analysis.png) | [Support](output/playwright/expansion/fluid-solid-b-learn.png) | [Onset](output/playwright/expansion/fluid-solid-b-worked.png) |
| Filtration | [Pressure cell](output/playwright/expansion/filtration.png) | [Pressure ramp](output/playwright/expansion/filtration-b-analysis.png) | [Throughput](output/playwright/expansion/filtration-a-learn.png) | [Resistance](output/playwright/expansion/filtration-a-worked.png) |
| Drying | [Tray](output/playwright/expansion/drying.png) | [Kinetics](output/playwright/expansion/drying-b-analysis.png) | [Rate curve](output/playwright/expansion/drying-a-learn.png) | [Time split](output/playwright/expansion/drying-a-worked.png) |

## Instructional limits and next experiments

- Start instructor review with the direction of the absorber coordinate, the superficial velocity definition and the distinction between prescribed targets and measured outcomes. Ask students to predict what a parameter change will do before opening the trial explorer.
- Each new experiment includes one worked problem and a guided question. Student comprehension, keyboard-only classroom use and screen-reader behavior deserve a pilot. Small embedded markings may need Zoom on a phone. The diagrams are original educational sections. Dimensions, flow dashes, particle packing and cake thickness are schematic.
- For a subsequent expansion, a liquid–liquid extraction lab could reuse the operating-line inspector. A settling and clarification lab could extend the force-balance lesson with a separately validated drag law. An evaporation lab could connect drying inventories to a measured energy balance. None of these models is implemented here.

## Verification and reproduction

The original local suite passed 195 tests before development. The final suite passed 234, with 39 new tests and updated expectations for ten catalog entries and twelve canonical views. The six previous calculation engines and existing run storage were left intact. The separate TypeScript check, repository ESLint run, Git whitespace check and optimized Next.js build passed. The final build used the repository’s original output configuration and reported 310 kB first-load JS for the home route.

The local [gallery](output/playwright/expansion/index.html) contains 64 images, including a desktop trace and a mobile worked problem for each experiment. The [browser script](output/playwright/expansion/verify.mjs) uses Playwright with Chromium. It exercised the home launcher count, directory filter, switcher, keyboard palette and the 46 original and 30 new scenarios. For each new experiment it checked the parameter rail, invalid-state save protection, probe changes and reset, zoom, comparison and reload, calculation math, pointer and keyboard inspection, trial revert and application, theory chapters, example-to-analysis metric equality and three downloads. It parsed SVG as XML and checked for unresolved CSS variables, inspected the CSV headers and checked the PNG signature. See the [recorded example values](output/playwright/expansion/verification.json).

Desktop captures use 1440 × 1000. The set includes dark and light screens, mobile layouts at 390 × 844 and 360 × 800, full-page examples at 430 pixels wide and desktop calculation details. Additional checks at 320, 768 and 1024 pixels inspect the workbench for viewport overflow and overlapping toolbar controls. Narrow tables and wide formulas scroll within their containers. This is Chromium emulation. Physical devices, screen readers, Firefox, Safari, live hosting and experimental measurements remain outside the verification.

To reproduce after the [build commands](README.md#verify-a-checkout), copy static resources into the fresh standalone bundle and run the server. In PowerShell from the project root,

```powershell
Copy-Item -LiteralPath public -Destination .next/standalone -Recurse -Force
Copy-Item -LiteralPath .next/static -Destination .next/standalone/.next -Recurse -Force
$env:HOSTNAME = '127.0.0.1'
$env:PORT = '3418'
node .next/standalone/server.js
```

Run `node output/playwright/expansion/verify.mjs` in a second terminal with Playwright and matching Chromium installed. The optional `PW_MODULE` environment variable accepts an absolute path to an existing Playwright or playwright-core installation. The test updates the local evidence files. Open [index.html](output/playwright/expansion/index.html) locally to switch among all four views. Stop the server before rebuilding, since Windows can hold the standalone output directory open.
