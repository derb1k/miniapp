/**
 * Клиент API FoodiePet (Этап 7 + фиксы P0-аудита).
 *  - auth по Telegram initData (или dev-режиме), токен привязан к uid;
 *  - apiPull различает состояния: success / empty / error — при ошибке
 *    локальная копия НИЧЕГО не перезаписывает и вслепую не пушится;
 *  - push заблокирован до завершения начальной синхронизации (syncGate);
 *  - после hydrate с сервера автоматический обратный push не отправляется;
 *  - публичный статус синхронизации для UI + автоповтор при возврате связи.
 */
import type { SyncPayload } from './sync-types';
import { tokenKey, currentUid, resolveUserId, setStorageUser, storageKey } from './storage';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '';

setStorageUser(resolveUserId());
let token: string | null = localStorage.getItem(tokenKey());

export function isApiConfigured(): boolean {
  return true; // всегда пробуем same-origin /api
}

async function req(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  if (token) headers.set('authorization', `Bearer ${token}`);
  return fetch(API_BASE + path, { ...init, headers });
}

/* ---------------- статус синхронизации (для UI) ---------------- */

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

let status: SyncStatus = 'idle';
const statusListeners = new Set<(s: SyncStatus) => void>();

export function getSyncStatus(): SyncStatus {
  return status;
}

export function onSyncStatus(cb: (s: SyncStatus) => void): () => void {
  statusListeners.add(cb);
  return () => {
    statusListeners.delete(cb);
  };
}

function setStatus(s: SyncStatus) {
  if (status === s) return;
  status = s;
  for (const cb of statusListeners) cb(s);
}

/* ---------------- начальная синхронизация / гейт push ---------------- */

export type PullOutcome =
  | { kind: 'success'; state: SyncPayload }
  | { kind: 'empty' }
  | { kind: 'error' };

let initialPullDone = false;
let pendingPushGetter: (() => SyncPayload) | null = null;
let pendingDirty = false;

export function isInitialPullDone(): boolean {
  return initialPullDone;
}

/** Инициализация: получаем initData из Telegram (или dev-заглушку) и логинимся */
export async function apiLogin(): Promise<boolean> {
  try {
    const tg = window.Telegram?.WebApp;
    let initData: string;
    if (tg && tg.initData && tg.initData.length > 0) {
      initData = tg.initData;
    } else if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      // dev: сервер запущен с DEV_MODE=1 — принимаем «dev:<id>:<имя>»; id совпадает с storage uid
      const devId = currentUid().replace(/^dev-/, '');
      initData = `dev:${devId}:${tg?.initDataUnsafe?.user?.first_name ?? 'DevUser'}`;
    } else {
      setStatus('offline');
      return false; // вне Telegram и не localhost — авторизация невозможна
    }
    const r = await req('/api/auth', { method: 'POST', body: JSON.stringify({ initData }) });
    if (!r.ok) {
      setStatus('error');
      return false;
    }
    const data = (await r.json()) as { token: string; state: SyncPayload | null };
    token = data.token;
    localStorage.setItem(tokenKey(), token);
    lastKnown = data.state;
    return true;
  } catch {
    setStatus('offline');
    return false; // сервер недоступен — offline-режим
  }
}

let lastKnown: SyncPayload | null = null;

/** Забрать состояние с сервера; различает пустой сервер и ошибку сети/HTTP */
export async function apiPull(): Promise<PullOutcome> {
  if (!token) {
    return lastKnown ? { kind: 'success', state: lastKnown } : { kind: 'error' };
  }
  try {
    const r = await req('/api/state');
    if (!r.ok) return { kind: 'error' };
    const data = (await r.json()) as { state: SyncPayload | null };
    lastKnown = data.state;
    return data.state ? { kind: 'success', state: data.state } : { kind: 'empty' };
  } catch {
    return { kind: 'error' };
  }
}

/** Отправить полное состояние на сервер */
export async function apiPush(state: SyncPayload): Promise<boolean> {
  if (!token) {
    setStatus('offline');
    return false;
  }
  try {
    setStatus('syncing');
    const r = await req('/api/sync', { method: 'POST', body: JSON.stringify(state) });
    if (r.ok) {
      lastKnown = state;
      pendingDirty = false;
      setStatus('synced');
      return true;
    }
    // 409 — сервер содержит более свежую версию: локальные изменения сохраняются
    // в localStorage, повтор попробуем при следующем изменении или онлайн-событии
    setStatus(r.status === 409 ? 'error' : 'error');
    return false;
  } catch {
    setStatus('offline');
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
    offAbort.abort(); // отменяем предыдущий незавершённый запрос (в т.ч. при очистке строки)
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

/** Отменить активный/отложенный поиск OFF (например, при размонтировании экрана) */
export function cancelOFFSearch() {
  if (offTimer) clearTimeout(offTimer);
  if (offAbort) offAbort.abort();
  offTimer = null;
  offAbort = null;
}

export function getServerState(): SyncPayload | null {
  return lastKnown;
}

/** Есть ли активный токен авторизации (значит, сервер доступен и пользователь известен) */
export function hasToken(): boolean {
  return token !== null;
}

/* -------- debounce-push с гейтом начальной синхронизации -------- */
let pushTimer: ReturnType<typeof setTimeout> | null = null;

export function schedulePush(getState: () => SyncPayload) {
  pendingPushGetter = getState;
  pendingDirty = true;
  // До завершения начального pull ничего не отправляем — иначе можно
  // перезаписать серверное состояние устаревшей локальной копией.
  if (!initialPullDone) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => flushPendingPush(), 1500);
}

/**
 * Разблокировать push после завершения начальной синхронизации.
 * hasLocalChanges=true — только если локальные данные реально новее серверных
 * (hydrate сам по себе изменениями не считается: обратный push не отправляем).
 */
export function markInitialPullDone(hasLocalChanges = false) {
  initialPullDone = true;
  if (hasLocalChanges && pendingPushGetter) {
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(() => flushPendingPush(), 500);
  }
}

function flushPendingPush() {
  if (!initialPullDone || !pendingPushGetter || !pendingDirty) return;
  void apiPush(pendingPushGetter());
}

/** Повторить последнюю неотправленную отправку (кнопка «повторить» в UI статуса) */
export function retryPush() {
  if (initialPullDone && pendingPushGetter && pendingDirty) void apiPush(pendingPushGetter());
}

// офлайн → онлайн: как только связь вернулась, пушим накопленные изменения
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    if (status === 'offline' || status === 'error') retryPush();
  });
}

/** Только для тестов: сброс модульного состояния */
export function __resetForTests() {
  initialPullDone = false;
  pendingPushGetter = null;
  pendingDirty = false;
  status = 'idle';
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
}

// переэкспорт ключей per-user хранилища (используется store.ts)
export { storageKey };
