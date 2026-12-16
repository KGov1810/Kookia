import * as store from '../../data/store/index.js';
import { lazy } from '../app/lazy.js';
import { showTab } from '../app/navigation.js';
import { ui } from '../app/ui-state.js';
import { openEditor } from '../product-editor/product-editor.js';
import { openBatchScan } from '../scanner/batch-scan.js';
import { openAddMenu } from './add-menu.js';
import { consume, discard, openPart, quickDate } from './stock-gestures.js';
import { closeSwipedRow } from './stock-swipe.js';
import { fridgeView } from './stock-view.js';

const openProduceSheet = lazy(() => import('../produce/produce-sheet.js'), 'openProduceSheet');

export const stockActions = {
  'add-menu': () => openAddMenu(),
  'add-scan': () => openBatchScan(),
  'add-produce': () => openProduceSheet(),
  'set-location': (el) => {
    ui.location = el.dataset.value;
    fridgeView.update();
  },
  'add-manual': () => openEditor({ mode: 'manual' }),
  consume: (el) => consume(el.dataset.id),
  'quick-date': (el) => quickDate(el.dataset.id, Number(el.dataset.days)),
  'swipe-rest': (el) => {
    closeSwipedRow();
    openPart(el.dataset.id, Number(el.dataset.value));
  },
  'swipe-discard': (el) => {
    closeSwipedRow();
    discard(el.dataset.id);
  },
  edit: (el) => {
    const product = store.productById(el.dataset.id);
    if (product) openEditor({ product });
  },
  'read-dates': (el) => {
    const product = store.productById(el.dataset.id);
    if (product) openEditor({ product });
  },
  'go-recipes': () => showTab('recettes')
};
