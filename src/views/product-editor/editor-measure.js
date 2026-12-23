import { html } from '../../components/html.js';
import { measureSelect } from '../../components/measure-select.js';
import { stepper } from '../../components/stepper.js';
import * as store from '../../data/store/index.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { applyKnownPrice } from './editor-price.js';
import { refreshQuantityUnit } from './editor-quantity.js';

function named({ p, view }) {
  return view.storedName && p.name === view.storedName.shown ? { ...p, name: view.storedName.stored } : p;
}

export function countField(ctx) {
  const count = ctx.p.count ?? 1;
  return html`
    <div class="field count-field"><span>${t('editor.count')}</span>
      ${stepper({ actions: ['count-minus', 'count-plus'], value: count, labels: [t('editor.oneLess'), t('editor.oneMore')], canLess: count > 1, live: true })}
      ${measureSelect({ value: S.measureOf(named(ctx)), count })}
    </div>`;
}

export function setMeasure(ctx, measure) {
  ctx.p.measure = S.measureOverride(named(ctx), measure);
  ctx.view.measureTouched = true;
  ctx.view.userMeasure = measure;
  applyKnownPrice(ctx);
}

export function readMeasure(ctx, measure) {
  if (!measure || ctx.view.measureTouched) return;
  ctx.p.measure = S.measureOverride(ctx.p, measure);
  ctx.view.measureTouched = true;
}

export function suggestMeasure(ctx) {
  if (!ctx.view.measureTouched) ctx.p.measure = store.rememberedMeasure(ctx.p);
  const select = ctx.sheet?.panel?.querySelector('.measure-select');
  if (select) select.value = S.measureOf(named(ctx));
  refreshQuantityUnit(ctx);
}
