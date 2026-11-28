# FoodiePet — единый образ: Fastify раздаёт API + собранный фронтенд (Telegram Mini App)
# Сборка из корня репозитория: docker build -t foodiepet .
# Запуск:  docker run -p 8787:8787 -e BOT_TOKEN=... -e DATABASE_URL=... foodiepet

FROM node:20-alpine AS build
WORKDIR /app

# --- клиент (miniapp/) ---
COPY miniapp/package.json miniapp/package-lock.json ./miniapp/
RUN cd miniapp && npm ci --no-audit --no-fund
COPY miniapp/ ./miniapp/
RUN cd miniapp && npm run build

# --- сервер (miniapp/server/) ---
COPY miniapp/server/package.json miniapp/server/package-lock.json* ./miniapp/server/
RUN cd miniapp/server && npm ci --omit=dev --no-audit --no-fund
COPY miniapp/server/ ./miniapp/server/
RUN cd miniapp/server && npx tsc -p tsconfig.json \
    && mkdir -p dist/data && cp src/data/foods.json dist/data/ \
    && rm -rf dist/client-dist && cp -r ../dist dist/client-dist

FROM node:20-alpine
ENV NODE_ENV=production PORT=8787
WORKDIR /app
COPY --from=build /app/miniapp/server/dist ./dist
COPY --from=build /app/miniapp/server/node_modules ./node_modules
COPY --from=build /app/miniapp/server/package.json ./package.json
EXPOSE 8787
USER node
CMD ["node", "dist/index.js"]
