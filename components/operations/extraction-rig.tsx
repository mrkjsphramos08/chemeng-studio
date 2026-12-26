import { Bench, Pipe } from '../lab-shared/viz/bench';
import {
  Arrow,
  Bolt,
  Display,
  Motor,
  Readout,
  Rail,
  Stand,
  Union,
  Valve,
  edge,
  glass,
  steel,
  shaft,
  blue,
  brass,
  water,
  ink,
  muted,
} from '../lab-shared/viz/apparatus';
import { repeat, type RigProps } from './hardware';
import { val } from '@/lib/operations/model';
const ratio = (v: number) => val(v, 'g/kg');
const organic = '#bd7a2c';

export function ExtractionRig({ i, r, s, exp }: RigProps) {
  const many = exp.id === 'crosscurrent';
  return (
    <Bench
      height={many ? 425 : 336}
      label="Mixer feeds a baffled gravity settler. Extract exits above raffinate in this illustration."
      readings={{
        Stage: String(s.stage),
        Solvent: val(s.solvent, 'kg'),
        Raffinate: ratio(s.x),
        Extract: s.solvent ? ratio(s.y) : 'No solvent',
      }}
    >
      <Rail x={195} y={282} w={406} />
      {[232, 556].map((x) => (
        <Stand key={x} x={x} y={220} base={282} width={47} />
      ))}
      <Pipe d="M20 155H207" w={13} rate={0.6} />
      <Arrow x={53} y={155} color="white" />
      <Valve x={145} y={155} scale={0.57} />
      <Pipe d="M20 72H228V107" w={12} color={organic} rate={s.solvent / i.F} />
      {s.solvent > 0 && <Arrow x={53} y={72} color="white" />}
      <Readout
        x={20}
        y={22}
        label={many ? 'FRESH SOLVENT' : 'SOLVENT'}
        value={val(s.solvent, 'kg')}
        color={brass}
      />
      <Readout x={20} y={104} label="FEED" value={ratio(s.start)} color={blue} />
      <Display x={103} y={235} label={`STAGE ${s.stage} · NET`} value={val(s.transfer, 'g')} />
      <rect
        x="200"
        y="97"
        width="396"
        height="148"
        rx="12"
        fill="#dcebee"
        stroke={edge}
        strokeWidth="2"
      />
      <path d="M204 126H592V229Q592 241 580 241H216Q204 241 204 229Z" fill={water} />
      {s.solvent > 0 && (
        <g>
          <rect x="204" y="126" width="147" height="109" fill="#a4bab3" />
          {repeat(43, (j) => (
            <circle
              key={j}
              cx={211 + ((j * 37) % 132)}
              cy={133 + ((j * 29) % 97)}
              r={1 + (j % 3)}
              fill={j % 2 ? blue : '#f3c57a'}
            />
          ))}
          <path d="M351 125H590V174H351Z" fill="#ecc681" />
          <path d="M351 174H590" stroke={organic} strokeWidth="2" />
          {repeat(17, (j) => (
            <circle
              key={j}
              cx={366 + j * 7}
              cy={175 + (j % 2 ? 1 : -1) * (2 + (17 - j) * ((j % 3) + 1))}
              r={1.5 + (j % 3)}
              fill={j % 2 ? '#ecc681' : blue}
            />
          ))}
        </g>
      )}
      <rect x="272" y="65" width="8" height="142" fill={shaft} stroke={edge} />
      <Motor x={276} y={46} rotate={-90} scale={0.76} />
      <path
        d="M227 188L269 194V208L227 202Z M284 194L326 188V202L284 208Z"
        fill={steel}
        stroke={edge}
      />
      <Union x={276} y={201} rotate={90} scale={0.75} />
      <rect x="345" y="100" width="9" height="60" fill={shaft} stroke={edge} />
      <rect x="345" y="185" width="9" height="59" fill={shaft} stroke={edge} />
      <Arrow x={350} y={172} scale={0.8} color={edge} />
      <rect x="202" y="100" width="392" height="142" fill={glass} />
      {[95, 243].map((y) => (
        <g key={y}>
          <rect x="193" y={y - 6} width="410" height="12" rx="2" fill={steel} stroke={edge} />
          {repeat(11, (k) => (
            <Bolt key={k} x={202 + 39 * k} y={y} scale={0.75} />
          ))}
        </g>
      ))}
      <text x="237" y="116" textAnchor="middle" fill={edge}>
        Mix
      </text>
      <text x="470" y="116" textAnchor="middle" fill={edge}>
        Gravity separation
      </text>
      {s.solvent > 0 && (
        <text x="540" y="167" textAnchor="middle" fill={edge} fontSize="11">
          Interface
        </text>
      )}
      <Pipe d="M591 143H777" color={organic} rate={s.solvent / i.F} w={12} />
      <Pipe d="M591 218H777" rate={0.6} w={12} />
      <Valve x={645} y={218} scale={0.58} />
      {[143, 218].map((y) => (
        <g key={y}>
          {(s.solvent > 0 || y === 218) && <Arrow x={746} y={y} color="white" />}
          <Union x={607} y={y} scale={0.66} />
        </g>
      ))}
      <Readout
        x={779}
        y={93}
        align="end"
        label="EXTRACT"
        value={s.solvent ? ratio(s.y) : 'No solvent'}
        color={brass}
      />
      <Readout x={779} y={249} align="end" label="RAFFINATE" value={ratio(s.x)} color={blue} />
      <Display x={467} y={47} width={176} label="CUMULATIVE" value={val(s.recovery, '%')} />
      {many && (
        <g>
          <text x="23" y="340" fill={muted} fontSize="11">
            SOLVENT ↓
          </text>
          <text x="23" y="378">
            Feed →
          </text>
          <text x="775" y="378" textAnchor="end">
            → Raffinate
          </text>
          <text x="775" y="410" textAnchor="end" fontSize="11" fill={muted}>
            ↓ EXTRACTS
          </text>
          <Pipe d="M105 373H665" w={7} rate={0.55} />
          {repeat(i.N, (k) => {
            const stage = r.sample(k / (i.N - 1)),
              x = 105 + ((k + 0.5) * 560) / i.N;
            return (
              <g key={k} transform={`translate(${x} 373)`}>
                <text y="-37" textAnchor="middle">
                  {val(stage.solvent, 'kg')}
                </text>
                <Arrow y={-24} x={0} rotate={90} color={organic} scale={0.7} />
                <rect
                  x="-37"
                  y="-15"
                  width="74"
                  height="30"
                  rx="3"
                  stroke={stage.stage === s.stage ? ink : muted}
                  strokeWidth={s.stage === stage.stage ? 3 : 1}
                  fill={steel}
                />
                <rect
                  x="-30"
                  y="-10"
                  width="60"
                  height="20"
                  rx="2"
                  fill={stage.stage === s.stage ? '#0b706a' : edge}
                />
                <text y="5" fill="white" textAnchor="middle">
                  MS {k + 1}
                </text>
                <Arrow x={0} y={29} rotate={90} scale={0.8} color={organic} />
                <Arrow x={47} y={0} scale={0.56} color="white" />
              </g>
            );
          })}
        </g>
      )}
    </Bench>
  );
}

// Barycentric positions from material balances only. No phase envelope or tie lines.
export function MixingDiagram({ i }: { i: RigProps['i'] }) {
  const solvent = i.N ? (i.S / i.N) * (1 + i.bias / 100) : i.S;
  const feedSolute = (i.F * i.X) / 1000,
    solventSolute = (solvent * (i.Y ?? 0)) / 1000;
  function point(a: number, b: number, c: number) {
    return [(60 * a + 420 * b + 240 * c) / (a + b + c), 228 - (205 * c) / (a + b + c)];
  }
  const [x, y] = point(i.F, solvent, feedSolute + solventSolute);
  const [fx, fy] = point(i.F, 0, feedSolute),
    [sx, sy] = point(0, solvent, solventSolute);
  return (
    <figure className="mt-5">
      <figcaption>Conceptual ternary view · first contact</figcaption>
      <svg
        viewBox="0 0 480 265"
        className="w-full max-w-lg"
        role="img"
        aria-label="Mass fraction triangle with mixing point on the line joining feed and incoming solvent. No phase equilibrium data."
      >
        <path d="M60 228L240 23L420 228Z" stroke={ink} fill="none" />
        {repeat(4, (k) => {
          const f = (k + 1) / 5;
          return (
            <path
              key={k}
              d={`M${point(f, 0, 1 - f)}L${point(f, 1 - f, 0)}M${point(0, f, 1 - f)}L${point(1 - f, f, 0)}M${point(1 - f, 0, f)}L${point(0, 1 - f, f)}`}
              fill="none"
              stroke={muted}
              opacity=".32"
            />
          );
        })}
        <path d={`M${fx} ${fy}L${sx} ${sy}`} stroke="var(--lab-accent)" strokeWidth="3" />
        <circle cx={x} cy={y} r="6" fill="var(--study-secondary)" />
        <g textAnchor="middle" fontSize="14" fill={ink}>
          <text x="240" y="16">
            Solute
          </text>
          <text x="62" y="252">
            Feed carrier
          </text>
          <text x="415" y="252">
            Solvent
          </text>
          <text x={x} y={y - 12}>
            M
          </text>
        </g>
      </svg>
      <p>
        M contains{' '}
        {val(
          (100 * (feedSolute + solventSolute)) / (i.F + solvent + feedSolute + solventSolute),
          'wt %',
        )}{' '}
        solute. Because both streams are dilute, the mixing line lies near the base. The grid marks
        20% mass intervals. It provides no phase boundary or tie lines.
      </p>
    </figure>
  );
}
