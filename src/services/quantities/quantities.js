import { t } from '../i18n/i18n.js';
import { parseAmount } from './portions.js';

export function quantityLabel(product, lang) {
  const count = Math.max(1, Math.round(Number(product?.count) || 1));
  const size = String(product?.quantity ?? '').trim();
  if (count === 1) return size;
  return size ? `${count} × ${size}` : t('qty.units', { n: count }, lang);
}

const UNIT_WORDS = 'sachets?|paquets?|pots?|bo[iî]tes?|bouteilles?|briques?|packs?|filets?|barquettes?|unit[ée]s?|pi[eè]ces?|tranches?|canettes?|conserves?|bocaux|bocal';

export function splitCount(text) {
  const t = String(text ?? '').trim();
  let m = /^(\d{1,3})\s*[x×*]\s*(.+)$/i.exec(t);
  if (m) return { count: Number(m[1]), quantity: m[2].trim() };
  m = /^(\d{1,3})$/.exec(t);
  if (m) return { count: Number(m[1]), quantity: '' };
  m = new RegExp(`^(\\d{1,3})\\s+(?:${UNIT_WORDS})(?:\\s+(?:de\\s+|d')?(.+))?$`, 'i').exec(t);
  if (m) return { count: Number(m[1]), quantity: (m[2] ?? '').trim() };
  return { count: 1, quantity: t };
}

export function sanitizeCount(value) {
  return String(value ?? '').replace(/\D/g, '').replace(/^0+/, '').slice(0, 3);
}

export function splitItemName(name) {
  const text = String(name ?? '').trim();
  let m = /^(.*\S)\s*\(([^()]*\d[^()]*)\)$/.exec(text);
  if (m) return { base: m[1].trim(), size: m[2].trim() };
  m = /^(.*\S)\s+(\d+(?:[.,]\d+)?\s?(?:mg|g|kg|ml|cl|dl|l))$/i.exec(text);
  if (m) return { base: m[1].trim(), size: m[2].trim() };
  return { base: text, size: '' };
}

export function toShoppingEntry(name, quantityText) {
  let { count, quantity: size } = splitCount(quantityText);
  const amount = parseAmount(size);
  if (size && amount && !amount.unit) {
    count = Math.max(1, Math.ceil(amount.value));
    size = '';
  }
  const base = String(name ?? '').trim();
  return { name: size ? `${base} (${size})` : base, quantity: count > 1 ? String(count) : '' };
}

export function fromShoppingEntry(item) {
  const { base, size } = splitItemName(item.name);
  const q = String(item.quantity ?? '').trim();
  if (!q || /^\d+$/.test(q)) return { name: base, quantity: size, count: Math.max(1, Number(q) || 1) };
  const legacy = splitCount(q);
  return { name: base, quantity: legacy.quantity || size, count: legacy.count };
}

const WEIGHT_UNIT = '(?:mg|g|kg|ml|cl|dl|l)\\b';

export function parseShoppingInput(text) {
  let rest = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (/^\d*$/.test(rest)) return { name: '', quantity: '' };
  let count = '';
  let m = new RegExp(`^(\\d{1,3})\\s*[x×*]?\\s+(?!${WEIGHT_UNIT})(?:(?:${UNIT_WORDS})\\s+(?:de\\s+|d'))?(.+)$`, 'i').exec(rest);
  if (!m) m = /^(\d{1,3})\s*[x×*]\s*(.+)$/i.exec(rest);
  if (m) {
    count = m[1];
    rest = m[2];
  } else {
    m = /^(.+?)\s*[x×*]\s?(\d{1,3})$/i.exec(rest);
    if (m) {
      rest = m[1];
      count = m[2];
    }
  }
  const name = rest.trim();
  const quantity = sanitizeCount(count);
  return { name: name ? name.charAt(0).toUpperCase() + name.slice(1) : '', quantity: quantity === '1' ? '' : quantity };
}
