export interface Series {
  label: string;
  color: string;
  points: { x: number; y: number }[];
  dashed?: boolean;
}

/** Minimal responsive SVG line chart (0–100 y-axis) with level bands. */
export function LineChart({ series, xLabel = "Week", height = 180, bands = true }: { series: Series[]; xLabel?: string; height?: number; bands?: boolean }) {
  const W = 320;
  const H = height;
  const pad = { l: 28, r: 8, t: 8, b: 22 };
  const maxX = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.x)));
  const sx = (x: number) => pad.l + (x / maxX) * (W - pad.l - pad.r);
  const sy = (y: number) => pad.t + (1 - y / 100) * (H - pad.t - pad.b);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Projected improvement chart">
      {bands && (
        <>
          <rect x={pad.l} y={sy(100)} width={W - pad.l - pad.r} height={sy(80) - sy(100)} fill="#2dd4bf" opacity="0.06" />
          <rect x={pad.l} y={sy(80)} width={W - pad.l - pad.r} height={sy(50) - sy(80)} fill="#f59e0b" opacity="0.06" />
          <text x={W - pad.r - 2} y={sy(97)} textAnchor="end" fontSize="8" fill="#2dd4bf">Expert</text>
          <text x={W - pad.r - 2} y={sy(77)} textAnchor="end" fontSize="8" fill="#ffb547">Intermediate</text>
          <text x={W - pad.r - 2} y={sy(47)} textAnchor="end" fontSize="8" fill="#f472b6">Beginner</text>
        </>
      )}
      {[0, 25, 50, 75, 100].map((y) => (
        <g key={y}>
          <line x1={pad.l} x2={W - pad.r} y1={sy(y)} y2={sy(y)} stroke="#2a2639" strokeWidth="0.5" />
          <text x={pad.l - 4} y={sy(y) + 3} textAnchor="end" fontSize="8" fill="#8b85a3">{y}</text>
        </g>
      ))}
      {Array.from({ length: maxX + 1 }, (_, i) => i)
        .filter((i) => i % Math.ceil(maxX / 6) === 0 || i === maxX)
        .map((i) => (
          <text key={i} x={sx(i)} y={H - 8} textAnchor="middle" fontSize="8" fill="#8b85a3">{i}</text>
        ))}
      <text x={pad.l} y={H - 0.5} fontSize="7" fill="#8b85a3">{xLabel}</text>
      {series.map((s) => (
        <g key={s.label}>
          <polyline
            fill="none"
            stroke={s.color}
            strokeWidth="2"
            strokeDasharray={s.dashed ? "4 3" : undefined}
            strokeLinejoin="round"
            points={s.points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ")}
          />
          {s.points.length > 0 && (
            <circle cx={sx(s.points[s.points.length - 1].x)} cy={sy(s.points[s.points.length - 1].y)} r="2.5" fill={s.color} />
          )}
        </g>
      ))}
    </svg>
  );
}

export function BarChart({ data, height = 120, unit = "min" }: { data: { label: string; value: number; highlight?: boolean }[]; height?: number; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1.5" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[10px] text-ink-400">{d.value ? `${Math.round(d.value)}` : ""}</span>
          <div
            className={`w-full rounded-t-md ${d.highlight ? "bg-saffron-500" : "bg-ink-600"}`}
            style={{ height: `${(d.value / max) * (height - 36)}px`, minHeight: d.value ? 4 : 2 }}
            title={`${Math.round(d.value)} ${unit}`}
          />
          <span className="text-[10px] text-ink-400">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export const SERIES_COLORS = ["#ffb547", "#f472b6", "#2dd4bf", "#a78bfa", "#60a5fa", "#f87171"];
