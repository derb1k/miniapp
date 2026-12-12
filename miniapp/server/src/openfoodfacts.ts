/**
 * Прокси к Open Food Facts (открытая база продуктов, 3+ млн товаров со всего мира).
 * GET /api/foods/off?q=название  ->  { items: FoodItem[] }
 * Используется клиентом как «расширенный поиск» поверх локального справочника.
 * Ответы кэшируются в памяти на 10 минут; запросы наружу ограничены простым rate-limit.
 */
import type { FastifyInstance } from 'fastify';

interface OFFProduct {
  code?: string;
  product_name?: string;
  product_name_ru?: string;
  brands?: string;
  nutriments?: Record<string, number | string | undefined>;
}

interface OffFoodItem {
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

const OFF_FIELDS = [
  'code', 'product_name', 'product_name:ru', 'brands',
  'nutriments',
].join(',');

/* ---------- маленький in-memory кэш ---------- */
const cache = new Map<string, { at: number; data: OffFoodItem[] }>();
const CACHE_TTL = 10 * 60 * 1000; // 10 минут

/* ---------- примитивный rate limit: не больше N запросов в минуту на IP ---------- */
const hits = new Map<string, { n: number; t: number }>();
const RL_WINDOW = 60_000;
const RL_MAX = 30;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > RL_WINDOW) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  h.n += 1;
  return h.n > RL_MAX;
}

function num(v: number | string | undefined): number {
  const n = typeof v === 'string' ? parseFloat(v) : (v ?? NaN);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function pickEmoji(name: string): string {
  const n = name.toLowerCase();
  const table: Array<[RegExp, string]> = [
    [/молоко|молочн|milk/, '🥛'], [/сыр|cheese/, '🧀'], [/масло|butter/, '🧈'],
    [/хлеб|булк|батон|bread|toast|лаваш/, '🍞'], [/колбас|сосис|сардель|sausage|ветчин|ham|бекон|bacon/, '🌭'],
    [/куриц|кури|chicken|индейк|turkey|петух/, '🍗'], [/говяд|beef|стейк|steak|мяс|meat|свинин|pork/, '🥩'],
    [/рыб|fish|лосос|salmon|тунец|tuna|сельд|скумбр|форель|trout/, '🐟'], [/морепрод|кревет|shrimp|кальмар|краб/, '🦐'],
    [/яйц|egg/, '🥚'], [/творог|cottage/, '🧀'], [/йогурт|yogurt|кефир|ryazhenka/, '🍶'],
    [/каш|овсян|греч|рис|rice|oatmeal|pasta|макарон|лапш|noodle|булгур|кускус/, '🍚'],
    [/картоф|potato|фрит|chips/, '🥔'], [/помидор|томат|tomato/, '🍅'], [/огурц|cucumber/, '🥒'],
    [/морков|carrot/, '🥕'], [/салат|lettuce|зелен|greens/, '🥗'], [/гриб|mushroom|шампиньон/, '🍄'],
    [/банан|banana/, '🍌'], [/яблок|apple/, '🍎'], [/апельсин|orange/, '🍊'], [/лимон|lemon/, '🍋'],
    [/виноград|grape|изюм/, '🍇'], [/клубник|земляник|strawberry/, '🍓'], [/арбуз|melon/, '🍉'],
    [/шоколад|chocolate|какао|cocoa|snickers|twix|mars|баунти|bounty|киндер|m&m/, '🍫'], [/конфет|candy|сладост|sweet|карамель/, '🍬'],
    [/печень|cookie|бисквит|wafer|вафл|cracker/, '🍪'], [/торт|cake|пирожн|pastry/, '🍰'],
    [/морожен|ice cream/, '🍨'], [/орех|nut|арахис|миндал|keдров|фисташ|almond|peanut/, '🥜'],
    [/сок|juice/, '🧃'], [/вода|water/, '💧'], [/чай|tea/, '🍵'], [/кофе|coffee/, '☕'],
    [/пив|beer/, '🍺'], [/волка|водка|wine|вино|шампан|ликер|алкогол/, '🍷'],
    [/соус|sauce|кетчуп|майонез|mustard|горчиц/, '🥫'], [/суп|soup|борщ/, '🍲'],
    [/пицц|pizza/, '🍕'], [/бургер|burger|сендвич|sandwich|шаурм|донер|hot dog/, '🍔'],
    [/суши|ролл|sushi|roll/, '🍣'], [/бургер|kotlet|котлет|тефтел|наггетс|cutlet/, '🥩'],
    [/сахар|sugar|мед|honey|джем|jam/, '🍯'], [/мука|flour|крупа|groats/, '🌾'],
  ];
  for (const [re, e] of table) if (re.test(n)) return e;
  return '🛒';
}

function mapProduct(p: OFFProduct): OffFoodItem | null {
  const name = (p.product_name_ru || p.product_name || '').trim();
  if (!name || !p.code) return null;
  const nt = p.nutriments ?? {};
  const kcal = Math.round(num(nt['energy-kcal_100g']));
  const protein = +num(nt['proteins_100g']).toFixed(1);
  const fat = +num(nt['fat_100g']).toFixed(1);
  const carbs = +num(nt['carbohydrates_100g']).toFixed(1);
  // без калорий продукт нам не нужен (дневник питания)
  if (!kcal || kcal <= 0 || kcal > 950) return null;
  return {
    id: `off-${p.code}`,
    name: name.length > 80 ? name.slice(0, 77) + '…' : name,
    emoji: pickEmoji(name),
    category: p.brands ? `Штрихкод · ${p.brands.slice(0, 40)}` : 'Штрихкод',
    kcal,
    protein,
    fat,
    carbs,
    defaultPortion: 100,
  };
}

export function registerOFF(app: FastifyInstance) {
  app.get<{ Querystring: { q?: string; limit?: string } }>(
    '/api/foods/off',
    async (req, reply) => {
      const q = (req.query.q ?? '').trim();
      if (q.length < 2) return { items: [] };
      const limit = Math.min(Number(req.query.limit ?? 20) || 20, 30);

      if (rateLimited(req.ip)) {
        reply.code(429);
        return { error: 'too_many_requests', items: [] };
      }

      const key = q.toLowerCase();
      const cached = cache.get(key);
      if (cached && Date.now() - cached.at < CACHE_TTL) {
        return { items: cached.data.slice(0, limit) };
      }

      try {
        const url =
          'https://world.openfoodfacts.net/cgi/search.pl?search_simple=1&action=process&json=1&page_size=24' +
          `&search_terms=${encodeURIComponent(q)}` +
          `&fields=${encodeURIComponent(OFF_FIELDS)}`;
        const r = await fetch(url, {
          headers: { 'User-Agent': 'FoodiePet/1.0 (Telegram Mini App; nutrition diary)' },
          signal: AbortSignal.timeout(6000),
        });
        if (!r.ok) {
          reply.code(502);
          return { error: 'upstream', items: [] };
        }
        const data = (await r.json()) as { products?: OFFProduct[] };
        const items = (data.products ?? [])
          .map(mapProduct)
          .filter((x): x is OffFoodItem => x !== null);
        cache.set(key, { at: Date.now(), data: items });
        return { items: items.slice(0, limit) };
      } catch {
        reply.code(502);
        return { error: 'upstream_unavailable', items: [] };
      }
    },
  );
}
