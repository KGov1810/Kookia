import { formatDate } from '../dates/dates.js';
import { PLAIN_MEASURE } from '../../data/reference/measures.js';
import { quantityLabel } from '../quantities/quantities.js';
import { formatEuro } from '../stats/money.js';
import { remainingText } from '../stock/opened-amounts.js';
import { countText, measureWord } from '../stock/measures.js';
import { stockShort } from '../stock/stock-status.js';
import { inLanguage, t } from './i18n.js';
import { categoryName, kindName, placeName } from './labels.js';

const DATE_FORMATS = {
  dmy: { day: 'numeric', month: 'short', year: 'numeric' },
  dm: { day: 'numeric', month: 'short' }
};

function params(p = {}, at) {
  return Object.fromEntries(Object.entries(p).map(([name, value]) => [name, typeof value === 'number' ? value : richText(value, at)]));
}

export function richText(value, at = Date.now()) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map((v) => richText(v, at)).filter(Boolean).join(', ');
  if (value.k) return t(value.k, params(value.p, at));
  if (value.loc !== undefined) return placeName(value.loc);
  if (value.cat !== undefined) return categoryName(value.cat);
  if (value.kind !== undefined) return kindName(value.kind);
  if (value.date !== undefined) return formatDate(value.date, DATE_FORMATS[value.f] ?? DATE_FORMATS.dm);
  if (value.euro !== undefined) return formatEuro(value.euro);
  if (value.qty !== undefined) return quantityLabel(value.qty);
  if (value.n !== undefined) return countText(value.n, value.measure ?? PLAIN_MEASURE);
  if (value.frac !== undefined) return remainingText({ quantity: value.of, measure: value.measure }, value.frac);
  if (value.measure !== undefined) return measureWord(value.measure, 1);
  if (value.short !== undefined) return stockShort(value.short, new Date(at));
  if (value.join !== undefined) return richText(value.join, at);
  return '';
}

export function richFrench(value, at = Date.now()) {
  return inLanguage('fr', () => richText(value, at));
}

export function isRich(value) {
  return value !== null && typeof value === 'object';
}
