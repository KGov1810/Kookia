export class Html {
  constructor(value) {
    this.value = value;
  }

  toString() {
    return this.value;
  }
}

export const raw = (value) => new Html(value);

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function fmt(value) {
  if (value instanceof Html) return value.value;
  if (Array.isArray(value)) return value.map(fmt).join('');
  if (value === null || value === undefined || value === false) return '';
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

export function html(strings, ...values) {
  let out = '';
  strings.forEach((part, i) => {
    out += part;
    if (i < values.length) out += fmt(values[i]);
  });
  return raw(out);
}

export function dataAttrs(dataset) {
  return raw(Object.entries(dataset).map(([key, value]) => ` data-${key}="${fmt(value)}"`).join(''));
}

export function setHTML(selector, value, root = document) {
  const element = root.querySelector(selector);
  if (element) element.innerHTML = fmt(value);
}

const rendered = new WeakMap();

export function renderHTML(selector, value, root = document) {
  const element = root.querySelector(selector);
  const markup = fmt(value);
  if (!element || rendered.get(element) === markup) return;
  rendered.set(element, markup);
  element.innerHTML = markup;
}
