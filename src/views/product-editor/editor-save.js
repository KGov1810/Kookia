import { toast } from '../../components/toast.js';
import * as store from '../../data/store/index.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { priceIsInvalid } from './editor-price.js';

export function markClean(ctx) {
  ctx.initial = JSON.stringify(ctx.p);
  ctx.saved = false;
}

function changed(ctx) {
  return ctx.isNew || ctx.view.priceTouched || JSON.stringify(ctx.p) !== ctx.initial;
}

function problemOf(ctx) {
  const { p } = ctx;
  if (!p.name.trim()) return t('save.needName');
  if (p.expiry && !S.parseISODate(p.expiry)) return t('save.badDate');
  if (priceIsInvalid(ctx)) return t('save.badPrice');
  return '';
}

export function persist(ctx, { force = true } = {}) {
  const { p, view, isNew, shoppingItemId } = ctx;
  if (!p.name.trim() || view.busy) return false;
  if (S.dateKindOf(p) === 'congele' && !S.hasDate(p.frozenAt)) p.frozenAt = S.isoInDays(0);
  const problem = problemOf(ctx);
  if (problem) {
    view.error = problem;
    ctx.sheet.update();
    return false;
  }
  ctx.saved = true;
  if (!force && !changed(ctx)) return true;
  const stored = isNew ? null : store.productById(p.id);
  const previous = stored ? { ...stored } : null;
  const saved = { ...p, name: savedName(ctx) };
  if (store.saveProduct(saved, { base: ctx.base ?? undefined }) === 'gone') {
    toast(t('save.gone', { name: p.name.trim() }));
    return true;
  }
  ctx.base = { ...saved };
  rememberChoices(ctx);
  if (isNew ? view.dateTouched : previous && previous.expiry !== p.expiry) store.rememberShelfLife(p);
  if (shoppingItemId) store.deleteShoppingItems([shoppingItemId], { reason: 'rangement' });
  if (isNew) toast(t('save.added', { name: p.name.trim(), at: S.placeAt(p.location) }));
  else toast(t('save.saved'), t('common.cancel'), () => previous && store.saveProduct(previous));
  return true;
}

function savedName({ p, view }) {
  const typed = p.name.trim();
  if (!view.storedName) return p.name;
  if (typed === view.storedName.shown) return view.storedName.stored;
  if (!view.storedName.translated) return p.name;
  store.correctTranslation(view.storedName.stored, typed);
  view.storedName = { ...view.storedName, shown: typed };
  return view.storedName.stored;
}

export function autoSave(ctx) {
  if (ctx.isNew || ctx.saved || !changed(ctx)) return;
  const problem = problemOf(ctx);
  if (problem) {
    ctx.saved = true;
    toast(t('save.notSaved', { problem: `${problem.charAt(0).toLocaleLowerCase()}${problem.slice(1)}` }));
    return;
  }
  persist(ctx, { force: false });
}

export function flushEdits(ctx) {
  autoSave(ctx);
  ctx.saved = true;
}

function rememberChoices(ctx) {
  const { p, view, isNew } = ctx;
  const location = view.userLocation && (isNew || p.location !== 'congelateur') ? p.location : '';
  store.rememberPlacement(p, { category: view.userCategory ? p.category : '', location });
}
