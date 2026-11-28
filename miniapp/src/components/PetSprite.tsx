import { useEffect, useRef, useState } from 'react';
import type { PetSpecies } from '../lib/types';
import { FEED_EVENT } from '../lib/store';

/**
 * Анимированный питомец (Этап 8).
 * Кот Персик — спрайт-атлас idle (4x3, кадры 256x256) из assets ветки etc.
 * Собака и свинка — emoji-спрайт с CSS-анимациями до подключения их атласов.
 * Состояния: happy / neutral / sad (по настроению), «кормёжка» (реакция на
 * добавление записи еды — событие FEED_EVENT), «поглаживание» (petted).
 */
const FRAME = 256;
const COLS = 4;
const ROWS = 3;

export type PetMoodState = 'happy' | 'neutral' | 'sad';

interface Props {
  species: PetSpecies;
  size?: number;
  petted?: number;   // счётчик поглаживаний — каждое изменение запускает анимацию
  feedTick?: number; // необязательный внешний триггер кормёжки
  mood?: PetMoodState;
  showFood?: boolean; // показывать миску во время кормёжки
}

export default function PetSprite({ species, size = 140, petted, feedTick, mood = 'neutral', showFood = true }: Props) {
  const [frame, setFrame] = useState(0);
  const [anim, setAnim] = useState<'idle' | 'petted' | 'eating'>('idle');
  const timer = useRef<number | undefined>(undefined);
  const animTimer = useRef<number | undefined>(undefined);

  // частота кадров зависит от настроения: весёлый бодрее, грустный медленнее
  const fps = mood === 'happy' ? 9 : mood === 'sad' ? 5 : 7;

  useEffect(() => {
    if (species !== 'cat') return;
    timer.current = window.setInterval(() => setFrame((f) => (f + 1) % (COLS * ROWS)), 1000 / fps);
    return () => window.clearInterval(timer.current);
  }, [species, fps]);

  const trigger = (kind: 'petted' | 'eating') => {
    setAnim(kind);
    if (animTimer.current) window.clearTimeout(animTimer.current);
    animTimer.current = window.setTimeout(() => setAnim('idle'), kind === 'eating' ? 1600 : 900);
  };

  // реакция на поглаживание
  useEffect(() => {
    if (petted && petted > 0) trigger('petted');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [petted]);

  // реакция на кормёжку (добавление приёма пищи в любом экране)
  useEffect(() => {
    const onFeed = () => trigger('eating');
    window.addEventListener(FEED_EVENT, onFeed);
    return () => window.removeEventListener(FEED_EVENT, onFeed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // внешний триггер (например, кнопка «Покормить» на экране Pets)
  useEffect(() => {
    if (feedTick && feedTick > 0) trigger('eating');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedTick]);

  const cls = [
    'pet-anim',
    `mood-${mood}`,
    anim === 'petted' ? 'anim-petted' : '',
    anim === 'eating' ? 'anim-eating' : '',
  ].filter(Boolean).join(' ');

  const bowl = anim === 'eating' && showFood ? <div className="pet-bowl">🥣</div> : null;
  const hearts = anim === 'petted' ? <div className="pet-hearts">💕</div> : null;

  if (species !== 'cat') {
    const emoji = species === 'dog' ? '🐶' : '🐹';
    return (
      <div className="pet-wrap" style={{ width: size, height: size }}>
        {hearts}
        <div className={`${cls} pet-emoji-big`} style={{ fontSize: size * 0.6 }}>{emoji}</div>
        {bowl}
      </div>
    );
  }

  const col = frame % COLS;
  const row = Math.floor(frame / COLS);
  return (
    <div className="pet-wrap" style={{ width: size, height: size }}>
      {hearts}
      <div
        className={cls}
        style={{
          width: size,
          height: size,
          backgroundImage: 'url(/pet/persik_idle_atlas_4x3.png)',
          backgroundSize: `${COLS * size}px ${ROWS * size}px`,
          backgroundPosition: `${-col * size}px ${-row * size}px`,
          imageRendering: 'auto',
          filter: mood === 'sad' ? 'saturate(0.75) brightness(0.95)' : undefined,
        }}
        aria-label="Котик Персик"
      />
      {bowl}
    </div>
  );
}
