import { fmt } from '@/lib/study/model';
import { Bench, Pipe } from '../lab-shared/viz/bench';
import {
  Arrow,
  Display,
  Leader,
  Readout,
  Valve,
  Union,
  blue,
  brass,
  edge,
  steel,
} from '../lab-shared/viz/apparatus';
import { Tower, Mesh, repeat, type RigProps } from './hardware';
export function BedRig({ i, s, r, exp }: RigProps) {
  const fixed = exp.id === 'packed',
    lift = !fixed && s.ratio >= 1;
  const state = fixed ? 'Restrained' : lift ? (s.ratio === 1 ? 'At onset' : 'Supported') : 'Fixed';
  const top = 212 - i.H * 120;
  return (
    <Bench
      label={exp.title}
      height={352}
      readings={{
        Ramp: state,
        Velocity: fmt(1000 * s.U) + ' mm/s',
        'Excess drop': fmt(s.dp) + ' Pa',
        Onset: fmt(1000 * r.outputs.umf) + ' mm/s',
      }}
    >
      <defs>
        <radialGradient id="bead" cx=".3" cy=".2" r=".86">
          <stop stopColor="#fff4ce" />
          <stop offset=".48" stopColor="#dda75c" />
          <stop offset="1" stopColor="#7d4319" />
        </radialGradient>
        <pattern id="beads" width="18" height="16" patternUnits="userSpaceOnUse">
          {[
            [0, 4],
            [9, 4],
            [18, 4],
            [4.5, 12],
            [13.5, 12],
          ].map(([x, y], k) => (
            <circle key={k} cx={x} cy={y} r={4.2} fill="url(#bead)" stroke="#713d1a" strokeWidth=".45" />
          ))}
        </pattern>
      </defs>
      <Tower>
        <rect x="328" y="61" width="144" height="206" fill="#a5dce6" />
        <rect x="329" y={top} width="142" height={232 - top} fill="url(#beads)" />
        <Mesh y={232} />
        {fixed && <Mesh y={top - 8} />}
        {repeat(3, (k) => (
          <Arrow key={k} x={354 + 46 * k} y={253} color={blue} rotate={-90} scale={s.U ? 1 : 0} />
        ))}
        {lift &&
          [350, 400, 450].map((x) => <Arrow key={x} x={x} y={top - 17} rotate={-90} color={blue} />)}
      </Tower>
      <Pipe d="M44 254H327" w={16} rate={s.U * 90} />
      <Union x={313} y={254} />
      <Valve x={208} y={254} />
      <Pipe d="M400 22V11H752" w={13} rate={s.U * 90} />
      <Arrow x={728} y={32} color={blue} />
      <text x="617" y="37">
        Return
      </text>
      <Readout x={47} y={295} label="LIQUID IN" value={fmt(1000 * s.U) + ' mm/s'} color={blue} />
      <Readout x={44} y={40} label="RAMP STATE" value={state} color={brass} />
      <Leader x={332} y={top + 12} toX={190} toY={134} />
      <text x="44" y="138">
        Reference solids
      </text>
      <Leader x={332} y={236} toX={159} toY={186} />
      <text x="44" y="190">
        Distributor
      </text>
      {[70, 228].map((y, k) => (
        <g key={y}>
          <Pipe d={'M474 ' + y + 'H' + (k ? 590 : 620) + (k ? 'V176' : 'V120')} w={6} />
          <Union x={482} y={y} scale={0.72} gold />
          <rect x="467" y={y - 3} width="9" height="6" fill={steel} stroke={edge} />
        </g>
      ))}
      <Display x={659} y={148} width={182} label="PDT-81 · BED" value={fmt(s.dp) + ' Pa'} />
      <text x="610" y="199">
        Head corrected
      </text>
      <Readout
        x={603}
        y={260}
        label="ONSET SPEED"
        value={fmt(1000 * r.outputs.umf) + ' mm/s'}
        color={blue}
      />
    </Bench>
  );
}
