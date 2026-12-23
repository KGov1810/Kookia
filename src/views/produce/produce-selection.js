import { html, raw } from '../../components/html.js';
import { stepper } from '../../components/stepper.js';
import { unitInput } from '../../components/unit-input.js';
import * as R from '../../data/reference/index.js';
import * as store from '../../data/store/index.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';

export function customItem(name, group) {
  const type = S.isHerb(name) ? 'herbes' : S.guessCategory(name) ?? group;
  return { name, type, emoji: R.category(type).emoji, place: type === 'herbes' ? 'frigo' : 'fruits' };
}

export function newEntry(item) {
  const location = store.rememberedPlacement({ name: S.produceName(item.name) }).location ?? item.place;
  const cold = S.keptCold({ name: item.name, location });
  const measure = store.rememberedMeasure({ name: item.name, category: item.type, location });
  return { item, measure, count: 0, weight: '', unit: S.usualUnit({ name: item.name, category: item.type, location, measure }), priceText: '', priceTouched: false, suggested: false, location, cold };
}

export function setEntryCold(entry, cold) {
  entry.cold = cold;
  if (!cold && entry.location === 'frigo') entry.location = 'fruits';
}

function entryDays(entry) {
  return S.estimateFreshDays(entry.item.name, entry.location, entry.item.type, entry.cold);
}

function coldLine(entry, name) {
  if (entry.location === 'congelateur') return '';
  return html`
    <div class="segmented cold-choice small" role="group" aria-label="${t('produce.coldAria', { name })}">
      ${[[true, 'cold.fridge'], [false, 'cold.room']].map(([cold, key]) => html`
        <button data-action="set-line-cold" data-name="${entry.item.name}" data-value="${cold ? 'frigo' : 'ambiant'}" aria-pressed="${String(entry.cold === cold)}">${t(key)}</button>`)}
    </div>`;
}

function countLabel({ item, location, measure, count }) {
  return S.countText(count, S.measureOf({ name: item.name, category: item.type, location, measure }));
}

function weightText(entry) {
  return S.joinAmount(entry.weight, entry.unit);
}

export function suggestLinePrice(entry) {
  if (entry.priceTouched) return;
  const { item, location, measure } = entry;
  const last = store.lastKnownPrice({ name: S.produceName(item.name), category: item.type, location, measure });
  entry.priceText = last === null ? '' : S.priceInputValue(last * entry.count);
  entry.suggested = last !== null;
}

function lineHint(entry) {
  const parts = [];
  const weight = weightText(entry);
  if (weight === null) parts.push(t('produce.badWeight'));
  else if (weight && entry.count > 1) parts.push(t('produce.totalWeight', { total: S.formatWeight(S.parseWeight(weight)), each: S.weightPerPiece(weight, entry.count) }));
  const price = S.parsePrice(entry.priceText);
  if (entry.priceText.trim() && price === null) parts.push(t('produce.badPrice'));
  else if (price !== null && entry.count > 1) parts.push(t('produce.each', { price: S.formatEuro(price / entry.count) }));
  if (entry.suggested && price !== null) parts.push(t('produce.lastPrice'));
  return S.capitalize(parts.join(' · '));
}

export function selectionLines(entries) {
  return entries.map((entry) => {
    const { item } = entry;
    const name = S.produceName(item.name);
    const hint = lineHint(entry);
    return html`
      <div class="produce-line">
        <div class="field"><span class="label-stack">${item.emoji} ${name}<small>${t('produce.keeps', { place: S.placeName(entry.location), duration: S.durationText(entryDays(entry)) })}</small></span>
          ${stepper({ actions: ['minus', 'plus'], value: countLabel(entry), labels: [t('produce.less', { name }), t('produce.more', { name })], data: { name: item.name }, small: true })}
        </div>
        ${coldLine(entry, name)}
        <div class="produce-extra">
          ${unitInput({ amount: entry.weight, unit: entry.unit, units: S.PRODUCE_UNITS, dataset: { name: item.name }, inputData: { field: 'weight' },
            label: t('produce.weightAria', { name }), placeholder: t('produce.weight') })}
          <label class="produce-price"><input data-field="price" data-name="${item.name}" value="${entry.priceText}" inputmode="decimal" placeholder="${t('produce.price')}" autocomplete="off" enterkeyhint="done" aria-label="${t('produce.priceAria', { name })}"><b aria-hidden="true">€</b></label>
        </div>
        <p class="hint produce-hint" data-hint="${item.name}" ${hint ? '' : raw('hidden')}>${hint}</p>
      </div>`;
  });
}

function refreshHint(entry, panel) {
  const element = [...panel.querySelectorAll('[data-hint]')].find((e) => e.dataset.hint === entry.item.name);
  if (!element) return;
  const hint = lineHint(entry);
  element.textContent = hint;
  element.hidden = !hint;
}

export function onSelectionInput(entry, field, value, panel) {
  if (field === 'weight') entry.weight = value;
  if (field === 'price') {
    entry.priceText = value;
    entry.priceTouched = true;
    entry.suggested = false;
  }
  refreshHint(entry, panel);
}

export function setEntryUnit(entry, unit, panel) {
  entry.unit = unit;
  panel.querySelectorAll('[data-action="set-unit"]').forEach((b) => {
    if (b.dataset.name === entry.item.name) b.setAttribute('aria-pressed', String(b.dataset.unit === unit));
  });
  refreshHint(entry, panel);
}

export function selectionError(entries) {
  for (const entry of entries) {
    if (entry.priceText.trim() && S.parsePrice(entry.priceText) === null) {
      return t('produce.badPriceFor', { name: S.produceName(entry.item.name) });
    }
    if (weightText(entry) === null) {
      return t('produce.badWeightFor', { name: S.produceName(entry.item.name) });
    }
  }
  return '';
}

export function toProduct(entry) {
  const { item, count } = entry;
  const name = S.produceName(item.name);
  const price = S.parsePrice(entry.priceText);
  const memo = store.rememberedPlacement({ name });
  const { location, cold } = entry;
  const category = memo.category ?? item.type;
  return {
    id: crypto.randomUUID(),
    name,
    category,
    quantity: S.weightPerPiece(weightText(entry) ?? '', count) ?? '',
    measure: entry.measure,
    count,
    location,
    ...(location === 'fruits' ? { cold } : {}),
    ...store.initialDates({ name: item.name, category, location, cold }),
    unitPrice: price === null ? null : S.cleanPrice(price / count)
  };
}
