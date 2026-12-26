'use client';

import type { DistillationInputs, DistillationResults } from '@/lib/distillation';
import { columnLayout } from '@/lib/bench';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import {
  Bench,
  Collar,
  Flow,
  Inspect,
  NoSample,
  Notes,
  Pipe,
  Support,
  Tag,
  blue,
  brass,
  glass,
  green,
  shaft,
  steel,
} from './lab-shared/viz/bench';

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
        readings={{ Distillate: flow(D), Bottoms: flow(B) }}
        height={390}
        label={`Feed ${flow(F)}, distillate ${flow(D)}, bottoms ${flow(B)}. ${s.terminationReason}`}
      >
        <Support x={286} y={289} base={367} />
        <Support x={386} y={289} base={367} />
        <Pipe d="M336 52V24H515" color={brass} rate={rate(V)} w={13} />
        <Pipe d="M554 54H601" rate={rate(V)} w={13} />
        <Pipe d="M601 54H630V88H720" rate={rate(D)} w={13} />
        <Pipe d="M601 54V76H400" rate={rate(L)} w={13} />
        <Pipe d="M336 326V355H514" rate={rate(Lb)} w={13} />
        <Pipe d="M541 319V310H401" color={brass} rate={rate(Vb)} w={13} />
        <Pipe d="M570 349H737" rate={rate(B)} w={13} />
        <Pipe d={`M40 ${fy}H270`} color={green} rate={rate(F)} w={16} />
        <Collar x={206} y={fy} h={35} />
        <rect
          x="266"
          y="42"
          width="140"
          height="292"
          rx="39"
          fill={shaft}
          stroke="#354b61"
          strokeWidth="2"
        />
        <rect x="278" y="59" width="116" height="262" rx="25" fill="#d6e9ef" stroke="#485e71" />
        <rect x="278" y="59" width="116" height="262" rx="25" fill={glass} />
        {[84, 306].map((y) => (
          <rect key={y} x="259" y={y - 6} width="154" height="12" rx="2" fill={shaft} stroke="#485e71" />
        ))}
        {trays.map((t, j) => (
          <g
            key={j}
            transform={`translate(280 ${t.y})`}
            cursor="pointer"
            onPointerEnter={() => onHoverStage?.(t.stageNumber)}
            onClick={() => onHoverStage?.(t.stageNumber)}
          >
            <rect
              y={-gap / 2}
              width="112"
              height={gap}
              fill={selected?.stageNumber === t.stageNumber ? '#f4c369' : 'transparent'}
            />
            <path
              d={j % 2 ? 'M0 0H96' : 'M16 0H112'}
              stroke={t === feed ? green : '#3b627c'}
              strokeWidth={Math.min(4, gap * 0.45)}
            />
            {gap >= 6 && (
              <path d={`M${j % 2 ? 96 : 16} 0v${gap * 0.77}`} stroke={blue} strokeWidth="3" />
            )}
            {gap > 13 && t !== feed && (
              <text x="-24" y="4" textAnchor="end" fontSize="11">
                {t.stageNumber}
              </text>
            )}
          </g>
        ))}
        {s.converged && (
          <>
            <Flow d={`M319 95V${fy}`} rate={rate(L)} color={blue} />
            <Flow d={`M319 ${fy}V294`} rate={rate(Lb)} color={blue} />
            <Flow d={`M355 294V${fy}`} rate={rate(Vb)} color={brass} />
            <Flow d={`M355 ${fy}V95`} rate={rate(V)} color={brass} />
          </>
        )}
        <Tag x={117} y={fy - 48} label="FEED →" value={flow(F)} color={green} />
        <text x="117" y={fy + 36} textAnchor="middle">
          zA {i.feedComposition_zF.toFixed(3)} · q {i.feedQuality_q.toFixed(2)}
        </text>
        <g transform="translate(533 39)">
          <rect x="-44" y="-27" width="88" height="54" rx="18" fill={steel} stroke="#314a62" />
          <path
            d="M-29 0H-22L-15 -12L-5 12L5 -12L15 12L22 0H29"
            stroke="#244767"
            strokeWidth="3"
            fill="none"
          />
        </g>
        <text x="676" y="29" textAnchor="middle">
          Total condenser
        </text>
        <Tag x={696} y={126} label="DISTILLATE" value={flow(D)} color={blue} />
        <text x="696" y="171" textAnchor="middle">
          xD {i.distillateComposition_xD.toFixed(3)}
        </text>
        <g
          transform="translate(540 344)"
          onClick={() => s.converged && onHoverStage?.(count)}
          cursor="pointer"
        >
          <rect
            x="-57"
            y="-26"
            width="114"
            height="53"
            rx="24"
            fill={steel}
            stroke={kettle ? '#ec9511' : '#314a62'}
            strokeWidth={kettle ? 5 : 1}
          />
          <path
            d="M-37 0H-27L-18 -11L-8 11L2 -11L12 11L22 -11L29 0H37"
            fill="none"
            stroke="#a75012"
            strokeWidth="3"
          />
        </g>
        <text x="535" y="288" textAnchor="middle">
          Partial reboiler
        </text>
        <Tag x={700} y={269} label="BOTTOMS" value={flow(B)} color={blue} />
        <text x="700" y="314" textAnchor="middle">
          xB {i.bottomsComposition_xB.toFixed(3)}
        </text>
        <g textAnchor="middle">
          <text x="514" y="124">
            Rectifying · kmol/h
          </text>
          <text x="514" y="148">
            ↓ L {L.toFixed(1)} · ↑ V {V.toFixed(1)}
          </text>
          <text x="514" y="218">
            Stripping · kmol/h
          </text>
          <text x="514" y="242">
            ↓ L {Lb.toFixed(1)} · ↑ V {Vb.toFixed(1)}
          </text>
        </g>
      </Bench>
      {selected && (
        <Inspect label="Stage" min={1} max={count} value={selected.stageNumber} onChange={onHoverStage}>
          {selected.stageNumber} · {kettle ? 'reboiler' : selected.section} · x*{' '}
          {selected.x_eq.toFixed(3)} · y {selected.y_in.toFixed(3)}
        </Inspect>
      )}
      <Notes>
        {!s.converged ? 'Design targets only. No converged stage layout or feed location. ' : ''}Blue
        indicates liquid and ochre indicates vapor.{' '}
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
