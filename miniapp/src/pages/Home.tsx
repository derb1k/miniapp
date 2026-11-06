import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { dailyNorm, todayISO, MEAL_TYPES } from '../lib/types';
import type { MealType } from '../lib/types';
import CalorieRing from '../components/CalorieRing';
import { petStage, petMoodEmoji } from '../lib/pet';
import { userName } from '../lib/telegram';

export default function Home({ onAdd }: { onAdd: () => void }) {
  const { meals, profile, pet, kcalByDate, streak, removeMeal } = useStore();
  const [filter, setFilter] = useState<MealType | 'all'>('all');
  const today = todayISO();
  const norm = dailyNorm(profile);
  const consumed = kcalByDate(today);
  const stage = petStage(pet.xp);

  const todays = useMemo(
    () =>
      meals
        .filter((m) => m.date === today && (filter === 'all' || m.mealType === filter))
        .sort((a, b) => a.time.localeCompare(b.time)),
    [meals, today, filter],
  );

  const dayMacros = todays.reduce(
    (acc, m) => ({ p: acc.p + m.protein, f: acc.f + m.fat, c: acc.c + m.carbs }),
    { p: 0, f: 0, c: 0 },
  );

  return (
    <div className="page">
      {/* Питомец */}
      <div className="pet-card">
        <div className="pet-emoji" title={`${stage.title} • ур. ${stage.level}`}>
          {petMoodEmoji(pet.mood)}
        </div>
        <div className="pet-info">
          <div className="pet-name">{pet.name}</div>
          <div className="pet-sub">
            {stage.title}, ур. {stage.level} · 🔥 стрик {streak()} дн.
          </div>
          <div className="xp-bar">
            <div className="xp-fill" style={{ width: `${stage.progress}%` }} />
          </div>
          <div className="pet-hint">
            {consumed === 0
              ? `${userName()}, я проголодался! Добавь свой первый приём пищи 🍽️`
              : consumed <= norm
                ? 'Сыт и доволен! Ты молодец 😻'
                : 'Ой, мы переели... завтра полегче? 🙈'}
          </div>
        </div>
      </div>

      {/* Кольцо калорийности */}
      <div className="card center">
        <CalorieRing value={consumed} max={norm} />
        <div className="macros">
          <span>Б <b>{Math.round(dayMacros.p)} г</b></span>
          <span>Ж <b>{Math.round(dayMacros.f)} г</b></span>
          <span>У <b>{Math.round(dayMacros.c)} г</b></span>
        </div>
        <button className="btn-primary" onClick={onAdd}>+ Добавить еду</button>
      </div>

      {/* Приёмы пищи за сегодня */}
      <div className="card">
        <div className="chips">
          <button className={filter === 'all' ? 'chip active' : 'chip'} onClick={() => setFilter('all')}>Всё</button>
          {(Object.keys(MEAL_TYPES) as MealType[]).map((t) => (
            <button key={t} className={filter === t ? 'chip active' : 'chip'} onClick={() => setFilter(t)}>
              {MEAL_TYPES[t].emoji} {MEAL_TYPES[t].label}
            </button>
          ))}
        </div>

        {todays.length === 0 && <div className="empty">Пока нет записей за сегодня</div>}

        {todays.map((m) => (
          <div key={m.id} className="meal-row">
            <div className="meal-emoji">{m.emoji}</div>
            <div className="meal-main">
              <div className="meal-name">{m.name}</div>
              <div className="meal-sub">
                {m.time} · {MEAL_TYPES[m.mealType].label} · {m.grams} г
              </div>
            </div>
            <div className="meal-kcal">{m.kcal}<small> ккал</small></div>
            <button className="meal-del" onClick={() => removeMeal(m.id)} aria-label="Удалить">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
