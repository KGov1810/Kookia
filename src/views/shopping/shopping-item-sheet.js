import { html, raw } from '../../components/html.js';
import { I } from '../../components/icons.js';
import { measureSelect } from '../../components/measure-select.js';
import { openSheet } from '../../components/sheet.js';
import { toast } from '../../components/toast.js';
import * as store from '../../data/store/index.js';
import { state } from '../../data/store/state.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';
import { moveItemToFridge } from './shopping-view.js';

export function openShoppingItem(id) {
  const item = state.shopping.find((i) => i.id === id);
  if (!item) return;
  const draft = /^\d*$/.test(item.quantity ?? '')
    ? { name: item.name, quantity: item.quantity ?? '', measure: item.measure ?? '' }
    : S.toShoppingEntry(item.name, item.quantity);
  const storedName = draft.name;
  const shownName = S.foodName(storedName);
  draft.name = shownName;
  const translated = S.isMachineTranslated(storedName);
  const saved = () => {
    const name = store.nameToSave({ stored: storedName, shown: shownName, typed: draft.name.trim(), translated });
    return name === null ? { ...draft } : { ...draft, name };
  };
  let aisle = store.shoppingAisle(item);
  let aisleTouched = false;
  let measureTouched = '';
  const keepChoices = () => {
    if (aisleTouched) store.rememberAisle(draft, aisle);
    store.rememberPlacement({ name: S.splitItemName(draft.name).base }, { measure: measureTouched });
  };
  const sheet = openSheet({
    render: () => html`
      <header class="sheet-head">
        <button class="link" data-action="close">${t('common.cancel')}</button>
        <h2>${t('item.title')}</h2>
        <button class="link strong" data-action="save">${t('common.ok')}</button>
      </header>
      <div class="sheet-body">
        <section class="group">
          <label class="field"><span>${t('item.title')}</span><input name="name" value="${draft.name}" autocomplete="off"></label>
          <label class="field"><span>${t('item.count')}</span><input name="quantity" value="${draft.quantity}" placeholder="—" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" enterkeyhint="done"></label>
          <label class="field"><span>${t('measure.label')}</span>${measureSelect({ value: S.measureOf(draft), count: draft.quantity })}</label>
          <label class="field"><span>${t('item.aisle')}</span>
            <select name="aisle">${store.aisleOrder().map((id) => html`<option value="${id}" ${id === aisle ? raw('selected') : ''}>${t(`aisle.${id}`)}</option>`)}</select>
          </label>
        </section>
        ${translated ? html`<p class="hint">${t('editor.translatedFrom', { name: storedName })}</p>` : ''}
        <p class="hint">${t('item.aisleHint')}</p>
        <div class="quick">
          ${['1', '2', '3', '4', '6'].map((n) => html`<button data-action="set-qty" data-value="${n}">${n}</button>`)}
          <button data-action="set-qty" data-value="">${t('item.noCount')}</button>
        </div>
        <section class="group">
          <button class="row-button" data-action="to-fridge">${I.jar}${t('item.bought')}</button>
          <button class="row-button danger" data-action="delete">${I.trash}${t('item.remove')}</button>
        </section>
      </div>`,
    actions: {
      save: () => {
        if (!draft.name.trim()) return;
        store.updateShoppingItem(id, saved());
        keepChoices();
        sheet.close();
      },
      'set-qty': (el) => {
        draft.quantity = el.dataset.value;
        sheet.update();
      },
      'to-fridge': () => {
        const kept = saved();
        store.updateShoppingItem(id, kept);
        keepChoices();
        sheet.close();
        moveItemToFridge({ ...item, ...kept });
      },
      delete: () => {
        store.deleteShoppingItems([id]);
        sheet.close();
        toast(t('shop.deleted', { name: shownName }), t('common.cancel'), () => store.addShoppingItem(item.name, item.quantity, { lang: item.lang, measure: item.measure }));
      }
    },
    onInput: (event) => {
      if (event.target.name === 'name') {
        draft.name = event.target.value;
        sheet.panel.querySelector('[name="measure"]').value = S.measureOf(draft);
      }
      if (event.target.name === 'measure') {
        draft.measure = S.measureOverride(draft, event.target.value);
        measureTouched = event.target.value;
      }
      if (event.target.name === 'aisle') {
        aisle = event.target.value;
        aisleTouched = true;
      }
      if (event.target.name === 'quantity') {
        const clean = S.sanitizeCount(event.target.value);
        if (event.target.value !== clean) event.target.value = clean;
        draft.quantity = clean;
      }
    }
  });
}
