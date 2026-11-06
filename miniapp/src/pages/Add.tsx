import { useMemo, useState } from 'react';
import { searchFoods } from '../data/foods';
import { calcMacros, MEAL_TYPES, todayISO } from '../lib/types';
import type { FoodItem, MealType } from '../lib/types';
import { useStore } from '../lib/store';
import { haptic } from '../lib/telegram';

function guessMealType(): MealType {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 22) return 'dinner';
  return 'snack';
}

export default function Add() {
  const { meals, addMeal } = useStore();
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState(100);
  const [mealType, setMealType] = useState<MealType>(guessMealType());

  const results = useMemo(() => searchFoods(q).slice(0, 30), [q]);

  // недавние блюда (топ-6 по частоте)
  const recent = useMemo(() => {
    const cnt = new Map<string, number>();
    meals.forEach((m) => cnt.set(m.foodId, (cnt.get(m.foodId) ?? 0) + 1));
    return [...cnt.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id]) => searchFoods('').find((f) => f.id === id))
      .filter(Boolean) as FoodItem[];
  }, [meals]);

  const macros = selected ? calcMacros(selected, grams) : null;

  const confirm = () => {
    if (!selected || !macros) return;
    const now = new Date();
    addMeal({
      foodId: selected.id,
      name: selected.name,
      emoji: selected.emoji,
      grams,
      ...macros,
      mealType,
      date: todayISO(),
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    });
    haptic('success');
    setSelected(null);
    setQ('');
    alert(`Добавлено: ${selected.name} — ${macros.kcal} ккал. Питомец сыт! 🎉`);
  };

  if (selected) {
    return (
      <div className="page">
        <button className="back" onClick={() => setSelected(null)}>← Назад</button>
        <div className="card">
          <div className="sel-head">
            <span className="sel-emoji">{selected.emoji}</span>
            <div>
              <div className="sel-name">{selected.name}</div>
              <div className="sel-sub">{selected.kcal} ккал / 100 г · Б{selected.protein} Ж{selected.fat} У{selected.carbs}</div>
            </div>
          </div>

          <label className="field">
            Порция, г
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={2000}
              value={grams}
              onChange={(e) => setGrams(Math.max(1, Math.min(2000, Number(e.target.value) || 1)))}
            />
          </label>
          <input
            className="slider"
            type="range"
            min={10}
            max={Math.max(500, selected.defaultPortion * 2)}
            step={10}
            value={grams}
            onChange={(e) => setGrams(Number(e.target.value))}
          />
          <div className="portion-btns">
            {[50, 100, selected.defaultPortion, 200, 300].map((v, i) => (
              <button key={i} className={grams === v ? 'chip active' : 'chip'} onClick={() => setGrams(v)}>
                {v} г
              </button>
            ))}
          </div>

          <div className="chips">
            {(Object.keys(MEAL_TYPES) as MealType[]).map((t) => (
              <button key={t} className={mealType === t ? 'chip active' : 'chip'} onClick={() => setMealType(t)}>
                {MEAL_TYPES[t].emoji} {MEAL_TYPES[t].label}
              </button>
            ))}
          </div>

          {macros && (
            <div className="preview-macros">
              <div><b>{macros.kcal}</b><small> ккал</small></div>
              <div>Б: <b>{macros.protein}</b></div>
              <div>Ж: <b>{macros.fat}</b></div>
              <div>У: <b>{macros.carbs}</b></div>
            </div>
          )}

          <button className="btn-primary big" onClick={confirm}>Записать в дневник 🍽️</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <input className="search" placeholder="🔍 Поиск блюда…" value={q} onChange={(e) => setQ(e.target.value)} />

      {recent.length > 0 && q === '' && (
        <div className="card">
          <div className="section-title">🕘 Недавние</div>
          <div className="chips">
            {recent.map((f) => (
              <button key={f.id} className="chip" onClick={() => { setSelected(f); setGrams(f.defaultPortion); }}>
                {f.emoji} {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="section-title">Каталог</div>
        {results.map((f) => (
          <div key={f.id} className="meal-row clickable" onClick={() => { setSelected(f); setGrams(f.defaultPortion); haptic('light'); }}>
            <div className="meal-emoji">{f.emoji}</div>
            <div className="meal-main">
              <div className="meal-name">{f.name}</div>
              <div className="meal-sub">{f.category}</div>
            </div>
            <div className="meal-kcal">{f.kcal}<small> ккал/100г</small></div>
          </div>
        ))}
        {results.length === 0 && <div className="empty">Ничего не найдено. Попробуй другое название.</div>}
      </div>
    </div>
  );
}
