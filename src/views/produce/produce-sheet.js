import { fmt, html, raw } from '../../components/html.js';
import { I } from '../../components/icons.js';
import { openSheet } from '../../components/sheet.js';
import { toast } from '../../components/toast.js';
import * as R from '../../data/reference/index.js';
import * as store from '../../data/store/index.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { simplify } from '../../services/text/text.js';
import { customItem, newEntry, onSelectionInput, selectionError, selectionLines, setEntryCold, setEntryUnit, suggestLinePrice, toProduct } from './produce-selection.js';

const matchesQuery = (item, q) => [item.name, S.produceName(item.name)].some((name) => simplify(name).includes(q));
const isNamed = (item, q) => [item.name, S.produceName(item.name)].some((name) => simplify(name) === q);

export function openProduceSheet() {
  const picked = new Map();
  let [group] = R.PRODUCE_GROUPS;
  let unknownGroup = 'legumes';
  let query = '';
  let error = '';
  const setCount = (entry, count) => {
    entry.count = Math.max(0, Math.min(99, count));
    if (entry.count <= 0) picked.delete(entry.item.name);
    else suggestLinePrice(entry);
    sheet.update();
  };

  const withEntry = (fn) => (el) => {
    const entry = picked.get(el.dataset.name);
    if (entry) fn(entry, el);
  };

  const sheet = openSheet({
    tall: true,
    render,
    actions: {
      add: (el) => {
        const item = R.PRODUCE.find((x) => x.name === el.dataset.name) ?? customItem(el.dataset.name, unknownGroup);
        const entry = picked.get(item.name) ?? newEntry(item);
        picked.set(item.name, entry);
        setCount(entry, entry.count + 1);
      },
      'set-group': (el) => {
        group = el.dataset.value;
        unknownGroup = group;
        sheet.update();
      },
      minus: withEntry((entry) => setCount(entry, entry.count - 1)),
      plus: withEntry((entry) => setCount(entry, entry.count + 1)),
      'set-line-cold': withEntry((entry, el) => {
        setEntryCold(entry, el.dataset.value === 'frigo');
        sheet.update();
      }),
      'set-unit': withEntry((entry, el) => setEntryUnit(entry, el.dataset.unit, sheet.panel)),
      confirm: () => {
        const entries = [...picked.values()];
        if (!entries.length) return;
        error = selectionError(entries);
        if (error) {
          sheet.update();
          return;
        }
        entries.forEach((entry) => store.saveProduct(toProduct(entry)));
        sheet.close();
        toast(t('produce.added', { n: entries.length }));
      }
    },
    onInput: (event) => {
      const field = event.target.dataset.field;
      if (field && event.type === 'input') {
        const entry = picked.get(event.target.dataset.name);
        if (entry) onSelectionInput(entry, field, event.target.value, sheet.panel);
        return;
      }
      if (event.target.name !== 'produce-search') return;
      query = event.target.value;
      const list = sheet.panel.querySelector('#produce-results');
      if (list) list.innerHTML = fmt(results());
    }
  });

  function chip(item) {
    const name = S.produceName(item.name);
    const entry = picked.get(item.name);
    return html`<button class="produce-chip" data-action="add" data-name="${item.name}" aria-label="${t('produce.addItem', { name })}"><span aria-hidden="true">${item.emoji}</span>${name}${entry ? html`<b>${entry.count}</b>` : ''}</button>`;
  }

  function groupTabs() {
    return html`
      <div class="segmented produce-tabs" role="tablist" aria-label="${t('produce.title')}">
        ${R.PRODUCE_GROUPS.map((id) => html`
          <button role="tab" data-action="set-group" data-value="${id}" aria-selected="${String(id === group)}" aria-pressed="${String(id === group)}">${S.categoryName(id)}</button>`)}
      </div>
      <div class="produce-grid">${R.PRODUCE.filter((item) => item.type === group).map(chip)}</div>`;
  }

  function searchResults(q) {
    const found = R.PRODUCE.filter((item) => matchesQuery(item, q));
    const name = query.trim();
    return html`
      ${R.PRODUCE_GROUPS.filter((id) => found.some((item) => item.type === id)).map((id) => html`
        <h3 class="produce-group">${S.categoryName(id)}</h3>
        <div class="produce-grid">${found.filter((item) => item.type === id).map(chip)}</div>`)}
      ${found.some((item) => isNamed(item, q)) ? '' : html`
        <div class="produce-grid"><button class="produce-chip custom" data-action="add" data-name="${name}">${I.plus}${t('produce.addCustom', { name })}</button></div>`}`;
  }

  function results() {
    const q = simplify(query.trim());
    return q ? searchResults(q) : groupTabs();
  }

  function render() {
    const entries = [...picked.values()];
    const total = entries.length;
    return html`
      <header class="sheet-head">
        <button class="link" data-action="close">${t('common.cancel')}</button>
        <h2>${t('produce.title')}</h2>
        <button class="link strong" data-action="confirm" ${total ? '' : raw('disabled')}>${t('editor.add')}</button>
      </header>
      <div class="sheet-body">
        ${error ? html`<p class="note warn">${error}</p>` : ''}
        ${total ? html`
          <section class="group">
            <h2>${t('produce.selection')}</h2>
            <p class="hint inset">${t('produce.weightHint')}</p>
            ${selectionLines(entries)}
          </section>
          <button class="primary" data-action="confirm">${I.check}${t('produce.addN', { n: total })}</button>` : html`
          <p class="hint">${t('produce.tapHint')}</p>`}
        <label class="search produce-search">${I.search}<input name="produce-search" type="search" placeholder="${t('produce.search')}" value="${query}" autocomplete="off" aria-label="${t('produce.searchAria')}"></label>
        <div id="produce-results">${results()}</div>
      </div>`;
  }
}
