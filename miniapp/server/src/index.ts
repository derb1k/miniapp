/**
 * FoodiePet API (Этап 7). Fastify + Storage (Postgres в проде / Memory в dev).
 * Эндпоинты: POST /api/auth, GET /api/state, POST /api/sync, GET /api/foods/search.
 */
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { readFileSync } from 'node:fs';
import { validateInitData, newSessionToken, hashToken } from './auth.js';
import { MemoryDb, PostgresDb, type Storage } from './storage.js';
import { registerOFF } from './openfoodfacts.js';
import type { SyncPayload, MealEntry, UserProfile, PetState } from './shared/types.js';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Получаем абсолютный путь к текущей папке (в Docker это будет /app/miniapp/server/dist)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PORT = Number(process.env.PORT ?? 8787);
const BOT_TOKEN = process.env.BOT_TOKEN ?? '';
const DEV_MODE = process.env.DEV_MODE === '1'; // отключает проверку подписи initData
const DATABASE_URL = process.env.DATABASE_URL ?? '';

const foods: unknown[] = JSON.parse(
  readFileSync(new URL('./data/foods.json', import.meta.url), 'utf8'),
);

async function createStorage(): Promise<Storage> {
  if (DATABASE_URL) {
    const { default: postgres } = await import('postgres');
    const sql = postgres(DATABASE_URL, { max: 5 });
    const db = new PostgresDb(sql, foods);
    try {
      await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`;
      await sql.unsafe(PostgresDb.SCHEMA);
      await db.initFoods(foods as never);
      console.log('[storage] PostgreSQL готов');
    } catch (e) {
      console.warn('[storage] не удалось инициализировать PG-схему (нужны права на pg_trgm?):', (e as Error).message);
      await sql.unsafe(PostgresDb.SCHEMA.replace('CREATE INDEX IF NOT EXISTS foods_name_trgm_idx ON foods USING gin (name gin_trgm_ops);', ''));
      await db.initFoods(foods as never);
    }
    return db;
  }
  console.log('[storage] MemoryDb (dev-режим, без PostgreSQL)');
  return new MemoryDb('./.data/db.json', foods);
}

/* ---------- валидация присылаемого состояния ---------- */

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const SPECIES = ['cat', 'dog', 'guinea'];

function bad(msg: string): Error {
  return Object.assign(new Error(msg), { statusCode: 400 });
}

function validateState(body: unknown): SyncPayload {
  const b = body as Partial<SyncPayload>;
  if (!b || typeof b !== 'object') throw bad('тело должно быть объектом');

  if (!Array.isArray(b.meals) || b.meals.length > 5000) throw bad('meals: массив до 5000 записей');
  for (const m of b.meals as MealEntry[]) {
    if (!m || typeof m.id !== 'string' || typeof m.name !== 'string') throw bad('meal: неверная структура');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date)) throw bad('meal.date: формат YYYY-MM-DD');
    if (!MEAL_TYPES.includes(m.mealType)) throw bad('meal.mealType недопустим');
    for (const k of ['grams', 'kcal', 'protein', 'fat', 'carbs'] as const) {
      const v = m[k];
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100000) throw bad(`meal.${k}: число 0..100000`);
    }
  }

  const p = b.profile as UserProfile;
  if (b.profile === null || b.profile === undefined) {
    // профиль ещё не заполнен — разрешаем синхронизацию только приёмов пищи
    if (b.pet !== null && b.pet !== undefined) throw bad('pet без profile не допускается');
    return { meals: b.meals, profile: null as never, pet: null as never, savedAt: String(b.savedAt ?? new Date().toISOString()) };
  }
  if (!['m', 'f'].includes(p.gender)) throw bad('profile.gender');
  if (!(p.age >= 10 && p.age <= 100)) throw bad('profile.age 10..100');
  if (!(p.weight >= 25 && p.weight <= 350)) throw bad('profile.weight');
  if (!(p.height >= 100 && p.height <= 250)) throw bad('profile.height');
  if (!(p.activity >= 1 && p.activity <= 2.5)) throw bad('profile.activity');
  if (!['lose', 'maintain', 'gain'].includes(p.goal)) throw bad('profile.goal');
  if (p.customGoal !== null && !(typeof p.customGoal === 'number' && p.customGoal >= 500 && p.customGoal <= 6000))
    throw bad('profile.customGoal');

  const pet = b.pet as PetState;
  if (!pet || !SPECIES.includes(pet.species)) throw bad('pet.species');
  if (typeof pet.name !== 'string' || pet.name.length > 40) throw bad('pet.name');
  if (!(typeof pet.xp === 'number' && pet.xp >= 0 && pet.xp <= 1_000_000)) throw bad('pet.xp');
  if (!(typeof pet.mood === 'number' && pet.mood >= 0 && pet.mood <= 100)) throw bad('pet.mood');

  return { meals: b.meals, profile: p, pet, savedAt: String(b.savedAt ?? new Date().toISOString()) };
}

/* ---------- сервер ---------- */

const app = Fastify({ logger: false });
await app.register(cors, { origin: true });

const storage = await createStorage();

app.get('/api/health', async () => ({ ok: true, storage: DATABASE_URL ? 'postgres' : 'memory', ts: Date.now() }));

app.post<{ Body: { initData?: string } }>('/api/auth', async (req, reply) => {
  const raw = req.body?.initData ?? '';
  let tgUser = null;
  if (DEV_MODE && raw.startsWith('dev:')) {
    const [, idStr, name] = raw.split(':');
    tgUser = { id: Number(idStr), username: name || null, firstName: name || 'Dev' };
  } else if (BOT_TOKEN) {
    tgUser = validateInitData(raw, BOT_TOKEN);
  }
  if (!tgUser) return reply.code(401).send({ error: 'invalid init data' });

  const user = await storage.upsertUser(tgUser.id, tgUser.username, tgUser.firstName);
  const token = newSessionToken();
  await storage.createSession(hashToken(token), user.id);
  const state = await storage.getState(user.id);
  return { token, user: { id: user.id, tgUsername: user.username, firstName: user.firstName }, state };
});

async function authed(req: { headers: Record<string, string | string[] | undefined> }): Promise<string> {
  const raw = req.headers.authorization;
  const h = Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '');
  const token = typeof h === 'string' && h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) throw Object.assign(new Error('no token'), { statusCode: 401 });
  const userId = await storage.getSessionUserId(hashToken(token));
  if (!userId) throw Object.assign(new Error('bad token'), { statusCode: 401 });
  return userId;
}

/** Защита от перезаписи устаревшей версией (P0-аудит): серверное состояние свежее — 409 */
function assertNotStale(serverSavedAt: string | null | undefined, incomingSavedAt: string): void {
  const s = serverSavedAt ? Date.parse(serverSavedAt) : NaN;
  const i = Date.parse(incomingSavedAt);
  if (!Number.isNaN(s) && !Number.isNaN(i) && s > i) {
    throw Object.assign(new Error('stale state: сервер содержит более свежую версию'), { statusCode: 409 });
  }
}

app.get('/api/state', async (req, reply) => {
  try {
    const userId = await authed(req);
    return { state: await storage.getState(userId) };
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode ?? 500;
    return reply.code(code).send({ error: (e as Error).message });
  }
});

app.post<{ Body: unknown }>('/api/sync', async (req, reply) => {
  let userId: string;
  try {
    userId = await authed(req);
  } catch (e) {
    return reply.code((e as { statusCode?: number }).statusCode ?? 500).send({ error: (e as Error).message });
  }
  try {
    const state = validateState(req.body);
    // P0-аудит: не позволяем устаревшей локальной копии перезаписать свежее серверное состояние.
    // Исключение — пустой профиль (валидатор возвращает savedAt=now, он всегда «свежий»).
    const current = await storage.getState(userId);
    if (current && state.profile !== null && state.profile !== undefined) {
      assertNotStale((current as { savedAt?: string }).savedAt, state.savedAt);
    }
    await storage.putState(userId, state);
    return { ok: true, savedAt: state.savedAt };
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode ?? 500;
    return reply.code(code).send({ error: (e as Error).message });
  }
});

app.get<{ Querystring: { q?: string; limit?: string } }>('/api/foods/search', async (req) => {
  const limit = Math.min(Number(req.query.limit ?? 30) || 30, 100);
  return { items: await storage.searchFoods(req.query.q ?? '', limit) };
});

// расширенный поиск по Open Food Facts (миллионы магазинных товаров со штрихкодами)
registerOFF(app);

// статика собранного фронта (прод: один сервис раздаёт и API, и Mini App)
try {
  const fastifyStatic = (await import('@fastify/static')).default;
  
  // В Dockerfile мы копируем фронтенд в папку client-dist внутри dist
  const staticRoot = join(__dirname, 'client-dist');
  
  console.log('[static] 🔍 Проверяем путь к фронтенду:', staticRoot);
  
  try {
    // Проверяем, существует ли index.html по этому пути
    readFileSync(join(staticRoot, 'index.html'), 'utf8');
    console.log('[static] ✅ Фронтенд найден! Подключаем...');
    
    await app.register(fastifyStatic, {
      root: staticRoot,
      prefix: '/',
    });
    
    // Важно для SPA: при обновлении страницы на внутреннем роуте отдавать index.html
    app.setNotFoundHandler((request, reply) => {
      reply.type('text/html').sendFile('index.html');
    });
  } catch {
    console.log('[static] ⚠️ Файл index.html не найден в', staticRoot, '. Работаем как API.');
  }
} catch (err) {
  console.error('[static] ⛔ Ошибка при подключении @fastify/static:', err);
}

app.listen({ port: PORT, host: '0.0.0.0' }).then(() => {
  console.log(`FoodiePet API: http://0.0.0.0:${PORT} (${DEV_MODE ? 'DEV' : 'prod'}${DATABASE_URL ? ', postgres' : ', memory'})`);
});
