import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { dailyNorm } from '../lib/types';

const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function Stats({ onAchievements }: { onAchievements?: () => void }) {
  const { meals, profile } = useStore();
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const norm = dailyNorm(profile);

  const byDate = useMemo(() => {
    const map: Record<string, { kcal: number; p: number; f: number; c: number }> = {};
    meals.forEach((m) => {
      const e = (map[m.date] ??= { kcal: 0, p: 0, f: 0, c: 0 });
      e.kcal += m.kcal; e.p += m.protein; e.f += m.fat; e.c += m.carbs;
    });
    return map;
  }, [meals]);

  const series = useMemo(() => {
    const arr: { date: string; kcal: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = iso(d);
      arr.push({ date: key, kcal: byDate[key]?.kcal ?? 0 });
    }
    return arr;
  }, [byDate, days]);

  const nonEmpty = series.filter((s) => s.kcal > 0);
  const avgKcal = nonEmpty.length ? Math.round(nonEmpty.reduce((s, x) => s + x.kcal, 0) / nonEmpty.length) : 0;
  const sumMacros = nonEmpty.map((s) => byDate[s.date]).reduce((a, b) => ({ p: a.p + (b?.p ?? 0), f: a.f + (b?.f ?? 0), c: a.c + (b?.c ?? 0) }), { p: 0, f: 0, c: 0 });
  const n = Math.max(1, nonEmpty.length);
  const maxChart = Math.max(norm, ...series.map((s) => s.kcal), 1);

  const dayColor = (kcal: number) => {
    if (!kcal) return 'var(--tg-card)';
    const p = kcal / norm;
    if (p > 1.05) return '#ff4d4f';
    if (p > 0.85) return '#ffa726';
    return '#4cd964';
  };

  const now = new Date();

  return (
    <div className="page">
      <div className="card">
        <div className="section-title-left">📊 Статистика</div>
        <div className="small-text muted">{MONTHS[now.getMonth()]} {now.getFullYear()} · небольшие шаги складываются в привычку</div>
        <div className="chips" style={{ marginTop: 10 }}>
          {([7, 14, 30] as const).map((d) => (
            <button key={d} className={days === d ? 'chip active' : 'chip'} onClick={() => setDays(d)}>{d} дней</button>
          ))}
        </div>
        <div className="stats-grid">
          <div className="stat"><b>{avgKcal}</b><small>среднее ккал/день</small></div>
          <div className="stat"><b>{Math.round(sumMacros.p / n)} г</b><small>средний белок</small></div>
          <div className="stat"><b>{nonEmpty.length}</b><small>дней с записями</small></div>
        </div>
      </div>

      <div className="card">
        <div className="section-title-left">Калории по дням</div>
        <div className="chart">
          {series.map((c) => (
            <div key={c.date} className="bar-wrap" title={`${c.date.split('-').reverse().join('.')} : ${c.kcal} ккал`}>
              <div className="bar" style={{ height: `${(c.kcal / maxChart) * 100}%`, background: dayColor(c.kcal) }} />
              <small>{days <= 14 ? c.date.slice(-2) : c.date.slice(8, 10)}</small>
            </div>
          ))}
          <div className="norm-line" style={{ bottom: `${(norm / maxChart) * 100}%` }}>цель {norm}</div>
        </div>
        <div className="small-text muted legend">● Потреблено &nbsp; — Цель {norm} ккал</div>
      </div>

      <div className="card">
        <div className="section-title-left">Достижения</div>
        <button className="btn-primary" onClick={onAchievements}>🏆 Открыть достижения и уровни</button>
      </div>

      <div className="card">
        <div className="section-title-left">Среднее БЖУ за период</div>
        <div className="macros">
          <span>Б <b>{Math.round(sumMacros.p / n)} г</b></span>
          <span>Ж <b>{Math.round(sumMacros.f / n)} г</b></span>
          <span>У <b>{Math.round(sumMacros.c / n)} г</b></span>
        </div>
      </div>
    </div>
  );
}
