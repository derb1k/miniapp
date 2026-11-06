import { useEffect, useState } from 'react';
import type { MealEntry, UserProfile, PetState } from './types';
import { todayISO } from './types';

/**
 * Локальное хранилище (MVP). На Этапе 7 будет заменено на API-клиент
 * с синхронизацией через backend (PostgreSQL), но интерфейс сохранится.
 */

const KEYS = {
  meals: 'fp_meals',
  profile: 'fp_profile',
  pet: 'fp_pet',
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event('fp-store-changed'));
}

export const DEFAULT_PROFILE: UserProfile = {
  gender: 'm',
  age: 28,
  weight: 75,
  height: 178,
  activity: 1.375,
  goal: 'maintain',
};

export const DEFAULT_PET: PetState = {
  species: 'cat',
  name: 'Барсик',
  xp: 0,
  mood: 70,
};

export function saveMeals(meals: MealEntry[]) {
  save(KEYS.meals, meals);
}

export function getMealsByDate(date: string, meals: MealEntry[]): MealEntry[] {
  return meals.filter((m) => m.date === date);
}

export function useStore() {
  const [meals, setMeals] = useState<MealEntry[]>(() => load(KEYS.meals, [] as MealEntry[]));
  const [profile, setProfileState] = useState<UserProfile>(() => load(KEYS.profile, DEFAULT_PROFILE));
  const [pet, setPetState] = useState<PetState>(() => load(KEYS.pet, DEFAULT_PET));

  useEffect(() => {
    const onChange = () => {
      setMeals(load(KEYS.meals, [] as MealEntry[]));
      setProfileState(load(KEYS.profile, DEFAULT_PROFILE));
      setPetState(load(KEYS.pet, DEFAULT_PET));
    };
    window.addEventListener('fp-store-changed', onChange);
    return () => window.removeEventListener('fp-store-changed', onChange);
  }, []);

  const addMeal = (entry: Omit<MealEntry, 'id'>) => {
    const next = [...load<MealEntry[]>(KEYS.meals, []), { ...entry, id: crypto.randomUUID() }];
    saveMeals(next);
    // питомец получает опыт за каждую запись
    const p = load<PetState>(KEYS.pet, DEFAULT_PET);
    save(KEYS.pet, { ...p, xp: p.xp + 5 });
  };

  const removeMeal = (id: string) => {
    saveMeals(load<MealEntry[]>(KEYS.meals, []).filter((m) => m.id !== id));
  };

  const setProfile = (p: UserProfile) => save(KEYS.profile, p);
  const setPet = (p: PetState) => save(KEYS.pet, p);

  /** Калории за день */
  const kcalByDate = (date: string) =>
    getMealsByDate(date, meals).reduce((s, m) => s + m.kcal, 0);

  /** Стрик: сколько дней подряд (включая сегодня или вчера) есть записи */
  const streak = (): number => {
    const dates = new Set(meals.map((m) => m.date));
    let count = 0;
    const d = new Date();
    // если сегодня пусто — начинаем со вчерашнего дня
    if (!dates.has(todayISO())) d.setDate(d.getDate() - 1);
    for (;;) {
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      if (dates.has(iso)) {
        count++;
        d.setDate(d.getDate() - 1);
      } else break;
    }
    return count;
  };

  return { meals, addMeal, removeMeal, profile, setProfile, pet, setPet, kcalByDate, streak };
}
