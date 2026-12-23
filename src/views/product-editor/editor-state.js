import * as R from '../../data/reference/index.js';
import * as store from '../../data/store/index.js';
import * as S from '../../services/index.js';
import { ui } from '../app/ui-state.js';
import { applyKnownPrice } from './editor-price.js';

export function createEditorContext({ product = null, draft = null, mode = 'manual', filePromise = null, shoppingItemId = null, barcode = '' } = {}) {
  const isNew = !product;
  const p = {
    id: crypto.randomUUID(), name: '', expiry: S.isoInDays(7), category: 'autre', quantity: '', measure: '', count: 1,
    barcode: '', addedBy: '', createdAt: 0, image: '', imageUrl: '', unitPrice: null,
    location: ui.location || 'frigo', dateKind: '', frozenAt: '',
    ...(draft ?? {}), ...(product ?? {})
  };
  const shown = product ? S.foodName(product.name) : '';
  if (product && shown !== product.name) p.name = shown;
  const view = {
    dateTouched: !isNew, locationTouched: !isNew || Boolean(draft?.location), categoryTouched: !isNew || Boolean(draft?.category),
    busy: '', info: '', error: '', sameProductId: null,
    priceText: S.priceInputValue(p.unitPrice), priceTouched: false, priceSuggested: false, take: null,
    userCategory: false, userLocation: false, measureTouched: !isNew || draft?.measure !== undefined, userMeasure: '',
    storedName: product && shown !== product.name ? { shown, stored: product.name, translated: S.isMachineTranslated(product.name) } : null
  };
  if (isNew && p.name && !draft?.category) {
    const memo = store.rememberedPlacement(p);
    const category = memo.category ?? S.guessCategory(p.name);
    if (category) p.category = category;
    const place = draft?.location ? null : memo.location ?? (category ? S.defaultLocationFor(category, p.name, p.location) : null);
    if (place) p.location = place;
  }
  if (p.name && !view.measureTouched) p.measure = store.rememberedMeasure(p);
  const ctx = { p, base: product ? { ...product } : null, view, isNew, shoppingItemId, draft, mode, filePromise, barcode, sheet: null };
  applyKnownPrice(ctx);
  if (!p.dateKind) setKind(ctx, isNew ? defaultKind(p) : R.KINDS_BY_LOCATION[p.location][0]);
  return ctx;
}

function defaultKind(p) {
  const kinds = R.KINDS_BY_LOCATION[p.location] ?? ['dlc'];
  return p.name && S.isDateEstimated(p) && kinds.includes('estimee') ? 'estimee' : kinds[0];
}

export function followCategoryDate(ctx) {
  const { p, view } = ctx;
  if (view.dateTouched) return;
  const kinds = R.KINDS_BY_LOCATION[p.location] ?? [];
  const kind = S.dateKindOf(p);
  if (S.isDateEstimated(p) && (kind === 'dlc' || kind === 'aucune' || kind === 'estimee') && kinds.includes('estimee')) setKind(ctx, 'estimee');
  else if (!S.isDateEstimated(p) && kind === 'estimee' && kinds[0] !== 'estimee') setKind(ctx, kinds[0]);
}

export function enterDate(ctx, iso) {
  const { p, view } = ctx;
  p.expiry = iso;
  view.dateTouched = true;
  if (S.dateKindOf(p) === 'estimee' && S.fridgeEstimable(p.category, p.location)) p.dateKind = 'dlc';
}

export function setKind(ctx, kind) {
  const { p, view, isNew } = ctx;
  p.dateKind = kind;
  if (kind === 'estimee' && !view.dateTouched) p.expiry = S.isoInDays(store.estimatedDays(p));
  if (kind === 'congele') {
    p.frozenAt = S.hasDate(p.frozenAt) ? p.frozenAt : S.isoInDays(0);
    p.expiry = S.freezerLimit(p.category, p.frozenAt);
  }
  if (kind === 'aucune') p.expiry = '';
  if (kind === 'dlc' && isNew && !view.dateTouched) p.expiry = S.isoInDays(7);
}

export function setLocation(ctx, location) {
  const { p, view } = ctx;
  const previous = { ...p };
  p.location = location;
  if (followOpened(ctx, previous)) return;
  const kinds = R.KINDS_BY_LOCATION[location];
  const kind = S.dateKindOf(p);
  if (!kinds.includes(kind) || (kind === 'estimee' && !S.isDateEstimated(p) && kinds[0] !== 'estimee')) {
    view.dateTouched = false;
    setKind(ctx, S.isDateEstimated(p) && kinds.includes('estimee') ? 'estimee' : kinds[0]);
  } else {
    followEstimate(ctx, previous);
  }
}

export function setCold(ctx, cold) {
  const previous = { ...ctx.p };
  ctx.p.cold = cold;
  if (!followOpened(ctx, previous)) followEstimate(ctx, previous);
}

function followOpened(ctx, previous) {
  const stored = store.productById(ctx.p.id);
  if (ctx.isNew || !stored) return false;
  const change = S.openedPlaceChange({ ...stored, ...previous }, { ...stored, ...ctx.p });
  if (!change) return false;
  Object.assign(ctx.p, change);
  ctx.view.dateTouched = true;
  return true;
}

function followEstimate(ctx, previous) {
  const { p, view, isNew } = ctx;
  if (S.dateKindOf(p) !== 'estimee' || S.keptCold(p) === S.keptCold(previous)) return;
  if (isNew) {
    if (!view.dateTouched) p.expiry = S.isoInDays(store.estimatedDays(p));
  } else if (p.expiry === S.estimatedExpiry(previous)) {
    p.expiry = S.estimatedExpiry(p);
  }
}

export function applyReadDate(ctx, date) {
  const { p, view } = ctx;
  p.expiry = date;
  view.dateTouched = true;
  if (p.location === 'placard' || p.location === 'congelateur') p.dateKind = 'ddm';
  else if (p.location === 'frigo' && S.dateKindOf(p) === 'estimee') p.dateKind = 'dlc';
}
