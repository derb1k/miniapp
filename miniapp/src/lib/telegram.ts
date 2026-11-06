/** Инициализация Telegram Mini App SDK с graceful fallback для браузера */

declare global {
  interface Window {
    Telegram?: any;
  }
}

export function initTelegram(): void {
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
    // применяем тему Telegram как CSS-переменные
    const tp = tg.themeParams || {};
    const root = document.documentElement;
    if (tp.bg_color) root.style.setProperty('--tg-bg', tp.bg_color);
    if (tp.text_color) root.style.setProperty('--tg-text', tp.text_color);
    if (tp.hint_color) root.style.setProperty('--tg-hint', tp.hint_color);
    if (tp.primary_button?.color) root.style.setProperty('--tg-btn', tp.primary_button.color);
    if (tp.secondary_bg_color) root.style.setProperty('--tg-card', tp.secondary_bg_color);
    document.body.classList.add(tg.colorTheme === 'dark' ? 'theme-dark' : 'theme-light');
  } else {
    document.body.classList.add('theme-light'); // тест в обычном браузере
  }
}

export function haptic(style: 'light' | 'medium' | 'success' | 'error' = 'light') {
  const tg = window.Telegram?.WebApp;
  try {
    if (tg?.HapticFeedback) {
      if (style === 'success' || style === 'error') tg.HapticFeedback.notificationOccurred(style);
      else tg.HapticFeedback.impactOccurred(style);
    }
  } catch {
    /* noop */
  }
}

export function userName(): string {
  const u = window.Telegram?.WebApp?.initDataUnsafe?.user;
  return u?.first_name || 'Гость';
}
