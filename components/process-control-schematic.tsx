'use client';

import { Pause, Play } from 'lucide-react';
import type { ProcessControlResults, ProcessControlTimePoint } from '@/lib/process-control';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import { Bench, NoSample, Notes } from './lab-shared/viz/bench';
import {
  Arrow,
  Bolt,
  Display,
  Flange,
  Rail,
  Readout,
  Stand,
  Union,
  blue,
  edge,
  enamel,
  green,
  mono,
  muted,
  shaft,
  steel,
} from './lab-shared/viz/apparatus';

interface Props {
  results: ProcessControlResults;
  activePoint?: ProcessControlTimePoint | null;
  isPlaying?: boolean;
  onTogglePlay: () => void;
  onScrubTime: (t: number) => void;
}

function pct(v: number) {
  return (
    (Math.abs(v) >= 10000 ? v.toExponential(2) : (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)) + '%'
  );
}

export function ProcessControlSchematic({
  results: r,
  activePoint,
  isPlaying,
  onTogglePlay,
  onScrubTime,
}: Props) {
  const i = r.inputs,
    p = activePoint ?? r.timeSeries.at(-1);
  if (!p || !r.isValid) return <NoSample />;
  const open = i.controllerMode === 'open-loop';
  const span = i.actuatorMax_Umax - i.actuatorMin_Umin;
  const pos =
    span > 0 ? Math.min(1, Math.max(0, (p.actuatorOutput_Uact - i.actuatorMin_Umin) / span)) : 0;
  return (
    <InstrumentCanvasFrame
      title="TIC-601 · Air heater loop"
      testId="process-control-schematic-frame"
      statusLabel={
        p.isSaturated ? 'Actuator limited' : open ? 'Manual input' : i.controllerMode + ' feedback'
      }
      statusTone={p.isSaturated ? 'warning' : 'neutral'}
      showMotionToggle={false}
      exportFilename="entrolume-process-control-loop"
    >
      <Bench
        readings={{
          [open ? 'Manual step' : 'Setpoint']: pct(open ? i.openLoopStep_du : p.setpoint_r),
          'Load · MV eq.': pct(p.disturbance_d),
          Command: pct(p.unconstrainedCommand_Ucmd),
          'Delayed input': pct(p.delayedActuator_Udel),
        }}
        height={392}
        label={`Time ${p.time_s} seconds, command ${pct(p.unconstrainedCommand_Ucmd)}, actuator ${pct(p.actuatorOutput_Uact)}, output ${pct(p.processOutput_Y)}.`}
      >
        <Readout
          x={28}
          y={43}
          label={open ? 'MANUAL STEP' : 'SETPOINT'}
          value={pct(open ? i.openLoopStep_du : p.setpoint_r)}
          color={blue}
        />
        <path d="M137 54H213" stroke={muted} strokeWidth="1.6" />
        <Arrow x={199} y={54} color={muted} />
        <Display
          x={292}
          y={54}
          width={166}
          label={open ? 'MANUAL COMMAND' : i.controllerMode + '  /  COMMAND'}
          value={pct(p.unconstrainedCommand_Ucmd)}
        />
        <text x="399" y="79" fontFamily={mono} fill={muted}>
          {open ? 'Manual input' : 'Error  ' + pct(p.error_e)}
        </text>
        {!open && (
          <g>
            <path
              d="M646 97V44H374"
              stroke={green}
              strokeDasharray="6 4"
              strokeWidth="2"
              fill="none"
            />
            <Arrow x={389} y={44} color={green} rotate={180} />
            <text x="508" y="32" textAnchor="middle" fill={muted}>
              Unity feedback
            </text>
          </g>
        )}
        <path d="M292 84V120" stroke={muted} strokeDasharray="5 3" strokeWidth="2" />
        <Arrow x={292} y={104} rotate={90} color={muted} />
        <Display
          x={292}
          y={146}
          width={166}
          label="POWER STAGE  /  MV"
          value={pct(p.actuatorOutput_Uact)}
        />
        <rect x="215" y="181" width="154" height="6" fill="var(--svg-stroke-subtle)" />
        <rect
          x="215"
          y="181"
          width={154 * pos}
          height="6"
          fill={p.isSaturated ? '#bd612e' : green}
        />
        <text x="192" y="146" textAnchor="end" fontSize="12" fill={muted}>
          Actuator span
        </text>
        <text x="192" y="166" textAnchor="end" fontFamily={mono}>
          {i.actuatorMin_Umin} to {i.actuatorMax_Umax}%
        </text>
        <path d="M257 187V242M327 187V242" stroke={edge} strokeWidth="4" />
        <Readout
          x={475}
          y={136}
          align="middle"
          label="LOAD  /  MV EQ."
          value={pct(p.disturbance_d)}
        />
        <path d="M475 176V240" stroke={muted} strokeDasharray="4 3" strokeWidth="1.5" />
        <Arrow x={475} y={222} rotate={90} color={muted} />
        <Display x={646} y={121} label="TEMP.  /  PV" value={pct(p.processOutput_Y)} width={153} />
        <path d="M646 150V218" stroke={green} strokeDasharray="5 3" strokeWidth="2" />
        <Arrow x={646} y={165} rotate={-90} color={green} />
        <Rail x={56} y={347} w={688} />
        {[156, 688].map((x) => (
          <Stand key={x} x={x} y={295} base={347} width={73} />
        ))}
        <rect x="49" y="233" width="686" height="78" fill={steel} stroke={edge} />
        <rect x="159" y="240" width="562" height="64" fill="#e4edf1" stroke={edge} />
        {[233, 304].map((y) => (
          <rect key={y} x="159" y={y} width="562" height="7" fill="url(#section)" stroke={edge} />
        ))}
        <rect x="55" y="233" width="94" height="78" fill={enamel} stroke={edge} />
        {Array.from({ length: 11 }, (_, j) => (
          <path key={j} d={`M61 ${240 + j * 6.4}h32`} stroke="#0c2637" strokeWidth="3" />
        ))}
        <rect x="98" y="260" width="43" height="24" fill={steel} stroke={edge} />
        <path d="M125 272L127 239L141 246L137 272L135 305L121 298Z" fill={steel} stroke={edge} />
        <Bolt x={131} y={272} scale={1.8} />
        {[49, 156, 718].map((x) => (
          <Flange key={x} x={x} y={272} h={93} />
        ))}
        <path
          d="M257 230V284Q257 299 267 299T277 284V255Q277 245 285 245T293 255V284Q293 299 302 299T311 284V255Q311 245 319 245T327 255V230"
          fill="none"
          stroke="#ad5b31"
          strokeWidth="5"
        />
        {[257, 327].map((x) => (
          <Union key={x} x={x} y={228} rotate={90} gold scale={0.8} />
        ))}
        <rect x="642" y="216" width="8" height="63" rx="3" fill={shaft} stroke={edge} />
        <Union x={646} y={227} rotate={90} scale={0.91} gold />
        <rect x="633" y="196" width="26" height="23" rx="2" fill={enamel} stroke={edge} />
        <text x="667" y="211" fill={muted} fontSize="12">
          TT-601
        </text>
        {[204, 373, 560, 762].map((x) => (
          <Arrow key={x} x={x} y={272} color={blue} />
        ))}
        <g textAnchor="middle">
          <text x="100" y="215">
            Blower
          </text>
          <text x="292" y="333">
            Heater
          </text>
          <text x="501" y="333" fontFamily={mono}>
            θ {i.deadTime_theta_s} s · Delayed MV {pct(p.delayedActuator_Udel)}
          </text>
          <text x="400" y="382" fill={muted}>
            First order · Kp {i.processGain_Kp} · τ {i.timeConstant_tau_s} s ·{' '}
            {open ? 'PV monitored only' : 'PV returned to controller'}
          </text>
        </g>
      </Bench>
      <div className="bench-inspect">
        <button
          type="button"
          className="flex gap-2 items-center px-3 rounded bg-sky-700 text-white cursor-pointer"
          onClick={onTogglePlay}
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />} {isPlaying ? 'Pause' : 'Play'}{' '}
          response
        </button>
        <label>
          Sample
          <input
            type="range"
            min={0}
            max={r.timeSeries.length - 1}
            value={Math.round(p.time_s / i.timeStep_dt_s)}
            onChange={(e) => onScrubTime(r.timeSeries[Number(e.target.value)].time_s)}
          />
        </label>
        <output>
          {p.time_s.toFixed(2)} s · MV {pct(p.actuatorOutput_Uact)} · PV {pct(p.processOutput_Y)}
        </output>
      </div>
      <Notes>
        The duct illustrates the loop. Percentages are normalized signals.{' '}
        {open
          ? 'The manual command bypasses the controller.'
          : `P ${pct(p.proportionalTerm_P)} · I ${pct(p.integralTerm_I)} · D ${pct(p.derivativeTerm_D)}`}
      </Notes>
      <LabModelScopeDisclosure
        badge="First order plus dead time"
        summary={'θ/τ = ' + r.controllabilityRatio_theta_over_tau.toFixed(3)}
      >
        These are normalized signals. The span bar shows actuator output between configured limits.
        The load enters as an equivalent manipulated input. The solver calculates no temperatures,
        air speeds or heater powers. Metrics cover the entire run.
      </LabModelScopeDisclosure>
    </InstrumentCanvasFrame>
  );
}
