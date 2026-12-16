// Kookia — Liste des produits du stock.

import { html, raw } from '../../components/html.js';
import { I } from '../../components/icons.js';
import { dayCounter, thumb } from '../../components/product-visuals.js';
import * as R from '../../data/reference/index.js';
import * as store from '../../data/store/index.js';
import { state } from '../../data/store/state.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { ui } from '../app/ui-state.js';

export function fridgeList() {
  if (!state.products.length) {
    return html`
      <div class="empty">
        <div class="emoji">🧺</div>
        <h2>${t('stock.emptyTitle')}</h2>
        <p>${t('stock.emptyText')}</p>
        <button class="primary" data-action="add-scan">${I.barcode}${t('add.scan')}</button>
        <button class="secondary" data-action="add-produce">${I.apple}${t('add.produce')}</button>
        <button class="secondary" data-action="add-manual">${I.pencil}${t('add.manual')}</button>
      </div>`;
  }
  const query = ui.search.trim();
  const items = store.productsIn(ui.location).filter((p) => S.matchesSearch(p, query));
  if (!items.length) {
    if (query) return html`<p class="hint">${t('stock.noMatch', { query: ui.search.trim() })}</p>`;
    return html`<div class="empty small"><p>${t('stock.nothingAt', { at: S.placeAt(ui.location) })}</p>
      <button class="secondary" data-action="add-menu">${I.plus}${t('stock.addProduct')}</button></div>`;
  }

  return ['pending', 'expired', 'check', 'soon', 'old', 'ok'].map((status) => {
    const title = t(`section.${status}`);
    const list = items.filter((p) => store.productStatus(p) === status);
    if (!list.length) return '';
    const hint = status === 'old' ? html`<p class="hint">${t('stock.oldHint')}</p>` : '';
    const head = status === 'pending'
      ? html`<div class="section-row"><h2 class="section ${status}">${title}<small>${list.length}</small></h2>
          <button class="pill-btn" data-action="read-dates" data-id="${list[0].id}">${I.camera}${t('stock.readDates')}</button></div>`
      : html`<h2 class="section ${status}">${title}<small>${list.length}</small></h2>`;
    return html`${head}${hint}<div class="list">${list.map(productRow)}</div>`;
  });
}

// Lieu en toutes lettres sur la ligne, en vue « Tout » : « 250 g, au frigo » (« fruits et légumes » sans « avec les »).
const where = (location) => (location === 'fruits' ? t('where.fruits') : S.placeAt(location));

/** Ligne d'un produit : l'essentiel seulement (entamé, quantité, lieu en vue « Tout ») ; la date est dans le compteur. */
function productRow(product) {
  const opened = S.isOpened(product);
  const location = product.location || 'frigo';
  // Entamé, poids connu : « Reste ≈ 100 ml » à côté de la jauge, sans la contenance (« 20 cl ») qui le répète.
  const weighed = opened && S.unitSize(product) && (product.count ?? 1) <= 1;
  const parts = [
    opened ? t(weighed ? 'opened.left' : 'opened.rest', { rest: S.remainingText(product) }) : '', // en tête : ne pas le couper
    weighed ? '' : S.quantityLabel(product)
  ].filter(Boolean);
  const place = ui.location ? '' : html`<span class="where" title="${S.placeName(location)}">${parts.length ? ', ' : ''}${where(location)}</span>`;
  const meta = parts.join(', ');
  return html`
    <div class="product" data-id="${product.id}" data-units="${product.count ?? 1}">
      <div class="swipe-under" aria-hidden="true">
        <span class="swipe-consume"><span class="one">${I.check}${t('swipe.consumed')}</span><span class="all">${I.check}${t('swipe.all', { n: product.count ?? 1 })}</span></span>
        <span class="swipe-buttons">${restButtons(product)}
          <button class="swipe-discard" data-action="swipe-discard" data-id="${product.id}" tabindex="-1">${I.trash}${t('swipe.thrown')}</button>
        </span>
      </div>
      <div class="product-front">
        <button class="consume" data-action="consume" data-id="${product.id}" aria-label="${consumeLabel(product, opened)}"></button>
        <button class="product-main" data-action="edit" data-id="${product.id}">
          ${thumb(product)}
          <span class="product-text"><span class="product-name">${product.name}</span>${meta || place ? html`<span class="product-meta">${opened ? openedGauge(product) : ''}${meta}${place}</span>` : ''}</span>
          ${dayCounter(product)}
        </button>
      </div>
      ${quickDates(product)}
    </div>`;
}

const QUICK_DAYS = [[3, 'date.plusDays', 3], [7, 'date.plusWeeks', 1], [14, 'date.plusWeeks', 2]];
const longDate = (iso) => S.formatDate(iso, { day: 'numeric', month: 'long' });

/** Date à compléter (viande, poisson, charcuterie, traiteur) : « +3 j · +1 sem · +2 sem » sans ouvrir la fiche. */
function quickDates(product) {
  if (store.productStatus(product) !== 'pending' || S.dateKindOf(product) === 'ddm') return '';
  return html`
    <div class="date-quick" role="group" aria-label="${t('quickDate.aria', { name: product.name })}">
      ${QUICK_DAYS.map(([days, key, n]) => html`<button data-action="quick-date" data-id="${product.id}" data-days="${days}" aria-label="${t('quickDate.until', { date: longDate(S.isoInDays(days)) })}">${t(key, { n })}</button>`)}
    </div>`;
}

/**
 * Glisser vers la gauche : « Il reste ¾ ½ ¼ » en un toucher (les parts déjà dépassées sont grisées) ; en grammes
 * quand on connaît le poids d'une unité (sachet de 1 kg : 750 g · 500 g · 250 g ; le curseur est dans la fiche).
 */
function restButtons(product) {
  const remaining = S.remainingOf(product);
  const part = (value) => S.remainingAmount(product, value) ?? S.remainingLabel(value);
  return html`<span class="swipe-rest"><small>${t('swipe.rest')}</small><span class="swipe-parts ${S.unitSize(product) ? 'weighed' : ''}">
    ${R.REMAINING_CHOICES.map((value) => html`<button class="swipe-part" data-action="swipe-rest" data-id="${product.id}" data-value="${value}" tabindex="-1" ${value >= remaining ? raw('disabled') : ''} aria-label="${t('swipe.restAria', { rest: part(value) })}">${part(value)}</button>`)}
  </span></span>`;
}

function consumeLabel(product, opened) {
  if ((product.count ?? 1) > 1) return t('consume.one', { name: product.name, n: product.count - 1 });
  return t(opened ? 'consume.finish' : 'consume.remove', { name: product.name });
}

/** Petite jauge d'un produit entamé : la part qui reste. */
function openedGauge(product) {
  return html`<i class="opened-gauge" style="${raw(`--left: ${Math.round(S.remainingOf(product) * 100)}%`)}" aria-hidden="true"></i>`;
}
