/**
 * Клиент API FoodiePet (Этап 7).
 * Синхронизация локального хранилища (store.ts) с backend:
 *  - auth по Telegram initData (или dev-режиме), токен в localStorage;
 *  - push полного состояния при изменениях (debounce) и pull при старте.
 * Если сервер недоступен — приложение продолжает работать локально (offline-first).
 */
import type { SyncPayload } from './sync-types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';

let token: string | null = localStorage.getItem('fp_token');

export function isApiConfigured(): boolean {
  return API_BASE !== '' || location.port === '8787' || true; // всегда пробуем: по умолчанию same-origin /api
}

async function req(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  return fetch(API_BASE + path, { ...init, headers });
}

/** Инициализация: получаем initData из Telegram (или dev-заглушку) и логинимся */
export async function apiLogin(): Promise<boolean> {
  try {
    const tg = window.Telegram?.WebApp;
    let initData: string;
    if (tg && tg.initData && tg.initData.length > 0) {
      initData = tg.initData;
    } else if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      // dev: сервер запущен с DEV_MODE=1 — принимаем «dev:<id>:<имя>»
      const devId = localStorage.getItem('fp_dev_id') ?? String(Math.floor(100000 + Math.random() * 899999));
      localStorage.setItem('fp_dev_id', devId);
      initData = `dev:${devId}:${tg?.initDataUnsafe?.user?.first_name ?? 'DevUser'}`;
    } else {
      return false; // вне Telegram и не localhost — авторизация невозможна
    }
    const r = await req('/api/auth', { method: 'POST', body: JSON.stringify({ initData }) });
    if (!r.ok) return false;
    const data = (await r.json()) as { token: string; state: SyncPayload | null };
    token = data.token;
    localStorage.setItem('fp_token', token);
    lastKnown = data.state;
    return true;
  } catch {
    return false; // сервер недоступен — offline-режим
  }
}

let lastKnown: SyncPayload | null = null;

/** Забрать состояние с сервера (null, если сервер/авторизация недоступны) */
export async function apiPull(): Promise<SyncPayload | null> {
  try {
    if (!token) return null;
    const r = await req('/api/state');
    if (!r.ok) return null;
    const data = (await r.json()) as { state: SyncPayload | null };
    lastKnown = data.state;
    return data.state;
  } catch {
    return null;
  }
}

/** Отправить полное состояние на сервер */
export async function apiPush(state: SyncPayload): Promise<boolean> {
  try {
    if (!token) return false;
    const r = await req('/api/sync', { method: 'POST', body: JSON.stringify(state) });
    if (r.ok) lastKnown = state;
    return r.ok;
  } catch {
    return false;
  }
}

/** Конфликт-разрешалка: «последнее сохранение побеждает» (для MVP) */
export function pickNewer(a: SyncPayload | null, b: SyncPayload | null): SyncPayload | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b.savedAt) > Date.parse(a.savedAt) ? b : a;
}

/* -------- расширенный поиск по Open Food Facts (через прокси сервера) -------- */
import type { FoodItem } from './types';

let offTimer: ReturnType<typeof setTimeout> | null = null;
let offAbort: AbortController | null = null;

export interface OffSearchResult {
  items: FoodItem[];
  /** true — сервис/сервер недоступен или превышен лимит (не путать с «не найдено») */
  failed: boolean;
}

/**
 * Поиск по глобальной базе магазинных товаров. При недоступности сервера/OFF
 * возвращает failed:true, чтобы UI мог показать «поиск временно недоступен».
 */
export async function searchOpenFoodFacts(
  q: string,
  signal?: AbortSignal,
): Promise<OffSearchResult> {
  try {
    const r = await req('/api/foods/off?q=' + encodeURIComponent(q), { signal });
    if (!r.ok) return { items: [], failed: true };
    const d = (await r.json()) as { items?: FoodItem[]; error?: string };
    if (d.error) return { items: d.items ?? [], failed: true };
    return { items: d.items ?? [], failed: false };
  } catch (e) {
    if (signal?.aborted || (e instanceof DOMException && e.name === 'AbortError')) {
      return { items: [], failed: false }; // отменённый запрос — не ошибка
    }
    return { items: [], failed: true };
  }
}

export function searchOFFDebounced(
  q: string,
  cb: (items: FoodItem[], failed: boolean) => void,
): void {
  if (offTimer) clearTimeout(offTimer);
  if (offAbort) {
    offAbort.abort(); // отменяем предыдущий незавершённый запрос
    offAbort = null;
  }
  if (q.trim().length < 2) {
    cb([], false);
    return;
  }
  offTimer = setTimeout(() => {
    const ctrl = new AbortController();
    offAbort = ctrl;
    void searchOpenFoodFacts(q, ctrl.signal)
      .then((r) => cb(r.items, r.failed))
      .catch(() => cb([], true));
  }, 350);
}

export function getServerState(): SyncPayload | null {
  return lastKnown;
}

/** Есть ли активный токен авторизации (значит, сервер доступен и пользователь известен) */
export function hasToken(): boolean {
  return token !== null;
}

/* -------- debounce-push: пушим не чаще, чем раз в 2 секунды после изменений -------- */
let pushTimer: ReturnType<typeof setTimeout> | null = null;

export function schedulePush(getState: () => SyncPayload) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    void apiPush(getState());
  }, 1500);
}
