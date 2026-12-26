# Models and assumptions for laboratories 01–06

These technical notes were moved from the previous README. See the [analysis guide](ANALYSIS_AND_THEORY.md) for example checks and the [expansion guide](LAB_EXPANSION.md) for laboratories 07–10.

## 1. Countercurrent Heat Exchanger ($\varepsilon\text{–NTU}$)

Models an **idealized 1D pure countercurrent heat exchanger** in consistent SI units:
- Steady-state ($\partial/\partial t = 0$), single-phase fluids, constant $C_{p,h}$, $C_{p,c}$, and $U$, adiabatic outer shell ($Q_h = Q_c = Q$), negligible axial conduction, no pressure-drop model, and no phase-change (boiling/condensation) latent heat.
- **Numerical Stability**: Uses an algebraically factored `expm1` formulation as $C_r \to 1$ or $\text{NTU} \to 0$, strictly non-positive exponents in axial profiles, and displays an advisory when aqueous-range streams ($C_p \approx 4.18\ \text{kJ/(kg}\cdot\text{K)}$) exceed $100\ ^\circ\text{C}$.

## 2. Fluid Flow & Pipe Hydraulics

Models **steady, incompressible, isothermal internal flow** through a uniform circular pipe in consistent SI units:
1. Steady-state flow ($\partial/\partial t = 0$) of a single-phase, incompressible, Newtonian fluid.
2. Constant density ($\rho$) and dynamic viscosity ($\mu$) along the pipe.
3. Uniform circular pipe of internal diameter ($D$) and equivalent sand-grain roughness ($\varepsilon$).
4. Fully developed flow along straight length $L$, with entrance-region effects and fitting interactions lumped into total minor-loss coefficient $\Sigma K$.
5. Introductory pumping-head model assumes equal inlet and outlet gauge pressures ($P_1 = P_2$) and nonnegative elevation rise ($\Delta z = z_2 - z_1 \ge 0$).

## 3. Chemical Reaction Engineering (Ideal Reactors)

Models a **single irreversible first-order reaction** $A \to B$ ($-r_A = k C_A$) in consistent SI units ($\text{mol/m}^3$, $\text{s}^{-1}$, $\text{m}^3$, $\text{m}^3/\text{s}$, $\text{s}$):
1. **Isothermal, constant-density, single-phase system**: No energy balance, temperature variation, or volumetric expansion ($\varepsilon_A = 0$).
2. **Batch Reactor**: $C_A(t) = C_{A0} e^{-kt}$, $X(t) = 1 - e^{-kt}$, $t_{\text{req}} = -\ln(1 - X_{\text{target}})/k$. Reported batch time $t$ represents reaction duration only (excluding filling, emptying, cleaning, and turnaround).
3. **Ideal CSTR**: $\tau = V/q$, $C_A = C_{A0}/(1 + k\tau)$, $X = k\tau / (1 + k\tau)$, $V_{\text{req,CSTR}} = q X_{\text{target}} / [k (1 - X_{\text{target}})]$. Assumes instantaneous complete mixing.
4. **Ideal PFR**: $\tau = V/q$, $C_A(V) = C_{A0} e^{-k V / q}$, $X = 1 - e^{-k\tau}$, $V_{\text{req,PFR}} = -(q/k)\ln(1 - X_{\text{target}})$. Assumes flat radial velocity and zero axial dispersion.

## 4. Binary Fractional Distillation (McCabe–Thiele Method)

Models **steady-state continuous binary fractional distillation** of a hypothetical binary mixture (Component A more volatile than Component B):
1. **Constant Relative Volatility ($\alpha > 1$)**: $y^*(x) = \frac{\alpha x}{1 + (\alpha - 1)x}$ and inverse $x^*(y) = \frac{y}{\alpha - (\alpha - 1)y}$ (no azeotropes or strong nonidealities).
2. **Overall & Component Material Balances**: $F = D + B$ and $F z_F = D x_D + B x_B$ with normal ordering $0 < x_B < z_F < x_D < 1$.
3. **Constant Molar Overflow (CMO)**: Equal molar heats of vaporization and negligible heat losses keep $L = R D$, $V = (R+1)D$, $\bar{L} = L + qF$, and $\bar{V} = V - (1-q)F$ constant within each section.
4. **Feed Thermal Condition ($0 \le q \le 1$)**: Supports saturated liquid ($q = 1$, vertical $q$-line $x = z_F$), partially vaporized two-phase feed ($0 < q < 1$, slope $q/(q-1)$), and saturated vapor ($q = 0$, horizontal $q$-line $y = z_F$).
5. **Stage Convention & Feasibility**: Total condenser = $0$ equilibrium stages; Partial reboiler = $1$ equilibrium stage. Distinguishes feasible operation, near-minimum-reflux crowding, and pinched/infeasible specifications ($R \le R_{\min}$).

## 5. Chemical Engineering Thermodynamics (Peng–Robinson EOS & Ideal Binary VLE)

1. **Pure-Fluid PVT & Peng–Robinson EOS (Module A)**:
    - Ideal gas reference: $PV = nRT$, $Pv_{\mathrm{ideal}} = RT$, $Z = \frac{Pv}{RT}$.
    - Peng–Robinson EOS: $P = \frac{RT}{v - b} - \frac{a\alpha}{v(v + b) + b(v - b)}$ with $a = 0.45724\frac{R^2 T_c^2}{P_c}$, $b = 0.07780\frac{R T_c}{P_c}$, $\alpha = [1 + \kappa(1 - \sqrt{T_r})]^2$, and $\kappa = 0.37464 + 1.54226\omega - 0.26992\omega^2$.
    - Dimensionless cubic in $Z$: $Z^3 - (1-B)Z^2 + (A - 3B^2 - 2B)Z - (AB - B^2 - B^3) = 0$ where $A = \frac{a\alpha P}{R^2 T^2}$ and $B = \frac{bP}{RT}$. Rejects nonphysical roots $Z \le B$ ($v \le b$) and distinguishes vapor-like ($Z_{\max}$) and liquid-like ($Z_{\min}$) roots when 3 real roots occur at $T < T_c$ (equal-fugacity phase equilibrium is outside Phase 2.3 scope).
    - Reference fluids use published NIST Chemistry WebBook constants ($\mathrm{CO_2}, \mathrm{N_2}, \mathrm{CH_4}, \mathrm{C_2H_6}$).
2. **Ideal Binary Vapor–Liquid Equilibrium (Module B)**:
    - Models two hypothetical ideal volatile components $A$ and $B$ at constant temperature using Raoult's Law ($p_i = x_i P_i^{\mathrm{sat}}$) and Dalton's Law ($p_i = y_i P$).
    - Bubble-point pressure $P_{\mathrm{bubble}}(x_A) = x_A P_A^{\mathrm{sat}} + (1 - x_A)P_B^{\mathrm{sat}}$, equilibrium vapor $y_A = \frac{x_A P_A^{\mathrm{sat}}}{P_{\mathrm{bubble}}}$, and dew-point pressure $\frac{1}{P_{\mathrm{dew}}(y_A)} = \frac{y_A}{P_A^{\mathrm{sat}}} + \frac{1 - y_A}{P_B^{\mathrm{sat}}}$.

## 6. Process Dynamics & Control (SISO FOPDT & PID Feedback Control)

Models a **single-input, single-output (SISO) linear time-invariant First-Order-Plus-Dead-Time (FOPDT) process** in deviation variables around nominal operating state $(Y_0, U_0)$:
1. **Governing FOPDT Differential Equation & Transfer Function**:
   $$\tau \frac{dy(t)}{dt} + y(t) = K_p \left[u(t - \theta) + d(t)\right], \qquad G_p(s) = \frac{K_p e^{-\theta s}}{\tau s + 1}$$
   where $y(t) = Y(t) - Y_0$, $u(t) = U_{\mathrm{act}}(t) - U_0$, $\tau > 0$ is the first-order time constant, $\theta \ge 0$ is the pure transport dead time, and $d(t)$ is an input-equivalent load disturbance.
2. **Controller Modes (`open-loop`, `P`, `PI`, `PID`)**:
   - Feedback error $e(t) = r(t) - Y(t)$.
   - ISA parallel PID law with proportional and integral action on $e(t)$ and first-order filtered derivative action on measured process variable $-dY_f/dt$ ($\tau_f = \max(\Delta t, 0.1\tau_D)$) to avoid derivative kick on instantaneous setpoint steps.
3. **Actuator Saturation & Conditional Anti-Windup**:
   - Distinguishes unconstrained controller output $u_{\mathrm{cmd}}(t)$ from saturated actuator output $U_{\mathrm{act}}(t) = \mathrm{clamp}(u_{\mathrm{cmd}}(t), U_{\min}, U_{\max})$.
   - When anti-windup is enabled (`enableAntiWindup = true`), conditional integration freezes integral accumulation whenever $u_{\mathrm{cmd}}(t)$ is saturated and $\mathrm{sign}(K_c e(t))$ drives the actuator further into saturation.
4. **Performance & Settling Criteria**:
   - $\pm 2\%$ settling time $t_s$ is reported only when $Y(t)$ enters and remains within $|Y(t) - Y_{\mathrm{target}}| \le \max(0.05, 0.02|\Delta Y|)$ through the end of the simulation horizon; unsettled or oscillatory responses explicitly report `Unsettled`.
