import { foodKey, foodNames } from '../../services/stock/food-names.js';
import { nameKey } from '../../services/text/text.js';

export function priceKeys({ name = '', barcode = '' } = {}) {
  const keys = [];
  const digits = String(barcode ?? '').replace(/\D/g, '');
  if (digits) keys.push(`ean:${digits}`);
  const words = nameKey(foodKey(name));
  if (words) keys.push(`nom:${words}`);
  return keys;
}

export function memoryKeys(product = {}) {
  const names = [...foodNames(product.name ?? ''), product.name ?? ''];
  return [...new Set([...priceKeys(product), ...names.map((name) => nameKey(name)).filter(Boolean).map((words) => `nom:${words}`)])];
}
