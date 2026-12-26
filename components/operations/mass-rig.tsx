import { fmt } from '@/lib/study/model';
import { Bench, Pipe, Probe, Gradient } from '../lab-shared/viz/bench';
import {
  Arrow,
  Display,
  Flange,
  Leader,
  Rail,
  Readout,
  Stand,
  Union,
  Valve,
  blue,
  brass,
  edge,
  glass,
  green,
  steel,
  water,
} from '../lab-shared/viz/apparatus';
import { Mesh, Receiver, Tower, repeat, type RigProps } from './hardware';

export function MassRig({ i, s, r, fraction, move, exp }: RigProps) {
  if (exp.id === 'diffusion') {
    const color = (c: number) => 'hsl(189 57% ' + (94 - c * 0.31) + '%)';
    return (
      <Bench
        label={exp.title}
        readings={{ 'Left face': i.left + ' mol/m³', 'Right face': i.right + ' mol/m³' }}
      >
        <defs>
          <Gradient id="film" colors={[color(i.left), color(i.right)]} />
        </defs>
        <Rail x={83} y={277} w={634} />
        <rect x="228" y="123" width="344" height="76" fill="url(#film)" stroke={edge} />
        <rect x="228" y="123" width="344" height="76" fill="url(#sleeve)" />
        {[150, 650].map((x, k) => (
          <g key={x}>
            <Stand x={x} y={204} base={277} />
            <Readout
              x={x}
              y={33}
              align="middle"
              label={k ? 'RIGHT FACE' : 'LEFT FACE'}
              value={fmt(k ? i.right : i.left) + ' mol/m³'}
              color={blue}
            />
            <rect
              x={x - 76}
              y="91"
              width="152"
              height="143"
              rx="18"
              stroke={edge}
              fill={color(k ? i.right : i.left)}
            />
            <rect x={x - 76} y="91" width="152" height="143" rx="18" fill={glass} stroke={edge} />
            {[84, 224].map((y) => (
              <rect key={y} x={x - 81} y={y} width="162" height="16" fill={steel} stroke={edge} rx="4" />
            ))}
            <Flange x={k ? 559 : 241} y={161} h={116} />
            <path
              d={'M' + (k ? 540 : 260) + ' 122v78'}
              stroke={edge}
              strokeDasharray="2 2"
              strokeWidth="4"
            />
          </g>
        ))}
        <Display x={400} y={47} width={170} label="VIRTUAL PROBE" value={fmt(s.C) + ' mol/m³'} />
        <path d={'M400 76V85H' + (260 + 280 * fraction) + 'V104'} fill="none" stroke={edge} />
        {!!s.flux &&
          repeat(5, (k) => (
            <Arrow key={k} x={288 + k * 56} y={160} rotate={s.flux > 0 ? 0 : 180} color="#103b54" />
          ))}
        <Probe
          x={260}
          y={123}
          w={280}
          h={76}
          fraction={fraction}
          onChange={(v) => move(Math.round(100 * v))}
        />
        <path d="M260 228v9m0 -4H540m0 -5v9" stroke={edge} />
        <text x="400" y="255" textAnchor="middle">
          {fmt(i.length)} mm · diffusion path
        </text>
      </Bench>
    );
  }
  const y = 91 + 142 * fraction;
  return (
    <Bench
      label={exp.title}
      height={352}
      readings={{
        'Gas out': fmt(r.outputs.outY),
        'Liquid out': fmt(r.outputs.outX),
        'Gas feed': fmt(i.y),
        'Lean feed': fmt(i.x),
      }}
    >
      <defs>
        <pattern id="rings" width="36" height="29" patternUnits="userSpaceOnUse">
          {[0, 1, 2, 3].map((k) => (
            <g
              key={k}
              transform={
                'translate(' +
                (9 + 18 * (k % 2)) +
                ' ' +
                (7 + 14 * Math.floor(k / 2)) +
                ') rotate(' +
                [26, -32, -18, 39][k] +
                ')'
              }
              stroke={edge}
              strokeWidth=".8"
            >
              <rect x="-6" y="-5" width="12" height="10" fill={steel} />
              <ellipse cx="5" cy="0" rx="3" ry="5" fill="#405c6c" stroke="#d5ebf0" strokeWidth="1.4" />
            </g>
          ))}
        </pattern>
      </defs>
      <Tower>
        <rect x="330" y="91" width="140" height="142" fill="url(#rings)" />
        <path d="M328 257Q371 251 398 257T472 257V272H328Z" fill={water} />
        <Mesh y={233} />
        <Mesh y={78} />
        {repeat(6, (k) => (
          <path
            key={k}
            d={'M' + (341 + k * 23) + ' 86v141'}
            stroke="#159cad"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        ))}
      </Tower>
      <Pipe d="M399 23V11H56" color={brass} w={12} rate={i.G / 3} />
      <Pipe d="M48 256H326" w={14} color={brass} rate={i.G / 3} />
      <Pipe d="M750 69H400V78" w={12} color={blue} rate={i.L / 8} />
      <Pipe d="M474 263H659V274" w={11} rate={0.9} />
      <g transform="translate(230.65 118.65) scale(.65)">
        <Receiver x={659} />
      </g>
      <Union x={481} y={263} scale={0.8} />
      {[174, 215].map((port) => (
        <g key={port}>
          <Pipe d={'M470 ' + port + 'h55'} w={6} color={blue} />
          <Union x={482} y={port} scale={0.65} gold />
          <Union x={522} y={port} scale={0.65} />
        </g>
      ))}
      <text x={573} y={218} textAnchor="middle" fontSize={11}>
        Sample port
      </text>
      <Valve x={572} y={69} scale={0.77} />
      <Valve x={224} y={256} scale={0.85} />
      <Union x={317} y={256} />
      <Union x={483} y={69} />
      <Arrow x={74} y={234} color={brass} />
      <Arrow x={716} y={88} rotate={180} color={blue} />
      <Readout x={53} y={40} label="GAS OUT · y" value={fmt(r.outputs.outY)} color={brass} />
      <Readout x={50} y={293} label="GAS FEED · y" value={fmt(i.y)} color={brass} />
      <Readout x={749} y={24} label="LIQUID IN · x" value={fmt(i.x)} align="end" color={blue} />
      <Readout
        x={750}
        y={167}
        label="LIQUID OUT · x"
        value={fmt(r.outputs.outX)}
        align="end"
        color={blue}
      />
      <Leader x={145} y={248} toX={145} toY={175} />
      <Display x={145} y={146} width={172} label="FI-71 · GAS" value={fmt(i.G) + ' mol/(m² s)'} />
      <Leader x={615} y={75} toX={615} toY={96} />
      <Display x={615} y={125} width={176} label="FI-72 · LIQUID" value={fmt(i.L) + ' mol/(m² s)'} />
      <path d={'M320 ' + y + 'H480'} stroke="white" strokeWidth="4" />
      <path d={'M320 ' + y + 'H480'} stroke={green} strokeWidth="2" />
      <Arrow x={276} y={144} rotate={-90} color={brass} scale={1.5} />
      <Arrow x={494} y={144} rotate={90} color={blue} scale={1.5} />
      <rect
        x={326}
        y={91}
        width={148}
        height={142}
        fill="transparent"
        cursor="crosshair"
        onPointerDown={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          move(Math.round((100 * (e.clientY - b.top)) / b.height));
        }}
      />
    </Bench>
  );
}
