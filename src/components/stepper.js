import { dataAttrs, fmt, html, raw } from './html.js';

export function stepper({ actions: [minus, plus], value, labels: [less, more], canLess = true, canMore = true, data = {}, id = '', live = false, small = false }) {
  const disabled = (enabled) => (enabled ? '' : raw(' disabled'));
  return html`
    <div class="stepper${small ? ' small' : ''}">
      <button data-action="${minus}"${dataAttrs(data)} aria-label="${less}"${disabled(canLess)}>−</button>
      <output${id ? raw(` id="${fmt(id)}"`) : ''}${live ? raw(' aria-live="polite"') : ''}>${value}</output>
      <button data-action="${plus}"${dataAttrs(data)} aria-label="${more}"${disabled(canMore)}>+</button>
    </div>`;
}
