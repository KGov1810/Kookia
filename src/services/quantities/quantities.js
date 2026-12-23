import { CUT_MEASURES, PLAIN_MEASURE } from '../../data/reference/measures.js';
import { t } from '../i18n/i18n.js';
import { capitalize } from '../i18n/labels.js';
import { countText, isBunched, measureOf, measureOverride, pickMeasure, splitMeasure } from '../stock/measures.js';
import { amountOf, unitsNeeded } from '../stock/recipe-usage.js';
import { parseAmount } from './portions.js';

export function quantityLabel(product, lang) {
  const count = Math.max(1, Math.round(Number(product?.count) || 1));
  const size = String(product?.quantity ?? '').trim();
  const measure = measureOf(product);
  const inner = splitMeasure(size);
  const repeated = inner?.value === 1 && inner.ids.includes(measure);
  if (measure === PLAIN_MEASURE || (repeated && !/^\d/.test(inner.rest))) {
    if (count === 1) return size;
    return size ? `${count} × ${size}` : t('qty.units', { n: count }, lang);
  }
  if (count === 1 && size && !product.measure) return size;
  const amount = countText(count, measure, lang);
  return size ? t('measure.of', { count: amount, size: repeated ? inner.rest : size }, lang) : amount;
}

const UNIT_WORDS = 'unit[ée]s?|units?|unidad(?:es)?|unidades?|pi[eè]ces?|canettes?';

function withMeasure(entry, product, measure) {
  return measure ? { ...entry, measure: measureOverride({ ...product, quantity: '' }, measure) } : entry;
}

export function splitCount(text, product = {}) {
  const t = String(text ?? '').trim();
  let m = /^(\d{1,3})\s*[x×*]\s*(.+)$/i.exec(t);
  if (m) return { count: Number(m[1]), quantity: m[2].trim() };
  m = /^(\d{1,3})$/.exec(t);
  if (m) return { count: Number(m[1]), quantity: '' };
  m = new RegExp(`^(\\d{1,3})\\s+(?:${UNIT_WORDS})(?:\\s+(?:de\\s+|d')?(.+))?$`, 'i').exec(t);
  if (m) return { count: Number(m[1]), quantity: (m[2] ?? '').trim() };
  const measured = /^\d{1,3}\s+\D/.test(t) ? splitMeasure(t) : null;
  if (measured && Number.isInteger(measured.value)) return { count: measured.value, quantity: measured.rest, measure: pickMeasure(measured.ids, product) };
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

function wholeMeasures(size, product) {
  const measured = splitMeasure(size);
  if (measured && !measured.rest) return { count: measured.value, measure: pickMeasure(measured.ids, product) };
  if (!isBunched(product)) return null;
  const units = unitsNeeded(amountOf(size), product);
  return units ? { count: units } : null;
}

export function toShoppingEntry(name, quantityText) {
  const base = String(name ?? '').trim();
  const product = { name: base };
  let { count, quantity: size, measure } = splitCount(quantityText, product);
  const amount = parseAmount(size);
  const several = count > 1 || measure !== undefined;
  let whole = null;
  if (amount && !amount.unit) whole = { count: count * amount.value };
  else if (size && !several) whole = wholeMeasures(size, product);
  if (whole) {
    count = Math.max(1, Math.ceil(whole.count - 1e-9));
    measure = whole.measure ?? measure;
    size = '';
  }
  return withMeasure({ name: size ? `${base} (${size})` : base, quantity: count > 1 ? String(count) : '' }, product, measure);
}

export function restockEntry(product) {
  const { name, count = 1, measure = '' } = product;
  const size = String(product.quantity ?? '').trim();
  return { name: size ? `${name} (${size})` : name, quantity: count > 1 || measure || splitCount(size).count > 1 ? String(count) : '', measure };
}

export function fromShoppingEntry(item) {
  const entry = stockEntry(item);
  return item.measure === undefined || entry.measure ? entry : { ...entry, measure: item.measure };
}

function stockEntry(item) {
  const { base, size } = splitItemName(item.name);
  const q = String(item.quantity ?? '').trim();
  const product = { name: base };
  if (q && !/^\d+$/.test(q)) {
    const typed = splitCount(q, product);
    return withMeasure({ name: base, quantity: typed.quantity || size, count: typed.count }, product, item.measure || typed.measure);
  }
  const inName = q ? null : splitCount(size, product);
  if (inName?.measure) return withMeasure({ name: base, quantity: inName.quantity, count: inName.count }, product, item.measure || inName.measure);
  return withMeasure({ name: base, quantity: size, count: Math.max(1, Number(q) || 1) }, product, item.measure);
}

const COUNTED = /^(?:\d{1,3}|une?|an?|una?|uma?)\s+\D/i;

function measuredItem(text) {
  const measured = COUNTED.test(text) ? splitMeasure(text) : null;
  if (!measured?.linked || !measured.rest) return null;
  const product = { name: capitalize(measured.rest) };
  const measure = pickMeasure(measured.ids, product);
  const automatic = measure === measureOf(product);
  if (CUT_MEASURES.includes(measure) && !automatic) return null;
  const quantity = measured.value > 1 || !automatic ? String(measured.value) : '';
  return withMeasure({ ...product, quantity }, product, measure);
}

const WEIGHT_UNIT = '(?:mg|g|kg|ml|cl|dl|l)\\b';

export function parseShoppingInput(text) {
  let rest = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (/^\d*$/.test(rest)) return { name: '', quantity: '' };
  const measured = measuredItem(rest);
  if (measured) return measured;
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
  return { name: capitalize(name), quantity: quantity === '1' ? '' : quantity };
}
