import { useEffect, useState } from 'react';
import type { MealEntry, UserProfile, PetState } from './types';
import { todayISO } from './types';
import { computeEarnedXp, ACHIEVEMENTS } from './petlogic';
import { apiLogin, apiPull, schedulePush, markInitialPullDone, hasToken } from './api';
import { storageKey, cleanupLegacyKeys } from './storage';
import type { SyncPayload } from './sync-types';

// однократная синхронизация при старте приложения (Этап 7).
// Флаг живёт вне компонента — повторные монтирования (React StrictMode)
// не запускают вторую волну pull/hydrate/push.
let bootSyncDone = false;

/**
 * Локальное хранилище (offline-first). Ключи разделены по id пользователя
 * Telegram (storage.ts), поверх них — синхронизация с backend (api.ts).
 */

cleanupLegacyKeys();

const KEYS = {
  meals: storageKey('meals'),
  profile: storageKey('profile'),
  pet: storageKey('pet'),
  petted: storageKey('petted'),
  savedAt: storageKey('saved_at'), // метка последнего ИЗМЕНЕНИЯ данных — только реальные правки пользователя
};

/** Метка последнего локального изменения (обновляется при каждом save) */
export function localSavedAt(): string {
  return localStorage.getItem(KEYS.savedAt) ?? '1970-01-01T00:00:00.000Z';
}

/** Событие: питомца «покормили» (добавлена запись еды) — для анимаций Этапа 8 */
export const FEED_EVENT = 'fp-feed';

/** Пересчёт настроения — производное значение: НЕ должно двигать savedAt (P0-аудит) */
function savePetDerived(p: PetState) {
  localStorage.setItem(KEYS.pet, JSON.stringify(p));
  window.dispatchEvent(new Event('fp-store-changed'));
}

/** Записать состояние из серверной копии в localStorage без «продвижения» savedAt */
/** Валидация данных из внешнего источника (сервер): никогда не допускаем null/мусор в хранилище */
function sanitizeMeals(v: unknown): MealEntry[] {
  return Array.isArray(v) ? (v as MealEntry[]).filter((m) => m && typeof m.id === 'string' && typeof m.date === 'string') : [];
}
function sanitizeProfile(v: unknown): UserProfile {
  if (!v || typeof v !== 'object') return migrateProfile(load(KEYS.profile, DEFAULT_PROFILE));
  try {
    return migrateProfile(v as UserProfile);
  } catch {
    return migrateProfile(load(KEYS.profile, DEFAULT_PROFILE));
  }
}
function sanitizePet(v: unknown): PetState {
  const cur = load<PetState>(KEYS.pet, DEFAULT_PET);
  if (!v || typeof v !== 'object') return cur;
  const p = v as Partial<PetState>;
  const speciesOk = p.species === 'cat' || p.species === 'dog' || p.species === 'guinea';
  return {
    species: speciesOk ? p.species! : cur.species,
    name: typeof p.name === 'string' ? p.name : cur.name,
    xp: typeof p.xp === 'number' && p.xp >= 0 ? Math.floor(p.xp) : cur.xp,
    mood: typeof p.mood === 'number' && p.mood >= 0 && p.mood <= 100 ? p.mood : cur.mood,
    petsCount: typeof p.petsCount === 'number' && p.petsCount >= 0 ? Math.floor(p.petsCount) : cur.petsCount,
    achievements: Array.isArray(p.achievements) ? p.achievements : cur.achievements,
  };
}

export function hydrateFromServer(payload: { meals: unknown; profile: unknown; pet: unknown }, bumpSavedAt = false) {
  localStorage.setItem(KEYS.meals, JSON.stringify(sanitizeMeals(payload.meals)));
  localStorage.setItem(KEYS.profile, JSON.stringify(sanitizeProfile(payload.profile)));
  localStorage.setItem(KEYS.pet, JSON.stringify(sanitizePet(payload.pet)));
  if (bumpSavedAt) localStorage.setItem(KEYS.savedAt, new Date().toISOString());
  window.dispatchEvent(new Event('fp-store-changed'));
}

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
  if (key !== KEYS.savedAt) localStorage.setItem(KEYS.savedAt, new Date().toISOString());
  window.dispatchEvent(new Event('fp-store-changed'));
}

export const DEFAULT_PROFILE: UserProfile = {
  gender: 'm',
  age: 28,
  weight: 75,
  height: 178,
  activity: 1.375,
  goal: 'maintain',
  customGoal: null,
};

/** Миграция сохранённого профиля: добавляем customGoal */
function migrateProfile(p: UserProfile & { customGoal?: number | null }): UserProfile {
  return { ...DEFAULT_PROFILE, ...p, customGoal: p.customGoal ?? null };
}

export const DEFAULT_PET: PetState = {
  species: 'cat',
  name: 'Персик',
  xp: 0,
  mood: 70,
  petsCount: 0,
  achievements: [],
};

export function saveMeals(meals: MealEntry[]) {
  save(KEYS.meals, meals);
}

export function getMealsByDate(date: string, meals: MealEntry[]): MealEntry[] {
  return meals.filter((m) => m.date === date);
}

export function useStore() {
  const [meals, setMeals] = useState<MealEntry[]>(() => load(KEYS.meals, [] as MealEntry[]));
  const [profile, setProfileState] = useState<UserProfile>(() => migrateProfile(load(KEYS.profile, DEFAULT_PROFILE)));
  const [pet, setPetState] = useState<PetState>(() => load(KEYS.pet, DEFAULT_PET));

  // ---- Синхронизация с backend (Этап 7 + фиксы P0-аудита) ----
  useEffect(() => {
    if (bootSyncDone) return;
    bootSyncDone = true;
    let alive = true;
    void (async () => {
      await apiLogin(); // no-op, если сервер недоступен
      const server = await apiPull();
      if (!alive) return;
      // Ошибка сети/авторизации: локальные данные НЕ трогаем, вслепую не пушим.
      // Push остаётся заблокированным до следующей успешной синхронизации.
      if (server.kind === 'error') {
        markInitialPullDone(false); // локальный режим всё равно работает
        return;
      }
      const local: SyncPayload = {
        meals: load(KEYS.meals, [] as MealEntry[]),
        profile: migrateProfile(load(KEYS.profile, DEFAULT_PROFILE)),
        pet: load(KEYS.pet, DEFAULT_PET),
        savedAt: localSavedAt(),
      };
      if (server.kind === 'empty') {
        // Первый вход: на сервере ничего нет — отдаём локальную историю,
        // иначе она навсегда останется только на устройстве.
        const hasLocalData =
          local.meals.length > 0 || localStorage.getItem(KEYS.profile) !== null;
        markInitialPullDone(hasLocalData && hasToken());
        return;
      }
      // «последнее сохранение побеждает» по метке реального изменения
      if (Date.parse(server.state.savedAt) > Date.parse(local.savedAt)) {
        // hydrate: сохраняем серверный savedAt как локальную метку,
        // обратный push НЕ отправляем (данные идентичны серверу)
        hydrateFromServer(server.state);
        localStorage.setItem(KEYS.savedAt, server.state.savedAt);
        markInitialPullDone(false);
      } else {
        // локальная копия новее — пушим её (гейт снят)
        markInitialPullDone(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onChange = () => {
      const m = load(KEYS.meals, [] as MealEntry[]);
      setMeals(m);
      setProfileState(migrateProfile(load(KEYS.profile, DEFAULT_PROFILE)));
      const p = load(KEYS.pet, DEFAULT_PET);
      setPetState(p);
      // любое локальное изменение — пушим на сервер (debounce 1.5с)
      schedulePush(() => ({
        meals: load(KEYS.meals, [] as MealEntry[]),
        profile: migrateProfile(load(KEYS.profile, DEFAULT_PROFILE)),
        pet: load(KEYS.pet, DEFAULT_PET),
        savedAt: localSavedAt(),
      }));
    };
    window.addEventListener('fp-store-changed', onChange);
    return () => window.removeEventListener('fp-store-changed', onChange);
  }, []);

  /**
   * XP начисляется за ведение дневника (по ТЗ), а не за калории.
   * Детерминированный пересчёт: xp = Σ(earnPerDay(d)) по всем дням с записями.
   * Защита от накрутки: повторные одинаковые действия XP не добавляют.
   */
  const syncXp = (all: MealEntry[]) => {
    const p = load<PetState>(KEYS.pet, DEFAULT_PET);
    const days = [...new Set(all.map((m) => m.date))];
    const diaryXp = days.reduce((s, d) => s + computeEarnedXp(all, d), 0);
    const pettingXp = p.petsCount ?? 0;
    // XP — производное от meals значение: пишем без bump savedAt
    localStorage.setItem(KEYS.pet, JSON.stringify({ ...p, xp: diaryXp + pettingXp }));
  };

  /** Настройка дня: дата, тип приёма (или 'auto'), способ ввода КБЖУ */
  const addMeal = (entry: Omit<MealEntry, 'id'>, date?: string) => {
    const next = [...load<MealEntry[]>(KEYS.meals, []), { ...entry, id: crypto.randomUUID(), ...(date ? { date } : {}) }];
    saveMeals(next);
    syncXp(next); // детерминированный пересчёт XP — без отдельного bump savedAt не нужен, но save() внутри уже отметил изменение
    window.dispatchEvent(new CustomEvent(FEED_EVENT, { detail: { kcal: entry.kcal } }));
  };

  const removeMeal = (id: string) => {
    const next = load<MealEntry[]>(KEYS.meals, []).filter((m) => m.id !== id);
    saveMeals(next);
    syncXp(next);
  };

  /** Гладить питомца: +1 к petsCount и +1 XP (не более нескольких раз в день — защита от накрутки) */
  const petThePet = () => {
    const p = load<PetState>(KEYS.pet, DEFAULT_PET);
    const today = todayISO();
    const petted = load<{ date: string; count: number }>(KEYS.petted, { date: '', count: 0 });
    if (petted.date === today && petted.count >= 5) return false; // лимит 5 поглаживаний в день
    const next = petted.date === today ? { date: today, count: petted.count + 1 } : { date: today, count: 1 };
    save(KEYS.petted, next);
    save(KEYS.pet, { ...p, petsCount: (p.petsCount ?? 0) + 1, xp: p.xp + 1 });
    return true;
  };

  const setProfile = (p: UserProfile) => save(KEYS.profile, p);
  /** Смена вида/имени питомца — реальное изменение пользователя (bump savedAt) */
  const setPet = (p: PetState) => save(KEYS.pet, p);
  /** Фоновый пересчёт настроения — производное значение, savedAt НЕ двигаем */
  const setPetMoodOnly = (p: PetState) => savePetDerived(p);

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

  /** Проверка и выдача новых достижений (один раз за условие) */
  const checkAchievements = (): string[] => {
    const p = load<PetState>(KEYS.pet, DEFAULT_PET);
    const owned = new Set(p.achievements ?? []);
    const ctx = { meals: load<MealEntry[]>(KEYS.meals, []), pet: p, streakDays: 0, entriesToday: 0 };
    // streak считаем так же, как в хуке
    const dates = new Set(ctx.meals.map((m) => m.date));
    let cnt = 0;
    const d = new Date();
    if (!dates.has(todayISO())) d.setDate(d.getDate() - 1);
    for (;;) {
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (dates.has(iso)) { cnt++; d.setDate(d.getDate() - 1); } else break;
    }
    ctx.streakDays = cnt;
    ctx.entriesToday = ctx.meals.filter((m) => m.date === todayISO()).length;
    const fresh: string[] = [];
    for (const a of ACHIEVEMENTS) {
      if (!owned.has(a.id) && a.check(ctx)) { owned.add(a.id); fresh.push(a.id); }
    }
    if (fresh.length) save(KEYS.pet, { ...p, achievements: [...owned] });
    return fresh;
  };

  return { meals, addMeal, removeMeal, profile, setProfile, pet, setPet, setPetMoodOnly, kcalByDate, streak, petThePet, checkAchievements };
}
