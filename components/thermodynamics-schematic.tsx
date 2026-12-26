'use client';

import type { PureFluidPVTResults, BinaryVLEResults } from '@/lib/thermodynamics';
import { phaseSplit } from '@/lib/thermodynamics-experiment';
import { pistonHeights } from '@/lib/bench';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import {
  Bench,
  Collar,
  NoSample,
  Notes,
  Support,
  Tag,
  blue,
  brass,
  glass,
  muted,
  shaft,
  steel,
} from './lab-shared/viz/bench';

function Cylinder({
  x,
  height,
  color,
  label,
  volume,
}: {
  x: number;
  height: number;
  color: string;
  label: string;
  volume: number;
}) {
  const top = 254 - height;
  return (
    <g transform={'translate(' + x + ' 0)'}>
      <ellipse cy="274" rx="116" ry="11" fill="url(#bench-shadow)" />
      <text x="0" y="28" textAnchor="middle" letterSpacing="1">
        {label}
      </text>
      <rect
        x="-79"
        y="69"
        width="158"
        height="197"
        rx="8"
        fill="#dfe9ef"
        stroke="#475f71"
        strokeWidth="2"
      />
      <rect x="-70" y={top} width="140" height={height} fill={color} opacity=".83" />
      <rect x="-11" y="45" width="22" height={top - 45} fill={shaft} stroke="#45586a" />
      <rect x="-36" y="42" width="72" height="11" rx="3" fill={steel} stroke="#465c72" />
      <rect x="-71" y={top - 16} width="142" height="16" fill={steel} stroke="#2a425b" />
      <path d={'M-71 ' + (top - 4) + 'h142'} stroke="#2a425b" strokeWidth="3" />
      <rect x="-75" y="69" width="150" height="185" fill={glass} />
      {[-79, 71].map((a) => (
        <rect key={a} x={a} y="62" width="8" height="202" fill={shaft} />
      ))}
      {[68, 263].map((y) => (
        <rect key={y} x="-91" width="182" y={y - 9} height="18" rx="4" fill={steel} stroke="#3f5a72" />
      ))}
      {Array.from({ length: 21 }, (_, i) => (
        <path key={i} d={`M-70 ${254 - i * 7.75}h${i % 5 ? 6 : 14}`} stroke="#28455b" />
      ))}
      <text x="0" y="302" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="16">
        {volume.toPrecision(4)} L/mol
      </text>
    </g>
  );
}

export function PureFluidPVTSchematic({ results: r }: { results: PureFluidPVTResults }) {
  if (!r.isValid) return <NoSample />;
  const [ideal, pr] = pistonHeights(r.idealMolarVolume_L_mol, r.prMolarVolume_L_mol, 155);
  return (
    <InstrumentCanvasFrame
      title={'V-501 · ' + r.fluid.name + ' compression cells'}
      statusLabel={r.regime}
      statusTone={r.isNearCritical || r.rootDiagnosis.hasMultipleValidRoots ? 'warning' : 'neutral'}
      showMotionToggle={false}
      testId="thermo-pvt-schematic-frame"
      exportFilename={'entrolume-thermo-pvt-' + r.fluid.id}
    >
      <Bench
        readings={{
          'Ideal gas': r.idealMolarVolume_L_mol.toPrecision(4) + ' L/mol',
          'Peng–Robinson': r.prMolarVolume_L_mol.toPrecision(4) + ' L/mol',
        }}
        height={322}
        label={`Equal amounts at ${r.temperature_K} K, ${r.pressure_bar} bar. Volume ratio ${r.compressibilityFactor_Z.toFixed(4)}.`}
      >
        <Cylinder
          x={163}
          height={ideal}
          label="IDEAL GAS"
          color={blue}
          volume={r.idealMolarVolume_L_mol}
        />
        <Cylinder
          x={637}
          height={pr}
          label="PENG–ROBINSON"
          color={brass}
          volume={r.prMolarVolume_L_mol}
        />
        <Tag x={400} y={69} label="VOLUME RATIO" value={'Z ' + r.compressibilityFactor_Z.toFixed(4)} />
        <g textAnchor="middle">
          <text x="400" y="136">
            {r.temperature_K.toFixed(1)} K · {r.pressure_bar.toFixed(2)} bar
          </text>
          <text x="400" y="162">
            {r.moles_n} mol per cell
          </text>
          <text x="400" y="209" fill={muted}>
            Volume deviation
          </text>
          <text x="400" y="239" fontFamily="var(--font-mono)" fontSize="21">
            {r.volumeDeviationPercent.toFixed(2)}%
          </text>
        </g>
        <path d={`M242 ${254 - ideal}H286M514 ${254 - pr}H558`} stroke={muted} strokeDasharray="4 2" />
      </Bench>
      <Notes>
        Equal bores and a common linear scale. The larger volume fills the reference span at each
        setting. Heights compare the two models at this state only.
      </Notes>
      <LabModelScopeDisclosure
        badge="Pressure terms"
        summary={
          'Repulsion ' +
          (r.repulsivePressureTerm_Pa / 1e5).toFixed(2) +
          ' bar · attraction −' +
          (r.attractivePressureTerm_Pa / 1e5).toFixed(2) +
          ' bar'
        }
      >
        The selected cubic root gives v/b = {r.covolumeRatio_v_over_b.toFixed(3)}. Multiple real roots
        can occur. Selecting a branch alone does not establish phase stability.
      </LabModelScopeDisclosure>
    </InstrumentCanvasFrame>
  );
}

export function BinaryVLESchematic({ results: r }: { results: BinaryVLEResults }) {
  if (!r.isValid) return <NoSample />;
  const beta = phaseSplit(r);
  const vapor = beta !== 0,
    liquid = beta !== 1;
  const pct = (v: number) => (100 * v).toFixed(1) + '%';
  return (
    <InstrumentCanvasFrame
      title="V-502 · Binary equilibrium cell"
      statusLabel={beta === null ? 'Split indeterminate' : r.phaseStateAtSystemPressure}
      statusTone={beta === null ? 'warning' : 'neutral'}
      showMotionToggle={false}
      testId="thermo-vle-schematic-frame"
      exportFilename="entrolume-thermo-binary-vle-cell"
    >
      <Bench
        readings={{
          'Liquid · L/F': beta === null ? 'Unknown' : pct(1 - beta),
          'Vapor · V/F': beta === null ? 'Unknown' : pct(beta),
        }}
        height={326}
        label={`At ${r.systemPressure_kPa} kPa, vapor mole fraction ${beta === null ? 'undetermined' : beta.toFixed(3)}`}
      >
        <defs>
          <clipPath id="cell">
            <rect x="124" y="65" width="198" height="196" rx="52" />
          </clipPath>
        </defs>
        {[145, 301].map((x) => (
          <Support key={x} x={x} y={210} base={294} />
        ))}
        <rect x="213" y="20" width="20" height="50" fill={shaft} />
        <Collar x={223} y={24} h={56} rotate={90} />
        <rect x="117" y="57" width="212" height="211" rx="59" fill={shaft} stroke="#395069" />
        <g clipPath="url(#cell)">
          <rect x="124" y="65" width="198" height="196" fill={vapor ? '#f8dba4' : '#4bafcd'} />
          {liquid && vapor && (
            <>
              <rect x="124" y="166" width="198" height="100" fill="#4bafcd" />
              <ellipse cx="223" cy="166" rx="99" ry="8" fill="#87cada" stroke={blue} />
            </>
          )}
          <rect x="124" y="65" width="198" height="196" fill={glass} />
        </g>
        <g textAnchor="middle" fill="#13334c" fontSize="15">
          {vapor && (
            <text x="223" y={liquid ? 121 : 167}>
              Vapor
            </text>
          )}
          {liquid && (
            <text x="223" y={vapor ? 215 : 167}>
              Liquid
            </text>
          )}
        </g>
        <Tag x={560} y={45} label="SYSTEM PRESSURE" value={r.systemPressure_kPa.toFixed(2) + ' kPa'} />
        <Tag
          x={462}
          y={122}
          label="LIQUID"
          value={liquid ? 'xA ' + (r.tieLineLiquid_xA ?? r.xA).toFixed(3) : 'Absent'}
          color={blue}
        />
        <Tag
          x={657}
          y={122}
          label="VAPOR"
          value={vapor ? 'yA ' + (r.tieLineVapor_yA ?? r.xA).toFixed(3) : 'Absent'}
          color={brass}
        />
        <text x="560" y="191" textAnchor="middle">
          Molar split · zA {r.xA.toFixed(3)}
        </text>
        {beta === null ? (
          <text x="560" y="239" textAnchor="middle">
            No unique lever-rule split
          </text>
        ) : (
          <>
            <rect x="383" y="210" width="354" height="19" fill={brass} />
            <rect x="383" y="210" width={354 * (1 - beta)} height="19" fill={blue} />
            <text x="383" y="256">
              L/F {pct(1 - beta)}
            </text>
            <text x="737" y="256" textAnchor="end">
              V/F {pct(beta)}
            </text>
          </>
        )}
        <text x="560" y="298" textAnchor="middle">
          Dew {r.dewPressureAtComposition_kPa.toFixed(1)} · Bubble {r.bubblePressure_kPa.toFixed(1)} kPa
        </text>
      </Bench>
      <Notes>
        The cell shows which phases are present. Interface height is illustrative.{' '}
        {beta === null
          ? 'Coincident compositions cannot determine relative amounts.'
          : 'The bar represents mole fractions. Volumes require phase densities.'}
      </Notes>
    </InstrumentCanvasFrame>
  );
}
