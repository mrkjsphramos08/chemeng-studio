# Entrolume · Thermal and separation processes

[Desktop and mobile gallery](output/playwright/thermal/index.html) · [Verification record](output/playwright/thermal/verification.json) · [Thermal tests](lib/thermal.test.ts) · [Separation and integration tests](lib/separations.test.ts)

## Implementation specification

The starting checkpoint was `1cdd3e73eed2db349bd32c01d197f18b7e7209a4` on local and remote main, with 234 passing tests. The expansion adds eight experiment modes and 33 presets to the existing 15 modes and 76 presets. The count uses separately selectable workbenches or A/B modes, with two thermodynamics modes. Reactor choices, control strategies and other variants within a mode are scenarios.

| Laboratory | A | B | Presets | Independent variable on the apparatus |
| --- | --- | --- | ---: | --- |
| 11 · [Evaporation](lib/operations/evaporation.ts) | Size one effect and rate installed area | Size two forward-feed effects | 4 + 4 | Fraction of design load |
| 12 · [Humidification & Cooling Towers](lib/operations/air.ts) | Coil or adiabatic spray | Measured counterflow tower | 5 + 4 | Temperature path or share of total streams |
| 13 · [Crystallization](lib/operations/crystallization.ts) | Closed cooling | Isothermal water removal | 4 + 4 | Fraction of specified change |
| 14 · [Liquid–Liquid Extraction](lib/operations/extraction.ts) | Fresh or loaded solvent | Two to five fresh portions | 4 + 4 | Solvent charge or discrete contact |

Each [experiment](lib/operations/model.ts) owns its domain checks, calculations, samples, graph coordinates and lesson. The [shared workbench](components/operations/lab.tsx) binds these to the existing router, parameter rail, reset, isolated trial, worked example, Analyze trace and per-experiment comparisons. Save Run retains results in memory until navigation out of the laboratory or a reload. No persistence schema changed. CSV contains inputs, comparisons, calculation steps, balance checks, assumptions, 101 probe samples and plot coordinates. Several samples correspond to the same contact in a discrete train. SVG and PNG show the current apparatus position. Blank chart cells indicate a missing series at that coordinate, including infeasible exhaust states.

The design conditions and all fitted or adjustable inputs are teaching examples. The numerical checks verify the stated equations and conversions. Physical performance requires experimental validation. The illustrations are sections with qualitative flow cues, without spatial velocity, time, particle-size or density predictions.

## 11 · Evaporation

### Properties and closure

Use [NIST Steam Tables, Table 1](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=906704#page=5) for water saturation pressure, liquid enthalpy $h$ and latent heat $\lambda$. The [property array](lib/operations/evaporation.ts) covers 20–50 °C at 5 K intervals and 50–160 °C at 10 K intervals. Multiply MPa by 1,000 to obtain absolute kPa. Interpolate each column linearly in temperature, with no extrapolation. Enthalpies are kJ/kg. For example, at 100 °C use 101.42 kPa, 419.2 kJ/kg liquid and 2256.4 kJ/kg latent heat. Interpolated pressures are approximate and for display.

The [NPTEL forward-feed balances](https://archive.nptel.ac.in/content/storage2/courses/103107096/module4/lecture4/lecture4.pdf) are specialized to steady well-mixed bodies, negligible losses, saturated vapor, saturated condensate and water-like liquid enthalpy for the whole solution, including the feed at its temperature. Solute is nonvolatile. Ignore heat of mixing, boiling-point elevation, subcooling, entrainment, fouling and line pressure loss. Real solutions can have substantial elevation and different heat capacities. The concentration sweep illustrates balances, with no product-specific property or solubility prediction.

### Single effect

Flows are kg/h. Feed $F$ contains $x$ wt % solute and concentrate $P$ contains $z$ wt %. Both concentrations use total solution mass. The imposed steam temperature $T_s$ must exceed the boiling temperature $T_1$, which must equal or exceed the feed temperature. Reject $z\le x$. Use $U$ in kW/(m² K), duty $Q$ in kJ/h, fresh steam $D$ in kg/h and economy $E$ in kg water/kg steam.

$$P=Fx/z,\quad V=F-P,\quad Q_f=F(h_1-h_f),\quad Q_1=Q_f+V\lambda_1$$

$$D=Q_1/\lambda_s,\qquad E=V/D,\qquad A_1=Q_1/[3600 U(T_s-T_1)]$$

At fixed temperature, composition and $U$, the rating scales the design feed and evaporation by $A_{\rm installed}/A_1$. The design stays visible with a warning if undersized. The rating changes throughput to keep product composition fixed. No second independent duty or pressure is imposed.

**Hand check.** With 1,000 kg/h at 10 wt % concentrated to 25 wt %, 100 kg/h solute leaves in 400 kg/h product. Remove 600 kg/h water. Heating from 40 to 100 °C takes 251,670 kJ/h, then evaporation takes 1,353,840 kJ/h. With 120 °C steam and $U=2$, the result is 729.081 kg/h steam, economy 0.822953 and 11.149375 m². At 10 m² the rating is 896.911 kg/h feed and 538.147 kg/h evaporation. Resizing for that feed returns 10 m².

### Two effects

Prescribe $T_s>T_1>T_2$, common $U$ and separate areas. The first vapor fully condenses on the second heating surface. The intermediate liquid $L=F-V_1$ cools by flashing. Write $\Delta h=h_1-h_2$.

$$V_1\lambda_1+L\Delta h=(V-V_1)\lambda_2,\quad V_1=\frac{V\lambda_2-F\Delta h}{\lambda_1+\lambda_2-\Delta h},\quad V_2=V-V_1$$

$$Q_1=Q_f+V_1\lambda_1,\quad Q_2=V_1\lambda_1,\quad A_2=Q_2/[3600U(T_1-T_2)]$$

Use $Fx/L$ for intermediate wt %. Reject nonpositive first vapor if flashing alone meets the target. Net energy counts first-effect vapor as exiting condensate and second-effect vapor as vapor. The closure is $Fh_f+D\lambda_s-Ph_2-V_1h_1-V_2(h_2+\lambda_2)$. The two duties cannot be added to obtain fresh steam demand.

**Independent check.** For the same feed with a second boil at 70 °C, bisect trial first vapor $v$ until $(1000-v)419.2+2256.4v=400(293.1)+(600-v)2626.1$. The split is 285.372 and 314.628 kg/h. Steam is 406.695 kg/h, economy 1.47531 and areas 6.21933 and 2.98108 m². The second body receives 643,913 kJ/h through its surface and 90,115 kJ/h from the cooling liquor.

## 12 · Humidification and cooling towers

### Property model

Use [ASHRAE Fundamentals, Psychrometrics](https://handbook.ashrae.org/Handbooks/F21/SI/f21_ch01/F21_Ch01_si.aspx) with the SI constants checked against the [PsychroLib equations](https://github.com/psychrometrics/psychrolib/blob/master/src/python/psychrolib/__init__.py). For $T$ in °C, let $K=T+273.15$. The liquid-water branch is evaluated only from 0.01 to 60 °C. Divide the exponential by 1,000 for kPa.

$$\ln(p_s/\mathrm{Pa})=-5800.2206/K+1.3914993-0.048640239K+4.1764768\,10^{-5}K^2-1.4452093\,10^{-8}K^3+6.5459673\ln K$$

$$p_v=\phi p_s,\quad W=0.621945p_v/(p-p_v),\quad h=1.006T+W(2501+1.86T)$$

$$v=0.287042(T+273.15)(1+1.607858W)/p$$

Here $p$ is absolute pressure in kPa (70–110), $\phi$ is relative humidity as a fraction and $W,h,v$ use kg water, kJ and m³ per kg **dry air**. The W input in g/kg sets RH at the selected temperature and pressure via $p_v=pW/(0.621945+W)$. Subsequent temperature or pressure changes hold RH fixed. Reject supersaturation and inlet dew points below 0.01 °C. Use the same $p_s$ in the chart, 25/50/75% curves and process. The constant inlet enthalpy line is clipped to physically possible humidities. The tower shows only endpoints.

Bisect $p_s(T_d)=p_v$ for dew point. Bisect between dew point and dry bulb for thermodynamic wet bulb $T_w$, with $c=4.186$ kJ/(kg K) and subscript s denoting saturation.

$$h_s(T_w)-h=cT_w[W_s(T_w)-W]$$

### Duct

An ideal coil holds $W$ until saturation and then follows it, giving $W_2=\min(W_1,W_s(T_2))$. Condensate leaves at outlet temperature. Signed heat into the air is $q=h_2-h_1+cT_2(W_1-W_2)$ in kJ/kg dry air. For a direct adiabatic spray, liquid enters at $T_w$, all added water evaporates and $h_2-h_1=cT_w(W_2-W_1)$. Require $T_w\le T_2\le T_1$. Neither path specifies area or predicts contact efficiency.

**Independent check.** Cooling from 30 °C, 60% RH to 12 °C at 101.325 kPa gives about 2.548 and 1.403 kPa vapor pressure. The corresponding loadings are 16.041 and 8.730 g/kg, leaving 7.311 g/kg liquid. Cooling the initial mixture 18 K and condensing the excess at 12 °C removes 36.73 kJ/kg dry air. The tests compare saturation values to NIST at four temperatures and verify the spray identity along the path.

### Measured tower

[ASHRAE Cooling Towers](https://handbook.ashrae.org/Handbooks/S20/SI/S20_Ch40/S20_ch40_si.aspx) describes counterflow operation. Use [range and approach](https://handbook.ashrae.org/Handbooks/A15/SI/A15_CH42/a15_ch42_si.aspx) from measured hot and cold water temperatures. $R=T_h-T_c$, $A=T_c-T_w$ and $\epsilon=R/(R+A)$. Both differences must be positive. Assume saturated exhaust to close the overall balances with inlet water $L$, dry air $G$ and evaporation $E$ in kg/s.

$$E=G[W_s(T_2)-W_1],\qquad G[h_s(T_2)-h_1]=c[LT_h-(L-E)T_c]$$

Bisect exhaust dry bulb between inlet wet bulb and hot water, requiring a root below the hot inlet and positive remaining water. The circulating load is $LcR$ kW. Air enthalpy gain includes the additional $EcT_c$ term on the 0 °C water reference. No drift, purge, fan power, internal pinch check, transfer units or Merkel sizing. Unsaturated exhaust would require another closure.

**Check.** At 30 °C, 50% RH, 101.325 kPa, $G=12$, $L=10$ and water cooling from 40 to 29 °C, the wet bulb is 22.005 °C. Range 11 K and approach 6.995 K give 61.128% effectiveness. Air leaves at 30.885 °C with 0.184449 kg/s evaporated. Air gains 482.851 kW including 460.46 kW circulating load. A separate inverse test fixes saturated air at 20 and 30 °C, derives the water flow for a 40 to 25 °C drop and recovers the chosen exhaust and 75% effectiveness.

## 13 · Crystallization

Use the anhydrous KCl entries in [Chalmers, Table 11](https://publications.lib.chalmers.se/records/fulltext/165476.pdf#page=50). [Atılım University, Table 1](https://www.atilim.edu.tr/shares/chem/files/CEAC%20103%20%28EXP%201%2C2%2C3%29.pdf#page=3) provides a second check on selected temperatures. The supported system is KCl and pure liquid water. Piecewise linear interpolation preserves the table entries and avoids inventing curvature between measurements. Never extrapolate.

| Temperature in °C | 0 | 10 | 20 | 30 | 40 | 50 | 60 | 70 | 80 | 90 | 100 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Saturation $C^*$ in g KCl per 100 g water | 27.6 | 31.0 | 34.0 | 37.0 | 40.0 | 42.6 | 45.5 | 48.3 | 51.1 | 54.0 | 56.7 |

For $M$ g solution and initial ratio $R$ on the same water basis, the feed must be fully dissolved. $e$ is percent of initial water removed. Cooling fixes $e=0$ and cannot raise temperature. Isothermal evaporation prescribes $e$ and temperature. Complete removal leaves no liquid equilibrium and is rejected. No prediction of boiling pressure, residence time or duty.

$$W_0=100M/(100+R),\quad S=W_0 R/100,\quad W=W_0(1-e/100)$$

$$D=\min(S,WC^*/100),\quad X=S-D,\quad L=W+D,\quad Y=100X/S$$

$S$ is KCl charged, $D$ dissolved, $X$ crystals and $L$ mother liquor in g. Liquor wt % is $100D/L$. Check $M=L+X+W_0-W$ and both component balances. The potential saturation ratio $100S/(WC^*)$ describes the solution if all solute stayed dissolved. At equilibrium, any excess beyond a roundoff tolerance of $10^{-12}$ g forms crystals. Nucleation, growth, hydrates, particle distributions, entrained liquid, polymorphism and impurity rejection are outside the model.

**Cooling check.** 1,400 g with 40 g KCl per 100 g water gives 400 g KCl and 1,000 g water. At 70 °C this dissolves. Saturation starts at 40 °C. At 20 °C the capacity is 340 g, so collect 60 g (15%) and 1,340 g of 25.373 wt % liquor.

**Evaporation check.** At 40 °C, 300 g KCl requires 750 g water at saturation. Removing 25% from 1,000 g water just reaches the limit. With 500 g water left, 200 g stays dissolved and 100 g crystallizes (33.333%). There are 700 g of 28.571 wt % liquor.

## 14 · Liquid–liquid extraction

Use the [distribution and repeated-contact principle](https://chem.libretexts.org/Bookshelves/Analytical_Chemistry/Analytical_Chemistry_2.1_by_David_Harvey/Analytical_Chemistry_2.1_%28Harvey%29/12%3A_Chromatographic_and_Electrophoretic_Methods/12.01%3A_Overview_of_Analytical_Separations) with a directly derived **carrier mass** balance. No volume-based coefficient or measured solvent data are imported. $F$ is kg feed carrier and $S_j$ is kg solvent carrier. $X,Y$ are g solute per kg of the respective carrier. Solute mass fraction in raffinate is $X/(1000+X)$. Assume immiscible carriers, one dilute solute, unchanged carrier amounts and linear equilibrium $Y_j=KX_j$. The dimensionless input $K$ applies only on this basis.

$$FX_{j-1}+S_jY_i=FX_j+S_jY_j,\quad X_j=\frac{FX_{j-1}+S_jY_i}{F+KS_j}$$

The first mode admits solvent loading $0\le Y_i\le KX_0$. Net transfer in g is $S_j(Y_j-Y_i)$. At zero solvent on the probe, $KX_0$ is a limiting loading and no extract exists. The second mode uses fresh solvent in each of $N=2,\ldots,5$ contacts. Front loading $b$ ranges from −90 to +90 percent of the mean. With total $S$,

$$S_j=\frac{S}{N}\left[1+\frac{b}{100}\left(1-\frac{2(j-1)}{N-1}\right)\right],\qquad \frac{X_N}{X_0}=\prod_{j=1}^{N}(1+KS_j/F)^{-1}$$

The portions remain positive and sum to $S$. No singularity appears at extraction factor one. Recovery is $100(1-X_N/X_0)$ and utilization is $F(X_0-X_N)/S$ in g/kg. Compare equal portions and one full contact at the same total $S$. Pooled extract loading differs from the local extract at the final contact. Equal portions maximize the product of denominators at fixed sum. Reversing portion order preserves final recovery.

**Single-stage check.** At 100 kg of each carrier, $X_0=10$, $Y_i=0$ and $K=2$, the 1,000 g solute divides 1 to 2 between raffinate and extract. The outlet loadings are 3.333 and 6.667 g/kg. With $Y_i=8$, the total is 1,800 g and net transfer is only 400 g.

**Crosscurrent check.** Two fresh 50 kg portions give a factor of one per contact. Each halves the remaining solute. The successive raffinates hold 500 and 250 g, giving 75% recovery compared with 66.667% in a single contact. The tests independently multiply the stage factors, verify every local balance and compare opposite allocations.

The conceptual [ternary diagram](https://learncheme.com/quiz-yourself/interactive-self-study-modules/ternary-phase-diagrams/ternary-phase-diagrams-summary/) locates the first mixing point by total component mass. It shows no invented binodal or tie lines. Phase order on the apparatus is illustrative. Countercurrent operation, nonlinear equilibrium, mutual solubility, density order and separation kinetics require additional data or models.

## Verification and reproduction

The full test suite passed **285 tests**, including 51 additions. Run the [checkout checks](README.md#verify-a-checkout) for tests, TypeScript, ESLint and the Next.js production build. TypeScript and ESLint were run separately because the build skips them. The optimized home route reported 312 kB first-load JavaScript.

Use the [standalone setup](LAB_EXPANSION.md#verification-and-reproduction) with a fresh build and the same port in both terminals. With Playwright and matching Chromium available, run `node output/playwright/thermal/verify.mjs`. The script accepts `PW_MODULE` for a local Playwright or playwright-core installation. It writes the [browser record](output/playwright/thermal/verification.json) and 64 images for the [gallery](output/playwright/thermal/index.html). Open the HTML locally. The earlier expansion gallery records its original checkpoint.

Chromium 156.0.8078.4 exercised all **14 laboratories, 23 experiment modes and 109 presets**. The sweep checked directory filtering, launchers, the laboratory menu and keyboard switcher. For each new mode it checked reset, invalid save blocking, changing the probe, zoom, saving and reloading comparisons, inspecting graphs by keyboard and pointer, trial revert and application, theory pages, worked-example equality and a corresponding drawing value. The 24 downloads were checked for CSV comparison and balance sections, parseable SVG without unresolved CSS variables, and PNG signatures. The run recorded no console or page errors.

Screenshots cover 1440 × 1000 desktop, 390 × 844 mobile, 360 × 800 analysis and 430 px wide worked solutions in light and dark layouts. Additional checks at widths 320, 768 and 1024 px cover toolbar collisions and viewport overflow. Small equipment markings can require zoom. This was Chromium emulation. Physical devices, other browser engines, assistive technology, classroom comprehension, hosted operation and experimental measurements were not verified. No deployment is part of this expansion.
