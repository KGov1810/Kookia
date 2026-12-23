import { html } from '../../components/html.js';
import { stepper } from '../../components/stepper.js';
import { I } from '../../components/icons.js';
import { toast } from '../../components/toast.js';
import * as R from '../../data/reference/index.js';
import * as store from '../../data/store/index.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { flushEdits } from './editor-save.js';

const KINDS = {
  consume: { icon: 'check', key: 'Consume', style: 'primary-fill' },
  freeze: { icon: 'snow', key: 'Freeze', style: 'primary-fill' },
  discard: { icon: 'trash', key: 'Discard', style: 'danger-fill' }
};

function inStock(ctx) {
  return store.productById(ctx.p.id)?.count ?? 1;
}

export function unitsTile(ctx, kind) {
  const def = KINDS[kind];
  return html`<button class="tile tile-${kind}" data-action="${kind}" aria-expanded="${String(ctx.view.take?.kind === kind)}">${I[def.icon]}<span>${t(`units.${kind}`)}</span></button>`;
}

export function unitsBox(ctx) {
  const kind = ctx.view.take?.kind;
  if (!kind) return '';
  const def = KINDS[kind];
  const total = inStock(ctx);
  const units = Math.min(ctx.view.take.units, total);
  const question = t(`units.q${def.key}`);
  const counted = (n) => S.countText(n, S.measureOf(store.productById(ctx.p.id) ?? ctx.p));
  return html`
    <div class="units-box units-${kind}" role="group" aria-label="${question}">
      <div class="field"><span>${question}</span>
        ${stepper({ actions: ['units-minus', 'units-plus'], value: t('units.ofTotal', { n: units, total: counted(total) }), labels: [t('editor.oneLess'), t('editor.oneMore')], canLess: units > 1, canMore: units < total, live: true })}
        <button class="chip" data-action="units-all" aria-pressed="${String(units === total)}">${t('units.all', { n: counted(total) })}</button>
      </div>
      <div class="row-actions inline">
        <button class="secondary" data-action="units-cancel">${t('common.cancel')}</button>
        <button class="${def.style}" data-action="units-confirm">${t(`units.v${def.key}`, { n: counted(units) })}</button>
      </div>
    </div>`;
}

export function price(ctx) {
  return ctx.view.priceTouched ? { unitPrice: ctx.p.unitPrice } : {};
}

function outMessage(product, taken, how) {
  const rest = (product.count ?? 1) - taken;
  if (rest <= 0) return t(`out.${how}All`, { name: S.foodName(product.name) });
  const measure = S.measureOf(product);
  const name = S.foodName(product.name);
  if (measure === R.PLAIN_MEASURE) return t(`out.${how}Some`, { name, n: taken, rest });
  return t(`out.${how}Measured`, { name, taken: S.countText(taken, measure), rest: S.countText(rest, measure) });
}

const RUN = {
  consume(ctx, units) {
    const taken = Math.min(units, inStock(ctx));
    const done = store.consumeUnits(ctx.p.id, taken, price(ctx));
    if (done.before.length) toast(outMessage(done.before[0], taken, 'consumed'), t('common.cancel'), () => store.undoTake(done));
  },
  freeze(ctx, units) {
    const done = store.freezeUnits(ctx.p, units);
    if (!done) return;
    const when = S.formatDate(done.product.expiry, { month: 'long', year: 'numeric' });
    const what = done.frozenId ? t('out.frozenSome', { n: S.countText(Math.min(units, done.before.count), S.measureOf(done.before)) }) : t('out.frozenAll');
    toast(t('out.frozen', { name: ctx.p.name, what, when }), t('common.cancel'), () => store.undoFreeze(done));
  },
  discard(ctx, units) {
    const done = store.discardUnits(ctx.p.id, units, price(ctx));
    if (done.before.length) toast(outMessage(done.before[0], Math.min(units, done.before[0].count ?? 1), 'thrown'), t('common.cancel'), () => store.undoTake(done));
  }
};

function run(ctx, kind, units) {
  ctx.view.take = null;
  flushEdits(ctx);
  ctx.sheet.close();
  RUN[kind](ctx, units);
}

export function unitsActions(ctx) {
  const { view } = ctx;
  const open = (kind) => () => {
    if (inStock(ctx) <= 1) {
      run(ctx, kind, 1);
      return;
    }
    view.take = view.take?.kind === kind ? null : { kind, units: 1 };
    ctx.sheet.update();
  };
  const set = (units) => {
    view.take.units = Math.max(1, Math.min(inStock(ctx), units));
    ctx.sheet.update();
  };
  return {
    consume: open('consume'),
    freeze: open('freeze'),
    discard: open('discard'),
    'units-minus': () => set(view.take.units - 1),
    'units-plus': () => set(view.take.units + 1),
    'units-all': () => set(inStock(ctx)),
    'units-cancel': () => {
      view.take = null;
      ctx.sheet.update();
    },
    'units-confirm': () => run(ctx, view.take.kind, view.take.units)
  };
}
