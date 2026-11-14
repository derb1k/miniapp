import type { FoodItem } from '../lib/types';

/**
 * Стартовый справочник продуктов (на 100 г).
 * В Этапе 7 будет заменён на поиск через backend (PostgreSQL + USDA/локальная база).
 */
export const FOODS: FoodItem[] = [
  // Каши, хлеб, гарниры
  { id: 'oatmeal', name: 'Овсяная каша на воде', emoji: '🥣', category: 'Гарниры', kcal: 88, protein: 3, fat: 1.7, carbs: 15, defaultPortion: 250 },
  { id: 'oatmeal-milk', name: 'Овсяная каша на молоке', emoji: '🥣', category: 'Гарниры', kcal: 104, protein: 4.1, fat: 3.2, carbs: 14.2, defaultPortion: 250 },
  { id: 'buckwheat', name: 'Гречневая каша', emoji: '🌾', category: 'Гарниры', kcal: 110, protein: 4.2, fat: 1.1, carbs: 21.3, defaultPortion: 200 },
  { id: 'rice', name: 'Рис отварной', emoji: '🍚', category: 'Гарниры', kcal: 116, protein: 2.2, fat: 0.5, carbs: 24.9, defaultPortion: 200 },
  { id: 'pasta', name: 'Макароны отварные', emoji: '🍝', category: 'Гарниры', kcal: 112, protein: 3.5, fat: 0.4, carbs: 23.2, defaultPortion: 200 },
  { id: 'potato-boiled', name: 'Картофель отварной', emoji: '🥔', category: 'Гарниры', kcal: 82, protein: 2, fat: 0.4, carbs: 16.7, defaultPortion: 250 },
  { id: 'mashed-potato', name: 'Картофельное пюре', emoji: '🥔', category: 'Гарниры', kcal: 106, protein: 2.6, fat: 5.4, carbs: 11.9, defaultPortion: 250 },
  { id: 'bread-r', name: 'Хлеб ржаной', emoji: '🍞', category: 'Хлеб', kcal: 259, protein: 6.6, fat: 1.2, carbs: 33.4, defaultPortion: 30 },
  { id: 'bread-w', name: 'Хлеб белый', emoji: '🥖', category: 'Хлеб', kcal: 265, protein: 7.7, fat: 1, carbs: 48.8, defaultPortion: 30 },
  { id: 'toast-butter', name: 'Тост с маслом', emoji: '🍞', category: 'Хлеб', kcal: 310, protein: 6.5, fat: 14, carbs: 38, defaultPortion: 40 },

  // Белок
  { id: 'chicken-breast', name: 'Куриная грудка варёная', emoji: '🍗', category: 'Мясо', kcal: 137, protein: 29.8, fat: 1.6, carbs: 0, defaultPortion: 150 },
  { id: 'chicken-fried', name: 'Курица жареная', emoji: '🍗', category: 'Мясо', kcal: 215, protein: 26, fat: 12, carbs: 0.5, defaultPortion: 150 },
  { id: 'beef', name: 'Говядина отварная', emoji: '🥩', category: 'Мясо', kcal: 254, protein: 25.8, fat: 16.8, carbs: 0, defaultPortion: 150 },
  { id: 'pork', name: 'Свинина отварная', emoji: '🥩', category: 'Мясо', kcal: 287, protein: 24.5, fat: 20.6, carbs: 0, defaultPortion: 150 },
  { id: 'cutlet', name: 'Котлета куриная', emoji: '🥩', category: 'Мясо', kcal: 222, protein: 20.5, fat: 13, carbs: 6.5, defaultPortion: 100 },
  { id: 'salmon', name: 'Лосось', emoji: '🐟', category: 'Рыба', kcal: 202, protein: 20, fat: 13.5, carbs: 0, defaultPortion: 150 },
  { id: 'cod', name: 'Треска', emoji: '🐟', category: 'Рыба', kcal: 78, protein: 17.8, fat: 0.7, carbs: 0, defaultPortion: 150 },
  { id: 'tuna-can', name: 'Тунец консервированный', emoji: '🐟', category: 'Рыба', kcal: 116, protein: 24, fat: 1.5, carbs: 0, defaultPortion: 100 },
  { id: 'egg', name: 'Яйцо куриное', emoji: '🥚', category: 'Белок', kcal: 157, protein: 12.7, fat: 11.5, carbs: 0.7, defaultPortion: 50 },
  { id: 'omelet', name: 'Омлет', emoji: '🍳', category: 'Белок', kcal: 198, protein: 11, fat: 16, carbs: 1.6, defaultPortion: 150 },
  { id: 'cottage-cheese', name: 'Творог 5%', emoji: '🧀', category: 'Молочное', kcal: 121, protein: 17.2, fat: 5, carbs: 1.8, defaultPortion: 150 },
  { id: 'kefir', name: 'Кефир 1%', emoji: '🥛', category: 'Молочное', kcal: 40, protein: 3, fat: 1, carbs: 4, defaultPortion: 250 },
  { id: 'milk', name: 'Молоко 2.5%', emoji: '🥛', category: 'Молочное', kcal: 52, protein: 2.9, fat: 2.5, carbs: 4.7, defaultPortion: 250 },
  { id: 'yogurt', name: 'Йогурт натуральный 2%', emoji: '🍶', category: 'Молочное', kcal: 60, protein: 4.3, fat: 2, carbs: 6.2, defaultPortion: 150 },
  { id: 'cheese', name: 'Сыр российский', emoji: '🧀', category: 'Молочное', kcal: 363, protein: 24.1, fat: 29.5, carbs: 0.5, defaultPortion: 30 },

  // Супы
  { id: 'borscht', name: 'Борщ', emoji: '🍲', category: 'Супы', kcal: 49, protein: 1.6, fat: 2.2, carbs: 5.5, defaultPortion: 300 },
  { id: 'chicken-soup', name: 'Куриный суп с лапшой', emoji: '🍜', category: 'Супы', kcal: 48, protein: 3.3, fat: 1.4, carbs: 5.5, defaultPortion: 300 },

  // Салаты и овощи
  { id: 'caesar', name: 'Салат Цезарь', emoji: '🥗', category: 'Салаты', kcal: 140, protein: 5.6, fat: 11, carbs: 4.6, defaultPortion: 200 },
  { id: 'vc-salad', name: 'Салат из огурцов и помидоров', emoji: '🥗', category: 'Салаты', kcal: 55, protein: 1.2, fat: 4.5, carbs: 3.5, defaultPortion: 200 },
  { id: 'olivier', name: 'Салат Оливье', emoji: '🥗', category: 'Салаты', kcal: 127, protein: 3.9, fat: 9.7, carbs: 6.3, defaultPortion: 200 },
  { id: 'cucumber', name: 'Огурец', emoji: '🥒', category: 'Овощи', kcal: 14, protein: 0.6, fat: 0.1, carbs: 2.8, defaultPortion: 100 },
  { id: 'tomato', name: 'Помидор', emoji: '🍅', category: 'Овощи', kcal: 18, protein: 0.9, fat: 0.2, carbs: 2.8, defaultPortion: 100 },
  { id: 'banana', name: 'Банан', emoji: '🍌', category: 'Фрукты', kcal: 95, protein: 1.5, fat: 0.1, carbs: 21, defaultPortion: 120 },
  { id: 'apple', name: 'Яблоко', emoji: '🍎', category: 'Фрукты', kcal: 46, protein: 0.4, fat: 0.4, carbs: 9.8, defaultPortion: 150 },
  { id: 'orange', name: 'Апельсин', emoji: '🍊', category: 'Фрукты', kcal: 42, protein: 0.8, fat: 0.2, carbs: 8.1, defaultPortion: 130 },

  // Перекусы и сладкое
  { id: 'chocolate', name: 'Шоколад молочный', emoji: '🍫', category: 'Сладкое', kcal: 554, protein: 9.8, fat: 34.7, carbs: 55.7, defaultPortion: 30 },
  { id: 'cookie', name: 'Печенье овсяное', emoji: '🍪', category: 'Сладкое', kcal: 437, protein: 6.5, fat: 14.4, carbs: 71.8, defaultPortion: 40 },
  { id: 'nuts', name: 'Грецкие орехи', emoji: '🌰', category: 'Орехи', kcal: 654, protein: 15.2, fat: 65.2, carbs: 7, defaultPortion: 30 },
  { id: 'almonds', name: 'Миндаль', emoji: '🌰', category: 'Орехи', kcal: 579, protein: 21.2, fat: 50, carbs: 19.7, defaultPortion: 30 },
  { id: 'popcorn', name: 'Попкорн', emoji: '🍿', category: 'Перекус', kcal: 387, protein: 11, fat: 4.5, carbs: 78, defaultPortion: 30 },
  { id: 'chips', name: 'Чипсы', emoji: '🥔', category: 'Перекус', kcal: 529, protein: 6.1, fat: 32.5, carbs: 52.9, defaultPortion: 50 },
  { id: 'pizza', name: 'Пицца Маргарита', emoji: '🍕', category: 'Перекус', kcal: 250, protein: 11, fat: 8.5, carbs: 32, defaultPortion: 150 },
  { id: 'burger', name: 'Гамбургер', emoji: '🍔', category: 'Фастфуд', kcal: 295, protein: 17, fat: 14, carbs: 27, defaultPortion: 150 },
  { id: 'fries', name: 'Картофель фри', emoji: '🍟', category: 'Фастфуд', kcal: 276, protein: 3.7, fat: 13.5, carbs: 34.2, defaultPortion: 100 },
  { id: 'sushi-roll', name: 'Ролл с лососем (Филадельфия)', emoji: '🍣', category: 'Фастфуд', kcal: 172, protein: 6.5, fat: 7.5, carbs: 18.5, defaultPortion: 100 },

  // Напитки
  { id: 'cola', name: 'Кола', emoji: '🥤', category: 'Напитки', kcal: 42, protein: 0, fat: 0, carbs: 10.6, defaultPortion: 330 },
  { id: 'juice', name: 'Яблочный сок', emoji: '🧃', category: 'Напитки', kcal: 45, protein: 0.1, fat: 0.1, carbs: 10.9, defaultPortion: 250 },
  { id: 'coffee-milk', name: 'Капучино без сахара', emoji: '☕', category: 'Напитки', kcal: 42, protein: 2.1, fat: 1.7, carbs: 4.1, defaultPortion: 250 },
  { id: 'latte-sugar', name: 'Латте с сахаром', emoji: '☕', category: 'Напитки', kcal: 58, protein: 2.4, fat: 2.1, carbs: 7.4, defaultPortion: 300 },
];

export function searchFoods(q: string): FoodItem[] {
  const s = q.trim().toLowerCase();
  if (!s) return FOODS;
  return FOODS.filter((f) => f.name.toLowerCase().includes(s) || f.category.toLowerCase().includes(s));
}

export type FoodValues = { kcal: number; protein: number; fat: number; carbs: number };

/** Обратный пересчёт: пользователь ввёл значения на порцию -> получаем на 100 г */
export function portionToPer100(v: FoodValues, grams: number): FoodValues {
  if (grams <= 0) return v;
  const k = 100 / grams;
  return {
    kcal: Math.round(v.kcal * k),
    protein: +(v.protein * k).toFixed(1),
    fat: +(v.fat * k).toFixed(1),
    carbs: +(v.carbs * k).toFixed(1),
  };
}

/** Значения на всю порцию из значений на 100 г (для переключателя режима ввода) */
export function per100ToPortion(v: FoodValues, grams: number): FoodValues {
  const k = grams / 100;
  return {
    kcal: Math.round(v.kcal * k),
    protein: +(v.protein * k).toFixed(1),
    fat: +(v.fat * k).toFixed(1),
    carbs: +(v.carbs * k).toFixed(1),
  };
}
