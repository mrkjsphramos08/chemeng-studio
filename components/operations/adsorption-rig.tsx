import { Bench, Pipe } from '../lab-shared/viz/bench';
import {
  Display,
  Readout,
  Arrow,
  Valve,
  Motor,
  Union,
  Rail,
  Stand,
  Bolt,
  edge,
  steel,
  shaft,
  glass,
} from '../lab-shared/viz/apparatus';
import { repeat, type RigProps, Tower, Mesh } from './hardware';
import { val } from '@/lib/operations/model';
function Tap({ x, y }: { x: number; y: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <Pipe d="M0 0V38" w={9} />
      <Union x={0} y={19} rotate={90} scale={0.7} gold />
      <path d="M-12 43V77Q-12 90 0 90T12 77V43" stroke={edge} fill={glass} />
      <path d="M-10 61V78Q-10 88 0 88T10 78V61Z" fill="#588fad" opacity=".66" />
    </g>
  );
}
export function AdsorptionRig({ exp, i, s, r }: RigProps) {
  if (exp.id === 'front')
    return (
      <Bench
        label="Downflow bed with feed and outlet taps. Dark packing is spent."
        height={362}
        readings={{
          Inlet: val(i.C, 'mg/L'),
          Outlet: val(s.out, 'mg/L'),
          Spent: val(100 * s.used, '%'),
          Time: val(s.time, 'min'),
        }}
      >
        <Pipe d="M26 77H268V12H400V36" w={12} rate={i.Q / 4} />
        <Valve x={173} y={77} scale={0.56} />
        <Arrow x={50} y={77} color="white" />
        <Tap x={99} y={77} />
        <Readout x={24} y={24} label="S1 · FEED" value={val(i.C, 'mg/L')} />
        <Pipe d="M400 296V310H538V226H778" w={12} rate={i.Q / 4} />
        <Arrow x={753} y={226} color="white" />
        <Tap x={688} y={226} />
        <Readout x={774} y={169} align="end" label="S2 · OUTLET" value={val(s.out, 'mg/L')} />
        <Tower>
          <rect x="327" y="68" width="146" height="192" fill="#b9d2cc" />
          <rect x="327" y="68" width="146" height={192 * s.used} fill="#435567" />
          {repeat(16, (j) =>
            repeat(11, (k) => (
              <circle
                key={j * 11 + k}
                cx={335 + 12.6 * k + (j % 2) * 3}
                cy={74 + j * 12}
                r={6}
                fill={j + 0.5 < s.used * 16 ? '#223540' : '#83aea3'}
                stroke={edge}
              />
            )),
          )}
          <Mesh y={60} />
          <Mesh y={260} />
        </Tower>
        <path d={'M324 ' + (68 + s.used * 192) + 'h154'} stroke="#f8cc70" strokeWidth="3" />
        <path d={'M483 ' + (68 + s.used * 192) + 'h21'} stroke="currentColor" strokeWidth={2} />
        <Display x={158} y={230} label="FI · 01" value={val(i.Q, 'L/min')} />
        <Readout x={78} y={293} label="CAPTURED" value={val(s.held, 'mg')} />
        <Readout x={540} y={117} label="FRONT ARRIVAL" value={val(r.outputs.limit, 'min')} />
        <Display x={659} y={67} width={164} label="SPENT BED" value={val(100 * s.used, '%')} />
      </Bench>
    );
  return (
    <Bench
      label="Stirred adsorption contactor with sample vial and measured dry charge"
      height={356}
      readings={{
        Dose: val(s.m, 'g'),
        Liquid: val(s.c, 'mg/L'),
        Solid: val(s.ads, 'mg'),
        Volume: val(i.V, 'L'),
      }}
    >
      <Rail x={192} y={326} w={408} />
      {[257, 519].map((x) => (
        <Stand key={x} x={x} y={240} base={326} />
      ))}
      <Pipe d="M22 123H239" w={12} />
      <Valve x={140} y={123} scale={0.59} />
      <Readout x={23} y={67} label="INITIAL CHARGE" value={val(i.C, 'mg/L')} />
      <Pipe d="M547 188H700" w={11} />
      <Tap x={699} y={188} />
      <Valve x={623} y={188} scale={0.54} />
      <Display x={686} y={101} width={160} label="S1 · FILTRATE" value={val(s.c, 'mg/L')} />
      <rect
        x="225"
        y="104"
        width="330"
        height="193"
        rx={35}
        fill="#e0ebeb"
        stroke={edge}
        strokeWidth={2}
      />
      <path
        d="M229 150H551V262Q551 293 520 293H260Q229 293 229 262Z"
        fill="#287fa4"
        opacity={0.08 + 0.52 * (i.C ? s.c / i.C : 0)}
      />
      {repeat(s.m ? Math.min(130, Math.ceil(36 * Math.sqrt(s.m))) : 0, (k) => (
        <circle
          key={k}
          cx={249 + ((k * 53) % 287)}
          cy={163 + ((k * 37) % 116)}
          r={2 + (k % 3)}
          fill="#384744"
          stroke="#193846"
        />
      ))}
      {[246, 523].map((x) => (
        <rect key={x} x={x} y={127} height={126} width={11} fill={shaft} stroke={edge} />
      ))}
      <rect x="385" y="56" width="10" height="202" fill={shaft} stroke={edge} />
      <Motor x={390} y={55} rotate={-90} scale={0.82} />
      <path d="M308 233L390 247 472 233V252L390 266 308 252Z" fill={steel} stroke={edge} />
      <Union x={390} y={254} scale={0.84} />
      <rect x="225" y="104" width="330" height="193" rx={35} fill={glass} />
      <rect x="213" y="98" width="354" height="15" fill={steel} stroke={edge} rx={3} />
      {repeat(10, (j) => (
        <Bolt key={j} x={229 + j * 36} y={105} />
      ))}
      <path d="M260 36H332L303 75V98H289V75Z" stroke={edge} fill={shaft} />
      <ellipse cx={296} cy={36} rx={36} ry={5} fill={s.m ? '#324a4c' : steel} />
      <Readout x={237} y={24} align="end" label="DRY SOLID" value={val(s.m, 'g')} />
      <Display x={106} y={230} width={164} label="RETAINED" value={val(s.ads, 'mg')} />
      <Readout x={777} y={305} align="end" label="BATCH VOLUME" value={val(i.V, 'L')} />
    </Bench>
  );
}
