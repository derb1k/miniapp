/**
 * Разделение локального хранилища по пользователю Telegram (P0-аудит).
 * На одном устройстве в браузере может сменить аккаунт — данные не должны
 * перетекать между пользователями. Ключи вида: fp:v1:<bucket>:<uid>.
 */

const PREFIX = 'fp:v1';
let uid = '';

export function currentUid(): string {
  return uid || 'anon';
}

/** Установить id пользователя до чтения любых данных (вызывается из store при старте) */
export function setStorageUser(newUid: string) {
  if (newUid === uid) return;
  uid = newUid;
}

/**
 * Определить пользователя: сначала Telegram initDataUnsafe,
 * затем dev-id (локальная разработка), иначе anon.
 */
export function resolveUserId(): string {
  try {
    const tg = window.Telegram?.WebApp;
    const tid = tg?.initDataUnsafe?.user?.id;
    if (tid) return String(tid);
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      let devId = localStorage.getItem(`${PREFIX}:dev_id`);
      if (!devId) {
        devId = String(Math.floor(100000 + Math.random() * 899999));
        localStorage.setItem(`${PREFIX}:dev_id`, devId);
      }
      return `dev-${devId}`;
    }
  } catch {
    /* вне Telegram */
  }
  return 'anon';
}

export function storageKey(bucket: string): string {
  return `${PREFIX}:${bucket}:${currentUid()}`;
}

/** Токен API привязан к пользователю — тоже ключуем по uid */
export function tokenKey(): string {
  return `${PREFIX}:token:${currentUid()}`;
}

/** Очистка legacy-ключей старой схемы (без пространства имён) — один раз */
const LEGACY_KEYS = ['fp_meals', 'fp_profile', 'fp_pet', 'fp_petted', 'fp_saved_at', 'fp_token', 'fp_dev_id'];
let legacyCleaned = false;
export function cleanupLegacyKeys() {
  if (legacyCleaned) return;
  legacyCleaned = true;
  try {
    for (const k of LEGACY_KEYS) localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}
