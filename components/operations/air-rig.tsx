import { Bench, Pipe, Flow } from '../lab-shared/viz/bench';
import {
  Arrow,
  Bolt,
  Display,
  Readout,
  Rail,
  Stand,
  Union,
  Valve,
  edge,
  steel,
  glass,
  shaft,
  blue,
  red,
  enamel,
} from '../lab-shared/viz/apparatus';
import { repeat, type RigProps } from './hardware';
import { val } from '@/lib/operations/model';

const temp = (n: number) => val(n, '°C');
function Spray({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-4 0V11L-10 17H10L4 11V0" fill={steel} stroke={edge} />
      {[-1, 0, 1].map((k) => (
        <path
          key={k}
          d={`M${4 * k} 19l${14 * k} 31`}
          stroke={blue}
          strokeWidth="2"
          strokeDasharray="3 5"
        />
      ))}
    </g>
  );
}
export function AirRig({ i, s, r, exp, fraction }: RigProps) {
  const o = r.outputs;
  if (exp.id === 'psychrometry')
    return (
      <Bench
        label="Duct with coil or spray bank, drain pan and air sensors"
        height={348}
        readings={{
          Inlet: temp(i.T),
          Probe: temp(s.T),
          Outlet: temp(o.T2),
          Drain: val(o.drain * 1000, 'g/kg'),
        }}
      >
        <Rail x={206} y={298} w={388} />
        {[246, 554].map((x) => (
          <Stand key={x} x={x} y={196} base={298} />
        ))}
        <path d="M105 103H695V221H105Z" fill="#d5e9ed" stroke={edge} />
        {repeat(5, (k) => (
          <g key={k}>
            <Flow d={`M111 ${121 + 20 * k}H687`} rate={0.7} color={blue} />
            <Arrow x={663} y={121 + 20 * k} color={blue} />
          </g>
        ))}
        {[105, 216, 582, 695].map((x) => (
          <g key={x}>
            <rect x={x - 6} y="91" width="12" height="142" rx="2" fill={shaft} stroke={edge} />
            {[100, 223].map((y) => (
              <Bolt key={y} x={x} y={y} />
            ))}
          </g>
        ))}
        {i.spray ? (
          <>
            <Pipe d="M478 32H401V121H281M401 121H516" w={10} rate={o.added * 500} />
            {repeat(6, (k) => (
              <Spray key={k} x={286 + k * 45} y={122} />
            ))}
            <text x="460" y="21" textAnchor="middle">
              Makeup · {val(o.added * 1000, 'g/kg')}
            </text>
          </>
        ) : (
          <>
            {repeat(24, (k) => (
              <rect
                key={k}
                x={301 + 8 * k}
                width="3"
                y="112"
                height="93"
                fill={shaft}
                stroke="#6d8694"
              />
            ))}
            <Pipe
              d="M334 66V126H487Q507 126 507 137T487 148H313Q293 148 293 159T313 170H487Q507 170 507 181T487 192H315V249"
              color={o.q > 0 ? red : blue}
              w={10}
              rate={Math.abs(o.q) / 30}
            />
            <Union x={334} y={83} rotate={90} scale={0.68} />
            <text x="402" y="56" textAnchor="middle">
              {o.q > 0 ? 'Heating' : 'Cooling'} coil · {val(o.q, 'kJ/kg')}
            </text>
          </>
        )}
        <rect x="224" y="105" width="350" height="116" fill={glass} />
        {[99, 221].map((y) => (
          <rect key={y} x="98" y={y - 5} width="604" height="10" fill={steel} stroke={edge} />
        ))}
        <path d="M346 227L362 245H515L531 227" fill={steel} stroke={edge} />
        <Pipe d="M467 244V280H672" w={9} color={o.drain ? blue : '#8d9ca3'} rate={o.drain * 200} />
        <text x="676" y="265" textAnchor="end">
          Drain · {val(o.drain * 1000, 'g/kg')}
        </text>
        {[0, 1].map((k) => (
          <g key={k} transform={`translate(${k ? 630 : 170} 0)`}>
            <rect x="-3" width="6" y="69" height="84" fill={shaft} stroke={edge} />
            <Union x={0} y={99} rotate={90} scale={0.6} />
            <Display x={0} y={50} label={k ? 'OUTLET' : 'INLET'} value={temp(k ? o.T2 : i.T)} />
          </g>
        ))}
        <Readout x={18} y={151} label="AIR IN" value={val(i.RH, '%')} />
        <Readout x={781} y={151} align="end" label="AIR OUT" value={val(o.RH2, '%')} />
        <Display
          x={367}
          y={286}
          width={158}
          label={`PATH · ${Math.round(fraction * 100)}%`}
          value={temp(s.T) + ' / ' + val(s.RH, '%')}
        />
      </Bench>
    );
  return (
    <Bench
      label="Induced draft tower section. Air rises through wetted fill toward the fan."
      height={382}
      readings={{
        Basin: temp(i.cold),
        Exhaust: temp(o.T2),
        Evaporation: val(s.loss, 'kg/s'),
        Duty: val(s.Q, 'kW'),
      }}
    >
      <Rail x={226} y={350} w={348} />
      <path
        d="M263 303V86L334 62V23H466V62L537 86V303Z"
        fill="#d9eaeb"
        stroke={edge}
        strokeWidth="3"
      />
      <path d="M331 19H469V26H331Z M256 84H544V92H256Z" fill={steel} stroke={edge} />
      <rect x="337" y="52" width="126" height="6" fill={steel} stroke={edge} />
      <path d="M400 44L345 36L347 46L400 49L455 55L453 45Z" fill={enamel} stroke={edge} />
      <rect x="389" y="33" width="22" height="26" rx="7" fill={shaft} stroke={edge} />
      {[364, 436].map((x) => (
        <Arrow key={x} x={x} y={18} rotate={-90} color={blue} />
      ))}
      <Pipe d="M36 110H515" w={12} rate={fraction} color={red} />
      <Valve x={193} y={110} scale={0.67} />
      <Arrow x={66} y={110} color="white" />
      <Readout x={26} y={37} label="HOT WATER" value={temp(i.hot)} color={red} />
      <text x="26" y="137">
        {val(s.L, 'kg/s')}
      </text>
      {repeat(6, (k) => (
        <Spray key={k} x={290 + k * 44} y={114} />
      ))}
      <defs>
        <pattern id="fill-pack" width="14" height="19" patternUnits="userSpaceOnUse">
          <rect width="14" height="19" fill="#558095" />
          <path d="M0 0L14 19M14 0L0 19" stroke="#bbd7e4" strokeWidth="2" />
        </pattern>
      </defs>
      <rect x="268" y="169" width="264" height="83" fill="url(#fill-pack)" stroke={edge} />
      {[170, 250].map((y) => (
        <rect key={y} x="256" y={y - 4} width="288" height="8" fill={steel} stroke={edge} />
      ))}
      {repeat(20, (k) => (
        <path
          key={k}
          d={`M${282 + k * 12} 255v51`}
          stroke={blue}
          strokeWidth="2"
          strokeDasharray="4 7"
        />
      ))}
      {[0, 1].map((k) => (
        <g key={k} transform={k ? 'translate(800 0) scale(-1 1)' : undefined}>
          <rect x="254" y="91" width="16" height="166" fill={shaft} stroke={edge} />
          {repeat(4, (j) => (
            <path key={j} d={`M249 ${255 + j * 13}l32 9v5l-32 -9Z`} fill={steel} stroke={edge} />
          ))}
          <Flow d="M183 285H346V65" rate={fraction} color="#fdfefe" />
          <Arrow x={218} y={285} color={blue} />
          <Arrow x={346} y={206} rotate={-90} color="white" />
        </g>
      ))}
      <path d="M247 304H553V350H247Z" fill={steel} stroke={edge} />
      <rect x="262" y="311" width="276" height="31" fill={blue} stroke={edge} />
      <rect x="262" y="311" width="276" height="31" fill={glass} />
      <Pipe d="M537 326H771" w={13} rate={fraction} />
      <Arrow x={747} y={326} color="white" />
      <Display x={119} y={213} label="WET BULB" value={temp(o.wet)} />
      <Readout x={24} y={287} label="DRY AIR" value={val(s.G, 'kg/s')} />
      <Readout x={771} y={278} align="end" label="COLD WATER" value={temp(i.cold)} />
      <Readout x={771} y={38} align="end" label="SATURATED EXHAUST" value={temp(o.T2)} />
      <Display x={671} y={162} width={166} label="HEAT TO AIR" value={val(s.Q, 'kW')} />
      <text x="565" y="222">
        Wetted fill
      </text>
      <path d="M536 218h24" stroke="currentColor" />
    </Bench>
  );
}
