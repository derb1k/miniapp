import { useEffect, useRef, useState } from 'react';
import type { PetSpecies } from '../lib/types';

/**
 * Спрайт-анимация котика Персика (atlas 4x3, кадры 256x256) из assets ветки etc.
 * Для остальных питомцев — emoji-заглушка до подключения их атласов (Этап 8).
 */
const FRAME = 256;
const COLS = 4;
const ROWS = 3;
const FPS = 8;

export default function PetSprite({ species, size = 140, petted }: { species: PetSpecies; size?: number; petted?: number }) {
  const [frame, setFrame] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (species !== 'cat') return;
    timer.current = window.setInterval(() => setFrame((f) => (f + 1) % (COLS * ROWS)), 1000 / FPS);
    return () => window.clearInterval(timer.current);
  }, [species]);

  if (species !== 'cat') {
    const emoji = species === 'dog' ? '🐶' : '🐹';
    return <div className={`pet-emoji${petted ? ' petted' : ''}`} style={{ fontSize: size * 0.62 }}>{emoji}</div>;
  }

  const col = frame % COLS;
  const row = Math.floor(frame / COLS);
  return (
    <div
      className={`pet-sprite${petted ? ' petted' : ''}`}
      style={{
        width: size,
        height: size,
        backgroundImage: 'url(/pet/persik_idle_atlas_4x3.png)',
        backgroundSize: `${(COLS * FRAME * size) / FRAME}px ${(ROWS * FRAME * size) / FRAME}px`,
        backgroundPosition: `${(-col * FRAME * size) / FRAME}px ${(-row * FRAME * size) / FRAME}px`,
        imageRendering: 'auto',
      }}
      aria-label="Котик Персик"
    />
  );
}
