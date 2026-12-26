'use client';

import type { DistillationInputs, DistillationResults } from '@/lib/distillation';
import { columnLayout } from '@/lib/bench';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import { Bench, Flow, Inspect, NoSample, Notes, Pipe } from './lab-shared/viz/bench';
import {
  Arrow,
  Bolt,
  Rail,
  Readout,
  Stand,
  Union,
  Valve,
  blue,
  brass,
  glass,
  green,
  shaft,
  steel,
  edge,
  mono,
  muted,
  water,
  enamel,
} from './lab-shared/viz/apparatus';

interface Props {
  inputs: DistillationInputs;
  results: DistillationResults;
  activeStageNumber?: number | null;
  onHoverStage?: (n: number | null) => void;
}

export function DistillationSchematic({
  inputs: i,
  results: r,
  activeStageNumber,
  onHoverStage,
}: Props) {
  if (!r.isValid) return <NoSample />;
  const { stageCalculation: s, materialBalance: m, internalFlows: f } = r;
  const trays = columnLayout(s);
  const count = s.totalTheoreticalStages ?? 0;
  const selected = s.converged
    ? (s.stages[(activeStageNumber ?? 0) - 1] ?? s.stages[(s.feedStageNumber ?? 1) - 1])
    : undefined;
  const feed = trays.find((t) => t.stageNumber === s.feedStageNumber);
  const fy = feed?.y ?? 196;
  const F = i.feedFlow_kmol_h,
    D = m.distillateFlow_kmol_h,
    B = m.bottomsFlow_kmol_h;
  const L = f.rectifyingLiquid_L_kmol_h,
    V = f.rectifyingVapor_V_kmol_h;
  const Lb = f.strippingLiquid_Lbar_kmol_h,
    Vb = f.strippingVapor_Vbar_kmol_h;
  const flow = (n: number) => n.toFixed(1) + ' kmol/h';
  const gap = 206 / Math.max(1, trays.length);
  const kettle = selected?.stageNumber === count;
  const rate = (v: number) => (s.converged ? v / 180 : 0);
  return (
    <InstrumentCanvasFrame
      title="T-401 · Fractionation column"
      testId="distillation-schematic"
      statusLabel={
        s.converged ? count + ' stages · feed ' + (s.feedStageNumber ?? '—') : r.feasibilityLabel
      }
      statusTone={s.converged ? 'nominal' : 'warning'}
      exportFilename="entrolume-distillation-column-schematic"
      showMotionToggle={s.converged}
    >
      <Bench
        readings={{
          Feed: flow(F),
          'Reflux target': flow(L),
          Distillate: flow(D),
          Bottoms: flow(B),
        }}
        height={444}
        label={`Feed ${flow(F)}, distillate ${flow(D)}, bottoms ${flow(B)}. ${s.terminationReason}`}
      >
        <Rail x={194} y={407} w={419} />
        <Stand x={489} y={367} base={407} width={108} />
        {[233, 377].map((x) => (
          <g key={x}>
            <rect x={x - 5} y="56" width="10" height="348" fill={shaft} stroke={edge} />
            <rect x={x - 16} y="398" width="32" height="9" fill={steel} stroke={edge} />
            {[69, 320].map((y) => (
              <g key={y}>
                <rect x={x - 9} y={y - 5} width="18" height="13" fill={enamel} />
                <Bolt x={x} y={y + 1} />
                <path
                  d={`M${x + (x < 305 ? 9 : -9)} ${y}h${x < 305 ? 23 : -23}`}
                  stroke="#728690"
                  strokeWidth="7"
                />
              </g>
            ))}
          </g>
        ))}
        <Pipe d="M305 55V39Q305 29 315 29H437" color={brass} rate={rate(V)} w={12} />
        <Pipe d="M539 38H614" rate={rate(V)} w={11} />
        <Pipe d="M614 38H742Q753 38 753 49V77" rate={rate(D)} w={11} />
        <Pipe d="M614 38V65Q614 77 602 77H342" rate={rate(L)} w={11} />
        <circle cx="614" cy="38" r="6" fill={blue} />
        <Union x={361} y={29} scale={0.74} />
        <Valve x={677} y={38} scale={0.54} />
        <Union x={397} y={77} scale={0.75} />
        {s.converged && L > 0 && <Arrow x={561} y={77} color="white" rotate={180} scale={0.8} />}
        <Pipe d="M305 330V365Q305 376 316 376H439" rate={rate(Lb)} w={12} />
        <Pipe d="M487 348V324Q487 310 473 310H342" rate={rate(Vb)} color={brass} w={12} />
        <Pipe d="M546 378H773" rate={rate(B)} w={12} />
        <Union x={362} y={376} scale={0.84} />
        <Valve x={620} y={378} scale={0.7} />
        {s.converged && B > 0 && <Arrow x={698} y={378} color="white" />}
        <g transform="translate(485 34)">
          <rect x="-62" y="-19" width="124" height="38" rx="13" fill="#bcdbe4" stroke={edge} />
          <path d="M-61 -5H-44V4H62" stroke="#536d7d" strokeWidth="5" fill="none" />
          {Array.from({ length: 9 }, (_, k) => (
            <ellipse
              key={k}
              cx={k * 10 - 40}
              rx="6.7"
              ry="13"
              transform={`skewX(-9)`}
              fill="none"
              stroke={blue}
              strokeWidth="2.7"
            />
          ))}
          <rect x="-62" y="-19" width="124" height="38" rx="13" fill="url(#sleeve)" />
          {[-1, 1].map((k) => (
            <g key={k}>
              <rect x={55 * k - 4} y="-20" width="8" height="40" fill={steel} stroke={edge} />
              <path d={`M${k * 40} -12V-29`} stroke={blue} strokeWidth="5" />
              <Union x={k * 40} y={-24} rotate={90} scale={0.42} />
            </g>
          ))}
        </g>
        <text x="604" y="98" textAnchor="middle" fill={muted} fontSize="11">
          Reflux
        </text>
        <text x="486" y="99" textAnchor="middle">
          Total condenser
        </text>
        <path
          d="M259 85V68Q259 46 300 46H310Q351 46 351 68V323Q351 344 305 344T259 323Z"
          fill={shaft}
          stroke={edge}
        />
        <rect x="268" y="61" width="74" height="270" rx="13" fill="#dfecef" stroke={edge} />
        <path d="M269 322Q305 317 341 322V327Q340 332 328 332H280Q269 332 269 322" fill={water} />
        {[84, 303].map((y) => (
          <rect key={y} x="253" y={y - 4} width="104" height="8" fill={steel} stroke={edge} />
        ))}
        <Pipe d={`M27 ${fy}H268`} rate={rate(F)} color={green} w={13} />
        <Union x={63} y={fy} scale={0.94} />
        <Union x={245} y={fy} scale={0.88} gold />
        <Arrow x={164} y={fy} color="white" />
        <Readout
          x={28}
          y={fy - 58}
          label={feed ? 'FEED  /  ' + feed.stageNumber : 'FEED'}
          value={flow(F)}
          color={green}
        />
        <text x="28" y={fy + 35} fontFamily={mono} fontSize="12">
          zA {i.feedComposition_zF.toFixed(3)} · q {i.feedQuality_q.toFixed(2)}
        </text>
        {trays.map((t, j) => {
          const active = t.stageNumber === selected?.stageNumber;
          return (
            <g
              key={j}
              transform={`translate(269 ${t.y})`}
              cursor="pointer"
              onPointerEnter={() => onHoverStage?.(t.stageNumber)}
              onClick={() => onHoverStage?.(t.stageNumber)}
            >
              <rect
                y={-gap / 2}
                width="72"
                height={gap}
                fill={active ? '#efbc60' : 'transparent'}
              />
              <g transform={j % 2 ? 'translate(72 0) scale(-1 1)' : undefined}>
                {gap >= 7 && (
                  <>
                    <rect
                      x="10"
                      y={-gap * 0.24}
                      width="62"
                      height={gap * 0.24}
                      fill={t === feed ? green : '#7cb9ca'}
                    />
                    <path d={`M10 ${-gap * 0.36}V${gap * 0.72}`} stroke={edge} strokeWidth="2.3" />
                  </>
                )}
                <path d="M10 0H72" stroke={edge} strokeWidth={Math.min(2.6, gap * 0.43)} />
                {gap > 10 && (
                  <path d="M14 0H70" stroke="#f5fafa" strokeWidth="1.3" strokeDasharray="2 4" />
                )}
              </g>
              {gap > 13 && (
                <text x="91" textAnchor="middle" y="4" fontSize="10" fontFamily={mono} fill={muted}>
                  {t.stageNumber}
                </text>
              )}
              {active && <path d="M79 0l-7 -5v10Z" fill="#be7621" />}
            </g>
          );
        })}
        <g pointerEvents="none">
          <rect x="268" y="61" width="74" height="270" rx="13" fill={glass} />
          {s.converged && (
            <>
              <Flow d={`M289 92V${fy}`} rate={rate(L)} color={blue} />
              <Flow d={`M289 ${fy}V298`} rate={rate(Lb)} color={blue} />
              <Flow d={`M322 298V${fy}`} rate={rate(Vb)} color={brass} />
              <Flow d={`M322 ${fy}V92`} rate={rate(V)} color={brass} />
            </>
          )}
        </g>
        <g
          transform="translate(491 366)"
          onClick={() => s.converged && onHoverStage?.(count)}
          cursor={s.converged ? 'pointer' : 'default'}
        >
          <rect
            x="-69"
            y="-27"
            width="138"
            height="55"
            rx="26"
            fill="#dbe5e7"
            stroke={kettle ? '#d58d2e' : edge}
            strokeWidth={kettle ? 4 : 1}
          />
          <path d="M-68 -1H68Q68 27 43 27H-43Q-68 27 -68 -1" fill={water} />
          <path d="M-56 6H33Q45 6 45 13T33 20H-56" stroke="#9f5129" strokeWidth="4" fill="none" />
          <rect x="-69" y="-27" width="138" height="55" rx="26" fill="url(#sleeve)" />
          <rect x="-53" y="-28" width="8" height="56" fill={steel} stroke={edge} />
          <Union x={-4} y={-26} rotate={90} scale={0.8} />
        </g>
        <text x="513" y="314">
          Partial reboiler
        </text>
        <Readout x={770} y={113} align="end" label="DISTILLATE" value={flow(D)} color={blue} />
        <text x="770" y="167" textAnchor="end">
          xD {i.distillateComposition_xD.toFixed(3)}
        </text>
        <Readout x={770} y={270} align="end" label="BOTTOMS" value={flow(B)} color={blue} />
        <text x="770" y="324" textAnchor="end">
          xB {i.bottomsComposition_xB.toFixed(3)}
        </text>
        {[
          [L, V],
          [Lb, Vb],
        ].map(([down, up], j) => (
          <g key={j} transform={`translate(423 ${j ? 227 : 145})`}>
            <text fontSize="12" fill={muted}>
              {j ? 'Stripping' : 'Rectifying'} · kmol/h
            </text>
            <Arrow x={5} y={22} rotate={90} color={blue} scale={0.7} />
            <Arrow x={98} y={22} rotate={-90} color={brass} scale={0.7} />
            <text x="17" y="27" fontFamily={mono}>
              L {down.toFixed(1)}
            </text>
            <text x="110" y="27" fontFamily={mono}>
              V {up.toFixed(1)}
            </text>
          </g>
        ))}
      </Bench>
      {selected && (
        <Inspect
          label="Stage"
          min={1}
          max={count}
          value={selected.stageNumber}
          onChange={onHoverStage}
        >
          {selected.stageNumber} · {kettle ? 'reboiler' : selected.section} · x*{' '}
          {selected.x_eq.toFixed(3)} · y {selected.y_in.toFixed(3)}
        </Inspect>
      )}
      <Notes>
        {!s.converged ? 'Design targets only. No converged stage layout or feed location. ' : ''}
        Blue indicates liquid and ochre indicates vapor.{' '}
        {gap < 6 ? 'Stages are densely spaced. Use the stage slider to inspect each step. ' : ''}The
        final equilibrium step can overshoot the specified bottoms purity.
      </Notes>
      <LabModelScopeDisclosure
        badge="McCabe–Thiele"
        summary="Total condenser excluded · partial reboiler counted"
        id="dist-model-scope"
      >
        Constant molar overflow and relative volatility. Lines represent theoretical contacts. Tray
        spacing, hydraulics, temperatures and pressures are outside this calculation.
      </LabModelScopeDisclosure>
    </InstrumentCanvasFrame>
  );
}
