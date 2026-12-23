import { toast } from '../../components/toast.js';
import * as store from '../../data/store/index.js';
import { state } from '../../data/store/state.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { lazy } from '../app/lazy.js';
import { openPutAway } from './put-away-sheet.js';
import { openShoppingItem } from './shopping-item-sheet.js';
import { moveItemToFridge, stockNote } from './shopping-view.js';

const openReceipt = lazy(() => import('../receipt/receipt-sheet.js'), 'openReceipt');

export const shoppingActions = {
  'toggle-item': (el) => store.toggleShoppingItem(el.dataset.id),
  'delete-item': (el) => {
    const item = state.shopping.find((i) => i.id === el.dataset.id);
    if (!item) return;
    store.deleteShoppingItems([item.id]);
    toast(t('shop.deleted', { name: S.foodName(item.name) }), t('common.cancel'), () => store.addShoppingItem(item.name, item.quantity, { lang: item.lang, measure: item.measure }));
  },
  'item-to-fridge': (el) => {
    const item = state.shopping.find((i) => i.id === el.dataset.id);
    if (item) moveItemToFridge(item);
  },
  'edit-item': (el) => openShoppingItem(el.dataset.id),
  restock: (el) => store.addShoppingItem(el.dataset.name),
  'put-away-all': () => openPutAway(),
  'clear-checked': () => store.clearCheckedShopping(),
  'scan-ticket': () => openReceipt()
};

export function addFromInput(nameInput) {
  const { name, quantity, measure } = S.parseShoppingInput(nameInput.value);
  if (!name) {
    if (nameInput.value.trim()) toast(t('shop.needName'));
    nameInput.focus();
    return;
  }
  const result = store.addShoppingItem(name, quantity, { updateQuantity: true, measure });
  if (result) {
    nameInput.value = '';
    const inStock = stockNote({ name });
    if (result === 'updated') toast(t('shop.qtyUpdated', { name, qty: S.countText(Number(quantity) || 1, S.measureOf({ name, measure })) }));
    else if (inStock) toast(t('shop.addedInStock', { name, left: inStock }));
  } else {
    toast(t('shop.already'));
  }
  nameInput.focus();
}
