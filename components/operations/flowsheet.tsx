import { useState } from 'react';
import { Bench, Flow } from '../lab-shared/viz/bench';
import { Arrow, Display, edge, steel, ink, muted, Readout } from '../lab-shared/viz/apparatus';
import type { RigProps } from './hardware';
import { fmt } from '@/lib/study/model';
import { val } from '@/lib/operations/model';

type Route = [string, number, number, number, number, number?];
const material: Route[] = [
  ['M18 163H126', 69, 133, 110, 163],
  ['M174 163H254', 214, 133, 236, 163],
  ['M294 163H392', 341, 133, 370, 163],
  ['M274 143V51H620V139', 440, 24, 590, 51],
  ['M466 163H596', 531, 133, 573, 163],
  ['M429 215V239H315V256', 493, 225, 345, 239, 180],
  ['M335 276H780', 680, 247, 760, 276],
  ['M315 296V340H150V187', 235, 310, 150, 211, -90],
  ['M644 163H782', 713, 133, 764, 163],
];
const thermal: Route[] = [
  ['M20 98H155V166H238', 80, 68, 214, 166],
  ['M20 266H155V202H238', 80, 236, 214, 202],
  ['M298 184H492', 395, 150, 465, 184],
  ['M584 184H777', 682, 150, 746, 184],
];
export function Flowsheet({ r, exp, s, fraction }: RigProps) {
  const [index, select] = useState(0);
  const heat = exp.id === 'energy',
    paths = heat ? thermal : material;
  const [streams, units] = r.tables!;
  const all = [...streams.rows, ...units.rows.slice(0, -1)];
  const title = String(all[index][0]);
  const labels = (index < paths.length ? streams : units).headers;
  const detail = all[index]
    .slice(1)
    .map((v, k) => labels[k + 1] + ' ' + (typeof v === 'number' ? fmt(v) : v))
    .join('  ·  ');
  const readings: Record<string, string> = heat
    ? { Duty: val(s.Q, 'kW'), Outlet: val(s.T, '°C') }
    : { Product: val(s.product, 'kg/h'), Purge: val(s.purge, 'kg/h') };
  function equipment(k: number, x: number, y: number, kind: string) {
    const j = k + streams.rows.length;
    return (
      <g
        transform={'translate(' + x + ' ' + y + ')'}
        onClick={() => select(j)}
        key={j}
        cursor="pointer"
      >
        <title>{String(all[j][0])}</title>
        <g stroke={index === j ? '#da8731' : edge} strokeWidth="2" fill={steel}>
          {kind === 'Splitter' ? (
            <path d="M-20 0L0 -20 20 0 0 20Z" />
          ) : kind === 'Separator' ? (
            <>
              <rect x="-37" y="-52" width="74" height="104" rx="22" />
              <path d="M-36 9H36V30Q36 51 15 51H-15Q-36 51 -36 30Z" fill="#79b9bc" />
              <path d="M-28 -29H28M-28 -23H28" strokeDasharray="4 2" />
            </>
          ) : kind === 'Trim' ? (
            <>
              <circle r={46} />
              <path d="M-46 0H-23L-12 -19 12 19 23 0H46" fill="none" />
            </>
          ) : (
            <circle r={heat ? 35 : 24} />
          )}
        </g>
        <text textAnchor="middle" y={kind === 'Trim' ? 35 : 5} fill={edge} fontSize={12}>
          {String(all[j][0]).split(' ')[0]}
        </text>
      </g>
    );
  }
  return (
    <>
      <Bench
        height={365}
        label="Process flow diagram. Inspect stream and equipment data using the controls below."
        readings={readings}
      >
        {paths.map(([d, x, y, ax, ay, angle], k) => {
          const row = streams.rows[k],
            rate = Number(row[1]) * (heat ? 1 : fraction);
          const color = index === k ? '#ca7622' : ink;
          return (
            <g key={d} cursor="pointer" onClick={() => select(k)}>
              <title>{String(row[0])}</title>
              <path d={d} stroke="transparent" strokeWidth="18" fill="none" />
              <path
                d={d}
                stroke={color}
                strokeWidth={rate ? 3 : 1}
                strokeDasharray={rate ? '' : '4 5'}
                fill="none"
                strokeLinejoin="round"
              />
              {rate > 0 && (
                <>
                  <Flow d={d} rate={0.4} color="#60bdb1" />
                  <Arrow x={ax} y={ay} rotate={angle} color={color} />
                </>
              )}
              <text x={x} y={y} textAnchor="middle" fill={color}>
                {String(row[0]).split(' ')[0]} · {fmt(rate)}
              </text>
              <text x={x} y={y + 15} textAnchor="middle" fill={muted} fontSize="11">
                {!rate
                  ? '—'
                  : heat
                    ? val(k === 3 ? s.T : Number(row[4]), '°C')
                    : val(Number(row[4]), '% A')}
              </text>
            </g>
          );
        })}
        {heat ? (
          <>
            {equipment(0, 268, 184, 'Blend')}
            {equipment(1, 538, 184, 'Trim')}
            <path d="M538 72V138" stroke={s.Q < 0 ? '#428fc2' : '#cb6d50'} strokeWidth="3" />
            {s.Q !== 0 && <Arrow x={538} y={105} rotate={s.Q > 0 ? 90 : -90} />}
            <Display x={538} y={43} width={160} label="E1 · DUTY" value={val(s.Q, 'kW')} />
            <Readout x={266} y={273} label="M1 · MIXED" value={val(r.outputs.mixed, '°C')} />
            <Readout x={668} y={273} label="E1 · OUTLET" value={val(s.T, '°C')} />
            <text x="30" y="331">
              Stream · kg/s
            </text>
          </>
        ) : (
          <>
            {equipment(0, 150, 163, 'Blend')}
            {equipment(1, 274, 163, 'Splitter')}
            {equipment(2, 429, 163, 'Separator')}
            {equipment(3, 315, 276, 'Splitter')}
            {equipment(4, 620, 163, 'Blend')}
            <Readout x={26} y={31} label="S9 · PRODUCT" value={val(s.product, 'kg/h')} />
            <text x={777} y={323} textAnchor="end">
              Stream · kg/h
            </text>
            <text x={777} y={342} textAnchor="end" fill={muted}>
              Composition · mass %
            </text>
          </>
        )}
      </Bench>
      <div className="px-4 py-2 text-xs space-y-2">
        <div role="group" aria-label="Inspect flowsheet" className="flex flex-wrap gap-1">
          {all.map(([id], j) => (
            <button
              key={id}
              type="button"
              aria-label={String(id)}
              aria-pressed={j === index}
              className="border border-slate-500/30 rounded px-2 py-1.5 aria-pressed:bg-teal-700 aria-pressed:text-white"
              onClick={() => select(j)}
            >
              {String(id).split(' ')[0]}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="leading-5">
          <strong>
            {title} · {index < paths.length ? 'Full run' : heat ? 'kW' : 'kg/h'}
          </strong>{' '}
          {detail}
        </p>
      </div>
    </>
  );
}
