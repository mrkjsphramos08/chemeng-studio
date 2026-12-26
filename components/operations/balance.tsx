import type { Inputs, Run } from '@/lib/operations/model';
import { fmt } from '@/lib/study/model';

// Each bar partitions the same physical quantity into two nonnegative parts.
function parts(id: string, i: Inputs, r: Run): [string, string, string, number, string, number, string] {
  const o = r.outputs;
  switch (id) {
    case 'diffusion':
      return [
        'Half-film concentrations',
        'mol/m³',
        'Lower face',
        Math.min(i.left, i.right),
        'Half the span',
        Math.abs(i.left - i.right) / 2,
        'These add to the midpoint concentration. Interchanging the faces preserves this split and reverses the flux.',
      ];
    case 'absorption':
      return [
        'Solute entering with the gas',
        'mol/(m² s)',
        'Transferred',
        o.removed,
        'Still in gas',
        i.G * o.outY,
        'The transferred portion must appear as additional solute in the liquid. The full bar is G yᵢ.',
      ];
    case 'packed':
      return [
        'Pressure loss',
        'Pa',
        'Viscous',
        o.pv,
        'Inertial',
        o.pi,
        'The two losses are additive. Only the inertial term quadruples when superficial speed doubles.',
      ];
    case 'onset':
      return [
        'Immersed weight per area',
        'Pa',
        'Fluid drag',
        o.dp,
        'Particle contacts',
        Math.max(0, o.weight - o.dp),
        'As contacts unload, the liquid carries a larger share. Zero contact support marks the onset of fluidization.',
      ];
    case 'constant-pressure':
    case 'constant-rate':
      return [
        'Resistance at collection stop',
        'm⁻¹',
        'Cloth',
        i.R * 1e10,
        'Cake',
        o.Rc,
        'At a common flux each resistance takes the same fraction of total pressure as it does of this bar.',
      ];
    default:
      return [
        'Water initially in the tray',
        'kg',
        'Removed',
        o.removed,
        'Left in product',
        i.M * i.Xt,
        'Dry solids are excluded from this bar. Add the remaining water to the dry mass for the final tray reading.',
      ];
  }
}
export function Balance({ id, inputs, run }: { id: string; inputs: Inputs; run: Run }) {
  const [title, unit, a, x, b, y, explanation] = parts(id, inputs, run);
  const total = x + y;
  return (
    <figure className="study-sheet study-intro mt-4">
      <figcaption>
        {title} · {fmt(total)} {unit}
      </figcaption>
      <div
        role="img"
        aria-label={a + ' ' + fmt(x) + ' and ' + b + ' ' + fmt(y) + ' ' + unit}
        className="rounded overflow-hidden flex h-4 mt-4 mb-2 bg-slate-500/15"
      >
        {total > 0 && (
          <>
            <div style={{ width: (100 * x) / total + '%', background: 'var(--lab-accent)' }} />
            <div className="flex-1 bg-amber-600 dark:bg-amber-400" />
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2 justify-between text-xs font-semibold">
        <span>
          {a} · {fmt(x)}
        </span>
        <span>
          {b} · {fmt(y)}
        </span>
      </div>
      <p>{explanation}</p>
    </figure>
  );
}
