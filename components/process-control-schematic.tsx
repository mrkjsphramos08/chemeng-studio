'use client';

import { Pause, Play } from 'lucide-react';
import type { ProcessControlResults, ProcessControlTimePoint } from '@/lib/process-control';
import { InstrumentCanvasFrame, LabModelScopeDisclosure } from './lab-shared';
import { Bench, NoSample, Notes, green, muted, steel } from './lab-shared/viz/bench';

interface Props {
  results: ProcessControlResults;
  activePoint?: ProcessControlTimePoint | null;
  isPlaying?: boolean;
  onTogglePlay: () => void;
  onScrubTime: (t: number) => void;
}

function pct(v: number) {
  return (Math.abs(v) >= 10000 ? v.toExponential(2) : (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)) + '%';
}

function Meter({
  x,
  title,
  value,
  sub,
  color = '#83dbff',
}: {
  x: number;
  title: string;
  value: string;
  sub: string;
  color?: string;
}) {
  return (
    <g transform={`translate(${x} 95)`} textAnchor="middle">
      <rect x="-82" width="164" height="115" rx="8" fill={steel} stroke="#415568" />
      <rect x="-78" y="4" width="156" height="107" rx="5" fill="#293d50" />
      <rect x="-69" y="34" width="138" height="45" rx="3" fill="#0b1d2a" stroke="#56738a" />
      <text y="23" fill="#e4edf3" fontSize="12" letterSpacing="1">
        {title}
      </text>
      <text y="64" fill={color} fontFamily="var(--font-mono)" fontSize={value.length > 8 ? 17 : 22}>
        {value}
      </text>
      <text y="99" fill="#f2f6fb" fontSize="12">
        {sub}
      </text>
      {[-72, 72].map((n) => (
        <circle key={n} cx={n} cy="11" r="2.5" fill="#94adbb" />
      ))}
    </g>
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
      title="IC-601 · Loop monitor"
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
          Command: pct(p.unconstrainedCommand_Ucmd),
          'Delayed input': pct(p.delayedActuator_Udel),
        }}
        height={302}
        label={`Time ${p.time_s} seconds, command ${pct(p.unconstrainedCommand_Ucmd)}, actuator ${pct(p.actuatorOutput_Uact)}, output ${pct(p.processOutput_Y)}.`}
      >
        <g textAnchor="middle">
          <text x="100" y="35">
            {open ? 'Manual step' : 'Setpoint'}
          </text>
          <text x="100" y="59" fontSize="16">
            {pct(open ? i.openLoopStep_du : p.setpoint_r)}
          </text>
          <text x="300" y="35">
            Actuator span
          </text>
          <rect x="225" y="49" width="150" height="10" rx="2" fill="var(--svg-stroke-subtle)" />
          <rect
            x="225"
            y="49"
            width={150 * pos}
            height="10"
            rx="2"
            fill={p.isSaturated ? '#da7825' : green}
          />
          <text x="500" y="35">
            Load disturbance
          </text>
          <text x="500" y="59" fontSize="16">
            {pct(p.disturbance_d)}
          </text>
          <text x="700" y="35">
            First-order process
          </text>
          <text x="700" y="59">
            Kp {i.processGain_Kp} · τ {i.timeConstant_tau_s} s
          </text>
        </g>
        <g stroke={muted} strokeWidth="2" fill="none">
          <path d="M100 67V94M94 85L100 92L106 85 M500 67V80H600V150M594 141L600 148L606 141" />
          {[182, 382, 582].map((x) => (
            <path key={x} transform={'translate(' + x + ' 151)'} d="M0 0H34M27 -6L34 0L27 6" />
          ))}
        </g>
        <Meter
          x={100}
          title={open ? 'MANUAL' : 'COMMAND · ' + i.controllerMode}
          value={pct(p.unconstrainedCommand_Ucmd)}
          sub={open ? 'No feedback' : 'Error ' + pct(p.error_e)}
        />
        <Meter
          x={300}
          title="ACTUATOR"
          value={pct(p.actuatorOutput_Uact)}
          sub={i.actuatorMin_Umin + ' to ' + i.actuatorMax_Umax + '% MV'}
          color={p.isSaturated ? '#ffbf79' : '#7de4d2'}
        />
        <Meter
          x={500}
          title="DELAYED MV"
          value={pct(p.delayedActuator_Udel)}
          sub={'Delay ' + i.deadTime_theta_s + ' s'}
        />
        <Meter
          x={700}
          title="OUTPUT · PV"
          value={pct(p.processOutput_Y)}
          sub={'t = ' + p.time_s.toFixed(2) + ' s'}
          color="#7de4d2"
        />
        {!open && (
          <path
            d="M700 210V265H100V210M94 219L100 212L106 219"
            stroke={green}
            strokeWidth="2.5"
            fill="none"
          />
        )}
        <text x="400" y="252" textAnchor="middle">
          {open ? 'Open loop · output is monitored only' : 'Unity feedback · error = setpoint − output'}
        </text>
      </Bench>
      <div className="bench-inspect">
        <button
          type="button"
          className="flex gap-2 items-center px-3 rounded bg-sky-700 text-white cursor-pointer"
          onClick={onTogglePlay}
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />} {isPlaying ? 'Pause' : 'Play'} response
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
        Displays follow the selected sample. Summary metrics cover the entire run.{' '}
        {open
          ? 'The manual command bypasses the controller.'
          : `P ${pct(p.proportionalTerm_P)} · I ${pct(p.integralTerm_I)} · D ${pct(p.derivativeTerm_D)}`}
      </Notes>
      <LabModelScopeDisclosure
        badge="First order plus dead time"
        summary={'θ/τ = ' + r.controllabilityRatio_theta_over_tau.toFixed(3)}
      >
        These are normalized signals. The span bar shows actuator output between configured limits. The
        load enters as an equivalent manipulated input. The model does not specify a valve characteristic
        or a vessel geometry.
      </LabModelScopeDisclosure>
    </InstrumentCanvasFrame>
  );
}
