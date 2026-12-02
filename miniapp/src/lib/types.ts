export interface FoodItem {
  id: string;
  name: string;
  emoji: string;
  category: string;
  /** на 100 г */
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  /** типичная порция, г */
  defaultPortion: number;
}

export interface MealEntry {
  id: string;
  foodId: string; // 'custom' для ручных блюд
  name: string;
  emoji: string;
  grams: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  mealType: MealType;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_TYPES: Record<MealType, { label: string; emoji: string }> = {
  breakfast: { label: 'Завтрак', emoji: '🌅' },
  lunch: { label: 'Обед', emoji: '🍲' },
  dinner: { label: 'Ужин', emoji: '🌆' },
  snack: { label: 'Перекус', emoji: '🍪' },
};

export interface UserProfile {
  gender: 'm' | 'f';
  age: number;
  weight: number; // кг
  height: number; // см
  activity: number; // коэффициент 1.2..1.9
  goal: 'lose' | 'maintain' | 'gain';
  /** Ручная цель в ккал; null — считать по формуле */
  customGoal: number | null;
}

export type PetSpecies = 'cat' | 'dog' | 'guinea';

export interface PetState {
  species: PetSpecies;
  name: string;
  xp: number;
  mood: number; // 0..100
  petsCount?: number; // сколько раз погладили
  achievements?: string[]; // id полученных достижений
}

/** Расчёт КБЖУ по граммам */
export function calcMacros(food: FoodItem, grams: number) {
  const k = grams / 100;
  return {
    kcal: Math.round(food.kcal * k),
    protein: +(food.protein * k).toFixed(1),
    fat: +(food.fat * k).toFixed(1),
    carbs: +(food.carbs * k).toFixed(1),
  };
}

/** Суточная норма ккал: Миффлин-Сан Жеор × активность, корректировка по цели.
 *  Если задана ручная цель (customGoal) — используется она. */
export function dailyNorm(p: UserProfile): number {
  if (p.customGoal && p.customGoal >= 500 && p.customGoal <= 6000) return p.customGoal;
  const base =
    p.gender === 'm'
      ? 10 * p.weight + 6.25 * p.height - 5 * p.age + 5
      : 10 * p.weight + 6.25 * p.height - 5 * p.age - 161;
  const tdee = base * p.activity;
  if (p.goal === 'lose') return Math.round(tdee * 0.85);
  if (p.goal === 'gain') return Math.round(tdee * 1.1);
  return Math.round(tdee);
}

/** Ориентировочное БЖУ нормы: белок 1.4 г/кг, жиры 30% энергии, остаток — углеводы */
export function macroNorm(p: UserProfile): { protein: number; fat: number; carbs: number } {
  const target = dailyNorm(p);
  const protein = Math.round(p.weight * 1.4);
  const fat = Math.round((target * 0.3) / 9);
  const carbs = Math.max(0, Math.round((target - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}
