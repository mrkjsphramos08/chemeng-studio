import { fmt } from '@/lib/study/model';
import { Bench, Pipe } from '../lab-shared/viz/bench';
import {
  Arrow,
  Display,
  Leader,
  Readout,
  Valve,
  Union,
  Flange,
  Stand,
  Rail,
  blue,
  brass,
  edge,
  steel,
  glass,
  shaft,
} from '../lab-shared/viz/apparatus';
import { Receiver, repeat, type RigProps } from './hardware';

export function FilterRig({ exp, i, s }: RigProps) {
  const cake = (56 * s.Rc) / s.total,
    volume = (s.V * 1000) / i.V;
  return (
    <Bench
      label={exp.title}
      height={354}
      readings={{
        Pressure: fmt(s.p / 1000) + ' kPa',
        Filtrate: fmt(s.V * 1000) + ' L',
        'Cake mass': fmt(s.m * 1000) + ' g',
        'Cake resistance': fmt(s.Rc) + ' m⁻¹',
      }}
    >
      <defs>
        <pattern id="slurry" width="27" height="23" patternUnits="userSpaceOnUse">
          <rect width="27" height="23" fill="#f0d6a7" />
          <path d="M4 6h1m9 8h1m7 -10h1M0 19h1" stroke="#97592d" strokeWidth="3" strokeLinecap="round" />
        </pattern>
        <pattern id="cake" width="8" height="6" patternUnits="userSpaceOnUse">
          <rect width="8" height="6" fill="#a95d32" />
          <path d="M0 2h4m0 3h4" stroke="#ecad6b" strokeWidth="2" />
        </pattern>
      </defs>
      <Rail x={186} y={317} w={352} />
      {[234, 490].map((x) => (
        <Stand key={x} x={x} y={218} base={317} />
      ))}
      <path
        d="M248 81Q252 36 317 36H407Q472 36 476 81V223L428 251H296L248 223Z"
        fill={steel}
        stroke={edge}
        strokeWidth="2"
      />
      <rect x="258" y="84" width="208" height="119" fill={i.C ? 'url(#slurry)' : 'url(#water)'} />
      <rect x="258" y={199 - cake} width="208" height={cake} fill="url(#cake)" />
      <path d="M258 206H466L413 242H311Z" fill="url(#water)" stroke={edge} />
      <rect x="258" y="84" width="208" height="123" fill={glass} />
      <rect x="258" y="199" width="208" height="8" fill="url(#section)" stroke={edge} />
      {repeat(12, (k) => (
        <rect key={k} x={269 + k * 16} y="207" width="7" height="9" fill={shaft} stroke={edge} />
      ))}
      {[229, 495].map((x) => (
        <rect key={x} x={x - 5} y="58" width="10" height="186" fill={shaft} stroke={edge} />
      ))}
      {[77, 225].map((y) => (
        <Flange key={y} x={362} y={y} h={294} rotate={90} />
      ))}
      <Pipe d="M36 116H258" color={brass} w={15} rate={s.q * 25000} />
      <Valve x={138} y={116} scale={0.85} />
      <Union x={247} y={116} />
      <Readout x={37} y={30} label="SLURRY FEED" value={fmt(i.C) + ' kg/m³'} color={brass} />
      <Arrow x={69} y={141} color={brass} />
      <Pipe d="M396 36V17H662V54" w={7} color={brass} />
      <Union x={396} y={34} scale={0.8} rotate={90} />
      <Pipe d="M434 241H530V78H580" w={5} color={blue} />
      <Union x={450} y={241} scale={0.6} />
      <Display x={662} y={78} label="PDI-91 · ΔP" value={fmt(s.p / 1000) + ' kPa'} width={168} />
      <Leader x={297} y={203} toX={147} toY={180} />
      <text x="36" y="184">
        Filter cloth
      </text>
      <Leader x={414} y={198 - cake / 2} toX={573} toY={146} />
      <Readout x={592} y={143} label="DRY CAKE" value={fmt(s.m * 1000) + ' g'} color={brass} />
      <Pipe d="M362 249V287H547V210H662V239" w={12} rate={s.q * 25000} />
      <Union x={362} y={255} rotate={90} />
      <Receiver x={662} fill={volume} />
      <Readout x={34} y={260} label="FILTRATE RATE" value={fmt(s.q * 1e6) + ' mL/s'} color={blue} />
      <text x="662" y="346" textAnchor="middle">
        {fmt(s.V * 1000)} L collected
      </text>
    </Bench>
  );
}
