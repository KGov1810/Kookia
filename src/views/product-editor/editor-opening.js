import { html, raw } from '../../components/html.js';
import { toast } from '../../components/toast.js';
import * as R from '../../data/reference/index.js';
import * as store from '../../data/store/index.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { flushEdits } from './editor-save.js';
import { price } from './editor-units.js';

function stored(ctx) {
  return store.productById(ctx.p.id) ?? ctx.p;
}

export function openingEffect(product, place) {
  if (S.isOpened(product)) return '';
  const changes = S.openingChanges(product, new Date(), place);
  return [
    changes.expiry ? t('opening.finishBy', { date: S.formatDate(changes.expiry, { day: 'numeric', month: 'long' }) }) : '',
    changes.location ? t('opening.storedAt', { at: S.placeAt(changes.location) }) : ''
  ].filter(Boolean).join(' · ');
}

function chosenPlace(ctx, places) {
  return places.find((o) => o.location === ctx.view.openPlace)?.location ?? places.find((o) => o.proposed)?.location;
}

function placeChoice(product, places, place) {
  if (!places.length) return '';
  const label = (o) => (o.cold ? t('cold.fridge') : o.location === 'fruits' ? t('cold.room') : S.capitalize(S.placeAt(o.location)));
  const warm = place !== 'frigo' && S.keepsCold(product);
  return html`
    <div class="opening-place">
      <span class="opening-label">${t('opening.place')}</span>
      <div class="segmented" role="group" aria-label="${t('opening.placeAria')}">
        ${places.map((o) => html`
          <button data-action="opening-place" data-value="${o.location}" aria-pressed="${String(o.location === place)}">${label(o)}<small>${t('opening.until', { date: S.formatDate(o.expiry, { day: 'numeric', month: 'short' }) })}</small></button>`)}
      </div>
      ${warm ? html`<small class="opening-warn">${t('opening.keepCold')}</small>` : ''}
    </div>`;
}

function amountSlider(product, slider, question) {
  const weight = (amount) => S.formatWeight({ base: slider.base, amount });
  const now = S.remainingText(product);
  return html`
    <div class="rest-slider">
      <span class="rest-head"><label class="opening-label" for="rest-amount">${question}</label><output class="rest-value" for="rest-amount">${now}</output></span>
      <input type="range" id="rest-amount" name="rest-amount" min="${slider.step}" max="${slider.max}" step="${slider.step}" value="${slider.max}"
        aria-valuetext="${t('opening.choice', { rest: now })}">
      <span class="rest-scale" aria-hidden="true"><span>${weight(slider.step)}</span><span>${weight(slider.max)}</span></span>
      <button class="primary rest-save" data-action="set-rest-amount" disabled>${t('opening.move')}</button>
    </div>`;
}

function partChips(remaining, opened, question) {
  return html`
    <span class="opening-label">${question}</span>
    <span class="opening-choices">
      ${R.REMAINING_CHOICES.map((value) => html`<button class="chip" data-action="set-remaining" data-value="${value}" ${value >= remaining ? raw('disabled') : ''} aria-pressed="${String(opened && Math.abs(value - remaining) < 0.02)}" aria-label="${t('opening.choice', { rest: S.remainingLabel(value) })}">${S.remainingLabel(value)}</button>`)}
    </span>`;
}

export function openingRow(ctx) {
  const product = stored(ctx);
  const size = S.unitSize(product);
  const slider = S.restSlider(product);
  if (size && size.amount >= 50 && !slider) return '';
  const remaining = S.remainingOf(product);
  const opened = remaining < 1;
  const places = opened ? [] : S.openingPlaces(product);
  const place = chosenPlace(ctx, places);
  const count = product.count ?? 1;
  const effect = places.length ? '' : openingEffect(product);
  const note = [count > 1 && !opened ? t('opening.oneOf', { n: count }) : '', effect ? t('opening.effect', { effect }) : ''].filter(Boolean).join(' · ');
  const question = t(opened ? 'opening.label' : 'opening.question');
  return html`
    <div class="opening-row ${slider ? 'weighed' : ''}" role="group" aria-label="${t('opening.aria')}">
      ${placeChoice(product, places, place)}
      ${slider ? amountSlider(product, slider, question) : partChips(remaining, opened, question)}
      ${note ? html`<small class="opening-effect">${S.capitalize(note)}.</small>` : ''}
    </div>`;
}

export function onRestInput(ctx, input) {
  const product = stored(ctx);
  const remaining = S.remainingFromAmount(product, Number(input.value));
  const rest = S.remainingText(product, remaining);
  const row = input.closest('.rest-slider');
  row.querySelector('.rest-value').textContent = rest;
  input.setAttribute('aria-valuetext', t('opening.choice', { rest }));
  const span = Number(input.max) - Number(input.min);
  input.style.setProperty('--fill', `${span > 0 ? Math.round(((Number(input.value) - Number(input.min)) / span) * 100) : 100}%`);
  const button = row.querySelector('[data-action="set-rest-amount"]');
  button.disabled = !(remaining < S.remainingOf(product) - 0.001);
  button.textContent = button.disabled ? t('opening.move') : t('opening.save', { rest });
}

function open(ctx, remaining) {
  flushEdits(ctx);
  const product = stored(ctx);
  const place = chosenPlace(ctx, S.openingPlaces(product));
  const effect = openingEffect(product, place);
  const done = store.openProduct(product.id, remaining, { ...price(ctx), place });
  ctx.view.take = null;
  ctx.sheet.close();
  if (!done.before.length) return;
  const message = t('opening.toast', { name: S.foodName(product.name), rest: S.remainingText(product, remaining) });
  toast(`${message}${effect ? ` · ${effect}` : ''}`, t('common.cancel'), () => store.undoTake(done));
}

export function openingActions(ctx) {
  return {
    'set-remaining': (el) => open(ctx, Number(el.dataset.value)),
    'set-rest-amount': () => {
      const input = ctx.sheet.panel.querySelector('[name="rest-amount"]');
      const remaining = S.remainingFromAmount(stored(ctx), Number(input?.value));
      if (remaining !== null) open(ctx, remaining);
    },
    'opening-place': (el) => {
      ctx.view.openPlace = el.dataset.value;
      ctx.sheet.update();
    }
  };
}
