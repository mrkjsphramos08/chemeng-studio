'use client';

import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  calculateReactionEngineering,
  generatePfrVolumeSeries,
  type ReactionEngineeringInputs,
  type ReactionEngineeringResults,
} from '@/lib/reaction-engineering';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import { Bench, Flow, Gradient, Inspect, NoSample, Notes, Pipe } from './lab-shared/viz/bench';
import {
  Arrow,
  Bolt,
  Leader,
  Motor,
  Rail,
  Readout,
  Union,
  Valve,
  blue,
  edge,
  enamel,
  glass,
  green,
  shaft,
  steel,
  mono,
} from './lab-shared/viz/apparatus';

import type React from 'react';
import { train, tubeFraction, tubePoint } from '@/lib/bench';
interface ReactionSchematicProps {
  inputs: ReactionEngineeringInputs;
  results: ReactionEngineeringResults;
  /** Linked axial position fraction (0..1) along PFR tube */
  activeAxialFrac?: number | null;
  onAxialProbeChange?: (frac: number | null) => void;
  /** Interactive Batch kinetics scrubber props */
  batchCursorTime_s?: number;
  batchMaxTime_s?: number;
  isBatchPlaying?: boolean;
  batchSpeed?: 1 | 2 | 4;
  onToggleBatchPlay?: () => void;
  onReplayBatch?: () => void;
  onScrubBatchTime?: (time_s: number) => void;
  onBatchSpeedChange?: (speed: 1 | 2 | 4) => void;
}

function tint(x: number) {
  return `rgb(${Math.round(51 + 45 * x)},${Math.round(91 + 91 * x)},${Math.round(145 + 16 * x)})`;
}
function TubeTrain({
  colors,
  frac,
  onProbe,
  rate,
}: {
  colors: string[];
  frac: number;
  onProbe?: (v: number) => void;
  rate: number;
}) {
  const { left, right, top, radius } = train;
  const turn = (sweep: number, r = radius) => `a${r} ${r} 0 0 ${sweep} 0 ${2 * r}`;
  const path = `M${left} ${top}H${right}${turn(1)}H${left}${turn(0)}H${right}`;
  const at = tubePoint(frac);
  function select(e: React.PointerEvent<SVGPathElement>) {
    const ctm = e.currentTarget.getScreenCTM();
    if (!ctm) return;
    const v = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    onProbe?.(Math.round(100 * tubeFraction(v.x, v.y)) / 100);
  }
  const color = (x: number, y: number) =>
    colors[Math.round(tubeFraction(x, y) * (colors.length - 1))];
  return (
    <>
      <Rail x={192} y={274} w={416} />
      {[240, 560].map((x) => (
        <g key={x}>
          <rect x={x - 12} y={64} width={24} height={210} fill={shaft} stroke={edge} />
          <rect x={x - 3} y="66" width="6" height="208" fill="#243e50" />
          <rect x={x - 20} y="267" width="40" height="7" fill={steel} stroke={edge} />
        </g>
      ))}
      <Pipe d="M30 93H177" w={16} color={colors[0]} rate={rate} />
      <Pipe d="M623 221H770" w={16} color={colors.at(-1)} rate={rate} />
      <Union x={63} y={93} gold />
      <Union x={737} y={221} gold />
      <path d={path} stroke={edge} strokeWidth="32" fill="none" />
      <path d={path} stroke="#c4dae0" strokeWidth="30" fill="none" />
      {[0, 1].map((k) => {
        const x = k ? left : right,
          y = top + 2 * radius * k,
          sign = k ? -1 : 1;
        return (
          <g key={k}>
            <defs>
              <Gradient
                id={'bend' + k}
                vertical
                colors={Array.from({ length: 17 }, (_, j) =>
                  color(x + sign * radius * Math.sqrt(1 - (1 - j / 8) ** 2), y + (radius * j) / 8),
                )}
              />
            </defs>
            <path
              d={`M${x - sign} ${y}h${sign}${turn(1 - k)}h${-sign}`}
              stroke={`url(#bend${k})`}
              strokeWidth="24"
              fill="none"
            />
            <path
              d={`M${x} ${y - 10}${turn(1 - k, radius + 10)}`}
              stroke="#edf7fa"
              opacity=".65"
              strokeWidth="3"
              fill="none"
            />
          </g>
        );
      })}
      {[0, 1, 2].map((k) => {
        const y = top + 2 * radius * k;
        return (
          <g key={k}>
            <defs>
              <Gradient
                id={'run' + k}
                colors={Array.from({ length: 41 }, (_, j) =>
                  color(left + ((right - left) * j) / 40, y),
                )}
              />
            </defs>
            <rect x={left} y={y - 12} width={right - left} height={24} fill={`url(#run${k})`} />
            <rect x={left} y={y - 15} width={right - left} height={30} fill="url(#sleeve)" />
            <Arrow x={k === 1 ? 485 : 400} y={y} rotate={k === 1 ? 180 : 0} color="white" />
            {[240, 560].map((x) => (
              <g key={x}>
                <rect x={x - 7} y={y - 19} width="14" height="38" fill={steel} stroke={edge} />
                <Bolt x={x} y={y - 18} scale={0.78} />
                <Bolt x={x} y={y + 18} scale={0.78} />
              </g>
            ))}
          </g>
        );
      })}
      <Flow d={path} rate={rate} />
      <Union x={168} y={93} scale={1.45} />
      <Union x={632} y={221} scale={1.45} />
      <g transform={`translate(${at.x} ${at.y})`}>
        <circle
          r="11"
          fill={colors[Math.round(frac * (colors.length - 1))]}
          stroke="white"
          strokeWidth="3"
        />
        <circle r="12.5" fill="none" stroke={edge} strokeWidth="1.5" />
        <circle r="3.5" fill="white" />
      </g>
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth="41"
        cursor="crosshair"
        onPointerDown={select}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons) select(e);
        }}
      />
    </>
  );
}

function StirredVessel({ batch, fluid, rate }: { batch: boolean; fluid: string; rate: number }) {
  const body = batch
    ? 'M320 103V191C320 295 480 295 480 191V103Z'
    : 'M308 103V245Q308 277 400 277T492 245V103Z';
  return (
    <>
      <Rail x={235} y={302} w={330} />
      {[275, 525].map((x) => (
        <g key={x}>
          <rect x={x - 6} y="78" width="12" height="224" fill={shaft} stroke={edge} />
          <rect x={x - 12} y="286" width="24" height="16" fill={enamel} stroke={edge} />
          <rect x={x - 21} y="296" width="42" height="6" fill={steel} stroke={edge} />
          <rect x={x - 10} y="92" width="20" height="24" fill={enamel} stroke={edge} />
          <Bolt x={x} y={104} />
        </g>
      ))}
      <rect x="285" y="99" width="230" height="10" fill={steel} stroke={edge} />
      {batch ? (
        <g>
          <path d="M306 108V191C306 314 494 314 494 191V108Z" fill="#b5d5df" stroke={edge} />
          <path
            d="M311 110V191C311 308 489 308 489 191V110"
            fill="none"
            stroke="white"
            strokeWidth="2"
          />
          {[327, 473].map((x) => (
            <g key={x}>
              <rect x={x - 8} y="70" width="16" height="26" fill={shaft} stroke={edge} />
              <Union x={x} y={73} rotate={90} scale={0.95} />
              <rect x={x - 12} y="57" width="24" height="6" fill={enamel} />
            </g>
          ))}
        </g>
      ) : (
        <>
          <Pipe d="M36 63H314Q337 63 337 86V120" color={tint(0)} rate={rate} w={13} />
          <Valve x={209} y={63} scale={0.76} />
          <Union x={64} y={63} scale={0.88} />
          <Pipe
            d="M476 167H571Q587 167 587 183V216Q587 232 603 232H762"
            color={fluid}
            rate={rate}
            w={15}
          />
          <Union x={510} y={167} scale={0.88} />
          <Union x={725} y={232} scale={0.88} />
          <Arrow x={108} y={63} color="white" />
          <Arrow x={669} y={232} color="white" />
        </>
      )}
      <defs>
        <clipPath id="vessel">
          <path d={body} />
        </clipPath>
      </defs>
      <path d={body} fill="#dce9ed" stroke={edge} strokeWidth="2" />
      <g clipPath="url(#vessel)">
        <rect x="306" y="160" width="188" height="125" fill={fluid} />
        <ellipse
          cx="400"
          cy="160"
          rx={batch ? 79 : 91}
          ry="7"
          fill={fluid}
          stroke="#edf9f9"
          strokeWidth="1.3"
        />
        <ellipse cx="400" cy="160" rx={batch ? 79 : 91} ry="7" fill="white" opacity=".21" />
        {!batch && (
          <>
            <path d="M337 102V149M463 155V167H496" stroke={edge} strokeWidth="15" fill="none" />
            <path d="M337 102V149" stroke={tint(0)} strokeWidth="11" />
            <path d="M463 155V167H496" stroke={fluid} strokeWidth="11" fill="none" />
            <path d="M337 148V163" stroke={tint(0)} strokeWidth="5" />
            <Flow d="M337 113V157" rate={rate} />
            <Flow d="M463 155V167H496" rate={rate} />
            {[325, 464].map((x) => (
              <rect key={x} x={x} y="180" width="9" height="69" fill={shaft} stroke={edge} />
            ))}
          </>
        )}
        <rect x="394" y="97" width="12" height="141" fill={shaft} stroke={edge} />
        <rect x="439" y="104" width="6" height="99" rx="3" fill={shaft} stroke={edge} />
        <g transform="translate(400 224)" stroke={edge}>
          <path d="M0 -4L-51 -14L-44 6L0 8L51 14L44 -6Z" fill={steel} />
          <path d="M-49 -12L-9 1M10 2L49 12" stroke="white" />
          <rect x="-10" y="-11" width="20" height="25" fill={shaft} />
          <Bolt x={0} y={0} scale={0.72} />
        </g>
        <path d={body} fill={glass} />
      </g>
      <rect x="301" y="91" width="198" height="25" fill={steel} stroke={edge} />
      <path d="M301 105H499" stroke={edge} strokeWidth="3" />
      {[311, 356, 444, 489].map((x) => (
        <g key={x}>
          <rect x={x - 3} y="86" width="6" height="36" fill={shaft} stroke={edge} />
          <rect x={x - 6} y="87" width="12" height="6" fill={steel} stroke={edge} />
        </g>
      ))}
      <rect x="383" y="74" width="34" height="17" fill={steel} stroke={edge} />
      <Motor x={400} y={49} rotate={-90} scale={0.78} />
      <Union x={442} y={80} rotate={90} scale={0.8} gold />
      <rect x="438" y="58" width="8" height="13" fill={shaft} stroke={edge} />
      <Leader x={420} y={34} toX={555} toY={29} />
      <text x="566" y="34">
        Agitator drive
      </text>
      {batch && (
        <>
          <Leader x={442} y={193} toX={563} toY={209} />
          <text x="570" y="214">
            Thermowell
          </text>
        </>
      )}
    </>
  );
}
export function ReactionEngineeringSchematic({
  inputs,
  results,
  activeAxialFrac,
  onAxialProbeChange,
  batchCursorTime_s,
  batchMaxTime_s = 120,
  isBatchPlaying = false,
  batchSpeed = 1,
  onToggleBatchPlay,
  onReplayBatch,
  onScrubBatchTime,
  onBatchSpeedChange,
}: ReactionSchematicProps) {
  const { reactorType, reactorVolume_m3: volume, volumetricFlowRate_m3_s: q } = inputs;
  const { isValid } = results;
  if (!isValid) return <NoSample />;
  const batch = reactorType === 'batch',
    pfr = reactorType === 'pfr';
  const displayBatchTime = Math.min(batchCursorTime_s ?? inputs.batchTime_s, batchMaxTime_s);
  const a = batch
    ? calculateReactionEngineering({ ...inputs, batchTime_s: displayBatchTime }).activeReactor
    : results.activeReactor;
  const rate = q / 0.04;
  const fluid = tint(a.conversion);
  const frac = activeAxialFrac ?? 0.5;
  const local = pfr
    ? calculateReactionEngineering({ ...inputs, reactorVolume_m3: volume * frac }).activeReactor
    : a;
  const samples = pfr ? generatePfrVolumeSeries(inputs, 101) : [];
  const batchControls =
    reactorType === 'batch' && isValid && onScrubBatchTime ? (
      <div
        className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-md px-2 py-1"
        data-testid="batch-time-transport"
      >
        <button
          type="button"
          onClick={onToggleBatchPlay}
          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded transition-colors cursor-pointer"
          aria-label={
            isBatchPlaying ? 'Pause batch kinetics playback' : 'Play batch kinetics playback'
          }
          data-testid="batch-play-toggle"
        >
          {isBatchPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{isBatchPlaying ? 'Pause' : 'Play'}</span>
        </button>
        <button
          type="button"
          onClick={onReplayBatch}
          className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded transition-colors cursor-pointer"
          title="Replay from t = 0 s"
          aria-label="Replay batch reaction from t = 0"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
        {onBatchSpeedChange && (
          <div className="inline-flex items-center rounded border border-slate-300 dark:border-slate-600 overflow-hidden text-[10px] font-mono">
            {([1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onBatchSpeedChange(spd)}
                className={`px-1.5 py-0.5 cursor-pointer transition-colors ${
                  batchSpeed === spd
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white font-semibold'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>
        )}
        <input
          type="range"
          min={0}
          max={Math.max(batchMaxTime_s, 1)}
          step={0.5}
          value={Math.min(displayBatchTime, Math.max(batchMaxTime_s, 1))}
          onChange={(e) => onScrubBatchTime(parseFloat(e.target.value))}
          aria-label="Scrub batch reaction time"
          data-testid="batch-time-scrubber"
          className="w-24 sm:w-28 h-1.5 accent-emerald-600 cursor-pointer"
        />
        <span className="text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums min-w-[54px] text-right">
          t={displayBatchTime.toFixed(1)}s
        </span>
      </div>
    ) : undefined;

  return (
    <InstrumentCanvasFrame
      title={
        pfr
          ? 'R-301 · Plug flow tube'
          : batch
            ? 'R-302 · Closed batch vessel'
            : 'R-303 · Continuous stirred tank'
      }
      statusLabel={'X ' + a.conversion_pct.toFixed(1) + '% · Da ' + a.damkohlerNumber.toFixed(2)}
      statusTone={a.conversion_pct >= inputs.targetConversion_pct ? 'nominal' : 'neutral'}
      controls={batchControls}
      showMotionToggle={!batch}
      testId="reaction-engineering-schematic-frame"
      exportFilename={'entrolume-' + reactorType}
    >
      <Bench
        readings={{
          [batch ? 'Initial A' : 'Inlet A']: inputs.initialConcentration_mol_m3 + ' mol/m³',
          [batch ? 'Sample A' : 'Outlet A']: a.outletConcentration_mol_m3.toFixed(2) + ' mol/m³',
        }}
        height={pfr ? 346 : 372}
        label={`${reactorType} conversion ${a.conversion_pct.toFixed(1)}%, concentration ${a.outletConcentration_mol_m3.toFixed(2)} mol/m³`}
      >
        <defs>
          <Gradient id="conversion" colors={[tint(0), tint(1)]} />
        </defs>
        {pfr ? (
          <TubeTrain
            colors={samples.map((s) => tint(s.conversion_pct / 100))}
            rate={rate}
            frac={frac}
            onProbe={onAxialProbeChange}
          />
        ) : (
          <StirredVessel fluid={fluid} batch={batch} rate={rate} />
        )}
        <Readout
          x={27}
          y={pfr ? 29 : batch ? 62 : 112}
          label={batch ? 'INITIAL A' : 'INLET A'}
          value={inputs.initialConcentration_mol_m3.toFixed(1) + ' mol/m³'}
          color={blue}
        />
        <Readout
          x={pfr ? 778 : 773}
          y={pfr ? 169 : batch ? 104 : 114}
          align="end"
          label={batch ? 'CURRENT A' : 'OUTLET A'}
          value={a.outletConcentration_mol_m3.toFixed(1) + ' mol/m³'}
          color={green}
        />
        {pfr ? (
          <g fontFamily={mono}>
            <text x="400" y="36" textAnchor="middle">
              V = {volume} m³ · τ = {a.characteristicTime_s.toFixed(1)} s
            </text>
            <text x="28" y="128">
              {q} m³/s →
            </text>
            <text x="772" y="256" textAnchor="end">
              Effluent →
            </text>
          </g>
        ) : (
          <>
            <Readout
              x={27}
              y={218}
              label={batch ? 'REACTION TIME' : 'FEED RATE'}
              value={batch ? displayBatchTime.toFixed(1) + ' s' : q + ' m³/s'}
            />
            <Readout x={773} y={274} align="end" label="WORKING VOLUME" value={volume + ' m³'} />
            <Leader x={batch ? 312 : 325} y={batch ? 184 : 211} toX={171} toY={171} />
            <text x="161" y="175" textAnchor="end">
              {batch ? 'Glass jacket' : 'Baffle'}
            </text>
          </>
        )}
        <g textAnchor="middle" transform={pfr ? 'translate(0 24)' : 'translate(0 51)'}>
          <text x="226" y="295">
            A · X = 0%
          </text>
          <rect x="290" y="284" width="220" height="10" fill="url(#conversion)" />
          <path
            d={`M${290 + 220 * local.conversion} 280v19`}
            stroke="var(--svg-text)"
            strokeWidth="3"
          />
          <text x="578" y="295">
            B · X = 100%
          </text>
        </g>
      </Bench>
      {pfr && (
        <Inspect
          label="Volume probe"
          value={Math.round(frac * 100)}
          onChange={(v) => onAxialProbeChange?.(v / 100)}
        >
          V {(volume * frac).toFixed(3)} m³ · A {local.outletConcentration_mol_m3.toFixed(2)} mol/m³
          · X {local.conversion_pct.toFixed(1)}%
        </Inspect>
      )}
      <Notes>
        {batch
          ? 'Playback shows the current sample. Metrics and saved runs use the configured hold time.'
          : pfr
            ? 'Follow the tube from top left to bottom right. Color shows conversion. Dashes indicate relative feed rate.'
            : 'The well-mixed liquid and effluent have the same concentration.'}{' '}
        {!pfr && 'Fill and blade position are illustrative.'} Rate of A consumption{' '}
        {a.reactionRate_mol_m3_s.toPrecision(3)} mol/(m³·s).
      </Notes>
      <LabModelScopeDisclosure
        badge="Isothermal kinetics"
        summary="First order · A → B · constant density"
        id="rxn-model-scope"
      >
        {batch
          ? 'Hold time excludes filling, cleaning and turnaround.'
          : pfr
            ? 'The ideal tube has no axial dispersion or radial concentration variation.'
            : 'Mixing is instantaneous. The model does not calculate circulation or impeller speed.'}
      </LabModelScopeDisclosure>
    </InstrumentCanvasFrame>
  );
}
