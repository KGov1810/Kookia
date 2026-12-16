// Kookia — Fiche produit : « Entamé ? Il en reste… », en haut de la fiche. Poids d'une unité connu (sachet de 1 kg) :
// un curseur en grammes ; sinon ¾ · ½ · ¼ en un toucher. Pour un produit rangé hors du frigo, on choisit où le garder
// une fois ouvert (le frigo est proposé pour ce qui doit être au frais), avec la date de chaque choix.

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

/** Ce que l'ouverture change (date, rangement), en clair (aussi pour ¾ ½ ¼ en glissant une ligne du stock). */
export function openingEffect(product, place) {
  if (S.isOpened(product)) return '';
  const changes = S.openingChanges(product, new Date(), place);
  return [
    changes.expiry ? t('opening.finishBy', { date: S.formatDate(changes.expiry, { day: 'numeric', month: 'long' }) }) : '',
    changes.location ? t('opening.storedAt', { at: S.placeAt(changes.location) }) : ''
  ].filter(Boolean).join(' · ');
}

/** Rangement retenu pour l'ouverture : celui touché dans la fiche, sinon celui proposé. */
function chosenPlace(ctx, places) {
  return places.find((o) => o.location === ctx.view.openPlace)?.location ?? places.find((o) => o.proposed)?.location;
}

/** « Une fois ouvert : Au frigo (jusqu'au 21 déc.) · Au placard (jusqu'au 17 déc.) », et l'avertissement. */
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

/** Curseur « il en reste » en grammes (ou ml), de la part qui reste vers zéro ; enregistré par son bouton. */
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

/** ¾ · ½ · ¼ (les parts déjà dépassées sont grisées). */
function partChips(remaining, opened, question) {
  return html`
    <span class="opening-label">${question}</span>
    <span class="opening-choices">
      ${R.REMAINING_CHOICES.map((value) => html`<button class="chip" data-action="set-remaining" data-value="${value}" ${value >= remaining ? raw('disabled') : ''} aria-pressed="${String(opened && Math.abs(value - remaining) < 0.02)}" aria-label="${t('opening.choice', { rest: S.remainingLabel(value) })}">${S.remainingLabel(value)}</button>`)}
    </span>`;
}

/**
 * Carte « Entamé ? Il en reste… ». La date d'ouverture et la part restante sont rappelées dans la carte d'état,
 * au-dessus. Rien s'il reste trop peu d'une unité pesée pour un curseur : « Consommé » la finit.
 */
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

/** Curseur déplacé : la quantité affichée suit, et le bouton dit ce qui sera enregistré. */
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

/** Entame le produit : il en reste « remaining », rangé là où on l'a choisi. */
function open(ctx, remaining) {
  flushEdits(ctx); // modifications de la fiche gardées avant le geste
  const product = stored(ctx);
  const place = chosenPlace(ctx, S.openingPlaces(product));
  const effect = openingEffect(product, place);
  const done = store.openProduct(product.id, remaining, { ...price(ctx), place });
  ctx.view.take = null;
  ctx.sheet.close();
  if (!done.before.length) return;
  const message = t('opening.toast', { name: product.name, rest: S.remainingText(product, remaining) });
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
