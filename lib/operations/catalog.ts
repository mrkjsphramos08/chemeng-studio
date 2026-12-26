import type { LabModule } from '../labs-data';

export const units = [
  {
    id: 'mass-transfer',
    code: '07',
    shortTitle: 'Mass Transfer',
    iconName: 'waves',
    description:
      'Measure steady flux across a film and follow solute through a countercurrent absorber.',
    keyTopics: ['Diffusion', 'Gas absorption', 'Transfer units'],
    searchKeywords: ['Fick', 'HTU', 'NTU', 'packing', 'equilibrium'],
    governingEquation: 'J = −D dC/dz',
    governingEquationLatex: 'J=-D\\frac{dC}{dz}',
    objective: 'Trace a driving force and relate it to the rate of solute transfer.',
  },
  {
    id: 'fluid-solid',
    code: '08',
    shortTitle: 'Fluid–Solid Systems',
    iconName: 'gauge',
    description:
      'Separate viscous and inertial losses and locate the onset of fluidization in a particle bed.',
    keyTopics: ['Ergun', 'Packed bed', 'Fluidization'],
    searchKeywords: ['particles', 'superficial velocity', 'porosity', 'fluid-solid', 'pressure drop'],
    governingEquation: 'ΔP/H = aU + bU²',
    governingEquationLatex: '\\Delta P/H=aU+bU^2',
    objective: 'Find where upward drag supports the buoyant weight of the bed.',
  },
  {
    id: 'filtration',
    code: '09',
    shortTitle: 'Filtration',
    iconName: 'layers',
    description: 'Follow cake buildup and compare constant pressure with constant filtrate rate.',
    keyTopics: ['Darcy flow', 'Cake resistance', 'Pressure limit'],
    searchKeywords: ['filter', 'slurry', 'solid liquid', 'medium'],
    governingEquation: 'Q = A ΔP / [μ(Rm + Rc)]',
    governingEquationLatex: 'Q=\\frac{A\\Delta P}{\\mu(R_m+R_c)}',
    objective: 'Compare the pressure and collection time needed for a target volume.',
  },
  {
    id: 'drying',
    code: '10',
    shortTitle: 'Drying',
    iconName: 'flame',
    description: 'Determine the time to a target moisture and compare two thin-layer drying curves.',
    keyTopics: ['Moisture basis', 'Drying rate', 'Kinetics'],
    searchKeywords: ['Newton', 'Page', 'tray', 'critical', 'equilibrium'],
    governingEquation: 'N = −(M/A) dX/dt',
    governingEquationLatex: 'N=-\\frac{M}{A}\\frac{dX}{dt}',
    objective: 'Track water loss and explain how the rate law sets drying time.',
  },
] as const;
export type UnitId = (typeof units)[number]['id'];
export const unitIds = units.map((u) => u.id);
export const unitModules: LabModule[] = units.map((u) => ({
  ...u,
  keyTopics: [...u.keyTopics],
  searchKeywords: [...u.searchKeywords],
  title: u.shortTitle + ' Laboratory',
  category: 'Transport & Unit Operations',
  status: 'Available',
  roadmapPhase: 'Expansion I',
  duration: '45 min',
  level: 'Undergraduate Core',
}));
