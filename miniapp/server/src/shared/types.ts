/** Общие типы клиента и сервера (Этап 7). Синхронизированы с src/lib/types.ts фронта. */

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

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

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

export interface UserProfile {
  gender: 'm' | 'f';
  age: number;
  weight: number;
  height: number;
  activity: number;
  goal: 'lose' | 'maintain' | 'gain';
  customGoal: number | null;
}

export type PetSpecies = 'cat' | 'dog' | 'guinea';

export interface PetState {
  species: PetSpecies;
  name: string;
  xp: number;
  mood: number;
  petsCount?: number;
  achievements?: string[];
}

/** Полное состояние пользователя — ответ GET /api/state и тело POST /api/sync */
export interface SyncPayload {
  meals: MealEntry[];
  profile: UserProfile;
  pet: PetState;
  /** отметка последнего сохранения на клиенте (для конфликта «последнее побеждает») */
  savedAt: string;
}

export interface AuthResponse {
  token: string;
  user: { id: string; tgUsername: string | null; firstName: string };
  state: SyncPayload | null;
}
