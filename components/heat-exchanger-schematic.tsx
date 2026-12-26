'use client';

import type { HeatExchangerInputs, HeatExchangerResults } from '@/lib/heat-exchanger';
import { temperatureColor } from '@/lib/bench';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import { useState } from 'react';
import { Bench, Flow, Gradient, Inspect, NoSample, Notes, Probe } from './lab-shared/viz/bench';
import {
  Arrow,
  Flange,
  Leader,
  Rail,
  Readout,
  Stand,
  Union,
  edge,
  steel,
  shaft,
  enamel,
  muted,
  blue,
  red,
  mono,
} from './lab-shared/viz/apparatus';

function Header({ reverse }: { reverse: boolean }) {
  return (
    <g transform={reverse ? 'translate(800 0) scale(-1 1)' : undefined}>
      <Stand x={150} y={205} base={274} width={54} />
      <path d="M132 182V223L143 241H157L168 223V182" fill={enamel} stroke={edge} />
      <path d="M26 86H177Q197 86 197 106V149" stroke={edge} strokeWidth="19" fill="none" />
      <path d="M26 86H177Q197 86 197 106V149" stroke="#97b0be" strokeWidth="17" fill="none" />
      <path d="M26 82H177Q193 82 193 106V149" stroke="#f0f6f8" strokeWidth="4" fill="none" />
      <path d="M26 182H170" stroke={edge} strokeWidth="26" />
      <rect x="26" y="170" width="144" height="24" fill={steel} />
      {[86, 182].map((y, j) => (
        <g key={y}>
          <rect x="29" y={y - (j ? 14 : 11)} width="8" height={j ? 28 : 22} fill={j ? red : blue} />
          <Union x={55} y={y} scale={j ? 1.35 : 1.08} />
          <g transform={`translate(104 ${y}) scale(1 ${j ? -1 : 1})`}>
            <rect x="-4" y="-35" width="8" height="34" fill={shaft} stroke={edge} />
            <path d="M-2 -35v-8h4v8" fill="#263f50" />
            <Union x={0} y={-21} rotate={90} scale={0.78} gold />
            <rect
              x="-10"
              y={j ? -14 : -11}
              width="20"
              height={j ? 28 : 22}
              fill={steel}
              stroke={edge}
            />
            <rect x="-6" y="-36" width="12" height="7" fill={enamel} />
          </g>
        </g>
      ))}
      <Union x={197} y={116} rotate={90} scale={1.1} />
      <rect x="181" y="131" width="32" height="11" fill={steel} stroke={edge} />
      <path d="M118 162H128L141 141V223L128 202H118Z" fill={steel} stroke={edge} />
      <rect x="121" y="160" width="7" height="44" fill={enamel} stroke={edge} />
      <rect x="135" y="139" width="35" height="86" fill={enamel} stroke={edge} />
      <Flange x={150} y={182} h={104} />
      <rect x="165" y="138" width="5" height="88" fill={steel} stroke={edge} />
    </g>
  );
}

interface Props {
  inputs: HeatExchangerInputs;
  results: HeatExchangerResults;
  probePos?: number | null;
  onProbeChange?: (pos: number | null) => void;
}

export function HeatExchangerSchematic({ inputs: i, results: r, probePos, onProbeChange }: Props) {
  const [section, setSection] = useState(true);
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
      title="E-101 · Concentric tube"
      controls={
        <div className="bench-views" role="group" aria-label="Exchanger view">
          {['Cutaway', 'Exterior'].map((view, k) => (
            <button
              key={view}
              type="button"
              aria-pressed={section === (k === 0)}
              onClick={() => setSection(k === 0)}
            >
              {view}
            </button>
          ))}
        </div>
      }
      statusLabel={'Minimum approach ' + pinch.toFixed(1) + ' K'}
      statusTone={pinch < 8 ? 'warning' : 'nominal'}
      testId="heat-exchanger-schematic-frame"
      exportFilename="entrolume-heat-exchanger"
    >
      <Bench
        readings={{
          'Tube · hot': i.mh.toFixed(2) + ' kg/s →',
          'Annulus · cold': '← ' + i.mc.toFixed(2) + ' kg/s',
          'Hot · in → out': i.Th_in.toFixed(1) + ' → ' + temp(r.Th_out),
          'Cold · in → out': i.Tc_in.toFixed(1) + ' → ' + temp(r.Tc_out),
        }}
        label={`Hot tube ${temp(i.Th_in)} to ${temp(r.Th_out)}. Cold annulus ${temp(i.Tc_in)} to ${temp(r.Tc_out)} in reverse.`}
        height={342}
      >
        <defs>
          <Gradient id="hot" colors={pts.map((d) => color(d.Th))} />
          <Gradient id="cold" colors={pts.map((d) => color(d.Tc))} />
          <Gradient
            id="scale"
            colors={[0, 0.25, 0.5, 0.75, 1].map((t) => color(i.Tc_in + (i.Th_in - i.Tc_in) * t))}
          />
        </defs>
        <Rail x={110} y={274} w={580} />
        {[false, true].map((reverse) => (
          <Header key={String(reverse)} reverse={reverse} />
        ))}
        <Readout x={25} y={23} label="COLD OUT" value={temp(r.Tc_out)} color={blue} />
        <Readout x={775} y={23} align="end" label="COLD IN" value={temp(i.Tc_in)} color={blue} />
        <Readout x={25} y={250} label="HOT IN" value={temp(i.Th_in)} color={red} />
        <Readout x={775} y={250} align="end" label="HOT OUT" value={temp(r.Th_out)} color={red} />
        {[false, true].map((right) => (
          <g key={String(right)} transform={right ? 'translate(800 0) scale(-1 1)' : undefined}>
            <Leader x={104} y={43} toX={99} toY={26} />
            <Leader x={104} y={225} toX={99} toY={246} />
            <Arrow x={53} y={111} rotate={right ? 0 : 180} color={blue} />
            <Arrow x={53} y={155} rotate={right ? 180 : 0} color={red} />
          </g>
        ))}
        <g transform="translate(400 63)" stroke={edge}>
          <circle r="39" fill="url(#section)" />
          <circle r="34" fill="#b6d7e7" />
          <circle r="19" fill="url(#section)" />
          <circle r="14" fill="#d98966" />
        </g>
        <Leader x={376} y={50} toX={337} toY={43} />
        <Leader x={404} y={63} toX={463} toY={43} />
        <g textAnchor="end">
          <text x="327" y="47">
            Annulus
          </text>
          <text x="327" y="67" fill={muted} fontFamily={mono}>
            {i.mc.toFixed(2)} kg/s
          </text>
        </g>
        <text x="473" y="47">
          Inner tube
        </text>
        <text x="473" y="67" fill={muted} fontFamily={mono}>
          {i.mh.toFixed(2)} kg/s
        </text>
        <rect
          x="170"
          y="141"
          width="460"
          height="82"
          fill={section ? 'url(#cold)' : '#c8e1e8'}
          stroke={edge}
        />
        <rect
          x="170"
          y="164"
          width="460"
          height="36"
          fill={section ? 'url(#section)' : steel}
          stroke={edge}
        />
        {section && <rect x="170" y="169" width="460" height="26" fill="url(#hot)" stroke={edge} />}
        {section && <rect x="170" y="141" width="460" height="82" fill="#e3e8e6" opacity=".22" />}
        <rect
          x="170"
          y="141"
          width="460"
          height="82"
          opacity={section ? 0.42 : 1}
          fill="url(#sleeve)"
        />
        {[141, 218].map((y) => (
          <rect
            key={y}
            x="170"
            y={y}
            width="460"
            height="5"
            fill={section ? 'url(#section)' : steel}
            stroke={edge}
            strokeWidth=".8"
          />
        ))}
        {section ? (
          <g>
            {[155, 209].map((y) => (
              <Flow key={y} d={`M623 ${y}H177`} rate={cold} />
            ))}
            <Flow d="M177 182H623" rate={hot} />
            {[268, 532].map((x) => (
              <g key={x}>
                <Arrow x={x} y={155} rotate={180} color="#173847" />
                <Arrow x={x} y={209} rotate={180} color="#173847" />
                <Arrow x={x} y={182} color="#422b23" />
              </g>
            ))}
          </g>
        ) : (
          <>
            <path d="M175 151H625M175 215H625" stroke="white" strokeOpacity=".75" strokeWidth="2" />
            {[175, 625].map((x) => (
              <rect key={x} x={x - 2} y="140" width="4" height="84" fill="#203e50" opacity=".64" />
            ))}
            <Flow d="M610 207H190" rate={cold} color={blue} />
          </>
        )}
        {section &&
          [197, 603].map((x, j) => (
            <path
              key={x}
              d={`M${x - 6} 130v17h12v-17`}
              fill={color(j ? i.Tc_in : r.Tc_out)}
              stroke={edge}
              opacity=".83"
            />
          ))}
        <g stroke={muted} strokeWidth=".85">
          {pts.map((d, j) => (
            <path key={j} d={`M${170 + 460 * d.normalizedPosition} 245v${j % 5 ? 4 : 8}`} />
          ))}
        </g>
        <g textAnchor="middle" fontFamily={mono} fontSize="11" fill={muted}>
          {[0, 0.25, 0.5, 0.75, 1].map((x) => (
            <text key={x} x={x === 0 ? 183 : x === 1 ? 617 : 170 + 460 * x} y={263}>
              {x === 0.5 ? 'x/L 0.50' : x.toFixed(2)}
            </text>
          ))}
        </g>
        {section ? (
          <g textAnchor="middle" fontFamily={mono} fontSize="12">
            <rect x="300" y="311" width="200" height="8" fill="url(#scale)" />
            <rect x="300" y="311" width="200" height="8" fill="#e3e8e6" opacity=".22" />
            <text x="257" y="319">
              {temp(i.Tc_in)}
            </text>
            <text x="545" y="319">
              {temp(i.Th_in)}
            </text>
          </g>
        ) : (
          <text x="400" y="320" fill={muted} textAnchor="middle">
            Clear outer sleeve · stainless steel tube · four temperature pickups
          </text>
        )}
        <Probe
          x={170}
          y={141}
          w={460}
          h={82}
          fraction={p.normalizedPosition}
          onChange={(v) =>
            onProbeChange?.(pts[Math.round(v * (pts.length - 1))].normalizedPosition)
          }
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
        {section
          ? 'Color shows bulk temperature. Dashes indicate relative flow.'
          : 'The probe samples both streams through the sleeve. Use Cutaway to see bulk temperatures.'}{' '}
        {r.Tc_out > r.Th_out
          ? 'The outlets cross in temperature at opposite ends. Compare the streams at the same position.'
          : ''}
      </Notes>
      <LabModelScopeDisclosure
        badge="1D countercurrent model"
        summary={
          'UA = ' + (r.UA_W_K / 1000).toFixed(2) + ' kW/K · LMTD = ' + r.LMTD.toFixed(2) + ' K'
        }
        id="hx-model-scope"
      >
        Constant properties and overall conductance. The tube section shows no radial temperature
        field. A multi-pass exchanger would require a correction factor. Probe values snap to the
        axial calculation points.
      </LabModelScopeDisclosure>
    </InstrumentCanvasFrame>
  );
}
