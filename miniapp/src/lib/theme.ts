import { useEffect, useState } from 'react';

/**
 * Тема оформления (по ТЗ: светлая / тёмная / пользовательская с палитрой).
 * Сохраняется в localStorage и применяется через CSS-переменные на <html>.
 */

export type ThemeMode = 'light' | 'dark' | 'custom';

export interface ThemeSettings {
  mode: ThemeMode;
  primary: string;
  background: string;
  surface: string;
}

const KEY = 'fp_theme';

export const DEFAULT_THEME: ThemeSettings = {
  mode: 'light',
  primary: '#6c8f70',
  background: '#f7f5ef',
  surface: '#fffefa',
};

export function loadTheme(): ThemeSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_THEME;
    // дефолты для новых полей + миграция старой темы tg_* -> brand_*
    const p = JSON.parse(raw) as Partial<ThemeSettings>;
    const t = { ...DEFAULT_THEME, ...p };
    if (t.primary === 'tg_primary') t.primary = DEFAULT_THEME.primary;
    if (t.background === 'tg_bg') t.background = DEFAULT_THEME.background;
    if (t.surface === 'tg_card') t.surface = DEFAULT_THEME.surface;
    return t;
  } catch {
    return DEFAULT_THEME;
  }
}

function hexValid(h: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(h);
}

/** Простое определение яркости цвета — чтобы подобрать контрастный текст */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function applyTheme(t: ThemeSettings) {
  const root = document.documentElement;
  root.dataset.theme = t.mode === 'dark' ? 'dark' : 'light';
  if (t.mode === 'custom') {
    const primary = hexValid(t.primary) ? t.primary : DEFAULT_THEME.primary;
    const bg = hexValid(t.background) ? t.background : DEFAULT_THEME.background;
    const surface = hexValid(t.surface) ? t.surface : DEFAULT_THEME.surface;
    root.style.setProperty('--brand-primary', primary);
    root.style.setProperty('--brand-bg', bg);
    root.style.setProperty('--brand-card', surface);
    root.style.setProperty('--brand-text', luminance(bg) < 0.45 ? '#edf1ed' : '#26352c');
    root.style.setProperty('--brand-muted', luminance(bg) < 0.45 ? '#a6b1a8' : '#7b857b');
  } else {
    ['--brand-primary', '--brand-bg', '--brand-card', '--brand-text', '--brand-muted'].forEach((v) =>
      root.style.removeProperty(v),
    );
  }
  localStorage.setItem(KEY, JSON.stringify(t));
  window.dispatchEvent(new Event('fp-theme-changed'));
}

export function useTheme(): [ThemeSettings, (patch: Partial<ThemeSettings>) => void] {
  const [theme, setTheme] = useState<ThemeSettings>(() => loadTheme());
  useEffect(() => {
    applyTheme(theme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const update = (patch: Partial<ThemeSettings>) => {
    const next = { ...theme, ...patch };
    setTheme(next);
    applyTheme(next);
  };
  return [theme, update];
}
