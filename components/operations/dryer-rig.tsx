import { fmt } from '@/lib/study/model';
import { Bench, Flow } from '../lab-shared/viz/bench';
import {
  Arrow,
  Bolt,
  Display,
  Flange,
  Rail,
  Stand,
  Union,
  blue,
  edge,
  enamel,
  shaft,
  steel,
  glass,
  red,
} from '../lab-shared/viz/apparatus';
import { repeat, type RigProps } from './hardware';
export function DryerRig({ exp, s, r, i }: RigProps) {
  const fraction = s.removed / r.outputs.removed;
  return (
    <Bench
      label={exp.title}
      height={336}
      readings={{
        'Tray contents': fmt(s.mass) + ' kg',
        'Wet basis': fmt(s.wet) + ' %',
        'Water lost': fmt(s.removed) + ' kg',
        Elapsed: fmt(s.t) + ' h',
      }}
    >
      <Rail x={136} y={303} w={516} />
      {[180, 576].map((x) => (
        <Stand key={x} x={x} y={193} base={303} />
      ))}
      <rect x="36" y="111" width="721" height="84" fill={steel} stroke={edge} />
      <rect x="36" y="124" width="721" height="58" fill="#c1dbe0" stroke={edge} />
      <rect
        x="280"
        y="48"
        width="348"
        height="204"
        rx="12"
        stroke={edge}
        strokeWidth="2"
        fill={enamel}
      />
      <rect x="293" y="61" width="322" height="178" rx="7" fill="url(#section)" stroke={edge} />
      <rect x="304" y="72" width="300" height="156" fill="#f7e6c8" stroke={edge} />
      <path d="M228 124H333V182H228Z M575 124H664V182H575Z" fill="#f7e6c8" />
      {[150, 264, 645].map((x) => (
        <Flange key={x} x={x} y={153} h={107} />
      ))}
      {[289, 619].map((x) => [58, 242].map((y) => <Bolt key={x + y} x={x} y={y} />))}
      <circle cx="93" cy="153" r="48" stroke={edge} fill={shaft} />
      <circle cx="93" cy="153" r="41" fill="#1d3e52" stroke={edge} />
      {repeat(7, (k) => (
        <path
          key={k}
          transform={'translate(93 153) rotate(' + (360 * k) / 7 + ')'}
          d="M-4 0Q-24 -42 4 -37Q14 -33 5 -5Z"
          fill={steel}
          stroke={edge}
        />
      ))}
      <circle cx="93" cy="153" r="10" fill={shaft} />
      <Bolt x={93} y={153} />
      <path d="M180 111V86H235V111" stroke={edge} fill={enamel} strokeWidth="3" />
      <path
        d="M185 105V174Q190 181 195 174V133Q200 126 205 133V174Q210 181 215 174V133Q220 126 225 133V174Q230 181 235 174V105"
        stroke={red}
        strokeWidth="5"
        fill="none"
      />
      <text x="89" y="86" textAnchor="middle">
        Air inlet
      </text>
      <Arrow x={92} y={222} color={blue} />
      <text x="207" y="70" textAnchor="middle">
        Heater
      </text>
      <text x="704" y="94" textAnchor="middle">
        Exhaust
      </text>
      <text x="352" y="26">
        TI-10 · sensor only
      </text>
      <path d="M337 21V98" stroke={edge} strokeWidth="6" />
      <Union x={337} y={51} rotate={90} />
      <circle cx="337" cy="99" r="4" fill={red} />
      {[137, 159].map((y) => (
        <g key={y}>
          <Flow d={'M244 ' + y + 'H750'} rate={0.5} color={blue} />
          <Arrow x={703} y={y} color={blue} />
        </g>
      ))}
      <rect x="349" y="180" width="210" height="19" rx="7" fill="#c5893d" />
      {repeat(29, (k) => (
        <circle
          key={k}
          cx={354 + k * 7}
          cy={181 + Math.sin(k) * 2}
          r={4.6}
          fill={k % 2 ? '#d09648' : '#ae6d2e'}
        />
      ))}
      <path d="M341 174H349V195H559V174H568V204H341Z" fill={steel} stroke={edge} />
      <rect x="401" y="204" width="104" height="24" fill={enamel} stroke={edge} />
      <rect x="304" y="72" width="300" height="156" fill={glass} stroke={edge} />
      <path d="M454 228V252" stroke={edge} strokeWidth="6" />
      <Display x={454} y={269} width={178} label="NET SAMPLE" value={fmt(s.mass) + ' kg'} />
      <text x="682" y="239" textAnchor="middle">
        Water removed
      </text>
      <rect x="609" y="252" width="146" height="9" fill="#aec2ca" rx="3" />
      <rect
        x="609"
        y="252"
        width={146 * Math.min(1, Math.max(0, fraction))}
        height="9"
        fill={blue}
        rx="3"
      />
      <text x="682" y="283" textAnchor="middle">
        {fmt(s.removed)} kg
      </text>
      <Display x={274} y={265} width={142} label="DRY SOLIDS" value={fmt(i.M) + ' kg'} />
    </Bench>
  );
}
