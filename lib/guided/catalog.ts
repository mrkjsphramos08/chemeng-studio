import type { PlatformView } from '../navigation';

type Lab = Exclude<PlatformView, 'landing' | 'directory'>;
export type Conditions = Record<string, string | number | boolean>;
export interface Activity {
  id: string;
  lab: Lab;
  mode: string;
  title: string;
  level: 'Introductory' | 'Intermediate' | 'Advanced';
  minutes: number;
  objective: string;
  prior: string;
  apparatus: string;
  principle: string;
  predict: string;
  trials: Conditions[];
  inspect: string;
  calculate: string;
  analyze: string;
  discuss: string;
}

// Trial changes are relative to the same baseline, never cumulative.
export const activities: Activity[] = [
  {
    id: 'heat',
    lab: 'heat-exchanger',
    mode: 'Countercurrent exchanger',
    title: 'Which stream limits heat recovery?',
    level: 'Intermediate',
    minutes: 30,
    objective:
      'Determine how cold-side capacity rate limits duty and compare two flow arrangements at equal UA.',
    prior: 'Sensible heat, steady energy balances and terminal temperature differences.',
    apparatus:
      'Read both inlet and outlet thermometers on the counterflow exchanger. The parallel curve is a theoretical reference only.',
    principle: 'C = ṁcₚ, Q = Cₕ(Tₕ,in − Tₕ,out) = C𝒸(T𝒸,out − T𝒸,in), ε = Q/[Cmin(Tₕ,in − T𝒸,in)].',
    predict:
      'As cold flow changes from 0.5 to 2 kg/s, will peak duty and peak effectiveness occur together?',
    trials: [{ mc: 0.5 }, { mc: 1 }, { mc: 2 }],
    inspect:
      'Trace both temperature profiles. Note which end has the smaller gap, or whether they tie.',
    calculate:
      'Find both stream duties in kW, their difference and ε. Use the outlet readings below.',
    analyze:
      'Compare your residuals with the model checks. At equal rates use NTU = UA/Cmin and the parallel-flow reference in Equations to compare ε with counterflow. Keep units consistent.',
    discuss:
      'Which stream caps recovery at each flow? How would a small terminal driving force affect an area increase?',
  },
  {
    id: 'pipe',
    lab: 'fluid-mechanics',
    mode: 'Pipe flow',
    title: 'Where does pump head go?',
    level: 'Intermediate',
    minutes: 30,
    objective:
      'Separate friction and elevation head and select a friction law for each flow regime.',
    prior: 'Continuity, viscosity and mechanical energy per unit weight.',
    apparatus: 'Read the pipe pressure taps and pump head. The elevation is fixed across the line.',
    principle: 'v = 4Q/(πD²), Re = ρvD/μ, h = (fᴅL/D + ΣK)v²/(2g) + Δz.',
    predict:
      'Which loss terms would double if the flow doubled? Would your answer depend on regime?',
    trials: [{ flowRate_L_s: 0.5 }, { flowRate_L_s: 1 }, { flowRate_L_s: 4 }],
    inspect:
      'Identify the regime and compare pipe and fitting head losses. Check the correlation in Analyze.',
    calculate:
      'Convert L/s to m³/s, compute Re and reconstruct pump head in m with g = 9.80665 m/s².',
    analyze:
      'Compare the recorded Darcy factor with 64/Re only for laminar runs. Use the reported turbulent correlation for the last point. Compare changes in shaft power and frictional ΔP.',
    discuss:
      'Why would a laminar extrapolation mislead pump selection at the highest flow? Which loss would remain at zero flow?',
  },
  {
    id: 'reactor',
    lab: 'reaction-engineering',
    mode: 'Batch, CSTR & PFR',
    title: 'Does equal contact time give equal conversion?',
    level: 'Intermediate',
    minutes: 35,
    objective:
      'Compare first-order conversion and local consumption rates on a common time basis, then isolate a change in kinetics.',
    prior: 'First-order decay, stirred balances and space time.',
    apparatus:
      'Follow the batch concentration in time, then inspect the stirred outlet and the plug-flow profile at the tube exit.',
    principle:
      'τ = V/q, Da = kτ, −rₐ = kCₐ. Substitute batch hold time for τ in the closed vessel.',
    predict: 'Rank the three conversions at 50 s. How might faster kinetics change the ranking?',
    trials: [
      { reactorType: 'batch' },
      { reactorType: 'cstr' },
      { reactorType: 'pfr' },
      { reactorType: 'pfr', rateConstant_per_s: 0.04 },
    ],
    inspect:
      'Record endpoint conversion and rate. Match the first three runs at 50 s and k = 0.02 s⁻¹. Compare kinetics only within the PFR pair.',
    calculate: 'Compute Da and X = 1 − Cₐ/Cₐ₀. Use hold time for batch and V/q for flow.',
    analyze:
      'Check the tank against X = Da/(1 + Da) and the other endpoints against X = 1 − exp(−Da). Quantify the PFR gain when k changes.',
    discuss:
      'How does backmixing set the tank rate? Why can equal batch and flow conversions still imply different daily production?',
  },
  {
    id: 'column',
    lab: 'distillation',
    mode: 'Binary distillation',
    title: 'Reflux margin and ideal stages',
    level: 'Advanced',
    minutes: 30,
    objective:
      'Evaluate the ideal stage requirement against internal reflux at fixed feed and product specifications.',
    prior: 'Binary VLE, light-component balances and molar flow.',
    apparatus:
      'Inspect the x–y diagram, rectifying and stripping lines, feed intersection and staircase. Include the reboiler according to the model convention.',
    principle: 'y* = αx/[1 + (α − 1)x], rectifying slope = R/(R + 1), L = RD.',
    predict: 'Where will stage stepping be most sensitive to an increase in reflux?',
    trials: [{ refluxRatio_R: 1 }, { refluxRatio_R: 2 }, { refluxRatio_R: 4 }],
    inspect:
      'Locate the closest approach of the operating lines to equilibrium. Note feasibility and the stage count.',
    calculate: 'Find R/Rmin, rectifying slope and reflux flow in kmol/h.',
    analyze:
      'Compare ideal stages saved per added kmol/h reflux over both intervals. Explain the unchanged product balance. Use the feasibility diagnostic before counting stages.',
    discuss:
      'How would a pinch affect confidence in a low-reflux design? Why is internal traffic insufficient to price utility duty?',
  },
  {
    id: 'gas',
    lab: 'thermodynamics',
    mode: 'Real-gas PVT',
    title: 'A compression reference for carbon dioxide',
    level: 'Advanced',
    minutes: 25,
    objective:
      'Quantify Peng–Robinson volume departures along an isotherm and calculate reversible ideal-gas compression work as a reference.',
    prior: 'Absolute pressure, molar gas law and boundary work.',
    apparatus:
      'Read pressure, volume and Z in the PVT cell. Inspect the selected cubic root and reconstruction check.',
    principle: 'PV = ZnRT. For a reversible isothermal ideal gas only, work input = nRT ln(P₂/P₁).',
    predict:
      'Will ideal volume be a useful estimate at all three pressures? How does ideal work vary with pressure ratio?',
    trials: [{ pressure_Pa: 1e6 }, { pressure_Pa: 2e6 }, { pressure_Pa: 4e6 }],
    inspect: 'Compare real and ideal volumes at 10, 20 and 40 bar. Note any root advisories.',
    calculate:
      'Check Z = VPR/Videal and calculate ideal work input from 10 bar in J using R = 8.314 J/(mol K). Include the reference state.',
    analyze:
      'Compare the two successive work increments. Use the volume departure plot to identify the least ideal state.',
    discuss:
      'Why do endpoint volumes alone fail to determine real compressor shaft work? What additional path and energy information would you need?',
  },
  {
    id: 'flash',
    lab: 'thermodynamics',
    mode: 'Binary VLE',
    title: 'Find the flash operating window',
    level: 'Intermediate',
    minutes: 25,
    objective: 'Classify phase feasibility and verify the molar vapor fraction of a binary feed.',
    prior: 'Mole fractions, saturation pressures and Raoult’s law.',
    apparatus:
      'Use the equilibrium cell and pressure–composition plot. Treat the composition control as overall zₐ for the flash.',
    principle: 'Pᵦ = ΣzᵢPᵢˢᵃᵗ, 1/Pdew = Σzᵢ/Pᵢˢᵃᵗ, zₐ = (1 − β)xₐ + βyₐ.',
    predict: 'At which pressures could both outlet phases exist at the specified composition?',
    trials: [{ systemPressure_kPa: 100 }, { systemPressure_kPa: 80 }, { systemPressure_kPa: 60 }],
    inspect: 'Identify the phase region. Record a tie line only where both phases coexist.',
    calculate: 'Find bubble and dew pressures in kPa and assign β by region or the lever rule.',
    analyze:
      'Check zₐ from the two-phase endpoints. Contrast the equilibrium vapor composition with the fraction vaporized.',
    discuss:
      'Why does an absent phase have no measured composition? What could shift the window for a nonideal feed?',
  },
  {
    id: 'control',
    lab: 'process-control',
    mode: 'Dynamic feedback',
    title: 'Tune a delayed loop under load',
    level: 'Advanced',
    minutes: 35,
    objective:
      'Compare PI tracking and disturbance rejection at matched process dynamics, forcing and actuator limits.',
    prior: 'Feedback error, first-order response, dead time and integral action.',
    apparatus:
      'Trace setpoint, process variable (PV) and manipulated variable (MV) over the entire simulation. Inspect MV against its limits.',
    principle: 'e = SP − PV, Δu = Kc(e + ∫e dt/Ti) before limits and anti-windup.',
    predict:
      'How will changing proportional gain affect rise time and recovery after a negative load?',
    trials: [
      { controllerGain_Kc: 0.4, disturbanceMagnitude_d: -8 },
      { controllerGain_Kc: 0.8, disturbanceMagnitude_d: -8 },
      { controllerGain_Kc: 1.6, disturbanceMagnitude_d: -8 },
    ],
    inspect:
      'Separate the target step from the later load on the time trace. Note clipping and any unresolved response times.',
    calculate: 'Subtract final PV from target in percentage points. Estimate loop gain KpKc.',
    analyze:
      'Compare rise, overshoot, settling, final error and time at actuator limits. Treat an unsettled endpoint as finite-window error, not proof of steady offset.',
    discuss:
      'Which gain would you choose for a valve with limited travel? How does delay constrain the benefit of a faster response?',
  },
  {
    lab: 'mass-transfer',
    id: 'diffusion',
    mode: 'Molecular diffusion',
    title: 'Reverse a concentration gradient',
    level: 'Introductory',
    minutes: 20,
    trials: [{ right: 10 }, { right: 60 }, { right: 110 }],
    objective: 'Determine the direction and magnitude of steady solute flux across a liquid film.',
    prior: 'Concentration, slopes and SI prefixes.',
    apparatus: 'Probe the film from the left boundary to the right. Positive flux points right.',
    principle: 'J = −D(Cright − Cleft)/δ.',
    predict:
      'What happens to the sign and midpoint concentration as the right face crosses 60 mol/m³?',
    inspect: 'Compare the concentration profile and flux direction at the three boundaries.',
    calculate: 'Convert mm to m and calculate signed flux in µmol/(m² s).',
    analyze:
      'Compare the two nonzero slopes and explain the midpoint in each profile. Check why a nonzero concentration can coexist with zero net flux.',
    discuss:
      'How would bulk flow change the interpretation of the calculated flux in a membrane unit?',
  },
  {
    lab: 'mass-transfer',
    id: 'absorption',
    mode: 'Packed absorption',
    title: 'Budget the wash liquid',
    level: 'Intermediate',
    minutes: 30,
    trials: [{ L: 4 }, { L: 6 }, { L: 12 }],
    objective: 'Evaluate solute removal per unit of wash at constant gas load and packing height.',
    prior: 'Mole fractions, linear equilibrium and countercurrent balances.',
    apparatus:
      'Follow the upward gas and downward solvent through the packing. Read both outlet compositions.',
    principle: 'G(yᵢ − yₒ) = L(xₒ − xᵢ), HTU = G/(Kᵧa), NTU = H/HTU.',
    predict: 'Can wash rate affect removal without changing the number of transfer units?',
    inspect: 'Compare y − mx at both ends and note any close approach to equilibrium.',
    calculate: 'Check the two solute fluxes in mol/(m² s) and calculate NTU.',
    analyze:
      'Compare gas removal per unit L and relate the change to the operating slope L/G and the end driving forces.',
    discuss:
      'What additional hydraulic information would you need before increasing wash flow in a real tower?',
  },
  {
    lab: 'fluid-solid',
    id: 'packed',
    mode: 'Packed bed',
    title: 'Separate the two Ergun terms',
    level: 'Intermediate',
    minutes: 20,
    trials: [{ U: 2 }, { U: 4 }, { U: 8 }],
    objective:
      'Quantify the relative contributions of viscous and inertial drag in a retained bed.',
    prior: 'Superficial velocity and pressure gradients.',
    apparatus:
      'Inspect the taps across the screened bead column. The reading excludes static liquid head.',
    principle: 'ΔP/H = aU + bU² at fixed particle size and void fraction.',
    predict: 'Which fraction of the bed pressure drop is most sensitive to doubling U?',
    inspect: 'Compare the two pressure contributions at the end of each ramp.',
    calculate: 'Sum both terms and find inertial loss as a percentage of bed drop.',
    analyze: 'Compare ΔP/U with U and test the doubling ratios for each term separately.',
    discuss:
      'How could bead size alter the pumping penalty? Why does the screen matter near incipient lift?',
  },
  {
    lab: 'fluid-solid',
    id: 'onset',
    mode: 'Minimum fluidization',
    title: 'Identify particle support',
    level: 'Intermediate',
    minutes: 25,
    trials: [{ ratio: 0.5 }, { ratio: 1 }, { ratio: 1.2 }, { ratio: 1, d: 1.5 }],
    objective:
      'Locate incipient support and distinguish the effect of particle diameter on threshold speed and supported weight.',
    prior: 'Buoyancy, void fraction and force per area.',
    apparatus:
      'Follow the unrestrained inventory in the upflow column using the pressure taps and speed indicator.',
    principle: 'At onset ΔP = (ρₛ − ρ)g(1 − ε)H.',
    predict: 'How will a larger diameter affect the speed and pressure at onset?',
    inspect: 'Compare the first three ratios at 1 mm. Compare diameters only at ratio 1.',
    calculate:
      'Recover U from U/Uₘ𝒻 and compute the immersed weight per area in Pa with g = 9.80665 m/s².',
    analyze:
      'Compare bed drop to weight below, at and above onset. Isolate the change in Uₘ𝒻 at fixed voidage.',
    discuss:
      'Why can a force balance alone establish neither bed expansion nor bubbling intensity?',
  },
  {
    lab: 'filtration',
    id: 'constant-pressure',
    mode: 'Constant pressure',
    title: 'Diagnose cake buildup',
    level: 'Introductory',
    minutes: 20,
    trials: [{ V: 0.5 }, { V: 1 }, { V: 2 }],
    objective: 'Separate cloth and cake contributions to cycle time at fixed driving pressure.',
    prior: 'Darcy resistance and volume conversions.',
    apparatus: 'Inspect the receiver, cloth and growing cake at each prescribed filtrate volume.',
    principle: 'Rcake = αCV/A, t/V = μRm/(AΔP) + μαCV/(2A²ΔP).',
    predict: 'Will collecting twice the volume take twice as long?',
    inspect: 'Compare the final rate with the average collection rate at each endpoint.',
    calculate: 'Compute t/V in s/L and infer cloth resistance from total minus cake resistance.',
    analyze:
      'Compare successive slopes of t/V against V. Interpret the intercept in terms of the clean medium.',
    discuss: 'How could a compressible deposit compromise a pressure scale-up based on these runs?',
  },
  {
    lab: 'filtration',
    id: 'constant-rate',
    mode: 'Constant rate',
    title: 'Can the pump finish the batch?',
    level: 'Intermediate',
    minutes: 20,
    trials: [{ limit: 40 }, { limit: 60 }, { limit: 100 }],
    objective: 'Determine which pressure ceilings permit the requested volume at a fixed rate.',
    prior: 'Flow, series resistance and differential pressure.',
    apparatus:
      'Read the pump differential and the collected volume at the actual stop. The ceiling is a model input.',
    principle: 'ΔP = μQ(Rm + Rcake)/A, V = Qt.',
    predict:
      'Which ceilings allow one litre? What happens if the limit is just reached at the target?',
    inspect: 'Distinguish the requested volume from the receiver volume at cutoff.',
    calculate: 'Check volume from rate and elapsed time. Compute the fraction of target collected.',
    analyze:
      'Compare final pressure with each ceiling and infer the initial cloth demand from the pressure trace.',
    discuss:
      'Why could a larger ceiling provide no time saving under rate control? Which assumption governs the linear pressure ramp?',
  },
  {
    lab: 'drying',
    id: 'drying-rate',
    mode: 'Drying-rate curve',
    title: 'Budget the falling-rate period',
    level: 'Introductory',
    minutes: 25,
    trials: [{ Xt: 0.5 }, { Xt: 0.4 }, { Xt: 0.2 }],
    objective:
      'Identify applicable drying periods and convert product moisture between wet and dry bases.',
    prior: 'Dry-solids inventories and mass fractions.',
    apparatus: 'Inspect the tray moisture history and the rate curve at each target.',
    principle: 'Wet fraction = X/(1 + X), water removed = Mdry(X₀ − Xₜ).',
    predict: 'How much of the drying cycle will be spent below the critical moisture?',
    inspect:
      'Locate each endpoint relative to critical and equilibrium moisture. Note the active periods.',
    calculate: 'Calculate final wet-basis percentage and water removed in kg.',
    analyze:
      'Verify that the period times sum to target time. Compare water removed per hour before and after critical moisture.',
    discuss:
      'What error would arise from specifying wet-basis moisture as X? Why is equilibrium a problematic target?',
  },
  {
    lab: 'drying',
    id: 'kinetics',
    mode: 'Drying kinetics',
    title: 'Test a common drying time scale',
    level: 'Intermediate',
    minutes: 25,
    trials: [{ n: 1 }, { n: 1.4 }, { n: 2 }],
    objective: 'Quantify sensitivity of the target time to the Page exponent at fixed e-fold time.',
    prior: 'Exponentials, logarithms and dry-basis moisture.',
    apparatus:
      'Read both fitted-form moisture histories on the same tray time axis. These are prescribed curves.',
    principle: 'MR = (X − Xₑ)/(X₀ − Xₑ) = exp[−(t/τ)ⁿ]. Newton uses n = 1.',
    predict: 'Where should the curves meet and which model reaches the target first?',
    inspect: 'Inspect the curves on both sides of τ and record the signed time difference.',
    calculate: 'Calculate target MR and recover Page time as τ(−ln MR)^(1/n) in hours.',
    analyze:
      'Verify the Newton limit and compare deviations at the common target. Explain the crossing at τ.',
    discuss:
      'Why might a different moisture target reverse a model ranking? What data would justify fitting n?',
  },
  {
    lab: 'evaporation',
    id: 'single-effect',
    mode: 'Single effect',
    title: 'Check concentration against available area',
    level: 'Intermediate',
    minutes: 30,
    trials: [{ z: 15 }, { z: 20 }, { z: 25 }],
    objective: 'Decide which product concentrations fit the installed heating area at design feed.',
    prior: 'Solute conservation, latent heat and UA.',
    apparatus: 'Trace feed, vapor, concentrate and heating steam through the single body.',
    principle: 'Fx = Pz, V = F − P, Q = UAΔT, economy = V/steam.',
    predict: 'At what concentration might the installed heating area become limiting?',
    inspect:
      'Compare the required area with installed area. Treat results as design requirements when capacity is exceeded.',
    calculate:
      'Compute product and evaporation in kg/h. Convert duty to kW and check area using steam minus boiling temperature.',
    analyze:
      'Check reported mass and energy residuals and compare steam economy across targets. Separate feed heating from vaporization.',
    discuss:
      'Why might a higher economy coexist with a throughput shortfall? Consider boiling-point elevation.',
  },
  {
    lab: 'evaporation',
    id: 'forward-feed',
    mode: 'Two effects',
    title: 'Allocate the temperature span',
    level: 'Advanced',
    minutes: 30,
    trials: [{ T: 90 }, { T: 100 }, { T: 110 }],
    objective:
      'Compare steam economy and total surface as the intermediate boiling temperature changes.',
    prior: 'Latent heat, flashing and nonvolatile balances.',
    apparatus: 'Follow first vapor to the second heater and inspect the two concentrate outlets.',
    principle: 'V₁ + V₂ = F(1 − x/z), Aᵢ = Qᵢ/(UΔTᵢ).',
    predict: 'Will equal temperature spans necessarily minimize combined area?',
    inspect:
      'Compare first and second duties and vapor production. Check the intereffect energy balance.',
    calculate: 'Compute both ΔT values and individual areas using duties divided by 3600 for kW.',
    analyze:
      'Check total vapor and steam economy. Identify the smallest sampled area and account for sensible heating and flashing.',
    discuss:
      'Why can two effects with identical U still need different surfaces? What does full vapor reuse assume?',
  },
  {
    lab: 'humidification',
    id: 'psychrometry',
    mode: 'Psychrometric processes',
    title: 'Choose a path for moist air',
    level: 'Intermediate',
    minutes: 30,
    trials: [{ out: 12 }, { out: 26 }, { out: 26, spray: 1 }],
    objective:
      'Distinguish sensible cooling, condensation and evaporative conditioning on a dry-air basis.',
    prior: 'Partial pressures and specific enthalpy.',
    apparatus:
      'Inspect inlet and outlet air states and the liquid drain or makeup stream. Compare coil and spray at the same 26 °C outlet.',
    principle: 'W = 0.621945 pᵥ/(p − pᵥ), h ≈ 1.006T + W(2501 + 1.86T) in kJ/kg dry air.',
    predict: 'Can two paths reach the same dry bulb but different humidity ratios?',
    inspect:
      'Compare outlet temperature to inlet dew and wet bulb. Locate liquid addition or removal.',
    calculate:
      'Use the inlet vapor pressure in Analyze to calculate inlet W. Convert outlet g/kg to kg/kg and check outlet h.',
    analyze:
      'Compare the two coil duties and the matched-temperature outlet states. Include liquid enthalpy when checking closure.',
    discuss:
      'Why is adiabatic spray cooling constrained by wet bulb? How would coil bypass affect a humidity specification?',
  },
  {
    lab: 'humidification',
    id: 'cooling-tower',
    mode: 'Cooling tower',
    title: 'Rate a water circuit in humid weather',
    level: 'Intermediate',
    minutes: 25,
    trials: [{ RH: 30 }, { RH: 50 }, { RH: 70 }],
    objective: 'Evaluate the effect of inlet humidity on approach at specified water endpoints.',
    prior: 'Wet bulb, humidity ratio and heat balances.',
    apparatus:
      'Read the air inlet and both water thermometers. Treat the saturated air outlet as an assumption.',
    principle:
      'Range = Thot − Tcold, approach = Tcold − Twet, effectiveness = range/(range + approach).',
    predict: 'Which indicator responds to humidity if water temperatures stay fixed?',
    inspect:
      'Read wet bulb, evaporation and heat transfer. Inspect the endpoint feasibility checks.',
    calculate: 'Compute range and approach in K and effectiveness as a percentage.',
    analyze:
      'Compare makeup implied by evaporation alone and check the air and water balance residuals.',
    discuss:
      'Why does a positive approach fail to establish that a particular packing height can deliver the duty?',
  },
  {
    lab: 'crystallization',
    id: 'cooling-crystals',
    mode: 'Cooling crystallization',
    title: 'Locate the first crystals',
    level: 'Introductory',
    minutes: 20,
    trials: [{ end: 50 }, { end: 30 }, { end: 10 }],
    objective: 'Use a KCl solubility curve to decide when a cooled solution yields solid.',
    prior: 'Solubility per mass of solvent and mass fractions.',
    apparatus:
      'Follow the cooling path on the equilibrium curve and inspect the final liquor and crystal inventories.',
    principle: 'Crystal mass = max(0, initial KCl − water × solubility/100) for g per 100 g water.',
    predict: 'Which endpoint first crosses saturation during cooling?',
    inspect: 'Compare feed loading and endpoint solubility. Identify any unsaturated liquor.',
    calculate:
      'Recover water and KCl masses from feed ratio and total mass, then calculate equilibrium crystal mass in g.',
    analyze:
      'Close the total and KCl balances using mother liquor mass and wt %. Compare recovery per degree over both intervals.',
    discuss:
      'Why would an equilibrium yield alone be insufficient to choose residence time or crystal size?',
  },
  {
    lab: 'crystallization',
    id: 'solvent-removal',
    mode: 'Evaporative crystallization',
    title: 'Spend water to recover salt',
    level: 'Intermediate',
    minutes: 25,
    trials: [{ E: 10 }, { E: 25 }, { E: 50 }],
    objective: 'Determine the evaporation threshold for KCl recovery at fixed temperature.',
    prior: 'Saturation and solid–liquid material balances.',
    apparatus:
      'Read removed solvent, crystalline KCl and remaining liquor in the isothermal vessel.',
    principle:
      'Water remaining = W₀(1 − E/100). Dissolved capacity = water remaining × solubility/100.',
    predict: 'How much water must leave before a separate solid phase can persist?',
    inspect: 'Compare the loading path with saturation and note the solid inventory.',
    calculate:
      'Calculate residual water in g, then check the total balance including removed water.',
    analyze:
      'Use the 40 °C solubility from the curve to infer threshold removal. Reconstruct dissolved KCl from liquor composition.',
    discuss:
      'Why can initial solvent removal yield no crystals? What energy information is missing from this comparison?',
  },
  {
    lab: 'extraction',
    id: 'mixer-settler',
    mode: 'Single stage',
    title: 'Trade solvent for recovery',
    level: 'Introductory',
    minutes: 20,
    trials: [{ S: 50 }, { S: 100 }, { S: 200 }],
    objective: 'Quantify recovery and marginal solute transfer as fresh solvent charge increases.',
    prior: 'Solute-free mass ratios and linear partition equilibrium.',
    apparatus: 'Sample the settled raffinate and extract after one ideal contact.',
    principle: 'Y = KX, FXin + SYin = FXout + SYout, with ratios in g/kg carrier.',
    predict: 'Will equal increases in solvent give equal gains in recovered solute?',
    inspect: 'Track both outlet ratios and transfer in grams. Use the carrier masses throughout.',
    calculate: 'Find S/F and check Yout/Xout against K. Reconstruct solute in each phase.',
    analyze:
      'Compare extra grams transferred per added kg solvent over both intervals. Verify solute closure.',
    discuss:
      'How could downstream solvent recovery costs change your choice of charge? What does immiscibility simplify?',
  },
  {
    lab: 'extraction',
    id: 'crosscurrent',
    mode: 'Crosscurrent stages',
    title: 'Split a fixed solvent budget',
    level: 'Intermediate',
    minutes: 30,
    trials: [{ bias: -50 }, { bias: 0 }, { bias: 50 }, { bias: 0, N: 3 }],
    objective:
      'Evaluate allocation and contact count against one fresh contact with the same total solvent.',
    prior: 'Successive dilution and carrier-based partition coefficients.',
    apparatus:
      'Inspect the contact train stage by stage and the pooled extract. Each stage receives fresh solvent.',
    principle: 'Xout/Xin = 1/(1 + KSᵢ/F) per ideal stage.',
    predict:
      'Will reversing the solvent portions change final recovery or intermediate raffinate composition?',
    inspect:
      'Compare the first three two-stage splits. Use equal allocation for the stage-count comparison.',
    calculate: 'List the portions in kg and multiply the stage factors to obtain final X in g/kg.',
    analyze:
      'Check against the one-contact recovery at the same K and S/F. Compare equal two- and three-contact gains in percentage points.',
    discuss:
      'Why might contact order matter to interstage operation even if final recovery agrees? How could poor phase separation change the result?',
  },
  {
    lab: 'electrochemistry',
    id: 'electrolysis',
    mode: 'Water electrolysis',
    title: 'Audit charge across a stack',
    level: 'Intermediate',
    minutes: 25,
    trials: [{ j: 0.5 }, { j: 1 }, { j: 1.5 }],
    objective:
      'Verify hydrogen production from series current and distinguish Faradaic yield from HHV efficiency.',
    prior: 'Electron stoichiometry, charge and DC power.',
    apparatus:
      'Read current density, active area and single-cell voltage. Inspect the series stack gas total over the specified operating time.',
    principle: 'I = jA, stack H₂ (mol/h) = 3600NηF I/(2F), F ≈ 96485 C/mol.',
    predict:
      'Will doubling current double both hydrogen rate and electricity per kilogram at fixed cell voltage?',
    inspect: 'Compare single-cell and stack rates, energy consumption and HHV efficiency.',
    calculate:
      'Calculate I, stack mol/h with ηF as a fraction, and DC energy = NIVt/1000 in kWh for t in hours.',
    analyze:
      'Compare H₂ per kWh and the HHV percentage with the specified Faradaic percentage. Check the stack multiplier.',
    discuss:
      'Why does a fixed voltage limit what you can infer about high-current efficiency? Which auxiliary loads are outside this balance?',
  },
  {
    lab: 'electrochemistry',
    id: 'polarization',
    mode: 'Polarization',
    title: 'Separate cell voltage losses',
    level: 'Advanced',
    minutes: 30,
    trials: [{ j: 0.1 }, { j: 0.5 }, { j: 1.5 }],
    objective:
      'Compare activation and resistive losses per cell with stack energy per kilogram of hydrogen.',
    prior: 'Overpotential, resistance and series circuits.',
    apparatus:
      'Read the polarization curve and both electrode losses. The parameters illustrate a teaching cell without commercial calibration.',
    principle: 'Vcell = Erev + ηan + |ηcat| + jR, Pstack = NIVcell.',
    predict: 'Which loss term will grow most rapidly across the chosen current densities?',
    inspect: 'Compare activation loss at each electrode with the ohmic drop and the cell voltage.',
    calculate:
      'Check jR in V and subtract all losses from cell voltage to estimate Erev. Calculate stack power in kW.',
    analyze:
      'Compare changes in kWh/kg against stack mol/h. Identify the largest contribution to the voltage change over each interval.',
    discuss:
      'Why can a high output point be an expensive choice? How could omitted concentration losses affect extrapolation?',
  },
  {
    lab: 'catalysis',
    id: 'surface',
    mode: 'Surface kinetics',
    title: 'Distinguish coverage from intrinsic activity',
    level: 'Advanced',
    minutes: 30,
    trials: [
      { p: 0.5, T: 500 },
      { p: 2, T: 500 },
      { p: 8, T: 500 },
      { p: 2, T: 550 },
    ],
    objective:
      'Determine how site occupancy mediates the pressure and temperature response of an intrinsic surface rate.',
    prior: 'Langmuir adsorption and Arrhenius kinetics.',
    apparatus: 'Inspect the differential catalyst bed and read occupied and free site fractions.',
    principle: 'θ = Kp/(1 + Kp), r = kθ. Both k and K depend on temperature.',
    predict: 'Will heating at 2 bar affect coverage and intrinsic rate in the same direction?',
    inspect: 'Use the first three trials for pressure. Compare trials 2 and 4 for temperature.',
    calculate:
      'Recover K = θ/[p(1 − θ)] in bar⁻¹ and k = r/θ in mol/(kg s) using fractional coverage.',
    analyze:
      'Compare inferred constants at fixed T and after heating. Relate saturation to the incremental rate per bar.',
    discuss:
      'How could adsorption enthalpy obscure the activation energy inferred from rate alone? What excludes pore resistance here?',
  },
  {
    lab: 'catalysis',
    id: 'pellet',
    mode: 'Internal diffusion',
    title: 'Size a porous catalyst sphere',
    level: 'Intermediate',
    minutes: 25,
    trials: [{ radius: 0.25 }, { radius: 1 }, { radius: 2 }],
    objective:
      'Separate intrinsic volumetric kinetics from effective reaction rate as diffusion length changes.',
    prior: 'First-order kinetics and diffusion time scales.',
    apparatus:
      'Probe the sphere from centre to surface at fixed surface concentration. Use the independent volumetric law for this mode.',
    principle: 'φ = R√(k/Dₑ), η = effective rate/(kCₛ).',
    predict: 'Which radius will have the smallest centre concentration relative to the surface?',
    inspect:
      'Compare the radial profile and the effective and intrinsic rates on the same volume basis.',
    calculate: 'Compute φ using mm and mm²/s and recover η from the two rates.',
    analyze:
      'Compare effective rate lost to internal resistance as a percentage. Link it to the radial gradient and φ.',
    discuss:
      'Would making particles smaller always benefit a packed reactor? Distinguish bed pressure loss from this pellet calculation.',
  },
  {
    lab: 'adsorption',
    id: 'batch',
    mode: 'Batch equilibrium',
    title: 'Balance adsorbent dose and loading',
    level: 'Intermediate',
    minutes: 30,
    trials: [
      { m: 2, model: 0 },
      { m: 8, model: 0 },
      { m: 2, model: 1 },
      { m: 8, model: 1 },
    ],
    objective: 'Compare removal and solid utilization at matched dosages for two equilibrium laws.',
    prior: 'Liquid concentration, mass balances and isotherms.',
    apparatus:
      'Inspect the stirred vessel and isotherm intersection. Use independent teaching constants for each law.',
    principle: 'V(C₀ − Cₑ) = mqₑ, Langmuir qₑ = qₘbCₑ/(1+bCₑ), Freundlich qₑ = KCₑᵃ.',
    predict: 'Will the dose giving the greatest removal also give the greatest loading per gram?',
    inspect:
      'Pair equal masses across isotherms and compare doses within each law. Site use applies only to Langmuir.',
    calculate: 'Calculate m/V in g/L, qₑ in mg/g by balance and percentage removal.',
    analyze:
      'Check loading against the selected isotherm. Compare dose sensitivity and account for the different high-concentration limits.',
    discuss:
      'Why can these independent parameter sets neither identify the better fit nor establish real treatment capacity?',
  },
  {
    lab: 'adsorption',
    id: 'front',
    mode: 'Fixed bed',
    title: 'Schedule a sharp-front bed change',
    level: 'Intermediate',
    minutes: 20,
    trials: [{ m: 100 }, { m: 200 }, { m: 300 }],
    objective:
      'Determine breakthrough time from working inventory and assess outlet status after one hour.',
    prior: 'Mass flow, capacity and elapsed time.',
    apparatus:
      'Locate the ideal front in the downflow column at the specified operating time. Read the outlet step.',
    principle: 'tᵦ = mq*/(QC₀) for a sharp front with negligible fluid inventory.',
    predict: 'Which beds will still have unused capacity at 60 min?',
    inspect:
      'Compare front location, captured mass and outlet concentration at the same elapsed time.',
    calculate: 'Compute inventory in mg and divide by incoming mg/min. Compare with 60 min.',
    analyze:
      'Check captured mass against the lesser of capacity and cumulative feed. Compare breakthrough and exhaustion times.',
    discuss:
      'Why does changing the detection threshold have limited meaning for an instantaneous step? How could dispersion affect a replacement schedule?',
  },
  {
    lab: 'balances',
    id: 'recycle',
    mode: 'Material balances',
    title: 'Control inert circulation with a purge',
    level: 'Advanced',
    minutes: 30,
    trials: [{ p: 5 }, { p: 20 }, { p: 60 }],
    objective:
      'Close component balances and quantify the trade-off between A recovery and internal circulation.',
    prior: 'Mass fractions, splitters and steady control volumes.',
    apparatus:
      'Trace A and B around the predefined separator, bypass and recycle loop. Read the stream table on the plant boundary.',
    principle: 'Freshᵢ = productᵢ + purgeᵢ, recycle ratio = recycle/fresh.',
    predict: 'How will purging more reject affect the circulating B load and overall A recovery?',
    inspect:
      'Inspect mixed-feed B and product composition. Keep separator splits and bypass fixed.',
    calculate:
      'From the stream table calculate product wt % A and both component residuals in kg/h.',
    analyze:
      'Verify recycle ratio and compare recovery lost per reduction in circulation. Identify the escape routes for B.',
    discuss:
      'If B were fully rejected with no bypass, what would a closed purge mean for steady feasibility? Why does the distinction matter here?',
  },
  {
    lab: 'balances',
    id: 'energy',
    mode: 'Energy balances',
    title: 'Switch a mixer between heating and cooling',
    level: 'Introductory',
    minutes: 20,
    trials: [{ T: 20 }, { T: 32 }, { T: 60 }],
    objective:
      'Locate the zero-duty outlet and calculate the signed utility requirement on a two-feed mixer.',
    prior: 'Sensible enthalpy and steady energy balances.',
    apparatus:
      'Read both inlet streams, mixed temperature and trim exchanger on the predefined flowsheet.',
    principle: 'Gᵢ = ṁᵢcₚᵢ, Tmix = ΣGᵢTᵢ/ΣGᵢ, Q = ΣGᵢ × (Ttarget − Tmix).',
    predict: 'At what temperature should utility demand change sign?',
    inspect: 'Track the mixed and final temperatures and identify the utility direction.',
    calculate: 'Compute Tmix and signed duty in kW. Treat heat added to the stream as positive.',
    analyze:
      'Check feed enthalpy plus duty against the outlet on a common 0 °C reference. Compare duty per degree over both intervals.',
    discuss:
      'Why is a simple temperature average misleading? What phase or utility constraints could make a target impractical?',
  },
];
export const forLab = (lab: string) => activities.filter((a) => a.lab === lab);
