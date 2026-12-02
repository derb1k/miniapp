/**
 * Слой хранилища (Этап 7). Два драйвера с одинаковым интерфейсом:
 *  - PostgresDb — PostgreSQL (через `postgres`), для прода; включается env DATABASE_URL.
 *  - MemoryDb   — in-memory + JSON-снимок на диске, для разработки/тестов без базы.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { SyncPayload } from './shared/types.js';

export interface UserRow {
  id: string; // uuid / текстовый id
  tgId: number;
  username: string | null;
  firstName: string;
}

export interface Storage {
  upsertUser(tgId: number, username: string | null, firstName: string): Promise<UserRow>;
  getState(userId: string): Promise<SyncPayload | null>;
  putState(userId: string, state: SyncPayload): Promise<void>;
  createSession(tokenHash: string, userId: string): Promise<void>;
  getSessionUserId(tokenHash: string): Promise<string | null>;
  searchFoods(query: string, limit: number): Promise<unknown[]>;
}

/* ---------------- Memory driver (dev) ---------------- */

interface MemShape {
  users: Record<string, UserRow & { tgId: number }>;
  byTgId: Record<string, string>;
  states: Record<string, SyncPayload>;
  sessions: Record<string, string>; // tokenHash -> userId
}

export class MemoryDb implements Storage {
  private data: MemShape = { users: {}, byTgId: {}, states: {}, sessions: {} };
  private foods: unknown[];

  constructor(private snapshotPath: string, foods: unknown[]) {
    this.foods = foods;
    if (existsSync(snapshotPath)) {
      try {
        this.data = JSON.parse(readFileSync(snapshotPath, 'utf8'));
      } catch {
        /* стартуем с чистыми данными */
      }
    }
  }

  private persist() {
    mkdirSync(this.snapshotPath.slice(0, this.snapshotPath.lastIndexOf('/')), { recursive: true });
    writeFileSync(this.snapshotPath, JSON.stringify(this.data));
  }

  async upsertUser(tgId: number, username: string | null, firstName: string): Promise<UserRow> {
    const existingId = this.data.byTgId[String(tgId)];
    if (existingId) {
      const u = this.data.users[existingId];
      u.username = username;
      u.firstName = firstName;
      this.persist();
      return u;
    }
    const id = `u_${tgId}`;
    const row: UserRow = { id, tgId, username, firstName };
    this.data.users[id] = row;
    this.data.byTgId[String(tgId)] = id;
    this.persist();
    return row;
  }

  async getState(userId: string): Promise<SyncPayload | null> {
    return this.data.states[userId] ?? null;
  }

  async putState(userId: string, state: SyncPayload): Promise<void> {
    this.data.states[userId] = state;
    this.persist();
  }

  async createSession(tokenHash: string, userId: string): Promise<void> {
    this.data.sessions[tokenHash] = userId;
    this.persist();
  }

  async getSessionUserId(tokenHash: string): Promise<string | null> {
    return this.data.sessions[tokenHash] ?? null;
  }

  async searchFoods(query: string, limit: number) {
    const q = query.trim().toLowerCase();
    if (!q) return this.foods.slice(0, limit);
    return this.foods
      .filter((f) => {
        const it = f as { name: string; category: string };
        return it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q);
      })
      .slice(0, limit);
  }
}

/* ---------------- Postgres driver (prod) ---------------- */

interface FoodRow {
  id: string;
  name: string;
  emoji: string;
  category: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  defaultPortion: number;
}

export class PostgresDb implements Storage {
  private foods: FoodRow[];

  constructor(private sql: import('postgres').Sql, foodsRows: unknown[]) {
    this.foods = foodsRows as FoodRow[];
  }

  static readonly SCHEMA = `
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      tg_id BIGINT UNIQUE NOT NULL,
      username TEXT,
      first_name TEXT NOT NULL DEFAULT 'Пользователь',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS user_states (
      user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS foods (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      emoji TEXT NOT NULL,
      category TEXT NOT NULL,
      kcal NUMERIC NOT NULL, protein NUMERIC NOT NULL,
      fat NUMERIC NOT NULL, carbs NUMERIC NOT NULL,
      default_portion INT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS foods_name_trgm_idx ON foods USING gin (name gin_trgm_ops);
  `;

  async initFoods(foods: { id: string; name: string; emoji: string; category: string; kcal: number; protein: number; fat: number; carbs: number; defaultPortion: number }[]) {
    for (const f of foods) {
      await this.sql`INSERT INTO foods VALUES (${f.id}, ${f.name}, ${f.emoji}, ${f.category},
        ${f.kcal}, ${f.protein}, ${f.fat}, ${f.carbs}, ${f.defaultPortion})
        ON CONFLICT (id) DO UPDATE SET name=${f.name}, kcal=${f.kcal}, protein=${f.protein},
        fat=${f.fat}, carbs=${f.carbs}, default_portion=${f.defaultPortion}`;
    }
  }

  async upsertUser(tgId: number, username: string | null, firstName: string): Promise<UserRow> {
    const rows = await this.sql<{ id: string }[]>`
      INSERT INTO users (tg_id, username, first_name) VALUES (${tgId}, ${username}, ${firstName})
      ON CONFLICT (tg_id) DO UPDATE SET username=${username}, first_name=${firstName}
      RETURNING id`;
    return { id: String(rows[0].id), tgId, username, firstName };
  }

  async getState(userId: string): Promise<SyncPayload | null> {
    const rows = await this.sql<{ state: SyncPayload }[]>`SELECT state FROM user_states WHERE user_id=${userId}`;
    return rows[0]?.state ?? null;
  }

  async putState(userId: string, state: SyncPayload): Promise<void> {
    // JSONB-параметр передаём строкой с явным кастом ::jsonb — иначе postgres.js не выводит тип для whole-object параметра
    const json = JSON.stringify(state);
    await this.sql`
      INSERT INTO user_states (user_id, state, updated_at) VALUES (${userId}, ${json}::jsonb, now())
      ON CONFLICT (user_id) DO UPDATE SET state=${json}::jsonb, updated_at=now()`;
  }

  async createSession(tokenHash: string, userId: string): Promise<void> {
    await this.sql`INSERT INTO sessions (token_hash, user_id) VALUES (${tokenHash}, ${userId})
      ON CONFLICT DO NOTHING`;
  }

  async getSessionUserId(tokenHash: string): Promise<string | null> {
    const rows = await this.sql<{ user_id: string }[]>`SELECT user_id FROM sessions WHERE token_hash=${tokenHash}`;
    return rows[0] ? String(rows[0].user_id) : null;
  }

  async searchFoods(query: string, limit: number) {
    const q = query.trim();
    if (!q) return this.foods.slice(0, limit);
    const rows = await this.sql`
      SELECT id, name, emoji, category, kcal::float8 AS kcal, protein::float8 AS protein,
             fat::float8 AS fat, carbs::float8 AS carbs, default_portion AS "defaultPortion"
      FROM foods WHERE name ILIKE ${'%' + q + '%'} ORDER BY name LIMIT ${limit}`;
    return rows;
  }
}
