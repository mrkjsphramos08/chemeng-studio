'use client';

import { useState } from 'react';
import type { FluidMechanicsInputs, FluidMechanicsResults } from '@/lib/fluid-mechanics';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import { Bench, NoSample, Notes, Pipe, Flow } from './lab-shared/viz/bench';
import {
  Arrow,
  Bolt,
  Display,
  Flange,
  Motor,
  Rail,
  Readout,
  Stand,
  Union,
  Valve,
  blue,
  brass,
  green,
  glass,
  steel,
  shaft,
  water,
  enamel,
  edge,
  mono,
  muted,
} from './lab-shared/viz/apparatus';

export function FluidMechanicsSchematic({
  inputs: i,
  results: r,
}: {
  inputs: FluidMechanicsInputs;
  results: FluidMechanicsResults;
}) {
  const [selected, setSelected] = useState(0);
  if (!r.isValid) return <NoSample />;
  const parts = [
    { label: 'Straight pipe', value: r.majorHeadLoss_m, color: blue },
    { label: 'Fittings', value: r.minorHeadLoss_m, color: brass },
    { label: 'Static rise', value: i.elevationDiff_m, color: green },
  ];
  const rate = r.velocity_m_s / 3;
  const rise = i.elevationDiff_m > 0 ? Math.min(76, 26 + 2 * i.elevationDiff_m) : 0;
  const y = 155 - rise;
  const h = r.requiredPumpHead_m;
  const profile = r.flowRegime === 'Laminar' || r.flowRegime === 'Turbulent';
  return (
    <InstrumentCanvasFrame
      title="P-201 · Hydraulic test bench"
      statusLabel={r.flowRegime + ' · Re ' + Math.round(r.reynoldsNumber).toLocaleString('en-US')}
      statusTone={r.flowRegime === 'Transitional' ? 'warning' : 'neutral'}
      exportFilename="entrolume-fluid-mechanics-schematic"
      testId="fluid-mechanics-schematic-frame"
      showMotionToggle={rate > 0}
    >
      <Bench
        readings={{
          Flow: i.flowRate_L_s + ' L/s',
          'Mean velocity': r.velocity_m_s.toPrecision(3) + ' m/s',
        }}
        label={`Pump head ${h.toFixed(2)} m. ${parts.map((p) => p.label + ' ' + p.value.toFixed(2) + ' m').join(', ')}.`}
        height={356}
      >
        <Rail x={24} y={306} w={752} />
        <Stand x={209} y={263} base={306} width={80} />
        <Stand x={310} y={263} base={306} width={80} />
        {[414, 642].map((x) => (
          <Stand key={x} x={x} y={157} base={306} />
        ))}
        <rect x="30" y="111" width="102" height="191" fill="#deebef" stroke={edge} />
        <rect x="32" y="155" width="98" height="145" fill={water} />
        <ellipse cx="81" cy="155" rx="49" ry="5" fill="#b7dce2" stroke={blue} />
        <rect x="30" y="111" width="102" height="191" fill={glass} />
        {[109, 294].map((a) => (
          <rect key={a} x="25" y={a} width="112" height="12" fill={steel} stroke={edge} />
        ))}
        {Array.from({ length: 14 }, (_, k) => (
          <path key={k} d={`M38 ${133 + 11 * k}h${k % 3 ? 6 : 14}`} stroke={edge} />
        ))}
        <Readout
          x={29}
          y={39}
          label="SUPPLY"
          value={i.flowRate_L_s.toFixed(2) + ' L/s'}
          color={blue}
        />
        <Pipe d="M130 247H210" rate={rate} />
        <Union x={150} y={247} />
        <Motor x={311} y={247} scale={1.14} />
        <rect x="216" y="226" width="44" height="42" fill={steel} stroke={edge} />
        <Pipe
          d={
            rise
              ? `M211 222V174Q211 155 230 155H665Q678 155 678 142V${y + 13}Q678 ${y} 691 ${y}H775`
              : 'M211 222V174Q211 155 230 155H775'
          }
          rate={rate}
        />
        <Union x={211} y={190} rotate={90} scale={1.2} />
        <Union x={750} y={y} scale={1.2} />
        <g transform="translate(210 247)">
          <path d="M-13 -44H14L27 -18H-24Z" fill={enamel} stroke={edge} />
          <circle r="41" fill={enamel} stroke={edge} />
          <circle r="32" fill={steel} stroke={edge} />
          <circle r="28" fill="#1e3b50" />
          {Array.from({ length: 8 }, (_, k) => (
            <g key={k} transform={`rotate(${45 * k})`}>
              <Bolt x={0} y={-36} scale={0.85} />
              <path d="M-3 -7Q-14 -17 0 -27Q-9 -17 2 -7" fill={steel} />
            </g>
          ))}
          <circle r="10" fill={shaft} stroke={edge} />
          <circle r="6" fill={blue} />
        </g>
        <path d="M167 247H207" stroke="#293f50" strokeWidth="12" />
        <path d="M167 247H207" stroke="#76acc0" strokeWidth="8" />
        <Flow d="M166 247H210" rate={rate} />
        <Readout
          x={210}
          y={39}
          align="middle"
          label="SHAFT POWER"
          value={r.shaftPower_kW.toPrecision(3) + ' kW'}
        />
        <path d="M210 79V113L180 143V218" fill="none" stroke={muted} strokeDasharray="3 4" />
        <g cursor="pointer" onClick={() => setSelected(1)}>
          <Readout
            x={335}
            y={39}
            align="middle"
            label="FITTINGS"
            value={'ΣK ' + i.minorLossK.toFixed(2)}
            color={brass}
          />
          <Valve x={335} y={155} />
        </g>
        <g cursor="pointer" onClick={() => setSelected(0)}>
          <rect x="414" y="143" width="228" height="24" fill={water} stroke={edge} />
          <rect x="414" y="143" width="228" height="24" fill="url(#sleeve)" />
          <Flow d="M422 155H634" rate={rate} />
          {[414, 642].map((x) => (
            <Flange key={x} x={x} y={155} h={44} />
          ))}
          {[-1, 1].map((k) => (
            <g key={k} transform={`translate(528 0) scale(${k} 1)`}>
              <path d="M83 144V96Q83 81 68 81H32V61" fill="none" stroke={edge} strokeWidth="4" />
              <path d="M82 144V96Q82 82 68 82H32V61" fill="none" stroke="#9dc5d2" />
              <Union x={83} y={131} rotate={90} gold scale={0.76} />
            </g>
          ))}
          <Display
            x={528}
            y={41}
            width={158}
            label="Δh  /  STRAIGHT"
            value={r.majorHeadLoss_m.toPrecision(3) + ' m'}
          />
          <text x="528" y="113" textAnchor="middle" fontFamily={mono} fontSize={12}>
            {i.length_m} m · Ø {Number((i.diameter_m * 1000).toFixed(3))} mm
          </text>
          <text x="528" y="204" textAnchor="middle">
            Mean {r.velocity_m_s.toPrecision(3)} m/s
          </text>
          <g transform="translate(453 224)">
            <path d="M0 0H150M0 48H150" stroke={muted} strokeWidth="1.4" />
            {profile ? (
              [-0.86, -0.57, -0.29, 0, 0.29, 0.57, 0.86].map((a) => {
                const len =
                  128 * (r.flowRegime === 'Laminar' ? 1 - a * a : Math.pow(1 - Math.abs(a), 1 / 7));
                return (
                  <g key={a} transform={`translate(6 ${24 + a * 24})`}>
                    <path d={'M0 0H' + len} stroke={blue} strokeWidth="1.3" />
                    <path d={`M${len} -3l7 3 -7 3Z`} fill={blue} />
                  </g>
                );
              })
            ) : (
              <text x="75" y="28" textAnchor="middle">
                {rate ? 'Transition region' : 'No flow'}
              </text>
            )}
          </g>
        </g>
        <g onClick={() => setSelected(2)} cursor="pointer">
          <text x="731" y={y - 30} textAnchor="middle">
            Outlet
          </text>
          {rate > 0 && <Arrow x={719} y={y} color="white" />}
          {rise > 0 && (
            <path d={`M693 155H768M731 155V${y + 13}`} stroke={green} strokeDasharray="4 3" />
          )}
          <Readout
            x={722}
            y={220}
            align="middle"
            label="STATIC RISE"
            value={i.elevationDiff_m.toFixed(1) + ' m'}
            color={green}
          />
        </g>
        <text x="400" y="344" textAnchor="middle">
          Total friction loss · pipe and fittings {r.frictionalPressureLoss_kPa.toPrecision(3)} kPa
        </text>
      </Bench>
      <div className="bench-inspect">
        {parts.map((p, k) => (
          <button
            type="button"
            key={p.label}
            aria-pressed={selected === k}
            onClick={() => setSelected(k)}
            className="flex-1 cursor-pointer min-w-0 text-left border-b-2"
            style={{ borderColor: selected === k ? p.color : 'transparent' }}
          >
            {p.label}
            <span className="hidden sm:inline"> · </span>
            <span className="block sm:inline font-mono">{p.value.toPrecision(3)} m</span>
            <span className="block w-full my-1 h-1 rounded bg-slate-200 dark:bg-slate-700">
              <span
                className="block h-full rounded"
                style={{ background: p.color, width: (h ? (p.value / h) * 100 : 0) + '%' }}
              />
            </span>
          </button>
        ))}
      </div>
      <Notes>
        {h
          ? parts[selected].label +
            (selected === 1 ? ' account for ' : ' accounts for ') +
            ((100 * parts[selected].value) / h).toFixed(1) +
            '% of pump head. '
          : 'No head required. '}
        {profile ? 'Velocity arrows show the typical regime shape only. ' : ''}The fitting
        represents combined losses. Geometry and reservoir level are illustrative.
      </Notes>
      <LabModelScopeDisclosure
        badge="Steady pipe flow"
        summary="Equal boundary pressures · constant density"
        id="fm-model-scope"
      >
        Head is the sum of pipe friction, minor losses and static rise. The flow is prescribed. Pump
        curves, valve travel and cavitation are outside the model. Transitional friction uses the
        turbulent reference.
      </LabModelScopeDisclosure>
    </InstrumentCanvasFrame>
  );
}
