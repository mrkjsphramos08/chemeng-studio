import { Bench, Pipe } from '../lab-shared/viz/bench';
import {
  Arrow,
  Display,
  Motor,
  Readout,
  Rail,
  Stand,
  Union,
  Valve,
  Flange,
  edge,
  steel,
  glass,
  shaft,
  blue,
  red,
  water,
} from '../lab-shared/viz/apparatus';
import { repeat, type RigProps } from './hardware';
import { val } from '@/lib/operations/model';

export function CrystalRig({ i, s, exp }: RigProps) {
  const evap = exp.id === 'solvent-removal',
    color = evap ? red : blue;
  const surface = 136 + (94 * s.removed) / i.M;
  const count = Math.ceil(s.recovery * 0.65);
  return (
    <Bench
      label="Section of a stirred jacketed crystallizer with thermowell and bottom sample valve"
      height={390}
      readings={{
        Temperature: val(s.t, '°C'),
        Crystals: val(s.solid, 'g'),
        Liquor: val(s.liquor, 'g'),
        Water: val(s.water, 'g'),
      }}
    >
      <Rail x={185} y={358} w={430} />
      {[234, 566].map((x) => (
        <g key={x}>
          <Stand x={x} y={88} base={358} />
          <rect x={x - 30} y="100" width="60" height="12" fill={steel} stroke={edge} />
        </g>
      ))}
      <Pipe d="M38 272H288M287 147H38" color={color} rate={0.45} w={13} />
      <Valve x={176} y={272} scale={0.7} />
      <Arrow x={62} y={272} color="white" />
      <Arrow x={62} y={147} rotate={180} color="white" />
      <Readout
        x={25}
        y={91}
        label="JACKET RETURN"
        value={evap ? 'Heating' : 'Cooling'}
        color={color}
      />
      <Readout
        x={25}
        y={305}
        label="JACKET IN"
        value={evap ? 'Hot fluid' : 'Coolant'}
        color={color}
      />
      <path
        d="M266 125H534V256Q534 323 400 323T266 256Z"
        fill={color}
        fillOpacity=".66"
        stroke={edge}
        strokeWidth="2"
      />
      {repeat(8, (j) => (
        <path key={j} d={`M266 ${145 + j * 15}h20m228 0h20`} stroke={steel} strokeWidth="5" />
      ))}
      <defs>
        <clipPath id="kettle">
          <path d="M285 105H515V254Q515 304 400 304T285 254Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#kettle)">
        <rect x="285" y="100" width="230" height="210" fill="#deedf1" />
        <rect x="285" y={surface} width="230" height={310 - surface} fill={water} />
        <path d={`M285 ${surface}h230`} stroke={blue} strokeWidth="3" />
        {[310, 485].map((x) => (
          <rect key={x} x={x} y="123" width="7" height="145" fill={shaft} stroke={edge} />
        ))}
        <rect x="395" y="95" width="10" height="182" fill={shaft} stroke={edge} />
        <path
          d="M394 247L338 237V251L394 264Z M406 247L462 257V271L406 264Z"
          fill={steel}
          stroke={edge}
        />
        <Union x={400} y={256} rotate={90} scale={0.78} />
        {repeat(count, (k) => (
          <g
            key={k}
            transform={`translate(${322 + ((k * 97) % 156)} ${surface + 10 + (((k * 43 + 17) % 101) / 101) * (278 - surface)}) rotate(${k * 67})`}
          >
            <path d="M-5 -3L-2 -6H5V2L2 5H-5Z" fill="#f4fcff" stroke="#39718b" />
            <path d="M-5 -3H2L5 -6M2 -3V5" stroke="#88b1bc" fill="none" />
          </g>
        ))}
        <rect x="285" y="105" width="230" height="200" fill={glass} />
      </g>
      <path
        d="M285 105V254Q285 304 400 304T515 254V105"
        fill="none"
        stroke={edge}
        strokeWidth="2"
      />
      <path d="M278 98Q286 66 400 66T522 98Z" fill={steel} stroke={edge} />
      <Flange x={400} y={103} rotate={90} h={276} />
      <Motor x={400} y={36} rotate={-90} scale={0.72} />
      <rect x="347" y="55" width="6" height="193" rx="3" fill={shaft} stroke={edge} />
      <Union x={350} y={77} rotate={90} scale={0.8} gold />
      <path d="M350 55V41H184" stroke={edge} strokeWidth="3" fill="none" />
      <Display x={108} y={44} width={158} label="TT · LIQUOR" value={val(s.t, '°C')} />
      {evap ? (
        <>
          <Pipe d="M467 77V36H761" w={15} color="#839da8" rate={i.E / 70} />
          <Arrow x={739} y={36} color="white" />
          <Readout x={768} y={68} align="end" label="VAPOR REMOVED" value={val(s.removed, 'g')} />
        </>
      ) : (
        <Union x={466} y={70} rotate={90} gold />
      )}
      <Display x={684} y={163} label="SOLID KCl" value={val(s.solid, 'g')} width={158} />
      <Readout x={765} y={229} align="end" label="MOTHER LIQUOR" value={val(s.liquor, 'g')} />
      <Pipe d="M400 303V340H739" color="#a8b5bc" w={14} />
      <Valve x={640} y={340} scale={0.78} />
      <Union x={739} y={340} scale={0.7} />
      <text x="752" y="368" textAnchor="end">
        Sample · closed
      </text>
    </Bench>
  );
}
