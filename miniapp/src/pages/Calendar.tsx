import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { dailyNorm, MEAL_TYPES, todayISO } from '../lib/types';

const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const WEEKDAYS = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];

function iso(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export default function Calendar() {
  const { meals, profile, kcalByDate, removeMeal } = useStore();
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());

  const norm = dailyNorm(profile);

  // калории по датам за месяц (memo)
  const byDate = useMemo(() => {
    const map: Record<string, number> = {};
    meals.forEach((me) => { map[me.date] = (map[me.date] ?? 0) + me.kcal; });
    return map;
  }, [meals]);

  const firstDay = new Date(ym.y, ym.m, 1);
  const startWd = (firstDay.getDay() + 6) % 7; // Пн=0
  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(startWd).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const dayColor = (kcal: number) => {
    if (!kcal) return 'transparent';
    const p = kcal / norm;
    if (p > 1.05) return '#ff4d4f';
    if (p > 0.85) return '#ffa726';
    return '#4cd964';
  };

  const prevMonth = () => setYm(({ y, m }) => (m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }));
  const nextMonth = () => setYm(({ y, m }) => (m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }));

  const selMeals = meals.filter((mm) => mm.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time));
  const selKcal = selMeals.reduce((s, mm) => s + mm.kcal, 0);

  // график за последние 14 дней
  const chart = useMemo(() => {
    const arr: { date: string; kcal: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = iso(d.getFullYear(), d.getMonth(), d.getDate());
      arr.push({ date: key, kcal: byDate[key] ?? 0 });
    }
    return arr;
  }, [byDate]);
  const maxChart = Math.max(norm, ...chart.map((c) => c.kcal), 1);

  return (
    <div className="page">
      <div className="card">
        <div className="cal-head">
          <button onClick={prevMonth}>‹</button>
          <b>{MONTHS[ym.m]} {ym.y}</b>
          <button onClick={nextMonth}>›</button>
        </div>
        <div className="cal-grid weekdays">{WEEKDAYS.map((w) => <div key={w}>{w}</div>)}</div>
        <div className="cal-grid">
          {cells.map((d, i) => {
            if (d === null) return <div key={i} className="cal-cell empty-cell" />;
            const key = iso(ym.y, ym.m, d);
            const kcal = byDate[key] ?? 0;
            const isToday = key === todayISO();
            const isSel = key === selectedDate;
            return (
              <div
                key={i}
                className={`cal-cell${isSel ? ' sel' : ''}${isToday ? ' today' : ''}`}
                style={{ background: dayColor(kcal) }}
                onClick={() => setSelectedDate(key)}
              >
                <span>{d}</span>
                {kcal > 0 && <small>{kcal}</small>}
              </div>
            );
          })}
        </div>
      </div>

      {/* График за 14 дней */}
      <div className="card">
        <div className="section-title">📈 Калории за 14 дней</div>
        <div className="chart">
          {chart.map((c) => (
            <div key={c.date} className="bar-wrap" title={`${c.date}: ${c.kcal} ккал`}>
              <div
                className="bar"
                style={{
                  height: `${(c.kcal / maxChart) * 100}%`,
                  background: dayColor(c.kcal) === 'transparent' ? 'var(--tg-card)' : dayColor(c.kcal),
                }}
              />
              <small>{c.date.slice(-2)}</small>
            </div>
          ))}
          <div className="norm-line" style={{ bottom: `${(norm / maxChart) * 100}%` }}>норма {norm}</div>
        </div>
      </div>

      {/* День */}
      <div className="card">
        <div className="section-title">🗓 {selectedDate.split('-').reverse().join('.')} — {selKcal} ккал</div>
        {selMeals.length === 0 && <div className="empty">В этот день записей нет</div>}
        {selMeals.map((m) => (
          <div key={m.id} className="meal-row">
            <div className="meal-emoji">{m.emoji}</div>
            <div className="meal-main">
              <div className="meal-name">{m.name}</div>
              <div className="meal-sub">{m.time} · {MEAL_TYPES[m.mealType].label} · {m.grams} г</div>
            </div>
            <div className="meal-kcal">{m.kcal}<small> ккал</small></div>
            <button className="meal-del" onClick={() => removeMeal(m.id)}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
