import type { Run } from '../operations/model';
import { fmt } from '../study/model';

// Additional endpoint quantities needed alongside the four standard readings.
// Values retain the solver's native units.
const columns: Record<string, [string, string, string][]> = {
  absorption: [
    ['htu', 'HTU', 'm'],
    ['balance', 'Solute residual', 'mol/(m² s)'],
  ],
  'constant-pressure': [['Rc', 'Cake resistance', 'm⁻¹']],
  'constant-rate': [['Rc', 'Cake resistance', 'm⁻¹']],
  'single-effect': [
    ['Q1', 'Duty', 'kJ/h'],
    ['P', 'Product', 'kg/h'],
  ],
  'forward-feed': [
    ['Q1', 'First duty', 'kJ/h'],
    ['Q2', 'Second duty', 'kJ/h'],
    ['V1', 'First vapor', 'kg/h'],
    ['V2', 'Second vapor', 'kg/h'],
  ],
  psychrometry: [['H2', 'Outlet enthalpy', 'kJ/kg dry air']],
  'cooling-tower': [['wet', 'Inlet wet bulb', '°C']],
  'cooling-crystals': [['sat', 'Solubility', 'g/100 g water']],
  'solvent-removal': [['removed', 'Removed water', 'g']],
  crosscurrent: [['one', 'One contact', '%']],
  electrolysis: [
    ['I', 'Current', 'A'],
    ['perCell', 'Per cell', 'mol/h'],
    ['hhv', 'HHV efficiency', '%'],
  ],
  polarization: [
    ['a', 'Anode loss', 'V'],
    ['c', 'Cathode loss', 'V'],
    ['ohm', 'Ohmic loss', 'V'],
  ],
  recycle: [
    ['recycle', 'Recycle', 'kg/h'],
    ['Ares', 'A residual', 'kg/h'],
    ['Bres', 'B residual', 'kg/h'],
  ],
};
export function supplement(id: string, run: Run): [string, string][] {
  return [
    ['Operating state', run.status],
    ...(columns[id] ?? []).map(([key, label, unit]): [string, string] => [
      label,
      fmt(run.outputs[key], 6) + ' ' + unit,
    ]),
  ];
}
