/**
 * Чистая (без React) логика пересчёта КБЖУ — вынесена из Add.tsx,
 * чтобы её можно было покрыть тестами.
 *
 * Инвариант: выбранное значение продукта всегда хранится «на 100 г»,
 * независимо от режима отображения ('100' | 'portion'). Двойного
 * пересчёта нет: режим влияет только на то, что показывает инпут.
 */
import type { FoodItem } from './types';

export type NutritionMode = '100' | 'portion';

export interface FoodValues {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

const r0 = (n: number) => Math.round(n);
const r1 = (n: number) => +n.toFixed(1);

/** Обратный пересчёт: пользователь ввёл значения на порцию -> получаем на 100 г */
export function portionToPer100(v: FoodValues, grams: number): FoodValues {
  if (grams <= 0) return v;
  const k = 100 / grams;
  return { kcal: r0(v.kcal * k), protein: r1(v.protein * k), fat: r1(v.fat * k), carbs: r1(v.carbs * k) };
}

/** Значения на всю порцию из значений на 100 г */
export function per100ToPortion(v: FoodValues, grams: number): FoodValues {
  const k = grams / 100;
  return { kcal: r0(v.kcal * k), protein: r1(v.protein * k), fat: r1(v.fat * k), carbs: r1(v.carbs * k) };
}

/** Базовые значения «на 100 г»: из справочника или из ручного ввода (как есть) */
export function basePer100Of(selected: FoodItem | null, manual: FoodValues): FoodValues {
  return selected
    ? { kcal: selected.kcal, protein: selected.protein, fat: selected.fat, carbs: selected.carbs }
    : manual;
}

/** Итоговые значения записи (за порцию) — единственное место пересчёта */
export function computeTotals(basePer100: FoodValues, grams: number, mode: NutritionMode): FoodValues {
  const per100 = mode === 'portion' ? portionToPer100(basePer100, grams) : basePer100;
  return per100ToPortion(per100, grams);
}

/** Значения для отображения в полях ввода в текущем режиме */
export function displayInputs(basePer100: FoodValues, grams: number, mode: NutritionMode): FoodValues {
  return mode === 'portion' ? per100ToPortion(basePer100, grams) : basePer100;
}

/** Пересчёт уже набранных ручных значений при смене режима */
export function convertManualOnModeSwitch(manual: FoodValues, grams: number, next: NutritionMode): FoodValues {
  return next === 'portion' ? per100ToPortion(manual, grams) : portionToPer100(manual, grams);
}

/** Округлённые значения для сохранения в MealEntry */
export function totalsForStorage(totals: FoodValues) {
  return {
    kcal: r0(totals.kcal),
    protein: r1(totals.protein ?? 0),
    fat: r1(totals.fat ?? 0),
    carbs: r1(totals.carbs ?? 0),
  };
}
