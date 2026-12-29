import { useEffect, useMemo, useRef, useState } from 'react';
import { searchFoods, portionToPer100, per100ToPortion } from '../data/foods';
import type { FoodValues } from '../data/foods';
import { computeTotals } from '../lib/nutrition';
import { calcMacros, MEAL_TYPES, todayISO } from '../lib/types';
import type { FoodItem, MealType } from '../lib/types';
import { useStore } from '../lib/store';
import { haptic } from '../lib/telegram';
import { searchOFFDebounced, cancelOFFSearch } from '../lib/api';

function guessMealType(): MealType {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 22) return 'dinner';
  return 'snack';
}

type NutritionMode = '100' | 'portion';

interface Props {
  onClose: () => void;
  /** день, в который добавляем запись (из экрана дня) */
  date?: string;
  preselectedType?: MealType;
}

export default function Add({ onClose, date, preselectedType }: Props) {
  const { meals, addMeal } = useStore();
  const targetDate = date ?? todayISO();
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<FoodItem | null>(null);
  const [grams, setGramsRaw] = useState(100);
  // Позволяет полностью стереть поле веса (пустая строка), а не залипать на 1/0
  const gramsDraftRef = useRef(false);
  const setGrams = (v: number) => { gramsDraftRef.current = false; setGramsRaw(v); };
  const onGramsChange = (raw: string) => {
    gramsDraftRef.current = true;
    setGramsRaw(raw === '' ? 0 : Math.max(0, Math.min(2000, Number(raw) || 0)));
  };
  const onGramsBlur = () => {
    if (gramsDraftRef.current) {
      gramsDraftRef.current = false;
      setGramsRaw((g) => (g < 1 ? 1 : g));
    }
  };
  const [mealType, setMealType] = useState<MealType>(preselectedType ?? guessMealType());
  // режим ввода КБЖУ: на 100 г или на всю порцию (по ТЗ)
  const [mode, setMode] = useState<NutritionMode>('100');
  const [manual, setManual] = useState(false);
  const [mName, setMName] = useState('');
  const [mVal, setMVal] = useState<FoodValues>({ kcal: 150, protein: 5, fat: 4, carbs: 20 });
  const [toast, setToast] = useState<string | null>(null);

  const results = useMemo(() => searchFoods(q).slice(0, 30), [q]);

  // расширенная база: магазинные товары из Open Food Facts (через сервер-прокси)
  const [offItems, setOffItems] = useState<FoodItem[]>([]);
  const [offLoading, setOffLoading] = useState(false);
  const [offFailed, setOffFailed] = useState(false);
  const offSeq = useRef(0);

  // единый смешанный список: локальный каталог + магазинные товары (без дублей)
  const mergedResults = useMemo(() => {
    const seen = new Set(results.map((f) => f.name.toLowerCase().trim()));
    const extra = offItems.filter((f) => !seen.has(f.name.toLowerCase().trim()));
    return [...results, ...extra];
  }, [results, offItems]);

  // отменяем незавершённый/отложенный OFF-поиск при размонтировании экрана
  useEffect(() => cancelOFFSearch, []);

  const onQuery = (value: string) => {
    setQ(value);
    setOffItems([]);
    setOffFailed(false);
    if (value.trim().length < 2) {
      setOffLoading(false);
      cancelOFFSearch(); // очистка строки — убиваем предыдущий запрос
      return;
    }
    setOffLoading(true);
    const seq = ++offSeq.current;
    searchOFFDebounced(value, (items, failed) => {
      // игнорируем «устаревшие» ответы, если запрос уже сменился
      if (seq === offSeq.current) {
        setOffItems(items);
        setOffFailed(failed);
        setOffLoading(false);
      }
    });
  };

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

  const basePer100: FoodValues = selected
    ? { kcal: selected.kcal, protein: selected.protein, fat: selected.fat, carbs: selected.carbs }
    : mVal;

  // единая точка пересчёта (src/lib/nutrition.ts) — без дублирования формул в компоненте
  const totals: FoodValues = computeTotals(basePer100, grams, mode);

  const pick = (f: FoodItem) => {
    setSelected(f);
    setManual(false);
    setGrams(f.defaultPortion);
    setMode('100');
    haptic('light');
  };

  const showToast = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(null), 2200);
  };

  const confirm = () => {
    const name = manual ? mName.trim() : selected?.name?.trim();
    if (!name || grams <= 0) {
      showToast('Укажи название и вес порции');
      return;
    }
    if (!manual && !selected) return;
    const now = new Date();
    addMeal({
      foodId: selected?.id ?? 'custom',
      name,
      emoji: selected?.emoji ?? '🍽️',
      grams,
      kcal: Math.round(totals.kcal),
      protein: +(totals.protein ?? 0).toFixed(1),
      fat: +(totals.fat ?? 0).toFixed(1),
      carbs: +(totals.carbs ?? 0).toFixed(1),
      mealType,
      date: targetDate,
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    });
    haptic('success');
    showToast(`Записано: ${name} · ${Math.round(totals.kcal)} ккал. Питомец получил XP! 🎉`);
    setTimeout(onClose, 700);
  };

  const switchMode = (next: NutritionMode) => {
    if (next === mode) return;
    if (!selected) {
      // для ручного ввода пересчитываем уже набранные значения
      const converted = next === 'portion' ? per100ToPortion(mVal, grams) : portionToPer100(mVal, grams);
      setMVal(converted);
    }
    setMode(next);
  };

  const setBase = (val: number, key: keyof FoodValues) => {
    if (selected) {
      // правка значений продукта из справочника — переходим в ручной режим с его данными
      const cur: FoodValues = { kcal: selected.kcal, protein: selected.protein, fat: selected.fat, carbs: selected.carbs };
      const shown: FoodValues = mode === 'portion' ? per100ToPortion(cur, grams) : cur;
      setMVal({ ...shown, [key]: val });
      setManual(true);
      setMName(selected.name);
      setSelected(null);
    } else {
      setMVal({ ...mVal, [key]: val });
    }
  };

  const label = mode === 'portion' ? '/ порция' : '/ 100 г';
  const inputs: FoodValues = mode === 'portion' && selected
    ? per100ToPortion({ kcal: selected.kcal, protein: selected.protein, fat: selected.fat, carbs: selected.carbs }, grams)
    : basePer100;

  // -------- Экран выбора продукта --------
  if (!selected && !manual) {
    return (
      <div className="page">
        {toast && <div className="toast">{toast}</div>}
        <button className="back" onClick={onClose}>← Назад</button>
        <input className="search" placeholder="🔍 Поиск блюда…" value={q} onChange={(e) => onQuery(e.target.value)} autoFocus />

        {recent.length > 0 && q === '' && (
          <div className="card">
            <div className="section-title">🕘 Недавние</div>
            <div className="chips">
              {recent.map((f) => (
                <button key={f.id} className="chip" onClick={() => pick(f)}>
                  {f.emoji} {f.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="card">
          <div className="section-title">Каталог {offItems.length > 0 && `· всего ${mergedResults.length}`}</div>
          {mergedResults.map((f) => (
            <div key={f.id} className="meal-row clickable" onClick={() => pick(f)}>
              <div className="meal-emoji">{f.emoji}</div>
              <div className="meal-main">
                <div className="meal-name">{f.name}</div>
                <div className="meal-sub">{f.category}</div>
              </div>
              <div className="meal-kcal">{f.kcal}<small> ккал/100г</small></div>
            </div>
          ))}
          {mergedResults.length === 0 && q.trim().length < 2 && <div className="empty">Начни вводить название блюда…</div>}
          {mergedResults.length === 0 && offLoading && <div className="empty">Ищем по большой базе…</div>}
          {mergedResults.length === 0 && !offLoading && q.trim().length >= 2 && (
            <div className="empty">{offFailed ? '⚠️ Внешний поиск временно недоступен — можно ввести блюдо вручную ниже.' : 'Ничего не найдено — можно ввести блюдо вручную ниже.'}</div>
          )}
        </div>

        {/* статус расширенной базы: магазинные товары (Open Food Facts, миллионы позиций) */}
        {q.trim().length >= 2 && mergedResults.length > 0 && (
          <div className="card">
            <div className="section-title">🛒 Магазинные товары · Open Food Facts</div>
            {offLoading && <div className="empty">Дополняем результаты из большой базы…</div>}
            {!offLoading && offFailed && offItems.length === 0 && (
              <div className="empty">⚠️ Большая база временно недоступна — показан только локальный каталог.</div>
            )}
            {!offLoading && !offFailed && offItems.length === 0 && (
              <div className="empty">В большой базе совпадений нет.</div>
            )}
            {!offLoading && offItems.length > 0 && (
              <div className="empty">✅ Товары из большой базы уже в списке выше.</div>
            )}
          </div>
        )}

        <button className="btn-secondary big" onClick={() => { setManual(true); setMode('100'); }}>
          ✏️ Ввести блюдо вручную
        </button>
      </div>
    );
  }

  // -------- Экран порции / ручной ввод --------
  return (
    <div className="page">
      {toast && <div className="toast">{toast}</div>}
      <button
        className="back"
        onClick={() => {
          if (manual && mName && !selected) {
            // если пришли из редактирования продукта — возврат к выбору
            setManual(false);
            setMName('');
          } else if (manual) {
            setManual(false);
            setMName('');
          } else {
            setSelected(null);
          }
        }}
      >
        ← Назад
      </button>
      <div className="card">
        {manual ? (
          <label className="field">
            Название блюда / продукта
            <input value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Например, овсянка с молоком" autoFocus />
          </label>
        ) : selected && (
          <div className="sel-head">
            <span className="sel-emoji">{selected.emoji}</span>
            <div>
              <div className="sel-name">{selected.name}</div>
              <div className="sel-sub">{selected.kcal} ккал / 100 г · Б{selected.protein} Ж{selected.fat} У{selected.carbs}</div>
            </div>
          </div>
        )}

        <label className="field">
          Порция, г
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={2000}
            value={grams === 0 && gramsDraftRef.current ? '' : grams}
            onChange={(e) => onGramsChange(e.target.value)}
            onBlur={onGramsBlur}
          />
        </label>
        <input
          className="slider"
          type="range"
          min={10}
          max={Math.max(500, (selected?.defaultPortion ?? 200) * 2)}
          step={10}
          value={Math.min(grams, Math.max(500, (selected?.defaultPortion ?? 200) * 2))}
          onChange={(e) => setGrams(Number(e.target.value))}
        />
        <div className="portion-btns">
          {[50, 100, selected?.defaultPortion ?? 150, 200, 300].map((v, i) => (
            <button key={i} className={grams === v ? 'chip active' : 'chip'} onClick={() => setGrams(v)}>
              {v} г
            </button>
          ))}
        </div>

        <label className="field">
          Как вводишь КБЖУ?
          <select value={mode} onChange={(e) => switchMode(e.target.value as NutritionMode)}>
            <option value="100">На 100 г продукта</option>
            <option value="portion">На всю порцию</option>
          </select>
        </label>

        <div className="grid4">
          {(
            [
              ['kcal', 'Калории'],
              ['protein', 'Белки'],
              ['fat', 'Жиры'],
              ['carbs', 'Углеводы'],
            ] as [keyof FoodValues, string][]
          ).map(([key, title]) => (
            <label key={key} className="field small-field">
              {title}
              {label}
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={inputs[key]}
                onChange={(e) => setBase(Number(e.target.value) || 0, key)}
              />
            </label>
          ))}
        </div>

        <div className="section-title" style={{ marginTop: 12 }}>Приём пищи</div>
        <div className="chips">
          {(Object.keys(MEAL_TYPES) as MealType[]).map((t) => (
            <button key={t} className={mealType === t ? 'chip active' : 'chip'} onClick={() => setMealType(t)}>
              {MEAL_TYPES[t].emoji} {MEAL_TYPES[t].label}
            </button>
          ))}
        </div>

        <div className="preview-macros">
          <div><b>{Math.round(totals.kcal)}</b><small> ккал</small></div>
          <div>Б: <b>{(+totals.protein).toFixed(1)}</b></div>
          <div>Ж: <b>{(+totals.fat).toFixed(1)}</b></div>
          <div>У: <b>{(+totals.carbs).toFixed(1)}</b></div>
        </div>

        <button className="btn-primary big" onClick={confirm}>Записать в дневник 🍽️</button>
      </div>
    </div>
  );
}
