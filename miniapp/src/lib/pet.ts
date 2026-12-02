import type { PetState } from '../lib/types';

export const PET_SPECIES: Record<PetState['species'], { label: string; baby: string; adult: string }> = {
  cat: { label: 'Котик', baby: '🐱', adult: '😺' },
  dog: { label: 'Собачка', baby: '🐶', adult: '🐕' },
  guinea: { label: 'Морская свинка', baby: '🐹', adult: '🐹' },
};

export function petStage(xp: number, species: PetState['species'] = 'cat'): { level: number; emoji: string; title: string; progress: number } {
  const level = Math.floor(xp / 100) + 1;
  const progress = xp % 100;
  const titles = ['Малыш', 'Юниор', 'Взрослый', 'Чемпион', 'Легенда'];
  const set: Record<PetState['species'], [string, string, string]> = {
    cat: ['🐱', '😸', '😻'],
    dog: ['🐶', '🐕', '🦮'],
    guinea: ['🐹', '🐹', '🐹'],
  };
  const e = set[species] ?? set.cat;
  return {
    level,
    emoji: level >= 3 ? e[2] : level >= 2 ? e[1] : e[0],
    title: titles[Math.min(level - 1, titles.length - 1)],
    progress,
  };
}

/** Настроение: питомец "ест" то, что съел хозяин. Сыт в меру → счастлив. */
export function petMoodEmoji(mood: number): string {
  if (mood >= 80) return '😻';
  if (mood >= 55) return '😸';
  if (mood >= 30) return '🐱';
  return '🙀';
}
