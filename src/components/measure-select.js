import { MEASURE_GROUPS, PLAIN_MEASURE } from '../data/reference/measures.js';
import { t } from '../services/i18n/i18n.js';
import { measureWord } from '../services/stock/measures.js';
import { html, raw } from './html.js';

export function measureSelect({ value, count = 1 }) {
  const option = (id) => html`<option value="${id}" ${id === value ? raw('selected') : ''}>${measureWord(id, Math.max(1, Number(count) || 1))}</option>`;
  return html`
    <select name="measure" class="measure-select" aria-label="${t('measure.label')}">
      ${option(PLAIN_MEASURE)}
      ${MEASURE_GROUPS.map((group) => html`<optgroup label="${t(`measure.group.${group.id}`)}">${group.measures.map(option)}</optgroup>`)}
    </select>`;
}
