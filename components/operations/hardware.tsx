import type { Experiment, Inputs, Run } from '@/lib/operations/model';
import {
  Bolt,
  Flange,
  Rail,
  Stand,
  edge,
  glass,
  shaft,
  steel,
  water,
} from '../lab-shared/viz/apparatus';
export type RigProps = {
  exp: Experiment;
  i: Inputs;
  r: Run;
  s: Inputs;
  fraction: number;
  move: (n: number) => void;
};
export const repeat = (count: number, fn: (k: number) => React.ReactNode) =>
  Array.from({ length: count }, (_, k) => fn(k));

export function Tower({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Rail x={245} y={324} w={310} />
      {[300, 500].map((x) => (
        <g key={x}>
          <Stand x={x} y={43} base={324} width={46} />
          {[50, 278].map((y) => (
            <g key={y}>
              <rect
                x={x - 13}
                y={y - 6}
                width="44"
                height="12"
                fill={steel}
                stroke={edge}
                transform={x > 400 ? 'translate(-18 0)' : undefined}
              />
              <Bolt x={x} y={y} />
            </g>
          ))}
        </g>
      ))}
      <rect
        x="326"
        y="29"
        width="148"
        height="269"
        rx="16"
        fill="#d7e9ec"
        stroke={edge}
        strokeWidth="2"
      />
      {children}
      <rect x="326" y="45" width="148" height="236" fill={glass} stroke={edge} />
      {[50, 278].map((y) => (
        <Flange key={y} x={400} y={y} h={184} rotate={90} />
      ))}
      {[22, 289].map((y) => (
        <rect key={y} x="326" y={y} width="148" height="11" rx="4" stroke={edge} fill={steel} />
      ))}
    </>
  );
}
export function Receiver({ x, fill = 0.5 }: { x: number; fill?: number }) {
  return (
    <g transform={'translate(' + x + ' 320)'} stroke={edge}>
      <rect x="-54" y="0" width="108" height="8" rx="2" fill={steel} />
      <path d="M-39 -78V-6Q-39 0 -33 0H33Q39 0 39 -6V-78" fill="#cee9ed" fillOpacity=".5" />
      <rect x="-37" y={-2 - 70 * fill} width="74" height={70 * fill} fill={water} stroke="none" />
      <rect x="-40" y="-78" width="80" height="77" rx="4" fill={glass} />
      <rect x="-43" y="-81" width="86" height="5" rx="2" fill={shaft} />
      {repeat(7, (k) => (
        <path key={k} d={'M10 ' + (-10 - 10 * k) + 'h' + (k % 2 ? 10 : 18)} />
      ))}
    </g>
  );
}
export function Mesh({ y }: { y: number }) {
  return (
    <g>
      <rect x="328" y={y} width="144" height="8" fill={steel} stroke={edge} />
      {repeat(18, (k) => (
        <rect key={k} x={331 + 8 * k} y={y + 1} width="3" height="6" fill={edge} />
      ))}
    </g>
  );
}
