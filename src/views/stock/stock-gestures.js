import { toast } from '../../components/toast.js';
import * as store from '../../data/store/index.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { screen } from '../app/ui-state.js';
import { openingEffect } from '../product-editor/editor-opening.js';

const rowOf = (id) => screen.querySelector(`.product[data-id="${CSS.escape(id)}"]`);

function leaving(id, take) {
  const row = rowOf(id);
  row?.classList.add('leaving');
  setTimeout(() => {
    if (!take()) row?.classList.remove('leaving');
  }, 180);
}

export function consume(id) {
  const product = store.productById(id);
  if (!product) return;
  const last = (product.count ?? 1) <= 1;
  const take = () => {
    const done = store.consumeOne([id]);
    if (!done.before.length) return false;
    const message = last
      ? t(S.isOpened(product) ? 'toast.finished' : 'toast.removed', { name: S.foodName(product.name) })
      : t('toast.left', { name: S.foodName(product.name), n: S.countText(product.count - 1, S.measureOf(product)) });
    toast(message, t('common.cancel'), () => store.undoTake(done));
    return true;
  };
  if (last) leaving(id, take);
  else take();
}

export function consumeAll(id) {
  const product = store.productById(id);
  if (!product) return;
  const count = product.count ?? 1;
  if (count <= 1) return consume(id);
  leaving(id, () => {
    const done = store.consumeUnits(id, count);
    if (!done.before.length) return false;
    toast(t('toast.allConsumed', { name: S.foodName(product.name), n: S.countText(count, S.measureOf(product)) }), t('common.cancel'), () => store.undoTake(done));
    return true;
  });
}

export function openPart(id, remaining) {
  const product = store.productById(id);
  if (!product) return;
  const effect = openingEffect(product);
  const done = store.openProduct(id, remaining);
  if (!done.before.length) return;
  const message = t('opening.toast', { name: S.foodName(product.name), rest: S.remainingText(product, remaining) });
  toast(`${message}${effect ? ` · ${effect}` : ''}`, t('common.cancel'), () => store.undoTake(done));
}

export function discard(id) {
  const product = store.productById(id);
  if (!product) return;
  const done = store.discardUnits(id, 1);
  if (!done.before.length) return;
  const rest = (product.count ?? 1) - 1;
  toast(t(rest > 0 ? 'toast.thrownLeft' : 'toast.thrown', { name: S.foodName(product.name), n: S.countText(rest, S.measureOf(product)) }), t('common.cancel'), () => store.undoTake(done));
}

export function quickDate(id, days) {
  const product = store.productById(id);
  if (!product) return;
  const before = { ...product };
  const next = { ...product, expiry: S.isoInDays(days) };
  store.saveProduct(next);
  store.rememberShelfLife(next);
  const date = S.formatDate(next.expiry, { day: 'numeric', month: 'long' });
  toast(t('quickDate.done', { name: S.foodName(product.name), date }), t('common.cancel'), () => store.saveProduct(before));
}
