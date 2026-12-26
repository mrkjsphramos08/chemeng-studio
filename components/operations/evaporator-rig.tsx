import { Bench, Pipe, Flow } from '../lab-shared/viz/bench';
import {
  Arrow,
  Display,
  Flange,
  Readout,
  Rail,
  Stand,
  Union,
  Valve,
  edge,
  glass,
  steel,
  shaft,
  brassMetal,
  blue,
  red,
} from '../lab-shared/viz/apparatus';
import { repeat, type RigProps } from './hardware';
import { val } from '@/lib/operations/model';

export function EvaporatorRig({ i, r, s, fraction, exp }: RigProps) {
  const o = r.outputs,
    two = exp.id === 'forward-feed',
    left = two ? 246 : 390,
    right = two ? 550 : left;
  const rate = (n: number) => val(fraction * n, 'kg/h');
  const color = '#b67b2f';
  return (
    <Bench
      height={376}
      label="Section through steam chests, boiling tubes and vapor separators. Feed enters from the left."
      readings={{ Feed: rate(i.F), Steam: rate(o.D), Product: rate(o.P), Vapor: rate(o.V) }}
    >
      <Pipe d={`M22 151H${left - 70}`} rate={fraction} w={13} />
      <Pipe d={`M22 206H${left - 70}`} color={red} w={16} rate={fraction} />
      <Valve x={left - 111} y={206} scale={0.56} />
      <Readout x={22} y={106} label={`FEED · ${i.x}%`} value={rate(i.F)} color={blue} />
      <Readout x={22} y={242} label={`STEAM · ${i.S} °C`} value={rate(o.D)} color={red} />
      <Arrow x={45} y={151} color="white" />
      <Arrow x={45} y={206} color="white" />
      {two && (
        <>
          <Pipe d="M246 76V31H401V206H480" w={16} color={red} rate={fraction} />
          <Arrow x={401} y={130} rotate={90} color="white" />
          <text x="386" y="60" textAnchor="end">
            Reuse
          </text>
          <text x="386" y="77" textAnchor="end" fontSize="12">
            {rate(o.V1)}
          </text>
          <Pipe d="M246 274V316H419V271H487" w={12} color={color} rate={fraction} />
          <Valve x={389} y={316} scale={0.52} />
          <Arrow x={325} y={316} color="white" />
          <text x="395" y="341" textAnchor="middle">
            {val(o.x1, 'wt %')}
          </text>
          <text x="395" y="358" textAnchor="middle">
            {rate(o.L)}
          </text>
        </>
      )}
      <Pipe d={`M${right} 74V31H779`} color="#7e98a8" w={16} rate={fraction} />
      <Arrow x={754} y={31} color="white" />
      <Readout x={777} y={63} align="end" label="VAPOR OUT" value={rate(two ? o.V2 : o.V1)} />
      <Pipe d={`M${right} 276V316H778`} color={color} w={13} rate={fraction} />
      <Arrow x={751} y={316} color="white" />
      <Valve x={right + 105} y={316} scale={0.55} />
      <Readout
        x={778}
        y={251}
        align="end"
        label={`PRODUCT · ${i.z}%`}
        value={rate(o.P)}
        color={color}
      />
      <Display x={710} y={154} width={138} label="AREA NEEDED" value={val(s.area, 'm²')} />
      {!two && <Display x={111} y={53} width={174} label="INSTALLED" value={val(i.A, 'm²')} />}
      {(two ? [left, right] : [left]).map((x, k) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <Rail x={-81} y={350} w={162} />
          {[-53, 53].map((j) => (
            <Stand key={j} x={j} y={247} base={350} width={32} />
          ))}
          <Pipe d="M-69 236H-91V345" color={blue} w={10} rate={fraction} />
          <Union x={-91} y={274} scale={0.58} rotate={90} />
          <Arrow x={-91} y={333} rotate={90} scale={0.7} color="white" />
          <text x="-102" y={k ? 256 : 340} textAnchor="end" fontSize="11">
            Condensate
          </text>
          <Union x={0} y={55} rotate={90} scale={0.86} />
          <path
            d="M-72 173V104Q-72 67 0 67T72 104V173L60 188V257Q60 291 0 291T-60 257V188Z"
            fill="#d9e9ec"
            stroke={edge}
            strokeWidth="2"
          />
          <rect x="-64" y="99" width="128" height="9" fill="url(#section)" stroke={edge} />
          <path d="M-70 142H70V173L58 188V259Q58 289 0 289T-58 259V188L-70 173Z" fill="#edc178" />
          <path d="M-70 142H70" stroke={color} strokeWidth="3" />
          {repeat(14, (j) => (
            <circle
              key={j}
              cx={-59 + j * 9}
              cy={150 + ((j * 17) % 23)}
              r={2 + (j % 3)}
              stroke="#b37a39"
              fill="#ffefc8"
            />
          ))}
          <rect x="-72" y="100" width="144" height="74" fill={glass} />
          <rect
            x="-70"
            y="186"
            width="140"
            height="64"
            fill="#d99271"
            stroke={edge}
            strokeWidth="2"
          />
          {repeat(9, (j) => (
            <g key={j} transform={`translate(${-56 + 14 * j} 0)`}>
              <rect y="185" width="10" x="-5" height="68" fill={shaft} stroke={edge} />
              <rect y="185" width="5" x="-2.5" height="68" fill="#edc178" />
              <Flow d="M0 250V185" rate={fraction} />
            </g>
          ))}
          {[185, 252].map((y) => (
            <g key={y} transform={`translate(0 ${y}) scale(.87)`}>
              <Flange x={0} y={0} h={188} rotate={90} />
            </g>
          ))}
          <rect x="-62" y="111" width="124" height="26" rx="4" fill="#173845" stroke={steel} />
          <text textAnchor="middle" y="128" fill="#c4faf5" fontSize="12">
            {k ? i.B : i.T} °C · {val(k ? o.p2 : o.p1, 'kPa')}
          </text>
          <rect x="-47" y="262" width="94" height="19" rx="3" fill={brassMetal} stroke={edge} />
          <text textAnchor="middle" y="275" fill="#192e39" fontSize="12">
            {val((fraction * (k ? o.Q2 : o.Q1)) / 3600, 'kW')}
          </text>
        </g>
      ))}
    </Bench>
  );
}
