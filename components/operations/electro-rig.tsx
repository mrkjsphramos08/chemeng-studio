import { Bench, Pipe, Flow } from '../lab-shared/viz/bench';
import {
  Arrow,
  Display,
  Rail,
  Readout,
  Bolt,
  Union,
  Valve,
  edge,
  steel,
  shaft,
  glass,
  blue,
  red,
  brassMetal,
} from '../lab-shared/viz/apparatus';
import { repeat, type RigProps } from './hardware';
import { val } from '@/lib/operations/model';

export function ElectroRig({ i, s }: RigProps) {
  const rate = s.I / i.A;
  return (
    <Bench
      height={356}
      label="DC supply drives water oxidation at the positive anode. Protons cross to the hydrogen cathode."
      readings={{
        Current: val(s.I, 'A'),
        Cell: val(s.V, 'V'),
        Hydrogen: val(s.H, 'mol/h'),
        Oxygen: val(s.O, 'mol/h'),
      }}
    >
      <Rail x={202} y={311} w={396} />
      <rect
        x="226"
        y="133"
        width="348"
        height="172"
        rx="13"
        fill="#b8dce7"
        stroke={edge}
        strokeWidth={2}
      />
      <path d="M400 135H564V293H400Z" fill="#c6e7da" />
      <Pipe d="M23 252H248" rate={s.water ? rate : 0} w={14} />
      <Valve x={145} y={252} scale={0.6} />
      <Readout x={23} y={191} label="NET WATER" value={val(s.water, 'g/h')} />
      <Display
        x={698}
        y={244}
        width={159}
        label={'STACK · ' + i.N + ' CELLS'}
        value={val(s.P, 'kW')}
      />
      <rect x="254" y="10" width="292" height="72" rx={8} fill={shaft} stroke={edge} />
      <Display x={331} y={46} label="DC · SERIES" value={val(s.I, 'A')} />
      <Display x={469} y={46} label="CELL TAP" value={val(s.V, 'V')} />
      {[-1, 1].map((d) => {
        const an = d < 0,
          x = 400 + d * 27,
          color = an ? red : blue,
          g = an ? s.O : s.H;
        return (
          <g key={d}>
            <Readout
              x={400 + d * 377}
              y={23}
              align={an ? 'start' : 'end'}
              label={an ? 'STACK O₂' : 'STACK H₂'}
              value={val(g, 'mol/h')}
              color={color}
            />
            <Pipe
              d={'M' + (400 + d * 127) + ' 140V109H' + (400 + d * 377)}
              rate={g ? rate : 0}
              w={13}
              color={color}
            />
            {g > 0 && <Arrow x={400 + d * 334} y={109} color="white" rotate={an ? 180 : 0} />}
            <Union x={400 + d * 182} y={109} scale={0.7} />
            <rect
              x={400 + d * 168 - 12}
              y="132"
              width="24"
              height="178"
              fill={steel}
              stroke={edge}
              rx="3"
            />
            {repeat(4, (k) => (
              <Bolt key={k} x={400 + d * 168} y={149 + k * 47} />
            ))}
            <path
              d={'M' + x + ' 145V93H' + (400 + d * 194) + 'V46H' + (400 + d * 145)}
              fill="none"
              stroke={color}
              strokeWidth={5}
              strokeLinejoin="round"
            />
            {s.I > 0 && (
              <text x={400 + d * 201} y="79" textAnchor={an ? 'end' : 'start'}>
                {an ? 'I ←   e⁻ →   +' : '−   I ←   e⁻ →'}
              </text>
            )}
            <rect
              x={x - 10}
              y="129"
              width="20"
              height="167"
              rx="3"
              stroke={edge}
              fill={brassMetal}
            />
            <rect x={x - 9} y="144" width="18" height="152" fill={color} />
            {repeat(19, (k) => (
              <path
                key={k}
                d={'M' + (x - 8) + ' ' + (149 + 8 * k) + 'h16'}
                stroke="#fff"
                opacity=".5"
              />
            ))}
            {g > 0 &&
              repeat(an ? 14 : 28, (k) => (
                <circle
                  key={k}
                  cx={x + d * (20 + ((k * 31) % 79))}
                  cy={153 + ((k * 47) % 130)}
                  r={2 + (k % 3)}
                  stroke={color}
                  fill="white"
                  opacity=".76"
                />
              ))}
            <rect x={an ? 244 : 450} y="141" width="106" height="154" fill={glass} />
            <text x={400 + d * 103} y="350" textAnchor="middle">
              {an ? '+ Anode' : 'Cathode −'}
            </text>
          </g>
        );
      })}
      {[138, 298].map((y) => (
        <g key={y}>
          <rect x="217" y={y - 6} width="366" height="12" rx="3" fill={shaft} stroke={edge} />
          {repeat(11, (k) => (
            <Bolt key={k} x={230 + k * 34} y={y} scale={0.75} />
          ))}
        </g>
      ))}
      <rect x="383" y="144" width="34" height="148" fill="#f2e6b6" stroke={edge} />
      {rate > 0 &&
        repeat(3, (k) => (
          <g key={k} transform={'translate(400 ' + (168 + 48 * k) + ')'}>
            <text textAnchor="middle" fill={edge}>
              H⁺
            </text>
            <Arrow x={0} y={11} color={edge} />
            <Flow d="M-19 11H19" rate={rate} />
          </g>
        ))}
      <text x="400" y="350" textAnchor="middle">
        PEM
      </text>
    </Bench>
  );
}
