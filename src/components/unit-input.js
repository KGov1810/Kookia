import { t } from '../services/i18n/i18n.js';
import { dataAttrs, fmt, html, raw } from './html.js';

export function unitInput({ amount = '', unit = null, units, offered = units, dataset = {}, inputData = {}, name = '', label, placeholder = '' }) {
  return html`
    <span class="unit-input">
      <input${name ? raw(` name="${fmt(name)}"`) : ''}${dataAttrs({ ...dataset, ...inputData })} value="${amount}" inputmode="decimal" placeholder="${placeholder}" autocomplete="off" enterkeyhint="done" aria-label="${label}">
      <span class="unit-toggle" role="group" aria-label="${t('common.unit')}">
        ${units.map((u) => html`<button type="button" data-action="set-unit"${dataAttrs(dataset)} data-unit="${u}" aria-pressed="${String(u === unit)}"${offered.includes(u) ? '' : raw(' hidden')}>${u}</button>`)}
      </span>
    </span>`;
}

export function markUnit(container, unit, offered = null) {
  container?.querySelectorAll('[data-action="set-unit"]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.unit === unit));
    if (offered) b.hidden = !offered.includes(b.dataset.unit);
  });
}
