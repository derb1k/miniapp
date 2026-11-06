import type { MealEntry, PetState } from './types';

/**
 * Игровая логика питомца (по ТЗ): опыт начисляется за ведение дневника,
 * а НЕ за количество съеденных калорий. Питомец не поощряет переедание.
 */

export const XP_FIRST_ENTRY = 10; // первая запись за день
export const XP_NEW_MEAL_TYPE = 5; // каждый новый приём пищи за день
export const XP_DAY_COMPLETE = 15; // заполнен дневник за день (все приёмы)

export interface AchievementsDef {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  check: (ctx: AchCtx) => boolean;
}
interface AchCtx {
  meals: MealEntry[];
  pet: PetState;
  streakDays: number;
  entriesToday: number;
}

export const ACHIEVEMENTS: AchievementsDef[] = [
  { id: 'first', emoji: '🐣', title: 'Первые шаги', desc: 'Первая запись еды', check: (c) => c.meals.length >= 1 },
  { id: 'd3', emoji: '🌱', title: 'Начало пути', desc: '3 дня ведения дневника', check: (c) => distinctDays(c.meals) >= 3 },
  { id: 's7', emoji: '🔥', title: 'Постоянство', desc: '7 дней подряд без пропусков', check: (c) => c.streakDays >= 7 },
  { id: 'm30', emoji: '🏅', title: 'Месяц заботы', desc: '30 дней активности', check: (c) => distinctDays(c.meals) >= 30 },
  { id: 'petter', emoji: '🤲', title: 'Заботливый хозяин', desc: 'Погладь питомца 10 раз', check: (c) => (c.pet.petsCount ?? 0) >= 10 },
  { id: 'full', emoji: '📋', title: 'Полный дневник', desc: 'Все 4 приёма пищи за день', check: (c) => todayMealTypes(c.meals).length >= 4 },
];

export function distinctDays(meals: MealEntry[]): number {
  return new Set(meals.map((m) => m.date)).size;
}

export function todayMealTypes(meals: MealEntry[], date?: string): string[] {
  const d = date ?? new Date().toISOString().slice(0, 10);
  return [...new Set(meals.filter((m) => m.date === d).map((m) => m.mealType))];
}

/** Сколько XP дают сегодняшние записи (детерминированно — без накрутки) */
export function computeEarnedXp(meals: MealEntry[], date: string): number {
  const day = meals.filter((m) => m.date === date);
  if (day.length === 0) return 0;
  let xp = XP_FIRST_ENTRY;
  const types = new Set(day.map((m) => m.mealType));
  xp += (types.size - 1) * XP_NEW_MEAL_TYPE;
  if (types.size >= 4) xp += XP_DAY_COMPLETE;
  return xp;
}

/** Уровень: 100 XP на уровень, дальше растёт линейно */
export function levelFromXp(xp: number): { level: number; progress: number; intoLevel: number; needed: number } {
  const per = 100;
  const level = Math.floor(xp / per) + 1;
  const intoLevel = xp % per;
  return { level, progress: Math.round((intoLevel / per) * 100), intoLevel, needed: per };
}

export const LEVEL_TITLES = ['Малыш', 'Юниор', 'Взрослый', 'Чемпион', 'Легенда'];
export function levelTitle(level: number): string {
  return LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
}

/**
 * Настроение 0..100 (сытость в терминах ТЗ): зависит от регулярности и умеренности,
 * а не от объёма съеденного. Голод = нет записей; скучает = нет записей давно.
 */
export function computeMood(consumedKcal: number, norm: number, entriesToday: number): number {
  if (entriesToday === 0) return 25; // грустит, голоден
  const ratio = norm > 0 ? consumedKcal / norm : 0;
  // идеал: 0.85–1.1 нормы -> 100; мягкие штрафы в обе стороны, без культа дефицита
  if (ratio <= 0.001) return 60; // записал, но почти ничего — «на перекусе»
  if (ratio >= 0.5 && ratio <= 1.15) return 100;
  if (ratio < 0.5) return Math.round(60 + ratio * 80); // 0.5→100? no: 60+40=100 at 0.5
  return Math.max(55, Math.round(100 - (ratio - 1.15) * 60)); // переедание — лёгкая грусть
}

export function moodLabel(mood: number): string {
  if (mood >= 90) return 'Отличное';
  if (mood >= 70) return 'Хорошее';
  if (mood >= 45) return 'Нейтральное';
  if (mood >= 30) return 'Скучает';
  return 'Грустит';
}

export function moodPhrase(mood: number, name: string): string {
  if (mood >= 90) return 'Рад тебя видеть! 😻';
  if (mood >= 70) return `${name} мурлычет от довольства`;
  if (mood >= 45) return 'Немного скучал, но ты вернулся!';
  if (mood >= 30) return 'Похоже, дневник пуст… давай запишем обед?';
  return 'Я проголодался! Добавь первый приём пищи 🍽️';
}

export interface SpeciesInfo {
  id: PetState['species'];
  label: string;
  emoji: string;
  unlockedByDefault: boolean;
  unlockHint: string;
  sprite?: boolean; // есть спрайт-анимация
}

export const SPECIES: SpeciesInfo[] = [
  { id: 'cat', label: 'Котик Персик', emoji: '🐱', unlockedByDefault: true, unlockHint: '', sprite: true },
  { id: 'dog', label: 'Собачка', emoji: '🐶', unlockedByDefault: true, unlockHint: '' },
  { id: 'guinea', label: 'Морская свинка', emoji: '🐹', unlockedByDefault: false, unlockHint: 'Откроется на уровне 3' },
  { id: 'dragon', label: 'Дракончик', emoji: '🐉', unlockedByDefault: false, unlockHint: 'Откроется на уровне 5' },
];

export function isSpeciesUnlocked(id: PetState['species'], level: number): boolean {
  const s = SPECIES.find((x) => x.id === id);
  if (!s) return false;
  if (s.unlockedByDefault) return true;
  if (id === 'guinea') return level >= 3;
  if (id === 'dragon') return level >= 5;
  return false;
}
