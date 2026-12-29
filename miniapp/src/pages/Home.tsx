import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { dailyNorm, todayISO, MEAL_TYPES } from '../lib/types';
import type { MealType } from '../lib/types';
import CalorieRing from '../components/CalorieRing';
import PetSprite from '../components/PetSprite';
import { levelFromXp, levelTitle, computeMood, moodLabel, moodPhrase } from '../lib/petlogic';
import { haptic } from '../lib/telegram';

export default function Home({ onAdd }: { onAdd: () => void }) {
  const { meals, profile, pet, setPetMoodOnly, kcalByDate, streak, removeMeal, petThePet, checkAchievements } = useStore();
  const [filter, setFilter] = useState<MealType | 'all'>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [petted, setPetted] = useState(0);
  const today = todayISO();
  const norm = dailyNorm(profile);
  const consumed = kcalByDate(today);
  const lvl = levelFromXp(pet.xp);
  const entriesToday = meals.filter((m) => m.date === today).length;
  const mood = computeMood(consumed, norm, entriesToday);

  // синхронизируем настроение в стор (для графических индикаторов на других экранах)
  useEffect(() => {
    if (pet.mood !== mood) setPetMoodOnly({ ...pet, mood });
    const fresh = checkAchievements();
    if (fresh.length) {
      haptic('success');
      setToast(`🏆 Достижение: ${fresh.join(', ')}`);
      const t = setTimeout(() => setToast(null), 3500);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consumed, pet.xp]);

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

  const onPetTap = () => {
    if (petThePet()) {
      haptic('light');
      setPetted((x) => x + 1);
    } else {
      setToast(`${pet.name} уже достаточно внимания на сегодня 😊`);
      setTimeout(() => setToast(null), 2500);
    }
  };

  return (
    <div className="page">
      {toast && <div className="toast">{toast}</div>}

      {/* Питомец */}
      <div className="card pet-card" onClick={onPetTap} role="button" title="Погладить питомца">
        <div className="pet-visual">
          <PetSprite species={pet.species} size={130} petted={petted} mood={mood >= 70 ? 'happy' : mood >= 45 ? 'neutral' : 'sad'} />
        </div>
        <div className="pet-info">
          <div className="pet-name">{pet.name}</div>
          <div className="pet-sub">
            Уровень {lvl.level} · {levelTitle(lvl.level)} · {pet.xp} XP · 🔥 стрик {streak()} дн.
          </div>
          <div className="xp-bar"><div className="xp-fill" style={{ width: `${lvl.progress}%` }} /></div>
          <div className="pet-stats">
            <span>Сытость <b>{Math.min(100, Math.round(norm ? (consumed / norm) * 100 : 0))}%</b></span>
            <span>Настроение <b>{moodLabel(mood)}</b></span>
          </div>
          <div className="pet-hint">{moodPhrase(mood, pet.name)}</div>
          <div className="pet-hint small">👆 Нажми, чтобы погладить (+1 XP, до 5 раз в день)</div>
        </div>
      </div>

      {/* Кольцо калорийности */}
      <div className="card center">
        <div className="section-title-left">Твой рацион сегодня</div>
        <CalorieRing value={consumed} max={norm} />
        <div className="macros">
          <span>Б <b>{Math.round(dayMacros.p)} г</b></span>
          <span>Ж <b>{Math.round(dayMacros.f)} г</b></span>
          <span>У <b>{Math.round(dayMacros.c)} г</b></span>
        </div>
        <button className="btn-primary" onClick={onAdd}>＋ Добавить еду</button>
      </div>

      {/* Приёмы пищи за сегодня */}
      <div className="card">
        <div className="section-title-left">Сегодняшние приёмы пищи</div>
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
              <div className="meal-sub">{m.time} · {MEAL_TYPES[m.mealType].label} · {m.grams} г</div>
            </div>
            <div className="meal-kcal">{m.kcal}<small> ккал</small></div>
            <button className="meal-del" onClick={() => { haptic('light'); removeMeal(m.id); }} aria-label="Удалить">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
