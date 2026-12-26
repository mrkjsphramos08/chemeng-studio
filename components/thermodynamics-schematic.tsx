'use client';

import type { PureFluidPVTResults, BinaryVLEResults } from '@/lib/thermodynamics';
import { phaseSplit } from '@/lib/thermodynamics-experiment';
import { pistonHeights } from '@/lib/bench';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import { Bench, NoSample, Notes } from './lab-shared/viz/bench';
import {
  Bolt,
  Display,
  Leader,
  Rail,
  Readout,
  Stand,
  Union,
  Valve,
  blue,
  brass,
  glass,
  muted,
  shaft,
  steel,
  edge,
  enamel,
  mono,
  water,
} from './lab-shared/viz/apparatus';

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
  const top = 283 - height;
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="-57" y="87" width="114" height="196" fill="#e3eaee" stroke={edge} />
      <rect x="-57" y={top} width="114" height={height} fill={color} opacity=".49" />
      <rect x="-12" y="48" width="24" height={top - 58} fill={shaft} stroke={edge} />
      <path d="M-48 38H48V45Q45 52 5 52H-5Q-45 52 -48 45Z" fill={steel} stroke={edge} />
      <rect x="-8" y="33" width="16" height="7" fill={steel} stroke={edge} />
      <rect x="-21" y="57" width="42" height="18" fill={shaft} stroke={edge} />
      <rect x="-24" y="64" width="48" height="6" fill={steel} stroke={edge} />
      <g transform={`translate(0 ${top})`}>
        <path d="M-56 -22H-21L-15 -28H15L21 -22H56V0H-56Z" stroke={edge} fill={steel} />
        <path d="M-57 -6H57M-57 -16H57" stroke="#20313b" strokeWidth="3" />
        <path d="M-56 -1H56" stroke={edge} strokeWidth="2" />
      </g>
      <rect x="-57" y="87" width="114" height="196" fill={glass} />
      {[-1, 1].map((sign) => (
        <g key={sign} transform={`scale(${sign} 1)`}>
          <rect x="57" y="81" width="10" height="210" fill="url(#section)" stroke={edge} />
          <rect x="75" y="65" width="7" height="244" fill={shaft} stroke={edge} />
          {[65, 301].map((y) => (
            <rect key={y} x="72" y={y} width="13" height="8" fill={steel} stroke={edge} />
          ))}
        </g>
      ))}
      {[73, 283].map((y) => (
        <g key={y}>
          <rect x="-89" y={y} width="178" height="18" fill={steel} stroke={edge} />
          <path d={`M-88 ${y + 13}H88`} stroke={edge} />
          {[-61, 61].map((cx) => (
            <Bolt key={cx} x={cx} y={y + 7} scale={0.8} />
          ))}
        </g>
      ))}
      <rect x="-68" y="301" width="136" height="11" fill={enamel} stroke={edge} />
      {Array.from({ length: 21 }, (_, k) => (
        <path
          key={k}
          d={`M-56 ${283 - k * 8.5}h${k % 5 ? 6 : 13}`}
          stroke={edge}
          strokeWidth=".95"
        />
      ))}
      <path d={`M68 ${top}l12 -5v10Z`} fill={color} />
      <text y="21" textAnchor="middle" letterSpacing="1.2" fontSize="12" fill={muted}>
        {label}
      </text>
      <text y="362" textAnchor="middle" fontFamily={mono} fontSize="17">
        {volume.toPrecision(4)} L/mol
      </text>
    </g>
  );
}

export function PureFluidPVTSchematic({ results: r }: { results: PureFluidPVTResults }) {
  if (!r.isValid) return <NoSample />;
  const [ideal, pr] = pistonHeights(r.idealMolarVolume_L_mol, r.prMolarVolume_L_mol, 170);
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
        height={382}
        label={`Equal amounts at ${r.temperature_K} K, ${r.pressure_bar} bar. Volume ratio ${r.compressibilityFactor_Z.toFixed(4)}.`}
      >
        <Rail x={47} y={312} w={706} />
        <path
          d="M252 291H286Q298 291 298 279V80Q298 68 310 68H490Q502 68 502 80V279Q502 291 514 291H548"
          fill="none"
          stroke={edge}
          strokeWidth="5"
        />
        <path
          d="M252 290H286Q297 290 297 279V80Q297 67 310 67H490Q503 67 503 80V279Q503 290 514 290H548"
          fill="none"
          stroke="#c7d5dd"
          strokeWidth="1.8"
        />
        {[267, 533].map((x) => (
          <Union key={x} x={x} y={291} scale={0.67} gold />
        ))}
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
        <Display
          x={400}
          y={68}
          width={166}
          label="PRESSURE"
          value={r.pressure_bar.toFixed(2) + ' bar'}
        />
        <g textAnchor="middle">
          <text x="400" y="126" fontFamily={mono}>
            {r.temperature_K.toFixed(1)} K
          </text>
          <text x="400" y="149" fill={muted}>
            {r.moles_n} mol per cell
          </text>
          <Readout
            x={400}
            y={193}
            align="middle"
            label="VOLUME RATIO"
            value={'Z ' + r.compressibilityFactor_Z.toFixed(4)}
          />
          <text x="400" y="251" fill={muted}>
            Volume deviation
          </text>
          <text x="400" y="278" fontFamily={mono} fontSize="20">
            {r.volumeDeviationPercent.toFixed(2)}%
          </text>
        </g>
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
        The selected cubic root gives v/b = {r.covolumeRatio_v_over_b.toFixed(3)}. Multiple real
        roots can occur. Selecting a branch alone does not establish phase stability.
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
          'Liquid · xA':
            beta === null ? 'Unknown' : liquid ? (r.tieLineLiquid_xA ?? r.xA).toFixed(3) : 'Absent',
          'Vapor · yA':
            beta === null ? 'Unknown' : vapor ? (r.tieLineVapor_yA ?? r.xA).toFixed(3) : 'Absent',
          'Liquid · L/F': beta === null ? 'Unknown' : pct(1 - beta),
          'Vapor · V/F': beta === null ? 'Unknown' : pct(beta),
        }}
        height={370}
        label={`At ${r.systemPressure_kPa} kPa, vapor mole fraction ${beta === null ? 'undetermined' : beta.toFixed(3)}`}
      >
        <defs>
          <clipPath id="cell">
            <circle cx="224" cy="198" r="91" />
          </clipPath>
        </defs>
        <Rail x={73} y={327} w={302} />
        {[150, 298].map((x) => (
          <Stand key={x} x={x} y={255} base={327} />
        ))}
        <path d="M224 101V50Q224 36 238 36H459" fill="none" stroke={edge} strokeWidth="9" />
        <path d="M222 101V50Q222 34 238 34H459" fill="none" stroke="#c5d6db" strokeWidth="4" />
        <Union x={224} y={64} rotate={90} gold scale={0.83} />
        <Union x={392} y={36} scale={0.8} />
        <Display
          x={532}
          y={39}
          width={164}
          label="CELL PRESSURE"
          value={r.systemPressure_kPa.toFixed(2) + ' kPa'}
        />
        {[137, 259].map((y, j) => (
          <g key={y}>
            <rect x="32" y={y - 6} width="113" height="12" fill={steel} stroke={edge} />
            <Union x={111} y={y} scale={0.8} />
            <Valve x={67} y={y} scale={0.66} />
            <rect x="26" y={y - 9} width="9" height="18" fill={enamel} />
            <text x="65" y={y + 29} textAnchor="middle" fill={muted} fontSize="11">
              {j ? 'Lower port' : 'Upper port'}
            </text>
          </g>
        ))}
        <g transform="translate(224 198)">
          <circle r="123" fill={steel} stroke={edge} />
          <circle r="119" fill={shaft} stroke={edge} />
          <circle r="100" fill={enamel} stroke={edge} />
          <circle r="95" fill={steel} stroke={edge} />
          {Array.from({ length: 16 }, (_, k) => (
            <g key={k} transform={`rotate(${22.5 * k + 11.25})`}>
              <Bolt x={0} y={-109} scale={1.69} />
            </g>
          ))}
        </g>
        <g clipPath="url(#cell)">
          <rect
            x="133"
            y="107"
            width="182"
            height="182"
            fill={beta === null ? '#e0e8eb' : vapor ? '#f0e6cf' : water}
          />
          {beta !== null && vapor && liquid && (
            <>
              <rect x="133" y="198" width="182" height="91" fill={water} />
              <ellipse cx="224" cy="198" rx="91" ry="6" fill="#a4d4de" stroke={blue} />
              <path d="M142 197Q224 188 306 197" stroke="white" fill="none" strokeWidth="1.4" />
            </>
          )}
          <rect x="133" y="107" width="182" height="182" fill={glass} />
        </g>
        <circle cx="224" cy="198" r="91" fill="none" stroke={edge} strokeWidth="2" />
        {beta === null ? (
          <text x="224" y="202" textAnchor="middle" fill={edge}>
            Split unknown
          </text>
        ) : (
          <>
            {vapor && <Leader x={273} y={liquid ? 151 : 193} toX={413} toY={115} />}
            {liquid && <Leader x={273} y={vapor ? 241 : 203} toX={413} toY={197} />}
          </>
        )}
        <Readout
          x={429}
          y={105}
          label="VAPOR"
          value={
            beta === null
              ? 'Undetermined'
              : vapor
                ? 'yA ' + (r.tieLineVapor_yA ?? r.xA).toFixed(3)
                : 'Absent'
          }
          color={brass}
        />
        <Readout
          x={429}
          y={187}
          label="LIQUID"
          value={
            beta === null
              ? 'Undetermined'
              : liquid
                ? 'xA ' + (r.tieLineLiquid_xA ?? r.xA).toFixed(3)
                : 'Absent'
          }
          color={blue}
        />
        <g fill={muted} textAnchor="end">
          <text x="759" y="126">
            Dew {r.dewPressureAtComposition_kPa.toFixed(1)} kPa
          </text>
          <text x="759" y="208">
            Bubble {r.bubblePressure_kPa.toFixed(1)} kPa
          </text>
        </g>
        <text x="429" y="267">
          Molar split · zA {r.xA.toFixed(3)}
        </text>
        {beta === null ? (
          <text x="429" y="308">
            No unique lever-rule split
          </text>
        ) : (
          <>
            <rect x="429" y="284" width="330" height="13" fill={brass} />
            <rect x="429" y="284" width={330 * (1 - beta)} height="13" fill={blue} />
            <text x="429" y="324" fontFamily={mono}>
              L/F {pct(1 - beta)}
            </text>
            <text x="759" y="324" textAnchor="end" fontFamily={mono}>
              V/F {pct(beta)}
            </text>
          </>
        )}
      </Bench>
      <Notes>
        {beta === null ? 'Phase amounts are unknown.' : 'Interface height is illustrative.'}{' '}
        {beta === null
          ? 'Coincident compositions cannot determine relative amounts.'
          : 'The bar represents mole fractions. Volumes require phase densities.'}
      </Notes>
    </InstrumentCanvasFrame>
  );
}
