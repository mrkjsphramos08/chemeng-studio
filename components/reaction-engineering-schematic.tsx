'use client';

import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  calculateReactionEngineering,
  generatePfrVolumeSeries,
  type ReactionEngineeringInputs,
  type ReactionEngineeringResults,
} from '@/lib/reaction-engineering';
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
  glass,
  green,
  shaft,
  steel,
} from './lab-shared/viz/bench';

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
  return `rgb(${Math.round(18 - 12 * x)},${Math.round(105 + 60 * x)},${Math.round(199 - 97 * x)})`;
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
          aria-label={isBatchPlaying ? 'Pause batch kinetics playback' : 'Play batch kinetics playback'}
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
        height={320}
        label={`${reactorType} conversion ${a.conversion_pct.toFixed(1)}%, concentration ${a.outletConcentration_mol_m3.toFixed(2)} mol/m³`}
      >
        <defs>
          <Gradient id="conversion" colors={[tint(0), tint(1)]} />
          {pfr && (
            <Gradient
              id="axial"
              colors={
                samples.length > 1 ? samples.map((s) => tint(s.conversion_pct / 100)) : [fluid, fluid]
              }
            />
          )}
        </defs>
        <Tag
          x={108}
          y={66}
          label={batch ? 'INITIAL A' : 'INLET A'}
          value={inputs.initialConcentration_mol_m3.toFixed(1) + ' mol/m³'}
          color={blue}
        />
        <Tag
          x={692}
          y={66}
          label={batch ? 'CURRENT A' : 'OUTLET A'}
          value={a.outletConcentration_mol_m3.toFixed(1) + ' mol/m³'}
          color={green}
        />
        {pfr ? (
          <g>
            <Support x={248} y={186} width={76} base={240} />
            <Support x={552} y={186} width={76} base={240} />
            <Pipe d="M38 154H172" rate={rate} color={tint(0)} w={28} />
            <Pipe d="M628 154H762" rate={rate} color={fluid} w={28} />
            <rect x="150" y="97" width="500" height="114" rx="6" fill={steel} stroke="#415368" />
            <rect x="170" y="107" width="460" height="94" fill="url(#axial)" />
            <path d="M172 115H628M172 196H628" stroke="white" strokeWidth="5" opacity=".24" />
            {[132, 154, 176].map((y) => (
              <Flow key={y} d={'M171 ' + y + 'H630'} rate={rate} />
            ))}
            {[162, 638].map((x) => (
              <Collar key={x} x={x} y={154} h={137} />
            ))}
            {[54, 746].map((x) => (
              <Collar key={x} x={x} y={154} h={48} />
            ))}
            <text x="400" y="52" textAnchor="middle">
              V = {volume} m³ · τ = {a.characteristicTime_s.toFixed(1)} s
            </text>
            <text x="95" y="202" textAnchor="middle">
              {q} m³/s →
            </text>
            <text x="704" y="202" textAnchor="middle">
              → Effluent
            </text>
            <Probe x={170} y={101} w={460} h={108} fraction={frac} onChange={onAxialProbeChange} />
          </g>
        ) : (
          <g>
            {[298, 502].map((x) => (
              <Support key={x} x={x} y={182} base={262} />
            ))}
            {!batch && (
              <>
                <Pipe d="M68 134H237Q254 134 254 151V184H306" color={tint(0)} rate={rate} />
                <Pipe d="M494 147H558V207H752" color={fluid} rate={rate} />
                <Collar x={198} y={134} h={38} />
                <Collar x={637} y={207} h={38} />
              </>
            )}
            <rect
              x="278"
              y="73"
              width="244"
              height="181"
              rx="46"
              fill="#d6e7ee"
              stroke="#526779"
              strokeWidth="4"
            />
            <path d="M282 139H518V207Q518 250 475 250H325Q282 250 282 207Z" fill={fluid} />
            <ellipse cx="400" cy="139" rx="118" ry="8" fill={fluid} stroke="white" strokeOpacity=".5" />
            <rect x="392" y="40" width="16" height="171" fill={shaft} />
            <rect x="367" y="12" width="66" height="44" rx="6" fill={shaft} stroke="#475769" />
            {[23, 31, 39, 47].map((y) => (
              <path key={y} d={'M370 ' + y + 'h60'} stroke="#475769" strokeWidth="3" />
            ))}
            <path d="M332 188L397 205L468 188V207L400 218L332 207Z" fill={steel} stroke="#3f5168" />
            <rect x="278" y="73" width="244" height="181" rx="46" fill={glass} />
            <Collar x={400} y={86} h={261} rotate={90} />
            <Tag
              x={120}
              y={batch ? 168 : 218}
              label={batch ? 'REACTION TIME' : 'FEED RATE'}
              value={batch ? displayBatchTime.toFixed(1) + ' s' : q + ' m³/s'}
            />
            <Tag x={682} y={batch ? 168 : 135} label="WORKING VOLUME" value={volume + ' m³'} />
          </g>
        )}
        <g textAnchor="middle">
          <text x="226" y="295">
            A · X = 0%
          </text>
          <rect x="290" y="284" width="220" height="10" fill="url(#conversion)" rx="5" />
          <path d={`M${290 + 220 * local.conversion} 280v19`} stroke="var(--svg-text)" strokeWidth="3" />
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
          V {(volume * frac).toFixed(3)} m³ · A {local.outletConcentration_mol_m3.toFixed(2)} mol/m³ · X{' '}
          {local.conversion_pct.toFixed(1)}%
        </Inspect>
      )}
      <Notes>
        {batch
          ? 'Playback shows the current sample. Metrics and saved runs use the configured hold time.'
          : pfr
            ? 'Color tracks conversion along cumulative volume. Dashes indicate relative feed rate.'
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
