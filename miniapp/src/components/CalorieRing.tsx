interface RingProps {
  value: number; // потреблено
  max: number; // норма
  size?: number;
}

/** Кольцо прогресса калорийности дня */
export default function CalorieRing({ value, max, size = 160 }: RingProps) {
  const pct = max > 0 ? Math.min(value / max, 1.25) : 0;
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  const over = value > max;
  const color = over ? '#ff4d4f' : pct > 0.8 ? '#ffa726' : '#4cd964';

  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--tg-card, #e9edf0)" strokeWidth={12} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={12}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c * Math.min(pct, 1)} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray .5s ease' }}
        />
      </svg>
      <div className="ring-label">
        <div className="ring-kcal">{value}</div>
        <div className="ring-max">из {max} ккал</div>
        {over && <div className="ring-over">+{value - max}</div>}
      </div>
    </div>
  );
}
