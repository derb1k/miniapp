/**
 * Аутентификация Telegram Mini App (Этап 7):
 *  1. Проверка подписи initData по алгоритму HMAC-SHA256 (secret = SHA256(botToken)).
 *  2. Выдача собственного токена сессии (случайная строка, хранится в БД).
 */
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export interface TgUser {
  id: number;
  username: string | null;
  firstName: string;
}

/** Разбирает и проверяет rawData initData. Возвращает пользователя или null. */
export function validateInitData(raw: string, botToken: string, maxAgeSec = 86400): TgUser | null {
  try {
    const params = new URLSearchParams(raw);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');

    // auth_date старше maxAgeSec — считаем протухшим
    const authDate = Number(params.get('auth_date') ?? '0');
    if (!authDate || Math.floor(Date.now() / 1000) - authDate > maxAgeSec) return null;

    // data_check_string: отсортированные key=value
    const keys = [...params.keys()].sort();
    const dataCheckString = keys.map((k) => `${k}=${params.get(k)}`).join('\n');

    const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
    const computed = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

    const a = Buffer.from(computed, 'hex');
    const b = Buffer.from(hash, 'hex');
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

    const userJson = params.get('user');
    if (!userJson) return null;
    const u = JSON.parse(userJson) as { id: number; username?: string; first_name?: string };
    return { id: u.id, username: u.username ?? null, firstName: u.first_name ?? 'Пользователь' };
  } catch {
    return null;
  }
}

/** Токен сессии: случайные 32 байта base64url; в БД храним только SHA-256 от него */
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
