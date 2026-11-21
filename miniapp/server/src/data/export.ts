import { FOODS } from './foods.js';
import { writeFileSync } from 'node:fs';
writeFileSync(new URL('./foods.json', import.meta.url), JSON.stringify(FOODS));
console.log('exported', FOODS.length, 'foods');
