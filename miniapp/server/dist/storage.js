/**
 * Слой хранилища (Этап 7). Два драйвера с одинаковым интерфейсом:
 *  - PostgresDb — PostgreSQL (через `postgres`), для прода; включается env DATABASE_URL.
 *  - MemoryDb   — in-memory + JSON-снимок на диске, для разработки/тестов без базы.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
export class MemoryDb {
    snapshotPath;
    data = { users: {}, byTgId: {}, states: {}, sessions: {} };
    foods;
    constructor(snapshotPath, foods) {
        this.snapshotPath = snapshotPath;
        this.foods = foods;
        if (existsSync(snapshotPath)) {
            try {
                this.data = JSON.parse(readFileSync(snapshotPath, 'utf8'));
            }
            catch {
                /* стартуем с чистыми данными */
            }
        }
    }
    persist() {
        mkdirSync(this.snapshotPath.slice(0, this.snapshotPath.lastIndexOf('/')), { recursive: true });
        writeFileSync(this.snapshotPath, JSON.stringify(this.data));
    }
    async upsertUser(tgId, username, firstName) {
        const existingId = this.data.byTgId[String(tgId)];
        if (existingId) {
            const u = this.data.users[existingId];
            u.username = username;
            u.firstName = firstName;
            this.persist();
            return u;
        }
        const id = `u_${tgId}`;
        const row = { id, tgId, username, firstName };
        this.data.users[id] = row;
        this.data.byTgId[String(tgId)] = id;
        this.persist();
        return row;
    }
    async getState(userId) {
        return this.data.states[userId] ?? null;
    }
    async putState(userId, state) {
        this.data.states[userId] = state;
        this.persist();
    }
    async createSession(tokenHash, userId) {
        this.data.sessions[tokenHash] = userId;
        this.persist();
    }
    async getSessionUserId(tokenHash) {
        return this.data.sessions[tokenHash] ?? null;
    }
    async searchFoods(query, limit) {
        const q = query.trim().toLowerCase();
        if (!q)
            return this.foods.slice(0, limit);
        return this.foods
            .filter((f) => {
            const it = f;
            return it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q);
        })
            .slice(0, limit);
    }
}
export class PostgresDb {
    sql;
    foods;
    constructor(sql, foodsRows) {
        this.sql = sql;
        this.foods = foodsRows;
    }
    static SCHEMA = `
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
    async initFoods(foods) {
        for (const f of foods) {
            await this.sql `INSERT INTO foods VALUES (${f.id}, ${f.name}, ${f.emoji}, ${f.category},
        ${f.kcal}, ${f.protein}, ${f.fat}, ${f.carbs}, ${f.defaultPortion})
        ON CONFLICT (id) DO UPDATE SET name=${f.name}, kcal=${f.kcal}, protein=${f.protein},
        fat=${f.fat}, carbs=${f.carbs}, default_portion=${f.defaultPortion}`;
        }
    }
    async upsertUser(tgId, username, firstName) {
        const rows = await this.sql `
      INSERT INTO users (tg_id, username, first_name) VALUES (${tgId}, ${username}, ${firstName})
      ON CONFLICT (tg_id) DO UPDATE SET username=${username}, first_name=${firstName}
      RETURNING id`;
        return { id: String(rows[0].id), tgId, username, firstName };
    }
    async getState(userId) {
        const rows = await this.sql `SELECT state FROM user_states WHERE user_id=${userId}`;
        return rows[0]?.state ?? null;
    }
    async putState(userId, state) {
        // JSONB-параметр передаём строкой с явным кастом ::jsonb — иначе postgres.js не выводит тип для whole-object параметра
        const json = JSON.stringify(state);
        await this.sql `
      INSERT INTO user_states (user_id, state, updated_at) VALUES (${userId}, ${json}::jsonb, now())
      ON CONFLICT (user_id) DO UPDATE SET state=${json}::jsonb, updated_at=now()`;
    }
    async createSession(tokenHash, userId) {
        await this.sql `INSERT INTO sessions (token_hash, user_id) VALUES (${tokenHash}, ${userId})
      ON CONFLICT DO NOTHING`;
    }
    async getSessionUserId(tokenHash) {
        const rows = await this.sql `SELECT user_id FROM sessions WHERE token_hash=${tokenHash}`;
        return rows[0] ? String(rows[0].user_id) : null;
    }
    async searchFoods(query, limit) {
        const q = query.trim();
        if (!q)
            return this.foods.slice(0, limit);
        const rows = await this.sql `
      SELECT id, name, emoji, category, kcal::float8 AS kcal, protein::float8 AS protein,
             fat::float8 AS fat, carbs::float8 AS carbs, default_portion AS "defaultPortion"
      FROM foods WHERE name ILIKE ${'%' + q + '%'} ORDER BY name LIMIT ${limit}`;
        return rows;
    }
}
