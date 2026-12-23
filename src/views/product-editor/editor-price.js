import { html, raw } from '../../components/html.js';
import { lastKnownPrice } from '../../data/store/prices.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';

function priceHint(ctx) {
  const { p, view } = ctx;
  const parts = [];
  if (view.priceSuggested) parts.push(t('price.lastPaid'));
  const count = p.count ?? 1;
  if (count > 1 && p.unitPrice !== null) parts.push(t('price.total', { total: S.formatEuro(S.lineAmount(p.unitPrice, count)), n: S.countText(count, S.measureOf(p)) }));
  return parts.join(' ');
}

export function priceField(ctx) {
  const { view } = ctx;
  const hint = priceHint(ctx);
  return html`
    <label class="field price-field"><span>${t('price.unit')}</span>
      <input name="price" value="${view.priceText}" inputmode="decimal" placeholder="${t('price.optional')}" autocomplete="off" enterkeyhint="done" aria-label="${t('price.aria')}"><b aria-hidden="true">€</b>
    </label>
    <p class="hint inset price-hint" ${hint ? '' : raw('hidden')}>${hint}</p>`;
}

export function onPriceInput(ctx, value) {
  const { p, view } = ctx;
  view.priceText = value;
  view.priceTouched = true;
  view.priceSuggested = false;
  p.unitPrice = S.parsePrice(value);
  refreshPriceHint(ctx);
}

function refreshPriceHint(ctx) {
  const element = ctx.sheet?.panel.querySelector('.price-hint');
  if (!element) return;
  const hint = priceHint(ctx);
  element.textContent = hint;
  element.hidden = !hint;
}

export function applyKnownPrice(ctx) {
  const { p, view, isNew } = ctx;
  if (!isNew || view.priceTouched || (p.unitPrice !== null && !view.priceSuggested)) return false;
  const known = lastKnownPrice(p);
  if (known === p.unitPrice) return false;
  p.unitPrice = known;
  view.priceText = S.priceInputValue(known);
  view.priceSuggested = known !== null;
  return true;
}

export function suggestPrice(ctx) {
  if (!applyKnownPrice(ctx)) return;
  const input = ctx.sheet?.panel.querySelector('[name="price"]');
  if (input) input.value = ctx.view.priceText;
  refreshPriceHint(ctx);
}

export function priceIsInvalid(ctx) {
  return ctx.view.priceText.trim() !== '' && ctx.p.unitPrice === null;
}
