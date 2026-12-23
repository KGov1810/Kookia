import { html, setHTML } from '../../components/html.js';
import { I } from '../../components/icons.js';
import { errorNote } from '../../components/status.js';
import * as R from '../../data/reference/index.js';
import * as store from '../../data/store/index.js';
import { state } from '../../data/store/state.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { openEditor } from '../product-editor/product-editor.js';
import { proposal } from './put-away-sheet.js';

const REDRAW = ['shopping', 'products', 'purchases', 'sync', 'settings', 'time', 'aisles', 'translations'];

export const shoppingView = {
  render() {
    return html`
      <header class="top">
        <div class="top-row"><div><h1>${t('tab.shopping')}</h1><p class="sync summary" id="shop-summary"></p></div>
          <button class="head-pill" data-action="scan-ticket" aria-label="${t('shop.scanTicket')}">${I.receipt}<span>${t('shop.scanTicket')}</span></button></div>
        <form class="add-item" id="add-item">
          <input id="new-item" placeholder="${t('shop.addPlaceholder')}" autocomplete="off" enterkeyhint="done" aria-label="${t('shop.addAria')}">
          <button type="submit" aria-label="${t('shop.add')}">${I.plus}</button>
        </form>
      </header>
      <div id="shopping-list"></div>`;
  },
  mounted() {
    this.update();
  },
  update(what) {
    if (what && !REDRAW.includes(what)) return;
    store.watchPurchases();
    const toBuy = state.shopping.filter((i) => !i.checked).sort((a, b) => a.createdAt - b.createdAt);
    const inCart = state.shopping.filter((i) => i.checked).sort((a, b) => S.foodName(a.name).localeCompare(S.foodName(b.name), S.localeTag()));
    summaryLine(toBuy.length, inCart.length);
    setHTML('#shopping-list', [
      errorNote(),
      state.shopping.length ? '' : html`
        <div class="empty">
          <div class="emoji">🧺</div>
          <h2>${t('shop.empty')}</h2>
          <p>${t('shop.emptyText')}</p>
        </div>`,
      restockRow(),
      toBuy.length ? html`<h2 class="section">${t('shop.toBuy')}<small>${toBuy.length}</small></h2>${aisleGroups(toBuy)}` : '',
      inCart.length ? html`
        <div class="section-row"><h2 class="section">${t('shop.cart')}<small>${inCart.length}</small></h2>
          <button class="link" data-action="clear-checked" id="clear-checked">${t('shop.emptyCart')}</button></div>
        <div class="shop-group">${inCart.map(shoppingRow)}</div>
        <button class="primary put-away" data-action="put-away-all">${I.jar}${inCart.length > 1 ? t('shop.putAwayAll', { n: inCart.length }) : t('shop.putAwayOne')}</button>
        <p class="hint put-away-hint">${t('shop.putAwayHint')}</p>` : ''
    ]);
  }
};

function aisleGroups(items) {
  return S.groupByAisle(items, store.shoppingAisle, store.aisleOrder()).map(({ aisle, items: list }) => html`
    <h3 class="aisle-title"><span aria-hidden="true">${R.AISLES.find((a) => a.id === aisle).emoji}</span>${t(`aisle.${aisle}`)}<small>${list.length}</small></h3>
    <div class="shop-group">${list.map(shoppingRow)}</div>`);
}

function summaryLine(toBuy, inCart) {
  const element = document.getElementById('shop-summary');
  if (!element) return;
  const synced = store.isSynced();
  const parts = [toBuy ? t('shop.nToBuy', { n: toBuy }) : '', inCart ? t('shop.nInCart', { n: inCart }) : ''].filter(Boolean);
  element.textContent = synced ? parts.join(', ') || t('shop.empty') : store.syncLabel();
  element.dataset.state = state.error ? 'error' : synced ? '' : 'offline';
}

function restockRow() {
  const suggestions = store.restockSuggestions();
  if (!suggestions.length) return '';
  return html`
    <h2 class="section restock-title"><span>${t('shop.restock')}</span><small>${t('shop.restockHint')}</small></h2>
    <div class="restock">${suggestions.map((p) => html`<button class="restock-chip" data-action="restock" data-name="${p.name}" aria-label="${t('shop.restockAdd', { name: p.name })}">${I.plus}<span>${p.name}</span></button>`)}</div>`;
}

export function stockNote(item) {
  const matches = store.stockMatches(item.name);
  if (!matches.length) return '';
  const count = matches.reduce((n, p) => n + (p.count ?? 1), 0);
  const measures = [...new Set(matches.map(S.measureOf))];
  const places = S.listText([...new Set(matches.map((p) => S.placeAt(p.location)))]);
  return t('shop.left', { n: S.countText(count, measures.length === 1 ? measures[0] : R.PLAIN_MEASURE), places });
}

function quantityText(item) {
  const quantity = item.quantity.trim();
  if (!/^\d+$/.test(quantity)) return quantity;
  const measure = S.measureOf(item);
  return measure === R.PLAIN_MEASURE ? `× ${quantity}` : S.countText(Number(quantity), measure);
}

function spokenQuantity(item) {
  return quantityText(item).replace(/^× /, '');
}

function shoppingRow(item) {
  const inStock = item.checked ? '' : stockNote(item);
  const byOther = item.addedBy && item.addedBy !== state.settings.userName;
  const where = item.checked ? S.placeName(proposal(item).location) : '';
  return html`
    <div class="shop-item ${item.checked ? 'checked' : ''}">
      <button class="tick" data-action="toggle-item" data-id="${item.id}" aria-pressed="${String(item.checked)}" aria-label="${t(item.checked ? 'shop.untick' : 'shop.tick', { name: S.foodName(item.name) })}"><span>${I.check}</span></button>
      <button class="shop-text" data-action="edit-item" data-id="${item.id}" aria-label="${t('shop.edit', { name: `${S.foodName(item.name)}${item.quantity ? `, ${spokenQuantity(item)}` : ''}` })}">
        <span>${S.foodName(item.name)}${item.checked && item.quantity ? `, ${spokenQuantity(item)}` : ''}</span>${inStock ? html`<small class="in-stock">${inStock}</small>` : ''}${byOther ? html`<small>${t('shop.addedBy', { name: item.addedBy })}</small>` : ''}
      </button>
      ${item.quantity && !item.checked ? html`<button class="qty-pill" data-action="edit-item" data-id="${item.id}" tabindex="-1">${quantityText(item)}</button>` : ''}
      ${where ? html`<span class="shop-where">${where}</span>` : ''}
      ${item.checked
        ? html`<button class="icon-btn" data-action="item-to-fridge" data-id="${item.id}" aria-label="${t('shop.putAwayItem', { name: S.foodName(item.name), place: where })}">${I.jar}</button>`
        : html`<button class="icon-btn" data-action="delete-item" data-id="${item.id}" aria-label="${t('shop.delete', { name: S.foodName(item.name) })}">${I.x}</button>`}
    </div>`;
}

export function moveItemToFridge(item) {
  openEditor({ draft: { measure: '', ...S.fromShoppingEntry(item) }, shoppingItemId: item.id });
}
