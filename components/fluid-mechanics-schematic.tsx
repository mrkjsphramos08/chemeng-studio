'use client';

import { useState } from 'react';
import type { FluidMechanicsInputs, FluidMechanicsResults } from '@/lib/fluid-mechanics';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import {
  Bench,
  Collar,
  NoSample,
  Notes,
  Pipe,
  Support,
  Tag,
  blue,
  brass,
  green,
  glass,
  shaft,
  steel,
} from './lab-shared/viz/bench';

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
  const y = 178 - rise;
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
        height={310}
      >
        <Support x={208} y={220} width={100} base={269} />
        <Support x={488} y={180} width={58} base={269} />
        <Support x={614} y={180} width={58} base={269} />
        <rect
          x="28"
          y="106"
          width="96"
          height="160"
          rx="9"
          fill="#89c9ec"
          stroke="#43677c"
          strokeWidth="2"
        />
        <rect x="30" y="108" width="92" height="27" fill="#e1ebf0" />
        <ellipse cx="76" cy="135" rx="46" ry="6" fill="#a8dff1" stroke={blue} />
        <rect x="28" y="106" width="96" height="160" rx="9" fill={glass} />
        <rect x="24" y="100" width="104" height="10" rx="3" fill={steel} />
        <rect x="24" y="258" width="104" height="13" rx="3" fill={steel} />
        <Tag x={78} y={53} label="SUPPLY" value={i.flowRate_L_s.toFixed(2) + ' L/s'} color={blue} />
        <Pipe d="M123 210H199" rate={rate} />
        <Pipe
          d={rise ? `M208 178H665Q678 178 678 165V${y + 13}Q678 ${y} 691 ${y}H775` : 'M208 178H775'}
          w={24}
          rate={rate}
        />
        <Collar x={145} y={210} h={34} />
        <Collar x={275} y={178} h={44} />
        <g transform="translate(208 208)">
          <circle r="43" fill={shaft} stroke="#324b65" strokeWidth="2" />
          <circle r="34" fill="#183d57" stroke="#e1ebf1" strokeWidth="2" />
          {Array.from({ length: 8 }, (_, n) => (
            <g key={n} transform={'rotate(' + n * 45 + ')'}>
              <circle cy="-38" r="2.6" fill="#394454" />
              <path d="M0 -6Q-9 -19 0 -30" stroke="#8dd3ef" strokeWidth="4" fill="none" />
            </g>
          ))}
          <circle r="10" fill={steel} stroke="#394454" />
        </g>
        <Tag x={221} y={102} label="PUMP SHAFT" value={r.shaftPower_kW.toPrecision(3) + ' kW'} />
        <path d="M221 131V163" stroke="#70869c" strokeDasharray="4 3" />
        <g transform="translate(353 178)" onClick={() => setSelected(1)} cursor="pointer">
          <rect x="-6" y="-58" width="12" height="50" fill={shaft} />
          <rect x="-27" y="-60" width="54" height="10" rx="4" fill="#475869" />
          <path d="M-27 -22L27 22V-22L-27 22Z" fill={steel} stroke="#324b65" strokeWidth="2" />
          <circle r="7" fill="#526577" />
        </g>
        <Tag x={352} y={75} label="FITTINGS" value={'ΣK ' + i.minorLossK.toFixed(2)} color={brass} />
        <g onClick={() => setSelected(0)} cursor="pointer">
          <rect x="435" y="137" width="216" height="82" rx="4" fill={steel} stroke="#253e55" />
          <rect x="438" y="145" width="210" height="66" fill="#d1ebf7" />
          {profile ? (
            [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((a) => {
              const len =
                142 * (r.flowRegime === 'Laminar' ? 1 - a * a : Math.pow(1 - Math.abs(a), 1 / 7));
              return (
                <g key={a} transform={`translate(470 ${178 + a * 32})`} fill={blue}>
                  <path d={'M0 0H' + len} stroke={blue} strokeWidth="2" />
                  <path d={`M${len} -4l8 4 -8 4Z`} />
                </g>
              );
            })
          ) : (
            <text x="543" y="182" textAnchor="middle" fill="#164161">
              {rate ? 'Transition region' : 'No flow'}
            </text>
          )}
          <Collar x={437} y={178} h={94} />
          <Collar x={650} y={178} h={94} />
        </g>
        <Tag
          x={542}
          y={74}
          label="MEAN VELOCITY"
          value={r.velocity_m_s.toPrecision(3) + ' m/s'}
          color={blue}
        />
        <g onClick={() => setSelected(2)} cursor="pointer">
          <path
            d={`M692 178H746M719 178V${y + 16}`}
            stroke={rise ? green : 'none'}
            strokeDasharray="4 3"
          />
          <Tag x={724} y={232} label="RISE" value={i.elevationDiff_m.toFixed(1) + ' m'} color={green} />
        </g>
        <text x="722" y={y - 26} textAnchor="middle">
          Outlet →
        </text>
        <text x="400" y="297" textAnchor="middle">
          L = {i.length_m} m · D = {Number((i.diameter_m * 1000).toFixed(3))} mm · ΔP friction ={' '}
          {r.frictionalPressureLoss_kPa.toPrecision(3)} kPa
        </text>
      </Bench>
      <div className="bench-inspect">
        {parts.map((p, k) => (
          <button
            type="button"
            key={p.label}
            aria-pressed={selected === k}
            onClick={() => setSelected(k)}
            className="flex-1 cursor-pointer min-w-24 text-left border-b-2"
            style={{ borderColor: selected === k ? p.color : 'transparent' }}
          >
            {p.label} · {p.value.toPrecision(3)} m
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
            ' accounts for ' +
            ((100 * parts[selected].value) / h).toFixed(1) +
            '% of pump head. '
          : 'No head required. '}
        {profile ? 'Velocity arrows show the typical regime shape only. ' : ''}The fitting represents
        combined losses. Geometry and reservoir level are illustrative.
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
