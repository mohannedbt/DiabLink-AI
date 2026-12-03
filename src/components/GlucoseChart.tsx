import {useMemo, useState} from 'react';
import type {GlucoseReading} from '../types/diablink';
import {fmtDateTime} from '../lib/format';

/** Dependency-free SVG time-series with target band. */
export function GlucoseChart({readings, targetMin, targetMax, days}: {readings: GlucoseReading[]; targetMin: number; targetMax: number; days: number}) {
  const [hover, setHover] = useState<GlucoseReading | null>(null);
  const W = 760, H = 260, L = 38, R = 12, T = 12, B = 26;

  const {pts, yMax, t0, t1} = useMemo(() => {
    const t1 = Date.now();
    const t0 = t1 - days * 86400000;
    const rs = readings.filter((r) => +new Date(r.measuredAt) >= t0).sort((a, b) => a.measuredAt.localeCompare(b.measuredAt));
    const yMax = Math.max(300, Math.ceil((Math.max(0, ...rs.map((r) => r.value)) + 10) / 50) * 50);
    return {pts: rs, yMax, t0, t1};
  }, [readings, days]);

  const x = (t: number) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - v / yMax) * (H - T - B);
  const color = (v: number) => (v < 54 || v > 250 ? '#dc2626' : v < targetMin || v > targetMax ? '#d97706' : '#059669');
  const ticks = Array.from({length: 5}, (_, i) => t0 + ((t1 - t0) * i) / 4);

  if (!pts.length) return <p className="text-sm text-slate-500 py-12 text-center">Aucune mesure sur cette période.</p>;

  const path = pts.map((r, i) => `${i ? 'L' : 'M'}${x(+new Date(r.measuredAt)).toFixed(1)},${y(r.value).toFixed(1)}`).join(' ');

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Évolution de la glycémie">
        <rect x={L} y={y(targetMax)} width={W - L - R} height={y(targetMin) - y(targetMax)} fill="#10b981" opacity="0.1" />
        {[0, 70, 180, 250, yMax].filter((v, i, a) => a.indexOf(v) === i).map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeDasharray={v === 0 ? '' : '3 4'} />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#64748b">{v}</text>
          </g>
        ))}
        {ticks.map((t, i) => (
          <text key={t} x={x(t)} y={H - 8} textAnchor={i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'} fontSize="10" fill="#64748b">
            {new Date(t).toLocaleDateString('fr-FR', {day: '2-digit', month: 'short'})}
          </text>
        ))}
        <path d={path} fill="none" stroke="#94a3b8" strokeWidth="1.2" />
        {pts.map((r) => (
          <circle key={r.id} cx={x(+new Date(r.measuredAt))} cy={y(r.value)} r={hover?.id === r.id ? 6 : 3.5} fill={color(r.value)} stroke="#fff" strokeWidth="1.5" onMouseEnter={() => setHover(r)} onMouseLeave={() => setHover(null)} />
        ))}
      </svg>
      {hover && (
        <div className="absolute top-1 right-2 text-xs bg-slate-900 text-white rounded-lg px-3 py-2 shadow pointer-events-none">
          <b>{hover.value} mg/dL</b> · {fmtDateTime(hover.measuredAt)}
          {hover.note && <div className="opacity-80">{hover.note}</div>}
        </div>
      )}
    </div>
  );
}
