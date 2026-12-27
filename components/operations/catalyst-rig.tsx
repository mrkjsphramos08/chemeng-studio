import { Bench, Pipe, Probe } from '../lab-shared/viz/bench';
import {
  Arrow,
  Display,
  Valve,
  Readout,
  Leader,
  edge,
  steel,
  glass,
  shaft,
  brassMetal,
  Flange,
  Rail,
} from '../lab-shared/viz/apparatus';
import { repeat, type RigProps } from './hardware';
import { val } from '@/lib/operations/model';
import { fmt } from '@/lib/study/model';
export function CatalystRig({ i, exp, r, s, fraction, move }: RigProps) {
  const pellet = exp.id === 'pellet';
  const o = r.outputs;
  return (
    <Bench
      height={355}
      label="Temperature probe in a jacketed differential reactor with an enlarged catalyst section"
      readings={
        pellet
          ? { 'r/R': fmt(s.x), 'C/Cₛ': fmt(s.relative), φ: fmt(o.phi), η: fmt(o.eta) }
          : {
              Pressure: val(s.p, 'bar'),
              Vacant: fmt(1 - s.theta),
              Occupied: fmt(s.theta),
              Rate: val(s.rate, 'mol/(kg s)'),
            }
      }
    >
      <Rail x={136} y={320} w={224} />
      <Pipe d="M20 74H249V114" w={14} rate={0.5} />
      <Valve x={114} y={74} scale={0.62} />
      <Arrow x={45} y={74} color="white" />
      <Readout x={22} y={24} label="REACTANT A" value={pellet ? 'Feed' : val(s.p, 'bar')} />
      <Pipe d="M249 257V301H37" w={14} rate={0.5} />
      <Arrow x={59} y={301} rotate={180} color="white" />
      <text x="24" y="279">
        Outlet
      </text>
      <rect x="168" y="97" width="162" height="180" rx="22" fill={steel} stroke={edge} />
      {[171, 305].map((x) => (
        <g key={x}>
          <rect x={x} y="113" width="22" height="150" fill={shaft} stroke={edge} />
          {repeat(13, (k) => (
            <rect key={k} x={x} y={121 + 11 * k} width="22" height="6" fill={brassMetal} />
          ))}
        </g>
      ))}
      <rect x="196" y="108" width="106" height="148" fill="#523e32" />
      {repeat(11, (k) =>
        repeat(8, (j) => (
          <circle
            key={k * 10 + j}
            cx={202 + 13 * j + (k % 2) * 3}
            cy={124 + 12 * k}
            r={6.4}
            fill={brassMetal}
            stroke="#553c26"
          />
        )),
      )}
      <rect x="196" y="108" width="106" height="150" fill={glass} />
      {[106, 265].map((y) => (
        <Flange key={y} x={249} y={y} h={197} rotate={90} />
      ))}
      <rect x="90" y="176" width="155" height="8" rx="4" fill={shaft} stroke={edge} />
      <Display x={86} y={180} label="TT · 01" value={pellet ? 'Isothermal' : val(i.T, 'K')} />
      <circle cx="284" cy="158" r="13" stroke="#fff" fill="none" strokeWidth="2" />
      <Leader x={297} y={158} toX={465} toY={120} />
      {pellet ? (
        <>
          <defs>
            <radialGradient id="pellet-field">
              {repeat(101, (j) => (
                <stop
                  key={j}
                  offset={j / 100}
                  stopColor={
                    'rgb(25,' +
                    (50 + 130 * r.sample(j / 100).relative) +
                    ',' +
                    (71 + 91 * r.sample(j / 100).relative) +
                    ')'
                  }
                />
              ))}
            </radialGradient>
          </defs>
          <circle cx="563" cy="170" r="126" fill={steel} stroke={edge} />
          <circle cx="563" cy="170" r="118" fill="url(#pellet-field)" stroke={edge} />
          {repeat(13, (j) => (
            <path
              key={j}
              transform={'rotate(' + (j * 360) / 13 + ' 563 170)'}
              d="M563 52l-9 20 18 27 -9 16 5 10 M554 72l-19 7 -8 20"
              stroke="#c9f8ea"
              fill="none"
              strokeWidth="3"
              opacity=".34"
            />
          ))}
          <path d="M563 170h118" stroke="white" strokeDasharray="3 4" />
          <Probe
            x={563}
            y={154}
            w={118}
            h={32}
            fraction={fraction}
            onChange={(x) => move(x * 100)}
          />
          <text x="552" y="175" fill="white" textAnchor="end">
            Core
          </text>
          <text x="563" y="24" textAnchor="middle">
            Section A–A · {val(i.radius, 'mm radius')}
          </text>
          <Readout x={413} y={309} label="PROBE · C/Cₛ" value={fmt(s.relative)} />
          <Readout x={552} y={309} label="THIELE · φ" value={fmt(o.phi)} />
          <Readout x={704} y={309} label="MEAN · η" value={fmt(o.eta)} />
        </>
      ) : (
        <>
          <text x="581" y="47" textAnchor="middle">
            A + * ⇌ A* → B + *
          </text>
          <rect x={407} y={83} width={350} height={155} fill="#e2edf1" rx="13" stroke={edge} />
          <rect x="411" y="175" width="342" height="58" rx={8} fill={shaft} />
          {repeat(12, (j) => (
            <g key={j} transform={'translate(' + (427 + 28 * j) + ' 175)'}>
              <circle r={14} fill={brassMetal} stroke={edge} />
              <circle cy={26} r={13} fill={brassMetal} stroke={edge} />
              {j < Math.round(12 * s.theta) && (
                <>
                  <path d="M0 -14V-31" stroke={edge} strokeDasharray="3 2" />
                  <circle cy={-39} r="11" fill="#137864" />
                  <text y="-35" fill="white" textAnchor="middle">
                    A
                  </text>
                </>
              )}
            </g>
          ))}
          <rect x="411" y="251" width="342" height="9" fill={steel} />
          <rect x="411" y="251" width={342 * s.theta} height="9" fill="#137864" />
          <Readout x={410} y={290} label="OCCUPIED" value={val(100 * s.theta, '%')} />
          <Readout
            x={755}
            y={290}
            align="end"
            label="INTRINSIC RATE"
            value={val(s.rate, 'mol/(kg s)')}
          />
        </>
      )}
    </Bench>
  );
}
