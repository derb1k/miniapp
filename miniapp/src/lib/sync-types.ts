/** Типы синхронизации (Этап 7). Дублируют server/src/shared/types.ts для фронта. */
import type { MealEntry, UserProfile, PetState } from './types';

export interface SyncPayload {
  meals: MealEntry[];
  profile: UserProfile;
  pet: PetState;
  savedAt: string;
}
