'use client';

import type { HeatExchangerInputs, HeatExchangerResults } from '@/lib/heat-exchanger';
import { temperatureColor } from '@/lib/bench';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import {
  Bench,
  Collar,
  Flow,
  Gradient,
  Inspect,
  NoSample,
  Notes,
  Pipe,
  Probe,
  Support,
  Tag,
  blue,
  red,
  steel,
} from './lab-shared/viz/bench';

interface Props {
  inputs: HeatExchangerInputs;
  results: HeatExchangerResults;
  probePos?: number | null;
  onProbeChange?: (pos: number | null) => void;
}

export function HeatExchangerSchematic({ inputs: i, results: r, probePos, onProbeChange }: Props) {
  const pts = r.axialProfile;
  if (!r.isValid || !pts.length) return <NoSample />;
  const sample = Math.round(Math.max(0, Math.min(1, probePos ?? 0.5)) * (pts.length - 1));
  const p = pts[sample];
  const color = (t: number) => temperatureColor(t, i.Tc_in, i.Th_in);
  const pinch = Math.min(r.approachTempHotEnd, r.approachTempColdEnd);
  const temp = (n: number) => n.toFixed(1) + ' °C';
  const hot = i.mh / 3,
    cold = i.mc / 3;
  return (
    <InstrumentCanvasFrame
      title="E-101 · Concentric tube section"
      statusLabel={'Minimum approach ' + pinch.toFixed(1) + ' K'}
      statusTone={pinch < 8 ? 'warning' : 'nominal'}
      testId="heat-exchanger-schematic-frame"
      exportFilename="entrolume-heat-exchanger"
    >
      <Bench
        readings={{
          'Hot · in → out': i.Th_in.toFixed(1) + ' → ' + temp(r.Th_out),
          'Cold · in → out': i.Tc_in.toFixed(1) + ' → ' + temp(r.Tc_out),
        }}
        label={`Hot tube ${temp(i.Th_in)} to ${temp(r.Th_out)}. Cold annulus ${temp(i.Tc_in)} to ${temp(r.Tc_out)} in reverse.`}
        height={304}
      >
        <defs>
          <Gradient id="hot" colors={pts.map((d) => color(d.Th))} />
          <Gradient id="cold" colors={pts.map((d) => color(d.Tc))} />
          <Gradient
            id="scale"
            colors={[0, 0.25, 0.5, 0.75, 1].map((t) => color(i.Tc_in + (i.Th_in - i.Tc_in) * t))}
          />
        </defs>
        <Support x={238} y={188} base={246} width={68} />
        <Support x={562} y={188} base={246} width={68} />
        <Tag x={95} y={48} label="COLD OUT" value={temp(r.Tc_out)} color={blue} />
        <Tag x={705} y={48} label="COLD IN" value={temp(i.Tc_in)} color={blue} />
        <Pipe d="M206 113V58Q206 48 196 48H158" color={color(r.Tc_out)} rate={cold} />
        <Pipe d="M642 48H604Q594 48 594 58V113" color={color(i.Tc_in)} rate={cold} />
        <Collar x={206} y={80} h={35} rotate={90} />
        <Collar x={594} y={80} h={35} rotate={90} />
        <rect x="143" y="96" width="514" height="112" rx="10" fill={steel} stroke="#465b72" />
        <rect x="161" y="105" width="478" height="94" fill="url(#cold)" />
        <path d="M162 108H639M162 194H639" stroke="white" strokeWidth="5" opacity=".28" />
        {[120, 184].map((y) => (
          <Flow key={y} d={'M616 ' + y + 'H184'} rate={cold} />
        ))}
        <rect x="33" y="134" width="734" height="36" fill={steel} stroke="#425365" />
        <rect x="33" y="139" width="128" height="26" fill={color(i.Th_in)} />
        <rect x="161" y="139" width="478" height="26" fill="url(#hot)" />
        <rect x="639" y="139" width="128" height="26" fill={color(r.Th_out)} />
        <Flow d="M40 152H762" rate={hot} />
        {[60, 740].map((x) => (
          <Collar key={x} x={x} y={152} />
        ))}
        {[151, 649].map((x) => (
          <Collar key={x} x={x} y={152} h={124} />
        ))}
        <Tag x={75} y={218} label="HOT IN" value={temp(i.Th_in)} color={red} />
        <Tag x={725} y={218} label="HOT OUT" value={temp(r.Th_out)} color={red} />
        <g textAnchor="middle">
          <text x="400" y="42">
            ← Annulus · {i.mc.toFixed(2)} kg/s
          </text>
          <text x="400" y="238">
            Tube · {i.mh.toFixed(2)} kg/s →
          </text>
          <rect x="300" y="272" width="200" height="9" rx="4" fill="url(#scale)" />
          <text x="254" y="281">
            {temp(i.Tc_in)}
          </text>
          <text x="548" y="281">
            {temp(i.Th_in)}
          </text>
        </g>
        <Probe
          x={161}
          y={96}
          w={478}
          h={112}
          fraction={p.normalizedPosition}
          onChange={(v) => onProbeChange?.(pts[Math.round(v * (pts.length - 1))].normalizedPosition)}
        />
      </Bench>
      <Inspect
        label="Axial probe"
        max={pts.length - 1}
        value={sample}
        onChange={(v) => onProbeChange?.(pts[v].normalizedPosition)}
      >
        x/L {p.normalizedPosition.toFixed(2)} · Hot {temp(p.Th)} · Cold {temp(p.Tc)} · ΔT{' '}
        {p.deltaT.toFixed(1)} K
      </Inspect>
      <Notes>
        Color follows calculated bulk temperature. Dashes indicate relative mass flow.{' '}
        {r.Tc_out > r.Th_out
          ? 'The outlets cross in temperature at opposite ends. Compare the streams at the same position.'
          : ''}
      </Notes>
      <LabModelScopeDisclosure
        badge="1D countercurrent model"
        summary={'UA = ' + (r.UA_W_K / 1000).toFixed(2) + ' kW/K · LMTD = ' + r.LMTD.toFixed(2) + ' K'}
        id="hx-model-scope"
      >
        Constant properties and overall conductance. The tube section shows no radial temperature field.
        A multi-pass exchanger would require a correction factor. Probe values snap to the axial
        calculation points.
      </LabModelScopeDisclosure>
    </InstrumentCanvasFrame>
  );
}
