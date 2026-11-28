# FoodiePet — деплой Telegram Mini App (Этап 10)

Один сервис (Fastify) раздаёт и фронтенд, и API. Нужен **HTTPS** — Telegram требует его для Mini App.

## Переменные окружения
См. `miniapp/server/.env.example`. Кратко:
| Переменная | Зачем | В проде |
|---|---|---|
| `BOT_TOKEN` | Проверка подписи initData (авторизация игроков) | обязателен |
| `DATABASE_URL` | PostgreSQL; без него — MemoryDb (данные теряются) | настоятельно рекомендован |
| `PORT` | Порт HTTP (хостинг задаёт сам) | авто |
| `DEV_MODE=1` | Отключает проверку initData | **никогда** |

## Вариант A — Docker (VPS / Fly.io / Render / Railway / любой docker-хост)
```bash
docker build -t foodiepet .
docker run -d --name foodiepet -p 8787:8787 \
  -e BOT_TOKEN=... -e DATABASE_URL=postgres://... \
  --restart unless-stopped foodiepet
```
На Fly.io: `fly launch` (подхватит Dockerfile) → `fly secrets set BOT_TOKEN=... DATABASE_URL=...` → `fly deploy`. HTTPS из коробки.

## Вариант B — Render.com (бесплатный старт)
1. New → Web Service → подключи репозиторий.
2. Environment: **Docker**.
3. Add Environment Variables: `BOT_TOKEN`, `DATABASE_URL` (+ создай там же бесплатный Postgres).
4. Deploy → получишь `https://foodiepet.onrender.com`.

## Вариант C — без Docker (Node 20 на VPS + nginx)
```bash
cd miniapp && npm ci && npm run build
cd server && npm ci && npm run build   # соберёт сервер и скопирует фронт в dist/client-dist
node dist/index.js                      # проверь, что в логе: [static] раздаём фронтенд из .../client-dist
```
Дальше systemd-unit + nginx с Let's Encrypt (`certbot --nginx`).

## Подключение к Telegram (@BotFather)
1. `/newbot` (или используй существующего) → сохрани токен в `BOT_TOKEN`.
2. Bot Settings → **Mini App** → Configure Mini App → укажи HTTPS-URL из деплоя (например `https://foodiepet.onrender.com/`).
3. Optionally: `/setuserpic`, описание, `Menu Button` → откроет апп одной кнопкой.
4. Открой бота в Telegram → мини-апп должен запуститься; авторизация пройдёт автоматически через initData.

## Быстрая проверка прода
```bash
curl https://your-domain/api/health          # {"ok":true,"storage":"postgres"}
curl "https://your-domain/api/foods/search?q=кур"
```
Если `storage:"memory"` после рестарта — не задан `DATABASE_URL`.

## Локальный прогон «как в проде»
```bash
cd miniapp/server
npm run build            # tsc + сборка фронта + копирование в dist/client-dist
DEV_MODE=1 node dist/index.js   # затем открыть http://localhost:8787
```
